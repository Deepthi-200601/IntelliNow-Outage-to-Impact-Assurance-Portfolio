# IntelliNow — Outage-to-Impact Assurance

**Telecom network outage and customer impact management on ServiceNow**

Developed by **Team IntelliNow, Vignana Bharathi Institute of Technology (VBIT)** during the **ServiceNow HackNow 2026 build phase, in collaboration with Capgemini**.

IntelliNow is a ServiceNow-based telecom operations solution that connects network outage detection, evidence-grounded customer impact validation, verified service restoration and contract-aware SLA assurance in a unified operational workflow.

![IntelliNow network operations overview](demo/screenshots/01-overview-dashboard.png)

## The problem

A telecom network failure can produce multiple alarms, but an alarm alone cannot prove which enterprise customers lost service. Teams also need to distinguish repair completion from actual service recovery and estimate contract-specific SLA exposure without inventing outage durations or automatically approving compensation.

## Our solution

IntelliNow links network alarms, incidents, outages, CMDB relationships, customer-service mapping, evidence validation, field restoration, contract-specific SLA assessment, reviewed AI drafts and management analytics. It separates operational facts, uncertain findings and financial decisions.

### Two differentiators

| Evidence-Grounded Impact Validation | Contract-Aware SLA Assurance |
|---|---|
| Map a network fault to candidate customer-service pairs. | Match verified customer/service outage intervals to approved, applicable contracts. |
| Evaluate current, verified service/primary/backup observations and mapping freshness. | Calculate eligible duration after permitted maintenance exclusions. |
| Classify as Confirmed, Provisional or Unverified, with impact disposition and reasons. | Evaluate each contract's threshold, credit rate and cap; create a reviewable assessment. |
| Do not infer current recovery from an old observation. Preserve verified historical evidence. | Separate potential credits from approved credits; never authorize compensation through calculation alone. |

## Operational lifecycle

Network alarm → correlation and incident → outage → candidate customer impacts → evidence validation and investigation → field restoration → verified customer recovery → contract-aware SLA assessment → reviewed communications and closure.

[Architecture and workflow](docs/architecture.md) · [Data model](docs/data-model.md) · [Evidence validation](docs/evidence-validation.md) · [SLA assurance](docs/sla-assurance.md) · [AI and security](docs/ai-and-security.md)

## Application demonstration

![SLA assessment: 140 eligible minutes, 120-minute threshold and ₹5,000 potential credit](demo/screenshots/02-sla-calculation.png)

![Embedded Virtual Agent: historical restoration and unknown present availability/ETR](demo/screenshots/05-embedded-virtual-agent.png)

The screenshots show the working hackathon prototype using synthetic demonstration data. Internal record references and account avatars are redacted; operational results are unchanged. See [demonstration details](demo/README.md).

## Technical implementation

| Component | Implementation reference |
|---|---|
| Alarm correlation and incident/outage integration | [NetworkAlarmProcessor](src/alarm-correlation/NetworkAlarmProcessor.js) |
| Evidence-grounded assessment | [IntelliNowImpactValidator](src/impact-validation/IntelliNowImpactValidator.js) |
| Contract-specific SLA calculation | [IntelliNowSLACalculator](src/sla-assurance/IntelliNowSLACalculator.js) |
| Authorized known-outage conversation | [Virtual Agent lookup](src/virtual-agent/known-outage-lookup.js) |
| Isolated approval / closure test setup | [ATF setup scripts](testing/atf/) |
| Functional testing and validation | [Validation evidence](testing/validation-evidence.md) |

The repository includes selected implementation scripts, technical documentation, functional test evidence and demonstration screenshots. Instance-specific record identifiers are represented by non-production placeholders.

## Technical leadership — Deepthi Priya Battula

Team lead responsible for architecture, data modelling, CMDB and customer-service relationship design, core alarm and impact logic, both differentiators, security design and ACL coordination, custom Now Assist and Virtual Agent functionality, and technical integration.

Team contributions included workflow automation and field restoration (Tejashwini), unified UI and Virtual Agent frontend (Anjali), analytics and QA (Haindhavi), and supporting team participation (Varshitha).

## Technology

ServiceNow scoped application, CMDB, JavaScript/Glide APIs, Business Rules, Script Includes, Workflow Studio, Event Management, Incident/Major Incident Management, Field Service Management, UI Builder, Platform Analytics, Now Assist, Virtual Agent, ACLs and Automated Test Framework.

## Project scope

Developed and demonstrated in a ServiceNow non-production environment with synthetic telecom data. This repository documents the implementation and contains selected application source scripts; it is not a standalone deployable ServiceNow application package. Licensed platform capabilities and instance-level configuration are required for execution.

[Technical provenance and implementation boundaries](docs/source-recovery.md) · [Functional validation evidence](testing/validation-evidence.md)

## Future development and deployment

If IntelliNow is extended or rebuilt in an authorized environment:

1. Re-establish the scoped application, configuration metadata and licensed ServiceNow dependencies using the [architecture](docs/architecture.md) and [data model](docs/data-model.md). Restore or recreate instance-specific configuration only from verified specifications, without treating the selected scripts as a deployable package.
2. Revalidate alarm correlation, customer-service mapping, fresh evidence handling, verified restoration, maintenance exclusions, contract-specific SLA assessments and approval safeguards in the target instance.
3. Complete and verify the unified AI Assistance action integration. Validate embedded Virtual Agent access, permitted execution context, authorization boundaries and sandbox configuration before broader use; preserve human review of AI drafts and fail-closed access checks.
4. Extend regression and security coverage, and update documentation and demonstration evidence for verified changes. An approved, sanitized demonstration link may be added to the [demonstration documentation](demo/README.md); retain private distribution of original project artifacts.

These are optional extension and deployment considerations, not a claim of additional completed implementation.
