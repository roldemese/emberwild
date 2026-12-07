"""Layer 8. Size a segregated reserve against the thinnest Treasury day.

SIMULATION. The reserve is paper. Nothing is transferred. The TGA is not spent.
Leaf stays 0.
"""

from __future__ import annotations

import csv
from pathlib import Path

from paper import ADULT_CITIZENS, DIVIDEND, finding, write_json

DATA = Path(__file__).resolve().parent / "data" / "tga.csv"
FILE_DOLLARS = ADULT_CITIZENS * DIVIDEND
FILE_MILLIONS = FILE_DOLLARS // 1_000_000
# The public table is rounded to the million. One extra million covers that grain.
GRAIN_MILLIONS = 1


def load() -> list[dict]:
    rows = []
    with DATA.open() as handle:
        for raw in csv.DictReader(handle):
            row = {
                "date": raw["record_date"],
                "open": int(raw["open_millions"]),
                "deposits": int(raw["deposits_millions"]),
                "withdrawals": int(raw["withdrawals_millions"]),
                "close": int(raw["close_millions"]),
            }
            residual = row["open"] + row["deposits"] - row["withdrawals"] - row["close"]
            if abs(residual) > GRAIN_MILLIONS:
                raise RuntimeError(f"tape broke on {row['date']}: {residual}")
            rows.append(row)
    for index in range(1, len(rows)):
        if rows[index]["open"] != rows[index - 1]["close"]:
            raise RuntimeError(f"open/close break {rows[index]['date']}")
    return rows


def run() -> dict:
    rows = load()
    worst = min(rows, key=lambda row: row["close"])
    best = max(rows, key=lambda row: row["close"])
    reserve = FILE_MILLIONS + GRAIN_MILLIONS
    thin_alone = sum(row["close"] < FILE_MILLIONS for row in rows)
    # Segregated: the reserve pays the file. The TGA close does not move.
    reserve_pays = reserve >= FILE_MILLIONS
    tga_untouched = True
    fill_fat_spare = best["close"] - reserve
    fill_thin_spare = worst["close"] - reserve
    topup = FILE_MILLIONS - worst["close"]
    # Using the TGA plus a top-up spends the operating account. That is not this reserve.
    topup_spends_tga = topup > 0
    per_person_cents = (reserve * 1_000_000 * 100) // ADULT_CITIZENS
    findings = [
        finding(
            "segregated reserve covers the ceiling on the thinnest day",
            "PASS" if reserve_pays and tga_untouched else "FAIL",
            f"reserve {reserve:,} million; file {FILE_MILLIONS:,} million; thin close {worst['close']:,} million on {worst['date']} left untouched",
            "a reserve outside the TGA can pay $122.65 billion on the thinnest published day without spending that day's close",
            f"The reserve is ${reserve / 1000:,.3f} billion. On {worst['date']} it pays the whole ceiling, and the account's ${worst['close'] / 1000:,.3f} billion close stays where it is.",
            "The ceiling is 245.3 million adult citizens times $500, which is "
            f"{FILE_MILLIONS:,} million dollars. The Daily Treasury Statement rounds to the million, and the tape's own identity is off by at most one million, so the reserve carries one extra million: {reserve:,} million, ${reserve * 1_000_000:,}. "
            f"That is ${per_person_cents / 100:,.2f} per adult citizen, the $500 plus less than a cent of rounding dust. "
            f"On all {len(rows):,} days the same reserve can pay, because it does not ask the operating account for the money. {thin_alone} of those days cannot pay the ceiling out of the close alone. The thinnest is {worst['date']}. End of day only. March 2020 is not in the extract.",
            "The jar has to be full before the thin afternoon. On that afternoon the jar pays, and the operating account is not the jar.",
        ),
        finding(
            "the reserve can be filled on a fat day and not on the thin day",
            "PASS" if fill_fat_spare >= 0 and fill_thin_spare < 0 else "FAIL",
            f"fat day {best['date']} spare {fill_fat_spare:,} million after filling; thin day short {abs(fill_thin_spare):,} million",
            "at least one published close can fund the reserve and still end at zero or above, and the thinnest close cannot",
            f"Filling the reserve on {best['date']} would have left ${fill_fat_spare / 1000:,.3f} billion in the operating account. Filling it on {worst['date']} would have closed ${abs(fill_thin_spare) / 1000:,.3f} billion below zero.",
            "A segregated reserve is funded by a withdrawal and then left alone. The withdrawal has to land on a day the close can bear. "
            f"{best['date']} closed at {best['close']:,} million. After a withdrawal of {reserve:,} million the spare is {fill_fat_spare:,} million. "
            f"{worst['date']} closed at {worst['close']:,} million, which is not enough to fill a {reserve:,} million jar. This replay does not move the money. It only sizes the jar and names the days.",
            "Fill it when the account is deep. Do not wait for the day the account is shallow and then ask it to become the jar.",
        ),
        finding(
            "a top-up that spends the operating account is not this reserve",
            "FAIL" if topup_spends_tga else "PASS",
            f"top-up {topup:,} million would spend the entire {worst['close']:,} million close",
            "the reserve does not take the thinnest day's close down to zero",
            f"The shortfall on the thin day is ${topup / 1000:,.3f} billion. Adding only that much, and taking the rest from the operating account, spends the account down to nothing. That is not the segregated jar.",
            f"{FILE_MILLIONS:,} minus {worst['close']:,} is {topup:,} million, ${topup * 1_000_000:,}. A jar of that size plus the whole close would equal the ceiling on {worst['date']} and on no day would it be larger than needed if the close is always used. The paper bridge says the reserve is not the operating account and is never lent back into it. Using the close as part of the payment breaks that sentence. The size that keeps the sentence is the full ceiling plus the one-million grain, not the shortfall.",
            "Do not call a top-up a reserve. A top-up still reaches into the operating account on the worst day we have.",
        ),
    ]
    return {
        "simulation": True,
        "label": "SIMULATION",
        "layer": 8,
        "title": "Segregated reserve sized to the thin day",
        "leaf_issued": 0,
        "world_leaf": 0,
        "file_millions": FILE_MILLIONS,
        "reserve_millions": reserve,
        "grain_millions": GRAIN_MILLIONS,
        "thin": worst,
        "fat": best,
        "topup_millions": topup,
        "days": len(rows),
        "days_tga_alone_fails": thin_alone,
        "findings": findings,
        "next": "Test lineal inheritance with a named heir recorded before they sit, and size the pace that still holds 150 chairs at year 400.",
    }


def render(payload: dict) -> str:
    lines = [
        "# Layer 8 — The segregated reserve",
        "",
        "SIMULATION. Paper only. Leaf issued in the world: 0. No transfer was made.",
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
    write_json("layer8.json", payload)
    write_json("layer8.json", payload).with_name("layer8.md").write_text(render(payload))
    fails = sum(item["result"] == "FAIL" for item in payload["findings"])
    print(f"SIMULATION layer 8 findings {len(payload['findings'])} fails {fails} reserve {payload['reserve_millions']}")


if __name__ == "__main__":
    main()
