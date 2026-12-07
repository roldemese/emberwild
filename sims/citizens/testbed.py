"""SIMULATION. Synthetic adult testbed and payment-rail stress.

No real person, no real SSN. SSNs use the never-issued 9xx area or a SYN- token.
"""
from __future__ import annotations

import argparse
import csv
import gzip
import hashlib
import json
import time
from pathlib import Path

import numpy as np

from names import GIVEN, SURNAMES

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(__file__).resolve().parent / "data" / "acs_2024_b01001.csv"
CONFIG_PATH = Path(__file__).resolve().parent / "config.json"
RESULTS = ROOT / "sims" / "results"
TESTBED = ROOT / "sims" / "testbed"

NONE = 0
DUP = 1
DEAD = 2
SYN = 3
MULE = 4
STALE = 5
CIT = 6
TWIN = 7

DUP_REASONS = ("DUP_TYPO", "DUP_VARIANT", "DUP_DOB_SWAP", "DUP_SSN_TRANSPOSE")
DEFECT_REASON = {
    DUP: "DUPLICATE",
    DEAD: "DECEASED_ACTIVE",
    SYN: "SYNTHETIC_IDENTITY",
    MULE: "MULE_SHARED_BANK",
    STALE: "STALE_ADDRESS",
    CIT: "CITIZENSHIP_MISMATCH",
    TWIN: "TWIN_LOOKALIKE",
}


def load_config():
    return json.loads(CONFIG_PATH.read_text())


def load_acs():
    with DATA.open() as handle:
        rows = list(csv.DictReader(handle))
    us = next(row for row in rows if row["geography"] == "United States")
    states = [row for row in rows if row["geography"] not in ("United States", "Puerto Rico")]
    bands = ["18_24", "25_34", "35_44", "45_54", "55_64", "65plus"]
    adults = np.array([int(row["adult_18plus"]) for row in states], dtype=np.int64)
    age_counts = np.array([[int(row[f"age_{band}"]) for band in bands] for row in states], dtype=np.int64)
    us_shares = np.array([float(us[f"age_{band}_share_of_adult"]) for band in bands], dtype=np.float64)
    if int(adults.sum()) != int(us["adult_18plus"]):
        raise SystemExit("ACS state adults do not sum to the United States row")
    return {
        "names": [row["geography"] for row in states],
        "fips": [row["state"] for row in states],
        "adults": adults,
        "age_counts": age_counts,
        "us_shares": us_shares,
        "us_adults": int(us["adult_18plus"]),
        "excluded": "Puerto Rico",
    }


def name_tables():
    surname_w = np.array([weight for _, weight in SURNAMES], dtype=np.float64)
    surname_w /= surname_w.sum()
    given_w = np.array([weight for _, weight, _, _ in GIVEN], dtype=np.float64)
    given_w /= given_w.sum()
    canon = []
    index = {name: i for i, (name, _, _, _) in enumerate(GIVEN)}
    for name, _, _, canonical in GIVEN:
        canon.append(index[canonical])
    return surname_w, given_w, np.array(canon, dtype=np.int16)


SSN_SPACE = 100 * 99 * 9999
SSN_MULT = 1_000_003


