"""SIMULATION chart writer. Pillow PNG, no external style kit."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "sims" / "results" / "charts"
BG = (26, 18, 14)
INK = (243, 230, 208)
MUTED = (203, 184, 154)
GRID = (90, 70, 56)
COLORS = [
    (224, 122, 61),
    (240, 196, 138),
    (142, 200, 195),
    (212, 224, 155),
    (224, 122, 122),
    (168, 156, 214),
    (232, 168, 92),
    (120, 168, 132),
    (196, 164, 196),
]


def font(size):
    return ImageFont.load_default() if size <= 16 else ImageFont.load_default(size=size)


def new(w, h):
    image = Image.new("RGB", (w, h), BG)
    return image, ImageDraw.Draw(image)


def axes(draw, box, title, xlabel, ylabel):
    left, top, right, bottom = box
    draw.text((left, 24), title, fill=INK, font=font(22))
    draw.line((left, top, left, bottom), fill=GRID, width=2)
    draw.line((left, bottom, right, bottom), fill=GRID, width=2)
    draw.text((left, bottom + 28), xlabel, fill=MUTED, font=font(16))
    draw.text((left + 8, top + 4), ylabel, fill=MUTED, font=font(16))


def series_chart(path, title, ylabel, rows, ymin=None, ymax=None, xlabel="Year"):
    image, draw = new(1280, 720)
    box = (80, 90, 980, 620)
    axes(draw, box, title, xlabel, ylabel)
    left, top, right, bottom = box
    xs, ys = [], []
    for _, points in rows:
        xs.extend(point[0] for point in points)
        ys.extend(point[1] for point in points)
    if not xs:
        image.save(path)
        return
    x0, x1 = min(xs), max(xs) or 1
    y0 = 0 if ymin is None else ymin
    y1 = (max(ys) * 1.05) if ymax is None else ymax
    if y1 <= y0:
        y1 = y0 + 1

    def xy(x, y):
        px = left + (x - x0) / (x1 - x0 or 1) * (right - left)
        py = bottom - (y - y0) / (y1 - y0) * (bottom - top)
        return px, py

    for tick in (y0, (y0 + y1) / 2, y1):
        _, py = xy(x0, tick)
        draw.line((left, py, right, py), fill=GRID)
        draw.text((8, py - 8), f"{tick:.2f}", fill=MUTED, font=font(14))
    for i, (name, points) in enumerate(rows):
        color = COLORS[i % len(COLORS)]
        coords = [xy(x, y) for x, y in points]
        if len(coords) >= 2:
            draw.line(coords, fill=color, width=3)
        draw.rectangle((1010, 100 + i * 36, 1034, 116 + i * 36), fill=color)
        draw.text((1044, 96 + i * 36), name, fill=INK, font=font(16))
    image.save(path)


def bars(path, title, labels, values, ylabel):
    image, draw = new(1280, 720)
    draw.text((60, 24), title, fill=INK, font=font(22))
    if not values:
        image.save(path)
        return
    top, bottom, left, right = 100, 600, 160, 1180
    peak = max(values) or 1
    width = (right - left) / len(values)
    for i, (label, value) in enumerate(zip(labels, values)):
        x0 = left + i * width + 12
        x1 = left + (i + 1) * width - 12
        y = bottom - (value / peak) * (bottom - top)
        draw.rectangle((x0, y, x1, bottom), fill=COLORS[i % len(COLORS)])
        draw.text((x0, bottom + 16), label, fill=MUTED, font=font(14))
        draw.text((x0, y - 22), f"{value:.3g}", fill=INK, font=font(14))
    draw.line((left, top, left, bottom), fill=GRID, width=2)
    draw.line((left, bottom, right, bottom), fill=GRID, width=2)
    draw.text((left, 70), ylabel, fill=MUTED, font=font(16))
    image.save(path)


def write_all(stress, citizens, reconcile):
    OUT.mkdir(parents=True, exist_ok=True)
    gini_rows, top_rows, frozen_rows, border_rows = [], [], [], []
    for run in stress["runs"]:
        points = run["series"]
        gini_rows.append((run["scenario"], [(p["year"], p["giniBeings"]) for p in points]))
        top_rows.append((run["scenario"], [(p["year"], p["top10"]) for p in points]))
        frozen_rows.append((run["scenario"], [(p["year"], p["frozenLeaf"]) for p in points]))
        border_rows.append((run["scenario"], [(p["year"], p["borderLeaf"]) for p in points]))
    series_chart(OUT / "gini-beings.png", "Being-level Gini, SIMULATION", "Gini", gini_rows, ymax=1)
    series_chart(OUT / "top10-share.png", "Top-10 being share, SIMULATION", "Share", top_rows, ymax=1)
    series_chart(OUT / "frozen-leaf.png", "Frozen Leaf, SIMULATION", "Leaf", frozen_rows)
    series_chart(OUT / "border-leaf.png", "Steward border Leaf, SIMULATION", "Leaf", border_rows)
    official = next(run for run in citizens["runs"] if run["n"] == citizens["official_n"])
    pay = official["payment"]["schedules"]
    cum_rows = []
    for schedule, block in pay.items():
        for case in ("nacha_2013", "nacha_2013_x2"):
            intended = block[case]["guard"]["intended"] or 1
            cum = block[case]["guard"]["cum_paid"]
            cum_rows.append((f"{schedule} {case}", [(day, value / intended) for day, value in enumerate(cum)]))
    series_chart(OUT / "paid-by-day.png", "Share paid by day, SIMULATION", "Share of intended", cum_rows, ymax=1, xlabel="Day")
    guard = pay["big_bang"]["nacha_2013"]["guard"]["reclamation"]
    cents = 100
    bars(
        OUT / "reclamation.png",
        "Post-death recovery, big-bang, SIMULATION",
        ["no 210", "210 empty", "210 50pct", "210 full ACH"],
        [
            guard["without_31cfr210_cents"] / cents,
            guard["with_31cfr210_lower_cents"] / cents,
            guard["with_31cfr210_point_cents"] / cents,
            guard["with_31cfr210_upper_cents"] / cents,
        ],
        "Sample dollars",
    )
    labels = [str(run["n"]) for run in citizens["runs"]]
    recall = [run["payment"]["match"]["duplicate_recall"] for run in citizens["runs"]]
    bars(OUT / "scale-recall.png", "Duplicate recall by sample size, SIMULATION", labels, recall, "Recall")
    drift = [(row["year"], row["drift"]) for row in reconcile.get("yearsOut", [])]
    series_chart(OUT / "recon-drift.png", "Nightly rebuild drift at each year end, SIMULATION", "Thousandths", [("drift", drift)] if drift else [("drift", [(1, 0)])], ymax=1)
