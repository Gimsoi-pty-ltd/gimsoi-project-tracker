import { randomUUID } from 'node:crypto';
import { test, expect } from '../fixtures/authFixtures.js';
import prisma from '../../lib/prisma.js';

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days) => new Date(Date.now() + days * DAY);

const userId = async (api) => (await (await api.get('/api/auth/check-auth')).json()).user.id;

const createProject = (clientId, createdByUserId, extra = {}) =>
    prisma.project.create({
        data: { name: `Alert Project ${randomUUID()}`, status: 'ACTIVE', clientId, createdByUserId, ...extra },
    });

const addMember = (projectId, memberId) =>
    prisma.projectMember.create({ data: { projectId, userId: memberId, role: 'MEMBER' } });

const addTasks = (projectId, reporterId, count, extra = {}) =>
    prisma.task.createMany({
        data: Array.from({ length: count }, (_, i) => ({ title: `Task ${i + 1}`, projectId, reporterId, ...extra })),
    });

const addPhase = (projectId, name, endDate) =>
    prisma.phase.create({ data: { name, projectId, endDate, status: 'ACTIVE' } });

const generate = async (api, projectId) => {
    const res = await api.post('/api/alerts/generate', { data: { projectId } });
    expect(res.status()).toBe(201);
    return res.json();
};

const escalate = (api, data) => api.post('/api/escalations/create', { data });

const list = async (api, path) => {
    const res = await api.get(path);
    expect(res.status()).toBe(200);
    return res.json();
};

const alertsOf = (projectId) => prisma.alert.findMany({ where: { projectId } });
const escalationsOf = (projectId) =>
    prisma.escalation.findMany({ where: { projectId }, include: { assignedToUser: true, alert: true } });
const notificationsFor = (recipientId, projectName) =>
    prisma.notification.findMany({ where: { userId: recipientId, title: { contains: projectName } } });
const alertNotifications = async (recipientId, projectName) =>
    (await notificationsFor(recipientId, projectName)).filter((n) => n.title.includes(' ALERT]'));

/**
 * A project with complete data, so its confidence rating is HIGH (GM-AI-001 section 6) and alerts
 * may escalate automatically: every mandatory field, a sprint, and assigned tasks.
 */
const createReliableProject = async (clientId, creatorId, extra = {}, assigneeId = creatorId) => {
    const project = await createProject(clientId, creatorId, {
        startDate: inDays(-60), endDate: inDays(30), milestones: 'Beta', ...extra,
    });
    await prisma.sprint.create({ data: { name: 'Sprint 1', projectId: project.id } });
    await addTasks(project.id, creatorId, 2, { assigneeId });
    return project;
};

/**
 * A reliable project that meets every alert condition that has data today: 10 days past its end
 * date (SCHEDULE, CRITICAL) and effort 44h against capacity 40h (RESOURCE, MEDIUM, risk 55).
 */
const createTroubledProject = (clientId, creatorId, assigneeId) =>
    createReliableProject(
        clientId, creatorId,
        { endDate: inDays(-10), availableCapacity: 40, assignedEffort: 44 },
        assigneeId,
    );

const metadataOf = (alert) => JSON.parse(alert.metadata);

