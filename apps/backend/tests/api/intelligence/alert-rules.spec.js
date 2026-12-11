// Threshold boundaries, N/A handling, confidence gating and routing order for the alert rules.
// No database access. Alerts are raised from the scores the intelligence and confidence
// services return, compared with the GM-AI-001 v2.1 bands.
import { test, expect } from '@playwright/test';
import {
    applyConfidenceGate,
    confidenceMetadata,
    delayBand,
    evaluateProjectConditions,
    healthBand,
    resolveAssignee,
    riskBand,
    routingNote,
    shouldAutoEscalate,
    targetRoleForAlert,
    targetRoleForSeverity,
} from '../../../utils/intelligence/alertRules.util.js';

const project = { name: 'Atlas', status: 'ACTIVE' };

// The shape each service returns, with only the fields the rules read.
const health = (score) => ({ score, status: 'x', components: { schedule: 1 } });
const risk = (score, factors = {}) => ({ score, level: 'x', factors });
const delay = (score) => ({ score, category: 'x', indicators: { timelineConsumption: 1 } });
const confidence = (confidenceScore, rating) => ({ confidenceScore, rating });

const conditionsFor = (scores) => evaluateProjectConditions(project, scores);
const conditionFor = (scores, key) => conditionsFor(scores).find((c) => c.key === key);
const severityOf = (scores, key) => conditionFor(scores, key)?.severity ?? null;

test.describe('Alert rules: bands (checked to two decimals)', () => {
    test('health: 0-59.99 Critical, 60-79.99 Needs Attention, 80-100 Healthy', () => {
        expect([0, 59.99, 59.994].map(healthBand)).toEqual(['CRITICAL', 'CRITICAL', 'CRITICAL']);
        expect([60, 79.99, 79.994].map(healthBand)).toEqual(['NEEDS_ATTENTION', 'NEEDS_ATTENTION', 'NEEDS_ATTENTION']);
        expect([80, 100].map(healthBand)).toEqual(['HEALTHY', 'HEALTHY']);
        expect(healthBand(null)).toBeNull();
    });

    test('risk: <= 30 Low, <= 70 Medium, <= 89 High, above Critical', () => {
        expect([0, 29.99, 30, 30.004].map(riskBand)).toEqual(['LOW', 'LOW', 'LOW', 'LOW']);
        expect([30.01, 70].map(riskBand)).toEqual(['MEDIUM', 'MEDIUM']);
        expect([70.01, 89].map(riskBand)).toEqual(['HIGH', 'HIGH']);
        expect([89.01, 100].map(riskBand)).toEqual(['CRITICAL', 'CRITICAL']);
        expect(riskBand(undefined)).toBeNull();
    });

    test('delay risk: <= 49 Low, <= 69 Moderate, <= 84 High, above Critical', () => {
        expect([49, 49.004].map(delayBand)).toEqual(['LOW', 'LOW']);
        expect([49.01, 69].map(delayBand)).toEqual(['MODERATE', 'MODERATE']);
        expect([69.01, 84].map(delayBand)).toEqual(['HIGH', 'HIGH']);
        expect([84.01, 100].map(delayBand)).toEqual(['CRITICAL', 'CRITICAL']);
        expect(delayBand(Number.NaN)).toBeNull();
    });
});

test.describe('Alert rules: health score', () => {
    test('raises a HIGH alert below 80 and a CRITICAL alert below 60', () => {
        expect(severityOf({ health: health(80) }, 'health')).toBeNull();
        expect(severityOf({ health: health(79.99) }, 'health')).toBe('HIGH');
        expect(severityOf({ health: health(60) }, 'health')).toBe('HIGH');
        expect(severityOf({ health: health(59.99) }, 'health')).toBe('CRITICAL');
    });

    test('carries the score, classification and routing, and a critical one goes to the Business Owner and Sponsor', () => {
        const warning = conditionFor({ health: health(76.5) }, 'health');
        expect(warning.category).toBe('HEALTH');
        expect(warning.metadata).toMatchObject({
            score: 76.5,
            classification: 'Needs Attention',
            formulaVersion: 'GM-AI-001 v2.1',
            routing: { role: 'PM', slaHours: 12 },
        });
        const critical = conditionFor({ health: health(40) }, 'health');
        expect(critical.metadata.routing).toEqual({
            role: 'ADMIN', guideTarget: 'Business Owner and Sponsor', slaHours: 0,
        });
    });
});

