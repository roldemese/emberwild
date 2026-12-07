"""Layer 7. An SSI-invisible credit, on paper.

SIMULATION. The $20 exclusion and the resource limits are cited from the CFR.
The sentence that would hide this credit from SSI is not in those rules. It is UNVERIFIED.
Leaf stays 0. No benefit is filed.
"""

from __future__ import annotations

from paper import DIVIDEND, SSI_2026_INDIVIDUAL, SSI_GENERAL_EXCLUSION, finding, write_json

# 20 CFR 416.1205(c), effective January 1, 1989, as published on the SSA CFR page.
RESOURCE_LIMIT_INDIVIDUAL = 2000
RESOURCE_LIMIT_COUPLE = 3000
STARTING_RESOURCES = 1600
OTHER_UNEARNED = 30


def counted_month(credit: int, other_unearned: int = 0) -> dict:
    """Current rule. 20 CFR 416.1124(c)(12): the first $20 of unearned income is not counted."""
    unearned = credit + other_unearned
    exclusion = min(SSI_GENERAL_EXCLUSION, unearned)
    countable = unearned - exclusion
    check = SSI_2026_INDIVIDUAL - countable
    return {
        "check": check,
        "cash": check + credit,
        "countable": countable,
        "net_versus_no_credit": (check + credit) - (SSI_2026_INDIVIDUAL - max(0, other_unearned - SSI_GENERAL_EXCLUSION)),
    }


def invisible_month(credit: int, other_unearned: int = 0) -> dict:
    """Paper statute. The credit is not unearned income. Other income is still counted."""
    exclusion = min(SSI_GENERAL_EXCLUSION, other_unearned)
    countable = other_unearned - exclusion
    check = SSI_2026_INDIVIDUAL - countable
    baseline_check = check  # credit changes nothing about the check
    return {
        "check": check,
        "cash": check + credit,
        "countable_from_credit": 0,
        "net_versus_no_credit": credit,
        "check_unchanged": check == baseline_check,
    }


