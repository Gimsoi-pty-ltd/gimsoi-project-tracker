// GM-AI-001 v2.1 formulas, QA validation cases and band boundaries. No database access.
import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import {
    assertWeightsSum,
    blockersMissingSeverity,
    delayBand,
    dependencyHealth,
    dependencyRisk,
    healthBand,
    milestoneHealth,
    milestoneRisk,
    missingHealthComponents,
    predictedDelayRisk,
    projectHealthScore,
    projectResourceConstraintRisk,
    resourceConstraintRisk,
    resourceHealth,
    resourceUtilisation,
    riskBand,
    riskScore,
    scheduleHealth,
} from '../../utils/projectRisk.util.js';
import {
    DELAY_WEIGHTS,
    DEPENDENCY_WEIGHTS,
    HEALTH_WEIGHTS,
    RISK_SCORE_WEIGHTS,
    SCHEDULE_HEALTH_WEIGHTS,
} from '../../constants/alert.constants.js';

const NOW = new Date('2026-06-15T12:00:00Z');
const inDays = (days) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);
const task = (overrides = {}) => ({ id: randomUUID(), status: 'TODO', isDeleted: false, ...overrides });
const sum = (weights) => Object.values(weights).reduce((a, b) => a + b, 0);

test.describe('QA validation cases (GM-AI-001 v2.1 section 8)', () => {
    test('VAL-01: Project Health Score = 76.50, Needs Attention', () => {
        const score = projectHealthScore({ schedule: 80, milestone: 75, dependency: 70, resource: 80 });
        // 0.35x80 + 0.30x75 + 0.20x70 + 0.15x80 = 28.0 + 22.5 + 14.0 + 12.0
        expect(score).toBeCloseTo(76.5, 10);
        expect(healthBand(score)).toBe('NEEDS_ATTENTION');
    });

    test('VAL-02: 23 eligible tasks, 4 blocked, blockers High / Medium / Medium / no severity', () => {
        const tasks = Array.from({ length: 23 }, () => task());
        const blockers = [
            { blockedTaskId: tasks[0].id, severity: 'HIGH', status: 'OPEN' },
            { blockedTaskId: tasks[1].id, severity: 'MEDIUM', status: 'OPEN' },
            { blockedTaskId: tasks[2].id, severity: 'MEDIUM', status: 'OPEN' },
            { blockedTaskId: tasks[3].id, severity: null, status: 'OPEN' },
        ];
        // BTR = 4/23 x 100 = 17.3913; BSP = min(100, 15 + 8 + 8 + 8) = 39
        const risk = dependencyRisk(tasks, blockers);
        expect(risk).toBeCloseTo(0.6 * (400 / 23) + 0.4 * 39, 8);
        expect(risk).toBeCloseTo(26.0348, 4);
        expect(dependencyHealth(risk)).toBeCloseTo(73.9652, 4);
        // Presented to one decimal
        expect(risk.toFixed(1)).toBe('26.0');
        expect(dependencyHealth(risk).toFixed(1)).toBe('74.0');
        expect(blockersMissingSeverity(tasks, blockers)).toBe(1);
    });

    test('VAL-03: effort 44h against capacity 40h gives U 110, RCR 55, Resource Health 45', () => {
        const utilisation = resourceUtilisation(40, 44);
        expect(utilisation).toBeCloseTo(110, 10);
        expect(resourceConstraintRisk(utilisation)).toBeCloseTo(55, 10);
        expect(resourceHealth(55)).toBeCloseTo(45, 10);
        expect(projectResourceConstraintRisk({ availableCapacity: 40, assignedEffort: 44 })).toBeCloseTo(55, 10);
    });

    test('VAL-04: Sprint 4 with only Schedule available is INCOMPLETE, never re-weighted', () => {
        const components = { schedule: 68.5, milestone: null, dependency: null, resource: null };
        expect(projectHealthScore(components)).toBeNull();
        expect(missingHealthComponents(components)).toEqual(['milestone', 'dependency', 'resource']);
        // Missing components are not defaulted to 0 or 100
        for (const fill of [0, 100]) {
            const filled = { schedule: 68.5, milestone: fill, dependency: fill, resource: fill };
            expect(projectHealthScore(filled)).not.toBeNull();
        }
        expect(projectHealthScore({ schedule: 68.5, milestone: 50, dependency: 50, resource: undefined })).toBeNull();
    });
});

