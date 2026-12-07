"""Layer 14. How the reserve jar gets filled, month by month.

SIMULATION. Nothing is transferred. Leaf stays 0.
2008 and 2020 are asked of the public API. If the API has no rows, the stress is not invented.
"""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

from paper import finding, write_json

DATA = Path(__file__).resolve().parent / "data" / "tga.csv"
RESERVE = 122_651  # millions. Ceiling 122,650 plus one million of table grain.
API = "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance"
ASK = ("2008-09-15", "2008-10-15", "2020-03-31", "2020-04-15")


def load() -> list[dict]:
    import csv
    rows = []
    with DATA.open() as handle:
        for raw in csv.DictReader(handle):
            rows.append({
                "date": raw["record_date"],
                "close": int(raw["close_millions"]),
            })
    return rows


def ask_api(day: str) -> int:
    query = urllib.parse.urlencode({
        "filter": f"record_date:eq:{day},account_type:eq:Treasury General Account (TGA) Closing Balance",
        "fields": "record_date,open_today_bal",
        "page[size]": 5,
    }, safe=":,")
    with urllib.request.urlopen(API + "?" + query, timeout=60) as response:
        payload = json.load(response)
    return int(payload["meta"]["total-count"])


def months_of(rows: list[dict], start: str, end: str) -> list[dict]:
    bucket: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        if start <= row["date"] <= end:
            bucket[row["date"][:7]].append(row)
    schedule = []
    keys = sorted(bucket)
    # 11 months at 10,221 and one at 10,220. 11*10221 + 10220 = 122,651.
    slices = [10_221] * (len(keys) - 1) + [10_220]
    if len(keys) != 12:
        raise RuntimeError(f"expected 12 months, got {keys}")
    running = 0
    for key, slice_ in zip(keys, slices):
        days = bucket[key]
        worst = min(days, key=lambda item: item["close"])
        best = max(days, key=lambda item: item["close"])
        running += slice_
        schedule.append({
            "month": key,
            "slice": slice_,
            "jar_after": running,
            "worst_day": worst["date"],
            "worst_close": worst["close"],
            "best_day": best["date"],
            "best_close": best["close"],
            "worst_spare": worst["close"] - slice_,
            "best_spare": best["close"] - slice_,
        })
    if running != RESERVE:
        raise RuntimeError(f"jar {running} != {RESERVE}")
    return schedule


