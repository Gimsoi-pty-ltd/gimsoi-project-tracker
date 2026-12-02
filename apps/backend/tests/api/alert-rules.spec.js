// Threshold boundaries and routing order for the alert rules. No database access.
import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import {
    daysUntil,
    evaluateProjectConditions,
    resolveAssignee,
    routingNote,
    shouldAutoEscalate,
    targetRoleForAlert,
    targetRoleForSeverity,
} from '../../utils/alertRules.util.js';
import {
    dataQualityRisk,
    delayBand,
    dependencyRisk,
    milestoneRisk,
    predictedDelayRisk,
    projectResourceConstraintRisk,
    resourceConstraintRisk,
    resourceHealth,
    resourceUtilisation,
    riskBand,
    riskScore,
} from '../../utils/projectRisk.util.js';
import { DELAY_WEIGHTS, RISK_SCORE_WEIGHTS } from '../../constants/alert.constants.js';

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
const makeProject = (overrides = {}) => ({
    id: 'project-1',
    name: 'Rules',
    status: 'ACTIVE',
    endDate: null,
    tasks: [],
    phases: [],
    ...overrides,
});
const conditionFor = (project, key) =>
    evaluateProjectConditions(makeProject(project), NOW).find((c) => c.key === key);
const severityOf = (project, key) => conditionFor(project, key)?.severity ?? null;

