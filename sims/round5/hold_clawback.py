"""Item (c). Death-feed hold plus clawback. SIMULATION. Seed 20261109."""
import json
from pathlib import Path

import numpy as np

SEED = 20261109
rng = np.random.Generator(np.random.PCG64(SEED + 60))
n = 2_000_000
citizen = rng.random(n) < (245_300_000 / 267_181_678)
incarcerated = rng.random(n) < 0.005
unbanked = rng.random(n) < 0.042
dead = rng.random(n) < 0.003
age = rng.integers(0, 365, size=n)
lag = rng.integers(30, 181, size=n)
intended = citizen & ~incarcerated
# Among the dead who are otherwise intended.
dead_intended = intended & dead
scale = 245_300_000 / max(1, int(citizen.sum()))
rows = []
for hold in range(0, 8):
    caught = dead_intended & (lag <= age + hold)
    missed = dead_intended & ~caught
    paid_day = hold  # same-day rail
    paid7 = 1.0 if paid_day <= 7 else 0.0
    missed_n = int(missed.sum())
    ach = missed & ~unbanked
    card = missed & unbanked
    for claw_name, ach_back, card_back in (
        ("none", 0.0, 0.0),
        ("ach_empty", 0.0, 0.0),
        ("ach_half_UNVERIFIED", 0.5, 0.0),
        ("ach_full", 1.0, 0.0),
        ("ach_full_and_card_half_UNVERIFIED", 1.0, 0.5),
    ):
        recovered = ach_back * int(ach.sum()) + card_back * int(card.sum())
        net = missed_n - recovered
        payments = int(intended.sum())
        rows.append({
            "hold": hold,
            "clawback": claw_name,
            "paid_by_day_7": paid7,
            "gross_misdirected": missed_n / payments,
            "net_misdirected": net / payments,
            "net_people_at_245_3M": net * scale,
            "caught_before_pay": int(caught.sum()) / max(1, int(dead_intended.sum())),
        })
eligible = [row for row in rows if row["paid_by_day_7"] >= 0.95]
best = min(eligible, key=lambda row: (row["net_misdirected"], row["hold"]))
report = {
    "item": "c",
    "seed": SEED,
    "result": "PASS" if best["paid_by_day_7"] >= 0.95 and best["net_misdirected"] < 0.001 else "FAIL",
    "bar": "pay by day 7 and keep net misdirection under 0.1 percent",
    "best": best,
    "note": "Card recovery and the half rate are UNVERIFIED. ACH-full is the upper bound of 31 CFR 210 when the money is still there. Empty ACH matches no clawback.",
    "grid": rows,
}
path = Path(__file__).resolve().parent / "results" / "c_hold_clawback.json"
path.parent.mkdir(parents=True, exist_ok=True)
path.write_text(json.dumps({k: v for k, v in report.items() if k != "grid"}) + "\n")
(path.parent / "c_hold_clawback_grid.json").write_text(json.dumps(rows) + "\n")
print(json.dumps({"result": report["result"], "best": best}))
