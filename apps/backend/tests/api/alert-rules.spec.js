// Threshold boundaries, N/A handling, confidence gating and routing order for the alert rules.
// No database access. Scores follow GM-AI-001 v2.1.
import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import {
    applyConfidenceGate,
    confidenceMetadata,
    daysUntil,
    evaluateProjectConditions,
    resolveAssignee,
    routingNote,
    shouldAutoEscalate,
    targetRoleForAlert,
    targetRoleForSeverity,
} from '../../utils/alertRules.util.js';
import { dataQualityRisk } from '../../utils/projectRisk.util.js';

const NOW = new Date('2026-06-15T12:00:00Z');
const inDays = (days) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);

const makeTask = (overrides = {}) => ({
    id: randomUUID(),
    status: 'TODO',
    isBlocked: false,
    isDeleted: false,
    dueDate: null,
    assigneeId: null,
    assignee: null,
    phaseId: null,
    ...overrides,
});
const makeTasks = (count, overrides) => Array.from({ length: count }, () => makeTask(overrides));
// `done` completed tasks out of `total`
const progress = (done, total, overrides = {}) => [
    ...makeTasks(done, { ...overrides, status: 'DONE' }),
    ...makeTasks(total - done, overrides),
];
// Active tasks with confirmed dates that are on schedule: Schedule Health is 100
const scheduled = (count, overrides = {}) =>
    makeTasks(count, { startDate: inDays(-5), dueDate: inDays(10), forecastCompletionDate: inDays(10), ...overrides });
const makeProject = (overrides = {}) => ({
    id: 'project-1',
    name: 'Rules',
    status: 'ACTIVE',
    endDate: null,
    tasks: [],
    phases: [],
    ...overrides,
});
const milestone = (days) => ({ id: randomUUID(), status: 'OPEN', targetDate: inDays(days) });
const missed = () => milestone(-3);
const onTrack = () => milestone(10);
const blockAll = (tasks, severity = 'CRITICAL') =>
    tasks.map((t) => ({ blockedTaskId: t.id, severity, status: 'OPEN' }));

const conditionsFor = (project, inputs) => evaluateProjectConditions(makeProject(project), NOW, inputs);
const conditionFor = (project, key, inputs) => conditionsFor(project, inputs).find((c) => c.key === key);
const severityOf = (project, key, inputs) => conditionFor(project, key, inputs)?.severity ?? null;

test.describe('Alert rules: health (Formula A)', () => {
    // Capacity 100 / effort 50 gives Resource Health 100; on-schedule tasks give Schedule Health 100
    const healthy = (tasks = scheduled(4)) => ({ availableCapacity: 100, assignedEffort: 50, tasks });

    test('a healthy project raises no health alert', () => {
        expect(severityOf(healthy(), 'health', { milestones: [onTrack()], blockers: [] })).toBeNull();
    });

    test('0-59 Critical, 60-79 Needs Attention, 80-100 Healthy', () => {
        // Missed milestones only: 0.35x100 + 0.30x0 + 0.20x100 + 0.15x100 = 70
        const attention = conditionFor(healthy(), 'health', { milestones: [missed()], blockers: [] });
        expect(attention.severity).toBe('HIGH');
        expect(attention.metadata.score).toBeCloseTo(70, 8);
        expect(attention.metadata.classification).toBe('Needs Attention');
        expect(attention.metadata.routing).toEqual({ role: 'PM', guideTarget: 'Project Manager', slaHours: 12 });

        // Missed milestones and every task critically blocked: 35 + 0 + 0 + 15 = 50
        const tasks = scheduled(4);
        const critical = conditionFor(healthy(tasks), 'health', { milestones: [missed()], blockers: blockAll(tasks) });
        expect(critical.severity).toBe('CRITICAL');
        expect(critical.metadata.score).toBeCloseTo(50, 8);
        expect(critical.metadata.classification).toBe('Critical');
        expect(critical.metadata.routing).toEqual({ role: 'ADMIN', guideTarget: 'Business Owner and Sponsor', slaHours: 0 });
    });

    test('80 is Healthy and exactly 60 is Needs Attention', () => {
        // 2 of 3 milestones missed: milestone health 33.33, score 80.00
        const twoOfThree = { milestones: [missed(), missed(), onTrack()], blockers: [] };
        expect(severityOf(healthy(), 'health', twoOfThree)).toBeNull();

        // Half the tasks blocked (two Critical blockers): dependency risk 50, with missed milestones: 35 + 0 + 10 + 15 = 60
        const tasks = scheduled(4);
        const blockers = blockAll(tasks.slice(0, 2));
        const atSixty = conditionFor(healthy(tasks), 'health', { milestones: [missed()], blockers });
        expect(atSixty.metadata.score).toBeCloseTo(60, 8);
        expect(atSixty.severity).toBe('HIGH');
    });

    test('the health alert lists its four components and the formula version', () => {
        const alert = conditionFor(healthy(), 'health', { milestones: [missed()], blockers: [] });
        expect(alert.metadata.formulaVersion).toBe('GM-AI-001 v2.1');
        expect(alert.metadata.components).toEqual({ schedule: 100, milestone: 0, dependency: 100, resource: 100 });
    });

    test('N/A until all four components exist: no alert, never defaulted to 0 or 100', () => {
        const tasks = scheduled(4);
        const missingMilestones = { blockers: [] };
        const missingBlockers = { milestones: [missed()] };
        expect(severityOf(healthy(tasks), 'health', missingMilestones)).toBeNull();
        expect(severityOf(healthy(tasks), 'health', missingBlockers)).toBeNull();
        expect(severityOf({ ...healthy(tasks), availableCapacity: null }, 'health', { milestones: [missed()], blockers: [] })).toBeNull();
        // Schedule Health needs task start dates and actual or forecast dates
        expect(severityOf(healthy(makeTasks(4, { dueDate: inDays(10) })), 'health', { milestones: [missed()], blockers: [] })).toBeNull();
        expect(severityOf(healthy([]), 'health', { milestones: [missed()], blockers: [] })).toBeNull();
    });
});

