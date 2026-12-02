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

/** A project that meets every alert condition. */
const createTroubledProject = async (clientId, creatorId, assigneeId) => {
    const project = await createProject(clientId, creatorId, { endDate: inDays(-10) });
    const phase = await addPhase(project.id, 'Milestone Beta', inDays(-5));
    await addTasks(project.id, creatorId, 2, { assigneeId, dueDate: inDays(-5), phaseId: phase.id });
    await addTasks(project.id, creatorId, 2, { assigneeId, status: 'BLOCKED' });
    await addTasks(project.id, creatorId, 1, { assigneeId });
    return project;
};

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

    test('generates health, schedule and milestone alerts, notifies the right people and does not duplicate', async ({
        pmApi, adminApi, internApi, clientApi, testClient,
    }) => {
        const [pmId, adminId, internId, clientUserId] = await Promise.all(
            [pmApi, adminApi, internApi, clientApi].map(userId),
        );
        const project = await createTroubledProject(testClient.id, pmId, internId);
        await addMember(project.id, internId);
        await addMember(project.id, clientUserId);

        const first = await generate(pmApi, project.id);
        expect(first.count).toBe(3);
        expect(first.data.map((a) => `${a.category}:${a.severity}`).sort()).toEqual([
            'HEALTH:CRITICAL',
            'MILESTONE:HIGH',
            'SCHEDULE:CRITICAL',
        ]);
        // No capacity or effort data exists, so resource, risk and delay alerts are N/A (GM-AI-001 s6, s7)
        expect(first.data.some((a) => ['RESOURCE', 'RISK'].includes(a.category))).toBe(false);
        expect(first.data.some((a) => a.title.startsWith('Delay risk'))).toBe(false);

        // CRITICAL alerts, and only those, escalate automatically to an ADMIN
        const escalations = await escalationsOf(project.id);
        expect(escalations.map((e) => e.alert.severity)).toEqual(['CRITICAL', 'CRITICAL']);
        for (const escalation of escalations) {
            expect(escalation.targetRole).toBe('ADMIN');
            expect(escalation.assignedToUser.role).toBe('ADMIN');
        }
        // The guide's target and SLA are recorded on the health escalation
        const healthEscalation = escalations.find((e) => e.alert.category === 'HEALTH');
        expect(healthEscalation.notes).toContain('Guide target: Business Owner and Sponsor. SLA: immediate.');

        expect(await alertNotifications(pmId, project.name)).toHaveLength(3);
        expect(await alertNotifications(adminId, project.name)).toHaveLength(3); // all HIGH or CRITICAL
        expect(await alertNotifications(internId, project.name)).toHaveLength(0); // not a manager or the subject
        expect(await notificationsFor(clientUserId, project.name)).toHaveLength(0);

        const before = (await notificationsFor(pmId, project.name)).length;
        const second = await generate(pmApi, project.id);
        expect([second.count, second.updated.length, second.resolvedCount]).toEqual([0, 0, 0]);
        expect(await alertsOf(project.id)).toHaveLength(3);
        expect(await escalationsOf(project.id)).toHaveLength(2);
        expect(await notificationsFor(pmId, project.name)).toHaveLength(before);
    });

    test('concurrent runs create each alert and escalation once', async ({ pmApi, adminApi, testClient }) => {
        const [pmId] = await Promise.all([pmApi, adminApi].map(userId));
        const project = await createTroubledProject(testClient.id, pmId, pmId);

        const runs = await Promise.all([1, 2, 3].map(() => generate(pmApi, project.id)));

        expect(runs.reduce((sum, run) => sum + run.count, 0)).toBe(3);
        expect(await alertsOf(project.id)).toHaveLength(3);
        expect(await escalationsOf(project.id)).toHaveLength(2);
    });

    test('updates a worsening alert, resolves a cleared one and alerts again on recurrence', async ({
        pmApi, adminApi, testClient,
    }) => {
        const [pmId, adminId] = await Promise.all([pmApi, adminApi].map(userId));
        const project = await createProject(testClient.id, pmId);
        const first = await addPhase(project.id, 'First', inDays(2));

        const created = await generate(pmApi, project.id);
        expect(created.data.map((a) => [a.category, a.severity])).toEqual([['MILESTONE', 'MEDIUM']]);
        expect(await alertNotifications(adminId, project.name)).toHaveLength(0);
        const alertId = created.data[0].id;

        await prisma.phase.update({ where: { id: first.id }, data: { endDate: inDays(-1) } });
        const raised = await generate(pmApi, project.id);
        expect(raised.count).toBe(0);
        expect(raised.updated.map((a) => [a.id, a.severity])).toEqual([[alertId, 'HIGH']]);
        expect(await alertNotifications(pmId, project.name)).toHaveLength(2);
        expect(await alertNotifications(adminId, project.name)).toHaveLength(1);

        // A second late milestone gets a separate alert
        await addPhase(project.id, 'Second', inDays(-2));
        expect((await generate(pmApi, project.id)).count).toBe(1);

        await prisma.phase.updateMany({ where: { projectId: project.id }, data: { status: 'COMPLETED' } });
        expect((await generate(pmApi, project.id)).resolvedCount).toBe(2);
        const resolved = await list(pmApi, `/api/alerts?projectId=${project.id}&status=RESOLVED`);
        expect(resolved.data).toHaveLength(2);

        await prisma.phase.update({ where: { id: first.id }, data: { status: 'ACTIVE' } });
        const recurrence = await generate(pmApi, project.id);
        expect(recurrence.count).toBe(1);
        expect(recurrence.data[0].id).not.toBe(alertId);
    });

    test('tracks increasing risk for each milestone separately', async ({ pmApi, testClient }) => {
        const pmId = await userId(pmApi);
        const project = await createProject(testClient.id, pmId);
        const first = await addPhase(project.id, 'First', inDays(2));
        await addPhase(project.id, 'Second', inDays(2));

        const soon = await generate(pmApi, project.id);
        expect(soon.data.map((a) => a.severity)).toEqual(['MEDIUM', 'MEDIUM']);

        await prisma.phase.update({ where: { id: first.id }, data: { endDate: inDays(-1) } });
        const overdue = await generate(pmApi, project.id);
        expect(overdue.count).toBe(0);
        expect(overdue.updated).toHaveLength(1);
        expect(overdue.updated[0].severity).toBe('HIGH');
        expect(overdue.updated[0].title).toContain('overdue');
    });

    test('moves an escalation to an ADMIN when its alert becomes critical', async ({
        pmApi, adminApi, testClient,
    }) => {
        const [pmId] = await Promise.all([pmApi, adminApi].map(userId));
        const project = await createProject(testClient.id, pmId);
        await addTasks(project.id, pmId, 6, { status: 'DONE' });
        await addTasks(project.id, pmId, 4);
        const alert = (await generate(pmApi, project.id)).data[0];
        expect(alert.severity).toBe('HIGH');
        expect(await escalationsOf(project.id)).toHaveLength(0);

        const res = await escalate(pmApi, { alertId: alert.id });
        expect(res.status()).toBe(201);
        const original = (await res.json()).data;
        expect([original.targetRole, original.assignedToUserId]).toEqual(['PM', pmId]);

        const done = await prisma.task.findMany({ where: { projectId: project.id, status: 'DONE' }, take: 3 });
        await prisma.task.updateMany({ where: { id: { in: done.map((t) => t.id) } }, data: { status: 'TODO' } });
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
        const project = await createProject(testClient.id, pmId, { endDate: inDays(-10) });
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
        const project = await createProject(testClient.id, pmId);
        await addPhase(project.id, 'Late', inDays(-2));
        const alert = (await generate(pmApi, project.id)).data[0];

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
        // Resource and risk alerts need capacity data that does not exist yet, so store them directly
        // (after generating, because a run resolves open alerts whose condition no longer applies)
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

        // Not a member: nothing, even when asking for the project by id
        expect((await list(internApi, path)).data).toEqual([]);
        expect((await list(clientApi, path)).data).toEqual([]);

        await addMember(project.id, internId);
        await addMember(project.id, clientUserId);

        // An intern sees resource alerts about themself only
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

        // 3 generated alerts and 3 stored ones
        const page1 = await list(pmApi, `${path}&limit=4`);
        const page2 = await list(pmApi, `${path}&limit=4&cursor=${page1.nextCursor}`);
        expect([page1.count, page2.count, page2.nextCursor]).toEqual([4, 2, null]);
        expect(new Set([...page1.data, ...page2.data].map((a) => a.id)).size).toBe(6);
    });
});
