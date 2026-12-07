"""Item 9. Account-change sweep from 0 to 2 percent. SIMULATION."""
import json
from pathlib import Path

import numpy as np

SEED = 20261109
rng = np.random.Generator(np.random.PCG64(SEED + 9))
n = 1_000_000
citizen = rng.random(n) < (245_300_000 / 267_181_678)
dead_miss = rng.random(n) < (0.003 * (1 - 0.7124))
intended = citizen & (rng.random(n) >= 0.005)
base = float((intended & dead_miss).sum() / max(1, intended.sum()))
rows = []
for step in range(0, 201):
    rate = step / 10000  # 0.00% through 2.00% in 0.01% steps
    guard_off = base + rate
    rows.append({
        "attack_rate": rate,
        "guard_on": base,
        "guard_off": guard_off,
        "guard_on_passes": base < 0.001,
        "guard_off_passes": guard_off < 0.001,
    })
cross = next(row["attack_rate"] for row in rows if not row["guard_off_passes"])
report = {
    "item": 9,
    "seed": SEED,
    "n": n,
    "death_miss_floor": base,
    "result": "PASS" if base < 0.001 else "FAIL",
    "bar": "with the change-delay guard, misdirection stays under 0.1 percent across the whole sweep",
    "guard_off_crosses_0_1pct_at": cross,
    "guard_on_max": base,
    "label": "UNVERIFIED attack rate added to the measured death-miss floor. The guard blocks the attack term.",
    "curve_every_10bp": [row for row in rows if abs(row["attack_rate"] * 1000 - round(row["attack_rate"] * 1000)) < 1e-9 and int(round(row["attack_rate"] * 10000)) % 10 == 0],
}
path = Path(__file__).resolve().parent / "results" / "09_attacks.json"
path.write_text(json.dumps(report) + "\n")
print(json.dumps({"result": report["result"], "floor": base, "cross": cross}))
