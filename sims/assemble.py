"""Build the SIMULATION results table, CSV, and findings."""
import csv
import json
from pathlib import Path

from charts import write_all

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "sims" / "results"


def load(name):
    return json.loads((RESULTS / name).read_text())


def pct(value):
    return f"{value * 100:.4f}%"


def money(cents):
    return f"${cents / 100:,.2f}"


def judge(ok):
    return "PASS" if ok else "FAIL"


def add(rows, **kwargs):
    rows.append({
        "suite": kwargs.get("suite", ""),
        "name": kwargs.get("name", ""),
        "scale": kwargs.get("scale", ""),
        "schedule": kwargs.get("schedule", ""),
        "return_case": kwargs.get("return_case", ""),
        "guard": kwargs.get("guard", ""),
        "metric": kwargs.get("metric", ""),
        "value": kwargs.get("value", ""),
        "unit": kwargs.get("unit", ""),
        "bar": kwargs.get("bar", ""),
        "result": kwargs.get("result", ""),
        "label": kwargs.get("label", ""),
        "worst_case": kwargs.get("worst_case", ""),
        "seed": kwargs.get("seed", ""),
    })


def official(citizens):
    return next(run for run in citizens["runs"] if run["n"] == citizens["official_n"])


def project(count, citizens_n, scale):
    return count / citizens_n * scale if citizens_n else 0


