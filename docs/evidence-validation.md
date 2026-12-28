# USP 1 — Evidence-Grounded Impact Validation

Recovered code: [IntelliNowImpactValidator](../src/impact-validation/IntelliNowImpactValidator.js).

## Design

The validator starts with a candidate impact record, resolves outage, service and approved customer-service mapping, checks topology and current evidence, and persists a classification plus rationale. The recovered snapshot includes a ten-minute live evidence window, a thirty-day mapping verification window, and synthetic approved network topology. These were hackathon configuration choices, not universal telecom standards.

Typical evidence types: primary path, backup path, service status, outage start, restoration. Evidence records store a source reference, observation time, verification flag and, where applicable, historical interval timestamps.

Classification is separated from service disposition:

- **Confirmed:** sufficient verified evidence supports the recorded disposition — affected, not affected or restored.
- **Provisional:** the assessment requires review (for example stale, conflicting or missing required current observations).
- **Unverified:** there is not enough validated information to make a confirmed finding.

The original validator snapshot has specific decision branches; the exact final instance revision was not export-verified. A confirmed historical restoration is not proof of current availability.

## Historical freshness test (December 11, 2026 UTC)

- ABC Bank / banking connectivity moved from confirmed/affected to provisional/unknown when required current observations were stale.
- Its verified historical start (2026-12-05 09:35:00 UTC) remained preserved.
- Two separate synthetic restored records retained their verified starts and restoration timestamps.
- A scheduled reassessment job was configured as periodic with five-minute interval; logs in the saved recovery pack show execution. The final scheduled script body was not recovered.

This evidence supports conservative classification and preservation of historical evidence, not real-time availability claims.