test.describe('Model invariants', () => {
    test('every weight set sums to 1 and the assertion rejects one that does not', () => {
        for (const weights of [
            HEALTH_WEIGHTS, RISK_SCORE_WEIGHTS, DELAY_WEIGHTS, DEPENDENCY_WEIGHTS,
            SCHEDULE_HEALTH_WEIGHTS.MIXED, SCHEDULE_HEALTH_WEIGHTS.ACTIVE_ONLY, SCHEDULE_HEALTH_WEIGHTS.DONE_ONLY,
        ]) {
            expect(Math.abs(sum(weights) - 1)).toBeLessThan(1e-9);
            expect(() => assertWeightsSum(weights)).not.toThrow();
        }
        expect(() => assertWeightsSum({ A: 0.5, B: 0.4 })).toThrow(/sum to 1/);
        expect(() => assertWeightsSum({ A: 0.5, B: 0.5 + 1e-12 })).not.toThrow();
    });

    test('a composite is N/A when any component is N/A (no renormalisation)', () => {
        const risk = { predictedDelayRisk: 80, milestoneRisk: 50, resourceConstraintRisk: 30, dependencyRisk: 20, dataQualityRisk: 10 };
        // 0.30x80 + 0.25x50 + 0.20x30 + 0.15x20 + 0.10x10
        expect(riskScore(risk)).toBeCloseTo(46.5, 8);
        for (const key of Object.keys(risk)) expect(riskScore({ ...risk, [key]: null }), key).toBeNull();

        const health = { schedule: 90, milestone: 90, dependency: 90, resource: 90 };
        for (const key of Object.keys(health)) expect(projectHealthScore({ ...health, [key]: null }), key).toBeNull();
    });

    test('component values are clamped to 0-100 before weighting', () => {
        expect(projectHealthScore({ schedule: 150, milestone: 150, dependency: 150, resource: 150 })).toBeCloseTo(100, 10);
        expect(projectHealthScore({ schedule: -20, milestone: -20, dependency: -20, resource: -20 })).toBeCloseTo(0, 10);
    });

    test('zero denominators return N/A', () => {
        expect(resourceUtilisation(0, 10)).toBeNull();
        expect(resourceUtilisation(-8, 10)).toBeNull();
        expect(dependencyRisk([], [])).toBeNull();
        expect(milestoneHealth([], NOW)).toBeNull();
        expect(scheduleHealth([], NOW)).toBeNull();
        expect(predictedDelayRisk({ project: { startDate: NOW, baselineDurationDays: 0 }, tasks: [task()], now: NOW, milestoneRisk: 0, resourceConstraintRisk: 0 })).toBeNull();
    });
});

test.describe('Band boundaries (checked to two decimals)', () => {
    test('health: 0-59.99 Critical, 60-79.99 Needs Attention, 80-100 Healthy', () => {
        const cases = [
            [0, 'CRITICAL'], [59.99, 'CRITICAL'], [59.994, 'CRITICAL'], [60, 'NEEDS_ATTENTION'],
            [79.99, 'NEEDS_ATTENTION'], [79.996, 'HEALTHY'], [80, 'HEALTHY'], [100, 'HEALTHY'],
        ];
        for (const [score, band] of cases) expect(healthBand(score), `score ${score}`).toBe(band);
        expect(healthBand(null)).toBeNull();
    });

    test('risk: <= 30 Low, <= 70 Medium, <= 89 High, above Critical', () => {
        const cases = [
            [0, 'LOW'], [30, 'LOW'], [30.01, 'MEDIUM'], [70, 'MEDIUM'],
            [70.01, 'HIGH'], [89, 'HIGH'], [89.01, 'CRITICAL'], [100, 'CRITICAL'],
        ];
        for (const [score, band] of cases) expect(riskBand(score), `score ${score}`).toBe(band);
        expect(riskBand(null)).toBeNull();
    });

    test('delay risk: <= 49 Low, <= 69 Moderate, <= 84 High, above Critical', () => {
        const cases = [
            [0, 'LOW'], [49, 'LOW'], [49.01, 'MODERATE'], [69, 'MODERATE'],
            [69.01, 'HIGH'], [84, 'HIGH'], [84.01, 'CRITICAL'], [100, 'CRITICAL'],
        ];
        for (const [score, band] of cases) expect(delayBand(score), `score ${score}`).toBe(band);
        expect(delayBand(null)).toBeNull();
    });

    test('resource constraint risk is continuous at 85, 100 and 120 and capped at 100', () => {
        const cases = [[0, 0], [85, 0], [85.5, 1], [92.5, 15], [100, 30], [101, 32.5], [110, 55], [120, 80], [121, 81], [140, 100], [500, 100]];
        for (const [utilisation, expected] of cases) {
            expect(resourceConstraintRisk(utilisation), `U ${utilisation}`).toBeCloseTo(expected, 8);
        }
        expect(resourceConstraintRisk(null)).toBeNull();
    });
});

