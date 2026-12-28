var IntelliNowImpactValidator = Class.create();
IntelliNowImpactValidator.prototype = {

    initialize: function() {

        this.prefix = 'x_snc_outage_to_0_';
        this.liveAge = 10 * 60 * 1000;
        this.mappingAge = 30 * 24 * 60 * 60 * 1000;

        // Approved synthetic network topology
        this.primaryCIs = {
            '00000000000000000000000000000004': true,
            '00000000000000000000000000000005': true,
            '00000000000000000000000000000006': true
        };

        this.backupCI =
            '00000000000000000000000000000007';
    },

    evaluate: function(impactId) {

        var now = new GlideDateTime();

        var r = {
            success: false,
            impact_sys_id: impactId,
            validation_status: 'unverified',
            impact_status: 'unknown',
            reason_code: '',
            reason: '',
            validation_required: true,
            evidence_ids: [],
            rejected_evidence_ids: [],
            verified_outage_start: '',
            verified_restoration_time: '',
            evaluated_at: now.getValue(),
            error: ''
        };

        try {

            var impact = new GlideRecord(
                this.prefix + 'customer_impact'
            );

            if (!/^[0-9a-f]{32}$/i.test(String(impactId)) ||
                !impact.get(impactId)) {

                r.error = 'Invalid Customer Impact';
                return r;
            }

            var customer = impact.getValue('customer');
            var service = impact.getValue('service');

            var outage = new GlideRecord(
                this.prefix + 'outage'
            );

            if (!outage.get(impact.getValue('outage'))) {
                return this._save(impact, r,
                    'unverified', 'unknown',
                    'invalid_outage',
                    'Linked Outage is unavailable.');
            }

            var ci = outage.getValue('network_ci');

            // 1. Verify dependency and customer mapping
            var traversal = new IntelliNowCMDBTraversal();
            var discovery = traversal.findCandidates(ci);

            if (!discovery.success) {
                throw new Error(discovery.error);
            }

            var matched = false;

            for (var i = 0; i < discovery.candidates.length; i++) {

                var c = discovery.candidates[i];

                if (c.customer_sys_id === customer &&
                    c.service_sys_id === service) {

                    matched = true;
                    break;
                }
            }

            if (!matched) {
                return this._save(impact, r,
                    'unverified', 'unknown',
                    'invalid_mapping',
                    'Customer-service dependency not verified.');
            }

            var mapping = new GlideRecord(
                this.prefix + 'customer_service_mapping'
            );

            mapping.addQuery('customer', customer);
            mapping.addQuery('service', service);
            mapping.addQuery('active', true);
            mapping.setLimit(2);
            mapping.query();

            if (!mapping.next()) {
                return this._save(impact, r,
                    'unverified', 'unknown',
                    'missing_mapping',
                    'Active mapping is unavailable.');
            }

            var mappingTime = this._ms(
                mapping.getValue('last_verified')
            );

            if (mapping.next()) {
                return this._save(impact, r,
                    'unverified', 'unknown',
                    'ambiguous_mapping',
                    'Multiple active mappings exist.');
            }

            // 2. Check supported primary-path topology
            if (!this.primaryCIs[ci]) {
                return this._save(impact, r,
                    'provisional', 'unknown',
                    'topology_review',
                    'Fault topology requires additional review.');
            }

            var backup = new GlideRecord('cmdb_rel_ci');
            backup.addQuery('parent', service);
            backup.addQuery('child', this.backupCI);
            backup.addQuery('type.name', 'Depends on::Used by');
            backup.setLimit(1);
            backup.query();

            var hasBackup = backup.next();

            // 3. Retrieve evidence
            var live = {};
            var starts = {};
            var ends = {};

            var trustedCount = 0;
            var staleCount = 0;
            var rejected = false;
            var historicalRejected = false;
            var latestServiceObservation = null;
            var evidenceCount = 0;
            var nowMs = Number(now.getNumericValue());

            var ev = new GlideRecord(
                this.prefix + 'impact_evidence'
            );

            ev.addQuery('customer_impact', impactId);
            ev.setLimit(101);
            ev.query();

            while (ev.next()) {

                evidenceCount++;

                if (evidenceCount > 100) {
                    return this._save(impact, r,
                        'provisional', 'unknown',
                        'evidence_limit',
                        'Evidence review limit exceeded.');
                }

                var type = ev.getValue('evidence_type');
                var value = ev.getValue('observation_result');
                var observed = this._ms(
                    ev.getValue('observed_at')
                );

                var id = ev.getUniqueValue();
                var verified = ev.getValue('verified');

                // Maintenance evidence belongs to USP 2
                if (type === 'maintenance_exclusion')
                    continue;

                if (verified !== '1' && verified !== 'true')
                    continue;

                // 4. Verify evidence source identity
                var expectedTarget = service;

                if (type === 'primary_path') {
                    expectedTarget = ci;
                }

                if (type === 'backup_path' && hasBackup) {
                    expectedTarget = this.backupCI;
                }

                var source = String(
                    ev.getValue('source_reference') || ''
                ).split('|');

                var validSource =
                    source.length === 4 &&
                    source[0] === 'SIM' &&
                    source[1] === impactId &&
                    source[2] === expectedTarget &&
                    source[3] !== '';

                if (!validSource ||
                    observed === null ||
                    observed > nowMs) {

                    rejected = true;

                    if (type === 'outage_start' ||
                        type === 'restoration') {

                        historicalRejected = true;
                    }

                    r.rejected_evidence_ids.push(id);
                    continue;
                }

                // 5. Retain explicit historical timestamps
                if (type === 'outage_start' ||
                    type === 'restoration') {

                    var timeField =
                        type === 'outage_start' ?
                        'interval_start' :
                        'interval_end';

                    var expectedValue =
                        type === 'outage_start' ?
                        'down' : 'up';

                    var timestamp = ev.getValue(timeField);
                    var ms = this._ms(timestamp);

                    if (value !== expectedValue ||
                        ms === null || ms > observed) {

                        rejected = true;
                        historicalRejected = true;
                        r.rejected_evidence_ids.push(id);
                        continue;
                    }

                    if (type === 'outage_start')
                        starts[timestamp] = true;
                    else
                        ends[timestamp] = true;

                    trustedCount++;
                    r.evidence_ids.push(id);
                    continue;
                }

                // 6. Evaluate current service and path evidence
                if (type !== 'primary_path' &&
                    type !== 'service_status' &&
                    type !== 'backup_path') {

                    rejected = true;
                    r.rejected_evidence_ids.push(id);
                    continue;
                }

                var validValue =
                    value === 'up' || value === 'down';

                if (type === 'backup_path') {
                    validValue = hasBackup ?
                        validValue :
                        value === 'not_applicable';
                }

                if (!validValue) {
                    rejected = true;
                    r.rejected_evidence_ids.push(id);
                    continue;
                }

                trustedCount++;
                r.evidence_ids.push(id);

                if (nowMs - observed > this.liveAge) {
                    staleCount++;
                    continue;
                }

                if (!live[type])
                    live[type] = {};

                live[type][value] = true;

                if (type === 'service_status') {

                    if (latestServiceObservation === null ||
                        observed > latestServiceObservation) {

                        latestServiceObservation = observed;
                    }
                }
            }

            // 7. Check historical evidence consistency

            if (historicalRejected) {

                return this._save(
                    impact, r,
                    trustedCount === 0 ?
                    'unverified' : 'provisional',
                    'unknown',
                    'historical_conflict',
                    'Invalid historical evidence requires review.'
                );
            }

            var startValues = Object.keys(starts);
            var endValues = Object.keys(ends);

            if (startValues.length > 1 ||
                endValues.length > 1 ||
                (endValues.length === 1 &&
                    startValues.length !== 1) ||
                (startValues.length === 1 &&
                    endValues.length === 1 &&
                    this._ms(endValues[0]) <
                    this._ms(startValues[0]))) {

                return this._save(impact, r,
                    'provisional', 'unknown',
                    'historical_conflict',
                    'Historical outage timestamps require review.');
            }

            if (startValues.length === 1)
                r.verified_outage_start = startValues[0];

            if (endValues.length === 1)
                r.verified_restoration_time = endValues[0];

            // 8. Apply validation decision rules
            if (trustedCount === 0) {

                return this._save(impact, r,
                    'unverified', 'unknown',
                    'missing_evidence',
                    'No trustworthy customer-service evidence.');
            }

            if (rejected) {

                return this._save(impact, r,
                    'provisional', 'unknown',
                    'invalid_evidence',
                    'Evidence identity or observation is invalid.');
            }

            if (mappingTime === null ||
                mappingTime > nowMs ||
                nowMs - mappingTime > this.mappingAge) {

                return this._save(impact, r,
                    'provisional', 'unknown',
                    'mapping_stale',
                    'Mapping verification is missing or stale.');
            }

            var types = [
                'primary_path',
                'service_status',
                'backup_path'
            ];

            for (var j = 0; j < types.length; j++) {

                if (live[types[j]] &&
                    Object.keys(live[types[j]]).length > 1) {

                    return this._save(impact, r,
                        'provisional', 'unknown',
                        'conflicting_evidence',
                        'Conflicting current observations exist.');
                }
            }

            for (var k = 0; k < types.length; k++) {

                if (!live[types[k]]) {

                    return this._save(impact, r,
                        'provisional', 'unknown',
                        staleCount > 0 ?
                        'stale_evidence' :
                        'incomplete_evidence',
                        'Required current observations are missing.');
                }
            }

            var primary =
                Object.keys(live.primary_path)[0];

            var serviceState =
                Object.keys(live.service_status)[0];

            var backupState =
                Object.keys(live.backup_path)[0];

            // Current evidence must support the historical timeline

            if (
                (r.verified_outage_start &&
                    latestServiceObservation <
                    this._ms(r.verified_outage_start)) ||

                (r.verified_restoration_time &&
                    latestServiceObservation <
                    this._ms(r.verified_restoration_time)) ||

                (r.verified_restoration_time &&
                    serviceState === 'down')
            ) {

                return this._save(
                    impact, r,
                    'provisional', 'unknown',
                    'historical_conflict',
                    'Historical timestamps and current service observations are inconsistent.'
                );
            }


            // Confirm actual customer disruption
            if (serviceState === 'down' &&
                primary === 'down' &&
                (backupState === 'down' ||
                    backupState === 'not_applicable') &&
                !r.verified_restoration_time) {

                return this._save(impact, r,
                    'confirmed', 'affected',
                    'service_down_verified',
                    'Service DOWN with backup unavailable.');
            }

            // Confirm current service availability
            if (serviceState === 'up' &&
                (primary === 'up' || backupState === 'up')) {

                if (r.verified_outage_start &&
                    r.verified_restoration_time) {

                    return this._save(impact, r,
                        'confirmed', 'restored',
                        'restoration_verified',
                        'Service UP with explicit recovery evidence.');
                }

                return this._save(impact, r,
                    'confirmed', 'not_affected',
                    'service_up_verified',
                    'Current service UP; historical downtime not assumed.');
            }

            return this._save(impact, r,
                'provisional', 'unknown',
                'conflicting_evidence',
                'Service and path observations require review.');

        } catch (ex) {

            r.success = false;
            r.error = String(ex);

            gs.error('[IntelliNow Validator] ' + r.error);

            return r;
        }
    },

    // Convert a valid UTC timestamp to milliseconds
    _ms: function(value) {

        if (!value)
            return null;

        var dt = new GlideDateTime(String(value));

        if (!dt.isValid())
            return null;

        return Number(dt.getNumericValue());
    },

    // Single write owner for calculated impact fields
    _save: function(impact, r, status, disposition,
        code, message) {

        r.validation_status = status;
        r.impact_status = disposition;
        r.reason_code = code;
        r.validation_required = status !== 'confirmed';

        if (code === 'historical_conflict' ||
            code === 'invalid_evidence' ||
            code === 'mapping_stale') {

            r.verified_outage_start = '';
            r.verified_restoration_time = '';
        }


        var reason = code + ': ' + message;

        if (r.evidence_ids.length > 0) {

            reason += ' | Evidence IDs: ' +
                r.evidence_ids.slice(0, 16).join(',');

            if (r.evidence_ids.length > 16)
                reason += ' | More linked evidence available.';
        }

        r.reason = reason;

        impact.setValue('validation_status', status);
        impact.setValue('impact_status', disposition);
        impact.setValue('validation_reason', reason);
        impact.setValue('last_validated', r.evaluated_at);

        impact.setValue(
            'verified_outage_start',
            r.verified_outage_start
        );

        impact.setValue(
            'verified_restoration_time',
            r.verified_restoration_time
        );

        if (!impact.update())
            throw new Error('Impact update failed');

        r.success = true;

        return r;
    },

    type: 'IntelliNowImpactValidator'
};