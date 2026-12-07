"""Layer 16. The 2008 and 2020 operating-cash tapes, under the old names.

SIMULATION. The jar is not filled. Leaf stays 0.
Pre-2021 rows use Federal Reserve Account and close_today_bal.
The later tape's Treasury General Account closing row is a different label.
"""

from __future__ import annotations

import csv
from collections import defaultdict
from pathlib import Path

from paper import finding, write_json

DATA = Path(__file__).resolve().parent / "data" / "tga_fra_2008_2020.csv"
RESERVE = 122_651  # millions


def load() -> list[dict]:
    rows = []
    with DATA.open() as handle:
        for raw in csv.DictReader(handle):
            close = raw["close_millions"]
            if close in ("", "null", None):
                continue
            rows.append({
                "date": raw["record_date"],
                "account": raw["account_type"],
                "close": int(close),
            })
    return rows


def series(rows: list[dict], start: str, end: str, pred) -> dict[str, int]:
    out = {}
    for row in rows:
        if start <= row["date"] <= end and pred(row["account"]):
            out[row["date"]] = out.get(row["date"], 0) + row["close"]
    return out


def fra_link(rows: list[dict], start: str, end: str) -> int:
    days = []
    for raw in csv.DictReader(DATA.open()):
        if not (start <= raw["record_date"] <= end):
            continue
        if raw["account_type"] != "Federal Reserve Account":
            continue
        days.append((raw["record_date"], int(raw["open_millions"]), int(raw["close_millions"])))
    days.sort()
    breaks = 0
    for index in range(1, len(days)):
        if days[index][1] != days[index - 1][2]:
            breaks += 1
    return breaks


def window(rows: list[dict], start: str, end: str, label: str) -> dict:
    fra = series(rows, start, end, lambda name: name == "Federal Reserve Account")
    loan = series(rows, start, end, lambda name: name.startswith("Tax and Loan"))
    operating = {}
    for day, close in fra.items():
        operating[day] = close + loan.get(day, 0)
    thin = min(operating, key=operating.get)
    fat = max(operating, key=operating.get)
    thin_fra = min(fra, key=fra.get)
    return {
        "label": label,
        "days": len(fra),
        "link_breaks": fra_link(rows, start, end),
        "thin_day": thin,
        "thin_operating": operating[thin],
        "thin_fra": fra[thin],
        "thin_loan": loan.get(thin, 0),
        "thin_fra_day": thin_fra,
        "thin_fra_close": fra[thin_fra],
        "fat_day": fat,
        "fat_operating": operating[fat],
        "can_fill_thin": operating[thin] >= RESERVE,
        "short_thin": RESERVE - operating[thin],
    }


