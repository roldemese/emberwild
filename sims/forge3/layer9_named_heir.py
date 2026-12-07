"""Layer 9. Lineal inheritance with a named heir, and the year-400 refill.

SIMULATION. Ages are the same paper shape as layer 3, not a life table.
Nothing calls leaf/. World Leaf stays 0.
"""

from __future__ import annotations

from layer3_inheritance import (
    BIRTH_AT,
    SEATS,
    TH,
    YEARS,
    age,
    alive_seated,
    assert_books,
    fill_one,
    fresh,
    keep_promises,
    mint,
    snapshot,
    succeed,
)


def named_births(book, year: int) -> None:
    """A holder, and the named elder heir of a living holder, may record a birth at 30."""
    parents = []
    for being in book.beings.values():
        if being.dead or being.child_elder is not None or age(being, year) != BIRTH_AT:
            continue
        if being.seat is not None:
            parents.append(being)
            continue
        if being.parent is None:
            continue
        parent = book.beings[being.parent]
        if not parent.dead and parent.seat is not None and parent.child_elder == being.ident:
            parents.append(being)
    for parent in parents:
        book.spawn(parent, birth=year, elder=True)
        book.spawn(parent, birth=year, elder=False)


def seated_births(book, year: int) -> None:
    parents = [b for b in alive_seated(book) if age(b, year) == BIRTH_AT and b.child_elder is None]
    for parent in parents:
        book.spawn(parent, birth=year, elder=True)
        book.spawn(parent, birth=year, elder=False)


def run_pace(named: bool, pace: int, years: int = YEARS) -> dict:
    book = fresh("lineal")
    reseated = 0
    waiting = 0
    claimed_at = {}
    for year in range(1, years + 1):
        if named:
            named_births(book, year)
        else:
            seated_births(book, year)
        dying = [b for b in alive_seated(book) if age(b, year) >= 80]
        seats = [b.seat for b in dying]
        for being in dying:
            succeed(book, year, being)
        keep_promises(book, year)
        for seat in seats:
            if book.status[seat] == "claimed":
                reseated += 1
            else:
                waiting += 1
        if year > 1:
            for _ in range(pace):
                fill_one(book, year)
        mint(book)
        assert_books(book)
        if year in (400, 800) or year == years:
            claimed_at[year] = sum(status == "claimed" for status in book.status)
    final = snapshot(book, years)
    final["reseated"] = reseated
    final["waiting_deaths"] = waiting
    final["pace"] = pace
    final["named"] = named
    final["escrow_leaf"] = final["escrow"] / TH
    final["top_leaf"] = final["top_purse"] / TH
    final["spendable_leaf"] = final["spendable"] / TH
    final["claimed_at"] = claimed_at
    final["claimed_400"] = claimed_at.get(400, final["claimed"] if years == 400 else None)
    return final