test.describe('Alert rules: risk score', () => {
    test('raises alerts by band with the approved routing', () => {
        expect(severityOf({ risk: risk(30) }, 'risk:score')).toBeNull();
        const medium = conditionFor({ risk: risk(55) }, 'risk:score');
        const high = conditionFor({ risk: risk(81.7) }, 'risk:score');
        const critical = conditionFor({ risk: risk(95) }, 'risk:score');
        expect([medium.severity, high.severity, critical.severity]).toEqual(['MEDIUM', 'HIGH', 'CRITICAL']);
        expect(medium.metadata.routing.role).toBe('PM');
        expect(high.metadata.routing).toEqual({ role: 'ADMIN', guideTarget: 'Business Owner', slaHours: 4 });
        expect(critical.metadata.routing).toEqual({ role: 'ADMIN', guideTarget: 'Executive Sponsor', slaHours: 0 });
        expect(high.category).toBe('RISK');
        expect(high.metadata.riskScore).toBe(81.7);
    });

    test('a High risk score alert escalates automatically; a Medium one does not', () => {
        expect(shouldAutoEscalate(conditionFor({ risk: risk(81.7) }, 'risk:score'))).toBe(true);
        expect(shouldAutoEscalate(conditionFor({ risk: risk(55) }, 'risk:score'))).toBe(false);
    });
});

test.describe('Alert rules: delay risk', () => {
    test('raises alerts by band; only Critical goes to the Executive Sponsor', () => {
        expect(severityOf({ delayRisk: delay(49) }, 'schedule:delay-risk')).toBeNull();
        const moderate = conditionFor({ delayRisk: delay(60) }, 'schedule:delay-risk');
        const high = conditionFor({ delayRisk: delay(80) }, 'schedule:delay-risk');
        const critical = conditionFor({ delayRisk: delay(90) }, 'schedule:delay-risk');
        expect([moderate.severity, high.severity, critical.severity]).toEqual(['MEDIUM', 'HIGH', 'CRITICAL']);
        expect(high.metadata.routing.guideTarget).toBe('Project Manager');
        expect(critical.metadata.routing.guideTarget).toBe('Executive Sponsor');
        expect(critical.category).toBe('SCHEDULE');
    });
});

test.describe('Alert rules: resource constraint and milestone risk factors', () => {
    test('are raised from the factors of the risk score on the Risk Score bands', () => {
        const scores = { risk: risk(20, { resourceConstraintRisk: 55, milestoneRisk: 75 }) };
        const resource = conditionFor(scores, 'resource:project');
        const milestone = conditionFor(scores, 'milestone:risk');
        expect([resource.category, resource.severity]).toEqual(['RESOURCE', 'MEDIUM']);
        expect([milestone.category, milestone.severity]).toEqual(['MILESTONE', 'HIGH']);
        expect(resource.metadata.resourceConstraintRisk).toBe(55);
        expect(milestone.metadata.milestoneRisk).toBe(75);
    });

    test('rise with the factor and stay quiet at Low', () => {
        const severityFor = (value) => severityOf({ risk: risk(20, { milestoneRisk: value }) }, 'milestone:risk');
        expect(severityFor(30)).toBeNull();
        expect(severityFor(50)).toBe('MEDIUM');
        expect(severityFor(75)).toBe('HIGH');
        expect(severityFor(100)).toBe('CRITICAL');
    });
});

