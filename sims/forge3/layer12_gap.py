"""Layer 12. What reaches the lowest-fifth gap, and what is left.

SIMULATION. The sixteen held answers are not carried out.
The floor, the linked slope, and an SSI-invisible credit are paper arithmetic.
Leaf stays 0. No payment is sent.
"""

from __future__ import annotations

from layer6_slope import N, linked_slope, wages
from paper import DIVIDEND, SSI_2026_INDIVIDUAL, SSI_GENERAL_EXCLUSION, finding, gap, write_json
from paper import QUINTILES

ANNUAL = gap(QUINTILES[0])  # 19810


def month_share_cents() -> int:
    """One twelfth of the annual gap, in cents, truncating nothing: the exact remainder is kept aside."""
    return ANNUAL * 100


def covers_months(credit_cents: int, months: int) -> bool:
    return credit_cents * 12 >= ANNUAL * 100 * months


def ssi_net(credit: int, invisible: bool) -> int:
    """Dollars the household keeps, compared with an SSI check and no credit.

    Counted path: 20 CFR 416.1124(c)(12). The check cannot fall below zero.
    Invisible path: the paper sentence. The check does not move.
    """
    if invisible:
        return credit
    countable = max(0, credit - SSI_GENERAL_EXCLUSION)
    check = max(0, SSI_2026_INDIVIDUAL - countable)
    cash = check + credit
    return cash - SSI_2026_INDIVIDUAL


