(function(outputs, steps, stepResult, assertEqual) {

    var PREFIX = 'x_snc_outage_to_0_';

    var TEMPLATE_ID =
        '00000000000000000000000000000008';

    var TEST_NAME =
        'ATF OPERATIONAL DEMO - Closure Readiness';

    var messages = [];

    try {

        if (!gs.hasRole('admin')) {

            throw new Error(
                'Administrator required for test setup.'
            );
        }

        // Retrieve the existing isolated ATF fixture.

        var template = new GlideRecord(
            PREFIX + 'customer_impact'
        );

        if (!template.get(TEMPLATE_ID) ||
            template.getValue('impact_name') !==
            'SYNTHETIC TEST - ATF ONLY - ABC Bank') {

            throw new Error(
                'Dedicated ATF fixture unavailable.'
            );
        }

        var sourceOutage = new GlideRecord(
            PREFIX + 'outage'
        );

        if (!sourceOutage.get(
                template.getValue('outage')
            )) {

            throw new Error(
                'Template outage unavailable.'
            );
        }

        // Prevent reuse of leftover test records.

        var existing = new GlideRecord(
            PREFIX + 'customer_impact'
        );

        existing.addQuery(
            'impact_name', TEST_NAME
        );

        existing.query();

        if (existing.next()) {

            throw new Error(
                'Existing approval fixture found.'
            );
        }

        var existingOutage = new GlideRecord(
            PREFIX + 'outage'
        );

        existingOutage.addQuery(
            'outage_name', TEST_NAME
        );

        existingOutage.query();

        if (existingOutage.next()) {

            throw new Error(
                'Existing approval test outage found.'
            );
        }

        // Create a NEW Incident for closure testing.
        // Never attach the temporary outage to the template incident.
        var sourceIncident = new GlideRecord('incident');

        if (!sourceIncident.get(sourceOutage.getValue('incident')) ||
            !sourceIncident.getValue('caller_id') ||
            !sourceOutage.getValue('network_ci')) {
            throw new Error('Template Incident, caller or CI unavailable.');
        }

        var incident = new GlideRecord('incident');
        incident.initialize();
        incident.setValue('short_description', TEST_NAME);
        incident.setValue('description',
            'Temporary isolated ATF closure readiness test. Simulated data only.');
        incident.setValue('caller_id', sourceIncident.getValue('caller_id'));
        incident.setValue('cmdb_ci', sourceOutage.getValue('network_ci'));

        var incidentId = incident.insert();
        if (!incidentId) {
            throw new Error('Temporary Incident creation failed.');
        }
        incidentId = String(incidentId);

        if (incidentId === sourceIncident.getUniqueValue() ||
            incidentId === '00000000000000000000000000000009') {
            throw new Error('Safety check: Incident is not isolated.');
        }

        var linked = new GlideRecord(PREFIX + 'outage');
        linked.addQuery('incident', incidentId);
        linked.setLimit(1);
        linked.query();
        if (linked.next()) {
            throw new Error('Unexpected outage already linked to new ATF Incident.');
        }
        messages.push('PASS: New isolated Incident created: ' + incidentId);

        // Create temporary operational-mode outage.

        var outage = new GlideRecord(
            PREFIX + 'outage'
        );

        outage.initialize();

        if (!outage.isValidField('detected_at')) {

            throw new Error(
                'Detected At technical field name requires verification.'
            );
        }

        outage.setValue(
            'outage_name', TEST_NAME
        );

        outage.setValue(
            'incident', incidentId
        );

        outage.setValue(
            'network_ci',
            sourceOutage.getValue('network_ci')
        );

        outage.setValue(
            'outage_status',
            sourceOutage.getValue('outage_status')
        );

        outage.setValue(
            'detected_at',
            sourceOutage.getValue('detected_at')
        );

        var outageId = outage.insert();

        if (!outageId) {

            throw new Error(
                'Temporary outage creation failed.'
            );
        }

        // Create temporary Customer Impact.

        var impact = new GlideRecord(
            PREFIX + 'customer_impact'
        );

        impact.initialize();

        impact.setValue(
            'impact_name', TEST_NAME
        );

        impact.setValue(
            'customer',
            template.getValue('customer')
        );

        impact.setValue(
            'service',
            template.getValue('service')
        );

        impact.setValue(
            'outage', String(outageId)
        );

        impact.setValue(
            'impact_status', 'unknown'
        );

        impact.setValue(
            'validation_status', 'unverified'
        );

        var impactId = impact.insert();

        if (!impactId) {

            throw new Error(
                'Temporary impact creation failed.'
            );
        }

        impactId = String(impactId);

        var service = template.getValue('service');

        var ci = sourceOutage.getValue('network_ci');

        var backupCI =
            '00000000000000000000000000000007';

        var backup = new GlideRecord('cmdb_rel_ci');

        backup.addQuery('parent', service);
        backup.addQuery('child', backupCI);

        backup.addQuery(
            'type.name', 'Depends on::Used by'
        );

        backup.query();

        var hasBackup = backup.next();

        var observed =
            new GlideDateTime().getValue();

        // Known synthetic test timestamps in UTC.

        var start = '2026-12-07 04:30:00';
        var endV1 = '2026-12-07 06:50:00';
        var endV2 = '2026-12-07 07:10:00';

        function addEvidence(
            type, result, target,
            intervalStart, intervalEnd
        ) {

            var ev = new GlideRecord(
                PREFIX + 'impact_evidence'
            );

            ev.initialize();

            ev.setValue(
                'evidence_name',
                'ATF Approval - ' + type
            );

            ev.setValue(
                'customer_impact', impactId
            );

            ev.setValue('evidence_type', type);

            ev.setValue(
                'observation_result', result
            );

            ev.setValue(
                'observed_at', observed
            );

            ev.setValue('verified', true);

            ev.setValue(
                'source_reference',
                'SIM|' + impactId + '|' +
                target + '|ATF-APPROVAL-' + type
            );

            ev.setValue(
                'evidence_notes',
                'Temporary simulated approval test evidence.'
            );

            if (intervalStart) {

                ev.setValue(
                    'interval_start', intervalStart
                );
            }

            if (intervalEnd) {

                ev.setValue(
                    'interval_end', intervalEnd
                );
            }

            var evidenceId = ev.insert();

            if (!evidenceId) {

                throw new Error(
                    'Evidence creation failed: ' + type
                );
            }

            return String(evidenceId);
        }

        // Create verified service observations.

        addEvidence(
            'primary_path', 'up', ci
        );

        addEvidence(
            'service_status', 'up', service
        );

        addEvidence(
            'backup_path',
            hasBackup ? 'up' : 'not_applicable',
            hasBackup ? backupCI : service
        );

        addEvidence(
            'outage_start', 'down',
            service, start, null
        );

        var restorationId = addEvidence(
            'restoration', 'up',
            service, null, endV1
        );

        var manager =
            new IntelliNowSLAAssessmentManager();

        // Create Version 1 using operational logic.

        var v1 =
            manager.createOperationalAssessment(
                impactId, false
            );

        messages.push(
            'Version 1: ' + JSON.stringify(v1)
        );

        if (!v1.success ||
            v1.action !== 'created' ||
            v1.assessment_version !== 1 ||
            v1.sla_outcome !== 'breached' ||
            Number(v1.potential_credit) !== 5000) {

            throw new Error(
                'Version 1 setup failed.'
            );
        }


        // ==========================================
        // CORRECT VERIFIED RESTORATION EVIDENCE
        // Follow the existing evidence integrity rules.
        // ==========================================

        var restoration = new GlideRecord(
            PREFIX + 'impact_evidence'
        );

        if (!restoration.get(restorationId) ||
            restoration.getValue('customer_impact') !== impactId ||
            restoration.getValue('evidence_type') !== 'restoration') {

            throw new Error(
                'Temporary restoration evidence missing or invalid.'
            );
        }

        // STEP A: Withdraw verification separately.

        restoration.setValue('verified', false);

        if (!restoration.update()) {

            throw new Error(
                'Restoration verification withdrawal failed.'
            );
        }

        // Reload and verify the saved state.

        if (!restoration.get(restorationId)) {

            throw new Error(
                'Restoration evidence reload failed.'
            );
        }

        var verifiedState =
            restoration.getValue('verified');

        if (verifiedState !== '0' &&
            verifiedState !== 'false') {

            throw new Error(
                'Restoration evidence is still verified.'
            );
        }

        messages.push(
            'PASS: Restoration verification withdrawn.'
        );

        // STEP B: Correct the unverified observation.

        restoration.setValue(
            'interval_end', endV2
        );

        restoration.setValue(
            'evidence_notes',
            'ATF corrected restoration timestamp from ' +
            endV1 + ' to ' + endV2 + '.'
        );

        if (!restoration.update()) {

            throw new Error(
                'Unverified restoration correction failed.'
            );
        }

        if (!restoration.get(restorationId) ||
            restoration.getValue('interval_end') !== endV2) {

            throw new Error(
                'Corrected restoration timestamp was not saved.'
            );
        }

        messages.push(
            'PASS: Restoration timestamp corrected.'
        );

        // STEP C: Reverify the corrected evidence.

        restoration.setValue('verified', true);

        if (!restoration.update()) {

            throw new Error(
                'Restoration evidence reverification failed.'
            );
        }

        if (!restoration.get(restorationId)) {

            throw new Error(
                'Reverified evidence reload failed.'
            );
        }

        verifiedState =
            restoration.getValue('verified');

        if ((verifiedState !== '1' &&
                verifiedState !== 'true') ||
            restoration.getValue('interval_end') !== endV2) {

            throw new Error(
                'Corrected restoration evidence is not verified.'
            );
        }

        messages.push(
            'PASS: Corrected restoration evidence reverified.'
        );


        // Create Version 2 using updated evidence.

        var v2 =
            manager.createOperationalAssessment(
                impactId, false
            );

        messages.push(
            'Version 2: ' + JSON.stringify(v2)
        );

        if (!v2.success ||
            v2.action !== 'created' ||
            v2.assessment_version !== 2 ||
            v2.sla_outcome !== 'breached' ||
            Number(v2.potential_credit) !== 5000 ||
            v2.sys_id === v1.sys_id) {

            throw new Error(
                'Version 2 setup failed.'
            );
        }

        // Verify both stored assessment versions.

        var a1 = new GlideRecord(
            PREFIX + 'sla_assessment'
        );

        var a2 = new GlideRecord(
            PREFIX + 'sla_assessment'
        );

        if (!a1.get(v1.sys_id) ||
            !a2.get(v2.sys_id)) {

            throw new Error(
                'Assessment reload failed.'
            );
        }

        if (Number(a1.getValue(
                'eligible_seconds'
            )) !== 8400 ||

            Number(a2.getValue(
                'eligible_seconds'
            )) !== 9600 ||

            a1.getValue('review_state') !== 'pending' ||
            a2.getValue('review_state') !== 'pending' ||

            a1.getValue('approved_credit') ||
            a2.getValue('approved_credit')) {

            throw new Error(
                'Unexpected stored assessment values.'
            );
        }

        messages.push(
            'Temporary Impact Sys ID: ' + impactId
        );

        messages.push(
            'PASS: Version 1 - 140 minutes, 5000 credit.'
        );

        messages.push(
            'PASS: Version 2 - 160 minutes, 5000 credit.'
        );

        messages.push(
            'PASS: Both versions pending without approved credit.'
        );

        stepResult.setOutputMessage(
            messages.join('\n')
        );

        outputs.table = 'x_snc_outage_to_0_customer_impact';
        outputs.record_id = String(impactId);

        return true;

    } catch (e) {

        messages.push(
            'ERROR: ' + String(e)
        );

        stepResult.setOutputMessage(
            messages.join('\n')
        );

        return false;
    }

})(outputs, steps, stepResult, assertEqual);