# Public figures used by Forge III

SIMULATION. These are readings, not a proclamation. Retrieved 2026-11-10. Nothing was posted, and no key was created.

## Daily Treasury Statement

Fiscal Data API, dataset `operating_cash_balance`, no API key.

`https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance`

The extract in `tga.csv` is every published day from 2022-04-18 through 2026-11-06 (1,143 days). A request for days on or after 2008-01-01 returned this same span. March 2020 is not in the extract, so it is not replayed.

Figures are millions of dollars, the API format `$1,000,000`. The closing balance is the `open_today_bal` field on the row named `Treasury General Account (TGA) Closing Balance`. On that row `close_today_bal` is null. The identity used here is opening + deposits − withdrawals = closing, with deposits from `Total TGA Deposits (Table II)` and withdrawals from `Total TGA Withdrawals (Table II) (-)`.

## Consumer Expenditure Survey, 2025

Bureau of Labor Statistics news release USDL-26-1619, 29 October 2026, Consumer Expenditures—2025.

`https://www.bls.gov/news.release/cesan.nr0.htm`

Quintiles of income before taxes, average income and average annual expenditures, and the published lower bounds of the second through highest quintiles. Food at home for all consumer units is from the same release. The rented-dwellings line in that release is an average across all consumer units, owners included, so it is not used as a rent.

## Social Security

National average wage index and the tabulated average wage for 2025, from `https://www.ssa.gov/oact/cola/AWI.html`.

SSI federal payment standards for 2026, from `https://www.ssa.gov/oact/cola/SSIamts.html`. Individual $994, couple $1,491.

## Already in the room, not re-estimated

Adult citizens 245.3 million and the $500 eligibility sentence are the Forge II citizen config (ACS 2024 B29001 pin, and the simulation policy). This forge does not redraw that census. Defect rates marked UNVERIFIED there stay marked UNVERIFIED here. FDIC 2023 unbanked 4.2 percent is the household rate cited in that config.
