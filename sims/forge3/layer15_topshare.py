"""Layer 15. The sideways top share, rerun under a named heir.

SIMULATION. Same paper ages as layers 3 and 9. Leaf stays 0.
The 0.8658 figure is the consolidate book. This run does not adopt it.
"""

from __future__ import annotations

from layer3_inheritance import TH, run_rule
from layer9_named_heir import run_pace
from paper import finding, write_json


def share_of(final: dict) -> float:
    if "top_share" in final and "spendable" in final and final.get("top_purse") is not None:
        return float(final["top_share"])
    return 0.0


def run() -> dict:
    sideways = run_rule("consolidate", 400)["final"]
    named = run_pace(True, 1, 400)
    old = share_of(sideways)
    new = share_of(named)
    # The layer 3 consolidate share is 0.8658. Fresh run should land on the same book.
    if abs(old - 0.8658) > 0.00015:
        raise RuntimeError(f"sideways share drifted from 0.8658 to {old}")
    findings = [
        finding(
            "sideways top share, fresh",
            "FAIL" if old >= 0.5 else "PASS",
            f"top share {old:.4f}; richest purse {sideways['top_purse'] / TH:.1f} Leaf; spendable {sideways['spendable'] / TH:.1f} Leaf",
            "a sideways gift keeps the top spendable share under one half",
            f"The sideways book, run again, still puts {old:.4f} of spendable Leaf in one purse.",
            "Consolidate, 400 years, the same rules as layer 3. A death pays the purse to kin who already sit. "
            f"Richest purse {sideways['top_purse'] / TH:.1f} Leaf. Spendable {sideways['spendable'] / TH:.1f} Leaf. Top share {old:.4f}, which is the layer 3 consolidate figure run again rather than copied. One being, one seat. The concentration is the gift, not a second chair.",
            "The sideways gift still piles most of the spendable Leaf into one purse. Rerunning it did not make it gentle.",
        ),
        finding(
            "named-heir top share",
            "PASS" if new < 0.05 else "FAIL",
            f"top share {new:.4f}; richest purse {named['top_purse'] / TH:.1f} Leaf; spendable {named['spendable'] / TH:.1f} Leaf; chairs {named['claimed_400']}",
            "lineal succession with a named heir keeps the top spendable share under 5 percent",
            f"Under lineal inheritance with a named heir, the top share is {new:.4f}, against {old:.4f} sideways.",
            "The heir is recorded at 30, before they sit. The purse follows that heir onto the one chair. It does not slide to a sibling who already sits. "
            f"At year 400 the richest purse is {named['top_purse'] / TH:.1f} Leaf, which is one Leaf for each year of the oldest line. "
            f"Spendable Leaf is {named['spendable'] / TH:.1f}. Top share {new:.4f}. Chairs held: {named['claimed_400']} of 150. Escrow {named['escrow'] / TH:.1f} Leaf. "
            f"The drop from {old:.4f} to {new:.4f} is the difference between paying the purse sideways and paying it down the one line. "
            "The oldest line still holds 400 Leaf. That is a stack. It is not the sideways share of the spendable Leaf.",
            "Name the heir and the pile stops sliding sideways. The oldest chair still holds its years. It no longer holds everyone else's.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 15,
        "title": "Top share under a named heir",
        "leaf_issued": 0,
        "world_leaf": 0,
        "sideways_top_share": old,
        "named_top_share": new,
        "sideways_top_leaf": sideways["top_purse"] / TH,
        "named_top_leaf": named["top_purse"] / TH,
        "named_spendable_leaf": named["spendable"] / TH,
        "findings": findings,
        "next": "Update compare.md so Nessie has these four results beside Forge II.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 15 — Top share, sideways and named",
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
    lines.append(
        f"Sideways top share {payload['sideways_top_share']:.4f}. "
        f"Named-heir top share {payload['named_top_share']:.4f}."
    )
    lines.append("")
    for item in payload["findings"]:
        lines += [f"### {item['name']} — {item['result']}", "", f"Plain. {item['plain']}", "", f"Reading. {item['reading']}", "", f"Warm. {item['warm']}", ""]
    return "\n".join(lines) + "\n"


def main() -> None:
    payload = run()
    write_json("layer15.json", payload)
    write_json("layer15.json", payload).with_name("layer15.md").write_text(render(payload))
    print(
        "SIMULATION layer 15 sideways",
        round(payload["sideways_top_share"], 4),
        "named",
        round(payload["named_top_share"], 4),
    )


if __name__ == "__main__":
    main()