test.describe('Alert rules: N/A inputs raise nothing', () => {
    test('no milestone table, blocker table or capacity: health, milestone, risk, delay and resource alerts stay N/A', () => {
        const person = { assigneeId: 'a', assignee: { id: 'a', fullName: 'A', isDeleted: false } };
        const phases = [{ id: 'p1', name: 'Beta', status: 'ACTIVE', endDate: inDays(-5), isDeleted: false }];
        const tasks = [
            ...makeTasks(30, { ...person, status: 'BLOCKED', isBlocked: true, dueDate: inDays(-3), priority: 'URGENT' }),
            ...progress(10, 10),
        ];
        const project = makeProject({ tasks, phases, startDate: inDays(-50), endDate: inDays(50), baselineDurationDays: 100 });
        // Late phases are not milestones, the isBlocked flag is not a blocker, task counts are not capacity (QA-14)
        expect(evaluateProjectConditions(project, NOW)).toEqual([]);
    });

    test('Delay Risk and Risk Score need every component', () => {
        const base = {
            startDate: inDays(-50), endDate: inDays(50), baselineDurationDays: 100,
            availableCapacity: 100, assignedEffort: 130, createdByUserId: 'owner',
            tasks: makeTasks(10, { priority: 'URGENT' }),
        };
        const inputs = { milestones: [missed()], blockers: [] };
        const keys = (project, extra = inputs) => conditionsFor(project, extra).map((c) => c.key);
        expect(keys(base)).toContain('schedule:delay-risk');
        expect(keys(base)).toContain('risk:score');

        expect(keys(base, { blockers: [] })).not.toContain('risk:score'); // no milestones
        expect(keys(base, { blockers: [] })).not.toContain('schedule:delay-risk');
        expect(keys(base, { milestones: [missed()] })).not.toContain('risk:score'); // no blocker source
        expect(keys(base, { milestones: [missed()] })).toContain('schedule:delay-risk'); // delay needs neither blockers
        expect(keys({ ...base, baselineDurationDays: null })).not.toContain('schedule:delay-risk'); // no confirmed baseline (QA-08)
        expect(keys({ ...base, baselineDurationDays: null })).not.toContain('risk:score');
        expect(keys({ ...base, assignedEffort: null })).not.toContain('risk:score');
        expect(keys({ ...base, startDate: null })).not.toContain('schedule:delay-risk');
    });
});

test.describe('Alert rules: schedule', () => {
    test('only ACTIVE projects are evaluated', () => {
        for (const status of ['DRAFT', 'COMPLETED', 'ARCHIVED']) {
            const project = makeProject({
                status, endDate: inDays(-30), availableCapacity: 100, assignedEffort: 150, tasks: progress(0, 4),
            });
            expect(evaluateProjectConditions(project, NOW), status).toEqual([]);
        }
    });

    test('project overdue: HIGH from day 1, CRITICAL from day 7', () => {
        const cases = [[0, null], [-1, 'HIGH'], [-6, 'HIGH'], [-7, 'CRITICAL']];
        for (const [days, expected] of cases) {
            const project = { endDate: inDays(days), tasks: progress(1, 2) };
            expect(severityOf(project, 'schedule:overdue'), `day ${days}`).toBe(expected);
        }
        expect(severityOf({ endDate: inDays(-30), tasks: progress(2, 2) }, 'schedule:overdue')).toBeNull();
    });

    test('cancelled and deleted tasks are ignored', () => {
        const project = { endDate: inDays(-3), tasks: [...progress(3, 3), ...makeTasks(10, { isDeleted: true }), ...makeTasks(2, { status: 'CANCELLED' })] };
        expect(severityOf(project, 'schedule:overdue')).toBeNull();
    });

    test('daysUntil counts calendar days', () => {
        expect(daysUntil('2026-06-15T00:00:00Z', NOW)).toBe(0);
        expect(daysUntil('2026-06-14T23:59:59Z', NOW)).toBe(-1);
        expect(daysUntil('2026-06-16T00:00:00Z', NOW)).toBe(1);
    });
});