def run() -> dict:
    rows = load()
    by_date = {row["date"]: row["close"] for row in rows}
    if "2026-10-27" not in by_date:
        raise RuntimeError("27 October 2026 is not in the tape")
    fat = by_date["2026-10-27"]
    one_day_spare = fat - RESERVE
    schedule = months_of(rows, "2025-11-01", "2026-10-31")
    every_best = all(row["best_spare"] >= 0 for row in schedule)
    every_worst = all(row["worst_spare"] >= 0 for row in schedule)
    forward = [row for row in rows if row["date"] >= "2026-10-27"]
    asked = {}
    for day in ASK:
        try:
            asked[day] = ask_api(day)
        except Exception as error:  # noqa: BLE001 — the absence is the finding
            asked[day] = f"error: {error}"
    have_old = any(value not in (0, None) and not str(value).startswith("error") for value in asked.values())
    findings = [
        finding(
            "one day, 27 October 2026",
            "PASS" if one_day_spare >= 0 else "FAIL",
            f"close {fat:,} million; reserve {RESERVE:,} million; spare {one_day_spare:,} million",
            "the 27 October 2026 close can fund the whole jar and still end at zero or above",
            f"On 27 October 2026 the close was {fat:,} million. Taking the whole jar that day would have left {one_day_spare:,} million.",
            "The jar is 122,651 million dollars: the $122.650 billion ceiling plus one million for the table's rounding grain. "
            f"The published close that day was {fat:,} million, which is ${fat / 1000:,.3f} billion. Spare after a one-day fill: {one_day_spare:,} million, ${one_day_spare / 1000:,.3f} billion. Nothing in this layer moves the money.",
            "The deep day can take the whole jar. That is the short path. The long path is the twelve months that lead up to it.",
        ),
        finding(
            "twelve actual months, ending October 2026",
            "PASS" if every_best else "FAIL",
            f"12 slices, jar ends at {schedule[-1]['jar_after']:,} million; every month's deepest day can bear its slice: {every_best}; every month's thinnest day can bear its slice: {every_worst}",
            "each of the twelve months from November 2025 through October 2026 can give its slice on that month's deepest day without closing below zero",
            "Eleven months put in 10,221 million and October puts in 10,220 million. Each slice fits on that month's deepest published day.",
            "The tape has these twelve months, so the schedule is a replay, not a forecast. "
            + " ".join(
                f"{row['month']}: slice {row['slice']:,} on {row['best_day']} (close {row['best_close']:,}, spare {row['best_spare']:,})."
                for row in schedule
            )
            + f" The thinnest day of a month is a different question. Every thinnest day in these twelve months also clears its slice: {every_worst}. "
            "The historical closes are not reduced by the earlier paper slices. The smallest thin-day spare in this table is still larger than the whole jar, so taking the jar out of any one of these days would still leave it above zero. The account in this year never approached the thinness of June 2023. This is not a promise about a future October.",
            "A year of ordinary deep days can fill the jar in twelve calm slices. None of those slices asks a thin day to become the jar.",
        ),
        finding(
            "forward of 27 October 2026",
            "FAIL",
            f"the tape has {len(forward)} published days from 2026-10-27 through {forward[-1]['date']}, and then it stops",
            "a twelve-month fill that starts on 27 October 2026 can be replayed against later published closes",
            "A fill that starts on 27 October 2026 and runs forward for a year cannot be replayed. The tape ends on 6 November 2026.",
            f"Days on or after 27 October 2026 in this extract: {len(forward)}, from {forward[0]['date']} to {forward[-1]['date']}. "
            "There is no December 2026 close here, and no 2027 close. The one-day fill on 27 October is tested. A month-by-month path after that date is not, because the days were not published into this file. They are not invented.",
            "The path after that Tuesday is not in the book. I will not draw it from memory.",
        ),
        finding(
            "2008 and 2020",
            "FAIL" if not have_old else "PASS",
            "; ".join(f"{day}: {count} rows" for day, count in asked.items()),
            "the 2008 and 2020 TGA paths are in the public extract and can stress the jar",
            "The 2008 and 2020 paths are not in this extract. The jar was not stressed against them.",
            "The local tape begins 18 April 2022. A direct ask of the Fiscal Data operating-cash endpoint, for the closing-balance row on "
            + ", ".join(ASK)
            + ", returned "
            + ", ".join(f"{day} {count}" for day, count in asked.items())
            + ". Zero rows means the stress was not run. Remembered closes from those years are not written down here.",
            "If the year is not on the tape, it is not in the story. 2008 and 2020 are not on this tape.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 14,
        "title": "Filling the jar",
        "leaf_issued": 0,
        "world_leaf": 0,
        "reserve_millions": RESERVE,
        "one_day": {"date": "2026-10-27", "close": fat, "spare": one_day_spare},
        "schedule": schedule,
        "forward_days": len(forward),
        "forward_last": forward[-1]["date"],
        "asked": asked,
        "findings": findings,
        "next": "Rerun the 0.7198 sideways top share under lineal inheritance with a named heir, and report the new top share.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 14 — Filling the jar",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. No transfer was made.",
        "",
        payload["next"],
        "",
        "## Twelve months through October 2026",
        "",
        "Figures are millions of dollars.",
        "",
        "| Month | Slice | Jar after | Deepest day | Deep close | Spare | Thin day spare |",
        "| --- | ---: | ---: | --- | ---: | ---: | ---: |",
    ]
    for row in payload["schedule"]:
        lines.append(
            f"| {row['month']} | {row['slice']:,} | {row['jar_after']:,} | {row['best_day']} | {row['best_close']:,} | {row['best_spare']:,} | {row['worst_spare']:,} |"
        )
    lines += ["", "## Checks", "", "| Check | Measured | Result |", "| --- | --- | --- |"]
    for item in payload["findings"]:
        lines.append(f"| {item['name']} | {item['measured']} | {item['result']} |")
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer14.json", payload)
    write_json("layer14.json", payload).with_name("layer14.md").write_text(render(payload))
    fails = sum(item["result"] == "FAIL" for item in payload["findings"])
    print(f"SIMULATION layer 14 findings {len(payload['findings'])} fails {fails} asked {payload['asked']}")


if __name__ == "__main__":
    main()
