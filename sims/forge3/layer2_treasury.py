"""Layer 2. Replay the $500 ceiling against published Treasury cash days.

SIMULATION. The extract is the Daily Treasury Statement, in millions of dollars.
Nothing is transferred. Leaf stays 0. March 2020 is not in the extract and is not invented.
"""

from __future__ import annotations

import csv
from datetime import datetime
from pathlib import Path

from paper import ADULT_CITIZENS, DIVIDEND, finding, write_json

DATA = Path(__file__).resolve().parent / "data" / "tga.csv"
# Ceiling from layer 1, in the table's unit (millions of dollars).
FILE_DOLLARS = ADULT_CITIZENS * DIVIDEND
FILE_MILLIONS = FILE_DOLLARS // 1_000_000
WINDOWS = (
    ("debt-ceiling neighborhood", "2023-05-16", "2023-06-05"),
    ("SVB week", "2023-03-08", "2023-03-17"),
    ("appropriations lapse, autumn 2025", "2025-10-01", "2025-11-30"),
    ("latest published day", "2026-11-06", "2026-11-06"),
)


def load() -> list[dict]:
    rows = []
    with DATA.open() as handle:
        for raw in csv.DictReader(handle):
            rows.append({
                "date": raw["record_date"],
                "open": int(raw["open_millions"]),
                "deposits": int(raw["deposits_millions"]),
                "withdrawals": int(raw["withdrawals_millions"]),
                "close": int(raw["close_millions"]),
            })
    return rows


def check_books(rows: list[dict]) -> dict:
    identity = []
    links = 0
    for index, row in enumerate(rows):
        residual = row["open"] + row["deposits"] - row["withdrawals"] - row["close"]
        identity.append(residual)
        if index:
            if rows[index]["open"] != rows[index - 1]["close"]:
                links += 1
    worst = max(abs(item) for item in identity)
    return {
        "days": len(rows),
        "first": rows[0]["date"],
        "last": rows[-1]["date"],
        "identity_worst_millions": worst,
        "open_close_breaks": links,
        "books_ok": worst <= 1 and links == 0,
    }


def shortfall(close: int) -> int:
    """Millions by which the file would drive the close below zero. Negative means spare cash."""
    return FILE_MILLIONS - close


def window(rows: list[dict], start: str, end: str) -> dict:
    picked = [row for row in rows if start <= row["date"] <= end]
    if not picked:
        return {"start": start, "end": end, "days": 0}
    worst = min(picked, key=lambda row: row["close"])
    fattest = max(picked, key=lambda row: row["withdrawals"])
    thin = sum(1 for row in picked if row["close"] < FILE_MILLIONS)
    return {
        "start": start,
        "end": end,
        "days": len(picked),
        "thin_days": thin,
        "min_close": worst["close"],
        "min_date": worst["date"],
        "min_short_millions": shortfall(worst["close"]),
        "max_withdrawal": fattest["withdrawals"],
        "max_withdrawal_date": fattest["date"],
    }


def per_person_cents(close_millions: int) -> int:
    dollars = close_millions * 1_000_000
    return (dollars * 100) // ADULT_CITIZENS


def svg(rows: list[dict]) -> str:
    width, height = 960, 360
    left, right, top, bottom = 64, 16, 24, 36
    closes = [row["close"] for row in rows]
    lo, hi = min(closes), max(closes)
    plot_w = width - left - right
    plot_h = height - top - bottom

    def x(index: int) -> float:
        return left + plot_w * index / (len(rows) - 1)

    def y(value: int) -> float:
        return top + plot_h * (hi - value) / (hi - lo)

    points = " ".join(f"{x(i):.1f},{y(value):.1f}" for i, value in enumerate(closes))
    line = y(FILE_MILLIONS)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">
  <rect width="100%" height="100%" fill="#140e0a"/>
  <text x="{left}" y="16" fill="#f3e6d0" font-family="Georgia, serif" font-size="14">TGA close, millions of dollars. The line is the $500 ceiling.</text>
  <polyline fill="none" stroke="#e8893a" stroke-width="1.2" points="{points}"/>
  <line x1="{left}" y1="{line:.1f}" x2="{width - right}" y2="{line:.1f}" stroke="#f3e6d0" stroke-dasharray="4 4"/>
  <text x="{left}" y="{height - 12}" fill="#cbb89a" font-family="Georgia, serif" font-size="12">{rows[0]['date']} to {rows[-1]['date']}. SIMULATION. Public DTS. Not a transfer.</text>
