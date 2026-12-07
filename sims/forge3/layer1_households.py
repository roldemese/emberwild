"""Layer 1. Kitchen-table paper for the $500 floor and a wage ladder.

SIMULATION. No payment is sent. Leaf stays 0. Synthetic ranks only.
The public half uses the 2025 Consumer Expenditure Survey averages.
The draw half uses a lognormal wage shape marked UNVERIFIED.
"""

from __future__ import annotations

import math

import numpy as np

from paper import (
    ADULT_CITIZENS,
    DIVIDEND,
    FOOD_AT_HOME,
    LADDER,
    QUINTILES,
    SEED,
    SSI_2026_INDIVIDUAL,
    SSI_GENERAL_EXCLUSION,
    TABULATED_WAGE_2025,
    WAGE_SIGMA,
    finding,
    gap,
    month_closes,
    write_json,
    year_closes,
)

N = 4_000_000


def public_table() -> list[dict]:
    rows = []
    for index, row in enumerate(QUINTILES):
        annual = gap(row)
        ladder = LADDER[index]
        entry = {
            "quintile": row["name"],
            "consumer_units_thousands": row["count_thousands"],
            "income": row["income"],
            "spending": row["spending"],
            "annual_gap": annual,
            "lower_bound": row["bound"],
            "floor_credit_one_adult": DIVIDEND,
            "ladder_credit_one_adult": ladder,
        }
        for adults in (1, 2, 3, 4):
            entry[f"floor_month_{adults}"] = month_closes(DIVIDEND * adults, annual)
            entry[f"floor_year_{adults}"] = year_closes(DIVIDEND * adults, annual)
            entry[f"ladder_month_{adults}"] = month_closes(ladder * adults, annual)
            entry[f"ladder_year_{adults}"] = year_closes(ladder * adults, annual)
        rows.append(entry)
    return rows


def weighted_outlay(per_unit: tuple[int, ...]) -> int:
    """Dollars if each published consumer unit receives one credit of that size."""
    return sum(row["count_thousands"] * 1000 * credit for row, credit in zip(QUINTILES, per_unit))


def wage_draw(n: int, rng: np.random.Generator) -> np.ndarray:
    mu = math.log(TABULATED_WAGE_2025) - (WAGE_SIGMA ** 2) / 2
    return rng.lognormal(mu, WAGE_SIGMA, size=n)


def exact_smooth(n: int) -> np.ndarray:
    """Integer-dollar credits from $1000 down to $0 whose sum is exactly 500 * n."""
    index = np.arange(n, dtype=np.int64)
    cents = (100_000 * (n - 1 - index)) // (n - 1)
    drift = np.int64(DIVIDEND * 100 * n - cents.sum())
    if drift < 0 or drift > n:
        raise RuntimeError(f"smooth ladder drift {drift}")
    if drift:
        cents[: int(drift)] += 1
    if int(cents.sum()) != DIVIDEND * 100 * n:
        raise RuntimeError("smooth ladder outlay drifted")
    return cents


def worst_notch(wages: np.ndarray, credit: np.ndarray) -> dict:
    order = np.argsort(wages, kind="mergesort")
    w = wages[order]
    c = credit[order]
    wage_gain = np.diff(w)
    credit_drop = c[:-1] - c[1:]
    # A notch is a credit cut larger than the wage gain that caused it.
    harm = credit_drop - wage_gain
    at = int(np.argmax(harm))
    return {
        "worst_net_harm": float(harm[at]),
        "wage_before": float(w[at]),
        "wage_after": float(w[at + 1]),
        "wage_gain": float(wage_gain[at]),
        "credit_before": float(c[at]),
        "credit_after": float(c[at + 1]),
        "people": int(n_from(wages)),
    }


def n_from(wages: np.ndarray) -> int:
    return int(wages.shape[0])


def step_credits(n: int) -> np.ndarray:
    if n % 5 != 0:
        raise RuntimeError("draw size must divide into five equal fifths")
    block = n // 5
    return np.repeat(np.array(LADDER, dtype=np.int64), block)


