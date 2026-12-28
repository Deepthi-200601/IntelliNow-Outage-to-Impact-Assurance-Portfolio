(function execute() {

    var P = 'x_snc_outage_to_0_';

    var UNKNOWN =
        'No authorized matching outage information ' +
        'is available for the supplied details.\n\n' +
        'This does not establish that your service ' +
        'is unaffected.\n\n' +
        'ETR: Not available.';

    function normalize(value) {
        return String(value || '').trim().toLowerCase();
    }

    function readable(record, field) {
        return record.isValidField(field) &&
            record.getElement(field).canRead();
    }

    function read(record, field) {
        if (!readable(record, field)) {
            throw new Error('Required field unavailable.');
        }

        return String(record.getValue(field) || '');
    }

    try {

        // 1. Verify conversation identity and execution user.

        var conversationUser = String(
            vaInputs.user.getValue() || ''
        );

        if (!conversationUser ||
            conversationUser !== String(gs.getUserID()) ||
            gs.getUserName() === 'guest' ||
            gs.getUserName() === 'system') {

            return UNKNOWN;
        }

        // 2. Enforce authorized internal roles.

        if (!gs.hasRole(P.slice(0, -1) + '.admin') &&
            !gs.hasRole(P.slice(0, -1) + '.incident_manager')) {

            return UNKNOWN;
        }

        // 3. Read and validate user inputs.

        var incidentNumber = String(
            vaInputs.incident_number.getValue() || ''
        ).trim().toUpperCase();

        var customerName = normalize(
            vaInputs.customer_name.getValue()
        );

        var serviceName = normalize(
            vaInputs.service_name.getValue()
        );

        if (!/^INC[0-9]{1,20}$/.test(incidentNumber) ||
            !customerName || customerName.length > 150 ||
            !serviceName || serviceName.length > 150) {

            return UNKNOWN;
        }

        // 4. Find an accessible Incident.

        var inc = new GlideRecordSecure('incident');

        inc.addQuery('number', incidentNumber);
        inc.setLimit(2);
        inc.query();

        if (!inc.next()) {
            return UNKNOWN;
        }

        var incidentId = inc.getUniqueValue();

        if (inc.hasNext()) {
            return UNKNOWN;
        }

        // 5. Retrieve linked Customer Impact records.

        var impact = new GlideRecordSecure(
            P + 'customer_impact'
        );

        impact.addQuery('outage.incident', incidentId);
        impact.setLimit(101);
        impact.query();

        var match = null;
        var matches = 0;
        var examined = 0;

        while (impact.next()) {

            examined++;

            if (examined > 100) {
                return UNKNOWN;
            }

            var outageId = read(impact, 'outage');
            var customerId = read(impact, 'customer');
            var serviceId = read(impact, 'service');

            var outage = new GlideRecordSecure(P + 'outage');

            if (!outage.get(outageId) ||
                read(outage, 'incident') !== incidentId) {

                continue;
            }

            var customer = new GlideRecordSecure(
                P + 'enterprise_customer'
            );

            var service = new GlideRecordSecure(
                'cmdb_ci_service'
            );

            if (!customer.get(customerId) ||
                !service.get(serviceId)) {

                continue;
            }

            // Exact customer and service matching.

            if (normalize(customer.getDisplayValue()) !==
                    customerName ||
                normalize(service.getDisplayValue()) !==
                    serviceName) {

                continue;
            }

            matches++;

            if (matches > 1) {
                return UNKNOWN;
            }

            match = {
                name: read(impact, 'impact_name'),
                validation: read(
                    impact, 'validation_status'
                ),
                status: read(impact, 'impact_status'),
                validated: read(impact, 'last_validated'),
                start: read(
                    impact, 'verified_outage_start'
                ),
                end: read(
                    impact, 'verified_restoration_time'
                )
            };
        }

        if (matches !== 1 || !match) {
            return UNKNOWN;
        }

        // 6. Clearly identify demonstration records.

        var response = '';

        if (/^(DEMO ONLY|SYNTHETIC)/i.test(match.name)) {

            response += 'SIMULATED DEMONSTRATION\n\n';
        }

        response += 'OUTAGE STATUS\n\n';

        // 7. Never interpret missing evidence as no impact.

        if (match.validation !== 'confirmed') {

            response +=
                'Customer impact is under verification. ' +
                'A confirmed outage or restoration status ' +
                'is not available.';

        } else if (match.status === 'restored' &&
                   match.start &&
                   match.end) {

            response +=
                'Historical service restoration was ' +
                'recorded and verified.\n\n' +
                'Verified outage start (UTC): ' +
                match.start + '\n' +
                'Verified restoration (UTC): ' +
                match.end;

        } else if (match.status === 'affected') {

            response +=
                'The last recorded validated finding ' +
                'identified service disruption.';

        } else if (match.status === 'not_affected') {

            response +=
                'The last recorded validated finding ' +
                'identified no customer impact.';

        } else {

            response +=
                'A confirmed recovery status ' +
                'is not available.';
        }

        if (match.validated) {

            response +=
                '\n\nLast validation (UTC): ' +
                match.validated;
        }

        // 8. Do not claim present availability from history.

        response +=
            '\n\nCURRENT AVAILABILITY\n' +
            'Fresh operational evidence is required ' +
            'to confirm current service availability.';

        // 9. No independently authorized ETR source yet.

        response +=
            '\n\nESTIMATED RESTORATION TIME\n' +
            'No authorized restoration estimate ' +
            'is available.';

        return response;

    } catch (ex) {

        gs.error(
            'IntelliNow Virtual Agent outage lookup failed.'
        );

        return UNKNOWN;
    }

})()
