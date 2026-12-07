"""Layer 6. A wage slope that never falls faster than the wage rises.

SIMULATION. The draw is the same lognormal shape as layer 1, sigma UNVERIFIED.
No payment is sent. Leaf stays 0.
"""

from __future__ import annotations

import math

import numpy as np

from paper import DIVIDEND, SEED, TABULATED_WAGE_2025, WAGE_SIGMA, finding, write_json

N = 4_000_000


def wages(n: int) -> np.ndarray:
    mu = math.log(TABULATED_WAGE_2025) - (WAGE_SIGMA ** 2) / 2
    rng = np.random.default_rng(SEED)
    return rng.lognormal(mu, WAGE_SIGMA, size=n)


def worst_harm(ordered_wages: np.ndarray, ordered_credit: np.ndarray) -> dict:
    gain = np.diff(ordered_wages)
    drop = ordered_credit[:-1] - ordered_credit[1:]
    harm = drop - gain
    at = int(np.argmax(harm))
    return {
        "worst_net_harm": float(harm[at]),
        "wage_gain": float(gain[at]),
        "credit_drop": float(drop[at]),
        "violations": int(np.sum(harm > 1e-9)),
    }


def linked_slope(ordered_wages: np.ndarray) -> np.ndarray:
    """Credit falls by at most the floored cent-gain of the wage, poorest first.

    The level is chosen so the credits sum to exactly $500 per person.
    Extra cents go to the richest people, which shortens a drop and cannot lengthen one.
    """
    n = ordered_wages.shape[0]
    gain_cents = np.floor(np.diff(ordered_wages) * 100 + 1e-9).astype(np.int64)
    gain_cents = np.maximum(gain_cents, 0)
    delta = np.zeros(n, dtype=np.int64)
    delta[1:] = np.cumsum(gain_cents)
    target = np.int64(DIVIDEND * 100 * n)

    def total(level: int) -> int:
        return int(np.maximum(np.int64(0), np.int64(level) - delta).sum())

    lo, hi = 0, int(delta[-1]) + DIVIDEND * 100
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if total(mid) <= target:
            lo = mid
        else:
            hi = mid - 1
    cents = np.maximum(np.int64(0), np.int64(lo) - delta)
    remainder = int(target - int(cents.sum()))
    if remainder < 0 or remainder >= n:
        raise RuntimeError(f"remainder {remainder} at level {lo}")
    if remainder:
        cents[-remainder:] += 1
    if int(cents.sum()) != target:
        raise RuntimeError("outlay drifted")
    # Raising the richest must not make any drop exceed the cent-gain.
    drop = cents[:-1] - cents[1:]
    if np.any(drop > gain_cents):
        raise RuntimeError("linked slope broke its own cent cap")
    return cents / 100