def run() -> dict:
    counted = counted_month(DIVIDEND, 0)
    invisible = invisible_month(DIVIDEND, 0)
    counted_other = counted_month(DIVIDEND, OTHER_UNEARNED)
    invisible_other = invisible_month(DIVIDEND, OTHER_UNEARNED)
    no_credit_other = counted_month(0, OTHER_UNEARNED)
    resources_counted = STARTING_RESOURCES + DIVIDEND
    resources_invisible = STARTING_RESOURCES
    counted_ok = (
        counted["countable"] == DIVIDEND - SSI_GENERAL_EXCLUSION
        and counted["check"] == SSI_2026_INDIVIDUAL - (DIVIDEND - SSI_GENERAL_EXCLUSION)
        and counted["net_versus_no_credit"] == SSI_GENERAL_EXCLUSION
    )
    invisible_ok = (
        invisible["check"] == SSI_2026_INDIVIDUAL
        and invisible["net_versus_no_credit"] == DIVIDEND
        and invisible_other["check"] == no_credit_other["check"]
        and invisible_other["net_versus_no_credit"] == DIVIDEND
    )
    resource_counted_fails = resources_counted > RESOURCE_LIMIT_INDIVIDUAL
    resource_invisible_holds = resources_invisible <= RESOURCE_LIMIT_INDIVIDUAL
    findings = [
        finding(
            "current rule, the credit is unearned income",
            "PASS" if counted_ok else "FAIL",
            f"SSI check ${counted['check']}; cash ${counted['cash']}; net ${counted['net_versus_no_credit']}",
            "under 20 CFR 416.1124(c)(12), a $500 unearned credit leaves the household $20 ahead",
            f"Under the rule that is actually published, the $500 is unearned income, $20 is ignored, and the household is ahead by ${counted['net_versus_no_credit']}.",
            "20 CFR 416.1124(c)(12), as published on the SSA CFR page: the first $20 of unearned income in a month is not counted, apart from in-kind support and maintenance in another household and income based on need. This credit is not income based on need. It is the same amount for a person with no wages and a person with wages. Countable unearned income is "
            f"${counted['countable']}. The 2026 federal SSI standard for an individual is ${SSI_2026_INDIVIDUAL}, from the SSA SSI payment-standard table. The check falls to ${counted['check']}. Cash in hand is ${counted['cash']}, which is ${counted['net_versus_no_credit']} more than the check with no credit. A couple is not calculated. This is the sourced month.",
            "This is the clawback from layer 1, now with the regulation under it. Twenty dollars is what the published rule keeps. The other four hundred and eighty come back out of the SSI check.",
        ),
        finding(
            "paper statute, the credit is not income",
            "PASS" if invisible_ok else "FAIL",
            f"SSI check stays ${invisible['check']}; cash ${invisible['cash']}; net ${invisible['net_versus_no_credit']}; with ${OTHER_UNEARNED} of other unearned income the check stays ${invisible_other['check']}",
            "if a federal sentence excludes the credit, the SSI check does not move and the household keeps $500",
            f"If the credit is excluded from income, the SSI check stays ${invisible['check']} and the household is ahead by ${invisible['net_versus_no_credit']}.",
            "20 CFR 416.1124(b) already says some federal laws other than the Social Security Act keep unearned income from being counted, and points at an appendix. Paragraph (c) lists what the regulation itself ignores. A citizen credit is not in (c)(1) through (c)(24). The EITC is a different exclusion: 20 CFR 416.1112(c)(1) keeps an earned-income tax credit out of earned income, and 20 CFR 416.1210(o) points at a resource exclusion for federal tax refunds and EITC advances. POMS SI 00830.060 and SI 01130.676 describe that tax-credit treatment, including a 12-month resource exclusion for federal tax refunds and advance tax credits received on or after 1 January 2010. This credit is not a tax refund and not an EITC. The paper sentence, which is not law, is: \"This credit is not income and not a resource for title XVI.\" Status: UNVERIFIED. Under that sentence the check does not move. With an extra "
            f"${OTHER_UNEARNED} of ordinary unearned income, the check is ${invisible_other['check']} with the credit and ${no_credit_other['check']} without it. The credit added ${invisible_other['net_versus_no_credit']} and did not deepen the other offset.",
            "Do not tell an SSI household the envelope is invisible. The sentence that would make it so has not been written. If it is written, the check stays and the envelope stays. That is the whole test.",
        ),
        finding(
            "the next month's resources",
            "PASS" if resource_counted_fails and resource_invisible_holds else "FAIL",
            f"retained and counted: ${resources_counted:,} against a ${RESOURCE_LIMIT_INDIVIDUAL:,} limit; excluded: ${resources_invisible:,} still under the limit",
            "a retained $500 on top of $1,600 is over the individual resource limit unless the credit is excluded",
            f"A person with ${STARTING_RESOURCES:,} already set aside goes to ${resources_counted:,} if the $500 is kept and counted. The individual limit is ${RESOURCE_LIMIT_INDIVIDUAL:,}. Under the paper exclusion they stay at ${resources_invisible:,}.",
            "20 CFR 416.1205(c), as published on the SSA CFR page, sets the resource limit at $2,000 for an individual and $3,000 for an individual with an eligible spouse, effective 1 January 1989. The paper household starts at $1,600, under the limit. The month's credit is income in the month it arrives. If it is still in the account afterward and no exclusion covers it, it is a resource, and $2,100 is over $2,000. The paper statute excludes it the way the EITC pattern excludes a tax credit for a time. That application to this credit is UNVERIFIED. The arithmetic is not: counted resources fail the limit; excluded resources do not.",
            "An envelope that costs someone their check the next month is not a gift. If the credit is to be invisible, the sentence has to cover the jar as well as the month.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 7,
        "title": "An SSI-invisible credit",
        "leaf_issued": 0,
        "world_leaf": 0,
        "statute": "UNVERIFIED",
        "citation_income": "20 CFR 416.1124(c)(12) and (b)",
        "citation_resources": "20 CFR 416.1205(c)",
        "citation_pattern": "20 CFR 416.1112(c)(1); 20 CFR 416.1210(o); POMS SI 00830.060; POMS SI 01130.676",
        "counted": counted,
        "invisible": invisible,
        "findings": findings,
        "next": "Size a segregated reserve so the thinnest Treasury day can still pay the full $122.65 billion without spending the operating account.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 7 — An SSI-invisible credit",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. No benefit was filed.",
        "",
        "The hiding sentence is UNVERIFIED. It is not in the regulation.",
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
    lines.append("Paper sentence, not law: \"This credit is not income and not a resource for title XVI.\"")
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer7.json", payload)
    write_json("layer7.json", payload).with_name("layer7.md").write_text(render(payload))
    fails = sum(item["result"] == "FAIL" for item in payload["findings"])
    print(f"SIMULATION layer 7 findings {len(payload['findings'])} fails {fails}")


if __name__ == "__main__":
    main()