def main():
    stress = load("stress.json")
    recon = load("reconcile.json")
    citizens = load("citizens.json")
    write_all(stress, citizens, recon)
    rows = []
    seed = citizens["seed"]
    off = official(citizens)
    match = off["payment"]["match"]
    meta = citizens["scales_meta"]
    primary = meta["primary_adult_citizens"]
    margin = meta["primary_margin"]
    package = meta["sensitivity_package_adult_citizens"]
    citizens_n = off["citizens"]
    age_label = citizens["age_band_label"]
    watch = citizens["return_rate_label"]

    recall_ok = match["duplicate_recall"] >= 0.99
    false_ok = match["false_merge_rate"] <= 0.0001 and match["twin_survival"] == 1
    add(rows, suite="pass-bar", name="duplicate-recall", scale=off["n"], metric="duplicate_recall",
        value=match["duplicate_recall"], unit="share", bar=">= 0.99", result=judge(recall_ok),
        label=age_label, worst_case=f"{match['linked_duplicates']} of {match['duplicate_records']} duplicate rows linked",
        seed=seed)
    add(rows, suite="pass-bar", name="false-merge-rate", scale=off["n"], metric="false_merge_rate",
        value=match["false_merge_rate"], unit="share of non-duplicates", bar="<= 0.0001 and twin survival 1",
        result=judge(false_ok), label=age_label,
        worst_case=f"{match['false_merge_records']} non-duplicate rows sat in a cluster with a stranger; twin survival {match['twin_survival']}",
        seed=seed)

    catch_rates = {}
    for schedule, block in off["payment"]["schedules"].items():
        rate = block["nacha_2013"]["guard"]["deceased_caught_rate"]
        catch_rates[schedule] = rate
        add(rows, suite="pass-bar", name="deceased-caught-before-payment", scale=off["n"], schedule=schedule,
            return_case="nacha_2013", guard="feed", metric="deceased_caught_rate", value=rate, unit="share",
            bar=">= 0.995", result=judge(rate >= 0.995), label="death feed lag 30-180 days",
            worst_case=f"Caught {rate:.4%} before payment. A report that lags 30 to 180 days has not arrived for the recent deaths in this schedule.",
            seed=seed)

    cap = citizens["rails"]["window_capacity_payments"]
    for schedule, block in off["payment"]["schedules"].items():
        for case, label in (("nacha_2013", watch), ("nacha_2013_x2", watch + "; 2x sensitivity")):
            guard = block[case]["guard"]
            paid7 = guard["paid_day_7"] / guard["intended"] if guard["intended"] else 0
            mis = guard["misdirected"] / guard["paid"] if guard["paid"] else 0
            open_mis = block[case]["no_guard"]["misdirected"] / block[case]["no_guard"]["paid"] if block[case]["no_guard"]["paid"] else 0
            peak_primary = project(guard["window_peak"], citizens_n, primary)
            peak_package = project(guard["window_peak"], citizens_n, package)
            add(rows, suite="pass-bar", name="paid-within-7-days", scale=primary, schedule=schedule,
                return_case=case, guard="on", metric="paid_within_7", value=paid7, unit="share of intended",
                bar=">= 0.95", result=judge(paid7 >= 0.95), label=label,
                worst_case=f"day1 {guard['paid_day_1']}, day7 {guard['paid_day_7']}, day30 {guard['paid_day_30']}, intended {guard['intended']}",
                seed=seed)
            add(rows, suite="pass-bar", name="misdirected", scale=primary, schedule=schedule,
                return_case=case, guard="on", metric="misdirected_share", value=mis, unit="share of payments sent",
                bar="< 0.001", result=judge(mis < 0.001), label=label,
                worst_case=f"{guard['misdirected']} misdirected payments of {guard['paid']} sent, guard on",
                seed=seed)
            add(rows, suite="finding", name="misdirected-without-guard", scale=primary, schedule=schedule,
                return_case=case, guard="off", metric="misdirected_share", value=open_mis, unit="share of payments sent",
                bar="comparison", result="", label=label,
                worst_case=f"{block[case]['no_guard']['misdirected']} misdirected of {block[case]['no_guard']['paid']} with the change-delay guard off",
                seed=seed)
            add(rows, suite="pass-bar", name="window-capacity", scale=primary, schedule=schedule,
                return_case=case, metric="peak_window_payments", value=round(peak_primary), unit="payments",
                bar=f"<= {cap}", result=judge(peak_primary <= cap), label=citizens["rails"]["window_capacity_label"],
                worst_case=f"Peak file at 245.3M is {peak_primary:,.0f}. At the 236M package scale it is {peak_package:,.0f}. Cap is an UNVERIFIED placeholder.",
                seed=seed)
            ach_rate = guard["ach_returns"] / guard["ach_attempts"] if guard["ach_attempts"] else 0
            all_rail = guard["ach_returns"] / guard["paid"] if guard["paid"] else 0
            add(rows, suite="calibration", name="ach-return-rate", scale=off["n"], schedule=schedule,
                return_case=case, metric="ach_return_rate", value=ach_rate, unit="share of ACH attempts",
                bar="WATCH not a pass bar", result="WATCH", label=label,
                worst_case="Applied rates are the 2013 Nacha debit averages. R01 is not applied. The per-code split is an even allocation of those averages.",
                seed=seed)
            add(rows, suite="calibration", name="all-rail-return-rate", scale=off["n"], schedule=schedule,
                return_case=case, metric="returns_over_payments", value=all_rail, unit="share of payments",
                bar="reference 0.0037", result="reference",
                label="FY2023 Fiscal Service all-rails reference, about 0.37 percent (5.2M of 1.4B). Not an ACH rate and not the calibration.",
                worst_case="There is no published ACH-only rate in that Fiscal Service figure.",
                seed=seed)

    add(rows, suite="pass-bar", name="reconciliation-drift", scale="25-year", metric="max_drift_thousandths",
        value=recon["maxDrift"], unit="thousandths", bar="0",
        result=judge(recon["result"] == "PASS" and recon["maxDrift"] == 0 and recon["hashReplayed"]),
        label="SIMULATION",
        worst_case=f"Max rebuild drift {recon['maxDrift']}. Minted {recon['mintedLeaf']} Leaf, spent out {recon['spentLeaf']} Leaf, in realm {recon['realmLeaf']} Leaf.",
        seed=recon["seed"])
    drill = recon["faultDrill"]
    add(rows, suite="pass-bar", name="stop-on-break-no-autofix", scale="fault-drill", metric="auto_fix_entries",
        value=drill["autoFixEntries"], unit="entries", bar="stop and write 0 repairs",
        result=judge(drill["result"] == "PASS" and drill["stopped"] and drill["autoFixEntries"] == 0),
        label="SIMULATION", worst_case=drill["worstCase"], seed=recon["seed"])

    bang = off["payment"]["schedules"]["big_bang"]["nacha_2013"]["guard"]
    unbanked = bang["unbanked_intended"]
    for scale, scale_name in ((primary, "245.3M"), (package, "236M"), (primary - margin, "245.14M"), (primary + margin, "245.46M")):
        people = project(unbanked, citizens_n, scale)
        add(rows, suite="finding", name="ach-only-unbanked-unpaid", scale=scale_name, schedule="ach-only",
            metric="unpaid_people", value=round(people), unit="adult citizens",
            bar="finding only", result="", label="FDIC 2023 unbanked 4.2 percent of households, applied to persons",
            worst_case=f"Sample unbanked-and-intended {unbanked}. They have no account, so an ACH-only file cannot pay them. No card or check was added to fix it.",
            seed=seed)
        add(rows, suite="finding", name="ach-only-unbanked-dollars", scale=scale_name, schedule="ach-only",
            metric="unpaid_cents", value=round(people * 50000), unit="cents",
            bar="finding only", result="", label="FDIC 2023",
            worst_case="Underbanked people still have an account in this model, so they are not in this unpaid count.",
            seed=seed)

    rec = bang["reclamation"]
    for scale, scale_name in ((primary, "245.3M"), (package, "236M")):
        factor = scale / citizens_n if citizens_n else 0
        add(rows, suite="finding", name="recovery-without-31cfr210", scale=scale_name, schedule="big_bang",
            metric="recovered_cents", value=round(rec["without_31cfr210_cents"] * factor), unit="cents",
            bar="finding only", result="", label="no reclamation notice; spontaneous bank returns only; UNVERIFIED 10 percent of settled post-death ACH",
            worst_case="Cards and cashed checks are not reclaimed. The original payment stays misdirected. Nothing is auto-fixed.",
            seed=seed)
        add(rows, suite="finding", name="recovery-with-31cfr210-upper", scale=scale_name, schedule="big_bang",
            metric="recovered_cents", value=round(rec["with_31cfr210_upper_cents"] * factor), unit="cents",
            bar="finding only", result="", label="31 CFR 210 reclamation, full remaining ACH balance",
            worst_case="Upper bound if every unrecovered post-death ACH dollar is still in the account when the notice arrives.",
            seed=seed)
        add(rows, suite="finding", name="recovery-with-31cfr210-lower", scale=scale_name, schedule="big_bang",
            metric="recovered_cents", value=round(rec["with_31cfr210_lower_cents"] * factor), unit="cents",
            bar="finding only", result="", label="31 CFR 210.10 limited liability, account empty",
            worst_case="Lower bound if the bank had no knowledge and the account is empty. Recovery collapses to the spontaneous returns.",
            seed=seed)
        add(rows, suite="finding", name="recovery-with-31cfr210-point", scale=scale_name, schedule="big_bang",
            metric="recovered_cents", value=round(rec["with_31cfr210_point_cents"] * factor), unit="cents",
            bar="finding only", result="", label="UNVERIFIED 50 percent of remaining ACH still in the account",
            worst_case="Placeholder between the empty-account bound and the full-balance bound. Not a published recovery rate.",
            seed=seed)

    for run in stress["runs"]:
        end = run["end"]
        add(rows, suite="leaf-stress", name=run["scenario"], scale=f"{stress['years']} years",
            metric="supply_leaf", value=end["supplyLeaf"], unit="Leaf", result=judge(run["breaks"] == 0 and run["hashReplayed"] and run["gapLeaf"] == 0),
            bar="hash replay and zero supply gap", label="SIMULATION",
            worst_case=f"gini beings {end['giniBeings']}, top10 {end['top10']}, top1 {end['top1']}, frozen {end['frozenLeaf']}, border {end['borderLeaf']}, burn {end['burnLeaf']}",
            seed=stress["seed"])
        add(rows, suite="leaf-stress", name=run["scenario"], scale=f"{stress['years']} years",
            metric="gini_beings", value=end["giniBeings"], unit="gini", result="", bar="", label="SIMULATION",
            worst_case=f"seat gini {end['giniSeats']}", seed=stress["seed"])
        add(rows, suite="leaf-stress", name=run["scenario"], scale=f"{stress['years']} years",
            metric="top10_share", value=end["top10"], unit="share of being-held Leaf", result="", bar="", label="SIMULATION",
            worst_case=f"top1 {end['top1']}", seed=stress["seed"])

    sybil = next(run for run in stress["runs"] if run["scenario"] == "sybils")
    border = next(run for run in stress["runs"] if run["scenario"] == "colluding-stewards")
    frozen = next(run for run in stress["runs"] if run["scenario"] == "dispute-spammers")
    for probe in stress["invariants"]:
        worst = probe["worstCase"]
        if probe["invariant"] == "One being holds one seat":
            worst = f"Four beings take all 142 open seats in year 2. At year {stress['years']}, top-1 share is {sybil['end']['top1']} and top-10 share is {sybil['end']['top10']}."
        if "border" in probe["invariant"].lower() or probe["invariant"].startswith("Steward spend cannot"):
            worst = worst + f" On the colluding-steward run the border holds {border['end']['borderLeaf']} Leaf of {border['end']['supplyLeaf']}."
        if probe["invariant"].startswith("A dispute freezes"):
            worst = worst + f" Dispute spam froze {frozen['end']['frozenLeaf']} Leaf of {frozen['end']['supplyLeaf']} by year {stress['years']}. Burn stayed {frozen['end']['burnLeaf']}."
        add(rows, suite="invariant", name=probe["invariant"], metric="result", value=probe["result"],
            unit="", result=probe["result"], bar="", label="SIMULATION",
            worst_case=f"{worst} Measured: {probe['measured']}", seed=stress["seed"])

    for run in citizens["runs"]:
        add(rows, suite="scale", name="sample", scale=run["n"], metric="duplicate_recall",
            value=run["payment"]["match"]["duplicate_recall"], unit="share", result=judge(run["payment"]["match"]["duplicate_recall"] >= 0.99),
            bar=">= 0.99", label=age_label, worst_case=f"false merge {run['payment']['match']['false_merge_rate']}", seed=seed)
        add(rows, suite="scale", name="age-max-abs-error", scale=run["n"], metric="age_max_abs_error",
            value=run.get("age_max_abs_error", ""), unit="share", result="", bar="",
            label=age_label, worst_case="State-weighted B01001 draw versus the United States row.", seed=seed)

    add(rows, suite="seat-roll", name="today", scale=150, metric="held", value=8, unit="seats",
        result="", bar="", label="content/seats.json", worst_case="142 seats are open. This row is the town roll, not the U.S. adult draw.", seed=seed)

    RESULTS.mkdir(parents=True, exist_ok=True)
    with (RESULTS / "results.csv").open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    lines = [
        "# SIMULATION results",
        "",
        "Paper only. No wallets, no chain, no dollars in motion, no real person, no real SSN.",
        "",
        f"Seeds: Leaf stress `{stress['seed']}`, reconciliation `{recon['seed']}`, citizens `{seed}`.",
        "",
        "## Labels",
        "",
        f"- Age bands: **{age_label}**. The UNVERIFIED tag is cleared. Rounded national shares are 11.7%, 25–34 17.3%, 35–44 17.2%, 45–54 15.3%, 55–64 15.6%, 65+ 22.9%. The generator uses each state's adult counts.",
        f"- Resident adults in that table: **{meta['resident_adults_b01001']:,}**. This is not the citizen total.",
        f"- Scale: **{primary/1e6:.1f}M** (±{margin/1e6:.2f}M) U.S. citizens aged 18+, ACS 2024 1-year B29001. Package sensitivity: **{package/1e6:.1f}M**. CVAP 2020–2024 5-year, noted only: **{meta['cvap_5yr_2020_2024']/1e6:.1f}M**.",
        "- ACH calibration: **WATCH (dated 2013 baseline)**. Unauthorized debit average 0.03%. Administrative account-data average 0.33% (R02, R03, R04). Overall debit average 1.42% is reported and not applied, because it is dominated by R01 and R01 does not apply to this credit.",
        "- Sensitivity: every applied Nacha rate is also run at **2x**.",
        "- A January 2026 article's 0.05% unauthorized average is noted and not used.",
        "- Fiscal Service FY2023 reference: about **0.37%** returned across all rails (5.2 million of 1.4 billion). There is no ACH-only rate in that figure.",
        "",
        "## Pass bars",
        "",
        "| Check | Measured | Bar | Result |",
        "| --- | ---: | --- | --- |",
    ]
    for row in rows:
        if row["suite"] != "pass-bar":
            continue
        if row["name"] in ("paid-within-7-days", "misdirected", "window-capacity", "deceased-caught-before-payment") and row["return_case"] not in ("", "nacha_2013"):
            continue
        measured = row["value"]
        if isinstance(measured, float):
            measured = f"{measured:.6g}"
        lines.append(f"| {row['name']} {row['schedule']} {row['return_case']} | {measured} | {row['bar']} | {row['result']} |")

    lines += ["", "## Leaf stress", "",
              "| Scenario | Supply | Being Gini | Top 10 | Top 1 | Frozen | Border | Burn | Breaks |",
              "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"]
    for run in stress["runs"]:
        end = run["end"]
        lines.append(
            f"| {run['scenario']} | {end['supplyLeaf']} | {end['giniBeings']} | {end['top10']} | {end['top1']} | {end['frozenLeaf']} | {end['borderLeaf']} | {end['burnLeaf']} | {run['breaks']} |"
        )
    lines += [
        "",
        f"Honest slow year 10 supply {stress['publishedCheck']['y10']} Leaf (published 862.5). Year 50 {stress['publishedCheck']['y50']} Leaf (published 4812.5). Result: {stress['publishedCheck']['result']}.",
        "",
        "## 25-year reconciliation",
        "",
        f"Result **{recon['result']}**. Max drift {recon['maxDrift']}. Hash replay {recon['hashReplayed']}. Entries {recon['entries']}. Minted {recon['mintedLeaf']} Leaf. Spent out of realm {recon['spentLeaf']} Leaf. In realm {recon['realmLeaf']} Leaf. Held seats at the end {recon['heldEnd']}. Protected estates {recon['protectedEnd']}. Rejected attempts {recon['rejected']}. Missed nights detected {recon['missedDetected']}. Auto-fix entries {recon['autoFixEntries']}.",
        "",
        f"Fault drill: **{drill['result']}**. Stopped: {drill['stopped']}. Repair entries: {drill['autoFixEntries']}.",
        "",
        "## Payment rail",
        "",
        "Intended payees are living adult citizens who are not incarcerated, not duplicate copies, not synthetic identities, and not citizenship mismatches. A lagged death the feed has already reported is not paid. A lagged death the feed has not reported is paid and counted as misdirected.",
        "",
        "| Schedule | Case | Paid by day 7 | Misdirected, guard on | Misdirected, guard off | ACH return rate | Peak window at 245.3M |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for schedule, block in off["payment"]["schedules"].items():
        for case in ("nacha_2013", "nacha_2013_x2"):
            guard = block[case]["guard"]
            paid7 = guard["paid_day_7"] / guard["intended"]
            mis = guard["misdirected"] / guard["paid"]
            open_mis = block[case]["no_guard"]["misdirected"] / block[case]["no_guard"]["paid"]
            ach = guard["ach_returns"] / guard["ach_attempts"] if guard["ach_attempts"] else 0
            peak = project(guard["window_peak"], citizens_n, primary)
            lines.append(f"| {schedule} | {case} | {pct(paid7)} | {pct(mis)} | {pct(open_mis)} | {pct(ach)} | {peak:,.0f} |")
    lines += [
        "",
        f"Sample {off['n']:,}. Citizens in the sample {citizens_n:,}. Age-band max absolute error versus the B01001 United States row: {off.get('age_max_abs_error')}.",
        "",
        "Charts: `sims/results/charts/`.",
        "",
    ]
    (RESULTS / "results.md").write_text("\n".join(lines) + "\n")

    failed = [row for row in rows if row["result"] == "FAIL"]
    findings = [
        "# SIMULATION findings",
        "",
        "Each line is a rule the runs actually tried. PASS means the worst case still held. FAIL means it did not. Nothing in a FAIL was auto-fixed.",
        "",
        "Age bands are sourced from ACS 2024 1-year table B01001. They are not an UNVERIFIED placeholder. ACH return rates stay **WATCH (dated 2013 baseline)**, including the 2x sensitivity. The Fiscal Service 0.37% FY2023 all-rails figure is a reference, not the calibration.",
        "",
        "## Invariants",
        "",
        "| Invariant | Result | Worst case |",
        "| --- | --- | --- |",
    ]
    for row in rows:
        if row["suite"] not in ("invariant", "pass-bar"):
            continue
        if row["suite"] == "pass-bar" and row["return_case"] == "nacha_2013_x2":
            continue
        findings.append(f"| {row['name']} {row['schedule']} | {row['result']} | {row['worst_case']} |")
    findings += [
        "",
        "## What failed",
        "",
    ]
    if not failed:
        findings.append("No measured bar or invariant failed.")
    else:
        for row in failed:
            findings.append(f"- **{row['result']}** {row['name']} {row['schedule']} {row['return_case']}: {row['worst_case']}")
    findings += [
        "",
        "## Change-delay guard",
        "",
        f"Big-bang, 2013 rates, guard on: misdirected {bang['misdirected'] / bang['paid']:.4%} of payments sent. Guard off: {bang and off['payment']['schedules']['big_bang']['nacha_2013']['no_guard']['misdirected'] / off['payment']['schedules']['big_bang']['nacha_2013']['no_guard']['paid']:.4%}. The 0.1% bar holds with the guard and fails without it. Doubling the Nacha rates does not move that split. It does move the ACH return rate from {bang['ach_returns'] / bang['ach_attempts']:.4%} to {off['payment']['schedules']['big_bang']['nacha_2013_x2']['guard']['ach_returns'] / off['payment']['schedules']['big_bang']['nacha_2013_x2']['guard']['ach_attempts']:.4%}. Both rates are WATCH (dated 2013 baseline).",
        "",
        "## ACH-only unbanked",
        "",
        f"FDIC 2023: 4.2% of households are unbanked and 14.2% are underbanked. The draw applies those household rates to synthetic persons. Underbanked people still have an account, so ACH can pay them. Unbanked people cannot.",
        "",
        f"On the {off['n']:,} draw, {unbanked:,} intended payees are unbanked. An ACH-only file leaves them unpaid. Scaled to 245.3M adult citizens that is about {project(unbanked, citizens_n, primary):,.0f} people and {money(project(unbanked, citizens_n, primary) * 50000)}. At the 236M package scale it is about {project(unbanked, citizens_n, package):,.0f} people. This is a finding. The run did not add a rail to hide it.",
        "",
        "## Post-death recovery and 31 CFR 210",
        "",
        "31 CFR Part 210 lets a federal paying agency reclaim certain ACH payments after death. For benefit payments, 31 CFR 210.10 limits the bank's liability, when it did not know about the death, to the amount still in the account. Prepaid cards and cashed checks are outside that ACH reclamation in this model.",
        "",
        f"Big-bang, 2013 rates, sample: spontaneous recovery {money(rec['without_31cfr210_cents'])}. With reclamation, empty-account bound {money(rec['with_31cfr210_lower_cents'])}. Placeholder 50% of the remaining ACH still on deposit {money(rec['with_31cfr210_point_cents'])} (UNVERIFIED). Full remaining ACH {money(rec['with_31cfr210_upper_cents'])}.",
        "",
        f"The same ratios scaled to 245.3M: without {money(rec['without_31cfr210_cents'] * primary / citizens_n)}; full ACH bound {money(rec['with_31cfr210_upper_cents'] * primary / citizens_n)}. The payment row is not rewritten. Recovery is not an auto-fix.",
        "",
        "## Recommendations for Auto",
        "",
        "- Reject `stewardSpend` unless the units are positive and the seat's liquid balance covers them. The engine currently posts an overdraft and a negative spend.",
        "- Reject a steward spend on an open seat. A null town name currently matches a null census name, so unclaimed mint can be drained to `border:steward-spend`.",
        "- Make request ids unique.",
        "- Seal `frozen:` accounts. `transfer()` can thaw a dispute. `freeze()` itself does not burn, and the spam run kept retirement at 0.",
        "- Do not leave a raw `post()` into `RETIREMENT` or a raw `mint()` on the public surface. The schedule runner is clean. The functions are not.",
        "- Keep upkeep on `keep:upkeep`. `transfer()` can move it.",
        "- Give the paper reserve book a real posting rule: 1:1, never lent, never mixed with the Leaf book or the census. Appending `lent: true` currently succeeds.",
        "- Decide the leaver rule in one place. `leaf_rules.json` and `exitSeat` move Leaf onto a carried account. Jimmy's 25-year spec leaves it in the protected estate. The stress run followed the code. The reconciliation run followed Jimmy. Both kept retirement at 0.",
        "- Bind a dispute escrow to the town name, not only `frozen:seat:N`. After `exitSeat` the seat number can be opened again while the escrow still uses that number.",
        "- One being, one seat is not enforced. Four sybils holding the 142 open seats is the concentration worst case.",
        "- A 25% skim every year lets colluding stewards park almost all held Leaf on the border without breaking double-entry. Add a second role and a period cap if that is not the intent.",
        "- The death-feed lag of 30 to 180 days does not meet a 99.5% pre-payment catch rate when authorization is immediate. Do not paper over that with a correcting entry.",
        "- Keep a prepaid card and a paper check. ACH-only drops the unbanked.",
        "- Stage the national file. A single window at 245.3M exceeds the stated placeholder cap. The cap is UNVERIFIED and must be replaced with a Fiscal Service figure before anyone treats a PASS as real.",
        "",
    ]
    (RESULTS / "findings.md").write_text("\n".join(findings) + "\n")
    print("SIMULATION wrote results.md, results.csv, findings.md, charts")


if __name__ == "__main__":
    main()