def eligibility_cases() -> list[dict]:
    """The published rule, one row at a time. Caught deaths are ineligible."""
    cases = [
        ("living adult citizen", 500, "the person the floor names"),
        ("lawful permanent resident", 0, "LPR is outside the citizen floor"),
        ("other noncitizen", 0, "outside the citizen floor"),
        ("incarcerated adult citizen", 0, "the policy withholds the credit"),
        ("duplicate copy", 0, "the extra row is not a second person"),
        ("synthetic identity", 0, "a synthetic row is not paid"),
        ("citizenship-source mismatch", 0, "the policy withholds the credit"),
        ("deceased, feed already arrived", 0, "a caught death is ineligible"),
        ("deceased 20 days, feed lag 30 days, paid on day 0", 500, "30 is not <= 20, so the feed has not arrived"),
        ("unbanked living adult citizen", 500, "unbanked stays eligible; the rail is the question, not the amount"),
    ]
    return [{"case": name, "credit": credit, "why": why} for name, credit, why in cases]


def death_still_paid(lag: int, days_since_death: int, auth_day: int) -> bool:
    """Same comparison the payment desk used: caught when lag <= days since death + auth day."""
    caught = lag <= days_since_death + auth_day
    return not caught


def ssi_month() -> dict:
    countable = max(0, DIVIDEND - SSI_GENERAL_EXCLUSION)
    check = SSI_2026_INDIVIDUAL - countable
    cash = check + DIVIDEND
    return {
        "fbr": SSI_2026_INDIVIDUAL,
        "credit": DIVIDEND,
        "exclusion": SSI_GENERAL_EXCLUSION,
        "countable_if_counted": countable,
        "ssi_check_if_counted": check,
        "cash_if_counted": cash,
        "net_if_counted": cash - SSI_2026_INDIVIDUAL,
        "net_if_excluded": DIVIDEND,
        "counting_label": "UNVERIFIED",
    }


