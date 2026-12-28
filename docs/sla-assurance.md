# USP 2 — Contract-Aware SLA Assurance

Recovered code: [IntelliNowSLACalculator](../src/sla-assurance/IntelliNowSLACalculator.js).

The calculator uses verified historical outage inputs, customer/service identity and an applicable contract rather than defaulting all accounts to one threshold.

## Calculation

1. Validate the contract and its effective period, approved coverage/exclusion rules, currency, monthly charge, threshold, rate and optional cap.
2. Require confirmed and verified, non-conflicting evidence with valid start/end timestamps.
3. Establish duration in seconds; clip approved, verified and non-conflicting maintenance intervals to the outage window and merge overlaps to prevent double deduction.
4. Calculate eligible outage duration and compare with the contract threshold.
5. For a breach, calculate potential credit as monthly charge × contractual credit rate / 100, applying the cap if configured. For a valid no-breach result, potential credit is zero. Incomplete or invalid inputs remain Review Required with no calculated credit.
6. Persist a versioned assessment using the assessment manager; a separate authorized review can approve or reject potential compensation. The calculator does not set approved credit.

## Demonstrated synthetic ABC Bank record

| Field | Recorded value |
|---|---:|
| Verified start (UTC) | 2026-12-07 04:30:00 |
| Verified restoration (UTC) | 2026-12-07 06:50:00 |
| Verified and eligible duration | 8,400 seconds / 140 minutes |
| Contract threshold | 120 minutes |
| Monthly charge | INR 100,000 |
| Credit rate | 5% |
| Cap | INR 5,000 |
| SLA outcome | Breached |
| Potential credit | INR 5,000 |
| Review | Pending |
| Approved credit | Not populated |

![Demonstration SLA calculation](../demo/screenshots/02-sla-calculation.png)

![Demonstration pending review](../demo/screenshots/03-sla-review-pending.png)

The QA workbook records 14/14 synthetic calculator tests and 8/8 actual contract test cases using the hackathon's synthetic contract dataset. These are historical results, not a claim of real commercial entitlement.
