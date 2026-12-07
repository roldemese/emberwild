"""Items 2 and 3. SIMULATION. Seed 20261109."""
import json
from pathlib import Path

import numpy as np

SEED = 20261109
HERE = Path(__file__).resolve().parent
RESULTS = HERE / "results"
SCALES = {
    "236M": 236_000_000,
    "240.8M_cvap": 240_800_000,
    "245.14M": 245_140_000,
    "245.3M": 245_300_000,
    "245.46M": 245_460_000,
}
CAP = 25_000_000


def death_hold():
    rng = np.random.Generator(np.random.PCG64(SEED + 2))
    age = rng.integers(0, 365, size=2_000_000)
    lag = rng.integers(30, 181, size=2_000_000)
    rows = []
    smallest = None
    for hold in range(0, 181):
        caught = float(np.mean(lag <= age + hold))
        paid7 = 1.0 if hold <= 7 else 0.0
        joint = caught >= 0.995 and paid7 >= 0.95
        rows.append({"hold": hold, "caught": caught, "paid_by_day_7": paid7, "both": joint})
        if smallest is None and caught >= 0.995:
            smallest = hold
    return {
        "item": 2,
        "seed": SEED,
        "n": 2_000_000,
        "result": "FAIL" if smallest is None or smallest > 7 else "PASS",
        "bar": "a hold of 7 days or less catches at least 99.5 percent and still pays by day 7",
        "caught_day_0": rows[0]["caught"],
        "caught_day_7": rows[7]["caught"],
        "smallest_hold_for_99_5": smallest,
        "paid7_at_that_hold": 0.0 if smallest and smallest > 7 else 1.0,
        "any_hold_meets_both": any(row["both"] for row in rows),
        "curve": rows,
    }


def windows():
    rng = np.random.Generator(np.random.PCG64(SEED + 3))
    n = 400_000
    citizen = rng.random(n) < (245_300_000 / 267_181_678)
    incarcerated = rng.random(n) < 0.005
    intended = citizen & ~incarcerated
    ratio = float(intended.sum() / max(1, citizen.sum()))
    out = {"item": 3, "seed": SEED, "intended_per_citizen": ratio, "cap": CAP, "scales": {}}
    for name, scale in SCALES.items():
        national = ratio * scale
        rows = []
        for w in range(1, 41):
            peak = national / w
            packed = w > 7
            paid7 = 1.0
            spread_paid7 = min(7, w) / w
            rows.append({
                "windows": w,
                "peak": peak,
                "packed_pays_by_day_7": paid7 >= 0.95,
                "packed_within_cap": peak <= CAP,
                "packed_both": peak <= CAP and paid7 >= 0.95,
                "spread_paid_by_day_7": spread_paid7,
                "spread_both": peak <= CAP and spread_paid7 >= 0.95,
            })
        both = [row["windows"] for row in rows if row["packed_both"]]
        out["scales"][name] = {
            "national_intended": national,
            "minimum_windows": both[0] if both else None,
            "windows_that_pass_both_when_packed_into_7_days": both,
            "spread_one_per_day_passes": [row["windows"] for row in rows if row["spread_both"]],
        }
    out["result"] = "PASS" if all(block["minimum_windows"] for block in out["scales"].values()) else "FAIL"
    return out


def main():
    RESULTS.mkdir(parents=True, exist_ok=True)
    death = death_hold()
    (RESULTS / "02_death_hold.json").write_text(json.dumps({k: v for k, v in death.items() if k != "curve"}) + "\n")
    (RESULTS / "02_death_hold_curve.json").write_text(json.dumps(death["curve"]) + "\n")
    windows_report = windows()
    (RESULTS / "03_windows.json").write_text(json.dumps(windows_report) + "\n")
    print("item2", death["result"], "day0", round(death["caught_day_0"], 4), "day7", round(death["caught_day_7"], 4), "hold99.5", death["smallest_hold_for_99_5"])
    for name, block in windows_report["scales"].items():
        print("item3", name, "min", block["minimum_windows"], "national", round(block["national_intended"]))


if __name__ == "__main__":
    main()
