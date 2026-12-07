"""Item (d). Card and check mixes for the people ACH misses. SIMULATION."""
import json
from pathlib import Path

import numpy as np

SEED = 20261109
rng = np.random.Generator(np.random.PCG64(SEED + 70))
n = 1_000_000
citizen = rng.random(n) < (245_300_000 / 267_181_678)
unbanked = rng.random(n) < 0.042
stale = rng.random(n) < 0.008
card_fail = rng.random(n) < 0.01
intended = citizen & (rng.random(n) >= 0.005)
missed = intended & unbanked
scale = 245_300_000 / max(1, int(citizen.sum()))
base = int(missed.sum())

def cover(mask):
    got = int((missed & mask).sum())
    return {"sample": got, "at_245_3M": round(got * scale), "share_of_unbanked": got / base}

mixes = {
    "card_for_all": cover(np.ones(n, dtype=bool)),
    "check_for_all": cover(~stale),
    "card_then_check_if_card_fails": cover(~card_fail | (card_fail & ~stale)),
    "card_except_stale_then_check": cover(~stale | (stale & ~card_fail)),
    "half_card_half_check": cover((np.arange(n) % 2 == 0) | ((np.arange(n) % 2 == 1) & ~stale)),
}
report = {
    "item": "d",
    "seed": SEED,
    "result": "PASS" if mixes["card_then_check_if_card_fails"]["share_of_unbanked"] >= 0.99 else "FAIL",
    "unbanked_intended_at_245_3M": round(base * scale),
    "ach_covers": 0,
    "mixes": mixes,
    "note": "Card issuance failure is an UNVERIFIED 1 percent. Stale mail blocks a check and does not block a card.",
}
path = Path(__file__).resolve().parent / "results" / "d_unbanked.json"
path.write_text(json.dumps(report) + "\n")
print(json.dumps(report))
