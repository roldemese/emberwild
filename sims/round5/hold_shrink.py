"""Shrink the people still misdirected after a day-6 hold. SIMULATION. Seed 20261109.

The leftover after full ACH clawback is the unbanked slice.
A check that has not been cashed can be voided when the death feed arrives.
Presentment day is a paper assumption, not a cited Treasury rate.
"""
import json
from pathlib import Path

import numpy as np

SEED = 20261109
N = 2_000_000
CITIZENS = 245_300_000
rng = np.random.Generator(np.random.PCG64(SEED + 60))
citizen = rng.random(N) < (CITIZENS / 267_181_678)
incarcerated = rng.random(N) < 0.005
unbanked = rng.random(N) < 0.042
dead = rng.random(N) < 0.003
age = rng.integers(0, 365, size=N)
lag = rng.integers(30, 181, size=N)
intended = citizen & ~incarcerated
dead_intended = intended & dead
report_in = lag - age
scale = CITIZENS / max(1, int(citizen.sum()))
payments = int(intended.sum())


def people(mask):
    return float(int(mask.sum()) * scale)


def row(name, paid_by_day_7, net_mask, note):
    net_n = int(net_mask.sum())
    return {
        "mix": name,
        "paid_by_day_7": paid_by_day_7,
        "net_misdirected": net_n / payments,
        "net_people_at_245_3M": net_n * scale,
        "note": note,
    }


banked_dead = dead_intended & ~unbanked
unbanked_dead = dead_intended & unbanked
# ACH full clawback recovers every banked miss, whenever the feed arrives.
# What remains is unbanked deaths whose report is still out when their instrument can no longer be stopped.
missed6 = report_in > 6
baseline = unbanked_dead & missed6
hold7 = unbanked_dead & (report_in > 7)
rows = [
    row(
        "day6_ach_full_card_stays",
        1.0,
        baseline,
        "The previous mix. Card is not clawed back. This is the 10,953.",
    ),
    row(
        "day7_feed_before_unbanked_card",
        1.0,
        hold7,
        "ACH still pays on day 6 and is fully reclaimed. The unbanked card waits for the day-7 feed.",
    ),
]
for present in (7, 14, 30, 60, 90, 180):
    # Banked people have funds on day 6. Unbanked checks are in hand only if presentment is by day 7.
    in_hand = float((intended & ~unbanked).sum()) / payments
    if present <= 7:
        in_hand = 1.0
    left = unbanked_dead & (report_in > present)
    rows.append(row(
        f"check_void_before_day_{present}",
        round(in_hand, 6),
        left,
        "Unbanked are paid by check. The check is voided if the feed arrives before this presentment day. "
        "Presentment day is an assumption. ACH is still fully reclaimed.",
    ))

baseline_people = rows[0]["net_people_at_245_3M"]
# Exact age/lag table. age 0..364, lag 30..180, every pair equally likely.
ages = np.arange(365)
lags = np.arange(30, 181)
gap = lags[None, :] - ages[:, None]
exact_share = {str(cut): float((gap > cut).mean()) for cut in (6, 7, 14, 30, 60, 90, 180)}
exact_people = {cut: baseline_people * (exact_share[cut] / exact_share["6"]) for cut in exact_share}
eligible = [item for item in rows if item["paid_by_day_7"] >= 0.95]
best = min(eligible, key=lambda item: item["net_people_at_245_3M"])
report = {
    "item": "hold-shrink",
    "seed": SEED,
    "n": N,
    "baseline_people": baseline_people,
    "best": best,
    "shrink_people": baseline_people - best["net_people_at_245_3M"],
    "result": "PASS" if best["net_people_at_245_3M"] < baseline_people and best["paid_by_day_7"] >= 0.95 else "FAIL",
    "bar": "fewer than the day-6 leftover, and at least 95 percent paid by day 7",
    "exact_share_of_age_lag_pairs_still_out": exact_share,
    "exact_people_if_the_10953_follows_the_table": exact_people,
    "rows": rows,
}
path = Path(__file__).resolve().parent / "results" / "c_hold_shrink.json"
path.write_text(json.dumps(report) + "\n")
print(json.dumps({"result": report["result"], "baseline": baseline_people, "best": best, "rows": rows}))