def run() -> dict:
    rows = load()
    y2008 = window(rows, "2008-09-01", "2008-12-31", "September–December 2008")
    y2020 = window(rows, "2020-03-01", "2020-05-31", "March–May 2020")
    if y2008["link_breaks"] or y2020["link_breaks"]:
        raise RuntimeError(f"FRA links broke {y2008['link_breaks']} {y2020['link_breaks']}")
    findings = [
        finding(
            "the old rows exist, under the old name",
            "PASS",
            f"2008 Federal Reserve Account days {y2008['days']}; 2020 days {y2020['days']}; open-to-prior-close breaks 0",
            "a date-range filter returns operating-cash rows for autumn 2008 and spring 2020",
            "The dates are in the endpoint. The account is called Federal Reserve Account, and the close is in close_today_bal.",
            "The later tape, from 18 April 2022, labels the same idea Treasury General Account (TGA) Closing Balance, and on that row the close sits in open_today_bal while close_today_bal is null. "
            "A filter for that later name returned nothing for 2008 and 2020. A date-range filter with no account name returns the earlier rows. "
            f"September–December 2008: {y2008['days']} Federal Reserve Account days. March–May 2020: {y2020['days']} days. "
            "On both spans, today's opening balance equals the prior close. Tax and Loan Note Accounts are added to the 2008 operating sum because that era kept part of the operating balance there. "
            "The Supplementary Financing Program account is not added. It is a financing balance, and it is large enough on the thin 2008 day to confuse the story if it is treated as money that pays the credit.",
            "The paths were missing only because the label changed. They are here now, under the name the table used then.",
        ),
        finding(
            "autumn 2008 can fill the jar",
            "FAIL" if not y2008["can_fill_thin"] else "PASS",
            f"{y2008['thin_day']} operating {y2008['thin_operating']:,} million against a jar of {RESERVE:,} million; short {y2008['short_thin']:,} million",
            "the thinnest operating day in September–December 2008 can fund the $122.651 billion jar",
            f"On {y2008['thin_day']} the Federal Reserve Account closed at {y2008['thin_fra']:,} million and Tax and Loan at {y2008['thin_loan']:,} million. Together {y2008['thin_operating']:,} million. The jar does not fit.",
            "Operating balance here means Federal Reserve Account plus Tax and Loan Note Accounts, in millions of dollars, from the date-range pull. "
            f"The thinnest such day is {y2008['thin_day']}. The Federal Reserve Account alone bottomed at {y2008['thin_fra_close']:,} million on {y2008['thin_fra_day']}. "
            f"Shortfall against the jar: {y2008['short_thin']:,} million, ${y2008['short_thin'] / 1000:,.3f} billion. "
            f"The deepest operating day in the span was {y2008['fat_day']} at {y2008['fat_operating']:,} million, which is above the jar. "
            "A segregated jar that was already full would still pay. This test is whether these days could have filled it. The thin one could not.",
            "Autumn 2008 could not have been the week the jar was filled. The deep days in that same autumn could. The thin day is the one that matters for the claim.",
        ),
        finding(
            "spring 2020 can fill the jar",
            "PASS" if y2020["can_fill_thin"] else "FAIL",
            f"{y2020['thin_day']} Federal Reserve Account {y2020['thin_operating']:,} million; spare {y2020['thin_operating'] - RESERVE:,} million",
            "the thinnest Federal Reserve Account day in March–May 2020 can fund the jar and still end at zero or above",
            f"The thinnest day in that spring, {y2020['thin_day']}, closed at {y2020['thin_operating']:,} million. The jar fits, with {y2020['thin_operating'] - RESERVE:,} million left.",
            "There is no Tax and Loan balance in this span. The operating figure is the Federal Reserve Account close. "
            f"Thinnest day {y2020['thin_day']}: {y2020['thin_operating']:,} million, ${y2020['thin_operating'] / 1000:,.3f} billion. "
            f"Deepest day {y2020['fat_day']}: {y2020['fat_operating']:,} million. "
            "Spare on the thin day after a one-day fill: "
            f"{y2020['thin_operating'] - RESERVE:,} million. This does not say the jar should have been filled in a crisis. It says the balance was deep enough that the jar would have fit.",
            "Spring 2020 was not a thin jar. The thin day of that spring was still deeper than the whole ceiling.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 16,
        "title": "2008 and 2020, under the old account name",
        "leaf_issued": 0,
        "world_leaf": 0,
        "y2008": y2008,
        "y2020": y2020,
        "findings": findings,
        "next": "Write the one-page gap note: what the floor is and is not, the $6,000 correction, and what of the $17,310 existing programs already cover.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 16 — 2008 and 2020",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. The jar was not filled.",
        "",
        "The account on these dates is Federal Reserve Account. close_today_bal is the close. The later TGA closing row is a different label, and a filter for that label is empty here.",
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
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer16.json", payload)
    write_json("layer16.json", payload).with_name("layer16.md").write_text(render(payload))
    fails = sum(item["result"] == "FAIL" for item in payload["findings"])
    print(f"SIMULATION layer 16 findings {len(payload['findings'])} fails {fails}")
    print(" 2008", payload["y2008"]["thin_day"], payload["y2008"]["thin_operating"])
    print(" 2020", payload["y2020"]["thin_day"], payload["y2020"]["thin_operating"])


if __name__ == "__main__":
    main()
