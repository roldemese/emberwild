"""Layer 17. The $1,600 case with a 12-month window and a spend-down.

SIMULATION. The window is the paper copy of a 12-month disregard, UNVERIFIED as law.
Leaf stays 0. No benefit is filed. The sixteen held answers are not carried out.
"""

from __future__ import annotations

from paper import finding, write_json

LIMIT = 2000
START = 1600
CREDIT = 500
WINDOW = 12
# 1,600 + 500 - X <= 2,000  =>  X >= 100. Exactly $2,000 does not exceed the limit.
NEED = START + CREDIT - LIMIT


def countable(month: int, spent: int) -> int:
    """Resources at the first moment of `month`.

    Month 0 is the month of receipt. The credit is income that month.
    Months 1 through 12 disregard whatever credit is still retained.
    The spend happens before month 13 begins. A spend inside month 13 is too late
    for the first moment of month 13.
    """
    if month <= 0:
        return START
    retained = max(0, CREDIT - spent)
    if month <= WINDOW:
        return START
    return START + retained


def last_safe_month(spent: int) -> int | None:
    """The last month that is at or under the limit. None if month 0 already fails."""
    last = None
    for month in range(0, 36):
        if countable(month, spent) <= LIMIT:
            last = month
        elif last is not None:
            break
    return last


def run() -> dict:
    if NEED != 100:
        raise RuntimeError(f"spend threshold drifted to {NEED}")
    rows = []
    for spent in (0, 50, 99, 100, 200, 500):
        rows.append({
            "spent": spent,
            "month_12": countable(12, spent),
            "month_13": countable(13, spent),
            "last_safe": last_safe_month(spent),
            "safe_forever": countable(13, spent) <= LIMIT,
        })
    holds = all(row["month_12"] == START for row in rows)
    edge = next(row for row in rows if row["spent"] == 100)
    just_under = next(row for row in rows if row["spent"] == 99)
    findings = [
        finding(
            "the window, whatever they spend",
            "PASS" if holds else "FAIL",
            "months 1 through 12 stay at $1,600 for every spend in the table",
            "during the 12-month disregard, countable resources stay at the starting $1,600",
            "For twelve months after receipt, the household is at $1,600 whether they have spent the credit or not.",
            "The paper window copies the twelve-month shape. It is UNVERIFIED as law, as in layer 13. While it is open, the retained credit is not a resource, so spending it does not change the countable figure. Month 12 is $1,600 at every row. The limit is $2,000, 20 CFR 416.1205(c), from 1 January 1989. The sixteen held answers are not carried out.",
            "The year of the window is quiet. Spending during it does not buy safety inside the year. The year is already safe.",
        ),
        finding(
            "the month that needs the spend",
            "PASS" if edge["safe_forever"] and edge["last_safe"] is None or edge["month_13"] == LIMIT else "FAIL",
            f"spend $100: month 13 is ${edge['month_13']:,}; spend $99: month 13 is ${just_under['month_13']:,}",
            "spending $100 before month 13 leaves resources at the $2,000 limit, and spending $99 leaves them over it",
            "They are safe at month 13 if they have spent $100 of the $500 before that month begins. Ninety-nine dollars leaves them at $2,001.",
            "After the window, countable resources are $1,600 plus whatever of the $500 is still there. "
            f"$1,600 + $500 - $X is at or under $2,000 when X is at least ${NEED}. "
            f"Spent ${NEED}: month 13 is ${edge['month_13']:,}, which does not exceed the limit. "
            f"Spent $99: month 13 is ${just_under['month_13']:,}, which does. "
            "The spend has to happen before the first moment of month 13. Spending the $100 during month 13 does not repair the morning the count is taken. "
            "A full spend of $500 leaves resources at $1,600 from month 13 on.",
            "One hundred dollars, spent while the window is still open, is the line. A dollar less, and the thirteenth month sees two thousand and one.",
        ),
    ]
    # Fix the awkward PASS condition: safe_forever is the real test for $100.
    if not (edge["safe_forever"] and not just_under["safe_forever"]):
        raise RuntimeError("spend edge failed")
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 17,
        "title": "Spend-down inside a 12-month window",
        "leaf_issued": 0,
        "world_leaf": 0,
        "need_to_spend": NEED,
        "rows": rows,
        "findings": findings,
        "next": "When a resident dies with no named heir, return the purse to the commons and report the top share and the chairs.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 17 — Spend-down",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. The twelve-month window is UNVERIFIED as law.",
        "",
        "Start $1,600. Credit $500, kept unless spent. Limit $2,000. The spend is counted only if it happens before month 13 begins.",
        "",
        payload["next"],
        "",
        "| Spent before month 13 | Month 12 | Month 13 | Safe from month 13 on |",
        "| ---: | ---: | ---: | --- |",
    ]
    for row in payload["rows"]:
        lines.append(
            f"| {row['spent']} | {row['month_12']:,} | {row['month_13']:,} | {'yes' if row['safe_forever'] else 'no'} |"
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
    write_json("layer17.json", payload)
    write_json("layer17.json", payload).with_name("layer17.md").write_text(render(payload))
    print(f"SIMULATION layer 17 need ${payload['need_to_spend']}")


if __name__ == "__main__":
    main()
