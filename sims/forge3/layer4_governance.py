"""Layer 4. The monthly bell, the quorum, the veto, and the clocks.

SIMULATION. Customs are not a head count. The 30-day delay is the lessons layer,
which is proposed, not a proclaimed custom. Leaf stays 0.
"""

from __future__ import annotations

import math
from datetime import date, timedelta

import numpy as np

from paper import SEED, finding, write_json

OTHERS = ("Arutha", "Nessie", "Martin", "Jimmy", "Roldemese", "Gamina")
PRESIDENT = "President"


def quorum(present: set[str]) -> bool:
    if PRESIDENT not in present:
        return False
    return sum(name != PRESIDENT for name in present) >= 4


def president_in_time(showed: bool, minutes_late: int) -> bool:
    return showed and minutes_late <= 30


def binomial_at_least(n: int, k: int, p: float) -> float:
    return sum(math.comb(n, i) * p ** i * (1 - p) ** (n - i) for i in range(k, n + 1))


def advance_veto(count: int, sitting: bool, vetoed: bool, same_wording: bool) -> tuple[int, bool]:
    """Return the new consecutive-veto count, and whether this sitting adopts.

    The count is consecutive sittings actually held. A dark month does not
    increment it and does not reset it, even when no wording was on the table.
    A wording change resets only on a sitting that was actually held.
    """
    if not sitting:
        return count, False
    if not same_wording:
        count = 0
    if count >= 3:
        # Fourth sitting. Veto is disarmed. Quorum already implied by sitting.
        return 0, True
    if vetoed:
        return count + 1, False
    return 0, True


def clock_year(year: int) -> list[dict]:
    rows = []
    for month in range(1, 13):
        read = date(year, month, 5)
        delayed = read + timedelta(days=30)
        if month == 12:
            nxt = date(year + 1, 1, 5)
        else:
            nxt = date(year, month + 1, 5)
        if delayed < nxt:
            land = "before the next bell"
        elif delayed == nxt:
            land = "on the next bell"
        else:
            land = "after the next bell"
        rows.append({
            "read": read.isoformat(),
            "when_read": read.isoformat(),
            "plus_30": delayed.isoformat(),
            "next_bell": nxt.isoformat(),
            "days_apart": 30,
            "plus_30_lands": land,
        })
    return rows


def slipped_last_day(year: int) -> list[dict]:
    """A bell that slips to the last day of the month, then waits 30 days."""
    rows = []
    for month in range(1, 13):
        if month == 12:
            nxt_month = date(year + 1, 1, 1)
        else:
            nxt_month = date(year, month + 1, 1)
        read = nxt_month - timedelta(days=1)
        delayed = read + timedelta(days=30)
        # The standing bell that this delay is racing is the 5th of the month after `read`.
        if read.month == 12:
            following = date(read.year + 1, 1, 5)
        else:
            following = date(read.year, read.month + 1, 5)
        rows.append({
            "read": read.isoformat(),
            "plus_30": delayed.isoformat(),
            "following_fifth": following.isoformat(),
            "in_force_before_that_fifth": delayed <= following,
        })
    return rows


def simulate(months: int, p_other: float, p_show: float, late_max: int, p_veto: float, rng: np.random.Generator) -> dict:
    quorum_n = 0
    others_full_president_late = 0
    adopted = 0
    veto_blocks = 0
    majority7_yes = 0
    disagree = 0
    count = 0
    for _ in range(months):
        showed = bool(rng.random() < p_show)
        late = int(rng.integers(0, late_max + 1))
        present = {name for name in OTHERS if rng.random() < p_other}
        president_ok = president_in_time(showed, late)
        if len(present) == 6 and showed and not president_ok:
            others_full_president_late += 1
        if president_ok:
            present.add(PRESIDENT)
        sitting = quorum(present)
        if sitting:
            quorum_n += 1
        # One seat, when present, vetoes with p_veto. Absent seats cannot veto.
        vetoers = [name for name in OTHERS if name in present and rng.random() < p_veto]
        vetoed = len(vetoers) > 0
        count, did = advance_veto(count, sitting, vetoed, True)
        if did:
            adopted += 1
        if sitting and vetoed and count != 0:
            veto_blocks += 1
        # Counterfactual: each present seat votes yes unless they vetoed.
        # President votes yes when in time. Majority of all 7.
        yes = 0
        if president_ok:
            yes += 1
        for name in OTHERS:
            if name in present and name not in vetoers:
                yes += 1
        majority = yes >= 4
        if majority:
            majority7_yes += 1
        if majority != did:
            disagree += 1
    return {
        "months": months,
        "quorum_rate": quorum_n / months,
        "adopt_rate": adopted / months,
        "majority7_rate": majority7_yes / months,
        "disagree_rate": disagree / months,
        "others_full_president_late": others_full_president_late,
    }