test.describe('Schedule Health', () => {
    const scheduled = (overrides = {}) =>
        task({ startDate: inDays(-20), dueDate: inDays(-10), ...overrides });

    test('done-only: 0.75 x OTCR + 0.25 x SVS', () => {
        // A: planned 10 days, finished 5 days late (variance 50%). B: finished early (0%).
        const tasks = [
            scheduled({ status: 'DONE', completedAt: inDays(-5) }),
            scheduled({ status: 'DONE', completedAt: inDays(-12) }),
        ];
        // OTCR 50, SVS 100 - mean(50, 0) = 75
        expect(scheduleHealth(tasks, NOW)).toBeCloseTo(0.75 * 50 + 0.25 * 75, 8);
    });

    test('active-only (no completions): 0.70 x SAS + 0.30 x SVS', () => {
        const onTrack = () => task({ startDate: inDays(-5), dueDate: inDays(10), forecastCompletionDate: inDays(10) });
        const tasks = [
            onTrack(), onTrack(), onTrack(),
            // overdue, planned 10 days, forecast 5 days late (variance 50%)
            task({ startDate: inDays(-11), dueDate: inDays(-1), forecastCompletionDate: inDays(4) }),
        ];
        // OATR 25 so SAS 75; SVS = 100 - 50/4 = 87.5
        expect(scheduleHealth(tasks, NOW)).toBeCloseTo(0.7 * 75 + 0.3 * 87.5, 8);
    });

    test('mixed: 0.50 x OTCR + 0.35 x SAS + 0.15 x SVS', () => {
        const tasks = [
            scheduled({ status: 'DONE', completedAt: inDays(-12) }),
            // active and overdue, forecast on its due date
            task({ startDate: inDays(-20), dueDate: inDays(-2), forecastCompletionDate: inDays(-2) }),
        ];
        // OTCR 100, SAS 0, SVS 100
        expect(scheduleHealth(tasks, NOW)).toBeCloseTo(0.5 * 100 + 0.35 * 0 + 0.15 * 100, 8);
    });

    test('N/A without confirmed dates, without actual or forecast dates, and for an empty population', () => {
        expect(scheduleHealth([task({ dueDate: inDays(5) })], NOW)).toBeNull(); // no start date
        expect(scheduleHealth([task({ startDate: inDays(-5) })], NOW)).toBeNull(); // no due date
        expect(scheduleHealth([task({ startDate: inDays(-5), dueDate: inDays(5) })], NOW)).toBeNull(); // SVS has no end date
        expect(scheduleHealth([scheduled({ status: 'CANCELLED' })], NOW)).toBeNull();
        expect(scheduleHealth([scheduled({ status: 'DONE' })], NOW)).toBeNull(); // done without a completion date
    });
});

