"""Write the round-3 layer log, the pass/fail table, and the charts."""
import csv
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
BG = (26, 18, 14)
INK = (243, 230, 208)
MUTED = (203, 184, 154)
GRID = (90, 70, 56)
COLORS = [(224, 122, 61), (142, 200, 195), (240, 196, 138), (212, 224, 155), (224, 122, 122)]


def font(size):
    return ImageFont.load_default(size=size)


def chart_lines(path, title, xlabel, ylabel, series, ymax=None):
    image = Image.new("RGB", (1280, 720), BG)
    draw = ImageDraw.Draw(image)
    left, top, right, bottom = 90, 90, 980, 620
    draw.text((left, 24), title, fill=INK, font=font(22))
    draw.line((left, top, left, bottom), fill=GRID, width=2)
    draw.line((left, bottom, right, bottom), fill=GRID, width=2)
    draw.text((left, bottom + 28), xlabel, fill=MUTED, font=font(16))
    ys = [y for _, points in series for _, y in points]
    y1 = ymax if ymax is not None else max(ys + [1]) * 1.05
    xs = [x for _, points in series for x, _ in points]
    x0, x1 = min(xs), max(xs)

    def xy(x, y):
        return (
            left + (x - x0) / (x1 - x0 or 1) * (right - left),
            bottom - y / y1 * (bottom - top),
        )

    for i, (name, points) in enumerate(series):
        color = COLORS[i % len(COLORS)]
        coords = [xy(x, y) for x, y in points]
        if len(coords) > 1:
            draw.line(coords, fill=color, width=3)
        draw.rectangle((1010, 110 + i * 36, 1034, 126 + i * 36), fill=color)
        draw.text((1044, 104 + i * 36), name, fill=INK, font=font(16))
    image.save(path)


def rows_from(layers, suite):
    out = []
    for layer in layers:
        for check in layer["checks"]:
            out.append({
                "layer": layer["layer"],
                "title": layer["title"],
                "check": check["name"],
                "result": check["result"],
                "measured": check.get("measured", ""),
                "worst_case": check.get("worst") or check.get("worst_case") or "",
                "suite": suite,
            })
    return out


def main():
    leaf = json.loads((HERE / "leaf.json").read_text())
    ident = json.loads((HERE / "identity.json").read_text())
    layers = sorted(leaf["layers"] + ident["layers"], key=lambda row: row["layer"])
    lines = [
        "# Round 3 layers",
        "",
        "SIMULATION. Paper only. Seed 20261109. The Leaf engine was not edited.",
        "Jimmy's shared adversarial file was not on this box, so the harder identity draw was built here from 9xx SSNs.",
        "",
    ]
    for layer in layers:
        fails = [check["name"] for check in layer["checks"] if check["result"] == "FAIL"]
        lines += [
            f"## Layer {layer['layer']} — {layer['title']}",
            "",
            f"Fails: {', '.join(fails) if fails else 'none'}.",
            "",
            f"Idea it led to: {layer['idea']}",
            "",
        ]
    (HERE / "LAYERS.md").write_text("\n".join(lines) + "\n")

    table = ["# SIMULATION round 3", "", "Seed 20261109. Paper only.", "", "| Layer | Check | Measured | Result |", "| --- | --- | --- | --- |"]
    csv_rows = []
    for layer in layers:
        for check in layer["checks"]:
            measured = check.get("measured", "")
            if isinstance(measured, float):
                measured = f"{measured:.6g}"
            table.append(f"| {layer['layer']} | {check['name']} | {measured} | {check['result']} |")
            csv_rows.append({
                "layer": layer["layer"],
                "check": check["name"],
                "measured": measured,
                "result": check["result"],
                "worst_case": check.get("worst") or check.get("worst_case") or "",
                "seed": 20261109,
            })
    grids = next(layer["grids"] for layer in leaf["layers"] if layer["layer"] == 3)
    table += ["", "## Sybil count after 400 years", "", "| Beings | Top-1 share | Top-10 share | Gini |", "| --- | ---: | ---: | ---: |"]
    for row in grids["sybil"]:
        table.append(f"| {row['beings']} | {row['top1']} | {row['top10']} | {row['gini']} |")
    table += ["", "## Steward skim", "", "| Skim | Border share at year 30 | Border share at year 400 |", "| --- | ---: | ---: |"]
    for row in grids["skim"]:
        table.append(f"| {row['rate']} | {row['early']['borderShare']:.4f} | {row['borderShare']:.4f} |")
    table += [
        "",
        "## Ideas for the Keeper",
        "",
        "Compute still on the table before 4 PM PT Tuesday 10 November.",
        "",
        "- Fuzz a million random Leaf postings overnight and keep only the ones that halt the chain.",
        "- Run the 25-year reconciliation a hundred times on different leave-and-return seeds and confirm the drift stays zero.",
        "- Draw the hard identity set at the full 10 million now that the corroborated matcher clears the stacked defects.",
        "- Walk the death-lag curve in one-day steps from 0 to 180 and save the catch rate beside the 7-day pay rate.",
        "- Split the 245.3M file into every window count from 1 to 40 and mark which ones clear both the cap and the week.",
        "- Replay the four-sybil book with the seats handed back one being at a time and chart the Gini falling.",
        "- Stress the presence room at 150 beings, 150 guests, and 300 familiars and see which gate drops frames.",
        "- Rank every open estate by the unclaimed half-Leaf already sitting on it, as a squatter windfall list.",
        "- Sweep account-change attacks from 0 to 2 percent with the guard on and off, and mark the 0.1 percent line.",
        "- Paint the Gini chart and the pay-by-day chart into the gallery as a paper forge plate.",
        "",
    ]
    (HERE / "results.md").write_text("\n".join(table) + "\n")
    with (HERE / "results.csv").open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=["layer", "check", "measured", "result", "worst_case", "seed"])
        writer.writeheader()
        writer.writerows(csv_rows)
    out = HERE / "charts"
    out.mkdir(exist_ok=True)
    chart_lines(out / "sybil-top1.png", "Top-1 share by sybil count, SIMULATION", "Beings", "Share",
                [("top1", [(row["beings"], row["top1"]) for row in grids["sybil"]])], ymax=1)
    chart_lines(out / "skim-border.png", "Border share by skim rate, SIMULATION", "Skim", "Share of supply",
                [("year 30", [(row["rate"], row["early"]["borderShare"]) for row in grids["skim"]]),
                 ("year 400", [(row["rate"], row["borderShare"]) for row in grids["skim"]])], ymax=1)
    deaths = next(layer["detail"] for layer in ident["layers"] if layer["layer"] == 6)
    chart_lines(out / "death-hold.png", "Death-feed hold, SIMULATION", "Hold days", "Share",
                [("caught", [(row["hold"], row["caught"]) for row in deaths["curve_every_15"]]),
                 ("paid by day 7", [(row["hold"], row["paid7"]) for row in deaths["curve_every_15"]])], ymax=1)
    pay = next(layer["detail"] for layer in ident["layers"] if layer["layer"] == 7)
    chart_lines(out / "windows.png", "Peak file by window count, SIMULATION", "Windows", "Payments",
                [("peak", [(row["windows"], row["peak"]) for row in pay["schedules"]])])
    print("wrote LAYERS.md, results.md, results.csv, charts")


if __name__ == "__main__":
    main()