def run() -> dict:
    named_rows = [run_pace(True, pace, 400) for pace in (1,)]
    heirless_rows = [run_pace(False, pace, 800) for pace in (1, 4, 5)]
    named_one = named_rows[0]
    heirless_one = heirless_rows[0]
    named_pace = 1 if named_one["claimed_400"] == SEATS else None
    heirless_400 = [row["pace"] for row in heirless_rows if row["claimed_400"] == SEATS]
    heirless_800 = [row["pace"] for row in heirless_rows if row["claimed_at"].get(800) == SEATS]
    heirless_pace_400 = min(heirless_400) if heirless_400 else None
    heirless_pace = min(heirless_800) if heirless_800 else None
    from paper import finding, write_json
    findings = [
        finding(
            "a named heir keeps the line from ending in a drawer",
            "PASS" if named_one["escrow"] == 0 and named_one["waiting_deaths"] == 0 else "FAIL",
            f"pace 1, named heir: escrow {named_one['escrow_leaf']:.1f} Leaf, waiting deaths {named_one['waiting_deaths']}, reseated {named_one['reseated']}",
            "every death in 400 years is reseated the same morning, and escrow is empty",
            f"With the heir named before they sit, escrow at year 400 is {named_one['escrow_leaf']:.1f} Leaf and every death is reseated the same morning.",
            "The heir records a child at 30 even though the chair is still the parent's. The parent dies at 80, the child is about 50, and the child already has a child of their own. Layer 3's lineal book, which recorded a birth only for someone already seated, left 22,230 Leaf in escrow because the heir sat past 30 and had no child on the book. This run uses the same paper ages, not a life table. Waiting deaths "
            f"{named_one['waiting_deaths']}. Reseated deaths {named_one['reseated']}. The purse does stack: the richest purse is {named_one['top_leaf']:.1f} Leaf and spendable Leaf is {named_one['spendable_leaf']:.1f}. That stack is the lineal rule doing what it says, across generations, not a sideways gift.",
            "Name the grandchild while the parent is still in the chair. The drawer stays empty. The purse, though, carries the years.",
        ),
        finding(
            "year-400 chairs under a named heir",
            "PASS" if named_one["claimed_400"] == SEATS else "FAIL",
            f"named heir, pace 1: {named_one['claimed_400']} of {SEATS} chairs held at year 400",
            "one new claim a year, plus same-morning succession, holds all 150 chairs at year 400",
            f"A named heir and one new claim a year holds {named_one['claimed_400']} of {SEATS} chairs at year 400.",
            "Succession puts the heir in the chair that just emptied, so a death does not ask the slow pace for a refill. The pace of one is only how fast an empty, never-held chair is offered. From year 2 that is one a year, and 150 is reached and then kept, because nobody's death leaves a chair waiting. "
            f"The pace tried for the named heir is {named_pace}.",
            "If the heir is already named, the town does not need a faster pace to survive a funeral. It needs the heir in the room.",
        ),
        finding(
            "year-400 refill when the line is not named",
            "PASS" if heirless_pace is not None and heirless_one["claimed_400"] < SEATS else "FAIL",
            f"no named heir: pace 1 holds {heirless_one['claimed_400']} at year 400; year 800 still holds 150 at pace {heirless_pace}",
            "without a named heir, name the smallest pace that still holds 150 chairs at year 800",
            f"Without a named heir, one claim a year holds {heirless_one['claimed_400']} chairs at year 400. The smallest pace in this trial that still holds all 150 at year 800 is {heirless_pace} a year.",
            "Same ages, births recorded only for people already seated, so the line ends and the chair waits. The pace then has to replace the dead as well as fill what was never held. "
            f"Year 400: {', '.join(str(row['pace']) + ' → ' + str(row['claimed_400']) for row in heirless_rows)}. "
            f"Year 800: {', '.join(str(row['pace']) + ' → ' + str(row['claimed_at'].get(800)) for row in heirless_rows)}. "
            "A stranger seated at 45 dies at 80, and the child who was already born then sits until 80, so a filled chair can be occupied for about 65 years before it waits. One hundred and fifty over 65 is about 2.3 emptyings a year, which is why four did not fall over by year 800 even though a 35-year reign alone would have suggested 4.29. "
            f"The pace that still shows 150 at year 800 is {heirless_pace}. Pace 1 is the published slow fill, and it is not that number. Year-400 smallest among the trials was {heirless_pace_400}.",
            "If nobody is named, size the refill by the long run, not by a year that has not yet felt every funeral. Naming the heir is the smaller change.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 9,
        "title": "Named heir and the year-400 refill",
        "leaf_issued": 0,
        "world_leaf": 0,
        "named": named_rows,
        "heirless": heirless_rows,
        "named_pace": named_pace,
        "heirless_pace": heirless_pace,
        "findings": findings,
        "next": "Write one line for the signature morning and one line for a dark month in a veto count. Specs only.",
    }, write_json, findings


def render(payload: dict) -> str:
    lines = [
        "# Layer 9 — Named heir",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. The engine was not called.",
        "",
        "Ages are a paper shape: die at 80, a birth recorded at 30, a chair offered at 16. Not a life table.",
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
    lines += ["", "## Chairs", "", "| Book | Pace | Year 400 | Year 800 | Escrow Leaf | Richest purse |", "| --- | ---: | ---: | ---: | ---: | ---: |"]
    for row in payload["named"]:
        lines.append(f"| named heir | {row['pace']} | {row['claimed_400']} | {row['claimed_at'].get(800, '')} | {row['escrow_leaf']:.1f} | {row['top_leaf']:.1f} |")
    for row in payload["heirless"]:
        lines.append(f"| no named heir | {row['pace']} | {row['claimed_400']} | {row['claimed_at'].get(800, '')} | {row['escrow_leaf']:.1f} | {row['top_leaf']:.1f} |")
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload, write_json, _findings = run()
    write_json("layer9.json", payload)
    write_json("layer9.json", payload).with_name("layer9.md").write_text(render(payload))
    fails = sum(item["result"] == "FAIL" for item in payload["findings"])
    print(f"SIMULATION layer 9 findings {len(payload['findings'])} fails {fails}")
    print(" named pace", payload["named_pace"], "heirless pace", payload["heirless_pace"])
    for row in payload["named"]:
        print("  named", row["pace"], row["claimed"], "top", row["top_leaf"])
    for row in payload["heirless"]:
        print("  heirless", row["pace"], row["claimed"])


if __name__ == "__main__":
    main()
