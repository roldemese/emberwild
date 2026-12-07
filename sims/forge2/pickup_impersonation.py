"""Day-7 ID pickup, impersonation risk. SIMULATION. Leaf stays 0.

The death table is the one behind the day-7 card number: age 0..364 days since
death, feed lag 30..180, 4.2 percent unbanked, 0.3 percent dead, 99.5 percent
not incarcerated, 245.3 million adult citizens.

No published rate was found for a person presenting someone else's identity at
a benefit window. That rate is UNVERIFIED. The sourced figures below measure
other events. Applying one of them to these deaths is a paper sensitivity, not
a count of window impersonation.
"""
import json
from pathlib import Path

import numpy as np

CITIZENS = 245_300_000
ages = np.arange(365)
lags = np.arange(30, 181)
gap = lags[None, :] - ages[:, None]
still_out = float((gap > 7).mean())
exposed = CITIZENS * 0.042 * 0.003 * 0.995 * still_out

# Sourced inputs. The product column is this paper applying that rate to `exposed`.
rates = [
    {
        "name": "in-person benefit-window impersonation",
        "rate": None,
        "tag": "UNVERIFIED",
        "what": "No published rate found for someone presenting another person's identity at a benefit window.",
        "source": None,
        "applied": False,
    },
    {
        "name": "SSA phone claims with a high probability of fraud, spring 2025",
        "rate": 2 / 110_000,
        "rate_note": "2 claims out of more than 110,000. A Senate letter states 2 of 111,000.",
        "tag": "sourced rate; phone claims, not a window. The product is UNVERIFIED as impersonation.",
        "what": "High-probability fraud among retirement, survivors, and auxiliary claims filed by phone. The same check sent flagged people to an office. It is not a count of in-person pickup.",
        "source": "Nextgov/FCW, 7 May 2025, citing an internal SSA document. https://www.nextgov.com/digital-government/2025/05/doge-went-looking-phone-fraud-ssa-and-found-almost-none/405346/  Senate Finance, 1 July 2025. https://www.finance.senate.gov/ranking-members-news/wyden-warren-gillibrand-and-sanders-demand-answers-on-reckless-rollout-of-ai-tools-at-social-security",
        "applied": True,
    },
    {
        "name": "identified representative-payee misuse",
        "rate": 0.0001,
        "rate_note": "about 0.01 percent of about 5.4 million payees, identified cases only",
        "tag": "sourced rate; detected payee misuse, not a window. The product is UNVERIFIED as impersonation.",
        "what": "A payee using a beneficiary's funds for something other than that person. Identified cases are a floor. The same chapter says SSA's detection methods were not effective. A later reinterview of 76 high-risk cases is not a population rate and is not used here.",
        "source": "National Academies, Improving the Social Security Representative Payee Program, chapter 7, citing SSA administrative records and Fritz Streckewald's 10 May 2001 testimony. https://www.nationalacademies.org/read/11992/chapter/7",
        "applied": True,
    },
    {
        "name": "SSA improper payments, fiscal 2015 through 2022",
        "rate": 0.0084,
        "rate_note": "71.8 billion dollars on 8.6 trillion, 0.84 percent",
        "tag": "sourced rate; overpayments and underpayments, not impersonation. Not applied.",
        "what": "Mostly eligibility, earnings, and living-arrangement errors. Not someone at a window.",
        "source": "SSA OIG semiannual report, April 1 through September 30 2024. https://oig.ssa.gov/~assets/uploads/ssa-oig-semiannual-report-to-congress-fall-2024.pdf",
        "applied": False,
    },
    {
        "name": "SNAP retailer trafficking, 2015 through 2017",
        "rate": 0.016,
        "rate_note": "1.6 percent of benefits, updated estimate. The older method in the same study says 2.0 percent.",
        "tag": "sourced rate; a store exchanging benefits for cash. Not applied.",
        "what": "Retailer trafficking. Not an in-person pickup of another person's payment.",
        "source": "USDA Food and Nutrition Service, The Extent of Trafficking in SNAP: 2015-2017, summary. https://fns-prod.azureedge.us/sites/default/files/resource-files/Trafficking2015-2017-Summary-1.pdf",
        "applied": False,
    },
    {
        "name": "FY2024 representative-payee site reviews that opened a misuse investigation",
        "rate": 55 / 4018,
        "rate_note": "55 new misuse investigations out of 4,018 completed reviews",
        "tag": "sourced review yield, not a population rate. Not applied.",
        "what": "Reviews are periodic and targeted. A yield among reviews is not the chance a stranger collects a payment.",
        "source": "SSA, Annual Report on the Results of Periodic Representative Payee Site Reviews, FY2024. https://www.ssa.gov/legislation/Annual%20Rep%20Payee%20Site%20Review%20Report%20(FY%2024).pdf",
        "applied": False,
    },
]

rows = []
for item in rates:
    product = None if item["rate"] is None or not item["applied"] else exposed * item["rate"]
    rows.append({
        "name": item["name"],
        "rate": item["rate"],
        "rate_note": item.get("rate_note"),
        "tag": item["tag"],
        "what": item["what"],
        "source": item["source"],
        "applied_to_day7_deaths": item["applied"],
        "people_if_applied": product,
    })

report = {
    "item": "pickup-impersonation",
    "simulation": True,
    "leaf": 0,
    "day7_deaths_still_unreported": exposed,
    "median_wait_days": 7,
    "structural": "A dead person is not at the window. With no impersonation, misdirected people are 0 and the living unbanked median wait is 7 days.",
    "in_person_rate": "UNVERIFIED",
    "rows": rows,
}
path = Path(__file__).resolve().parent / "results" / "pickup_impersonation.json"
path.write_text(json.dumps(report) + "\n")
for row in rows:
    people = "not applied" if row["people_if_applied"] is None else f"{row['people_if_applied']:.2f}"
    print(f"{people:>12}  {row['name']}")