def run() -> dict:
    table = public_table()
    q1 = table[0]
    q2 = table[1]
    annual_q1 = q1["annual_gap"]
    annual_q2 = q2["annual_gap"]
    floor_units = weighted_outlay((DIVIDEND,) * 5)
    ladder_units = weighted_outlay(LADDER)
    ceiling = ADULT_CITIZENS * DIVIDEND

    rng = np.random.default_rng(SEED)
    wages = wage_draw(N, rng)
    mean_wage = float(wages.mean())
    step = step_credits(N).astype(np.float64)
    # Step credits follow wage order, poorest fifth first.
    order = np.argsort(wages, kind="mergesort")
    step_on_people = np.empty(N, dtype=np.float64)
    step_on_people[order] = step
    smooth_cents = exact_smooth(N)
    smooth = np.empty(N, dtype=np.float64)
    smooth[order] = smooth_cents / 100
    floor = np.full(N, float(DIVIDEND))

    notch_floor = worst_notch(wages, floor)
    notch_step = worst_notch(wages, step_on_people)
    notch_smooth = worst_notch(wages, smooth)
    fifth = N // 5
    bottom_floor = float(floor[order][:fifth].mean())
    bottom_step = float(step_on_people[order][:fifth].mean())
    bottom_smooth = float(smooth[order][:fifth].mean())
    outlay_floor = int(round(floor.sum()))
    outlay_step = int(round(step_on_people.sum()))
    outlay_smooth = int(round(smooth.sum()))

    paid_early = death_still_paid(30, 20, 0)
    ssi = ssi_month()
    q2_left_cents = DIVIDEND * 100 - (annual_q2 * 100) // 12

    findings = [
        finding(
            "lowest fifth, one adult, the month",
            "FAIL",
            f"gap ${annual_q1:,} a year; $500 * 12 = $6,000",
            "one adult's $500 covers a twelfth of the published gap",
            f"The lowest fifth is short ${annual_q1:,} a year on the 2025 averages. One $500 credit does not cover a month of that gap.",
            "BLS Consumer Expenditure Survey 2025, release USDL-26-1619. The lowest income quintile averages $18,125 of income and $37,935 of spending. The gap is $19,810 a year, so a month of it is $19,810 / 12. A credit covers that month only when credit × 12 is at least $19,810. $500 × 12 is $6,000. Four eligible adults ($2,000) do cover the average month, because $2,000 × 12 is $24,000. Three adults ($1,500 × 12 = $18,000) still fall short. This is the average consumer unit, not every household inside the fifth, and it is not a rent bill.",
            "At that table the floor is a real envelope. It does not pay the month the averages describe. I would not tell that household the $500 closes it.",
        ),
        finding(
            "lowest fifth, the year",
            "FAIL",
            f"${annual_q1:,} gap against $500, $1,000, $1,500, or $2,000",
            "the credit covers the published annual gap for 1 to 4 eligible adults",
            f"No household of one to four eligible adults clears the lowest fifth's ${annual_q1:,} average year, on the floor or on the ladder.",
            "The year clears only when the credit is at least $19,810. The floor pays $500 per eligible adult. The ladder mapped onto these income fifths pays $1,000, $700, $500, $300, and $0, so the lowest fifth's ladder credit is $1,000 per adult. Four adults on the ladder receive $4,000, which is still the smaller number. Forty adults would be enough on the floor. That is not a household.",
            "The year at that table is a much larger hole than one envelope, and a taller envelope in the same fifth does not become the year.",
        ),
        finding(
            "second fifth, one adult, the month",
            "PASS",
            f"gap ${annual_q2:,} a year; $500 × 12 = $6,000",
            "one adult's $500 covers a twelfth of the published gap",
            f"The second fifth is short ${annual_q2:,} a year. One $500 credit covers a month of that average gap and leaves $56.25 unspent if the rest is applied to the month.",
            "Income $46,080, spending $51,405, gap $5,325. A twelfth is $443.75. $500 is larger, by $56.25. The same $500 does not cover the year. The ladder would pay this fifth $700 per adult, which also covers the average month ($700 × 12 = $8,400) and not the year.",
            "This is the table where the envelope actually covers the average month. It is one month. The other eleven are still short on the published year.",
        ),
        finding(
            "third fifth and above, the averages",
            "PASS",
            "third gap $-9,601; fourth $-34,099; highest $-126,676",
            "a negative gap means the published average already spends less than it receives",
            "On the published averages, the third, fourth, and highest fifths already spend less than they receive. The floor is not what balances those tables.",
            "Third-quintile income $78,584 against spending $68,983. Fourth $126,349 against $92,250. Highest $286,188 against $159,512. A $500 credit adds to a surplus. It is not a rescue there. These are averages across owners and renters, and a household inside the fifth can still be short.",
            "The floor's work, if it has work, is in the two fifths that are already behind. Higher up it is a gift on top of a surplus.",
        ),
        finding(
            "food at home, average consumer unit",
            "FAIL",
            f"$500 × 12 = $6,000 against food at home ${FOOD_AT_HOME:,}",
            "the credit covers one month of average food at home",
            f"$500 is a little short of one month of food at home for the average consumer unit, whose food at home is ${FOOD_AT_HOME:,} a year.",
            "The same 2025 release puts food at home at $6,491 for all consumer units, which is $6,491 / 12 a month, about $540.92. $500 × 12 is $6,000, under $6,491, so the credit misses both that month and the year. This is the average unit, not the lowest fifth's own grocery bill. The release does not give food by quintile.",
            "It is fair to say the envelope is in the neighborhood of a grocery month. It is not fair to say it is the grocery month. It comes up short of the average.",
        ),
        finding(
            "equal outlay on equal fifths",
            "PASS" if outlay_floor == outlay_step == outlay_smooth else "FAIL",
            f"floor ${outlay_floor:,}; step ${outlay_step:,}; smooth ${outlay_smooth:,}; n={N:,}",
            "step ladder and smooth ladder move the same dollars as $500 times every person",
            f"On {N:,} synthetic earners split into equal fifths, the floor, the step ladder, and the smooth ladder each move ${outlay_floor:,}.",
            "The step ladder pays $1,000, $700, $500, $300, and $0. Those average $500, and the draw divides by five, so the sum matches to the dollar. The smooth ladder runs from $1,000 down to $0 in integer cents and is adjusted by at most a dollar a person so the sum matches exactly. Wages are lognormal, sigma 0.85, which is the UNVERIFIED shape from the citizen config. The mean is fitted to the SSA tabulated average wage for 2025, $69,861.77. The draw's mean came out "
            f"${mean_wage:,.2f}. This is an earner draw, not a household draw, and it is not the CEX income distribution.",
            "Same pile of dollars, three ways of handing it out. That part is honest. It does not make the three ways the same at a table.",
        ),
        finding(
            "bottom fifth receives more on a ladder",
            "PASS" if bottom_step > bottom_floor and bottom_smooth > bottom_floor else "FAIL",
            f"floor ${bottom_floor:,.0f}; step ${bottom_step:,.0f}; smooth ${bottom_smooth:,.0f}",
            "the poorest fifth's average credit is higher on both ladders than on the flat floor",
            f"The poorest fifth of the earner draw averages ${bottom_step:,.0f} on the step ladder and ${bottom_smooth:,.0f} on the smooth ladder, against ${bottom_floor:,.0f} on the floor.",
            "Equal fifths by wage rank. The step ladder's entire bottom fifth is on the $1,000 step. The smooth ladder's bottom fifth averages a bit under that, because it has already started to slope, and still above $500. The top fifth of the step ladder receives $0. The floor pays that fifth $500 anyway.",
            "If the pile is fixed, a ladder moves dollars toward the bottom and takes them from the top. The flat floor refuses that choice.",
        ),
        finding(
            "step ladder notch",
            "FAIL" if notch_step["worst_net_harm"] > 0 else "PASS",
            f"worst credit cut exceeds the wage gain by ${notch_step['worst_net_harm']:,.2f}",
            "no one loses more credit than the wages they gained by crossing a step",
            "The step ladder cuts the credit by hundreds of dollars across a wage gain of pennies. One more dollar of wages can cost the step.",
            f"Sorted earners, equal fifths. At the worst boundary the wage moves from ${notch_step['wage_before']:,.4f} to ${notch_step['wage_after']:,.4f}, a gain of ${notch_step['wage_gain']:,.4f}, while the credit falls from ${notch_step['credit_before']:,.0f} to ${notch_step['credit_after']:,.0f}. The published CEX bounds ($32,623, $60,056, $99,007, $160,635) would be the same kind of edge if the steps were tied to them. The floor's worst notch is ${notch_floor['worst_net_harm']:,.2f}, which is a pass on this bar. The smooth ladder's worst is ${notch_smooth['worst_net_harm']:,.2f}.",
            "A staircase that takes back $300 because someone earned a little more will be felt at the kitchen table long before the average kindness of the ladder is felt. I would not ship the steps.",
        ),
        finding(
            "smooth ladder notch",
            "PASS" if notch_smooth["worst_net_harm"] <= 0 else "FAIL",
            f"worst net harm ${notch_smooth['worst_net_harm']:,.2f}",
            "no one loses more credit than the wages they gained",
            (
                "The smooth ladder, $1,000 down to $0 with the same total dollars, does not punish a small wage gain."
                if notch_smooth["worst_net_harm"] <= 0
                else "The smooth ladder still punishes someone: a one-cent credit step is larger than the wage gap beside it."
            ),
            f"Worst case in the draw: wage gain ${notch_smooth['wage_gain']:,.4f}, credit from ${notch_smooth['credit_before']:,.2f} to ${notch_smooth['credit_after']:,.2f}. Net harm ${notch_smooth['worst_net_harm']:,.4f}. Harm is the credit cut minus the wage gain. A negative number means the wages rose by more than the credit fell. Credits are integer cents, so the slope moves in one-cent clicks. This ladder is a paper control, not a proposal that has been read.",
            (
                "If there is to be a ladder, make it a slope. The staircase is the part that bites."
                if notch_smooth["worst_net_harm"] <= 0
                else "A slope in cents can still click down faster than wages click up, where the crowd of earners is thickest. The fix is a credit that never falls by more than the wage rose, not a finer speech."
            ),
        ),
        finding(
            "death twenty days old, lag thirty",
            "FAIL" if paid_early else "PASS",
            "paid" if paid_early else "withheld",
            "a death the feed cannot yet have reported receives no credit",
            "A person who died 20 days ago is still paid, because the feed's own lag floor is 30 days and the payment is authorized on day 0.",
            "The payment desk catches a death when the lag is less than or equal to days since death plus the authorization day. Lag 30, death 20 days old, authorization day 0: 30 is not less than or equal to 20, so the row is missed and the $500 goes out. This is one household, not the population curve. Forge II already measured that curve. It is not redrawn here.",
            "The envelope would arrive at a quiet house. The rule as written does that. I do not have a kinder reading of the arithmetic.",
        ),
        finding(
            "unbanked check and a bill due on day 1",
            "FAIL",
            "check on day 7, card on day 3, same-day ACH on day 0",
            "an eligible unbanked person has the credit in hand on the day the bill is due",
            "The unbanked person is still owed $500, and a paper check on day 7 misses a bill that is due on day 1.",
            "The eligibility sentence keeps unbanked people in. The rail timing used on the payment desk puts a check at authorization plus 7 days, a prepaid card at plus 3, and same-day ACH on the authorization day for someone with an account. Day 1 against day 7 is a miss even when the amount is right. The 4.2 percent figure is the FDIC 2023 household rate. This check does not recount those households.",
            "The money can be real and still be late. Late is how a fee starts. The floor should say which day it means.",
        ),
        finding(
            "SSI individual, if the credit counts as unearned income",
            "FAIL",
            f"net ${ssi['net_if_counted']} if counted; ${ssi['net_if_excluded']} if excluded",
            "the household is better off by the full $500 in the month the credit arrives",
            f"If the $500 counts as unearned income, a 2026 SSI individual is better off by ${ssi['net_if_counted']} that month, not by $500.",
            f"The 2026 federal SSI standard for an eligible individual is ${SSI_2026_INDIVIDUAL}. The general income exclusion used here is ${SSI_GENERAL_EXCLUSION}. Countable unearned income would be ${ssi['countable_if_counted']}, the SSI check would fall from ${SSI_2026_INDIVIDUAL} to ${ssi['ssi_check_if_counted']}, and cash in hand would be ${ssi['cash_if_counted']} against ${SSI_2026_INDIVIDUAL} without the credit. Net ${ssi['net_if_counted']}. If a later statute excludes the credit, the net is ${ssi['net_if_excluded']}. That exclusion is not written. A couple is not calculated here. This is conditional arithmetic, not a ruling.",
            "Do not promise an SSI household the whole envelope until someone has said the credit is invisible to that check. Otherwise we would be taking back with one hand almost all of what we put in the other.",
        ),
        finding(
            "national ceiling",
            "PASS",
            f"{ADULT_CITIZENS:,} × ${DIVIDEND} = ${ceiling:,}",
            "the ceiling is adult citizens times $500, with no one silently added",
            f"The ceiling, if every adult citizen were paid once, is ${ceiling:,}. That is {ADULT_CITIZENS / 1e6:.1f} million people times $500.",
            "245.3 million is the ACS 2024 B29001 pin carried in the citizen config. It is not re-estimated in this layer. Incarceration, duplicates, synthetic rows, and deaths would change a real file. They are not subtracted here, so this number is the ceiling, not the check to be printed. CEX's 137.994 million consumer units are a different population and are not divided into this one.",
            "Write the ceiling on the board before anyone talks about a thin day at the Treasury. The next layer is that day.",
        ),
        finding(
            "CEX-weighted ladder is not exactly the same pile",
            "FAIL" if ladder_units != floor_units else "PASS",
            f"one credit per consumer unit: floor ${floor_units:,}; step ladder ${ladder_units:,}",
            "weighting the steps by the published consumer-unit counts keeps the same total as a flat $500",
            f"Tied to the published consumer-unit counts, the step ladder does not move the same dollars as a flat $500. Floor ${floor_units:,}. Ladder ${ladder_units:,}.",
            "The fifths are close in size and not equal: 27.770, 27.543, 27.778, 27.353, and 27.551 million consumer units. The $1,000 step sits on a slightly larger fifth than the $0 step, so the weighted ladder is heavier than $500 times every unit. The equal-outlay pass above is the synthetic equal fifths. This one is the published counts. Neither figure is the national ceiling.",
            "Equal fifths on paper are cleaner than the survey's own headcount. If the ladder is ever tied to these quintiles, weigh it again. Do not assume the pile stayed the same.",
        ),
    ]

    # Eligibility identity is exact, so a broken case fails the run rather than hiding in prose.
    expected = {row["case"]: row["credit"] for row in eligibility_cases()}
    if expected["living adult citizen"] != 500 or expected["duplicate copy"] != 0:
        raise RuntimeError("eligibility table drifted")
    if any(item["result"] not in ("PASS", "FAIL") for item in findings):
        raise RuntimeError("unjudged finding")

    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 1,
        "title": "Kitchen table: the $500 floor and a wage ladder",
        "seed": SEED,
        "leaf_issued": 0,
        "world_leaf": 0,
        "draw_n": N,
        "wage_mean": mean_wage,
        "wage_sigma_label": "UNVERIFIED",
        "table": table,
        "ceiling_dollars": ceiling,
        "cex_floor_one_credit_per_unit": floor_units,
        "cex_ladder_one_credit_per_unit": ladder_units,
        "outlay": {"floor": outlay_floor, "step": outlay_step, "smooth": outlay_smooth},
        "bottom_fifth_mean_credit": {"floor": bottom_floor, "step": bottom_step, "smooth": bottom_smooth},
        "notch": {"floor": notch_floor, "step": notch_step, "smooth": notch_smooth},
        "q2_unspent_cents_if_month_is_paid": q2_left_cents,
        "eligibility": eligibility_cases(),
        "ssi": ssi,
        "findings": findings,
        "next": "Replay the $122.65 billion ceiling against every Daily Treasury Statement day in the extract. The kitchen table does not care about a window count. It cares whether the cash was there.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 1 — Kitchen table",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. No payment was sent.",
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
        lines.append(f"### {item['name']} — {item['result']}")
        lines.append("")
        lines.append(f"Plain. {item['plain']}")
        lines.append("")
        lines.append(f"Reading. {item['reading']}")
        lines.append("")
        lines.append(f"Warm. {item['warm']}")
        lines.append("")
    lines.append("## Quintile table")
    lines.append("")
    def cell(annual_gap: int, covered: bool) -> str:
        if annual_gap <= 0:
            return "surplus"
        return "yes" if covered else "no"

    lines.append("| Fifth | Income | Spending | Annual gap | Floor month, 1 adult | Ladder credit | Ladder month, 1 adult |")
    lines.append("| --- | ---: | ---: | ---: | --- | ---: | --- |")
    for row in payload["table"]:
        lines.append(
            f"| {row['quintile']} | {row['income']:,} | {row['spending']:,} | {row['annual_gap']:,} | "
            f"{cell(row['annual_gap'], row['floor_month_1'])} | {row['ladder_credit_one_adult']:,} | "
            f"{cell(row['annual_gap'], row['ladder_month_1'])} |"
        )
    lines.append("")
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer1.json", payload)
    md_path = write_json("layer1.json", payload).with_name("layer1.md")
    md_path.write_text(render(payload))
    fails = sum(1 for item in payload["findings"] if item["result"] == "FAIL")
    print(f"SIMULATION layer 1 findings {len(payload['findings'])} fails {fails}")


if __name__ == "__main__":
    main()
