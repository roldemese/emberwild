"""Layer 20. Reseat a chair the year it empties, without handing over the commons.

SIMULATION. The new being is sponsored. The purse that came home stays in the commons.
Leaf stays 0. The sixteen held answers are not carried out.
"""

from __future__ import annotations

from layer3_inheritance import (
    SEATS,
    TH,
    YEARS,
    age,
    alive_seated,
    assert_books,
    fill_one,
    fresh,
    maybe_stranger,
    mint,
    snapshot,
)
from paper import finding, write_json


def to_commons(book, being) -> int:
    seat = being.seat
    book.commons += being.purse
    being.purse = 0
    being.dead = True
    being.seat = None
    book.status[seat] = "empty_protected"
    return seat


def run_book() -> dict:
    book = fresh("reseat")
    sponsored = 0
    for year in range(1, YEARS + 1):
        dying = [being for being in alive_seated(book) if age(being, year) >= 80]
        emptied = [to_commons(book, being) for being in dying]
        for seat in emptied:
            maybe_stranger(book, year, seat)
            sponsored += 1
        if year > 1:
            fill_one(book, year)
        mint(book)
        assert_books(book)
    final = snapshot(book, YEARS)
    final["sponsored"] = sponsored
    return final


def run() -> dict:
    final = run_book()
    chairs = final["claimed"]
    share = final["top_share"]
    findings = [
        finding(
            "empty chairs are sponsored the year they empty",
            "PASS" if chairs == SEATS else "FAIL",
            f"chairs {chairs} of {SEATS}; sponsored replacements {final['sponsored']}",
            "at year 400 every chair is held",
            f"At year 400, {chairs} of {SEATS} chairs are held.",
            "A death still sends the purse to the commons. The same year, the commons sponsors a new being into that chair. The new being does not receive the commons. Never-held chairs still open at one a year, the published slow pace. "
            f"The sponsorships of chairs that had been held: {final['sponsored']}. "
            "A stranger sits at paper age 45 and dies at 80, so a chair does not stay empty waiting on that one-a-year pace. Ages are a paper shape, not a life table. The sixteen held answers are not carried out.",
            "The chair does not sit vacant because the purse went home. A new being is sponsored into it that year, and the commons stays the commons.",
        ),
        finding(
            "top share when the purse does not come with the chair",
            "PASS" if share < 0.1 else "FAIL",
            f"top share {share:.4f}; richest purse {final['top_purse'] / TH:.1f} Leaf; spendable {final['spendable'] / TH:.1f} Leaf; commons {final['commons'] / TH:.1f} Leaf",
            "the top spendable share stays under 10 percent while all 150 chairs are held",
            f"The top share is {share:.4f}. The richest living purse is {final['top_purse'] / TH:.1f} Leaf. All {chairs} chairs are held.",
            "Living holders have only what they minted while they sat. The returned years are in the commons, "
            f"{final['commons'] / TH:.1f} Leaf, and they are not spendable. "
            f"Spendable Leaf is {final['spendable'] / TH:.1f}. Top share {share:.4f}. "
            "The no-heir book that did not reseat held 35 chairs and a 0.0556 share. The sideways book held a 0.8658 share. The named-heir book held 150 chairs and a 0.0080 share, with the years stacked in the purse. This book holds the chairs and leaves the years in the commons.",
            "The room can be full without the oldest purse holding everyone else's years. The commons keeps them. The new being starts at zero.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 20,
        "title": "Reseat from the commons",
        "leaf_issued": 0,
        "world_leaf": 0,
        "chairs": chairs,
        "top_share": share,
        "top_leaf": final["top_purse"] / TH,
        "spendable_leaf": final["spendable"] / TH,
        "commons_leaf": final["commons"] / TH,
        "sponsored": final["sponsored"],
        "findings": findings,
        "next": "Write sims/forge3/STATUS.md in the Forge II style: every failure, marked PASS, MEASURED, or OPEN.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 20 — Reseat from the commons",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. The new being does not receive the commons.",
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
    lines.append(
        f"Chairs {payload['chairs']} of 150. Top share {payload['top_share']:.4f}. "
        f"Richest purse {payload['top_leaf']:.1f} Leaf. Commons {payload['commons_leaf']:.1f} Leaf."
    )
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer20.json", payload)
    write_json("layer20.json", payload).with_name("layer20.md").write_text(render(payload))
    print("SIMULATION layer 20 chairs", payload["chairs"], "share", round(payload["top_share"], 4), "top", payload["top_leaf"])


if __name__ == "__main__":
    main()
