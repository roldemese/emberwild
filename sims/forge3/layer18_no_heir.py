"""Layer 18. A resident dies with no named heir. The purse returns to the commons.

SIMULATION. Same paper ages as layer 3. Nothing calls leaf/. Leaf stays 0.
The chair is not given to a child. The slow pace may offer it to a stranger.
The sixteen held answers are not carried out.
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
    mint,
    snapshot,
)
from paper import finding, write_json


def to_commons(book, being) -> None:
    seat = being.seat
    book.commons += being.purse
    being.purse = 0
    being.dead = True
    being.seat = None
    book.status[seat] = "empty_protected"


def run_book() -> dict:
    book = fresh("no-heir")
    returned = 0
    for year in range(1, YEARS + 1):
        dying = [being for being in alive_seated(book) if age(being, year) >= 80]
        for being in dying:
            if being.purse:
                returned += 1
            to_commons(book, being)
        if year > 1:
            fill_one(book, year)
        mint(book)
        assert_books(book)
        if book.retired != 0:
            raise RuntimeError("a death burned Leaf")
    final = snapshot(book, YEARS)
    final["deaths_with_a_purse"] = returned
    return final


def run() -> dict:
    final = run_book()
    share = final["top_share"]
    chairs = final["claimed"]
    findings = [
        finding(
            "the purse returns to the commons",
            "PASS" if final["escrow"] == 0 and final["commons"] > 0 else "FAIL",
            f"commons {final['commons'] / TH:.1f} Leaf; escrow {final['escrow'] / TH:.1f}; deaths that returned a purse {final['deaths_with_a_purse']}",
            "with no named heir, the purse moves to the commons and is not burned and not left in escrow",
            f"At year 400 the commons holds {final['commons'] / TH:.1f} Leaf. Escrow is empty. Retirement is 0.",
            "A holder dies at the start of the year they turn 80. There is no named heir, so the child who may exist is not invited and does not receive the purse. The purse is added to the commons account, the same kind of protected balance as a locked pot. "
            f"{final['deaths_with_a_purse']} deaths returned a purse that was not already zero. "
            "The chair becomes empty_protected. From year 2, one empty chair a year may be offered to a stranger, the published slow pace. The stranger's own later death returns that purse to the commons too. Ages are a paper shape, not a life table.",
            "Nobody's years are eaten. They go to the commons, and they wait there. They do not follow a child who was never named.",
        ),
        finding(
            "top share and chairs, no heir",
            "PASS" if chairs < SEATS and share < 0.8658 else "FAIL",
            f"top share {share:.4f}; richest purse {final['top_purse'] / TH:.1f} Leaf; chairs {chairs} of {SEATS}; spendable {final['spendable'] / TH:.1f} Leaf",
            "report the top spendable share and the chairs held when no heir is named",
            f"With no named heir, the top share is {share:.4f} and {chairs} of {SEATS} chairs are held at year 400.",
            "Spendable Leaf is only what living holders minted for themselves, "
            f"{final['spendable'] / TH:.1f} Leaf. The richest of those purses is {final['top_purse'] / TH:.1f} Leaf, share {share:.4f}. "
            "The sideways book, rerun in layer 15, was 0.8658. The named-heir line was 0.0080, with 150 chairs and a 400 Leaf purse. "
            f"This book has {chairs} chairs because a death empties the chair and the pace refills only one a year. "
            "The low share is not a gentler dynasty. It is a smaller room, with the old purses sitting in the commons where no one spends them.",
            "The share looks calm because the years left the purses. The chairs are the cost. A town that does not name an heir does not stay full.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 18,
        "title": "No named heir, purse to the commons",
        "leaf_issued": 0,
        "world_leaf": 0,
        "top_share": share,
        "chairs": chairs,
        "top_leaf": final["top_purse"] / TH,
        "spendable_leaf": final["spendable"] / TH,
        "commons_leaf": final["commons"] / TH,
        "findings": findings,
        "next": "Update compare.md with the old Treasury paths, the gap page, the spend-down, and this commons return.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 18 — No named heir",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. The purse is not burned.",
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
        f"Top share {payload['top_share']:.4f}. Chairs {payload['chairs']} of 150. "
        f"Commons {payload['commons_leaf']:.1f} Leaf. Richest living purse {payload['top_leaf']:.1f} Leaf."
    )
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer18.json", payload)
    write_json("layer18.json", payload).with_name("layer18.md").write_text(render(payload))
    print(
        "SIMULATION layer 18 share",
        round(payload["top_share"], 4),
        "chairs",
        payload["chairs"],
        "commons",
        payload["commons_leaf"],
    )


if __name__ == "__main__":
    main()