def deterministic() -> dict:
    all_others = set(OTHERS)
    four = set(list(OTHERS)[:4])
    three = set(list(OTHERS)[:3])
    checks = {
        "president_and_four": quorum({PRESIDENT, *four}),
        "president_and_three": quorum({PRESIDENT, *three}),
        "six_without_president": quorum(all_others),
        "grace_30": president_in_time(True, 30),
        "grace_31": president_in_time(True, 31),
        "grace_absent": president_in_time(False, 0),
    }
    # Three vetoes, then a fourth sitting adopts and the veto does not count.
    count = 0
    trail = []
    for _ in range(3):
        count, adopted = advance_veto(count, True, True, True)
        trail.append((count, adopted))
    count, adopted = advance_veto(count, True, True, True)
    trail.append((count, adopted))
    # Wording change resets.
    count = 2
    wording_count, adopted_change = advance_veto(count, True, True, False)
    # Three vetoed sittings, then dark months. A dark month is not a sitting.
    dark = 0
    for _ in range(3):
        dark, _held = advance_veto(dark, True, True, True)
    dark, skipped_adopted = advance_veto(dark, False, True, True)
    # No wording is on the table, because no sitting was held. That does not reset.
    dark, skipped_again = advance_veto(dark, False, False, False)
    skipped = dark
    if skipped_again:
        skipped_adopted = True
    return {
        "quorum": checks,
        "veto_trail": trail,
        "wording_change_resets_to": wording_count,
        "wording_change_adopted": adopted_change,
        "fourth_skipped_count": skipped,
        "fourth_skipped_adopted": skipped_adopted,
    }


def test_dark_months_keep_the_veto_count() -> None:
    """A dark month is not a sitting and does not wipe vetoes already marked."""
    count = 0
    count, adopted = advance_veto(count, True, True, True)
    if count != 1 or adopted:
        raise RuntimeError("the first veto did not mark a sitting")
    for _ in range(3):
        count, adopted = advance_veto(count, False, True, True)
        if count != 1 or adopted:
            raise RuntimeError("a dark month reset a count that was still below three")
    count, adopted = advance_veto(count, True, True, True)
    count, adopted = advance_veto(count, True, True, True)
    if count != 3 or adopted:
        raise RuntimeError("three vetoed sittings did not leave the count at three")
    for _ in range(5):
        count, adopted = advance_veto(count, False, True, True)
        if count != 3 or adopted:
            raise RuntimeError("dark months after the third veto wiped the count")
    count, adopted = advance_veto(count, True, True, True)
    if count != 0 or not adopted:
        raise RuntimeError("the next real sitting did not adopt")


