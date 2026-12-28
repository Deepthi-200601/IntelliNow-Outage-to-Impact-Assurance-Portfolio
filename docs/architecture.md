# Architecture and workflow

The prototype uses ServiceNow as its operational system of record and separates detection, evidence evaluation, recovery and financial review. This conceptual diagram reflects the architecture implemented and demonstrated; it is not an exported Flow Designer graph.

```mermaid
flowchart TD
    A[Simulated NMS alarms / native alerts] --> B[Alarm correlation and incident association]
    B --> C[Incident + outage]
    C --> D[CMDB and approved customer-service mapping]
    D --> E[Candidate customer impact records]
    E --> F[Evidence validator]
    G[Impact evidence: primary path, backup path, service status, historical timestamps] --> F
    F --> H{Assessment}
    H -->|Missing, stale or conflicting| I[Validation task / provisional or unverified]
    I --> G
    H -->|Confirmed affected| J[Field restoration and verified service recovery]
    J --> G
    H -->|Confirmed restored, verified interval| K[Contract-aware SLA calculation]
    L[Approved enterprise SLA contract and permitted maintenance] --> K
    K --> M[Versioned assessment and human review]
    C --> N[Reviewed outage, ETR and PIR drafts]
    F --> N
    F --> O[Authorized Virtual Agent lookup]
    M --> P[Operational analytics]
    C --> P
    F --> P
    J --> P
```

## Layer responsibilities

- **Network and event layer:** stores incoming alarms; reuses active fault episodes for matching repeated alerts; links incident and outage. An UP observation is not itself a restoration declaration.
- **Relationship layer:** CMDB dependencies and customer-service mappings identify candidates, not automatically confirmed affected customers.
- **Evidence layer:** the validator handles mapping freshness, evidence age, conflicting observations, verification state and historical outage timestamps. A scheduled reassessment handles time-dependent staleness.
- **Operations layer:** validation tasks and FSM repair activity coordinate follow-up. Verified service recovery remains a distinct step from work-order completion.
- **SLA layer:** validates contract eligibility and the complete outage interval, excludes permitted maintenance, calculates potential credits, and routes to review. Version history preserves assessments when evidence changes.
- **Experience and AI layer:** unified NOC UI, analytics, native incident summarization, custom draft-generation subflows, and restricted known-outage conversation.

## Scope boundaries

The initial build used synthetic telecom topology and data, not live carrier telemetry. No automated customer notification or financial approval is claimed. TNI/TSOM and external network integrations are not asserted to be installed or operational. Native licensed features must be configured separately on a new instance.