test.describe('Alert rules: resource (project capacity and effort)', () => {
    const severityFor = (capacity, effort) =>
        severityOf({ availableCapacity: capacity, assignedEffort: effort, tasks: progress(1, 2) }, 'resource:project');

    test('severity follows the utilisation bands: risk 30 is Low, 30.01-70 Medium, 70.01-89 High, above Critical', () => {
        expect(severityFor(100, 85)).toBeNull(); // risk 0
        expect(severityFor(100, 100)).toBeNull(); // risk 30 is Low
        expect(severityFor(100, 101)).toBe('MEDIUM'); // risk 32.5
        expect(severityFor(40, 44)).toBe('MEDIUM'); // VAL-03: risk 55
        expect(severityFor(100, 120)).toBe('HIGH'); // risk 80
        expect(severityFor(100, 129)).toBe('HIGH'); // risk 89
        expect(severityFor(100, 130)).toBe('CRITICAL'); // risk 90
    });

    test('is N/A without verified capacity and effort (QA-07, QA-14)', () => {
        for (const [capacity, effort] of [[null, 90], [100, null], [undefined, undefined], [0, 5], [-8, 5]]) {
            expect(severityFor(capacity, effort), `${capacity}/${effort}`).toBeNull();
        }
        // Many open tasks and many assignees are not capacity
        const person = { assigneeId: 'a', assignee: { id: 'a', fullName: 'A', isDeleted: false } };
        expect(conditionsFor({ tasks: makeTasks(40, person) }).filter((c) => c.category === 'RESOURCE')).toEqual([]);
    });

    test('carries the guide routing, the project figures and no subject user', () => {
        const medium = conditionFor({ availableCapacity: 40, assignedEffort: 44 }, 'resource:project');
        expect(medium.metadata).toMatchObject({ availableCapacity: 40, assignedEffort: 44, utilisation: 110, resourceConstraintRisk: 55, formulaVersion: 'GM-AI-001 v2.1' });
        expect(medium.metadata.routing).toEqual({ role: 'PM', guideTarget: 'Project Manager', slaHours: 12 });
        expect(medium.subjectUserId).toBeUndefined();

        const high = conditionFor({ availableCapacity: 100, assignedEffort: 120 }, 'resource:project');
        expect(high.metadata.routing).toEqual({ role: 'ADMIN', guideTarget: 'Business Owner', slaHours: 4 });
        const critical = conditionFor({ availableCapacity: 100, assignedEffort: 130 }, 'resource:project');
        expect(critical.metadata.routing).toEqual({ role: 'ADMIN', guideTarget: 'Executive Sponsor', slaHours: 0 });
    });
});

test.describe('Alert rules: milestone risk', () => {
    const severityForMilestones = (milestones) => severityOf({ tasks: [] }, 'milestone:risk', { milestones });

    test('Milestone Risk bands: 0-30 none, 30.01-70 Medium, 70.01-89 High, above 89 Critical', () => {
        expect(severityForMilestones([onTrack(), onTrack()])).toBeNull(); // risk 0
        expect(severityForMilestones([missed(), onTrack()])).toBe('MEDIUM'); // risk 50
        expect(severityForMilestones([missed(), missed(), missed(), onTrack()])).toBe('HIGH'); // risk 75
        expect(severityForMilestones([missed()])).toBe('CRITICAL'); // risk 100
    });

    test('is N/A without milestone records: late phases are not milestones', () => {
        const phases = [{ id: 'p1', name: 'Late', status: 'ACTIVE', endDate: inDays(-9), isDeleted: false }];
        expect(severityOf({ tasks: [], phases }, 'milestone:risk')).toBeNull();
        expect(severityForMilestones([])).toBeNull();
        expect(severityForMilestones([{ ...missed(), targetDate: null }])).toBeNull();
    });

    test('rises as more milestones are missed', () => {
        const [first, second] = [
            conditionFor({ tasks: [] }, 'milestone:risk', { milestones: [missed(), onTrack()] }),
            conditionFor({ tasks: [] }, 'milestone:risk', { milestones: [missed(), missed(), onTrack()] }),
        ];
        expect(first.metadata.milestoneRisk).toBeCloseTo(50, 8);
        expect(second.metadata.milestoneRisk).toBeCloseTo(66.67, 2);
        expect(first.category).toBe('MILESTONE');
    });
});

