"""Follow-up to item 1. Refuse a merge of exact name and exact birthday unless the SSN matches exactly.

SIMULATION. Seed 20261109. One million rows, 9xx only.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "round3"))
from identity import generate, find_roots, link, score, spell, swap_dob, transpose_serial, fmt_ok  # noqa: E402


def match_tighter(data):
    n = len(data["ssn"])
    parent = np.arange(n, dtype=np.int32)
    index = {}
    for i, value in enumerate(data["ssn"].tolist()):
        if value >= 0:
            index.setdefault(int(value), []).append(i)
    for hits in index.values():
        for other in hits[1:]:
            link(parent, hits[0], other)

    def ok(i, j, near):
        if i == j:
            return False
        if int(data["first"][i]) != int(data["first"][j]):
            return False
        da, db = int(data["dob"][i]), int(data["dob"][j])
        same_name = spell(data["last"][i]) == spell(data["last"][j])
        # Exact name and exact birthday merge only on an exact SSN, which was handled above.
        if same_name and da == db:
            return False
        swapped = da != db and (da == swap_dob(db) or db == swap_dob(da))
        dist = 0 if same_name else 1 if spell(data["last"][i])[0] != spell(data["last"][j])[0] and spell(data["last"][i])[1:] == spell(data["last"][j])[1:] else 2
        if near == "transpose" and dist <= 1 and swapped:
            return True
        if near == "off" and dist == 0 and swapped:
            return True
        return False

    for i, value in enumerate(data["ssn"].tolist()):
        if value < 0:
            continue
        cands = [("transpose", transpose_serial(value, slot)) for slot in range(3)]
        serial = int(value) % 10000
        cands.append(("off", int(value) - serial + ((serial % 9999) + 1)))
        for kind, cand in cands:
            if not fmt_ok(cand):
                continue
            for j in index.get(cand, []):
                if ok(i, j, kind):
                    link(parent, i, j)
    return score(data, find_roots(parent))


def main():
    data = generate(n=1_000_000, seed=20261109)
    scored = match_tighter(data)
    recall_ok = scored["recall"] >= 0.99
    false_ok = scored["false_merge_rate"] <= 0.0001 and scored["twin_survival"] == 1
    report = {
        "item": "1b",
        "seed": 20261109,
        "n": 1_000_000,
        "result": "PASS" if recall_ok and false_ok and scored["household_survival"] == 1 else "FAIL",
        **scored,
    }
    path = Path(__file__).resolve().parent / "results" / "01b_tighter.json"
    path.write_text(json.dumps(report) + "\n")
    print(json.dumps(report))


if __name__ == "__main__":
    main()
