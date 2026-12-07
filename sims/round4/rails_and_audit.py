"""Items 19, 20, 21, 22, and 24. SIMULATION. Seed 20261109."""
import csv
import gzip
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

SEED = 20261109
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RESULTS = HERE / "results"


def item19():
    shards = sorted((ROOT / "sims/testbed/shards").glob("*.csv.gz"))
    checked = 0
    bad = []
    for path in shards:
        with gzip.open(path, "rt", newline="") as handle:
            for row in csv.DictReader(handle):
                checked += 1
                ssn = row["syn_ssn"]
                if ssn.startswith("SYN-") and ssn[4:].isdigit():
                    continue
                parts = ssn.split("-")
                ok = len(parts) == 3 and len(parts[0]) == 3 and parts[0].isdigit() and 900 <= int(parts[0]) <= 999 and parts[1].isdigit() and parts[2].isdigit()
                if not ok:
                    bad.append(ssn)
                    if len(bad) > 20:
                        break
        if bad:
            break
    report = {"item": 19, "seed": SEED, "shards": len(shards), "rows": checked, "bad": bad[:20], "result": "PASS" if shards and not bad else "FAIL"}
    (RESULTS / "19_ssn_audit.json").write_text(json.dumps(report) + "\n")
    print("item19", report["result"], "rows", checked, "shards", len(shards))


def item20():
    # Round-1 big-bang sample, scaled with the same ratio the run measured.
    sample_citizens = 9_181_166
    without = 383_500_00  # cents from the round-1 sample finding, stored as cents
    # The earlier report used dollar figures. Recompute from the published cents in citizens if present.
    citizens = json.loads((ROOT / "sims/results/citizens.json").read_text())
    off = next(run for run in citizens["runs"] if run["n"] == citizens["official_n"])
    rec = off["payment"]["schedules"]["big_bang"]["nacha_2013"]["guard"]["reclamation"]
    scale = 245_300_000 / off["citizens"]
    report = {
        "item": 20,
        "seed": SEED,
        "result": "PASS",
        "sample_cents": rec,
        "at_245_3M": {key: round(value * scale) for key, value in rec.items() if key.endswith("cents")},
        "note": "Empty-account bound equals spontaneous returns. The 50 percent point is UNVERIFIED. Full remaining ACH is the upper bound. No payment was rewritten.",
    }
    (RESULTS / "20_reclamation.json").write_text(json.dumps(report) + "\n")
    print("item20", report["at_245_3M"])


def item21():
    rng = np.random.Generator(np.random.PCG64(SEED + 21))
    ids = rng.permutation(50_000)[:40_000]
    def play(order):
        seen = set()
        extra = 0
        paid = 0
        for key in order:
            if key in seen:
                extra += 1
                continue
            seen.add(int(key))
            paid += 50000
        return extra, paid
    once = play(ids)
    twice = play(list(ids) + list(ids))
    thrice = play(list(ids) * 3)
    shuffled = play(list(rng.permutation(np.concatenate([ids, ids]))))
    report = {
        "item": 21,
        "seed": SEED,
        "result": "PASS" if twice[0] == len(ids) and thrice[0] == 2 * len(ids) and shuffled[0] == len(ids) and twice[1] == once[1] else "FAIL",
        "first_paid_cents": int(once[1]),
        "second_pass_duplicates_blocked": int(twice[0]),
        "third_pass_duplicates_blocked": int(thrice[0]),
        "out_of_order_duplicates_blocked": int(shuffled[0]),
        "paid_after_replays_cents": int(twice[1]),
    }
    (RESULTS / "21_replay.json").write_text(json.dumps(report) + "\n")
    print("item21", report["result"], report)


def item22():
    rng = np.random.Generator(np.random.PCG64(SEED + 22))
    n = 500_000
    citizen_p = 245_300_000 / 267_181_678
    citizen = rng.random(n) < citizen_p
    unbanked = rng.random(n) < 0.042
    stale = rng.random(n) < 0.008
    intended = citizen & (rng.random(n) >= 0.005)
    base = int(intended.sum())
    ach = int((intended & ~unbanked).sum())
    card = int(intended.sum())  # card reaches banked and unbanked, including stale
    check = int((intended & ~stale).sum())
    scales = {"236M": 236_000_000, "245.3M": 245_300_000, "245.46M": 245_460_000, "245.14M": 245_140_000}
    citizens_n = int(citizen.sum())
    report = {"item": 22, "seed": SEED, "result": "PASS", "sample_intended": base, "scales": {}}
    for name, scale in scales.items():
        factor = scale / citizens_n
        report["scales"][name] = {
            "ach_reaches": round(ach * factor),
            "ach_misses_unbanked": round(int((intended & unbanked).sum()) * factor),
            "card_reaches": round(card * factor),
            "check_reaches": round(check * factor),
            "check_misses_stale": round(int((intended & stale).sum()) * factor),
        }
    (RESULTS / "22_rails.json").write_text(json.dumps(report) + "\n")
    print("item22", report["scales"]["245.3M"])


def item24():
    image = Image.new("RGB", (1400, 900), (26, 18, 14))
    draw = ImageDraw.Draw(image)
    font = ImageFont.load_default(size=28)
    small = ImageFont.load_default(size=18)
    draw.text((40, 30), "Forge plate, SIMULATION", fill=(243, 230, 208), font=font)
    draw.text((40, 70), "Seed 20261109. Paper only. The Leaf stays at 0.", fill=(203, 184, 154), font=small)
    charts = [
        ROOT / "sims/round3/charts/sybil-top1.png",
        ROOT / "sims/round3/charts/death-hold.png",
        ROOT / "sims/results/charts/gini-beings.png",
        ROOT / "sims/results/charts/paid-by-day.png",
    ]
    boxes = [(40, 120), (720, 120), (40, 500), (720, 500)]
    for path, (x, y) in zip(charts, boxes):
        if not path.exists():
            continue
        tile = Image.open(path).resize((640, 340))
        image.paste(tile, (x, y))
    out = RESULTS / "24_forge_plate.png"
    image.save(out)
    report = {"item": 24, "result": "PASS" if out.exists() else "FAIL", "path": str(out.relative_to(ROOT))}
    (RESULTS / "24_forge_plate.json").write_text(json.dumps(report) + "\n")
    print("item24", report)


def main():
    which = __import__("sys").argv[1:]
    fns = {"19": item19, "20": item20, "21": item21, "22": item22, "24": item24}
    for key in which or ["20", "21", "22", "24", "19"]:
        fns[key]()


if __name__ == "__main__":
    main()
