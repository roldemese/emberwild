"""What the day-180 zero does if the feed runs past 180 days. SIMULATION."""
import json
from pathlib import Path

import numpy as np

SEED = 20261109
N = 2_000_000
rng = np.random.Generator(np.random.PCG64(SEED + 61))
citizen = rng.random(N) < (245_300_000 / 267_181_678)
incarcerated = rng.random(N) < 0.005
unbanked = rng.random(N) < 0.042
dead = rng.random(N) < 0.003
age = rng.integers(0, 365, size=N)
# The original draw capped the lag at 180. This one lets it run to a year.
lag = rng.integers(30, 366, size=N)
intended = citizen & ~incarcerated
scale = 245_300_000 / max(1, int(citizen.sum()))
payments = int(intended.sum())
report_in = lag - age
def people(day):
    return int((intended & dead & unbanked & (report_in > day)).sum()) * scale

in_hand = float((intended & ~unbanked).sum()) / payments
left_180 = people(180)
left_365 = people(365)
report = {
    "item": "hold-lag-cap",
    "seed": SEED,
    "lag": "30 to 365 days, instead of 30 to 180",
    "paid_by_day_7": round(in_hand, 6),
    "net_people_if_void_on_day_180": left_180,
    "net_people_if_void_on_day_365": left_365,
    "result": "FAIL" if left_180 > 0 else "PASS",
    "reading": "The day-180 zero was the lag cap. A feed that can take a year leaves about 5,478. Voiding on day 365 zeros that draw too, and the living unbanked wait a year.",
}
path = Path(__file__).resolve().parent / "results" / "c_hold_lag_cap.json"
path.write_text(json.dumps(report) + "\n")
print(json.dumps(report))