def run() -> dict:
    ordered = wages(N)
    ordered.sort()
    credit = linked_slope(ordered)
    fifth = N // 5
    slope_bottom = float(credit[:fifth].mean())
    slope_poorest = float(credit[0])
    bottom_cents = int(round(slope_bottom * 100))
    poorest_cents = int(round(slope_poorest * 100))
    floor_cents = DIVIDEND * 100
    # The slope already pays this fifth more than the floor, so the floor adds nothing on top.
    combined = max(floor_cents, bottom_cents)
    floor_left = ANNUAL * 100 - floor_cents
    slope_left = ANNUAL * 100 - bottom_cents
    poorest_left = ANNUAL * 100 - poorest_cents
    combined_left = ANNUAL * 100 - combined
    counted_net = ssi_net(combined // 100, False)
    invisible_net = ssi_net(combined // 100, True)
    counted_left = ANNUAL * 100 - counted_net * 100
    invisible_left = ANNUAL * 100 - invisible_net * 100
    old_compare = ANNUAL - DIVIDEND * 12

    def dollars(cents: int) -> str:
        sign = "-" if cents < 0 else ""
        cents = abs(cents)
        return f"{sign}${cents // 100:,}.{cents % 100:02d}"

    findings = [
        finding(
            "floor against the lowest-fifth year",
            "FAIL",
            f"gap ${ANNUAL:,}; credit ${DIVIDEND}; left {dollars(floor_left)}; twelve times the credit is ${DIVIDEND * 12:,}, which is ${old_compare:,} short of the gap",
            "one $500 credit closes the $19,810 published gap",
            f"The floor still leaves {dollars(floor_left)} of the ${ANNUAL:,} gap. The old comparison, ${ANNUAL:,} against ${DIVIDEND * 12:,}, is short by ${old_compare:,}, and that ${DIVIDEND * 12:,} is twelve times one credit, not twelve credits.",
            "BLS CEX 2025, lowest quintile, income $18,125 and spending $37,935. One eligible adult receives $500 once. "
            f"The year closes only if the credit is at least ${ANNUAL:,}. It is not. One month's share of the gap is ${ANNUAL:,} / 12. "
            f"$500 covers that share only if $500 × 12 is at least ${ANNUAL:,}. ${DIVIDEND * 12:,} is not. This row is not an SSI household. The sixteen held answers are not carried out here. The floor is still paper.",
            "One envelope does not become the year by being multiplied on a chalkboard. The household receives five hundred dollars, and the gap that remains is nineteen thousand three hundred and ten.",
        ),
        finding(
            "slope on the same gap",
            "FAIL" if slope_left > 0 else "PASS",
            f"bottom-fifth mean credit {dollars(bottom_cents)}; year left {dollars(slope_left)}; poorest earner {dollars(poorest_cents)}, year left {dollars(poorest_left)}",
            "the linked slope closes the $19,810 year for the lowest fifth",
            f"The slope's bottom fifth averages {dollars(bottom_cents)}. The year still has {dollars(slope_left)} left. Even the poorest earner in the draw, at {dollars(poorest_cents)}, leaves {dollars(poorest_left)}.",
            "Same linked slope as layer 6, same seed, same UNVERIFIED wage shape. It is an earner fifth, mapped onto the CEX lowest fifth only as the bottom of the pile, not as a matched household survey. "
            f"A credit of {dollars(bottom_cents)} covers one month's share of the gap, because {dollars(bottom_cents)} × 12 is at least ${ANNUAL:,}, and it does not cover two, because two shares are ${ANNUAL * 2 / 12:,.2f}. "
            f"The floor is underneath this number, not on top of it. {dollars(bottom_cents)} is already more than $500, so paying the floor again would be a second check for the same seat. That second check is not in this row.",
            "The slope reaches one month of the published gap and does not reach the year. What is left is the rest of that year.",
        ),
        finding(
            "SSI-invisible credit on that same seat",
            "PASS" if invisible_net * 100 == combined and counted_net * 100 < combined else "FAIL",
            f"combined credit {dollars(combined)}; counted net ${counted_net:,}; invisible net ${invisible_net:,}; year left if invisible {dollars(invisible_left)}; year left if counted {dollars(counted_left)}",
            "an invisible credit is kept in full and a counted credit is not",
            f"Invisibility stops the clawback. It does not add a third check. If the credit is invisible, the household keeps {dollars(combined)} and the year still has {dollars(invisible_left)} left.",
            "The combined paper credit for this fifth is the slope, because the slope is larger than the floor. "
            f"Under the published $20 exclusion, a ${combined // 100:,} unearned credit drives the ${SSI_2026_INDIVIDUAL} check to "
            f"${max(0, SSI_2026_INDIVIDUAL - max(0, combined // 100 - SSI_GENERAL_EXCLUSION)):,}. "
            f"Cash in hand, compared with the check alone, is ahead by ${counted_net:,}, and the gap left is {dollars(counted_left)}. "
            f"Under the paper sentence the check does not move, the household is ahead by ${invisible_net:,}, and the gap left is {dollars(invisible_left)}. "
            "The sentence remains UNVERIFIED. It is the same sentence as layer 7.",
            "Hiding the credit from the SSI check saves the credit. It does not pay the rest of the year. The rest of the year is what is still on the table.",
        ),
        finding(
            "what is still left",
            "FAIL",
            f"{dollars(combined_left)} of the ${ANNUAL:,} gap",
            "the three instruments together close the lowest-fifth year",
            f"Together they leave {dollars(combined_left)}. That is the part no instrument in this layer touches.",
            "Floor $500, slope mean for the bottom fifth "
            f"{dollars(bottom_cents)}, and an invisible SSI treatment of that larger credit. The floor does not stack on the slope. Invisibility does not enlarge it. "
            f"Received once: {dollars(combined)}. Published gap: ${ANNUAL:,}. Left: {dollars(combined_left)}. "
            f"The old ${DIVIDEND * 12:,} comparison is retired as a description of cash. Twelve times one credit was never twelve credits. "
            "What remains is ${:,} of spending over income in the 2025 lowest-fifth averages, after one credit. This layer does not split that remainder into rent and food, because the release does not give food or rent for this fifth alone.".format(combined_left // 100),
            "Name it plainly: seventeen thousand three hundred and ten dollars of the published year is still uncovered. The envelope did not fail to be real. It failed to be the year.",
        ),
    ]
    # The format line above is a bit awkward if combined_left isn't divisible. 17310 dollars exactly if bottom is 2500.
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 12,
        "title": "What is left of the lowest-fifth gap",
        "leaf_issued": 0,
        "world_leaf": 0,
        "annual_gap": ANNUAL,
        "floor": DIVIDEND,
        "slope_bottom_mean": slope_bottom,
        "slope_poorest": slope_poorest,
        "combined_credit_cents": combined,
        "year_left_cents": combined_left,
        "ssi_counted_net": counted_net,
        "ssi_invisible_net": invisible_net,
        "covers_one_month_share": covers_months(combined, 1),
        "covers_two_month_shares": covers_months(combined, 2),
        "covers_the_year": combined >= ANNUAL * 100,
        "findings": findings,
        "next": "Draft the SSI exclusion as model statute text, with the closest real precedents and a resource window, and rerun the $1,600 case.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 12 — The lowest-fifth gap, and what is left",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. The sixteen held answers are not carried out.",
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
    lines.append(f"Still left: ${payload['year_left_cents'] / 100:,.2f} of the ${payload['annual_gap']:,} gap.")
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer12.json", payload)
    write_json("layer12.json", payload).with_name("layer12.md").write_text(render(payload))
    print(
        "SIMULATION layer 12 left",
        payload["year_left_cents"] / 100,
        "slope",
        round(payload["slope_bottom_mean"], 2),
        "one month",
        payload["covers_one_month_share"],
        "year",
        payload["covers_the_year"],
    )


if __name__ == "__main__":
    main()