test.describe('Milestone Health', () => {
    const milestone = (overrides = {}) => ({ id: randomUUID(), status: 'OPEN', targetDate: inDays(10), ...overrides });
    const health = (...milestones) => milestoneHealth(milestones, NOW);

    test('individual scores follow the validated inequalities', () => {
        // Achieved on time, and exactly on the target date
        expect(health(milestone({ status: 'ACHIEVED', targetDate: inDays(-5), actualCompletionDate: inDays(-6) }))).toBe(100);
        expect(health(milestone({ status: 'ACHIEVED', targetDate: inDays(-5), actualCompletionDate: inDays(-5) }))).toBe(100);
        // Achieved 3 days late loses 15 points; 25 days late is floored at 0
        expect(health(milestone({ status: 'ACHIEVED', targetDate: inDays(-10), actualCompletionDate: inDays(-7) }))).toBe(85);
        expect(health(milestone({ status: 'DONE', targetDate: inDays(-30), actualCompletionDate: inDays(-5) }))).toBe(0);
        // Past the target and not achieved
        expect(health(milestone({ targetDate: inDays(-1) }))).toBe(0);
        // Future: on track, forecast late by 4 days, open blocker without a forecast
        expect(health(milestone())).toBe(100);
        expect(health(milestone({ forecastDate: inDays(14) }))).toBe(80);
        expect(health(milestone({ hasOpenBlocker: true }))).toBe(100);
        expect(health(milestone({ targetDate: NOW }))).toBe(100); // due today is not missed
    });

    test('weights are 1/N unless every milestone carries a criticality weight', () => {
        const missed = { targetDate: inDays(-1) };
        expect(health(milestone(missed), milestone())).toBe(50);
        expect(health(milestone({ ...missed, criticalityWeight: 3 }), milestone({ criticalityWeight: 1 }))).toBe(25);
        // Partly populated weights are ignored
        expect(health(milestone({ ...missed, criticalityWeight: 3 }), milestone())).toBe(50);
    });

    test('N/A with no milestones, a missing target date, or an unverified achievement (QA-06)', () => {
        expect(health()).toBeNull();
        expect(health(milestone({ targetDate: null }))).toBeNull();
        expect(health(milestone({ status: 'ACHIEVED', actualCompletionDate: null }))).toBeNull();
        expect(health(milestone({ status: 'DONE', targetDate: inDays(-3) }))).toBeNull();
    });

    test('cancelled and duplicate milestones are excluded; risk = 100 - health', () => {
        expect(health(milestone(), milestone({ status: 'CANCELLED', targetDate: inDays(-9) }), milestone({ isDuplicate: true, targetDate: inDays(-9) }))).toBe(100);
        expect(health(milestone({ status: 'CANCELLED' }))).toBeNull();
        expect(milestoneRisk([milestone({ targetDate: inDays(-1) }), milestone()], NOW)).toBe(50);
        expect(milestoneRisk([], NOW)).toBeNull();
    });
});

test.describe('Dependency Risk', () => {
    const tasks = (count) => Array.from({ length: count }, () => task());
    const block = (t, severity = 'MEDIUM', status = 'OPEN') => ({ blockedTaskId: t.id, severity, status });

    test('N/A without a blocker source: the isBlocked flag is not a blocker record', () => {
        const flagged = Array.from({ length: 5 }, () => task({ isBlocked: true, status: 'BLOCKED' }));
        expect(dependencyRisk(flagged)).toBeNull();
        expect(dependencyRisk(flagged, undefined)).toBeNull();
        expect(dependencyRisk(flagged, null)).toBeNull();
    });

    test('severity points are 25, 15, 8 and 3; Critical and Urgent are equal', () => {
        const [a, b, c, d] = tasks(10);
        // BTR 10, BSP = the severity points of one blocker
        const riskFor = (severity) => dependencyRisk([a, b, c, d, ...tasks(6)], [block(a, severity)]);
        for (const [severity, points] of [['CRITICAL', 25], ['URGENT', 25], ['HIGH', 15], ['MEDIUM', 8], ['LOW', 3]]) {
            expect(riskFor(severity), severity).toBeCloseTo(0.6 * 10 + 0.4 * points, 8);
        }
        expect(riskFor(null)).toBeCloseTo(0.6 * 10 + 0.4 * 8, 8);
    });

    test('counts only unresolved blockers on active tasks; a task is blocked once', () => {
        const [a, b] = tasks(2);
        const done = task({ status: 'DONE' });
        const cancelled = task({ status: 'CANCELLED' });
        const all = [a, b, done, cancelled];
        const blockers = [block(a, 'HIGH'), block(a, 'HIGH'), block(b, 'CRITICAL', 'RESOLVED'), block(done, 'CRITICAL'), block(cancelled, 'CRITICAL')];
        // 2 eligible tasks, only `a` blocked: BTR 50; BSP 15 + 15 = 30
        expect(dependencyRisk(all, blockers)).toBeCloseTo(0.6 * 50 + 0.4 * 30, 8);
        expect(dependencyRisk(all, [])).toBe(0);
    });

    test('BSP and the composite are capped at 100', () => {
        const all = tasks(2);
        const blockers = all.flatMap((t) => [block(t, 'CRITICAL'), block(t, 'CRITICAL'), block(t, 'CRITICAL')]);
        expect(dependencyRisk(all, blockers)).toBe(100);
    });
});

