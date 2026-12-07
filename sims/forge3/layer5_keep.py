"""Layer 5. The Keep on a narrow phone, and the plain path beside it.

SIMULATION of the interface. No world was changed. Leaf stays 0.
Live WebGL frames were not taken. The boxes below were measured in headless Chrome.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

from paper import finding, write_json

ROOT = Path(__file__).resolve().parent
INDEX = ROOT.parents[1] / "packages" / "runtime" / "index.html"
QUALITY = ROOT.parents[1] / "packages" / "runtime" / "src" / "quality.ts"


def rel_luminance(hex_color: str) -> float:
    hex_color = hex_color.removeprefix("#")
    channels = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]

    def linear(channel: float) -> float:
        if channel <= 0.04045:
            return channel / 12.92
        return ((channel + 0.055) / 1.055) ** 2.4

    red, green, blue = (linear(channel) for channel in channels)
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue


def contrast(fore: str, back: str) -> float:
    lighter = max(rel_luminance(fore), rel_luminance(back))
    darker = min(rel_luminance(fore), rel_luminance(back))
    return (lighter + 0.05) / (darker + 0.05)


def measure() -> dict:
    completed = subprocess.run(
        ["node", str(ROOT / "measure_keep.mjs")],
        check=True,
        capture_output=True,
        text=True,
    )
    payload = json.loads(completed.stdout)
    (ROOT / "out").mkdir(exist_ok=True)
    (ROOT / "out" / "keep-layout.json").write_text(json.dumps(payload) + "\n")
    return payload


def pair_area(view: dict, a: str, b: str) -> int:
    for pair in view["pairs"]:
        ends = {pair["a"], pair["b"]}
        if ends == {a, b}:
            return pair["area"]
    return 0


def box(view: dict, sel: str) -> dict:
    return view["hud"]["boxes"][sel]


def run() -> dict:
    layout = measure()
    phone = next(view for view in layout["views"] if view["view"] == "phone-390")
    narrow = next(view for view in layout["views"] if view["view"] == "phone-320")
    desk = next(view for view in layout["views"] if view["view"] == "desk-1280")
    quality_src = QUALITY.read_text()
    index_src = INDEX.read_text()
    starts_low = "if (narrow || save) return 'low'" in quality_src
    drops_at_24 = "if (fps <= 0 || fps >= 24) return" in quality_src
    reduced_css = "prefers-reduced-motion: reduce" in index_src
    ink = contrast("f3e6d0", "140e0a")
    dim = contrast("cbb89a", "140e0a")
    ember = contrast("e8893a", "140e0a")
    button = contrast("f3e6d0", "6b3a1c")
    link = contrast("f0c48a", "140e0a")
    controls = {
        "#map-button": box(phone, "#map-button"),
        "#plain-link": box(phone, "#plain-link"),
        "#mute": box(phone, "#mute"),
        "#walk": box(phone, "#walk"),
    }
    under_44 = {name: item for name, item in controls.items() if item["width"] < 44 or item["height"] < 44}
    under_24 = {name: item for name, item in controls.items() if item["width"] < 24 or item["height"] < 24}
    title = layout["longTitle"]["boxes"]["#place-title"]
    mini = layout["longTitle"]["boxes"]["#minimap"]
    title_gap = mini["left"] - title["right"]
    coords = layout["longTitle"]["boxes"]["#coords"]
    walk = layout["longTitle"]["boxes"]["#walk"]
    coords_walk = min(coords["right"], walk["right"]) - max(coords["left"], walk["left"])
    coords_walk = coords_walk if coords_walk > 1 else 0

    findings = [
        finding(
            "plain path carries the roll without WebGL",
            "PASS" if layout["plain"]["seatLinks"] == 150 and layout["plain"]["canvases"] == 0 else "FAIL",
            f"{layout['plain']['seatLinks']} seat links, {layout['plain']['canvases']} canvases, at 390 by 844",
            "the plain path lists 150 seats and starts no canvas",
            "The plain path, on a 390-wide phone, lists 150 seats and does not start a canvas.",
            "Headless Chrome opened packages/runtime/plain.html. Seat anchors: "
            f"{layout['plain']['seatLinks']}. Canvas elements: {layout['plain']['canvases']}. A skip link to the gates is in the page. This is the path that does not depend on the Keep drawing a frame.",
            "If the Keep is heavy, the plain path is already a door. It counted every seat.",
        ),
        finding(
            "a phone starts on Low, and 24 fps is the drop",
            "PASS" if starts_low and drops_at_24 and phone["hud"]["narrow"] else "FAIL",
            "max-width 720 matched on the 390 viewport; quality.ts returns low and drops below 24 fps",
            "a narrow window starts on Low, and Auto steps quality down under 24 fps without removing a gate",
            "The code sends a narrow window to Low, and it steps quality down when the frame rate stays under 24. A live frame time was not taken.",
            "quality.ts: a max-width of 720 pixels, or save-data, returns Low. considerDrop returns immediately at 24 fps or above, and otherwise steps High to Medium to Low. The comment in that file says weather and pixels go before a gate. The 390 viewport matched the narrow query. This layer did not build the runtime, so there is no stopwatch number beside that rule. Software WebGL on this machine would not be a phone's clock anyway.",
            "The budget is written. It has not been timed on a real phone, and I will not invent the frames.",
        ),
        finding(
            "quality and calm sky do not cover each other",
            "FAIL" if pair_area(phone, "#quality-label", "#calm-label") > 0 else "PASS",
            f"overlap {pair_area(phone, '#quality-label', '#calm-label')} px on a 390 phone, {pair_area(desk, '#quality-label', '#calm-label')} px on a 1280 desk",
            "the quality control and the calm-sky control have no shared pixels",
            "The quality menu sits on top of the calm-sky checkbox, on a phone and on a desk.",
            "Measured boxes, headless Chrome. On a 390 by 844 phone the overlap is "
            f"{pair_area(phone, '#quality-label', '#calm-label')} square pixels. On a 1280 by 720 desk it is {pair_area(desk, '#quality-label', '#calm-label')}. "
            "The stylesheet sets those labels to top 244 and top 286, and a global label rule adds 8 pixels of margin, and select elements are width 100 percent, so the quality label grows a second line and reaches the checkbox. The narrow layout moves the map button. It does not move these two.",
            "Two controls in one patch of screen means one of them is a guess. I would separate them before calling the phone done.",
        ),
        finding(
            "the skip link stays out of the title until it is focused",
            "FAIL" if pair_area(phone, ".skip", "#place-title") > 0 else "PASS",
            f"overlap {pair_area(phone, '.skip', '#place-title')} px on a 390 phone; {pair_area(narrow, '.skip', '#minimap')} px with the minimap at 320",
            "the skip link does not cover the place title or the minimap",
            "The skip link is painted across the place title. At 320 pixels wide it also touches the minimap.",
            "There is no rule that hides .skip until focus. Chrome measured it at the top left, about 222 by 17 pixels, overlapping the title by "
            f"{pair_area(phone, '.skip', '#place-title')} pixels on every viewport tried. At 320 wide it also overlaps the minimap by {pair_area(narrow, '.skip', '#minimap')} pixels. The link is the right idea. It is standing in the doorway.",
            "Hide it until a key reaches it. A skip link that covers the name of the room is not a kindness yet.",
        ),
        finding(
            "walk and chat, and the coordinate readout, keep their own corners",
            "FAIL" if pair_area(phone, "#chat", "#walk") > 0 or coords_walk > 0 else "PASS",
            f"chat and walk overlap {pair_area(phone, '#chat', '#walk')} px; a short coordinate string overlaps the walk button",
            "on a coarse pointer, chat, walk, and the coordinate readout do not share pixels",
            "On a phone, the walk button sits on the chat field. A coordinate string sits on both.",
            "Touch emulation made pointer: coarse, so the walk button is shown, 59 by 36 pixels at the bottom right of a 390-wide screen. It overlaps the chat by "
            f"{pair_area(phone, '#chat', '#walk')} pixels. With the readout set to a short place string, that readout also crosses the walk button. On a fine pointer the walk button is not displayed, which is what the desk measurement showed. The desk has its own collisions: the minimap overlaps the principle line by {pair_area(desk, '#minimap', '#principle')} pixels, and the map button overlaps calm sky by {pair_area(desk, '#map-button', '#calm-label')} pixels.",
            "The thumb needs a corner that is only the thumb's. Right now the bottom right is three things at once.",
        ),
        finding(
            "thumb targets are at least 44 pixels",
            "FAIL" if under_44 else "PASS",
            ", ".join(f"{name} {item['width']:.0f} by {item['height']:.0f}" for name, item in controls.items()),
            "map, plain path, mute, and walk are at least 44 pixels in both directions on a 390 phone",
            "The map, the plain path, mute, and walk are all shorter than a 44-pixel thumb target. None are under 24.",
            "390 by 844, coarse pointer. Heights: map "
            f"{controls['#map-button']['height']:.0f}, plain path {controls['#plain-link']['height']:.0f}, mute {controls['#mute']['height']:.0f}, walk {controls['#walk']['height']:.0f}. "
            f"Controls under 44 pixels: {len(under_44)}. Controls under 24 pixels: {len(under_24)}. The 44-pixel bar is the one I would hold for a gloved or hurried thumb. The 24-pixel bar is the smaller one, and these four clear it.",
            "They can be tapped. They are small for the job. Give the plain path, especially, a taller row. It is the door out of a struggling Keep.",
        ),
        finding(
            "ink on the dark ground",
            "PASS" if min(ink, dim, ember, button, link) >= 4.5 else "FAIL",
            f"ink {ink:.2f}, dim {dim:.2f}, ember clock {ember:.2f}, button {button:.2f}, plain link {link:.2f}",
            "each of these pairs reaches 4.5 to 1",
            "The cream ink, the dim sentence, the ember clock, the button, and the plain-path link all clear 4.5 to 1 on their dark grounds.",
            "Computed from the stylesheet colors, not from a screenshot's antialiasing. #f3e6d0 on #140e0a is "
            f"{ink:.2f}. #cbb89a on #140e0a is {dim:.2f}. #e8893a on #140e0a is {ember:.2f}. #f3e6d0 on #6b3a1c is {button:.2f}. #f0c48a on #140e0a is {link:.2f}. All are at least 4.5. This does not grade a busy painting behind the type.",
            "The colors can be read. The collisions above are not a contrast problem. They are a piling-up problem.",
        ),
        finding(
            "a long place name on a 390 phone",
            "PASS" if title_gap > 8 else "FAIL",
            f"USS Dean · bridge ends at {title['right']:.0f}; the minimap starts at {mini['left']:.0f}",
            "the longest-style place title and the minimap have a gap on a 390 phone",
            f"On a 390 phone, 'USS Dean · bridge' ends {title_gap:.0f} pixels before the minimap.",
            "The title was set in the page and measured. It did not reach the map. The skip link, which is 222 pixels wide, is the piece that reaches across, and that failure is already recorded. A still narrower window, or a longer name, is not given a pass by this one string.",
            "The name of the bridge fits. The skip link is what crowds the corner, not the name.",
        ),
        finding(
            "reduced motion can be asked for",
            "PASS" if layout["reducedMedia"] and reduced_css else "FAIL",
            "the media query matched when Chrome was asked to reduce motion, and the stylesheet contains the rule",
            "prefers-reduced-motion is honored in the page CSS",
            "When Chrome is told to reduce motion, the page matches that query, and the stylesheet turns animations and transitions off.",
            "The index stylesheet contains the reduce rule for every element. The emulation returned "
            f"{layout['reducedMedia']}. The WebGL hearth, stars, and water consult the same query in the runtime, and that path was not watched on a running scene. The hook is present. The picture was not.",
            "The request is heard by the page. I have not stood in the Keep and watched the water go still.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 5,
        "title": "Keep on a narrow phone",
        "leaf_issued": 0,
        "world_leaf": 0,
        "contrasts": {"ink": ink, "dim": dim, "ember": ember, "button": button, "link": link},
        "findings": findings,
        "next": "Time the Keep for real, at Low, on a 390-wide view, and do not treat a software-GL number as a phone. Until then the plain path is the door that already works.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 5 — The Keep on a narrow phone",
        "",
        "SIMULATION. The page was measured. It was not changed. Leaf issued in the world: 0.",
        "",
        "Live WebGL frames were not taken. Headless Chrome measured the boxes.",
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
    write_json("layer5.json", payload)
    write_json("layer5.json", payload).with_name("layer5.md").write_text(render(payload))
    fails = sum(item["result"] == "FAIL" for item in payload["findings"])
    print(f"SIMULATION layer 5 findings {len(payload['findings'])} fails {fails}")


if __name__ == "__main__":
    main()
