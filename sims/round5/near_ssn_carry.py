"""Serial-carry near-SSN check. SIMULATION. Seed 20261109.

Adds a serial step on the last four digits, including a carry such as 19 to 20.
Corroboration stays date of birth plus the synthetic phone.
Twins share a birthday and not a phone.
The Leaf engine is not edited.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "round3"))
from identity import fmt_ok, generate, link, score  # noqa: E402

SEED = 20261109
N = 10_000_000
PLACES = [10 ** k for k in range(8, -1, -1)]


def edits(n):
    out = []
    for i in range(8):
        left = (n // PLACES[i]) % 10
        right = (n // PLACES[i + 1]) % 10
        if left != right:
            out.append(n + (right - left) * PLACES[i] + (left - right) * PLACES[i + 1])
    for i in range(9):
        digit = (n // PLACES[i]) % 10
        base = n - digit * PLACES[i]
        for d in range(10):
            if d != digit:
                out.append(base + d * PLACES[i])
    return out


def serial_steps(n, steps):
    """Same area and group. The last four digits move on the ring 1..9999, so 19 lands on 20."""
    serial = n % 10_000
    if serial < 1 or serial > 9999:
        return []
    head = n - serial
    out = []
    for step in steps:
        nxt = ((serial - 1 + step) % 9999) + 1
        if nxt != serial:
            out.append(head + nxt)
    return out


def dob_agrees(a, b):
    if a == b:
        return True
    ay, am, ad = a // 10000, (a // 100) % 100, a % 100
    by, bm, bd = b // 10000, (b // 100) % 100, b % 100
    return ay == by and am == bd and ad == bm and 1 <= ad <= 12 and 1 <= bd <= 12


def ring_dist(a, b):
    if a // 10_000 != b // 10_000:
        return None
    sa, sb = a % 10_000, b % 10_000
    if sa < 1 or sb < 1 or sa > 9999 or sb > 9999:
        return None
    raw = abs((sa - 1) - (sb - 1)) % 9999
    return min(raw, 9999 - raw)


def prepare(data):
    n = len(data["ssn"])
    phone = np.arange(n, dtype=np.int32)
    dup = data["defect"] == 1
    src = data["canon"]
    phone[dup] = phone[src[dup]]
    rng = np.random.Generator(np.random.PCG64(SEED + 5))
    pool = np.flatnonzero(data["defect"] == 0)
    mule = rng.choice(pool, size=(n // 1000) * 2, replace=False).reshape(-1, 2)
    bank = np.arange(n, dtype=np.int32)
    bank[mule[:, 1]] = bank[mule[:, 0]]
    data["phone"] = phone
    data["bank"] = bank
    return data


def flatten(parent):
    flat = parent.copy()
    n = len(flat)
    for i in range(n):
        j = i
        while flat[j] != j:
            j = int(flat[j])
        k = i
        while flat[k] != j:
            nxt = int(flat[k])
            flat[k] = j
            k = nxt
    return flat


def match(data):
    n = len(data["ssn"])
    narrow = np.arange(n, dtype=np.int32)
    wide = np.arange(n, dtype=np.int32)
    buckets = {}
    phones = data["phone"]
    dobs = data["dob"]
    for i, value in enumerate(data["ssn"].tolist()):
        if value >= 0:
            buckets.setdefault(int(value), []).append(i)

    def agree(i, j):
        return int(phones[i]) == int(phones[j]) and dob_agrees(int(dobs[i]), int(dobs[j]))

    for hits in buckets.values():
        for a in range(len(hits)):
            for b in range(a + 1, len(hits)):
                ia, ib = hits[a], hits[b]
                if agree(ia, ib):
                    link(narrow, ia, ib)
                    link(wide, ia, ib)
    ssns = data["ssn"]
    for i, value in enumerate(ssns.tolist()):
        if i % 1_000_000 == 0:
            print("scanned", i, flush=True)
        if value < 0:
            continue
        value = int(value)
        for cand in edits(value) + serial_steps(value, (1, -1)):
            if not fmt_ok(cand):
                continue
            for j in buckets.get(cand, ()):
                if agree(i, j):
                    link(narrow, i, j)
                    link(wide, i, j)
        for cand in serial_steps(value, (3, -3)):
            if not fmt_ok(cand):
                continue
            for j in buckets.get(cand, ()):
                if agree(i, j):
                    link(wide, i, j)
    return score(data, flatten(narrow)), score(data, flatten(wide))


def planted_deltas(data):
    kind4 = np.flatnonzero((data["defect"] == 1) & (data["kind"] == 4))
    hist = {}
    for i in kind4.tolist():
        dist = ring_dist(int(data["ssn"][i]), int(data["ssn"][data["canon"][i]]))
        key = "other" if dist is None else str(dist)
        hist[key] = hist.get(key, 0) + 1
    twins = np.flatnonzero((data["defect"] == 2) & (data["pair"] > np.arange(len(data["ssn"]))))
    close = 0
    for i in twins.tolist():
        j = int(data["pair"][i])
        dist = ring_dist(int(data["ssn"][i]), int(data["ssn"][j]))
        if dist is not None and dist <= 3:
            close += 1
    return {"kind4": int(len(kind4)), "kind4_serial_ring_distance": hist, "twin_pairs_within_serial_3": close}


def judge(scored):
    return scored["recall"] >= 0.999 and scored["false_merge_rate"] <= 0.0001 and scored["twin_survival"] == 1.0


def main():
    data = prepare(generate(n=N, seed=SEED))
    areas = data["ssn"][data["ssn"] >= 0] // 1_000_000
    if int(areas.min()) < 900 or int(areas.max()) > 999:
        raise SystemExit("SSN policy break")
    phones_differ = True
    twins = np.flatnonzero(data["defect"] == 2)
    for i in twins.tolist():
        j = int(data["pair"][i])
        if j > i and int(data["phone"][i]) == int(data["phone"][j]):
            phones_differ = False
            break
    planted = planted_deltas(data)
    narrow, wide = match(data)
    report = {
        "item": "near-ssn-carry",
        "seed": SEED,
        "n": N,
        "twin_phones_differ": phones_differ,
        "planted": planted,
        "carry_step_1": {
            "rule": "exact, adjacent transposition, one-digit edit, or serial ring step of 1 (19 to 20). DOB plus phone.",
            "result": "PASS" if judge(narrow) else "FAIL",
            **narrow,
        },
        "carry_step_1_and_collision_3": {
            "rule": "the step-1 rule, plus a serial ring step of 3, which is the fixture fallback when step 1 is already taken. DOB plus phone.",
            "result": "PASS" if judge(wide) else "FAIL",
            **wide,
        },
    }
    path = Path(__file__).resolve().parent / "results" / "a_near_ssn_carry.json"
    path.write_text(json.dumps(report) + "\n")
    print(json.dumps(report))


if __name__ == "__main__":
    main()
