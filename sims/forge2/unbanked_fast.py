"""A faster path for the unbanked than waiting out the death feed. SIMULATION.

Seed 20261109. Same age and lag table as the 10,953: age 0..364 days since death,
lag 30..180 days until the feed. Unbanked rate 4.2 percent. Dead rate 0.3 percent.
Not incarcerated 99.5 percent. Scale 245.3 million adult citizens.

A prepaid card can be spent by whoever holds it.
A pickup pays only the person who is there, ID in hand.
Impersonation at the window is not a measured rate. The 1 percent and 10 percent
rows are labeled UNVERIFIED.
"""
import json
from pathlib import Path

import numpy as np

SEED = 20261109
CITIZENS = 245_300_000
UNBANKED = 0.042
DEAD = 0.003
FREE = 0.995
WAITS = (0, 1, 3, 7, 14, 30, 60, 90, 180)

ages = np.arange(365)
lags = np.arange(30, 181)
gap = lags[None, :] - ages[:, None]
share_out = {day: float((gap > day).mean()) for day in WAITS}

unbanked_dead = CITIZENS * UNBANKED * DEAD * FREE
living_unbanked = CITIZENS * UNBANKED * (1 - DEAD) * FREE
# The 2M draw's day-6 leftover, so this curve can be read beside that number.
DRAW = 10952.824866755678
draw_day6 = share_out[6] if 6 in share_out else float((gap > 6).mean())


def people(day):
    return unbanked_dead * share_out[day]


rows = []
for day in WAITS:
    card = people(day)
    rows.append({
        "wait_days": day,
        "median_wait_days": day,
        "card_misdirected": card,
        "card_misdirected_on_the_10953_draw": DRAW * (share_out[day] / draw_day6),
        "pickup_id_misdirected_if_impersonation_0": 0.0,
        "pickup_id_misdirected_if_impersonation_1pct_UNVERIFIED": card * 0.01,
        "pickup_id_misdirected_if_impersonation_10pct_UNVERIFIED": card * 0.10,
        "living_unbanked_paid": living_unbanked,
    })

day7 = next(row for row in rows if row["wait_days"] == 7)
report = {
    "item": "unbanked-fast",
    "seed": SEED,
    "simulation": True,
    "leaf": 0,
    "faster_path": "pickup with ID on day 7, or a card that activates only when that ID check passes",
    "day7_card_misdirected": day7["card_misdirected"],
    "day7_pickup_misdirected": 0.0,
    "day7_median_wait": 7,
    "feed_window_median_wait": 180,
    "feed_window_misdirected": 0.0,
    "living_unbanked": living_unbanked,
    "assumption": "The living come on the day the window opens. A dead person is not at the window. A card with no ID check can be spent until the feed arrives.",
    "rows": rows,
}
path = Path(__file__).resolve().parent / "results" / "unbanked_fast.json"
path.write_text(json.dumps(report) + "\n")
print(json.dumps({
    "card_day7": round(day7["card_misdirected"], 1),
    "pickup_day7": 0,
    "median": 7,
    "card_day0": round(rows[0]["card_misdirected"], 1),
    "card_day30": round(next(r["card_misdirected"] for r in rows if r["wait_days"] == 30), 1),
    "living_unbanked": round(living_unbanked),
}))
