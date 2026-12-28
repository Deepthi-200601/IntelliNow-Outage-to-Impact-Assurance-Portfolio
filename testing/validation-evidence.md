# Historical validation evidence

Source: IntelliNow QA Final Dec12 workbook, December 11 continuation diagnostics, and recorded build-phase demonstration clips. Results are historical and synthetic. This repository has not rerun ServiceNow tests.

| Scenario | Historical result | Evidence/qualification |
|---|---|---|
| Repeated related alarms | Same correlation key, incident and outage reused (EVT-DEMO-018/019) | QA D05-QA015 |
| Replay rejection | Duplicate alarm rejected by Before Insert Business Rule | QA D05-QA014; reported by team |
| Generated candidate impacts | 3/3 initially unverified/unknown; no verified timestamps | QA D05-QA034 |
| USP 1 baseline | 3/3 passed | QA D07-QA043, reported team evidence |
| Extended evidence validation | 5/5 passed | QA D07-QA044, reported team evidence |
| Automatic reassessment lifecycle | 4/4 passed | QA D07-QA045, reported team evidence |
| Time-based freshness | Confirmed affected → provisional unknown, historical timestamps preserved | December 11 final impact check |
| SLA pure calculation | 14/14 synthetic tests; 14/14 regression | QA D07-QA046 and D07-QA062 |
| Contract-specific SLA testing | 8/8 passed on configured synthetic contracts | QA D07-QA048 |
| Incomplete assessment readiness | 3/3 Review Required, credits null | QA D07-QA056 |
| Verified restoration and SLA | Restored demo interval 04:30–06:50 UTC; 8,400 eligible seconds, 140 minutes; breach; INR 5,000 potential credit, pending review | Actual D06 recording and Dec 11 preservation check |
| FSM repair/restore separation | Completed repair does not assert verified customer restoration | QA D07-QA053, D07-QA055 |
| Closure control | Negative/positive isolated ATF tests reported passed | QA D10-QA137/138; broader enforcement not implied |
| AI record actions | Three buttons visible; PIR draft returned with review warning | D07B–D09B actual recording |
| Embedded known-outage lookup | Historical verified restoration shown; current availability and ETR not established | D10 revised original recording, 62s |

## Recovered ATF code

The scripts in [atf/](atf/) are isolated fixture setup snapshots, not complete exported ATF test suites. They depend on project tables, fixture records, evidence integrity rules and assessment manager. Placeholder record IDs must not be used in a live instance.

## Retained uncertainties

No final live retest, complete operational metadata export, production data validation or unrestricted public deployment is claimed. Do not treat screenshots of configuration as test passes. The QA workbook includes pending items and caveats beyond the selected checks above.