test.describe('Alert rules: Delay Risk and Risk Score', () => {
    // 100 day baseline, half elapsed, one missed milestone, every task URGENT and critically blocked
    const tasks = makeTasks(10, { priority: 'URGENT' });
    const riskProject = (extra = {}) => ({
        createdByUserId: 'owner', startDate: inDays(-50), endDate: inDays(50), baselineDurationDays: 100,
        availableCapacity: 100, assignedEffort: 130, milestones: 'Beta', tasks, ...extra,
    });
    const inputs = { milestones: [missed()], blockers: blockAll(tasks) };

    test('raise alerts with their approved bands and routing', () => {
        // Delay = 0.4x50 + 0.3x100 + 0.2x100 + 0.1x90 = 79 (High)
        // Risk  = 0.3x79 + 0.25x100 + 0.2x90 + 0.15x100 + 0.1x0 = 81.7 (High)
        const conditions = conditionsFor(riskProject(), inputs);
        const delay = conditions.find((c) => c.key === 'schedule:delay-risk');
        const risk = conditions.find((c) => c.key === 'risk:score');

        expect(delay.severity).toBe('HIGH');
        expect(delay.metadata.predictedDelayRisk).toBeCloseTo(79, 2);
        expect(delay.metadata.routing.guideTarget).toBe('Project Manager');
        expect(risk.severity).toBe('HIGH');
        expect(risk.metadata.riskScore).toBeCloseTo(81.7, 2);
        expect(risk.metadata.routing).toEqual({ role: 'ADMIN', guideTarget: 'Business Owner', slaHours: 4 });
        expect(risk.metadata.formulaVersion).toBe('GM-AI-001 v2.1');
        expect(risk.metadata.components.dependencyRisk).toBe(100);
    });

    test('a score above 89 is Critical and routes to the Executive Sponsor', () => {
        // Timeline 100, every input at its maximum: delay 100, risk 0.3x100 + 25 + 20 + 15 = 90
        const project = riskProject({ startDate: inDays(-100), assignedEffort: 1000 });
        const risk = conditionFor(project, 'risk:score', inputs);
        const delay = conditionFor(project, 'schedule:delay-risk', inputs);
        expect(risk.severity).toBe('CRITICAL');
        expect(risk.metadata.riskScore).toBeGreaterThan(89);
        expect(risk.metadata.routing).toEqual({ role: 'ADMIN', guideTarget: 'Executive Sponsor', slaHours: 0 });
        expect(delay.severity).toBe('CRITICAL');
        expect(delay.metadata.routing.guideTarget).toBe('Executive Sponsor');
    });

    test('Low scores raise nothing', () => {
        const calm = riskProject({ tasks: makeTasks(10, { priority: 'LOW' }), assignedEffort: 50 });
        const keys = conditionsFor(calm, { milestones: [onTrack()], blockers: [] }).map((c) => c.key);
        expect(keys).not.toContain('risk:score');
        expect(keys).not.toContain('schedule:delay-risk');
    });

    test('data quality risk counts only missing mandatory fields', () => {
        const project = {
            name: 'P', createdByUserId: 'u', status: 'ACTIVE',
            startDate: NOW, endDate: inDays(5), milestones: 'Beta', phases: [],
        };
        const open = makeTasks(4);
        expect(dataQualityRisk(project, open)).toBe(0);
        // one of 6 project fields + 4 task statuses missing
        expect(dataQualityRisk({ ...project, startDate: null }, open)).toBeCloseTo(10, 8);
    });
});

test.describe('Alert rules: confidence gate (GM-AI-001 section 6)', () => {
    test('High allows full automation, Medium (Verify) adds the PM verification tag', () => {
        expect(applyConfidenceGate('HIGH')).toEqual({ allowAutoEscalate: true, verifyTag: false, missingDataNotice: false });
        expect(applyConfidenceGate('MEDIUM_VERIFY')).toEqual({ allowAutoEscalate: true, verifyTag: true, missingDataNotice: false });
    });

    test('Medium (Restricted) and Low (Hold) disable automatic escalation and show a missing-data notice', () => {
        for (const rating of ['MEDIUM_RESTRICTED', 'LOW_HOLD']) {
            expect(applyConfidenceGate(rating), rating).toMatchObject({ allowAutoEscalate: false, missingDataNotice: true });
        }
    });

    test('a missing or unknown rating is treated as Low (Hold)', () => {
        for (const rating of [undefined, null, '', 'high', 'SOMETHING']) {
            expect(applyConfidenceGate(rating).allowAutoEscalate, String(rating)).toBe(false);
        }
        expect(confidenceMetadata(null)).toEqual({
            score: null, rating: 'LOW_HOLD', pmVerificationRequired: true, missingDataNotice: true, autoEscalationAllowed: false,
        });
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