test.describe('Alert & Escalation API', () => {
    test.describe.configure({ timeout: 120_000 });

    test('rejects unauthenticated requests', async ({ playwright, baseURL }) => {
        const anonymous = await playwright.request.newContext({ baseURL });
        expect((await anonymous.get('/api/alerts')).status()).toBe(401);
        expect((await anonymous.post('/api/alerts/generate', { data: {} })).status()).toBe(401);
        expect((await anonymous.get('/api/escalations')).status()).toBe(401);
        expect((await anonymous.post('/api/escalations/create', { data: {} })).status()).toBe(401);
        await anonymous.dispose();
    });

    test('enforces role permissions and CSRF', async ({ pmApi, internApi, clientApi }) => {
        for (const api of [internApi, clientApi]) {
            expect((await api.post('/api/alerts/generate', { data: {} })).status()).toBe(403);
            expect((await escalate(api, { projectId: randomUUID(), reason: 'No' })).status()).toBe(403);
        }
        expect((await clientApi.get('/api/escalations')).status()).toBe(403);

        const badToken = { headers: { 'x-csrf-token': 'invalid' }, data: {} };
        expect((await pmApi.post('/api/alerts/generate', badToken)).status()).toBe(403);
        expect((await pmApi.post('/api/escalations/create', badToken)).status()).toBe(403);
    });

    test('validates input with 400 and reports unknown records with 404', async ({ pmApi }) => {
        expect((await pmApi.get('/api/alerts?category=NOPE')).status()).toBe(400);
        expect((await pmApi.get('/api/escalations?status=NOPE')).status()).toBe(400);
        expect((await pmApi.post('/api/alerts/generate', { data: { projectId: 'abc' } })).status()).toBe(400);
        expect((await escalate(pmApi, {})).status()).toBe(400);
        expect((await escalate(pmApi, { projectId: randomUUID() })).status()).toBe(400);
        expect((await escalate(pmApi, { projectId: randomUUID(), reason: 'Missing' })).status()).toBe(404);
        expect((await escalate(pmApi, { alertId: randomUUID() })).status()).toBe(404);
        expect((await pmApi.post('/api/alerts/generate', { data: { projectId: randomUUID() } })).status()).toBe(404);
        // The body is optional
        expect((await pmApi.post('/api/alerts/generate')).status()).toBe(201);
    });

    test('generates schedule and resource alerts, notifies the right people and does not duplicate', async ({
        pmApi, adminApi, internApi, clientApi, testClient,
    }) => {
        const [pmId, adminId, internId, clientUserId] = await Promise.all(
            [pmApi, adminApi, internApi, clientApi].map(userId),
        );
        const project = await createTroubledProject(testClient.id, pmId, internId);
        await addMember(project.id, internId);
        await addMember(project.id, clientUserId);

        const first = await generate(pmApi, project.id);
        expect(first.count).toBe(2);
        expect(first.data.map((a) => `${a.category}:${a.severity}`).sort()).toEqual([
            'RESOURCE:MEDIUM',
            'SCHEDULE:CRITICAL',
        ]);
        // Health, milestone, dependency, delay and risk-score alerts are N/A: no milestone or blocker
        // records exist (GM-AI-001 v2.1 sections 3 and 7)
        expect(first.data.some((a) => ['HEALTH', 'MILESTONE', 'RISK'].includes(a.category))).toBe(false);
        expect(first.data.some((a) => a.title.startsWith('Delay risk'))).toBe(false);

        // The resource alert comes from the project's capacity and effort (44 / 40 = 110%, risk 55)
        const resource = first.data.find((a) => a.category === 'RESOURCE');
        expect(metadataOf(resource)).toMatchObject({
            formulaVersion: 'GM-AI-001 v2.1',
            utilisation: 110,
            resourceConstraintRisk: 55,
            routing: { role: 'PM', guideTarget: 'Project Manager', slaHours: 12 },
            confidence: { rating: 'HIGH', autoEscalationAllowed: true },
        });
        expect(resource.subjectUserId).toBeNull();

        // Only the CRITICAL alert escalates automatically, to an ADMIN
        const escalations = await escalationsOf(project.id);
        expect(escalations.map((e) => e.alert.severity)).toEqual(['CRITICAL']);
        expect(escalations[0].targetRole).toBe('ADMIN');
        expect(escalations[0].assignedToUser.role).toBe('ADMIN');

        expect(await alertNotifications(pmId, project.name)).toHaveLength(2);
        expect(await alertNotifications(adminId, project.name)).toHaveLength(1); // HIGH or CRITICAL only
        expect(await alertNotifications(internId, project.name)).toHaveLength(0); // not a manager or the subject
        expect(await notificationsFor(clientUserId, project.name)).toHaveLength(0);

        const before = (await notificationsFor(pmId, project.name)).length;
        const second = await generate(pmApi, project.id);
        expect([second.count, second.updated.length, second.resolvedCount]).toEqual([0, 0, 0]);
        expect(await alertsOf(project.id)).toHaveLength(2);
        expect(await escalationsOf(project.id)).toHaveLength(1);
        expect(await notificationsFor(pmId, project.name)).toHaveLength(before);
    });

    test('raises no health, milestone, dependency or risk alert without their data (N/A)', async ({
        pmApi, testClient,
    }) => {
        const pmId = await userId(pmApi);
        const project = await createReliableProject(testClient.id, pmId);
        // Late phases are not milestones, a BLOCKED status is not a blocker record, task counts are not capacity
        await addPhase(project.id, 'Late phase', inDays(-5));
        await addTasks(project.id, pmId, 20, { assigneeId: pmId, status: 'BLOCKED', isBlocked: true, priority: 'URGENT', dueDate: inDays(-3) });

        const run = await generate(pmApi, project.id);
        expect([run.count, run.updated.length, run.resolvedCount]).toEqual([0, 0, 0]);
        expect(await alertsOf(project.id)).toEqual([]);
    });

    test('concurrent runs create each alert and escalation once', async ({ pmApi, adminApi, testClient }) => {
        const [pmId] = await Promise.all([pmApi, adminApi].map(userId));
        const project = await createTroubledProject(testClient.id, pmId, pmId);

        const runs = await Promise.all([1, 2, 3].map(() => generate(pmApi, project.id)));

        expect(runs.reduce((sum, run) => sum + run.count, 0)).toBe(2);
        expect(await alertsOf(project.id)).toHaveLength(2);
        expect(await escalationsOf(project.id)).toHaveLength(1);
    });

    test('updates a worsening resource alert, refreshes its figures, resolves a cleared one and alerts again on recurrence', async ({
        pmApi, adminApi, testClient,
    }) => {
        const [pmId, adminId] = await Promise.all([pmApi, adminApi].map(userId));
        const project = await createReliableProject(testClient.id, pmId, { availableCapacity: 100, assignedEffort: 101 });
        const setEffort = (assignedEffort) =>
            prisma.project.update({ where: { id: project.id }, data: { assignedEffort } });

        const created = await generate(pmApi, project.id);
        expect(created.data.map((a) => [a.category, a.severity])).toEqual([['RESOURCE', 'MEDIUM']]); // risk 32.5
        expect(await alertNotifications(adminId, project.name)).toHaveLength(0);
        const alertId = created.data[0].id;

        await setEffort(125); // risk 85
        const raised = await generate(pmApi, project.id);
        expect(raised.count).toBe(0);
        expect(raised.updated.map((a) => [a.id, a.severity])).toEqual([[alertId, 'HIGH']]);
        expect(await alertNotifications(pmId, project.name)).toHaveLength(2);
        expect(await alertNotifications(adminId, project.name)).toHaveLength(1);

        // Same severity, newer figures: refreshed without a new notification
        await setEffort(126);
        const refreshed = await generate(pmApi, project.id);
        expect([refreshed.count, refreshed.updated.length, refreshed.resolvedCount]).toEqual([0, 0, 0]);
        expect(metadataOf(await prisma.alert.findUnique({ where: { id: alertId } })).assignedEffort).toBe(126);
        expect(await alertNotifications(pmId, project.name)).toHaveLength(2);

        await setEffort(80); // risk 0
        expect((await generate(pmApi, project.id)).resolvedCount).toBe(1);
        const resolved = await list(pmApi, `/api/alerts?projectId=${project.id}&status=RESOLVED`);
        expect(resolved.data).toHaveLength(1);

        await setEffort(101);
        const recurrence = await generate(pmApi, project.id);
        expect(recurrence.count).toBe(1);
        expect(recurrence.data[0].id).not.toBe(alertId);
    });

    test('resource alerts stay N/A without verified capacity and effort', async ({ pmApi, testClient }) => {
        const pmId = await userId(pmApi);
        const project = await createReliableProject(testClient.id, pmId, { availableCapacity: 100, assignedEffort: null });
        expect((await generate(pmApi, project.id)).count).toBe(0);

        await prisma.project.update({ where: { id: project.id }, data: { assignedEffort: 150, availableCapacity: 0 } });
        expect((await generate(pmApi, project.id)).count).toBe(0);

        await prisma.project.update({ where: { id: project.id }, data: { availableCapacity: 100 } });
        const run = await generate(pmApi, project.id);
        expect(run.data.map((a) => [a.category, a.severity])).toEqual([['RESOURCE', 'CRITICAL']]); // risk 100
    });

    test('gates automatic escalation by confidence but still creates and notifies the alert', async ({
        pmApi, adminApi, testClient,
    }) => {
        const [pmId, adminId] = await Promise.all([pmApi, adminApi].map(userId));
        // No sprint, no start date, no milestone information: below 75% confidence
        const project = await createProject(testClient.id, pmId, { endDate: inDays(-10) });
        await addTasks(project.id, pmId, 2, { assigneeId: pmId });

        const run = await generate(pmApi, project.id);
        expect(run.data.map((a) => `${a.category}:${a.severity}`)).toEqual(['SCHEDULE:CRITICAL']);
        const { confidence } = metadataOf(run.data[0]);
        expect(['MEDIUM_RESTRICTED', 'LOW_HOLD']).toContain(confidence.rating);
        expect(confidence).toMatchObject({ autoEscalationAllowed: false, missingDataNotice: true });

        // Created and notified, but not escalated automatically
        expect(await escalationsOf(project.id)).toHaveLength(0);
        const [notice] = await alertNotifications(adminId, project.name);
        expect(notice.message).toContain('not escalated automatically');

        // A manual escalation is still allowed
        const manual = await escalate(pmApi, { alertId: run.data[0].id });
        expect(manual.status()).toBe(201);
        expect((await manual.json()).data.targetRole).toBe('ADMIN');
    });

    test('escalates automatically once the data improves and confidence recovers', async ({
        pmApi, adminApi, testClient,
    }) => {
        const [pmId] = await Promise.all([pmApi, adminApi].map(userId));
        const project = await createProject(testClient.id, pmId, { endDate: inDays(-10) });
        await addTasks(project.id, pmId, 2, { assigneeId: pmId });

        const gated = await generate(pmApi, project.id);
        expect(gated.count).toBe(1);
        expect(await escalationsOf(project.id)).toHaveLength(0);

        // Complete the mandatory data, link a sprint
        await prisma.project.update({ where: { id: project.id }, data: { startDate: inDays(-60), milestones: 'Beta' } });
        await prisma.sprint.create({ data: { name: 'Sprint 1', projectId: project.id } });

        const recovered = await generate(pmApi, project.id);
        expect(recovered.count).toBe(0); // the same alert, not a new one
        const [escalation] = await escalationsOf(project.id);
        expect([escalation.targetRole, escalation.assignedToUser.role]).toEqual(['ADMIN', 'ADMIN']);
        expect(metadataOf(escalation.alert).confidence).toMatchObject({ rating: 'HIGH', autoEscalationAllowed: true });
        // The automatic escalation is the alert's one unresolved escalation
        expect((await escalate(pmApi, { alertId: escalation.alertId })).status()).toBe(409);
    });

    test('tags alerts for PM verification between 75% and 80% confidence', async ({ pmApi, adminApi, testClient }) => {
        const [pmId, adminId] = await Promise.all([pmApi, adminApi].map(userId));
        // Valid dates but no milestone information, no sprint and unassigned tasks: about 75.8%
        const project = await createProject(testClient.id, pmId, { startDate: inDays(-60), endDate: inDays(-10) });
        await addTasks(project.id, pmId, 2);

        const run = await generate(pmApi, project.id);
        const { confidence } = metadataOf(run.data[0]);
        expect(confidence).toMatchObject({ rating: 'MEDIUM_VERIFY', pmVerificationRequired: true, autoEscalationAllowed: true });
        expect((await alertNotifications(adminId, project.name))[0].title).toContain('[PM VERIFY]');
        // Verification does not stop the CRITICAL alert escalating
        expect(await escalationsOf(project.id)).toHaveLength(1);
    });

    test('moves an escalation to an ADMIN when its alert becomes critical', async ({
        pmApi, adminApi, testClient,
    }) => {
        const [pmId] = await Promise.all([pmApi, adminApi].map(userId));
        const project = await createReliableProject(testClient.id, pmId, { endDate: inDays(-3) });
        const alert = (await generate(pmApi, project.id)).data[0];
        expect(alert.severity).toBe('HIGH'); // 3 days overdue
        expect(await escalationsOf(project.id)).toHaveLength(0);

        const res = await escalate(pmApi, { alertId: alert.id });
        expect(res.status()).toBe(201);
        const original = (await res.json()).data;
        expect([original.targetRole, original.assignedToUserId]).toEqual(['PM', pmId]);

        await prisma.project.update({ where: { id: project.id }, data: { endDate: inDays(-8) } }); // 7+ days is CRITICAL
        await generate(pmApi, project.id);

        const [moved, ...others] = await escalationsOf(project.id);
        expect(others).toHaveLength(0);
        expect(moved.id).toBe(original.id);
        expect([moved.targetRole, moved.assignedToUser.role]).toEqual(['ADMIN', 'ADMIN']);
    });

    test('routes, records and notifies manual escalations', async ({ pmApi, adminApi, testClient }) => {
        const [pmId, adminId] = await Promise.all([pmApi, adminApi].map(userId));
        const project = await createProject(testClient.id, pmId);

        const res = await escalate(pmApi, { projectId: project.id, reason: 'Supplier delay', notes: 'Call them' });
        expect(res.status()).toBe(201);
        const { data } = await res.json();
        expect(data).toMatchObject({
            projectId: project.id,
            targetRole: 'PM',
            assignedToUserId: pmId,
            status: 'PENDING',
            reason: 'Supplier delay',
            escalatedByUserId: pmId,
        });
        const listed = await list(pmApi, `/api/escalations?projectId=${project.id}`);
        expect(listed.data.map((e) => e.id)).toEqual([data.id]);
        expect((await notificationsFor(pmId, project.name)).map((n) => n.title)).toEqual([
            `[ESCALATION ASSIGNED] Project: ${project.name}`,
        ]);
        expect((await notificationsFor(adminId, project.name)).map((n) => n.title)).toEqual([
            `[ESCALATION FILED] Project: ${project.name}`,
        ]);

        const toAdmin = await escalate(pmApi, { projectId: project.id, reason: 'Budget', targetRole: 'ADMIN' });
        expect((await toAdmin.json()).data.assignedToUser.role).toBe('ADMIN');

        // When the creator is not a PM, a PM member owns the escalation
        const adminProject = await createProject(testClient.id, adminId);
        await addMember(adminProject.id, pmId);
        const toMember = await escalate(adminApi, { projectId: adminProject.id, reason: 'Review' });
        expect((await toMember.json()).data.assignedToUserId).toBe(pmId);
    });

    test('refuses escalations that break the routing rules', async ({
        pmApi, adminApi, internApi, testClient,
    }) => {
        const [pmId, adminId, internId] = await Promise.all([pmApi, adminApi, internApi].map(userId));
        const project = await createReliableProject(testClient.id, pmId, { endDate: inDays(-10) });
        const other = await createProject(testClient.id, pmId);
        const critical = (await generate(pmApi, project.id)).data[0];
        expect(critical.severity).toBe('CRITICAL');
        const refused = async (data) => (await escalate(pmApi, data)).status();

        expect(await refused({ alertId: critical.id, targetRole: 'PM' })).toBe(400);
        expect(await refused({ alertId: critical.id, assignedToUserId: pmId })).toBe(400);
        expect(await refused({ alertId: critical.id, projectId: other.id })).toBe(400);
        expect(await refused({ projectId: other.id, reason: 'x', assignedToUserId: internId })).toBe(400);
        expect(await refused({ projectId: other.id, reason: 'x', assignedToUserId: randomUUID() })).toBe(400);
        expect(await refused({ projectId: other.id, reason: 'x', targetRole: 'ADMIN', assignedToUserId: pmId })).toBe(400);
        // Already escalated automatically
        expect(await refused({ alertId: critical.id, assignedToUserId: adminId })).toBe(409);

        await prisma.project.update({ where: { id: project.id }, data: { status: 'COMPLETED' } });
        expect((await generate(pmApi, project.id)).resolvedCount).toBe(1);
        expect(await refused({ alertId: critical.id })).toBe(409);
    });

    test('allows only one unresolved escalation per alert under concurrency', async ({ pmApi, testClient }) => {
        const pmId = await userId(pmApi);
        const project = await createProject(testClient.id, pmId, { endDate: inDays(-2) });
        const alert = (await generate(pmApi, project.id)).data[0];
        expect(alert.severity).toBe('HIGH');

        const responses = await Promise.all([1, 2].map(() => escalate(pmApi, { alertId: alert.id })));

        expect(responses.map((r) => r.status()).sort()).toEqual([201, 409]);
        expect(await escalationsOf(project.id)).toHaveLength(1);
    });

    test('keeps a PM inside their own projects', async ({ pmApi, adminApi, testClient }) => {
        const [pmId, adminId] = await Promise.all([pmApi, adminApi].map(userId));
        const own = await createProject(testClient.id, pmId, { endDate: inDays(-2) });
        const foreign = await createProject(testClient.id, adminId, { endDate: inDays(-2) });

        // Without a projectId only the PM's own projects are evaluated
        await generate(pmApi);
        expect(await alertsOf(own.id)).toHaveLength(1);
        expect(await alertsOf(foreign.id)).toHaveLength(0);
        expect((await pmApi.post('/api/alerts/generate', { data: { projectId: foreign.id } })).status()).toBe(404);

        const [foreignAlert] = (await generate(adminApi, foreign.id)).data;
        expect((await list(pmApi, `/api/alerts?projectId=${foreign.id}`)).data).toEqual([]);
        expect((await escalate(pmApi, { alertId: foreignAlert.id })).status()).toBe(404);
        expect((await escalate(pmApi, { projectId: foreign.id, reason: 'x' })).status()).toBe(404);

        // An escalation assigned to the PM is visible even outside their projects
        const assigned = await escalate(adminApi, { projectId: foreign.id, reason: 'Help', assignedToUserId: pmId });
        expect(assigned.status()).toBe(201);
        const visible = await list(pmApi, `/api/escalations?projectId=${foreign.id}`);
        expect(visible.data.map((e) => e.reason)).toEqual(['Help']);
    });

    test('limits what interns and clients can list, and paginates', async ({
        pmApi, adminApi, internApi, clientApi, testClient,
    }) => {
        const [pmId, , internId, clientUserId] = await Promise.all(
            [pmApi, adminApi, internApi, clientApi].map(userId),
        );
        const project = await createTroubledProject(testClient.id, pmId, internId);
        const path = `/api/alerts?projectId=${project.id}`;
        await generate(pmApi, project.id);
        // Health, milestone and risk alerts need data that does not exist yet, and per-person resource
        // alerts are not generated, so store them directly to test visibility (after generating,
        // because a run resolves open alerts whose condition no longer applies)
        const storeAlert = (key, category, subjectUserId = null) =>
            prisma.alert.create({
                data: {
                    projectId: project.id, category, severity: 'MEDIUM', subjectUserId,
                    title: `${category} ${key}`, message: 'Stored for the visibility test', openKey: `${project.id}:${key}`,
                },
            });
        await storeAlert(`resource:${internId}`, 'RESOURCE', internId);
        await storeAlert(`resource:${pmId}`, 'RESOURCE', pmId);
        await storeAlert('risk:score', 'RISK');
        await storeAlert('health', 'HEALTH');
        await storeAlert('milestone:risk', 'MILESTONE');

        // Not a member: nothing, even when asking for the project by id
        expect((await list(internApi, path)).data).toEqual([]);
        expect((await list(clientApi, path)).data).toEqual([]);

        await addMember(project.id, internId);
        await addMember(project.id, clientUserId);

        // An intern sees resource alerts about themself only (not the project-level one)
        const internAlerts = (await list(internApi, path)).data;
        expect(internAlerts.filter((a) => a.category === 'RESOURCE').map((a) => a.subjectUserId)).toEqual([internId]);

        const clientAlerts = (await list(clientApi, path)).data;
        expect([...new Set(clientAlerts.map((a) => a.category))].sort()).toEqual(['HEALTH', 'MILESTONE', 'SCHEDULE']);
        expect(clientAlerts.every((a) => a.escalations === undefined)).toBe(true);

        const internEscalations = (await list(internApi, `/api/escalations?projectId=${project.id}`)).data;
        expect(internEscalations.length).toBeGreaterThan(0);
        const nested = internAlerts.flatMap((a) => a.escalations);
        for (const escalation of [...internEscalations, ...nested]) {
            expect(escalation).not.toHaveProperty('notes');
            expect(escalation).not.toHaveProperty('escalatedByUserId');
            expect(escalation.assignedToUser?.email).toBeUndefined();
        }

        // 2 generated alerts and 5 stored ones
        const page1 = await list(pmApi, `${path}&limit=4`);
        const page2 = await list(pmApi, `${path}&limit=4&cursor=${page1.nextCursor}`);
        expect([page1.count, page2.count, page2.nextCursor]).toEqual([4, 3, null]);
        expect(new Set([...page1.data, ...page2.data].map((a) => a.id)).size).toBe(7);
    });
});
