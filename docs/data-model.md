# Data model

The original application scope observed in recovered code is `x_snc_outage_to_0`. Technical table names below are taken from retrieved source scripts or the December 11 user-supplied Virtual Agent script, not invented deployment metadata. The actual dictionary export was not retained.

| Table | Role |
|---|---|
| `x_snc_outage_to_0_network_alarm` | Alarm inputs, correlation, processing result and linked incident/outage |
| `incident` | Native incident record |
| `x_snc_outage_to_0_outage` | Network outage episode, linked CI/incident and network status |
| `cmdb_ci`, `cmdb_rel_ci` | Configuration items and observed dependency relationships |
| `cmdb_ci_service` | Service reference; business services may be subclasses |
| `x_snc_outage_to_0_enterprise_customer` | Synthetic enterprise customer reference |
| `x_snc_outage_to_0_customer_service_mapping` | Approved customer-service association and mapping freshness |
| `x_snc_outage_to_0_customer_impact` | Outage/customer/service candidate, classification, reason and verified historical interval |
| `x_snc_outage_to_0_impact_evidence` | Verified observations with type, result, source reference, observed time and interval boundaries |
| `x_snc_outage_to_0_customer_sla_contract` | Contract coverage, effective dates, threshold, rates, cap and maintenance rules |

The SLA Assessment entity and review/version fields were demonstrated; its full dictionary/technical table name is intentionally not asserted here without an export. Native FSM work orders and tasks were configured and linked during the build.

## Central decisions

- One network incident/outage can link to multiple customer-service impacts.
- Multiple evidence observations support each impact. Evidence is distinct from the final derived assessment.
- Candidate mapping does not mean confirmed service loss.
- Network repair time is not interchangeable with verified customer outage end.
- A contract assessment is derived from a verified customer outage and an applicable customer/service contract; potential credit does not imply approved credit.
