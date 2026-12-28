
var IntelliNowSLACalculator = Class.create();

IntelliNowSLACalculator.prototype = {

    initialize: function() {},

    // ==========================================
    // FUNCTION 1: PURE SLA CALCULATION
    // ==========================================

    calculate: function(input) {

        var result = {
            sla_outcome: 'review_required',
            outage_seconds: null,
            excluded_seconds: null,
            eligible_seconds: null,
            eligible_minutes: null,
            threshold_minutes: null,
            potential_credit: null,
            approved_credit: null,
            currency_code: null,
            contract_version: null,
            exclusion_intervals: [],
            reason: ''
        };

        function review(reason) {
            result.sla_outcome = 'review_required';
            result.potential_credit = null;
            result.reason = reason;
            return result;
        }

        function missing(value) {
            return value === null ||
                typeof value === 'undefined' ||
                String(value).trim() === '';
        }

        function validNumber(value) {
            return !missing(value) &&
                (typeof value === 'number' ||
                 typeof value === 'string') &&
                isFinite(Number(value));
        }

        function validSeconds(value) {
            return validNumber(value) &&
                Number(value) >= 0 &&
                Math.floor(Number(value)) === Number(value);
        }

        if (!input) {
            return review('Calculation input is missing.');
        }

        if (missing(input.customer) ||
            missing(input.service)) {
            return review('Customer or service reference is missing.');
        }

        var contract = input.contract;

        if (!contract) {
            return review('Applicable contract is missing.');
        }

        if (contract.active !== true) {
            return review('Contract is inactive or not validated.');
        }

        if (contract.customer !== input.customer ||
            contract.service !== input.service) {
            return review('Contract customer or service mismatch.');
        }

        if (contract.coverage_rule !== 'full_outage') {
            return review('Unsupported contract coverage.');
        }

        if (!validSeconds(contract.contract_version) ||
            Number(contract.contract_version) < 1) {
            return review('Invalid contract version.');
        }

        if (!validSeconds(contract.threshold_minutes) ||
            !validNumber(contract.monthly_charge) ||
            !validNumber(contract.credit_rate)) {
            return review('Required contractual terms are missing or invalid.');
        }

        var threshold = Number(contract.threshold_minutes);
        var charge = Number(contract.monthly_charge);
        var rate = Number(contract.credit_rate);

        if (threshold <= 0 || charge < 0 ||
            rate < 0 || rate > 100) {
            return review('Invalid contractual financial terms.');
        }

        var cap = null;

        if (!missing(contract.credit_cap)) {

            if (!validNumber(contract.credit_cap) ||
                Number(contract.credit_cap) < 0) {
                return review('Invalid contractual credit cap.');
            }

            cap = Number(contract.credit_cap);
        }

        if (missing(contract.currency_code) ||
            !/^[A-Z]{3}$/.test(String(contract.currency_code))) {
            return review('Contract currency is missing or invalid.');
        }

        if (contract.exclusion_rule !== 'none' &&
            contract.exclusion_rule !== 'approved_maintenance') {
            return review('Unsupported contractual exclusion rule.');
        }

        result.threshold_minutes = threshold;
        result.currency_code = contract.currency_code;
        result.contract_version =
            Number(contract.contract_version);

        // Consume verified evidence results.
        // Do not independently validate evidence.

        if (input.validation_status !== 'confirmed' ||
            input.evidence_verified !== true ||
            input.evidence_conflicting === true ||
            missing(input.evidence_reference)) {
            return review('Required evidence is missing, unverified or conflicting.');
        }

        if (input.impact_status !== 'affected' &&
            input.impact_status !== 'restored') {
            return review('Verified historical outage has not been established.');
        }

        // Timestamp inputs use Unix epoch seconds.

        if (!validSeconds(input.verified_start) ||
            !validSeconds(input.verified_end)) {
            return review('Verified outage timestamps are missing or invalid.');
        }

        var start = Number(input.verified_start);
        var end = Number(input.verified_end);

        if (end <= start) {
            return review('Verified outage interval is invalid.');
        }

        // Validate contract effective period.

        if (!validSeconds(contract.effective_from)) {
            return review('Contract effective start is missing or invalid.');
        }

        if (Number(contract.effective_from) > start) {
            return review('Contract was not effective at outage start.');
        }

        if (!missing(contract.effective_to)) {

            if (!validSeconds(contract.effective_to) ||
                Number(contract.effective_to) <=
                Number(contract.effective_from)) {
                return review('Invalid contract effective period.');
            }

            if (Number(contract.effective_to) < end) {
                return review('Contract does not cover the complete outage interval.');
            }
        }

        var duration = end - start;
        var intervals = input.exclusions;

        if (intervals === null ||
            typeof intervals === 'undefined') {
            intervals = [];
        }

        if (Object.prototype.toString.call(intervals) !==
            '[object Array]') {
            return review('Invalid maintenance exclusion input.');
        }

        var normalized = [];
        var excluded = 0;
        var i;

        // Validate maintenance exclusions.

        for (i = 0; i < intervals.length; i++) {

            var item = intervals[i];

            if (!item ||
                !validSeconds(item.start) ||
                !validSeconds(item.end)) {
                return review('Invalid maintenance exclusion timestamps.');
            }

            var exclusionStart = Number(item.start);
            var exclusionEnd = Number(item.end);

            if (exclusionEnd <= exclusionStart) {
                return review('Invalid maintenance exclusion interval.');
            }

            if (contract.exclusion_rule !==
                'approved_maintenance') {
                return review('Maintenance exclusion is not permitted by this contract.');
            }

            if (item.approved !== true ||
                item.verified !== true ||
                item.conflicting === true ||
                missing(item.evidence_reference)) {
                return review('Maintenance exclusion lacks valid approved evidence.');
            }

            // Count only the portion within the outage.

            exclusionStart = Math.max(start, exclusionStart);
            exclusionEnd = Math.min(end, exclusionEnd);

            if (exclusionEnd > exclusionStart) {

                normalized.push({
                    start: exclusionStart,
                    end: exclusionEnd
                });
            }
        }

        // Sort and merge overlapping intervals.
        // Separate intervals remain separate.

        normalized.sort(function(a, b) {
            return a.start - b.start;
        });

        var merged = [];

        for (i = 0; i < normalized.length; i++) {

            var current = normalized[i];

            if (merged.length === 0) {

                merged.push(current);

            } else {

                var previous = merged[merged.length - 1];

                if (current.start <= previous.end) {

                    previous.end =
                        Math.max(previous.end, current.end);

                } else {

                    merged.push(current);
                }
            }
        }

        for (i = 0; i < merged.length; i++) {

            excluded +=
                merged[i].end - merged[i].start;
        }

        var eligible = duration - excluded;

        if (eligible < 0) {
            return review('Calculated eligible duration is invalid.');
        }

        result.outage_seconds = duration;
        result.excluded_seconds = excluded;
        result.eligible_seconds = eligible;
        result.eligible_minutes = eligible / 60;
        result.exclusion_intervals = merged;

        // Breach occurs only above the threshold.

        if (eligible > threshold * 60) {

            var credit = charge * rate / 100;

            if (cap !== null) {
                credit = Math.min(credit, cap);
            }

            result.sla_outcome = 'breached';

            result.potential_credit =
                Math.round(credit * 100) / 100;

            result.reason =
                'Eligible outage exceeds contractual threshold.';

        } else {

            result.sla_outcome = 'no_breach';
            result.potential_credit = 0;

            result.reason =
                'Eligible outage is within contractual threshold.';
        }

        // Approved credit is never assigned automatically.

        return result;
    },


    // ==========================================
    // FUNCTION 2: ACTUAL CONTRACT RETRIEVAL
    // ==========================================

    calculateForCustomer: function(input) {

        var review = function(reason) {

            return {
                sla_outcome: 'review_required',
                potential_credit: null,
                approved_credit: null,
                eligible_seconds: null,
                currency_code: null,
                reason: reason
            };
        };

        if (!input || !input.customer || !input.service) {
            return review('Customer or service reference is missing.');
        }

        var customer = String(input.customer);
        var service = String(input.service);

        if (!/^[0-9a-f]{32}$/i.test(customer) ||
            !/^[0-9a-f]{32}$/i.test(service)) {
            return review('Invalid customer or service sys_id.');
        }

        // Validate customer reference.

        var customerGR = new GlideRecord(
            'x_snc_outage_to_0_enterprise_customer'
        );

        if (!customerGR.get(customer)) {
            return review('Customer reference does not exist.');
        }

        // Validate service reference.

        var serviceGR = new GlideRecord('cmdb_ci_service');

        if (!serviceGR.get(service)) {
            return review('Service reference does not exist.');
        }

        function validTimestamp(value) {

            return value !== null &&
                typeof value !== 'undefined' &&
                (typeof value === 'number' ||
                 typeof value === 'string') &&
                String(value).trim() !== '' &&
                isFinite(Number(value)) &&
                Number(value) >= 0 &&
                Math.floor(Number(value)) === Number(value);
        }

        if (!validTimestamp(input.verified_start) ||
            !validTimestamp(input.verified_end)) {
            return review('Verified timestamps are missing or invalid.');
        }

        var start = Number(input.verified_start);
        var end = Number(input.verified_end);

        if (end <= start) {
            return review('Invalid verified outage interval.');
        }

        // Retrieve actual active contracts.

        var gr = new GlideRecord(
            'x_snc_outage_to_0_customer_sla_contract'
        );

        gr.addQuery('customer', customer);
        gr.addQuery('service', service);
        gr.addQuery('active', true);
        gr.query();

        var candidates = [];

        while (gr.next()) {

            var fromValue = gr.getValue('effective_from');
            var toValue = gr.getValue('effective_to');

            if (!fromValue) {
                return review('Contract effective start is missing.');
            }

            var fromDate = new GlideDateTime(fromValue);

            var fromSeconds =
                Number(fromDate.getNumericValue()) / 1000;

            var toSeconds = null;

            if (toValue) {

                var toDate = new GlideDateTime(toValue);

                toSeconds =
                    Number(toDate.getNumericValue()) / 1000;
            }

            if (!validTimestamp(fromSeconds) ||
                (toSeconds !== null &&
                (!validTimestamp(toSeconds) ||
                 toSeconds <= fromSeconds))) {
                return review('Invalid contract effective period.');
            }

            // Ignore contracts outside the outage interval.

            if (fromSeconds >= end ||
                (toSeconds !== null && toSeconds <= start)) {
                continue;
            }

            candidates.push({

                sys_id: gr.getUniqueValue(),

                contract_name:
                    gr.getValue('contract_name'),

                customer:
                    gr.getValue('customer'),

                service:
                    gr.getValue('service'),

                active:
                    gr.getValue('active') === '1',

                contract_version:
                    gr.getValue('contract_version'),

                effective_from: fromSeconds,

                effective_to: toSeconds,

                coverage_rule:
                    gr.getValue('coverage_rule'),

                threshold_minutes:
                    gr.getValue('threshold_minutes'),

                monthly_charge:
                    gr.getValue('monthly_charge'),

                credit_rate:
                    gr.getValue('credit_rate'),

                credit_cap:
                    gr.getValue('credit_cap'),

                currency_code:
                    gr.getValue('currency_code'),

                exclusion_rule:
                    gr.getValue('exclusion_rule')
            });
        }

        // Missing or overlapping contracts require review.

        if (candidates.length === 0) {
            return review('No applicable active contract found.');
        }

        if (candidates.length > 1) {
            return review('Multiple overlapping contracts require review.');
        }

        var contract = candidates[0];

        if (contract.effective_from > start ||
            (contract.effective_to !== null &&
             contract.effective_to < end)) {
            return review('Contract does not cover the complete outage.');
        }

        var calculationInput = {};

        for (var key in input) {

            if (Object.prototype.hasOwnProperty.call(input, key)) {

                calculationInput[key] = input[key];
            }
        }

        // Use actual stored contract terms.

        calculationInput.customer = customer;
        calculationInput.service = service;
        calculationInput.contract = contract;

        var result = this.calculate(calculationInput);

        result.contract_sys_id = contract.sys_id;
        result.contract_name = contract.contract_name;
        result.contract_version =
            Number(contract.contract_version);

        result.monthly_charge = contract.monthly_charge;
        result.credit_rate = contract.credit_rate;
        result.credit_cap = contract.credit_cap;

        return result;
    },

    type: 'IntelliNowSLACalculator'
};