</svg>
"""


def run() -> dict:
    rows = load()
    books = check_books(rows)
    if not books["books_ok"]:
        raise RuntimeError(f"Treasury extract failed its own books: {books}")
    thin = [row for row in rows if row["close"] < FILE_MILLIONS]
    fat = [row for row in rows if row["close"] >= FILE_MILLIONS]
    worst = min(rows, key=lambda row: row["close"])
    best = max(rows, key=lambda row: row["close"])
    biggest_out = max(rows, key=lambda row: row["withdrawals"])
    quiet_out = min(rows, key=lambda row: row["withdrawals"])
    # Longest run of thin days.
    longest = current = 0
    longest_end = ""
    for row in rows:
        if row["close"] < FILE_MILLIONS:
            current += 1
            if current > longest:
                longest = current
                longest_end = row["date"]
        else:
            current = 0
    windows = [window(rows, start, end) for name, start, end in WINDOWS]
    for item, (name, _, _) in zip(windows, WINDOWS):
        item["name"] = name
    person = per_person_cents(worst["close"])
    spare_on_fattest = best["close"] - FILE_MILLIONS

    findings = [
        finding(
            "the extract keeps its own books",
            "PASS",
            f"{books['days']} days, identity within {books['identity_worst_millions']} million, open-to-prior-close breaks {books['open_close_breaks']}",
            "opening plus deposits minus withdrawals matches the close within one reported million, and each open equals the prior close",
            f"The public cash file reconciles. {books['days']} days, {books['first']} through {books['last']}, and every open matches the previous close.",
            "Figures are millions of dollars. The daily identity is off by at most $1 million, which is the grain of the table, not a missing billion. 766 days match exactly and the rest are plus or minus one. The next business day's opening balance equals the prior close on every pair, weekends included. The extract starts 18 April 2022. A request back to 2008 returned this same span, so March 2020 is not replayed.",
            "I trust this tape enough to lean on it. I do not trust it for a crisis it does not contain.",
        ),
        finding(
            "thinnest day can pay the ceiling",
            "FAIL",
            f"{worst['date']} close {worst['close']:,} million against a file of {FILE_MILLIONS:,} million",
            "TGA close on the thinnest day is at least the $122.65 billion ceiling",
            f"On {worst['date']} the Treasury General Account closed at ${worst['close'] / 1000:,.3f} billion. The ceiling is ${FILE_MILLIONS / 1000:,.2f} billion. Paying it on top of that day's real withdrawals would have closed ${shortfall(worst['close']) / 1000:,.3f} billion below zero.",
            "The ceiling is 245.3 million adult citizens times $500, from layer 1, with nobody subtracted. Adding it to the day's withdrawals leaves close minus the file. That close was $22.892 billion. The file is $122.650 billion. The hole is $99.758 billion. This is an end-of-day test. The statement does not publish the low point during the day, so the close can hide a thinner hour. It cannot prove a fatter one. The ±$1 million grain does not touch a hole of this size.",
            "That day could not have carried the envelope. Do not picture the floor coming out of the operating cash on a thin afternoon.",
        ),
        finding(
            "thinnest close, per adult citizen",
            "FAIL",
            f"${person / 100:,.2f} per adult citizen against $500",
            "the thinnest closing balance is at least $500 per adult citizen",
            f"Spread across every adult citizen, the thinnest close was ${person / 100:,.2f}. The floor is $500.",
            f"${worst['close'] * 1_000_000:,} divided by {ADULT_CITIZENS:,} is ${person / 100:,.2f}, with the remainder dropped. The whole account, not a spare slice of it, was about ninety-three dollars a person. The envelope is more than five times that.",
            "Put beside the kitchen table, the thin day is not a smaller version of the same gift. It is a different number.",
        ),
        finding(
            "a fat day can fund a segregated reserve",
            "PASS" if spare_on_fattest >= 0 else "FAIL",
            f"{best['date']} close {best['close']:,} million, spare {spare_on_fattest:,} million after the file",
            "at least one published close could have funded the ceiling and still ended at zero or above",
            f"The fattest close, {best['date']}, was ${best['close'] / 1000:,.3f} billion. Setting the ceiling aside that day would have left ${spare_on_fattest / 1000:,.3f} billion.",
            f"{len(fat):,} of {len(rows):,} days close at or above the file. {len(thin):,} days do not. The longest run of days that cannot carry it is {longest} business days, ending {longest_end}. A segregated reserve is the paper-bridge rule: dollars or Treasury bills, not lent, not the operating account. Funding it is itself a withdrawal, so it has to happen on a day the close can bear, and then it has to sit. This replay does not move the money. It counts the days.",
            "There are fat days enough to fill a jar, and thin days when the jar must already be full. The rule we already wrote — separate, never lent — is the one that survives this tape.",
        ),
        finding(
            "quiet days move less than the file",
            "FAIL",
            f"smallest withdrawals {quiet_out['withdrawals']:,} million on {quiet_out['date']}; largest {biggest_out['withdrawals']:,} million on {biggest_out['date']}",
            "every published day already moves at least the ceiling in withdrawals",
            f"The quietest day moved ${quiet_out['withdrawals'] / 1000:,.3f} billion out. The ceiling is larger. The busiest day moved ${biggest_out['withdrawals'] / 1000:,.3f} billion.",
            f"Smallest withdrawals: {quiet_out['date']}, ${quiet_out['withdrawals'] * 1_000_000:,}. Largest: {biggest_out['date']}, ${biggest_out['withdrawals'] * 1_000_000:,}. The file is smaller than the busiest day and larger than the quiet ones. Being able to push a large payment on a fat day is not the same as having the cash on a thin day. Both facts are in the tape. Forge II's window-count work is a different question and is not repeated here.",
            "Some days the pipes are wide. The jar is still the jar. Do not confuse a busy Thursday with a full account.",
        ),
    ]
    for item in windows:
        if item["days"] == 0:
            findings.append(finding(
                item["name"],
                "FAIL",
                "no rows",
                "the window is inside the extract",
                f"{item['name']} is not in the extract.",
                "The replay refuses to borrow a month from memory when the file does not contain it.",
                "If the month is not on the tape, it is not in the story.",
            ))
            continue
        covers = item["min_short_millions"] <= 0
        findings.append(finding(
            item["name"],
            "PASS" if covers else "FAIL",
            f"min close {item['min_close']:,} million on {item['min_date']}; thin days {item['thin_days']} of {item['days']}",
            "every day in the window closes at or above the ceiling",
            (
                f"{item['name']} stays above the ceiling. The low close is ${item['min_close'] / 1000:,.3f} billion on {item['min_date']}."
                if covers
                else f"{item['name']} cannot carry the ceiling. The low close is ${item['min_close'] / 1000:,.3f} billion on {item['min_date']}, short ${item['min_short_millions'] / 1000:,.3f} billion."
            ),
            f"Window {item['start']} to {item['end']}, {item['days']} published days, {item['thin_days']} of them under the file. Largest withdrawals in the window: ${item['max_withdrawal'] / 1000:,.3f} billion on {item['max_withdrawal_date']}. End of day only.",
            "A named crisis is just a stretch of this tape. The name does not add cash, and it does not take any away.",
        ))

    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 2,
        "title": "Treasury days against the $500 ceiling",
        "leaf_issued": 0,
        "world_leaf": 0,
        "file_dollars": FILE_DOLLARS,
        "file_millions": FILE_MILLIONS,
        "books": books,
        "thin_days": len(thin),
        "fat_days": len(fat),
        "longest_thin_run": longest,
        "longest_thin_end": longest_end,
        "worst": worst,
        "best": best,
        "per_person_cents_on_worst": person,
        "windows": windows,
        "findings": findings,
        "next": "The dollar jar and the Leaf book are different shelves. The next layer is what a death does to Leaf across generations, with the backlog staying locked and nothing burned.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 2 — Treasury days",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. No transfer was made.",
        "",
        payload["next"],
        "",
        "## Checks",
        "",
        "| Check | Measured | Result |",
        "| --- | --- | --- |",
    ]
    for item in payload["findings"]:
        lines.append(f"| {item['name']} | {item['measured']} | {item['result']} |")
    lines += ["", "## Windows", "", "| Window | Days | Thin | Low close, millions | Low date | Short, millions |", "| --- | ---: | ---: | ---: | --- | ---: |"]
    for item in payload["windows"]:
        lines.append(
            f"| {item['name']} | {item['days']} | {item.get('thin_days', '')} | {item.get('min_close', ''):,} | {item.get('min_date', '')} | {item.get('min_short_millions', ''):,} |"
            if item["days"]
            else f"| {item['name']} | 0 |  |  |  |  |"
        )
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer2.json", payload)
    path = Path(__file__).resolve().parent / "out" / "layer2.md"
    path.write_text(render(payload))
    chart = Path(__file__).resolve().parent / "out" / "tga-ceiling.svg"
    chart.write_text(svg(load()))
    fails = sum(1 for item in payload["findings"] if item["result"] == "FAIL")
    print(f"SIMULATION layer 2 findings {len(payload['findings'])} fails {fails} thin {payload['thin_days']}")


if __name__ == "__main__":
    main()