test.describe('Alert rules: confidence', () => {
    test('HIGH confidence raises no alert; lower ratings raise MEDIUM, HIGH and CRITICAL', () => {
        expect(severityOf({ confidence: confidence(85, 'HIGH') }, 'confidence:level')).toBeNull();
        expect(severityOf({ confidence: confidence(77, 'MEDIUM_VERIFY') }, 'confidence:level')).toBe('MEDIUM');
        expect(severityOf({ confidence: confidence(65, 'MEDIUM_RESTRICTED') }, 'confidence:level')).toBe('HIGH');
        expect(severityOf({ confidence: confidence(40, 'LOW_HOLD') }, 'confidence:level')).toBe('CRITICAL');
    });

    test('is filed under RISK (internal) and records the score and rating', () => {
        const alert = conditionFor({ confidence: confidence(65, 'MEDIUM_RESTRICTED') }, 'confidence:level');
        expect(alert.category).toBe('RISK');
        expect(alert.metadata).toMatchObject({ confidenceScore: 65, confidenceRating: 'MEDIUM_RESTRICTED' });
    });
});

test.describe('Alert rules: N/A scores raise nothing', () => {
    test('missing, null and non-numeric scores raise no alert', () => {
        expect(conditionsFor({})).toEqual([]);
        expect(conditionsFor(undefined)).toEqual([]);
        expect(conditionsFor({ health: null, risk: null, delayRisk: null, confidence: null })).toEqual([]);
        // What the services return when required data is not recorded
        expect(
            conditionsFor({
                health: { score: null, status: 'Incomplete / Score unavailable' },
                risk: { score: null, level: 'UNAVAILABLE', factors: { milestoneRisk: null, resourceConstraintRisk: null } },
                delayRisk: { score: null, category: 'UNAVAILABLE' },
                confidence: { confidenceScore: null, rating: undefined },
            }),
        ).toEqual([]);
        expect(conditionsFor({ health: health(Number.NaN), risk: risk('90') })).toEqual([]);
    });

    test('only ACTIVE projects are evaluated', () => {
        expect(evaluateProjectConditions({ ...project, status: 'COMPLETED' }, { health: health(10) })).toEqual([]);
    });

    test('one project can raise several alerts at once, each with its own key', () => {
        const keys = conditionsFor({
            health: health(50),
            risk: risk(75, { resourceConstraintRisk: 60, milestoneRisk: 80 }),
            delayRisk: delay(70),
            confidence: confidence(70, 'MEDIUM_RESTRICTED'),
        }).map((c) => c.key);
        expect(keys.sort()).toEqual([
            'confidence:level', 'health', 'milestone:risk', 'resource:project', 'risk:score', 'schedule:delay-risk',
        ]);
    });
});

test.describe('Alert rules: confidence gate (GM-AI-001 section 6)', () => {
    test('HIGH allows automation; MEDIUM_VERIFY allows it but asks the PM to verify', () => {
        expect(applyConfidenceGate('HIGH')).toEqual({ allowAutoEscalate: true, verifyTag: false, missingDataNotice: false });
        expect(applyConfidenceGate('MEDIUM_VERIFY')).toMatchObject({ allowAutoEscalate: true, verifyTag: true });
    });

    test('MEDIUM_RESTRICTED and LOW_HOLD switch automation off and add a missing-data notice', () => {
        for (const rating of ['MEDIUM_RESTRICTED', 'LOW_HOLD']) {
            expect(applyConfidenceGate(rating)).toMatchObject({ allowAutoEscalate: false, missingDataNotice: true });
        }
    });

    test('a missing or unknown rating is treated as LOW_HOLD', () => {
        for (const rating of [undefined, null, 'BOGUS']) {
            expect(applyConfidenceGate(rating).allowAutoEscalate).toBe(false);
        }
        expect(confidenceMetadata(null)).toEqual({
            score: null, rating: 'LOW_HOLD', pmVerificationRequired: true, missingDataNotice: true, autoEscalationAllowed: false,
        });
    });

    test('confidenceMetadata records the score and what the rating allows', () => {
        expect(confidenceMetadata({ score: 82.5, rating: 'HIGH' })).toEqual({
            score: 82.5, rating: 'HIGH', pmVerificationRequired: false, missingDataNotice: false, autoEscalationAllowed: true,
        });
    });
});

