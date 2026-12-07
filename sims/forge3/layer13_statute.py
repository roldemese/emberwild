"""Layer 13. Model statute for an SSI exclusion, and the $1,600 case again.

SIMULATION. The statute is not law. Precedents that were read are cited.
Anything not read is not invented. Leaf stays 0. No benefit is filed.
The sixteen held answers are not carried out.
"""

from __future__ import annotations

from paper import DIVIDEND, finding, write_json

# 20 CFR 416.1205(c), individual, effective January 1, 1989.
LIMIT = 2000
START = 1600
CREDIT = DIVIDEND


def resources(month: int, window: int | None) -> int:
    """Countable resources in a month after the month of receipt.

    month 0 is the month of receipt. The credit is income that month, not yet a resource.
    A window of N means the retained credit is disregarded for N months after receipt.
    None means no disregard.
    """
    if month <= 0:
        return START
    if window is not None and month <= window:
        return START
    return START + CREDIT


def run() -> dict:
    rows = []
    for month in (0, 1, 9, 10, 12, 13):
        rows.append({
            "month": month,
            "counted": resources(month, None),
            "nine": resources(month, 9),
            "twelve": resources(month, 12),
        })
    over = lambda amount: amount > LIMIT
    # The rerun that matters: month 1, retained, no exclusion, is over the limit.
    # Nine-month window: still under at month 9, over at month 10.
    # Twelve-month window: still under at month 12, over at month 13.
    nine_ok = (not over(resources(9, 9))) and over(resources(10, 9))
    twelve_ok = (not over(resources(12, 12))) and over(resources(13, 12))
    counted_over = over(resources(1, None))
    findings = [
        finding(
            "$1,600 retained, no exclusion",
            "FAIL" if counted_over else "PASS",
            f"month 1 countable ${resources(1, None):,}; limit ${LIMIT:,}",
            "a retained $500 on $1,600 stays at or under the $2,000 individual limit",
            f"With no exclusion, the month after receipt is ${resources(1, None):,}, which is over ${LIMIT:,}.",
            "The household starts at $1,600. The $500 arrives. In the month it arrives it is income, so resources that month stay $1,600. The next month, if the $500 is still there and nothing excludes it, resources are $2,100. 20 CFR 416.1205(c) sets the individual limit at $2,000 from 1 January 1989. $2,100 fails that limit. This is the layer 7 case, run again at the later months.",
            "The jar, left alone, is twenty-one hundred dollars the next month. That is over the line that is actually published.",
        ),
        finding(
            "nine-month resource window",
            "PASS" if nine_ok else "FAIL",
            f"month 9 is ${resources(9, 9):,}; month 10 is ${resources(10, 9):,}",
            "a 9-month disregard keeps the retained credit out of resources through month 9 and not through month 10",
            "A nine-month window keeps the household at $1,600 through month 9. Month 10, if the $500 is still there, is $2,100 and fails.",
            "The precedent for nine months is 42 U.S.C. 1382b(a)(11), read from the House Office of the Law Revision Counsel text: for the 9-month period beginning after the month of receipt, certain refunds under 26 U.S.C. 24 (child tax credit) and 26 U.S.C. 32 (earned income tax credit), and advance payments under 26 U.S.C. 3507, are excluded from SSI resources. This citizen credit is not one of those refunds. Using nine months for it is a paper copy of the shape, and that copy is UNVERIFIED as law.",
            "Nine months of quiet, and then the jar counts. If the money is still sitting there in the tenth month, the published limit sees it.",
        ),
        finding(
            "twelve-month resource window",
            "PASS" if twelve_ok else "FAIL",
            f"month 12 is ${resources(12, 12):,}; month 13 is ${resources(13, 12):,}",
            "a 12-month disregard keeps the retained credit out of resources through month 12 and not through month 13",
            "A twelve-month window keeps the household at $1,600 through month 12. Month 13, if the $500 is still there, is $2,100 and fails.",
            "The precedent for twelve months is 26 U.S.C. 6409, read from the House text in force through Public Law 119-138 (3 November 2026). A refund, or an advance of a refundable credit, made under title 26 is not income, and is not resources for 12 months from receipt, for any federal program or federally assisted program. The 2013 amendment (Public Law 112-240) is what dropped the old end date. A citizen dividend is not a refund under title 26, so 6409 does not cover it. Copying the twelve months is UNVERIFIED as law. The arithmetic of the copy is the table.",
            "Twelve months is the longer quiet. It is still a quiet with an end. The thirteenth month is the same two thousand one hundred if the envelope was not spent.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 13,
        "title": "Model SSI exclusion",
        "leaf_issued": 0,
        "world_leaf": 0,
        "statute": "UNVERIFIED",
        "rows": rows,
        "findings": findings,
        "next": "A month-by-month path for filling the reserve, starting from 27 October 2026, and the 2008 and 2020 tapes if they exist.",
    }


STATUTE = """\
Model statute, paper only, not law. UNVERIFIED as a description of current law.

Section 1. Income. For purposes of title XVI of the Social Security Act, a citizen dividend under this sentence is not income.

Section 2. Resources. A citizen dividend, for so long as it is retained, is not a resource for twelve months from the month of receipt. The same sum is also shown for nine months, because that is the window the earned-income and child tax credits actually have.

Section 3. What this is not. This sentence does not amend 26 U.S.C. 6409, and it does not claim that a citizen dividend is a tax refund.

Precedents that were read, and what they actually exclude:

- 42 U.S.C. 1382a(b)(2)(A). The first $240 a year of income that is not paid on the basis of need, or a proportionately smaller amount for a shorter period. The regulation administers that as $20 in a month (20 CFR 416.1124(c)(12)). A $500 dividend is not swallowed by $20.
- 42 U.S.C. 1382a(b)(19). An income exclusion for a federal tax refund by reason of 26 U.S.C. 32, the earned income tax credit, and for an advance payment under 26 U.S.C. 3507. A citizen dividend is not that refund.
- 42 U.S.C. 1382b(a)(11). A resource exclusion for nine months after the month of receipt, for refunds under 26 U.S.C. 24 (child tax credit) and 26 U.S.C. 32 (earned income tax credit), and for those advance payments. Nine months, and only for those refunds.
- 26 U.S.C. 6409. A refund, or an advance of a refundable credit, made under title 26 is not income, and is not resources for twelve months from receipt, in a federal or federally assisted program. Text read as in force through Public Law 119-138. It reaches refunds under that title. It does not reach this dividend.

No USC subsection was guessed. A subsection that was not opened is not cited.
"""


def render(payload: dict) -> str:
    lines = [
        "# Layer 13 — A model SSI exclusion",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. No benefit was filed. The sixteen held answers are not carried out.",
        "",
        payload["next"],
        "",
        STATUTE,
        "",
        "## The $1,600 case, retained",
        "",
        "Limit $2,000. Start $1,600. Credit $500, kept.",
        "",
        "| Month after receipt | No exclusion | 9-month window | 12-month window |",
        "| --- | ---: | ---: | ---: |",
    ]
    for row in payload["rows"]:
        lines.append(f"| {row['month']} | {row['counted']:,} | {row['nine']:,} | {row['twelve']:,} |")
    lines += ["", "## Checks", "", "| Check | Measured | Result |", "| --- | --- | --- |"]
    for item in payload["findings"]:
        lines.append(f"| {item['name']} | {item['measured']} | {item['result']} |")
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer13.json", payload)
    write_json("layer13.json", payload).with_name("layer13.md").write_text(render(payload))
    fails = sum(item["result"] == "FAIL" for item in payload["findings"])
    print(f"SIMULATION layer 13 findings {len(payload['findings'])} fails {fails}")


if __name__ == "__main__":
    main()
