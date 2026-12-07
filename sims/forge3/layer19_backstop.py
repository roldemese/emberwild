"""Layer 19. Three backstops for a 2008-type year.

SIMULATION. The jar is not filled and nothing is borrowed. Leaf stays 0.
The sixteen held answers are not carried out.
"""

from __future__ import annotations

import csv
from collections import defaultdict
from pathlib import Path

from paper import finding, write_json

DATA = Path(__file__).resolve().parent / "data" / "tga_fy2006_2008.csv"
JAR = 122_651  # millions
THIN_2008 = 5_611  # 5 September 2008, FRA plus Tax and Loan, layer 16
SHORT = JAR - THIN_2008


def operating_before_crisis() -> dict[str, list[tuple[str, int]]]:
    daily = defaultdict(lambda: {"fra": 0, "loan": 0})
    with DATA.open() as handle:
        for raw in csv.DictReader(handle):
            if raw["close_millions"] in ("", "null"):
                continue
            close = int(raw["close_millions"])
            if raw["account_type"] == "Federal Reserve Account":
                daily[raw["record_date"]]["fra"] = close
            elif raw["account_type"].startswith("Tax and Loan"):
                daily[raw["record_date"]]["loan"] = close
    months = defaultdict(list)
    for day in sorted(daily):
        if day >= "2008-09-01":
            continue
        row = daily[day]
        if row["fra"] == 0:
            continue
        months[day[:7]].append((day, row["fra"] + row["loan"]))
    return months


def fill_path(months: dict) -> list[dict]:
    """Take only what the deepest day still has after earlier slices.

    Later published closes are reduced by the jar already taken, because those
    closes were recorded in a world that had not made these withdrawals.
    """
    jar = 0
    path = []
    for month in sorted(months):
        day, published = max(months[month], key=lambda item: item[1])
        available = published - jar
        take = max(0, min(JAR - jar, available))
        jar += take
        path.append({
            "month": month,
            "day": day,
            "published": published,
            "available": available,
            "take": take,
            "jar": jar,
        })
        if jar >= JAR:
            break
    return path


def run() -> dict:
    path = fill_path(operating_before_crisis())
    if not path or path[-1]["jar"] < JAR:
        raise RuntimeError(f"jar not full before September 2008: {path[-1] if path else None}")
    full = path[-1]
    took = [row for row in path if row["take"] > 0]
    findings = [
        finding(
            "a jar filled in calm years and held apart",
            "PASS",
            f"full on {full['day']}; jar {full['jar']:,} million; started October 2005; {len(took)} slices actually moved money",
            "a segregated jar begun in fiscal year 2006 is full before September 2008",
            f"Filling from the first month of fiscal 2006, and never taking more than a later deep day still had, the jar is full on {full['day']}.",
            "Fiscal 2006 begins 1 October 2005. Operating balance is the Federal Reserve Account plus Tax and Loan Note Accounts, the same sum as layer 16. Each month the slice is limited to that month's deepest published close minus the jar already withdrawn. "
            + " ".join(
                f"{row['month']} takes {row['take']:,} on {row['day']} (published {row['published']:,}, jar then {row['jar']:,})."
                for row in took
            )
            + f" September 2008 is seventeen months later. On 5 September 2008 the operating balance was {THIN_2008:,} million and could not have filled the jar. A jar that was already full and held apart does not ask that day for the money. The paper rule that the reserve is segregated and not lent is not a statute that was in force for a citizen dividend. That legal hook is UNVERIFIED. The dates are the tape.",
            "The calm years could have filled the jar, and they would have finished in April 2007. The thin September did not have to be the day the money was found.",
        ),
        finding(
            "standing borrowing authority outside the debt limit",
            "FAIL",
            f"shortfall on the thin day {SHORT:,} million; ESF dollar balance in the 17 January 2025 Treasury note about $20 billion",
            "a standing power to borrow outside 31 U.S.C. 3101, large enough for the thin day, was in the sections read",
            "The sections that were read do not give a standing power to borrow outside the debt limit and pay this credit.",
            "31 U.S.C. 3101 is the public-debt limit. The extraordinary measures described in Treasury's 17 January 2025 note create headroom under that limit. They are not borrowing outside it. The same note puts the Exchange Stabilization Fund's dollar balance at about $20 billion, which is not {:,} million. 31 U.S.C. 5302 makes that fund available for exchange stabilization, the Bretton Woods and special-drawing-rights provisions it names, and the Coronavirus Economic Stabilization Act of 2020. It does not name a citizen dividend, and it did not name one in 2008. A new statute large enough for the thin-day shortfall of {:,} million, or for the whole jar of {:,} million if the operating account is not to be used, is UNVERIFIED. It would have had to be law before 5 September 2008. It was not in the sections read.".format(SHORT, SHORT, JAR),
            "Headroom under the limit is not a jar outside the limit. Twenty billion dollars is not a hundred and seventeen.",
        ),
        finding(
            "a sovereign fund pays the shortfall",
            "FAIL",
            f"shortfall {SHORT:,} million if the jar is empty; $0 from the fund if the jar was already full",
            "a sovereign fund already in law pays the 5 September 2008 shortfall",
            "No fund that was read is sized or authorized to pay the shortfall. If the pre-filled jar exists, the fund's job that day is zero.",
            f"If the jar is empty, the operating balance of {THIN_2008:,} million leaves {SHORT:,} million unpaid. A fund that wrote that check on 5 September 2008 would have needed at least that much, already in hand. The nearest named fund is the Exchange Stabilization Fund under 31 U.S.C. 5302, and the 2025 Treasury note's dollar balance is about $20 billion, not this shortfall, and the purpose is not this payment. Treating that fund as the backstop is UNVERIFIED. A new sovereign fund is also UNVERIFIED. It would have to be full before the thin day. A jar that reached {JAR:,} million on {full['day']} leaves nothing for such a fund to pay on 5 September 2008.",
            "A fund that does not exist cannot sign the check. The jar that could have been filled in the calm years is the backstop the tape actually supports.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 19,
        "title": "Backstops for a 2008-type year",
        "leaf_issued": 0,
        "world_leaf": 0,
        "jar_millions": JAR,
        "thin_2008_millions": THIN_2008,
        "shortfall_millions": SHORT,
        "full_on": full["day"],
        "slices": took,
        "findings": findings,
        "next": "Reseat chairs that a death empties, without handing the new being the commons, and report chairs and top share at year 400.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 19 — Backstops for a 2008-type year",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. Nothing was borrowed and the jar was not filled.",
        "",
        payload["next"],
        "",
        "## Slices that moved",
        "",
        "| Month | Day | Published close | Taken | Jar after |",
        "| --- | --- | ---: | ---: | ---: |",
    ]
    for row in payload["slices"]:
        lines.append(
            f"| {row['month']} | {row['day']} | {row['published']:,} | {row['take']:,} | {row['jar']:,} |"
        )
    lines.append("")
    lines.append("Figures are millions of dollars. Operating balance is the Federal Reserve Account plus Tax and Loan.")
    lines += ["", "## Checks", "", "| Check | Measured | Result |", "| --- | --- | --- |"]
    for item in payload["findings"]:
        lines.append(f"| {item['name']} | {item['measured']} | {item['result']} |")
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer19.json", payload)
    write_json("layer19.json", payload).with_name("layer19.md").write_text(render(payload))
    print("SIMULATION layer 19 full", payload["full_on"], "slices", len(payload["slices"]))


if __name__ == "__main__":
    main()
