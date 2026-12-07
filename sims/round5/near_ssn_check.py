"""Independent near-SSN check. SIMULATION. Seed 20261109.

Rule under test, not taken from anyone else's code:
exact SSN, or an adjacent transposition, or a one-digit edit,
and only when the birthday agrees (exact or month/day swap)
and one more synthetic field agrees. That field is the phone.
Twins share a birthday and not a phone. Copies share both.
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
    """Adjacent transpositions and one-digit edits. Numeric, so the 9xx area stays checkable."""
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


def dob_agrees(a, b):
    if a == b:
        return True
    ay, am, ad = a // 10000, (a // 100) % 100, a % 100
    by, bm, bd = b // 10000, (b // 100) % 100, b % 100
    return ay == by and am == bd and ad == bm and 1 <= ad <= 12 and 1 <= bd <= 12


def hamming(a, b):
    count = 0
    for place in PLACES:
        if (a // place) % 10 != (b // place) % 10:
            count += 1
    return count


def is_adj_transpose(a, b):
    diffs = [i for i, place in enumerate(PLACES) if (a // place) % 10 != (b // place) % 10]
    if len(diffs) != 2 or diffs[1] != diffs[0] + 1:
        return False
    i, j = diffs
    return (a // PLACES[i]) % 10 == (b // PLACES[j]) % 10 and (a // PLACES[j]) % 10 == (b // PLACES[i]) % 10


def prepare(data):
    n = len(data["ssn"])
    phone = np.arange(n, dtype=np.int32)
    dup = data["defect"] == 1
    src = data["canon"]
    phone[dup] = phone[src[dup]]
    # A shared bank, without a shared phone, must not be enough. Drawn after the copies.
    rng = np.random.Generator(np.random.PCG64(SEED + 5))
    bank = np.arange(n, dtype=np.int32)
    pool = np.flatnonzero(data["defect"] == 0)
    mule = rng.choice(pool, size=(n // 1000) * 2, replace=False).reshape(-1, 2)
    bank[mule[:, 1]] = bank[mule[:, 0]]
    data["phone"] = phone
    data["bank"] = bank
    return data


def match(data):
    n = len(data["ssn"])
    parent = np.arange(n, dtype=np.int32)
    buckets = {}
    phones = data["phone"]
    dobs = data["dob"]
    ssns = data["ssn"]
    for i, value in enumerate(ssns.tolist()):
        if value >= 0:
            buckets.setdefault(int(value), []).append(i)
    for hits in buckets.values():
        for a in range(len(hits)):
            for b in range(a + 1, len(hits)):
                ia, ib = hits[a], hits[b]
                if int(phones[ia]) == int(phones[ib]) and dob_agrees(int(dobs[ia]), int(dobs[ib])):
                    link(parent, ia, ib)
    for i, value in enumerate(ssns.tolist()):
        if value < 0 or i % 1_000_000 == 0:
            if i % 1_000_000 == 0:
                print("scanned", i, flush=True)
            if value < 0:
                continue
        for cand in edits(int(value)):
            if not fmt_ok(cand):
                continue
            for j in buckets.get(cand, ()):
                if int(phones[i]) == int(phones[j]) and dob_agrees(int(dobs[i]), int(dobs[j])):
                    link(parent, i, j)
    flat = parent.copy()
    for i in range(n):
        j = i
        while flat[j] != j:
            j = int(flat[j])
        k = i
        while flat[k] != j:
            nxt = int(flat[k])
            flat[k] = j
            k = nxt
    return score_safe(data, flat)


def score_safe(data, root):
    from identity import score as base
    return base(data, root)


def coverage(data):
    dup = np.flatnonzero(data["defect"] == 1)
    near = 0
    for i in dup.tolist():
        a = int(data["ssn"][i])
        b = int(data["ssn"][data["canon"][i]])
        if a == b or hamming(a, b) == 1 or is_adj_transpose(a, b):
            near += 1
    return {"duplicate_records": int(len(dup)), "whose_ssn_change_is_exact_or_near": near}


def main():
    data = prepare(generate(n=N, seed=SEED))
    areas = data["ssn"][data["ssn"] >= 0] // 1_000_000
    if int(areas.min()) < 900 or int(areas.max()) > 999:
        raise SystemExit("SSN policy break")
    planted = coverage(data)
    scored = match(data)
    ok = scored["recall"] >= 0.999 and scored["false_merge_rate"] <= 0.0001 and scored["twin_survival"] == 1.0
    report = {
        "item": "a-near-ssn-check",
        "seed": SEED,
        "n": N,
        "independent": True,
        "rule": "exact SSN, adjacent transposition, or one-digit edit; corroboration is DOB (exact or month/day swap) plus synthetic phone. Bank is not used.",
        "result": "PASS" if ok else "FAIL",
        "bars": {"recall_at_least": 0.999, "false_merge_at_most": 0.0001, "twin_survival": 1},
        "planted": planted,
        **scored,
    }
    path = Path(__file__).resolve().parent / "results" / "a_near_ssn.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(report) + "\n")
    print(json.dumps(report))


if __name__ == "__main__":
    from pathlib import Path
    main()
