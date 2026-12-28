
var NetworkAlarmProcessor = Class.create();

NetworkAlarmProcessor.prototype = {
    initialize: function() {},

    process: function(alarm) {
        var alarmId = alarm.getUniqueValue();
        var runId = alarm.getValue('demo_run_id');
        var ciId = alarm.getValue('network_ci');
        var condition = alarm.getValue('alarm_condition');
        var severity = alarm.getValue('severity');
        var messageKey = alarm.getValue('message_key');

        // Validate Network CI
        var ci = new GlideRecord('cmdb_ci');

        if (!ciId || !ci.get(ciId)) {
            this.updateAlarm(alarmId, 'review_required',
                'Missing or invalid Network CI.');
            return;
        }

        var ciName = ci.getValue('name');

        // UP alarms do not create incidents or restore outages
        if (condition == 'up') {
            this.updateAlarm(alarmId, 'ignored',
                'UP alarm retained; no failure incident or restoration recorded.');
            return;
        }

        if (condition != 'down') {
            this.updateAlarm(alarmId, 'review_required',
                'Unknown alarm condition requires review.');
            return;
        }

        if (severity != 'critical') {
            this.updateAlarm(alarmId, 'review_required',
                'Non-critical DOWN alarm requires correlation review.');
            return;
        }

        // Foundation episode: reuse approved records
        if (runId == 'INTELLINOW-DEMO-01' &&
            ciName == 'INT-Primary-Fibre-01') {

            var foundationIncident = new GlideRecord('incident');

            if (!foundationIncident.get('number', 'INC0010001')) {
                this.updateAlarm(alarmId, 'error',
                    'Foundation Incident INC0010001 was not found.');
                return;
            }

            var foundationOutage = new GlideRecord(
                'x_snc_outage_to_0_outage'
            );

            foundationOutage.addQuery(
                'sys_id',
                '00000000000000000000000000000001'
            );
            foundationOutage.addQuery(
                'incident',
                foundationIncident.getUniqueValue()
            );
            foundationOutage.addQuery('network_ci', ciId);
            foundationOutage.setLimit(1);
            foundationOutage.query();

            if (!foundationOutage.next()) {
                this.updateAlarm(alarmId, 'review_required',
                    'Foundation Outage did not match the approved Incident and CI.');
                return;
            }

            this.linkAlarm(
                alarmId, ciId,
                foundationIncident.getUniqueValue(),
                foundationOutage.getUniqueValue(),
                runId
            );

            this.updateAlarm(alarmId, 'processed',
                'Validated foundation Incident and Outage association.');
            return;
        }

        // Related CI correlation: Core Router / Access Switch
        if (ciName == 'INT-Core-Router-01' ||
            ciName == 'INT-Access-Switch-01') {

            var primaryCI = new GlideRecord('cmdb_ci');
            primaryCI.addQuery('name', 'INT-Primary-Fibre-01');
            primaryCI.setLimit(1);
            primaryCI.query();

            if (primaryCI.next()) {
                var primaryAlarm = new GlideRecord(
                    'x_snc_outage_to_0_network_alarm'
                );

                primaryAlarm.addQuery('demo_run_id', runId);
                primaryAlarm.addQuery(
                    'network_ci',
                    primaryCI.getUniqueValue()
                );
                primaryAlarm.addQuery('alarm_condition', 'down');
                primaryAlarm.addQuery('severity', 'critical');
                primaryAlarm.addNotNullQuery('incident');
                primaryAlarm.addNotNullQuery('outage');
                primaryAlarm.orderBy('observed_at');
                primaryAlarm.setLimit(1);
                primaryAlarm.query();

                if (primaryAlarm.next()) {
                    var primaryTime = new GlideDateTime(
                        primaryAlarm.getValue('observed_at')
                    );
                    var relatedTime = new GlideDateTime(
                        alarm.getValue('observed_at')
                    );

                    var difference = Math.abs(
                        relatedTime.getNumericValue() -
                        primaryTime.getNumericValue()
                    );

                    if (difference <= 300000) {
                        var linkedOutage = new GlideRecord(
                            'x_snc_outage_to_0_outage'
                        );

                        if (linkedOutage.get(
                            primaryAlarm.getValue('outage')
                        )) {
                            var activeStatus =
                                linkedOutage.getValue('outage_status');

                            if (activeStatus == 'detected' ||
                                activeStatus == 'investigating' ||
                                activeStatus == 'restoration_in_progress') {

                                this.linkAlarm(
                                    alarmId,
                                    ciId,
                                    primaryAlarm.getValue('incident'),
                                    primaryAlarm.getValue('outage'),
                                    runId
                                );

                                this.updateAlarm(
                                    alarmId,
                                    'correlated',
                                    'Approved related CI alarm correlated with Primary Fibre within five minutes.'
                                );
                                return;
                            }
                        }
                    }
                }
            }
        }
		

		// Do not create a new episode for an unmatched
// related CI alarm in the approved foundation run
if (runId == 'INTELLINOW-DEMO-01' &&
    (ciName == 'INT-Core-Router-01' ||
     ciName == 'INT-Access-Switch-01')) {

    this.updateAlarm(
        alarmId,
        'review_required',
        'Related CI alarm is outside the approved five-minute correlation window or has no valid matching primary episode.'
    );

    return;
}
        // Find a previous matching alarm in the same demo run
        var previousAlarm = new GlideRecord(
            'x_snc_outage_to_0_network_alarm'
        );

        previousAlarm.addQuery('sys_id', '!=', alarmId);
        previousAlarm.addQuery('demo_run_id', runId);
        previousAlarm.addQuery('network_ci', ciId);
        previousAlarm.addQuery('message_key', messageKey);
        previousAlarm.addNotNullQuery('incident');
        previousAlarm.addNotNullQuery('outage');
        previousAlarm.orderByDesc('sys_created_on');
        previousAlarm.setLimit(1);
        previousAlarm.query();

        if (previousAlarm.next()) {
            var existingOutage = new GlideRecord(
                'x_snc_outage_to_0_outage'
            );

            if (existingOutage.get(previousAlarm.getValue('outage'))) {
                var outageStatus = existingOutage.getValue('outage_status');

                if (outageStatus == 'detected' ||
                    outageStatus == 'investigating' ||
                    outageStatus == 'restoration_in_progress') {

                    this.linkAlarm(
                        alarmId,
                        ciId,
                        previousAlarm.getValue('incident'),
                        previousAlarm.getValue('outage'),
                        runId
                    );

                    this.updateAlarm(alarmId, 'correlated',
                        'Repeated DOWN alarm linked to the existing active episode.');
                    return;
                }
            }
        }

        // Create a new Incident for a new qualifying episode
        var incident = new GlideRecord('incident');
        incident.initialize();

        incident.setValue(
            'short_description',
            runId + ' - ' + ciName + ' - Network outage'
        );

        incident.setValue(
            'description',
            'Network alarm received from IntelliNow-NMS.' +
            '\nMessage Key: ' + messageKey +
            '\nDemo Run ID: ' + runId +
            '\nObserved At: ' + alarm.getValue('observed_at') +
            '\nNetwork CI: ' + ciName
        );

        incident.setValue('caller_id',
            '00000000000000000000000000000002');
        incident.setValue('category', 'network');
        incident.setValue('cmdb_ci', ciId);
        incident.setValue('impact', '1');
        incident.setValue('urgency', '1');
        incident.setValue('assignment_group',
            '00000000000000000000000000000003');

        var incidentId = incident.insert();

        if (!incidentId) {
            this.updateAlarm(alarmId, 'error',
                'Incident creation failed.');
            return;
        }

        // Create the associated Outage
        var outage = new GlideRecord(
            'x_snc_outage_to_0_outage'
        );

        outage.initialize();

        outage.setValue(
            'outage_name',
            runId + ' - ' + ciName + ' - Outage'
        );
        outage.setValue('incident', incidentId);
        outage.setValue('network_ci', ciId);
        outage.setValue('outage_status', 'detected');
        outage.setValue(
            'detected_at',
            alarm.getValue('observed_at')
        );

        var outageId = outage.insert();

        if (!outageId) {
            this.updateAlarm(alarmId, 'error',
                'Incident created, but Outage creation failed. Incident: ' +
                incidentId);
            return;
        }

        this.linkAlarm(
            alarmId, ciId, incidentId, outageId, runId
        );

        this.updateAlarm(alarmId, 'processed',
            'New Incident and Outage created successfully.');
    },

    updateAlarm: function(alarmId, status, reason) {
        var record = new GlideRecord(
            'x_snc_outage_to_0_network_alarm'
        );

        if (record.get(alarmId)) {
            record.setWorkflow(false);
            record.setValue('processing_status', status);
            record.setValue('processing_reason', reason);
            record.setValue('processed_at', new GlideDateTime());
            record.update();
        }
    },

    linkAlarm: function(alarmId, ciId, incidentId, outageId, runId) {
        var record = new GlideRecord(
            'x_snc_outage_to_0_network_alarm'
        );

        if (!record.get(alarmId))
            return;

        record.setWorkflow(false);
        record.setValue('correlation_ci', ciId);
        record.setValue(
            'correlation_key',
            runId + '|' + ciId + '|' + outageId
        );
        record.setValue('incident', incidentId);
        record.setValue('outage', outageId);
        record.update();
    },




createOutageForExistingIncident: function(
    incidentId,
    ciId,
    episodeKey,
    observedAt
) {
    var result = {
        success: false,
        outage_sys_id: '',
        reused: false,
        message: ''
    };

    var table = 'x_snc_outage_to_0_outage';
    var keyField = 'native_episode_key';

    // 1. Validate required inputs
    if (!incidentId || !ciId || !episodeKey || !observedAt) {
        result.message = 'Missing required input.';
        return result;
    }

    episodeKey = (episodeKey + '').replace(/^\s+|\s+$/g, '');

    if (!episodeKey) {
        result.message = 'Episode key cannot be blank.';
        return result;
    }

    if (episodeKey.length > 200) {
        result.message = 'Episode key exceeds 200 characters.';
        return result;
    }

    // Expected format:
    // INTELLINOW|CI_SYS_ID|FAULT_FINGERPRINT|INCIDENT_SYS_ID
    var keyPattern =
        /^INTELLINOW\|[a-f0-9]{32}\|[A-Za-z0-9_-]+\|[a-f0-9]{32}$/i;

    if (!keyPattern.test(episodeKey)) {
        result.message = 'Invalid native episode key format.';
        return result;
    }

    // 2. Validate internal UTC timestamp
    var timestampPattern =
        /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

    if (!timestampPattern.test(observedAt + '')) {
        result.message =
            'Invalid timestamp. Expected UTC yyyy-MM-dd HH:mm:ss.';
        return result;
    }

    var observedDate = new GlideDateTime(observedAt);

    if (!observedDate.isValid() ||
        observedDate.getValue() != observedAt) {
        result.message = 'Invalid UTC timestamp value.';
        return result;
    }

    // 3. Validate Incident
    var incident = new GlideRecord('incident');

    if (!incident.get(incidentId)) {
        result.message = 'Incident not found.';
        return result;
    }

    // GlideRecord Boolean values are returned as strings.
    if (incident.getValue('active') !== '1') {
        result.message =
            'Incident is inactive. No Outage created; review lifecycle.';
        return result;
    }

    // 4. Validate Configuration Item
    var ci = new GlideRecord('cmdb_ci');

    if (!ci.get(ciId)) {
        result.message = 'Configuration Item not found.';
        return result;
    }

    // 5. Verify Incident and CI association
    if (incident.getValue('cmdb_ci') != ciId) {
        result.message = 'Incident and CI do not match.';
        return result;
    }

    // Verify episode key identifies the same Incident and CI.
    var keyParts = episodeKey.split('|');

    if (keyParts[1] != ciId ||
        keyParts[3] != incidentId) {
        result.message =
            'Episode key does not match the supplied Incident and CI.';
        return result;
    }

    // 6. Search for an existing episode key
    var existing = new GlideRecord(table);
    existing.addQuery(keyField, episodeKey);
    existing.setLimit(2);
    existing.query();

    if (existing.next()) {
        var existingId = existing.getUniqueValue();
        var existingIncident = existing.getValue('incident');
        var existingCI = existing.getValue('network_ci');
        var restoredAt =
            existing.getValue('network_restored_at');
        var existingStatus =
            existing.getValue('outage_status');

        // Same key must identify the same Incident and CI.
        if (existingIncident != incidentId ||
            existingCI != ciId) {
            result.message =
                'Episode key conflict. Incident or CI mismatch.';
            return result;
        }

        // Duplicate episode keys require manual review.
        if (existing.next()) {
            result.message =
                'Duplicate episode keys found. Manual review required.';
            return result;
        }

        // Check whether another Outage exists for this Incident.
        var otherIncidentOutage = new GlideRecord(table);
        otherIncidentOutage.addQuery('incident', incidentId);
        otherIncidentOutage.addQuery('sys_id', '!=', existingId);
        otherIncidentOutage.setLimit(1);
        otherIncidentOutage.query();

        if (otherIncidentOutage.next()) {
            result.message =
                'Another Outage exists for this Incident. Manual review required.';
            return result;
        }

        // A recorded recovery requires customer validation review.
        // Do not create another Incident or restart processing.
        if (restoredAt) {
            result.message =
                'Recovery is recorded. Customer validation lifecycle review required. No action taken.';
            return result;
        }

        // Reuse only an active episode.
        if (existingStatus != 'detected' &&
            existingStatus != 'investigating' &&
            existingStatus != 'restoration_in_progress') {
            result.message =
                'Existing episode is not active. Manual review required.';
            return result;
        }

        result.success = true;
        result.outage_sys_id = existingId;
        result.reused = true;
        result.message = 'Existing active Outage reused.';
        return result;
    }

    // 7. Check for an existing Outage against this Incident.
    // Legacy Outages with empty episode keys are not automatically reused.
    var incidentOutage = new GlideRecord(table);
    incidentOutage.addQuery('incident', incidentId);
    incidentOutage.setLimit(2);
    incidentOutage.query();

    if (incidentOutage.next()) {
        var legacyKey = incidentOutage.getValue(keyField);

        if (!legacyKey) {
            result.message =
                'Legacy Outage has no native episode key. Manual review required.';
            return result;
        }

        result.message =
            'Incident already has an Outage with a different episode key.';
        return result;
    }

    // 8. Create a new Outage
    var outage = new GlideRecord(table);
    outage.initialize();

    var ciName = ci.getValue('name') || 'Network CI';
    var outageName =
        'IntelliNow Network Outage - ' + ciName;

    // Outage Name has a maximum length of 150 characters.
    if (outageName.length > 150) {
        outageName = outageName.substring(0, 150);
    }

    outage.setValue('outage_name', outageName);
    outage.setValue('incident', incidentId);
    outage.setValue('network_ci', ciId);
    outage.setValue('outage_status', 'detected');

    // Preserve the original DOWN observation timestamp.
    outage.setValue('detected_at', observedDate.getValue());

    // Store the full episode key in its dedicated field.
    outage.setValue(keyField, episodeKey);

    // Do not set network_restored_at here.
    // Existing Customer Impact Business Rule remains responsible
    // for generating Customer Impact records.

    var outageId = '';

    try {
        outageId = outage.insert();
    } catch (error) {
        result.message =
            'Outage insertion error: ' + error;
    }

    // 9. Recover only an exact matching concurrent insert.
    if (!outageId) {
        var retry = new GlideRecord(table);
        retry.addQuery(keyField, episodeKey);
        retry.setLimit(2);
        retry.query();

        if (retry.next()) {
            var retryId = retry.getUniqueValue();

            var matchingReferences =
                retry.getValue('incident') == incidentId &&
                retry.getValue('network_ci') == ciId;

            var retryRestored =
                retry.getValue('network_restored_at');

            var retryStatus =
                retry.getValue('outage_status');

            var duplicate = retry.next();

            if (matchingReferences &&
                !retryRestored &&
                !duplicate &&
                (retryStatus == 'detected' ||
                 retryStatus == 'investigating' ||
                 retryStatus == 'restoration_in_progress')) {

                // Ensure no second Outage exists for this Incident.
                var retryOtherOutage = new GlideRecord(table);
                retryOtherOutage.addQuery('incident', incidentId);
                retryOtherOutage.addQuery('sys_id', '!=', retryId);
                retryOtherOutage.setLimit(1);
                retryOtherOutage.query();

                if (retryOtherOutage.next()) {
                    result.message =
                        'Another Outage exists for this Incident. Manual review required.';
                    return result;
                }

                result.success = true;
                result.outage_sys_id = retryId;
                result.reused = true;
                result.message =
                    'Exact matching concurrent Outage reused.';
                return result;
            }
        }

        result.message =
            'Outage insertion failed or conflicting episode exists. Manual review required.';
        return result;
    }

    // 10. Successful creation
    result.success = true;
    result.outage_sys_id = outageId;
    result.reused = false;
    result.message = 'New Outage created successfully.';

    return result;
},




    type: 'NetworkAlarmProcessor'
	

};
