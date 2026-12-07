"""Item (a). Tell twins from easy transposed copies with synthetic phone, bank, and address.

SIMULATION. Seed 20261109. 9xx SSNs only.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "round3"))
from identity import fmt_ok, generate, link, score, swap_dob, transpose_serial  # noqa: E402

SEED = 20261109
N = 10_000_000


def attach(data, seed=SEED):
    n = len(data["ssn"])
    rng = np.random.Generator(np.random.PCG64(seed + 41))
    phone = np.arange(n, dtype=np.int32)
    bank = np.arange(n, dtype=np.int32)
    # Two address slots. Copies share both. Twins may share the childhood slot only.
    addr_old = np.arange(n, dtype=np.int32)
    addr_now = np.arange(n, dtype=np.int32) + 17
    dup = data["defect"] == 1
    src = data["canon"]
    phone[dup] = phone[src[dup]]
    addr_old[dup] = addr_old[src[dup]]
    addr_now[dup] = addr_now[src[dup]]
    twin = np.flatnonzero((data["defect"] == 2) & (data["pair"] > np.arange(n)))
    for i in twin.tolist():
        j = int(data["pair"][i])
        addr_old[j] = addr_old[i]
    # Mule banks: unrelated people share a bank and not a phone.
    pool = np.flatnonzero((data["defect"] == 0))
    mule_n = (n // 1000) * 2
    pick = rng.choice(pool, size=mule_n, replace=False).reshape(-1, 2)
    bank[pick[:, 1]] = bank[pick[:, 0]]
    bank[dup] = bank[src[dup]]
    data["phone"] = phone
    data["bank"] = bank
    data["addr_now"] = addr_now
    return data


def match(data):
    n = len(data["ssn"])
    parent = np.arange(n, dtype=np.int32)
    index = {}
    for i, value in enumerate(data["ssn"].tolist()):
        if value >= 0:
            index.setdefault(int(value), []).append(i)
    phone = data["phone"]
    bank = data["bank"]
    for hits in index.values():
        # Same SSN is not enough. A collision between two people still has two phones.
        for a in range(len(hits)):
            for b in range(a + 1, len(hits)):
                ia, ib = hits[a], hits[b]
                if int(phone[ia]) == int(phone[ib]) and int(bank[ia]) == int(bank[ib]):
                    link(parent, ia, ib)
    phone = data["phone"]
    bank = data["bank"]
    addr = data["addr_now"]
    first = data["first"]
    last = data["last"]
    dob = data["dob"]

    def corroborate(i, j):
        if i == j:
            return False
        if int(phone[i]) != int(phone[j]) or int(bank[i]) != int(bank[j]) or int(addr[i]) != int(addr[j]):
            return False
        if int(first[i]) != int(first[j]):
            return False
        da, db = int(dob[i]), int(dob[j])
        same = da == db
        swapped = da != db and (da == swap_dob(db) or db == swap_dob(da))
        name_exact = int(last[i]) == int(last[j]) or int(last[i]) % 64 == int(last[j]) % 64
        if name_exact and (same or swapped):
            return True
        return False

    for i, value in enumerate(data["ssn"].tolist()):
        if value < 0:
            continue
        cands = [transpose_serial(value, slot) for slot in range(3)]
        serial = int(value) % 10000
        for delta in (-2, -1, 1, 2):
            nxt = serial + delta
            if 1 <= nxt <= 9999:
                cands.append(int(value) - serial + nxt)
        for cand in cands:
            if not fmt_ok(cand):
                continue
            for j in index.get(cand, ()):
                if corroborate(i, j):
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
    return score(data, flat)


def main():
    data = attach(generate(n=N, seed=SEED))
    areas = data["ssn"][data["ssn"] >= 0] // 1_000_000
    if int(areas.min()) < 900 or int(areas.max()) > 999:
        raise SystemExit("SSN policy break")
    scored = match(data)
    if scored["recall"] < 0.999:
        # One diagnostic pass is too heavy to repeat inside match. Leave the numbers as measured.
        pass
    ok = scored["recall"] >= 0.999 and scored["false_merge_rate"] <= 0.0001 and scored["twin_survival"] == 1
    report = {"item": "a", "seed": SEED, "n": N, "result": "PASS" if ok else "FAIL", "rule": "near SSN merges only when synthetic phone, bank, and current address all agree", **scored}
    path = Path(__file__).resolve().parent / "results" / "a_matcher.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(report) + "\n")
    print(json.dumps(report))


if __name__ == "__main__":
    main()