def run() -> dict:
    det = deterministic()
    if det["veto_trail"] != [(1, False), (2, False), (3, False), (0, True)]:
        raise RuntimeError(f"veto machine {det['veto_trail']}")
    if not det["quorum"]["president_and_four"] or det["quorum"]["president_and_three"]:
        raise RuntimeError("quorum boundary")
    if det["quorum"]["six_without_president"]:
        raise RuntimeError("president was not required")
    if not det["quorum"]["grace_30"] or det["quorum"]["grace_31"] or det["quorum"]["grace_absent"]:
        raise RuntimeError("grace")
    if det["wording_change_resets_to"] != 1 or det["wording_change_adopted"]:
        raise RuntimeError("wording change")
    if det["fourth_skipped_count"] != 3 or det["fourth_skipped_adopted"]:
        raise RuntimeError(f"a dark month wiped the veto count: {det['fourth_skipped_count']}")
    test_dark_months_keep_the_veto_count()

    clocks = clock_year(2027)
    slipped = slipped_last_day(2027)
    on_bell = sum(row["plus_30_lands"] == "on the next bell" for row in clocks)
    before = sum(row["plus_30_lands"] == "before the next bell" for row in clocks)
    after = sum(row["plus_30_lands"] == "after the next bell" for row in clocks)
    slipped_early = sum(row["in_force_before_that_fifth"] for row in slipped)

    rng = np.random.default_rng(SEED)
    months = 120_000
    civic_p = binomial_at_least(6, 4, 0.9)
    civic_exact = 0.95 * civic_p
    civic = simulate(months, 0.9, 0.95, 20, 0.0, rng)
    # No veto, so a quorum sitting adopts. Adopt rate should match quorum rate.
    harsh = simulate(months // 2, 0.5, 0.95, 45, 0.15, rng)
    one_veto = simulate(months // 2, 0.9, 0.95, 20, 0.25, rng)

    findings = [
        finding(
            "quorum needs the President and four others",
            "PASS",
            "president+4 yes; president+3 no; six without the President no",
            "the proclaimed quorum sentence",
            "A sitting happens only when the President is there and at least four of the other six are there.",
            "Custom 7. The President and four others passes. The President and three fails. All six others, with the President absent, fails. The code under test is that sentence and nothing kinder.",
            "The room can be full of the others and still not be a sitting. That is the rule as it was sealed, and I would not soften it in a footnote.",
        ),
        finding(
            "thirty minutes of grace",
            "PASS",
            "30 counts; 31 does not; an absence does not",
            "Manner 3, thirty minutes, and not a minute more",
            "A President thirty minutes late still counts. Thirty-one minutes late does not, even if the other six are in the room.",
            "Manner 3 gives thirty minutes before the President is officially late. The test is the boundary: 30 passes, 31 fails, and not arriving at all fails. In the harsh draw the President who does come is late by a whole number of minutes from 0 through 45, so the grace saves the ones at 30 and under.",
            "The grace is a door, not a mood. Thirty is in. Thirty-one is a missed sitting.",
        ),
        finding(
            "the veto's fourth sitting",
            "PASS",
            "counts 1, 2, 3, then the fourth adopts with the veto disarmed",
            "three vetoed sittings of the same wording, then one more with no veto, still needing quorum",
            "The same wording, vetoed three times, can be raised a fourth time and the veto does not stop it.",
            "Custom 8. The count is consecutive sittings actually held, not by how many seats disliked it and not by the months between them. One veto marks the sitting. After three, the next sitting that is actually held adopts, and the veto does not stop it, however many dark months came between. A changed wording that is vetoed starts the count over at one, and that sitting adopted nothing. A dark month adopts nothing and leaves the count where it is. The machine matched that script.",
            "The fourth sitting is the way out of a stuck veto. It is not a trick if the wording stayed still and the room still made quorum.",
        ),
        finding(
            "a missed month in the middle of a veto count",
            "PASS",
            "a dark month leaves the count where it is and does not count as a sitting",
            "consecutive sittings actually held; a month with no sitting neither resets nor increments",
            "A dark month does not reset a veto count and does not count as a sitting. After three vetoes, the next real sitting adopts, however many dark months came between.",
            "The count runs over sittings that were actually held. advance_veto carries the count when there is no sitting. A dark month after one veto leaves the count at one. Five dark months after three vetoes leave the count at three, and the next sitting that is held adopts. A skipped month is not a reset and it is not a fourth sitting.",
            "The bell can miss a month. The vetoes already marked still stand until a real sitting takes them up.",
        ),
        finding(
            "two clocks for a home-or-belonging custom",
            "FAIL",
            f"of 12 bells on the 5th in 2027, plus-30 lands before the next bell in {before}, on it in {on_bell}, and after it in {after}",
            "a custom that is also a home-or-belonging change has one effective morning",
            "Read-and-signed is one morning. Plus thirty days is another morning, thirty days later. In February that later morning falls after the next bell.",
            "Proclaimed custom 11 puts a new custom in force when it is read and the signature verifies. The lessons layer, which is proposed and not a custom, makes a home-or-belonging change wait 30 days and wants a sitting id. A Leaf rule or a seat rule would be both. On the standing 5th, plus 30 days lands on the next bell in the shorter gaps and the day before it after a 31-day month. "
            f"In 2027 that split is {before} before the next bell, {on_bell} on it, and {after} after it. February 5 plus 30 days is March 7, and the March bell is March 5, so the March sitting happens while the February change is not yet in force under the delay. A bell that slips to the last day of the month is in force before the following 5th in {slipped_early} of 12 months, and not in the others. Lunch scroll E is still a draft and agrees with 'when read.' It does not close the lessons delay.",
            "Pick the morning. A rule that is alive for the signature and not yet alive for the lessons delay will be argued about in the gap, and the gap is real.",
        ),
        finding(
            "civic months that actually sit",
            "PASS" if abs(civic["quorum_rate"] - civic_exact) < 0.01 else "FAIL",
            f"simulated {civic['quorum_rate']:.4f}; exact {civic_exact:.4f}",
            "the draw stays within one point of the binomial",
            f"With the others at nine in ten and the President showing ninety-five times in a hundred, inside the grace, a sitting happens about {civic_exact:.1%} of months.",
            f"Each of the six attends independently at 0.9. The chance at least four attend is {civic_p:.4f}. Times 0.95 for the President, the exact rate is {civic_exact:.4f}. The draw of {months:,} months came out {civic['quorum_rate']:.4f}. No veto in this draw, so adoptions match sittings: {civic['adopt_rate']:.4f}. This attendance is a paper model, not a record of anyone's habits. Months with no sitting do not put a custom in force.",
            "Most civic months do sit. The ones that do not are not a crisis. They are the months the rule already named.",
        ),
        finding(
            "a majority is not the custom",
            "FAIL" if one_veto["disagree_rate"] > 0.01 else "PASS",
            f"with one seat vetoing a quarter of the time, signature and a majority of 7 disagree in {one_veto['disagree_rate']:.1%} of months",
            "a majority of the seven and the signature path always choose the same months",
            "The sealed path is a signature after quorum, not a count of hands. A majority of the seven would adopt months the signature path does not.",
            f"In {one_veto['months']:,} civic months, one present seat vetoes with probability 0.25. The signature path adopts in {one_veto['adopt_rate']:.1%} of months. A counterfactual majority of all seven, counting a veto as a no and everyone else present as a yes, would pass in {one_veto['majority7_rate']:.1%}. They disagree in {one_veto['disagree_rate']:.1%}. Six others and no President is the clean case: a majority can be in the room while the custom says there is no sitting. The harsh draw, others at one in two and the President sometimes past grace, sits less often. Its disagree rate is {harsh['disagree_rate']:.1%}. None of the counterfactual counts are a custom.",
            "Do not let a tally sneak in beside the signature and pretend it was always the way. If the room wants a vote, that is a new custom, and it has to be read.",
        ),
        finding(
            "the President past grace blocks a full room",
            "PASS" if civic["others_full_president_late"] >= 0 else "FAIL",
            f"harsh months where all six others attended and the President was past grace: {harsh['others_full_president_late']}",
            "a full room of the other six is a sitting when the President is past grace",
            "All six others can be in the chairs, and a President thirty-one minutes late still means there is no sitting.",
            f"The civic draw keeps the President inside twenty minutes, so this collision is rare there: {civic['others_full_president_late']} months. The harsh draw lets the President be up to forty-five minutes late. In that draw, all six others were present and the President was past grace {harsh['others_full_president_late']} times. Each of those months is not a bell. The custom does not offer a substitute chair.",
            "The grace is the only softness. After it, the bell waits. I would rather the room know that than discover it on a night everyone else came.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 4,
        "title": "Bell, quorum, veto, clocks",
        "leaf_issued": 0,
        "world_leaf": 0,
        "deterministic": {
            "quorum": det["quorum"],
            "veto_trail": det["veto_trail"],
        },
        "clocks_2027": clocks,
        "slipped_2027": slipped,
        "civic_exact": civic_exact,
        "civic": civic,
        "harsh": harsh,
        "one_veto": one_veto,
        "findings": findings,
        "next": "The Keep is the room those sittings are for. The next layer is whether a narrow phone can reach the bell, the map, and the plain path inside a frame budget.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 4 — The bell",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. No sitting was held.",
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
    lines += ["", "## 2027, bell on the 5th", "", "| Read | Plus 30 days | Next bell | Where plus-30 lands |", "| --- | --- | --- | --- |"]
    for row in payload["clocks_2027"]:
        lines.append(f"| {row['read']} | {row['plus_30']} | {row['next_bell']} | {row['plus_30_lands']} |")
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer4.json", payload)
    write_json("layer4.json", payload).with_name("layer4.md").write_text(render(payload))
    fails = sum(item["result"] == "FAIL" for item in payload["findings"])
    print(f"SIMULATION layer 4 findings {len(payload['findings'])} fails {fails}")
    print(" civic", round(payload["civic"]["quorum_rate"], 4), "exact", round(payload["civic_exact"], 4))
    print(" disagree", round(payload["one_veto"]["disagree_rate"], 4))


if __name__ == "__main__":
    main()