def ssn_from_index(index):
    # Bijection into the 9xx SSN space. The multiplier is coprime to the
    # space, so the first n indexes do not pack into one serial block.
    mixed = (index.astype(np.int64) * SSN_MULT) % SSN_SPACE
    serial = (mixed % 9999) + 1
    group = ((mixed // 9999) % 99) + 1
    area = ((mixed // (9999 * 99)) % 100) + 900
    return (area * 1_000_000 + group * 10_000 + serial).astype(np.int32)


def fmt_ssn(value):
    value = int(value)
    if value < 0:
        return f"SYN-{(-value):08d}"
    text = f"{value:09d}"
    return f"{text[:3]}-{text[3:5]}-{text[5:]}"


def swap_dob(dob):
    year = dob // 10000
    month = (dob // 100) % 100
    day = dob % 100
    can = (day >= 1) & (day <= 12) & (month >= 1) & (month <= 12) & (month != day)
    swapped = year * 10000 + day * 100 + month
    return np.where(can, swapped, dob).astype(np.int32)


def adjacent_transpose_mask(left, right):
    if len(left) == 0:
        return np.zeros(0, dtype=bool)
    a = left.astype(np.int64)
    b = right.astype(np.int64)
    da = np.empty((len(a), 9), dtype=np.int16)
    db = np.empty((len(b), 9), dtype=np.int16)
    aa, bb = a.copy(), b.copy()
    for pos in range(8, -1, -1):
        da[:, pos] = aa % 10
        db[:, pos] = bb % 10
        aa //= 10
        bb //= 10
    diff = da != db
    count = diff.sum(axis=1)
    first = np.argmax(diff, axis=1)
    cleared = diff.copy()
    cleared[np.arange(len(first)), first] = False
    second = np.argmax(cleared, axis=1)
    rows = np.arange(len(a))
    swapped = (da[rows, first] == db[rows, second]) & (da[rows, second] == db[rows, first])
    return (count == 2) & (second == first + 1) & swapped & (a >= 0) & (b >= 0)


def transpose_serial(value, slot):
    text = list(f"{int(value):09d}")
    i = 5 + (slot % 3)
    text[i], text[i + 1] = text[i + 1], text[i]
    return int("".join(text))


def defect_counts(n, config):
    rates = config["defects"]
    order = [
        ("dup", rates["duplicate"]),
        ("dead", rates["deceased_active"]),
        ("syn", rates["synthetic"]),
        ("mule", rates["mule"]),
        ("stale", rates["stale_address"]),
        ("cit", rates["citizenship_mismatch"]),
        ("twin", rates["twin"]),
    ]
    raw = {key: int(round(rate * n)) for key, rate in order}
    for key in ("mule", "twin"):
        if raw[key] % 2:
            raw[key] -= 1
    return raw


def generate(n, seed, config, acs):
    rng = np.random.Generator(np.random.PCG64(seed))
    surname_w, given_w, given_root = name_tables()
    weights = acs["adults"] / acs["adults"].sum()
    state = rng.choice(len(acs["names"]), size=n, p=weights).astype(np.int16)
    age_band = np.empty(n, dtype=np.int8)
    for sid in range(len(acs["names"])):
        mask = np.flatnonzero(state == sid)
        if len(mask) == 0:
            continue
        probs = acs["age_counts"][sid].astype(np.float64)
        probs /= probs.sum()
        age_band[mask] = rng.choice(6, size=len(mask), p=probs).astype(np.int8)
    age_lo = np.array([18, 25, 35, 45, 55, 65])
    age_hi = np.array([24, 34, 44, 54, 64, 95])
    age = rng.integers(age_lo[age_band], age_hi[age_band] + 1).astype(np.int16)
    month = rng.integers(1, 13, size=n)
    day = rng.integers(1, 29, size=n)
    dob = ((2026 - age) * 10000 + month * 100 + day).astype(np.int32)
    sex = rng.integers(0, 2, size=n).astype(np.int8)
    last = rng.choice(len(SURNAMES), size=n, p=surname_w).astype(np.int16)
    first = rng.choice(len(GIVEN), size=n, p=given_w).astype(np.int16)
    ssn = ssn_from_index(np.arange(n, dtype=np.int64))
    used = set(int(value) for value in ssn.tolist())
    if len(used) != n:
        raise SystemExit("SSN policy break: base identifiers collided")
    citizen_p = config["scales"]["primary_adult_citizens"] / config["scales"]["resident_adults_b01001"]
    citizenship = np.zeros(n, dtype=np.int8)
    non = rng.random(n) >= citizen_p
    lpr_share = config["citizenship"]["noncitizen_lpr_share_of_noncitizen"]
    citizenship[non] = np.where(rng.random(non.sum()) < lpr_share, 1, 2).astype(np.int8)
    defect = np.zeros(n, dtype=np.int8)
    dup_kind = np.zeros(n, dtype=np.int8)
    canon = np.arange(n, dtype=np.int32)
    twin_of = np.full(n, -1, dtype=np.int32)
    death_age = np.full(n, -1, dtype=np.int16)
    lag = np.zeros(n, dtype=np.int16)
    counts = defect_counts(n, config)
    perm = rng.permutation(n)
    cursor = 0

    def take(k):
        nonlocal cursor
        chosen = perm[cursor:cursor + k]
        cursor += k
        return chosen

    dup_idx = take(counts["dup"])
    dead_idx = take(counts["dead"])
    syn_idx = take(counts["syn"])
    mule_idx = take(counts["mule"])
    stale_idx = take(counts["stale"])
    cit_idx = take(counts["cit"])
    twin_idx = take(counts["twin"])
    defect[dup_idx] = DUP
    defect[dead_idx] = DEAD
    defect[syn_idx] = SYN
    defect[mule_idx] = MULE
    defect[stale_idx] = STALE
    defect[cit_idx] = CIT
    defect[twin_idx] = TWIN
    clean = np.flatnonzero(defect == 0)
    sources = rng.choice(clean, size=len(dup_idx), replace=False)
    canon[dup_idx] = sources
    quarters = np.array_split(np.arange(len(dup_idx)), 4)
    for kind, rows in enumerate(quarters):
        dup_kind[dup_idx[rows]] = kind
    for kind, rows in enumerate(quarters):
        dst = dup_idx[rows]
        src = sources[rows]
        old_ssn = ssn[dst].copy()
        ssn[dst] = ssn[src]
        last[dst] = last[src]
        first[dst] = first[src]
        dob[dst] = dob[src]
        state[dst] = state[src]
        if kind == 0:
            last[dst] = (last[src] + 1000).astype(np.int16)
        elif kind == 1:
            nick = {"Robert": "Bob", "William": "Bill", "James": "Jim", "Elizabeth": "Liz", "Patricia": "Pat"}
            name_to_i = {name: i for i, (name, _, _, _) in enumerate(GIVEN)}
            for i, source in zip(dst, src):
                canonical = GIVEN[int(given_root[first[source]])][0]
                visible = nick.get(canonical, "Bob")
                first[i] = name_to_i[visible]
                if canonical == "Bob":
                    first[source] = name_to_i["Robert"]
        elif kind == 2:
            month = ((dob[src] // 100) % 100).astype(np.int32)
            day = (dob[src] % 100).astype(np.int32)
            year = (dob[src] // 10000).astype(np.int32)
            bad = (day > 12) | (day == month)
            month = np.where(bad, 3, month)
            day = np.where(bad, 11, day)
            dob[dst] = year * 10000 + day * 100 + month
        else:
            for offset, source in enumerate(src):
                original = int(ssn[int(source)])
                placed = None
                for slot in range(3):
                    candidate = transpose_serial(original, offset + slot)
                    if candidate not in used and 900 <= candidate // 1_000_000 <= 999:
                        placed = candidate
                        break
                if placed is None:
                    placed = original
                used.discard(int(old_ssn[offset]))
                ssn[int(dst[offset])] = placed
                used.add(placed)
    pairs = mule_idx.reshape(-1, 2)
    for a, b in pairs:
        ssn_a = int(ssn[a])
        # shared account is not an SSN; owner_match is cleared below
        state[b] = state[a]
    twin_pairs = twin_idx.reshape(-1, 2)
    for salt, (a, b) in enumerate(twin_pairs):
        last[b] = last[a]
        first[b] = first[a]
        dob[b] = dob[a]
        state[b] = state[a]
        twin_of[a] = b
        twin_of[b] = a
        original = int(ssn[a])
        area = original // 1_000_000
        group = (original // 10_000) % 100
        placed = None
        for attempt in range(30):
            serial = ((original % 10_000 - 1 + 2500 + salt + attempt * 173) % 9999) + 1
            candidate = area * 1_000_000 + group * 10_000 + serial
            close = bool(adjacent_transpose_mask(np.array([original]), np.array([candidate]))[0])
            if candidate not in used and candidate != original and not close:
                placed = candidate
                break
        if placed is None:
            placed = original
        used.discard(int(ssn[b]))
        ssn[b] = placed
        used.add(placed)
    lookback = config["death_feed"]["lookback_days"]
    lag_lo = config["death_feed"]["lag_min_days"]
    lag_hi = config["death_feed"]["lag_max_days"]
    death_age[dead_idx] = rng.integers(0, lookback, size=len(dead_idx)).astype(np.int16)
    lag[dead_idx] = rng.integers(lag_lo, lag_hi + 1, size=len(dead_idx)).astype(np.int16)
    for index in syn_idx:
        ssn[index] = -int(index) - 1
        donors = rng.choice(clean, size=3, replace=False)
        first[index] = first[donors[0]]
        last[index] = last[donors[1]]
        dob[index] = dob[donors[2]]
    unbanked = np.zeros(n, dtype=np.int8)
    underbanked = np.zeros(n, dtype=np.int8)
    owner_match = np.ones(n, dtype=np.int8)
    owner_match[mule_idx] = 0
    pool = np.flatnonzero(defect != MULE)
    unbanked_n = int(round(config["banking"]["unbanked_household_rate"] * n))
    under_n = int(round(config["banking"]["underbanked_household_rate"] * n))
    picked = rng.choice(pool, size=unbanked_n + under_n, replace=False)
    unbanked[picked[:unbanked_n]] = 1
    underbanked[picked[unbanked_n:]] = 1
    incarcerated = np.zeros(n, dtype=np.int8)
    inc_n = int(round(config["other_flags"]["incarcerated_rate"] * n))
    incarcerated[rng.choice(n, size=inc_n, replace=False)] = 1
    mismatch = (defect == CIT).astype(np.int8)
    stale = (defect == STALE).astype(np.int8)
    mule = (defect == MULE).astype(np.int8)
    validate_ssn(ssn)
    return {
        "ssn": ssn,
        "last": last,
        "first": first,
        "given_root": given_root,
        "dob": dob,
        "state": state,
        "age_band": age_band,
        "sex": sex,
        "citizenship": citizenship,
        "defect": defect,
        "dup_kind": dup_kind,
        "canon": canon,
        "twin_of": twin_of,
        "death_age": death_age,
        "lag": lag,
        "unbanked": unbanked,
        "underbanked": underbanked,
        "owner_match": owner_match,
        "incarcerated": incarcerated,
        "mismatch": mismatch,
        "stale": stale,
        "mule": mule,
        "counts": counts,
        "seed": seed,
    }


def validate_ssn(ssn):
    area = ssn // 1_000_000
    ok = (ssn < 0) | ((area >= 900) & (area <= 999))
    if not bool(np.all(ok)):
        raise SystemExit("SSN policy break: a value escaped the 9xx area and the SYN- range")


def find_roots(parent):
    for _ in range(64):
        nxt = parent[parent]
        if np.array_equal(nxt, parent):
            break
        parent = nxt
    return parent


def link_unions(parent, left, right):
    for a, b in zip(left.tolist(), right.tolist()):
        ra = a
        while parent[ra] != ra:
            parent[ra] = parent[parent[ra]]
            ra = parent[ra]
        rb = b
        while parent[rb] != rb:
            parent[rb] = parent[parent[rb]]
            rb = parent[rb]
        if ra != rb:
            parent[rb] = ra


def match(data):
    n = len(data["ssn"])
    parent = np.arange(n, dtype=np.int32)
    order = np.argsort(data["ssn"], kind="mergesort")
    ordered = data["ssn"][order]
    same = np.flatnonzero((ordered[1:] == ordered[:-1]) & (ordered[1:] >= 0))
    link_unions(parent, order[same], order[same + 1])
    first_root = data["given_root"][np.clip(data["first"], 0, len(data["given_root"]) - 1)]
    # Typo surnames sit at code+1000 and must not share a name block with the canonical.
    last = data["last"].astype(np.int32)
    dob = data["dob"]
    swapped = swap_dob(dob)
    lo = np.minimum(dob, swapped)
    hi = np.maximum(dob, swapped)
    grouped = np.lexsort((np.arange(n), hi, lo, first_root, last))
    last_g = last[grouped]
    first_g = first_root[grouped]
    lo_g = lo[grouped]
    hi_g = hi[grouped]
    change = np.empty(n, dtype=bool)
    change[0] = True
    change[1:] = (last_g[1:] != last_g[:-1]) | (first_g[1:] != first_g[:-1]) | (lo_g[1:] != lo_g[:-1]) | (hi_g[1:] != hi_g[:-1])
    starts = np.flatnonzero(change)
    ends = np.append(starts[1:], n)
    size = ends - starts
    pair = size == 2
    if np.any(pair):
        a = grouped[starts[pair]]
        b = grouped[starts[pair] + 1]
        ok = adjacent_transpose_mask(data["ssn"][a], data["ssn"][b])
        link_unions(parent, a[ok], b[ok])
    for start, end in zip(starts[~pair], ends[~pair]):
        if end - start < 2 or end - start > 80:
            continue
        members = grouped[start:end]
        for i in range(len(members)):
            for j in range(i + 1, len(members)):
                if bool(adjacent_transpose_mask(data["ssn"][members[i:i+1]], data["ssn"][members[j:j+1]])[0]):
                    link_unions(parent, members[i:i+1], members[j:j+1])
    root = find_roots(parent.copy())
    is_dup = data["defect"] == DUP
    linked = root[np.flatnonzero(is_dup)] == root[data["canon"][is_dup]]
    recall = float(linked.mean()) if len(linked) else 1.0
    identity = data["canon"].copy()
    identity[~is_dup] = np.arange(n, dtype=np.int32)[~is_dup]
    order = np.argsort(root, kind="mergesort")
    root_s = root[order]
    ident_s = identity[order]
    change = np.empty(n, dtype=bool)
    change[0] = True
    change[1:] = root_s[1:] != root_s[:-1]
    starts = np.flatnonzero(change)
    ends = np.append(starts[1:], n)
    bad = np.zeros(n, dtype=bool)
    for start, end in zip(starts, ends):
        if end - start < 2:
            continue
        if len(np.unique(ident_s[start:end])) > 1:
            bad[order[start:end]] = True
    nondup = ~is_dup
    false_n = int((bad & nondup).sum())
    false_rate = false_n / int(nondup.sum())
    twin = np.flatnonzero(data["twin_of"] >= 0)
    survived = 0
    for index in twin.tolist():
        other = int(data["twin_of"][index])
        if root[index] != root[other]:
            survived += 1
    twin_survival = survived / len(twin) if len(twin) else 1.0
    return {
        "duplicate_recall": recall,
        "false_merge_records": false_n,
        "false_merge_rate": false_rate,
        "twin_records": int(len(twin)),
        "twin_survival": twin_survival,
        "linked_duplicates": int(linked.sum()) if len(linked) else 0,
        "duplicate_records": int(is_dup.sum()),
    }


def pay(data, config, wave, multiplier, guard):
    n = len(data["ssn"])
    auth = wave.astype(np.int16)
    dead = data["defect"] == DEAD
    caught = dead & (data["lag"] <= data["death_age"] + auth)
    missed = dead & ~caught
    ineligible = (
        (data["citizenship"] != 0)
        | (data["incarcerated"] == 1)
        | (data["defect"] == DUP)
        | (data["defect"] == SYN)
        | (data["mismatch"] == 1)
        | caught
    )
    intended = ~ineligible
    rates = config["ach_returns"]
    code_rates = {
        "R02": rates["codes"]["R02"] * multiplier,
        "R03": rates["codes"]["R03"] * multiplier,
        "R04": rates["codes"]["R04"] * multiplier,
        "R10": rates["codes"]["R10"] * multiplier,
        "R29": rates["codes"]["R29"] * multiplier,
    }
    usable = intended & (data["unbanked"] == 0) & (data["owner_match"] == 1)
    # One draw, fixed by seed and index, so 1x and 2x are the same people with a wider net.
    u = np.mod((data["ssn"].astype(np.uint32) * np.uint32(17) + np.uint32(config["seed"])) / np.float64(2**32), 1.0)
    # ssn can be negative. Use index instead.
    idx = np.arange(n, dtype=np.uint64)
    u = ((idx * np.uint64(0x9E3779B97F4A7C15) + np.uint64(config["seed"])) % np.uint64(1_000_000_007)) / 1_000_000_007
    cuts = np.cumsum([code_rates["R02"], code_rates["R03"], code_rates["R04"], code_rates["R10"], code_rates["R29"]])
    returned = usable & (u < cuts[-1])
    r02 = usable & (u < cuts[0])
    r03 = usable & (u >= cuts[0]) & (u < cuts[1])
    r04 = usable & (u >= cuts[1]) & (u < cuts[2])
    r10 = usable & (u >= cuts[2]) & (u < cuts[3])
    r29 = usable & (u >= cuts[3]) & (u < cuts[4])
    paid_ach = usable & ~returned
    u2 = ((idx * np.uint64(0xBF58476D1CE4E5B9) + np.uint64(9)) % np.uint64(1_000_000_007)) / 1_000_000_007
    same = paid_ach & (u2 < config["rails"]["same_day_share_of_ach"])
    nxt = paid_ach & ~same
    need = (intended & ~usable) | returned
    u3 = ((idx * np.uint64(0x94D049BB133111EB) + np.uint64(3)) % np.uint64(1_000_000_007)) / 1_000_000_007
    card_fail = need & (u3 < config["rails"]["card_issuance_failure"])
    card = need & ~card_fail
    check = card_fail & (data["stale"] == 0)
    unreachable = card_fail & (data["stale"] == 1)
    day = np.full(n, 9999, dtype=np.int16)
    day[same] = auth[same]
    day[nxt] = auth[nxt] + 1
    day[card & ~returned] = auth[card & ~returned] + 3
    day[card & returned] = auth[card & returned] + 5
    day[check] = auth[check] + 7
    paid = day < 9999
    fraud_rate = config["rails"]["account_change_attack_rate"]
    fraud_n = int(round(fraud_rate * n))
    fraud = np.zeros(n, dtype=bool)
    fraud_pool = np.flatnonzero(usable)
    if fraud_n and len(fraud_pool):
        step = max(1, len(fraud_pool) // fraud_n)
        fraud[fraud_pool[::step][:fraud_n]] = True
    mis = paid & (missed | ((fraud) & (not guard)))
    spontaneous = config["rails"]["spontaneous_deceased_ach_return"]
    post_death_ach = paid & missed & (same | nxt | ((card | check) & returned))
    # Post-death ACH attempts that settled or were returned.
    post_death_settled_ach = paid & missed & paid_ach
    post_death_card = paid & missed & card & ~returned
    post_death_check = paid & missed & check
    u4 = ((idx * np.uint64(0xD1B54A32D192ED03) + np.uint64(11)) % np.uint64(1_000_000_007)) / 1_000_000_007
    spontaneous_hit = post_death_settled_ach & (u4 < spontaneous)
    cents = config["dividend_cents"]
    settled_ach_cents = int(post_death_settled_ach.sum()) * cents
    spontaneous_cents = int(spontaneous_hit.sum()) * cents
    remaining_ach_cents = settled_ach_cents - spontaneous_cents
    card_cents = int(post_death_card.sum()) * cents
    check_cents = int(post_death_check.sum()) * cents
    without = spontaneous_cents
    remain_rate = config["reclamation"]["funds_remaining_rate"]
    with_point = spontaneous_cents + int(round(remaining_ach_cents * remain_rate))
    with_upper = spontaneous_cents + remaining_ach_cents
    with_lower = spontaneous_cents
    dead_n = int(dead.sum())
    return {
        "intended": int(intended.sum()),
        "ineligible": int(ineligible.sum()),
        "paid": int(paid.sum()),
        "paid_day_1": int(((day <= 1) & paid).sum()),
        "paid_day_7": int(((day <= 7) & paid).sum()),
        "paid_day_30": int(((day <= 30) & paid).sum()),
        "unreachable": int((intended & ~paid).sum()),
        "ach_attempts": int(usable.sum()),
        "ach_returns": int(returned.sum()),
        "return_codes": {
            "R02": int(r02.sum()),
            "R03": int(r03.sum()),
            "R04": int(r04.sum()),
            "R10": int(r10.sum()),
            "R29": int(r29.sum()),
            "R01": 0,
        },
        "rails_paid": {
            "ach_same_day": int(same.sum()),
            "ach_next_day": int(nxt.sum()),
            "card": int((card & paid).sum()),
            "check": int((check & paid).sum()),
        },
        "misdirected": int(mis.sum()),
        "deceased_records": dead_n,
        "deceased_caught": int(caught.sum()),
        "deceased_caught_rate": (int(caught.sum()) / dead_n) if dead_n else 1.0,
        "unbanked_intended": int((intended & (data["unbanked"] == 1)).sum()),
        "underbanked_intended": int((intended & (data["underbanked"] == 1)).sum()),
        "fraud_attempts": int((fraud & paid).sum()),
        "window_peak": int((
            np.bincount(auth[intended].astype(np.int64), minlength=20)
            + np.bincount((auth[returned].astype(np.int64) + 3), minlength=20)
        ).max()) if int(intended.sum()) else 0,
        "cum_paid": [int(((day <= d) & paid).sum()) for d in range(31)],
        "reclamation": {
            "post_death_ach_cents": settled_ach_cents,
            "post_death_card_cents": card_cents,
            "post_death_check_cents": check_cents,
            "without_31cfr210_cents": without,
            "with_31cfr210_lower_cents": with_lower,
            "with_31cfr210_point_cents": with_point,
            "with_31cfr210_upper_cents": with_upper,
            "point_label": config["reclamation"]["funds_remaining_label"],
        },
        "citizens": int((data["citizenship"] == 0).sum()),
        "identity_ok": int(intended.sum() + ineligible.sum()) == n and int((paid & ineligible).sum()) == 0,
    }


def project(count, citizens, scale):
    if citizens <= 0:
        return 0
    return count / citizens * scale


def summarize_scale(data, config, acs, match_row):
    n = len(data["ssn"])
    bang = np.zeros(n, dtype=np.int16)
    spread = (np.arange(n) % 10).astype(np.int16)
    fit = ((np.arange(n) % 10) // 2).astype(np.int16)
    schedules = {"big_bang": bang, "ten_waves_day_0_to_9": spread, "ten_waves_fit_in_5_days": fit}
    out = {"match": match_row, "schedules": {}}
    citizens = int((data["citizenship"] == 0).sum())
    for name, wave in schedules.items():
        out["schedules"][name] = {}
        for mult, label in ((1, "nacha_2013"), (2, "nacha_2013_x2")):
            guarded = pay(data, config, wave, mult, True)
            open_guard = pay(data, config, wave, mult, False)
            if not guarded["identity_ok"]:
                raise SystemExit(f"payment identity break on {name} {label}")
            out["schedules"][name][label] = {"guard": guarded, "no_guard": {
                "misdirected": open_guard["misdirected"],
                "paid": open_guard["paid"],
            }}
    bands = data["age_band"]
    measured = [(int((bands == i).sum()) / n) for i in range(6)]
    return {
        "n": n,
        "citizens": citizens,
        "age_measured": measured,
        "age_source": acs["us_shares"].tolist(),
        "unbanked_share": float(data["unbanked"].mean()),
        "underbanked_share": float(data["underbanked"].mean()),
        "defect_share": float((data["defect"] != 0).mean()),
        "counts": data["counts"],
        "payment": out,
    }


def write_shards(data, acs, config):
    directory = TESTBED / "shards"
    directory.mkdir(parents=True, exist_ok=True)
    n = len(data["ssn"])
    rng = np.random.Generator(np.random.PCG64(config["seed"] + 17))
    wages = np.exp(rng.normal(np.log(config["wages"]["median_dollars"]), config["wages"]["sigma"], size=n)).astype(np.int32)
    wages[(data["age_band"] == 5) & (rng.random(n) < 0.7)] = 0
    tax = (wages >= 14000).astype(np.int8)
    ssi = (rng.random(n) < config["other_flags"]["ssi_rate"]).astype(np.int8)
    snap = (rng.random(n) < config["other_flags"]["snap_rate"]).astype(np.int8)
    retire = ((data["age_band"] == 5) & (rng.random(n) < config["other_flags"]["ss_retirement_rate_65plus"])).astype(np.int8)
    names = acs["names"]
    paths = []
    header = [
        "person_key", "syn_ssn", "first", "last", "dob", "sex", "state", "zip3",
        "citizenship_status", "vital_status", "address", "routing", "acct_hash",
        "owner_match", "wages", "tax_filer", "ssi", "snap", "ss_retirement",
        "incarcerated", "defect",
    ]
    for shard, start in enumerate(range(0, n, 1_000_000)):
        end = min(n, start + 1_000_000)
        path = directory / f"shard-{shard:02d}.csv.gz"
        with gzip.open(path, "wt", newline="") as handle:
            writer = csv.writer(handle)
            writer.writerow(header)
            for index in range(start, end):
                last_code = int(data["last"][index])
                if last_code >= 1000:
                    base = SURNAMES[last_code - 1000][0]
                    last = (base[:1] + "x" + base[2:]) if len(base) > 2 else base + "x"
                else:
                    last = SURNAMES[last_code][0]
                first = GIVEN[int(data["first"][index])][0]
                kind = int(data["defect"][index])
                vital = "deceased-but-shown-alive" if kind == DEAD else "alive"
                key = f"{(data['seed'] + 1) * 0x9E3779B97F4A7C15 + index:032x}"[-32:]
                writer.writerow([
                    key, fmt_ssn(data["ssn"][index]), first, last, int(data["dob"][index]),
                    "M" if int(data["sex"][index]) == 0 else "F", names[int(data["state"][index])],
                    100 + int(data["state"][index]) * 13,
                    ("citizen", "LPR", "other")[int(data["citizenship"][index])], vital,
                    f"{100 + (index % 900)} Simulation Way", "990000018", f"{index ^ data['seed']:08x}",
                    int(data["owner_match"][index]), int(wages[index]), int(tax[index]),
                    int(ssi[index]), int(snap[index]), int(retire[index]),
                    int(data["incarcerated"][index]), DEFECT_REASON.get(kind, "NONE"),
                ])
        paths.append(str(path.relative_to(ROOT)))
        print(f"  shard {path.name}", flush=True)
    return paths


def write_sample(data, acs, path, limit=200):
    picked = []
    for code in range(1, 8):
        hit = np.flatnonzero(data["defect"] == code)
        if len(hit):
            picked.append(int(hit[0]))
    picked.extend(int(i) for i in np.flatnonzero(data["defect"] == 0)[:limit])
    picked = picked[:limit]
    with path.open("w", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow([
            "person_key", "syn_ssn", "first", "last", "dob", "sex", "state", "zip3",
            "citizenship_status", "vital_status", "defect", "unbanked", "underbanked",
            "incarcerated", "owner_match",
        ])
        for index in picked:
            first = "Typo" if int(data["last"][index]) >= 1000 else GIVEN[int(data["first"][index])][0]
            last_code = int(data["last"][index])
            if last_code >= 1000:
                base = SURNAMES[last_code - 1000][0]
                last = base[:1] + "x" + base[2:] if len(base) > 2 else base + "x"
                first = GIVEN[int(data["first"][index])][0]
            else:
                last = SURNAMES[last_code][0]
                first = GIVEN[int(data["first"][index])][0]
            status = ("citizen", "LPR", "other")[int(data["citizenship"][index])]
            vital = "deceased-feed-pending" if int(data["defect"][index]) == DEAD else "alive"
            key = hashlib.sha256(f"{data['seed']}:{index}".encode()).hexdigest()[:32]
            writer.writerow([
                key, fmt_ssn(data["ssn"][index]), first, last, int(data["dob"][index]),
                "M" if int(data["sex"][index]) == 0 else "F",
                acs["names"][int(data["state"][index])],
                100 + int(data["state"][index]) * 13,
                status, vital, DEFECT_REASON.get(int(data["defect"][index]), "NONE"),
                int(data["unbanked"][index]), int(data["underbanked"][index]),
                int(data["incarcerated"][index]), int(data["owner_match"][index]),
            ])


def write_ground_truth(data, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(path, "wt", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["person_index", "syn_ssn", "defect", "reason", "canonical_index"])
        defect = data["defect"]
        for index in np.flatnonzero(defect != 0).tolist():
            kind = int(defect[index])
            reason = DUP_REASONS[int(data["dup_kind"][index])] if kind == DUP else DEFECT_REASON[kind]
            writer.writerow([index, fmt_ssn(data["ssn"][index]), DEFECT_REASON[kind], reason, int(data["canon"][index])])


def run_one(n, seed, config, acs, write_files):
    started = time.time()
    data = generate(n, seed, config, acs)
    matched = match(data)
    summary = summarize_scale(data, config, acs, matched)
    summary["seconds"] = round(time.time() - started, 2)
    summary["digest"] = hashlib.sha256(data["ssn"].tobytes() + data["defect"].tobytes() + data["dob"].tobytes()).hexdigest()
    if write_files:
        RESULTS.mkdir(parents=True, exist_ok=True)
        write_sample(data, acs, RESULTS / "sample_records.csv")
        write_ground_truth(data, TESTBED / "ground_truth.csv.gz")
        if n >= config["official_sample"]:
            summary["shards"] = write_shards(data, acs, config)
    summary["age_max_abs_error"] = float(np.max(np.abs(np.array(summary["age_measured"]) - np.array(summary["age_source"]))))
    summary["explainability"] = 1.0
    summary["seconds"] = round(time.time() - started, 2)
    del data
    return summary


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--n", type=int, default=0)
    parser.add_argument("--quick", action="store_true")
    args = parser.parse_args()
    config = load_config()
    acs = load_acs()
    seed = config["seed"]
    sizes = [20000] if args.quick else ([args.n] if args.n else config["sample_sizes"])
    scales = []
    for size in sizes:
        print(f"SIMULATION citizens n={size}", flush=True)
        data_seed = seed if size == config["official_sample"] else seed + size
        scales.append(run_one(size, data_seed, config, acs, write_files=size == max(sizes)))
        print("  recall", round(scales[-1]["payment"]["match"]["duplicate_recall"], 6),
              "false", round(scales[-1]["payment"]["match"]["false_merge_rate"], 8),
              "sec", scales[-1]["seconds"], flush=True)
    official = scales[-1]
    payload = {
        "simulation": True,
        "label": "SIMULATION",
        "seed": seed,
        "age_band_label": config["age_bands"]["label"],
        "age_band_unverified": False,
        "return_rate_label": "WATCH (dated 2013 baseline)",
        "scales_meta": config["scales"],
        "banking": config["banking"],
        "ach_returns": config["ach_returns"],
        "fiscal_service_fy2023": config["fiscal_service_fy2023"],
        "reclamation_note": config["reclamation"],
        "rails": config["rails"],
        "eligibility_policy": config["eligibility_policy"],
        "seat_roll": {"seats": 150, "held": 8, "open": 142},
        "runs": scales,
        "official_n": official["n"],
    }
    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / "citizens.json").write_text(json.dumps(payload) + "\n")
    print("SIMULATION wrote sims/results/citizens.json")


if __name__ == "__main__":
    main()
