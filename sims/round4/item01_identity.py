"""Item 1. Hard identity draw at 10 million. SIMULATION. Seed 20261109."""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "round3"))
from identity import generate, match_corroborated  # noqa: E402

HERE = Path(__file__).resolve().parent
N = 10_000_000


def main():
    data = generate(n=N, seed=20261109)
    areas = data["ssn"][data["ssn"] >= 0] // 1_000_000
    if int(areas.min()) < 900 or int(areas.max()) > 999:
        raise SystemExit("SSN policy break")
    if int((data["ssn"] < 0).sum()) and not np.all(data["ssn"][data["ssn"] < 0] < 0):
        raise SystemExit("SYN token break")
    scored = match_corroborated(data)
    recall_ok = scored["recall"] >= 0.99
    false_ok = scored["false_merge_rate"] <= 0.0001 and scored["twin_survival"] == 1
    house_ok = scored["household_survival"] == 1 and scored["phonetic_survival"] == 1
    report = {
        "item": 1,
        "seed": 20261109,
        "n": N,
        "result": "PASS" if recall_ok and false_ok and house_ok else "FAIL",
        **scored,
    }
    out = HERE / "results" / "01_identity_10m.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report) + "\n")
    print(json.dumps(report))


if __name__ == "__main__":
    main()
