"""Shared paper helpers for Forge III. SIMULATION. Does not import leaf/."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
SEED = 20261110

# ACS 2024 B29001 pin, as carried in the Forge II citizen config. Not re-estimated.
ADULT_CITIZENS = 245_300_000
DIVIDEND = 500

# BLS CEX 2025, USDL-26-1619. Dollars per consumer unit, annual.
# counts are thousands of consumer units, as published.
QUINTILES = (
    {"name": "lowest", "count_thousands": 27770, "income": 18125, "spending": 37935, "bound": 0},
    {"name": "second", "count_thousands": 27543, "income": 46080, "spending": 51405, "bound": 32623},
    {"name": "third", "count_thousands": 27778, "income": 78584, "spending": 68983, "bound": 60056},
    {"name": "fourth", "count_thousands": 27353, "income": 126349, "spending": 92250, "bound": 99007},
    {"name": "highest", "count_thousands": 27551, "income": 286188, "spending": 159512, "bound": 160635},
)
# Per-adult credits that average exactly $500 on equal fifths.
LADDER = (1000, 700, 500, 300, 0)
FOOD_AT_HOME = 6491  # all consumer units, annual, same release

# SSA, retrieved 2026-11-10.
AWI_2025 = 72800.33
TABULATED_WAGE_2025 = 69861.77
SSI_2026_INDIVIDUAL = 994
SSI_2026_COUPLE = 1491
# The $20 general income exclusion is the long-standing SSI unearned-income exclusion.
# Whether a citizen credit is countable is UNVERIFIED. The arithmetic is conditional on counting.
SSI_GENERAL_EXCLUSION = 20

WAGE_SIGMA = 0.85  # UNVERIFIED shape from the Forge II citizen config


def gap(row: dict) -> int:
    return row["spending"] - row["income"]


def month_closes(credit: int, annual_gap: int) -> bool:
    """True when the credit covers one-twelfth of the annual gap, with no rounding."""
    return credit * 12 >= annual_gap


def year_closes(credit: int, annual_gap: int) -> bool:
    return credit >= annual_gap


def dollars(cents: int) -> str:
    sign = "-" if cents < 0 else ""
    cents = abs(int(cents))
    return f"{sign}${cents // 100:,}.{cents % 100:02d}"


def write_json(name: str, payload: dict) -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    path.write_text(json.dumps(payload, indent=2) + "\n")
    return path


def finding(name: str, result: str, measured: str, bar: str, plain: str, reading: str, warm: str) -> dict:
    if result not in ("PASS", "FAIL"):
        raise ValueError(result)
    return {
        "name": name,
        "result": result,
        "measured": measured,
        "bar": bar,
        "plain": plain,
        "reading": reading,
        "warm": warm,
    }