test.describe('Predicted Delay Risk and resource inputs', () => {
    const project = { startDate: NOW, baselineDurationDays: 10 };
    const inputs = (extra = {}) => ({
        project,
        tasks: [...Array.from({ length: 2 }, () => task({ priority: 'URGENT' })), ...Array.from({ length: 4 }, () => task({ priority: 'HIGH' }))],
        now: NOW,
        milestoneRisk: 0,
        resourceConstraintRisk: 0,
        ...extra,
    });

    test('uses the confirmed baseline, URGENT-only critical tasks (x200) and the approved weights', () => {
        // Timeline 0; 2 of 6 URGENT = 66.67; 0.30 x 66.67 = 20
        expect(predictedDelayRisk(inputs())).toBeCloseTo(20, 8);
        // Open critical saturates at 100 when half the tasks are URGENT
        expect(predictedDelayRisk(inputs({ tasks: [task({ priority: 'URGENT' }), task()] }))).toBeCloseTo(30, 8);
        // Elapsed 5 of 10 days = 50; 0.4 x 50 + 0.3 x 66.67 + 0.2 x 40 + 0.1 x 30
        expect(predictedDelayRisk(inputs({ now: inDays(5), milestoneRisk: 40, resourceConstraintRisk: 30 }))).toBeCloseTo(20 + 20 + 8 + 3, 8);
        // Timeline is capped at 100
        expect(predictedDelayRisk(inputs({ now: inDays(50) }))).toBeCloseTo(40 + 20, 8);
    });

    test('is N/A without a confirmed baseline, a start date, active tasks or either other input (QA-08)', () => {
        const delay = (overrides) => predictedDelayRisk(inputs(overrides));
        expect(delay({ project: { startDate: NOW } })).toBeNull();
        expect(delay({ project: { startDate: NOW, baselineDurationDays: null } })).toBeNull();
        expect(delay({ project: { startDate: NOW, baselineDurationDays: 0 } })).toBeNull();
        // endDate alone is not a confirmed baseline
        expect(delay({ project: { startDate: NOW, endDate: inDays(10) } })).toBeNull();
        expect(delay({ project: { baselineDurationDays: 10 } })).toBeNull();
        expect(delay({ tasks: [] })).toBeNull();
        expect(delay({ milestoneRisk: null })).toBeNull();
        expect(delay({ resourceConstraintRisk: null })).toBeNull();
    });

    test('project resource risk needs verified capacity and effort in the project record', () => {
        expect(projectResourceConstraintRisk({ availableCapacity: 100, assignedEffort: 85 })).toBe(0);
        expect(projectResourceConstraintRisk({ availableCapacity: 100, assignedEffort: 110 })).toBeCloseTo(55, 8);
        for (const bad of [{}, { availableCapacity: 100 }, { assignedEffort: 10 }, { availableCapacity: 0, assignedEffort: 5 }, { availableCapacity: '40', assignedEffort: 44 }]) {
            expect(projectResourceConstraintRisk(bad), JSON.stringify(bad)).toBeNull();
        }
        expect(projectResourceConstraintRisk(undefined)).toBeNull();
    });
});