test.describe('Alert rules: threshold boundaries', () => {
    test('health: 0-59 Critical, 60-79 Needs Attention, 80-100 Healthy', () => {
        const cases = [
            [0, 'CRITICAL', 'Critical'],
            [59, 'CRITICAL', 'Critical'],
            [60, 'HIGH', 'Needs Attention'],
            [79, 'HIGH', 'Needs Attention'],
            [80, null, null],
            [100, null, null],
        ];
        for (const [done, severity, classification] of cases) {
            const condition = conditionFor({ tasks: progress(done, 100) }, 'health');
            expect(condition?.severity ?? null, `score ${done}`).toBe(severity);
            expect(condition?.metadata.classification ?? null, `score ${done}`).toBe(classification);
        }
    });

    test('health: the overdue penalty starts only after the due day', () => {
        const tasks = progress(85, 100);
        expect(severityOf({ tasks, endDate: NOW }, 'health')).toBeNull();
        expect(severityOf({ tasks, endDate: inDays(-1) }, 'health')).toBe('HIGH');
    });

    test('health: skipped without tasks; cancelled and deleted tasks are ignored', () => {
        expect(severityOf({ tasks: [] }, 'health')).toBeNull();
        expect(severityOf({ tasks: makeTasks(3, { status: 'CANCELLED' }) }, 'health')).toBeNull();
        const tasks = [...progress(3, 3), ...makeTasks(10, { isDeleted: true })];
        expect(severityOf({ tasks }, 'health')).toBeNull();
    });

    test('only ACTIVE projects are evaluated', () => {
        for (const status of ['DRAFT', 'COMPLETED', 'ARCHIVED']) {
            const project = makeProject({ status, endDate: inDays(-30), tasks: progress(0, 4) });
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

    test('task counts alone never raise resource, risk or delay alerts (QA-14)', () => {
        const person = { assigneeId: 'a', assignee: { id: 'a', fullName: 'A', isDeleted: false } };
        const tasks = [
            ...makeTasks(30, { ...person, status: 'BLOCKED', dueDate: inDays(-3), priority: 'URGENT' }),
            ...progress(10, 10),
        ];
        const categories = evaluateProjectConditions(makeProject({ tasks }), NOW).map((c) => c.category);
        expect(categories).not.toContain('RESOURCE');
        expect(categories).not.toContain('RISK');
        const keys = evaluateProjectConditions(makeProject({ tasks }), NOW).map((c) => c.key);
        expect(keys).not.toContain('schedule:delay-risk');
    });

    test('health alerts carry the guide routing', () => {
        const critical = conditionFor({ tasks: progress(0, 10) }, 'health');
        expect(critical.metadata.routing).toEqual({
            role: 'ADMIN',
            guideTarget: 'Business Owner and Sponsor',
            slaHours: 0,
        });
        const attention = conditionFor({ tasks: progress(7, 10) }, 'health');
        expect(attention.metadata.routing).toEqual({ role: 'PM', guideTarget: 'Project Manager', slaHours: 12 });
    });

    test('milestone: MEDIUM within 3 days under 50%, HIGH once overdue', () => {
        const milestone = (days, done, status = 'ACTIVE') => ({
            phases: [{ id: 'phase-1', name: 'Beta', status, endDate: inDays(days), isDeleted: false }],
            tasks: progress(done, 100, { phaseId: 'phase-1' }),
        });
        const cases = [[4, 0, null], [3, 49, 'MEDIUM'], [3, 50, null], [0, 0, 'MEDIUM'], [-1, 99, 'HIGH']];
        for (const [days, done, expected] of cases) {
            expect(severityOf(milestone(days, done), 'milestone:phase-1'), `${days} days, ${done}%`).toBe(expected);
        }
        expect(severityOf(milestone(-10, 0, 'COMPLETED'), 'milestone:phase-1')).toBeNull();
    });

    test('daysUntil counts calendar days', () => {
        expect(daysUntil('2026-06-15T00:00:00Z', NOW)).toBe(0);
        expect(daysUntil('2026-06-14T23:59:59Z', NOW)).toBe(-1);
        expect(daysUntil('2026-06-16T00:00:00Z', NOW)).toBe(1);
    });
});

test.describe('GM-AI-001 calculations', () => {
    const fullTask = (overrides = {}) =>
        makeTask({ assigneeId: 'a', assignee: { id: 'a', fullName: 'Ada', isDeleted: false }, ...overrides });

    test('weights sum to 1', () => {
        const sum = (weights) => Object.values(weights).reduce((a, b) => a + b, 0);
        expect(sum(RISK_SCORE_WEIGHTS)).toBeCloseTo(1, 10);
        expect(sum(DELAY_WEIGHTS)).toBeCloseTo(1, 10);
    });

    test('resource utilisation is N/A without verified capacity and effort (QA-07, QA-14)', () => {
        expect(resourceUtilisation(100, 85)).toBe(85);
        for (const [capacity, effort] of [[null, 10], [100, null], [undefined, undefined], [0, 10], [-5, 10], ['8', 4]]) {
            expect(resourceUtilisation(capacity, effort), `${capacity}/${effort}`).toBeNull();
        }
        expect(resourceConstraintRisk(null)).toBeNull();
        expect(resourceHealth(null)).toBeNull();
        expect(resourceHealth(30)).toBe(70);
    });

    test('resource constraint risk bands: 85, 100 and 120', () => {
        const cases = [[0, 0], [85, 0], [85.5, 1], [100, 30], [101, 32.5], [120, 80], [121, 81], [140, 100], [500, 100]];
        for (const [utilisation, expected] of cases) {
            expect(resourceConstraintRisk(utilisation), `U ${utilisation}`).toBeCloseTo(expected, 8);
        }
    });

    test('risk score bands: <= 30, <= 70, <= 89, above (QA-10, QA-11)', () => {
        const cases = [
            [0, 'LOW'], [30, 'LOW'], [30.01, 'MEDIUM'], [70, 'MEDIUM'],
            [70.01, 'HIGH'], [89, 'HIGH'], [89.01, 'CRITICAL'], [100, 'CRITICAL'],
        ];
        for (const [score, band] of cases) expect(riskBand(score), `score ${score}`).toBe(band);
        expect(riskBand(null)).toBeNull();
    });

    test('delay risk bands: <= 49, <= 69, <= 84, above', () => {
        const cases = [
            [0, 'LOW'], [49, 'LOW'], [49.01, 'MODERATE'], [69, 'MODERATE'],
            [69.01, 'HIGH'], [84, 'HIGH'], [84.01, 'CRITICAL'], [100, 'CRITICAL'],
        ];
        for (const [score, band] of cases) expect(delayBand(score), `score ${score}`).toBe(band);
        expect(delayBand(null)).toBeNull();
    });

    test('risk score uses the approved weights and never re-weights a missing component', () => {
        const components = {
            predictedDelayRisk: 80, milestoneRisk: 50, resourceConstraintRisk: 30,
            dependencyRisk: 20, dataQualityRisk: 10,
        };
        // 0.30x80 + 0.25x50 + 0.20x30 + 0.15x20 + 0.10x10
        expect(riskScore(components)).toBeCloseTo(46.5, 8);
        for (const key of Object.keys(components)) {
            expect(riskScore({ ...components, [key]: null }), key).toBeNull();
        }
    });

    test('predicted delay risk: weights, URGENT-only critical tasks (QA-09) and missing baseline (QA-08)', () => {
        const baseline = { startDate: NOW, endDate: inDays(10) };
        const tasks = [
            ...makeTasks(2, { priority: 'URGENT' }),
            ...makeTasks(4, { priority: 'HIGH' }),
        ];
        const inputs = { project: baseline, tasks, now: NOW, milestoneRisk: 0, resourceConstraintRisk: 0 };
        // Timeline 0; open critical = 2 of 6 x 200 = 66.67 (HIGH tasks excluded); 0.30 x 66.67 = 20
        expect(predictedDelayRisk(inputs)).toBeCloseTo(20, 8);
        // Open critical saturates at 100 when half the tasks are URGENT
        expect(predictedDelayRisk({ ...inputs, tasks: makeTasks(2, { priority: 'URGENT' }) })).toBeCloseTo(30, 8);

        expect(predictedDelayRisk({ ...inputs, project: { startDate: null, endDate: inDays(10) } })).toBeNull();
        expect(predictedDelayRisk({ ...inputs, project: { startDate: NOW, endDate: null } })).toBeNull();
        expect(predictedDelayRisk({ ...inputs, project: { startDate: NOW, endDate: NOW } })).toBeNull();
        expect(predictedDelayRisk({ ...inputs, milestoneRisk: null })).toBeNull();
        expect(predictedDelayRisk({ ...inputs, resourceConstraintRisk: null })).toBeNull();
        expect(predictedDelayRisk({ ...inputs, tasks: [] })).toBeNull();
    });

    test('dependency risk: N/A with no active tasks (QA-13); missing severity takes 8 points (QA-17)', () => {
        expect(dependencyRisk([])).toBeNull();
        expect(dependencyRisk(makeTasks(3, { status: 'CANCELLED', isBlocked: true }))).toBeNull();
        // 1 blocked of 10: BTR 10, BSP 8 -> 0.6 x 10 + 0.4 x 8
        const tasks = [...makeTasks(1, { isBlocked: true }), ...makeTasks(9)];
        expect(dependencyRisk(tasks)).toBeCloseTo(9.2, 8);
        expect(dependencyRisk(makeTasks(5))).toBe(0);
        expect(dependencyRisk(makeTasks(20, { status: 'BLOCKED' }))).toBe(100);
    });

    test('milestone risk: N/A when a phase is complete without a verified date (QA-06)', () => {
        const phase = (days, status = 'ACTIVE') => ({ id: randomUUID(), endDate: inDays(days), status, isDeleted: false });
        expect(milestoneRisk([], NOW)).toBeNull();
        expect(milestoneRisk([{ ...phase(5), endDate: null }], NOW)).toBeNull();
        expect(milestoneRisk([phase(5), phase(-9, 'COMPLETED')], NOW)).toBeNull();
        expect(milestoneRisk([phase(5)], NOW)).toBe(0);
        expect(milestoneRisk([phase(5), phase(-1)], NOW)).toBe(50);
        expect(milestoneRisk([phase(-1), phase(-2)], NOW)).toBe(100);
    });

    test('data quality risk counts only missing mandatory fields', () => {
        const project = {
            name: 'P', createdByUserId: 'u', status: 'ACTIVE',
            startDate: NOW, endDate: inDays(5), milestones: 'Beta', phases: [],
        };
        const tasks = makeTasks(4);
        expect(dataQualityRisk(project, tasks)).toBe(0);
        // one of 6 project fields + 4 task statuses missing
        expect(dataQualityRisk({ ...project, startDate: null }, tasks)).toBeCloseTo(10, 8);
    });

    test('project resource risk is N/A unless every assignee has capacity and effort', () => {
        const tasks = [fullTask(), fullTask({ assigneeId: 'b', assignee: { id: 'b', fullName: 'Bo', isDeleted: false } })];
        const both = { a: { capacity: 100, effort: 110 }, b: { capacity: 100, effort: 90 } };
        // The most loaded person sets the project: U 110 -> 30 + 10 x 2.5
        expect(projectResourceConstraintRisk(tasks, both)).toBeCloseTo(55, 8);
        expect(projectResourceConstraintRisk(tasks, { a: both.a })).toBeNull();
        expect(projectResourceConstraintRisk(tasks, {})).toBeNull();
        expect(projectResourceConstraintRisk(makeTasks(3), both)).toBeNull();
    });

    test('resource alerts: severity from utilisation, N/A without capacity (QA-07)', () => {
        const project = { tasks: progress(60, 60).concat([fullTask()]) };
        const severityFor = (entry) =>
            evaluateProjectConditions(makeProject(project), NOW, { capacityByUser: entry ? { a: entry } : {} })
                .find((c) => c.key === 'resource:a')?.severity ?? null;

        expect(severityFor({ capacity: 100, effort: 100 })).toBeNull(); // risk 30 is Low
        expect(severityFor({ capacity: 100, effort: 101 })).toBe('MEDIUM');
        expect(severityFor({ capacity: 100, effort: 120 })).toBe('HIGH'); // risk 80
        expect(severityFor({ capacity: 100, effort: 129 })).toBe('HIGH'); // risk 89
        expect(severityFor({ capacity: 100, effort: 130 })).toBe('CRITICAL'); // risk 90
        for (const bad of [undefined, { capacity: null, effort: 90 }, { capacity: 100, effort: null }, { capacity: 0, effort: 5 }]) {
            expect(severityFor(bad)).toBeNull();
        }
    });

    // 100 day project, half elapsed, a milestone long overdue, one overloaded person
    const riskProject = (extra = {}, taskExtra = {}) =>
        makeProject({
            createdByUserId: 'owner',
            startDate: inDays(-50),
            endDate: inDays(50),
            phases: [{ id: 'p1', name: 'Beta', status: 'ACTIVE', endDate: inDays(-3), isDeleted: false }],
            tasks: makeTasks(10, {
                assigneeId: 'a',
                assignee: { id: 'a', fullName: 'Ada', isDeleted: false },
                priority: 'URGENT',
                ...taskExtra,
            }),
            ...extra,
        });
    const withCapacity = (project, effort) =>
        evaluateProjectConditions(project, NOW, { capacityByUser: { a: { capacity: 100, effort } } });

    test('risk score and delay risk raise alerts with their approved bands', () => {
        // Delay = 0.4x50 + 0.3x100 + 0.2x100 + 0.1x90 = 79 (High)
        // Risk  = 0.3x79 + 0.25x100 + 0.2x90 + 0.15x92 + 0.1x0 = 80.5 (High)
        const conditions = withCapacity(riskProject({}, { status: 'BLOCKED' }), 130);
        const delay = conditions.find((c) => c.key === 'schedule:delay-risk');
        const risk = conditions.find((c) => c.key === 'risk:score');

        expect(delay.severity).toBe('HIGH');
        expect(delay.metadata.predictedDelayRisk).toBeCloseTo(79, 2);
        expect(delay.metadata.routing.guideTarget).toBe('Project Manager');
        expect(risk.severity).toBe('HIGH');
        expect(risk.metadata.riskScore).toBeCloseTo(80.5, 2);
        expect(risk.metadata.blockersWithDefaultSeverity).toBe(10);
        expect(risk.metadata.routing).toEqual({ role: 'ADMIN', guideTarget: 'Business Owner', slaHours: 4 });
    });

    test('a score above 89 is Critical and routes to the Executive Sponsor', () => {
        // 20 blocked tasks give the maximum dependency risk of 100
        const tasks = riskProject({}, { status: 'BLOCKED' }).tasks.concat(riskProject({}, { status: 'BLOCKED' }).tasks);
        const project = riskProject({ startDate: inDays(-100), endDate: inDays(-1), tasks });
        const risk = withCapacity(project, 1000).find((c) => c.key === 'risk:score');
        expect(risk.severity).toBe('CRITICAL');
        expect(risk.metadata.riskScore).toBeGreaterThan(89);
        expect(risk.metadata.routing).toEqual({ role: 'ADMIN', guideTarget: 'Executive Sponsor', slaHours: 0 });
    });

    test('risk and delay alerts stay N/A when any input is missing', () => {
        const keys = (conditions) => conditions.map((c) => c.key);
        const blocked = { status: 'BLOCKED' };
        // No capacity data at all
        expect(keys(evaluateProjectConditions(riskProject({}, blocked), NOW))).not.toContain('risk:score');
        // Missing baseline dates (QA-08)
        expect(keys(withCapacity(riskProject({ startDate: null }, blocked), 130))).not.toContain('schedule:delay-risk');
        expect(keys(withCapacity(riskProject({ startDate: null }, blocked), 130))).not.toContain('risk:score');
        // A completed phase without a verified completion date (QA-06)
        const phases = [{ id: 'p1', name: 'Done', status: 'COMPLETED', endDate: inDays(-3), isDeleted: false }];
        expect(keys(withCapacity(riskProject({ phases }, blocked), 130))).not.toContain('risk:score');
        // Low scores raise nothing
        const calm = riskProject({ phases: [{ id: 'p1', name: 'B', status: 'ACTIVE', endDate: inDays(30), isDeleted: false }] }, { priority: 'LOW' });
        expect(keys(withCapacity(calm, 50))).not.toContain('risk:score');
        expect(keys(withCapacity(calm, 50))).not.toContain('schedule:delay-risk');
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
