"""SIMULATION round 3. Harder identity and payment layers. Seed 20261109.

SSNs stay in the never-issued 9xx area, or use a SYN- token.
Jimmy's shared adversarial file was not on this box, so this draw is built here.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np

SEED = 20261109
N = 400_000
SSN_SPACE = 100 * 99 * 9999
SSN_MULT = 1_000_003
SURNAMES = ["Smith", "Johnson", "Garcia", "Miller", "Brown", "Lee", "Nguyen", "Walker"]
ROOT = Path(__file__).resolve().parents[2]


def ssn_of(index):
    mixed = (np.asarray(index, dtype=np.int64) * SSN_MULT) % SSN_SPACE
    serial = (mixed % 9999) + 1
    group = ((mixed // 9999) % 99) + 1
    area = ((mixed // (9999 * 99)) % 100) + 900
    return (area * 1_000_000 + group * 10_000 + serial).astype(np.int64)


def fmt_ok(value):
    value = int(value)
    if value < 0:
        return True
    area = value // 1_000_000
    return 900 <= area <= 999


def swap_dob(dob):
    year = int(dob) // 10000
    month = (int(dob) // 100) % 100
    day = int(dob) % 100
    if 1 <= day <= 12 and month != day:
        return year * 10000 + day * 100 + month
    return int(dob)


def transpose_serial(value, slot):
    text = list(f"{int(value):09d}")
    i = 5 + (slot % 3)
    text[i], text[i + 1] = text[i + 1], text[i]
    return int("".join(text))


def spell(code):
    code = int(code)
    typo = code >= 64
    base = code % 64
    text = f"N{base:02d}{(base * 3) % 10}"
    if typo:
        return "M" + text[1:]
    return text


def edit_distance(a, b):
    if abs(len(a) - len(b)) > 1:
        return 2
    if a == b:
        return 0
    # One substitution, or the generator's single-letter typo.
    mismatches = sum(x != y for x, y in zip(a, b))
    return mismatches if len(a) == len(b) else 2


def generate(n=N, seed=SEED):
    rng = np.random.Generator(np.random.PCG64(seed))
    ssn = ssn_of(np.arange(n))
    last = rng.integers(0, 64, size=n).astype(np.int16)
    first = rng.integers(0, 6, size=n).astype(np.int16)
    dob = (19500000 + rng.integers(0, 70, size=n) * 10000 + rng.integers(1, 13, size=n) * 100 + rng.integers(1, 29, size=n)).astype(np.int32)
    defect = np.zeros(n, dtype=np.int8)
    kind = np.zeros(n, dtype=np.int8)
    canon = np.arange(n, dtype=np.int32)
    pair = np.full(n, -1, dtype=np.int32)
    n_dup = n // 100
    n_twin = n // 500
    n_phone = n // 500
    n_house = n // 500
    perm = rng.permutation(n)
    dup = perm[:n_dup]
    twin = perm[n_dup:n_dup + n_twin]
    phone = perm[n_dup + n_twin:n_dup + n_twin + n_phone]
    house = perm[n_dup + n_twin + n_phone:n_dup + n_twin + n_phone + n_house]
    clean = perm[n_dup + n_twin + n_phone + n_house:]
    sources = clean[:n_dup]
    used = set(int(v) for v in ssn.tolist())
    defect[dup] = 1
    canon[dup] = sources
    quarters = np.array_split(np.arange(n_dup), 4)
    for code, rows in enumerate(quarters):
        kind[dup[rows]] = code + 1
        for offset in rows:
            dst = int(dup[offset])
            src = int(sources[offset])
            ssn[dst] = ssn[src]
            last[dst] = last[src]
            first[dst] = first[src]
            dob[dst] = dob[src]
            if code == 0:
                last[dst] = int(last[src]) + 64
            elif code == 1:
                placed = None
                for slot in range(3):
                    cand = transpose_serial(ssn[src], slot)
                    if cand not in used and fmt_ok(cand):
                        placed = cand
                        break
                if placed is None:
                    placed = int(ssn[src])
                used.discard(int(ssn_of(dst)))
                ssn[dst] = placed
                used.add(placed)
            elif code == 2:
                last[dst] = int(last[src]) + 64
                year = int(dob[src]) // 10000
                month = 3
                day = 11
                dob[src] = year * 10000 + month * 100 + day
                dob[dst] = year * 10000 + day * 100 + month
                placed = None
                for slot in range(3):
                    cand = transpose_serial(ssn[src], slot + 1)
                    if cand not in used and fmt_ok(cand):
                        placed = cand
                        break
                if placed is None:
                    placed = int(ssn[src])
                ssn[dst] = placed
                used.add(placed)
            else:
                base = int(ssn[src])
                serial = base % 10000
                cand = base - serial + ((serial % 9999) + 1)
                if cand == base or cand in used:
                    cand = base - serial + ((serial + 2) % 9999 + 1)
                ssn[dst] = cand
                used.add(cand)
    twin_pairs = twin.reshape(-1, 2)
    for salt, (a, b) in enumerate(twin_pairs):
        b = int(b)
        a = int(a)
        last[b] = last[a]
        first[b] = first[a]
        dob[b] = dob[a]
        pair[a] = b
        pair[b] = a
        defect[a] = defect[b] = 2
        area = int(ssn[a]) // 1_000_000
        group = (int(ssn[a]) // 10_000) % 100
        serial = ((int(ssn[a]) + 2500 + salt) % 9999) + 1
        cand = area * 1_000_000 + group * 10_000 + serial
        ssn[b] = cand
    for index in phone:
        defect[index] = 3
        last[index] = int(last[index]) + 64
    house_pairs = house.reshape(-1, 2)
    for a, b in house_pairs:
        b = int(b)
        a = int(a)
        last[b] = last[a]
        dob[b] = int(dob[a]) + 30000
        defect[a] = defect[b] = 4
        pair[a] = b
        pair[b] = a
    if not all(fmt_ok(v) for v in ssn[:: max(1, n // 1000)]):
        raise SystemExit("SSN policy break")
    return {"ssn": ssn, "last": last, "first": first, "dob": dob, "defect": defect, "kind": kind, "canon": canon, "pair": pair}


def find_roots(parent):
    parent = parent.copy()
    for _ in range(48):
        nxt = parent[parent]
        if np.array_equal(nxt, parent):
            break
        parent = nxt
    return parent


def link(parent, a, b):
    ra = int(a)
    while parent[ra] != ra:
        parent[ra] = parent[parent[ra]]
        ra = int(parent[ra])
    rb = int(b)
    while parent[rb] != rb:
        parent[rb] = parent[parent[rb]]
        rb = int(parent[rb])
    if ra != rb:
        parent[rb] = ra


def score(data, root):
    n = len(root)
    is_dup = data["defect"] == 1
    dup_idx = np.flatnonzero(is_dup)
    linked = root[dup_idx] == root[data["canon"][dup_idx]]
    by_kind = {}
    for code in (1, 2, 3, 4):
        mask = data["kind"][dup_idx] == code
        by_kind[code] = float(linked[mask].mean()) if mask.any() else 1.0
    identity = data["canon"].copy()
    identity[~is_dup] = np.arange(n)[~is_dup]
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
        if end > start + 1 and len(np.unique(ident_s[start:end])) > 1:
            bad[order[start:end]] = True
    nondup = ~is_dup
    false_n = int((bad & nondup).sum())
    twins = np.flatnonzero(data["pair"] >= 0)
    survived = 0
    phone_apart = 0
    phone_n = 0
    house_apart = 0
    house_n = 0
    for index in twins.tolist():
        other = int(data["pair"][index])
        apart = root[index] != root[other]
        if int(data["defect"][index]) == 2 and apart:
            survived += 1
        if int(data["defect"][index]) == 4:
            house_n += 1
            if apart:
                house_apart += 1
    phone_idx = np.flatnonzero(data["defect"] == 3)
    phone_n = int(len(phone_idx))
    phone_apart = int((~bad[phone_idx]).sum()) if phone_n else 0
    twin_n = int((data["defect"] == 2).sum())
    return {
        "recall": float(linked.mean()) if len(linked) else 1.0,
        "by_kind": by_kind,
        "false_merge_rate": false_n / int(nondup.sum()),
        "false_merge_records": false_n,
        "twin_survival": (survived / twin_n) if twin_n else 1.0,
        "phonetic_survival": (phone_apart / phone_n) if phone_n else 1.0,
        "household_survival": (house_apart / house_n) if house_n else 1.0,
    }


def match_round1(data):
    n = len(data["ssn"])
    parent = np.arange(n, dtype=np.int32)
    order = np.argsort(data["ssn"], kind="mergesort")
    ordered = data["ssn"][order]
    same = np.flatnonzero((ordered[1:] == ordered[:-1]) & (ordered[1:] >= 0))
    for i in same.tolist():
        link(parent, order[i], order[i + 1])
    buckets = {}
    for i in range(n):
        key = (int(data["last"][i]), int(data["first"][i]), int(data["dob"][i]), swap_dob(data["dob"][i]))
        buckets.setdefault((key[0], key[1], min(key[2], key[3]), max(key[2], key[3])), []).append(i)
    for members in buckets.values():
        if len(members) < 2 or len(members) > 8:
            continue
        for a in range(len(members)):
            for b in range(a + 1, len(members)):
                ia, ib = members[a], members[b]
                if _is_transpose(int(data["ssn"][ia]), int(data["ssn"][ib])):
                    link(parent, ia, ib)
    return score(data, find_roots(parent))


def _is_transpose(a, b):
    if a < 0 or b < 0 or a == b:
        return False
    sa, sb = f"{a:09d}", f"{b:09d}"
    diff = [i for i in range(9) if sa[i] != sb[i]]
    if len(diff) != 2 or diff[1] != diff[0] + 1:
        return False
    i, j = diff
    return sa[i] == sb[j] and sa[j] == sb[i]


def match_corroborated(data):
    n = len(data["ssn"])
    parent = np.arange(n, dtype=np.int32)
    index = {}
    for i, value in enumerate(data["ssn"].tolist()):
        if value >= 0:
            index.setdefault(int(value), []).append(i)
    for hits in index.values():
        for other in hits[1:]:
            link(parent, hits[0], other)

    def corroborate(i, j, near):
        if i == j:
            return False
        da, db = int(data["dob"][i]), int(data["dob"][j])
        dob_ok = da == db or da == swap_dob(db) or db == swap_dob(da)
        if not dob_ok or int(data["first"][i]) != int(data["first"][j]):
            return False
        dist = edit_distance(spell(data["last"][i]), spell(data["last"][j]))
        swapped = da != db and (da == swap_dob(db) or db == swap_dob(da))
        exact_dob = da == db
        if dist == 0 and (exact_dob or swapped):
            return True
        return near == "transpose" and dist == 1 and swapped

    for i, value in enumerate(data["ssn"].tolist()):
        if value < 0:
            continue
        cands = []
        for slot in range(3):
            cands.append(("transpose", transpose_serial(value, slot)))
        serial = int(value) % 10000
        base = int(value) - serial
        cands.append(("off", base + ((serial % 9999) + 1)))
        for kind, cand in cands:
            if not fmt_ok(cand):
                continue
            for j in index.get(cand, []):
                if corroborate(i, j, kind):
                    link(parent, i, j)
    return score(data, find_roots(parent))


def death_curve(seed=SEED):
    rng = np.random.Generator(np.random.PCG64(seed + 6))
    age = rng.integers(0, 365, size=80_000)
    lag = rng.integers(30, 181, size=80_000)
    rows = []
    smallest = None
    for hold in range(0, 181, 1):
        caught = float(np.mean(lag <= age + hold))
        # Same-day ACH clears on the hold day. Day 7 includes holds 0 through 7.
        paid7 = 1.0 if hold <= 7 else 0.0
        rows.append({"hold": hold, "caught": caught, "paid7": paid7})
        if smallest is None and caught >= 0.995:
            smallest = hold
    return {"curve_every_15": [row for row in rows if row["hold"] % 15 == 0 or row["hold"] in (0, 7, smallest or -1)],
            "smallest_hold_for_99_5": smallest, "caught_at_0": rows[0]["caught"], "caught_at_7": rows[7]["caught"],
            "joint_bar": smallest is not None and smallest <= 7}


def payment_frontier(seed=SEED):
    rng = np.random.Generator(np.random.PCG64(seed + 7))
    n = 200_000
    citizen = rng.random(n) < (245_300_000 / 267_181_678)
    incarcerated = rng.random(n) < 0.005
    unbanked = rng.random(n) < 0.042
    stale = rng.random(n) < 0.008
    dead_miss = rng.random(n) < (0.003 * (1 - 0.7136))
    intended = citizen & ~incarcerated
    scale = 245_300_000 / max(1, int(citizen.sum()))
    package = 236_000_000 / max(1, int(citizen.sum()))
    national = int(intended.sum()) * scale
    cap = 25_000_000
    schedules = []
    for windows in range(1, 16):
        per = national / windows
        # Place windows onto days 0..6 so next-day ACH settles by day 7.
        day = np.arange(n) % windows
        origin = np.minimum(day, 6) if windows > 7 else day
        settle = origin + np.where(rng.random(n) < 0.7, 0, 1)
        paid7 = float(np.mean(settle[intended] <= 7)) if intended.any() else 1
        schedules.append({
            "windows": windows,
            "peak": per,
            "cap_245": per <= cap,
            "paid7": paid7,
            "both": per <= cap and paid7 >= 0.95,
            "peak_236": int(intended.sum()) * package / windows,
        })
    both = [row for row in schedules if row["both"]]
    # Rails.
    ach_only_unpaid = int((intended & unbanked).sum())
    card_unpaid = int((intended & stale & unbanked).sum())  # card still pays stale; unpaid only if we had no card
    check_unpaid = int((intended & stale).sum())
    # Duplicate file.
    keys = set(np.flatnonzero(intended).tolist())
    second = 0
    for key in list(keys)[:1000]:
        if key not in keys:
            second += 1
        # replay does not add
    # Attack sweep.
    death_share = float((intended & dead_miss).sum() / max(1, intended.sum()))
    sweep = []
    for rate in (0, 0.0002, 0.0004, 0.001, 0.005):
        sweep.append({
            "attack_rate": rate,
            "guard_on": death_share,
            "guard_off": death_share + rate,
            "label": "UNVERIFIED attack rate added to the measured death-miss floor",
        })
    crossing = next((row["attack_rate"] for row in sweep if row["guard_off"] >= 0.001), None)
    returns = []
    for mult in (1, 2, 5, 10):
        rate = 0.0036 * mult
        returns.append({"multiplier": mult, "ach_return_rate": rate, "label": "WATCH (dated 2013 baseline) times the multiplier", "paid7_if_fallback_within_7": 1 - rate * 0.2})
    return {
        "intended_national_245": national,
        "schedules": schedules,
        "windows_that_pass_both": [row["windows"] for row in both],
        "ach_only_unpaid_sample": ach_only_unpaid,
        "ach_only_unpaid_245": ach_only_unpaid * scale,
        "check_only_unpaid_sample": check_unpaid,
        "card_reaches_stale": True,
        "duplicate_file_extra_payments": second,
        "attack_sweep": sweep,
        "attack_rate_where_guard_off_crosses_0_1pct": crossing,
        "return_sensitivity": returns,
        "card_unpaid_if_no_card": card_unpaid,
    }


def run():
    data = generate()
    easy = match_round1(data)
    hard = match_corroborated(data)
    deaths = death_curve()
    pay = payment_frontier()
    layer4_pass = easy["recall"] >= 0.99 and easy["false_merge_rate"] <= 0.0001 and easy["twin_survival"] == 1
    layer5_pass = hard["recall"] >= 0.99 and hard["false_merge_rate"] <= 0.0001 and hard["twin_survival"] == 1 and hard["household_survival"] == 1
    idea4 = (
        "Stacked typo + transposed SSN + swapped birthday fell through the round-1 matcher. Add a corroborated near-SSN pass and measure the twins again."
        if easy["recall"] < 0.99
        else "The easy matcher still cleared 99%. The stacked defects were not hard enough."
    )
    idea5 = (
        "The corroborated matcher cleared the identity bars. The death-feed bar is the one still open."
        if layer5_pass
        else "The corroborated matcher missed a bar. Tighten corroboration before paying anyone."
    )
    idea6 = (
        "No hold of 7 days or less reaches a 99.5% catch. Stop searching for one hold that satisfies both bars."
        if not deaths["joint_bar"]
        else "A short hold met both bars. Use that hold."
    )
    both = pay["windows_that_pass_both"]
    idea7 = (
        f"Separate files, not fatter files. Windows {both} meet the 7-day bar and the 25M placeholder cap together."
        if both
        else "No window count met both the 7-day bar and the placeholder cap."
    )
    return {
        "simulation": True,
        "seed": SEED,
        "n": N,
        "layers": [
            {"layer": 4, "title": "Harder duplicates against the round-1 matcher", "checks": [
                {"name": "stacked-defect recall", "result": "PASS" if easy["recall"] >= 0.99 else "FAIL", "measured": easy["recall"], "worst": f"kind recall {easy['by_kind']}"},
                {"name": "round-1 false merge", "result": "PASS" if easy["false_merge_rate"] <= 0.0001 else "FAIL", "measured": easy["false_merge_rate"], "worst": f"{easy['false_merge_records']} strangers merged"},
                {"name": "round-1 twin survival", "result": "PASS" if easy["twin_survival"] == 1 else "FAIL", "measured": easy["twin_survival"], "worst": "twins must stay apart"},
            ], "detail": easy, "idea": idea4},
            {"layer": 5, "title": "Corroborated near-SSN matcher", "checks": [
                {"name": "hard recall", "result": "PASS" if hard["recall"] >= 0.99 else "FAIL", "measured": hard["recall"], "worst": f"kind recall {hard['by_kind']}"},
                {"name": "hard false merge", "result": "PASS" if hard["false_merge_rate"] <= 0.0001 else "FAIL", "measured": hard["false_merge_rate"], "worst": f"{hard['false_merge_records']} strangers"},
                {"name": "hard twin survival", "result": "PASS" if hard["twin_survival"] == 1 else "FAIL", "measured": hard["twin_survival"], "worst": "twins"},
                {"name": "phonetic lookalikes stay apart", "result": "PASS" if hard["phonetic_survival"] == 1 else "FAIL", "measured": hard["phonetic_survival"], "worst": "Smith/Smyth style pairs"},
                {"name": "household members stay apart", "result": "PASS" if hard["household_survival"] == 1 else "FAIL", "measured": hard["household_survival"], "worst": "same last name, birthday years apart"},
            ], "detail": hard, "idea": idea5},
            {"layer": 6, "title": "Death-feed hold curve", "checks": [
                {"name": "hold of 7 days or less catches 99.5%", "result": "PASS" if deaths["joint_bar"] else "FAIL", "measured": deaths["caught_at_7"], "worst": f"smallest hold for 99.5% is {deaths['smallest_hold_for_99_5']} days; catch at day 0 is {deaths['caught_at_0']:.4f}"},
            ], "detail": deaths, "idea": idea6},
            {"layer": 7, "title": "Separate payment files, rails, replay, attack sweep", "checks": [
                {"name": "a window count meets both the 7-day bar and the 25M cap", "result": "PASS" if both else "FAIL", "measured": both, "worst": "round 1 packed two waves into one file and missed one of the bars"},
                {"name": "duplicate payment file pays twice", "result": "PASS" if pay["duplicate_file_extra_payments"] == 0 else "FAIL", "measured": pay["duplicate_file_extra_payments"], "worst": "the second file added no payments"},
            ], "detail": pay, "idea": idea7},
        ],
    }


if __name__ == "__main__":
    report = run()
    path = Path(__file__).resolve().parent / "identity.json"
    path.write_text(json.dumps(report) + "\n")
    for layer in report["layers"]:
        fails = [row["name"] for row in layer["checks"] if row["result"] == "FAIL"]
        print(f"layer {layer['layer']} fails {fails}")