test.describe('Alert rules: escalation routing', () => {
    const user = (id, role, isDeleted = false) => ({ id, role, isDeleted });
    const creator = user('creator', 'PM');
    const memberPm = user('member', 'PM');
    const anyPm = user('any-pm', 'PM');
    const anyAdmin = user('admin', 'ADMIN');
    const route = (targetRole, candidates) => {
        const result = resolveAssignee({ targetRole, ...candidates });
        return [result.targetRole, result.assignee?.id ?? null];
    };

    test('CRITICAL routes to ADMIN, everything else to PM', () => {
        expect(targetRoleForSeverity('CRITICAL')).toBe('ADMIN');
        for (const severity of ['HIGH', 'MEDIUM', 'LOW', undefined]) {
            expect(targetRoleForSeverity(severity)).toBe('PM');
        }
    });

    test('guide routing overrides the severity fallback', () => {
        const alert = (severity, routing, category = 'HEALTH') => ({
            severity, category, metadata: JSON.stringify(routing ? { routing } : {}),
        });
        const pm = { role: 'PM', guideTarget: 'Project Manager', slaHours: 12 };
        const owner = { role: 'ADMIN', guideTarget: 'Business Owner', slaHours: 4 };
        const sponsor = { role: 'ADMIN', guideTarget: 'Executive Sponsor', slaHours: 0 };

        expect(targetRoleForAlert(alert('HIGH', pm))).toBe('PM');
        expect(targetRoleForAlert(alert('HIGH', owner, 'RISK'))).toBe('ADMIN');
        expect(targetRoleForAlert(alert('CRITICAL', sponsor, 'RISK'))).toBe('ADMIN');
        // No stored routing: CRITICAL goes to ADMIN, everything else to PM
        expect(targetRoleForAlert(alert('CRITICAL', null))).toBe('ADMIN');
        expect(targetRoleForAlert(alert('HIGH', null))).toBe('PM');
        expect(targetRoleForAlert({ severity: 'HIGH', metadata: 'not json' })).toBe('PM');
        expect(targetRoleForAlert(undefined)).toBe('PM');
    });

    test('auto-escalation: CRITICAL alerts and High risk-score alerts only', () => {
        expect(shouldAutoEscalate({ severity: 'CRITICAL', category: 'SCHEDULE' })).toBe(true);
        expect(shouldAutoEscalate({ severity: 'HIGH', category: 'RISK' })).toBe(true);
        for (const category of ['HEALTH', 'SCHEDULE', 'RESOURCE', 'MILESTONE']) {
            expect(shouldAutoEscalate({ severity: 'HIGH', category }), category).toBe(false);
        }
        expect(shouldAutoEscalate({ severity: 'MEDIUM', category: 'RISK' })).toBe(false);
    });

    test('escalation note records the guide target and SLA', () => {
        const note = (routing) => routingNote({ metadata: JSON.stringify({ routing }) });
        expect(note({ guideTarget: 'Business Owner', slaHours: 4 })).toBe('Guide target: Business Owner. SLA: 4h.');
        expect(note({ guideTarget: 'Executive Sponsor', slaHours: 0 })).toBe('Guide target: Executive Sponsor. SLA: immediate.');
        expect(routingNote({ metadata: '{}' })).toBeNull();
    });

    test('PM order: creator, member, any PM, then ADMIN', () => {
        expect(route('PM', { creator, memberPm, anyPm, anyAdmin })).toEqual(['PM', 'creator']);
        expect(route('PM', { creator: user('c', 'ADMIN'), memberPm, anyPm, anyAdmin })).toEqual(['PM', 'member']);
        expect(route('PM', { creator: user('c', 'PM', true), anyPm, anyAdmin })).toEqual(['PM', 'any-pm']);
        expect(route('PM', { anyAdmin })).toEqual(['ADMIN', 'admin']);
    });

    test('ADMIN route never picks a PM, and stays unassigned without an ADMIN', () => {
        expect(route('ADMIN', { creator, memberPm, anyPm, anyAdmin })).toEqual(['ADMIN', 'admin']);
        expect(route('ADMIN', { creator, memberPm, anyPm })).toEqual(['ADMIN', null]);
        expect(route('PM', {})).toEqual(['PM', null]);
    });
});