def run() -> dict:
    draw = wages(N)
    order = np.argsort(draw, kind="mergesort")
    ordered = draw[order]
    credit = linked_slope(ordered)
    harm = worst_harm(ordered, credit)
    fifth = N // 5
    bottom = float(credit[:fifth].mean())
    top = float(credit[-fifth:].mean())
    poorest = float(credit[0])
    richest = float(credit[-1])
    outlay = int(round(float(credit.sum())))
    passed = harm["violations"] == 0 and harm["worst_net_harm"] <= 1e-9 and outlay == DIVIDEND * N and bottom > DIVIDEND
    findings = [
        finding(
            "linked slope never falls faster than the wage",
            "PASS" if harm["violations"] == 0 and harm["worst_net_harm"] <= 1e-9 else "FAIL",
            f"worst net harm ${harm['worst_net_harm']:.6f}; violations {harm['violations']}; worst drop ${harm['credit_drop']:.4f} on a wage gain of ${harm['wage_gain']:.4f}",
            "for every adjacent pair in wage order, the credit drop is no larger than the wage gain",
            "There is a slope that does not punish a raise. Between neighbors, the credit falls by at most the wage gain, floored to the cent, and on this draw it never falls by more.",
            "Same seed and the same UNVERIFIED lognormal as layer 1: sigma 0.85, mean fitted to the 2025 SSA tabulated average wage of "
            f"${TABULATED_WAGE_2025:,.2f}. The draw mean is ${float(draw.mean()):,.2f}. People are ordered by wage. The cent-gain between two neighbors is the floor of that wage gap. The credit uses the whole of that cent-gain until it hits zero, so a one-cent raise can lower the credit by at most one cent, and a smaller gap lowers it by nothing. Layer 1's smooth ladder failed this test by $0.01 because a cent clicked down where the wage gap was smaller than a cent. This one does not. Worst net harm ${harm['worst_net_harm']:.6f} across {harm['violations']} violations. Net harm is the credit cut minus the wage gain.",
            "A raise does not leave them poorer. While the credit is still positive, it shrinks by the raise and by no more. Once it is already zero, the raise is theirs alone. The staircase took three hundred dollars for a raise of a fraction of a cent.",
        ),
        finding(
            "the linked slope moves the same dollars as the floor",
            "PASS" if outlay == DIVIDEND * N else "FAIL",
            f"outlay ${outlay:,} against ${DIVIDEND * N:,}",
            "the slope pays exactly $500 times the number of people",
            f"On {N:,} earners the linked slope pays ${outlay:,}, the same pile as a flat $500.",
            "The height of the slope is searched until the sum of the capped credits is at most the target, and any leftover cents, fewer than one per person, are added to the richest. Adding to the richest shortens a drop. It cannot create a faster fall. Poorest credit "
            f"${poorest:,.2f}. Richest ${richest:,.2f}. Bottom fifth average ${bottom:,.2f}. Top fifth average ${top:,.2f}.",
            "Same pile as the flat envelope. The difference is who holds it, and a raise no longer takes the envelope back faster than the raise arrived.",
        ),
        finding(
            "the bottom fifth still receives more than $500",
            "PASS" if bottom > DIVIDEND else "FAIL",
            f"bottom fifth ${bottom:,.2f}; top fifth ${top:,.2f}",
            "the poorest fifth averages more than the flat $500",
            f"The poorest fifth averages ${bottom:,.2f} on this slope, against $500 on the flat floor. The richest fifth averages ${top:,.2f}.",
            "Because the credit can fall one-for-one with wages until it reaches zero, a great deal of the pile sits with the bottom. That is the steep slope the cent rule still allows. It is not the layer-1 staircase, which jumped $300 inside a single cent of wages. Zero is a floor on the credit, not a notch: once the credit is already zero, a further raise takes nothing more.",
            "If the room wants a ladder, this is the shape that survives the test we set. I would still not spend it until the Keeper says the pile should move at all.",
        ),
    ]
    if not passed and findings[0]["result"] == "PASS":
        raise RuntimeError("slope passed its harm test and failed another bar")
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 6,
        "title": "A slope that does not outrun the wage",
        "leaf_issued": 0,
        "world_leaf": 0,
        "seed": SEED,
        "n": N,
        "wage_mean": float(draw.mean()),
        "poorest_credit": poorest,
        "richest_credit": richest,
        "bottom_fifth": bottom,
        "top_fifth": top,
        "outlay": outlay,
        "harm": harm,
        "findings": findings,
        "next": "The SSI month is the other clawback. The next layer writes a credit the SSI check cannot see, cites the rule, and marks the statute UNVERIFIED.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 6 — A slope that does not outrun the wage",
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
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer6.json", payload)
    write_json("layer6.json", payload).with_name("layer6.md").write_text(render(payload))
    fails = sum(item["result"] == "FAIL" for item in payload["findings"])
    print(f"SIMULATION layer 6 findings {len(payload['findings'])} fails {fails}")
    print(" harm", payload["harm"]["worst_net_harm"], "bottom", round(payload["bottom_fifth"], 2), "top", round(payload["top_fifth"], 2))


if __name__ == "__main__":
    main()
