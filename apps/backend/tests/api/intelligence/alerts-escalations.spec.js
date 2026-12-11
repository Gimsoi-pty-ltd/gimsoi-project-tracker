import { randomUUID } from 'node:crypto';
import { test, expect } from '../../fixtures/authFixtures.js';
import prisma from '../../../lib/prisma.js';
import { evaluateAndGenerateAlerts } from '../../../services/intelligence/alert.service.js';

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
 * A project with complete data, so the real Confidence Framework rates it HIGH
 * (GM-AI-001 section 6): every mandatory field, a sprint and assigned tasks.
 */
const createReliableProject = async (clientId, creatorId, extra = {}) => {
    const project = await createProject(clientId, creatorId, {
        startDate: inDays(-60), endDate: inDays(30), milestones: 'Beta', ...extra,
    });
    await prisma.sprint.create({ data: { name: 'Sprint 1', projectId: project.id } });
    await addTasks(project.id, creatorId, 2, { assigneeId: creatorId });
    return project;
};

/**
 * The scores the intelligence and confidence services return for a project. The alert engine
 * only compares them with the bands, so tests supply them directly (through the service's
 * `scoreProvider`) instead of building a project that produces them.
 */
const HIGH_CONFIDENCE = { confidenceScore: 90, rating: 'HIGH' };
const scoresOf = ({ health, risk, riskFactors = {}, delay, confidence = HIGH_CONFIDENCE } = {}) => ({
    health: { score: health ?? null, status: 'test' },
    risk: { score: risk ?? null, level: 'test', factors: riskFactors },
    delayRisk: { score: delay ?? null, category: 'test' },
    confidence,
});

/** Runs the alert engine in-process, as the user, with fixed scores and the real database. */
const run = async (user, projectId, scores) => {
    const result = await evaluateAndGenerateAlerts({ projectId, user, scoreProvider: async () => scores });
    return { ...result, count: result.created.length };
};
const pmUser = async (api) => ({ id: await userId(api), role: 'PM' });
const adminUser = async (api) => ({ id: await userId(api), role: 'ADMIN' });

const metadataOf = (alert) => JSON.parse(alert.metadata);
const kinds = (alerts) => alerts.map((a) => `${a.category}:${a.severity}`).sort();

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

    test('raises no alert while the services have no score (N/A)', async ({ pmApi, testClient }) => {
        const pmId = await userId(pmApi);
        // The real services return no score until their required data is recorded (the test
        // server runs without USE_PROXY_METRICS), and a complete project has HIGH confidence.
        const project = await createReliableProject(testClient.id, pmId);

        const result = await generate(pmApi, project.id);
        expect([result.count, result.updated.length, result.resolvedCount]).toEqual([0, 0, 0]);
        expect(await alertsOf(project.id)).toEqual([]);
    });

    test('N/A scores raise nothing', async ({ pmApi, testClient }) => {
        const pm = await pmUser(pmApi);
        const project = await createProject(testClient.id, pm.id);
        const unavailable = {
            health: { score: null, status: 'Incomplete / Score unavailable' },
            risk: { score: null, level: 'UNAVAILABLE', factors: { milestoneRisk: null, resourceConstraintRisk: null } },
            delayRisk: { score: null, category: 'UNAVAILABLE' },
            confidence: HIGH_CONFIDENCE,
        };
        expect((await run(pm, project.id, unavailable)).count).toBe(0);
        expect(await alertsOf(project.id)).toEqual([]);
    });

    test('raises alerts from the health, risk, delay-risk and factor scores, notifies the right people and does not duplicate', async ({
        pmApi, adminApi, internApi, clientApi, testClient,
    }) => {
        const [pm, adminId, internId, clientUserId] = [
            await pmUser(pmApi), await userId(adminApi), await userId(internApi), await userId(clientApi),
        ];
        const project = await createProject(testClient.id, pm.id);
        await addMember(project.id, internId);
        await addMember(project.id, clientUserId);
        const scores = scoresOf({ health: 50, risk: 55, riskFactors: { resourceConstraintRisk: 55 }, delay: 60 });

        const first = await run(pm, project.id, scores);
        expect(kinds(first.created)).toEqual(['HEALTH:CRITICAL', 'RESOURCE:MEDIUM', 'RISK:MEDIUM', 'SCHEDULE:MEDIUM']);
        const health = first.created.find((a) => a.category === 'HEALTH');
        expect(metadataOf(health)).toMatchObject({
            formulaVersion: 'GM-AI-001 v2.1',
            score: 50,
            routing: { role: 'ADMIN', guideTarget: 'Business Owner and Sponsor', slaHours: 0 },
            confidence: { rating: 'HIGH', autoEscalationAllowed: true },
        });

        // Only the CRITICAL alert escalates automatically, to an ADMIN
        const escalations = await escalationsOf(project.id);
        expect(escalations.map((e) => e.alert.severity)).toEqual(['CRITICAL']);
        expect(escalations[0].targetRole).toBe('ADMIN');
        expect(escalations[0].assignedToUser.role).toBe('ADMIN');

        expect(await alertNotifications(pm.id, project.name)).toHaveLength(4);
        expect(await alertNotifications(adminId, project.name)).toHaveLength(1); // HIGH or CRITICAL only
        expect(await alertNotifications(internId, project.name)).toHaveLength(0); // not a manager
        expect(await notificationsFor(clientUserId, project.name)).toHaveLength(0);

        const before = (await notificationsFor(pm.id, project.name)).length;
        const second = await run(pm, project.id, scores);
        expect([second.count, second.updated.length, second.resolvedCount]).toEqual([0, 0, 0]);
        expect(await alertsOf(project.id)).toHaveLength(4);
        expect(await escalationsOf(project.id)).toHaveLength(1);
        expect(await notificationsFor(pm.id, project.name)).toHaveLength(before);
    });

    test('concurrent runs create each alert and escalation once', async ({ pmApi, testClient }) => {
        const pm = await pmUser(pmApi);
        const project = await createProject(testClient.id, pm.id);
        const scores = scoresOf({ health: 50, delay: 60 });

        const runs = await Promise.all([1, 2, 3].map(() => run(pm, project.id, scores)));

        expect(runs.reduce((sum, result) => sum + result.count, 0)).toBe(2);
        expect(await alertsOf(project.id)).toHaveLength(2);
        expect(await escalationsOf(project.id)).toHaveLength(1);
    });

    test('updates a worsening alert, refreshes its figures, resolves a cleared one and alerts again on recurrence', async ({
        pmApi, adminApi, testClient,
    }) => {
        const [pm, adminId] = [await pmUser(pmApi), await userId(adminApi)];
        const project = await createProject(testClient.id, pm.id);
        const withResource = (value) => scoresOf({ riskFactors: { resourceConstraintRisk: value } });

        const created = await run(pm, project.id, withResource(40));
        expect(created.created.map((a) => [a.category, a.severity])).toEqual([['RESOURCE', 'MEDIUM']]);
        expect(await alertNotifications(adminId, project.name)).toHaveLength(0);
        const alertId = created.created[0].id;

        const raised = await run(pm, project.id, withResource(75));
        expect(raised.count).toBe(0);
        expect(raised.updated.map((a) => [a.id, a.severity])).toEqual([[alertId, 'HIGH']]);
        expect(await alertNotifications(pm.id, project.name)).toHaveLength(2);
        expect(await alertNotifications(adminId, project.name)).toHaveLength(1);

        // Same severity, newer figures: refreshed without a new notification
        const refreshed = await run(pm, project.id, withResource(76));
        expect([refreshed.count, refreshed.updated.length, refreshed.resolvedCount]).toEqual([0, 0, 0]);
        expect(metadataOf(await prisma.alert.findUnique({ where: { id: alertId } })).resourceConstraintRisk).toBe(76);
        expect(await alertNotifications(pm.id, project.name)).toHaveLength(2);

        expect((await run(pm, project.id, withResource(10))).resolvedCount).toBe(1);
        const resolved = await list(pmApi, `/api/alerts?projectId=${project.id}&status=RESOLVED`);
        expect(resolved.data).toHaveLength(1);

        const recurrence = await run(pm, project.id, withResource(40));
        expect(recurrence.count).toBe(1);
        expect(recurrence.created[0].id).not.toBe(alertId);
    });

    test('raises a confidence alert, files it under RISK and gates automation', async ({ pmApi, adminApi, testClient }) => {
        const [pm, adminId] = [await pmUser(pmApi), await userId(adminApi)];
        const project = await createProject(testClient.id, pm.id);

        const result = await run(pm, project.id, scoresOf({ confidence: { confidenceScore: 40, rating: 'LOW_HOLD' } }));
        expect(kinds(result.created)).toEqual(['RISK:CRITICAL']);
        expect(metadataOf(result.created[0])).toMatchObject({ confidenceScore: 40, confidenceRating: 'LOW_HOLD' });
        // A CRITICAL alert, but confidence is below 75, so it is not escalated automatically
        expect(await escalationsOf(project.id)).toHaveLength(0);
        expect((await alertNotifications(adminId, project.name))[0].message).toContain('not escalated automatically');
    });

    test('gates automatic escalation by confidence but still creates and notifies the alert', async ({
        pmApi, adminApi, testClient,
    }) => {
        const [pm, adminId] = [await pmUser(pmApi), await userId(adminApi)];
        const project = await createProject(testClient.id, pm.id);

        const gated = await run(pm, project.id, scoresOf({ health: 40, confidence: { confidenceScore: 65, rating: 'MEDIUM_RESTRICTED' } }));
        const health = gated.created.find((a) => a.category === 'HEALTH');
        expect(health.severity).toBe('CRITICAL');
        expect(metadataOf(health).confidence).toMatchObject({
            rating: 'MEDIUM_RESTRICTED', autoEscalationAllowed: false, missingDataNotice: true,
        });

        // Created and notified, but not escalated automatically
        expect(await escalationsOf(project.id)).toHaveLength(0);
        const notice = (await alertNotifications(adminId, project.name)).find((n) => n.title.includes('Critical health'));
        expect(notice.message).toContain('not escalated automatically');

        // A manual escalation is still allowed
        const manual = await escalate(pmApi, { alertId: health.id });
        expect(manual.status()).toBe(201);
        expect((await manual.json()).data.targetRole).toBe('ADMIN');
    });

    test('treats a failed confidence lookup as LOW_HOLD', async ({ pmApi, testClient }) => {
        const pm = await pmUser(pmApi);
        const project = await createProject(testClient.id, pm.id);

        const result = await run(pm, project.id, { ...scoresOf({ health: 40 }), confidence: null });
        expect(kinds(result.created)).toEqual(['HEALTH:CRITICAL']);
        expect(metadataOf(result.created[0]).confidence).toMatchObject({ rating: 'LOW_HOLD', autoEscalationAllowed: false });
        expect(await escalationsOf(project.id)).toHaveLength(0);
    });

    test('escalates automatically once confidence recovers', async ({ pmApi, adminApi, testClient }) => {
        const pm = await pmUser(pmApi);
        const project = await createProject(testClient.id, pm.id);
        const gated = scoresOf({ health: 40, confidence: { confidenceScore: 65, rating: 'MEDIUM_RESTRICTED' } });

        const first = await run(pm, project.id, gated);
        expect(first.count).toBe(2); // the health alert and the confidence alert
        expect(await escalationsOf(project.id)).toHaveLength(0);

        const recovered = await run(pm, project.id, scoresOf({ health: 40 }));
        expect(recovered.count).toBe(0); // the same health alert, not a new one
        expect(recovered.resolvedCount).toBe(1); // the confidence alert clears
        const [escalation] = await escalationsOf(project.id);
        expect([escalation.targetRole, escalation.assignedToUser.role]).toEqual(['ADMIN', 'ADMIN']);
        expect(metadataOf(escalation.alert).confidence).toMatchObject({ rating: 'HIGH', autoEscalationAllowed: true });
        // The automatic escalation is the alert's one unresolved escalation
        expect((await escalate(pmApi, { alertId: escalation.alertId })).status()).toBe(409);
    });

    test('tags alerts for PM verification between 75% and 80% confidence', async ({ pmApi, adminApi, testClient }) => {
        const [pm, adminId] = [await pmUser(pmApi), await userId(adminApi)];
        const project = await createProject(testClient.id, pm.id);

        const run1 = await run(pm, project.id, scoresOf({ health: 40, confidence: { confidenceScore: 77, rating: 'MEDIUM_VERIFY' } }));
        const health = run1.created.find((a) => a.category === 'HEALTH');
        expect(metadataOf(health).confidence).toMatchObject({
            rating: 'MEDIUM_VERIFY', pmVerificationRequired: true, autoEscalationAllowed: true,
        });
        const [tagged] = (await alertNotifications(adminId, project.name)).filter((n) => n.title.includes('Critical health'));
        expect(tagged.title).toContain('[PM VERIFY]');
        // Verification does not stop the CRITICAL alert escalating
        expect(await escalationsOf(project.id)).toHaveLength(1);
    });

    test('moves an escalation to an ADMIN when its alert becomes critical', async ({ pmApi, testClient }) => {
        const pm = await pmUser(pmApi);
        const project = await createProject(testClient.id, pm.id);
        const alert = (await run(pm, project.id, scoresOf({ health: 70 }))).created[0];
        expect(alert.severity).toBe('HIGH');
        expect(await escalationsOf(project.id)).toHaveLength(0);

        const res = await escalate(pmApi, { alertId: alert.id });
        expect(res.status()).toBe(201);
        const original = (await res.json()).data;
        expect([original.targetRole, original.assignedToUserId]).toEqual(['PM', pm.id]);

        await run(pm, project.id, scoresOf({ health: 40 })); // below 60 is CRITICAL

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
        const [pm, adminId, internId] = [await pmUser(pmApi), await userId(adminApi), await userId(internApi)];
        const project = await createProject(testClient.id, pm.id);
        const other = await createProject(testClient.id, pm.id);
        const scores = scoresOf({ health: 40 });
        const critical = (await run(pm, project.id, scores)).created[0];
        expect(critical.severity).toBe('CRITICAL');
        const refused = async (data) => (await escalate(pmApi, data)).status();

        expect(await refused({ alertId: critical.id, targetRole: 'PM' })).toBe(400);
        expect(await refused({ alertId: critical.id, assignedToUserId: pm.id })).toBe(400);
        expect(await refused({ alertId: critical.id, projectId: other.id })).toBe(400);
        expect(await refused({ projectId: other.id, reason: 'x', assignedToUserId: internId })).toBe(400);
        expect(await refused({ projectId: other.id, reason: 'x', assignedToUserId: randomUUID() })).toBe(400);
        expect(await refused({ projectId: other.id, reason: 'x', targetRole: 'ADMIN', assignedToUserId: pm.id })).toBe(400);
        // Already escalated automatically
        expect(await refused({ alertId: critical.id, assignedToUserId: adminId })).toBe(409);

        await prisma.project.update({ where: { id: project.id }, data: { status: 'COMPLETED' } });
        expect((await run(pm, project.id, scores)).resolvedCount).toBe(1);
        expect(await refused({ alertId: critical.id })).toBe(409);
    });

    test('allows only one unresolved escalation per alert under concurrency', async ({ pmApi, testClient }) => {
        const pm = await pmUser(pmApi);
        const project = await createProject(testClient.id, pm.id);
        const alert = (await run(pm, project.id, scoresOf({ health: 70 }))).created[0];
        expect(alert.severity).toBe('HIGH');

        const responses = await Promise.all([1, 2].map(() => escalate(pmApi, { alertId: alert.id })));

        expect(responses.map((r) => r.status()).sort()).toEqual([201, 409]);
        expect(await escalationsOf(project.id)).toHaveLength(1);
    });

    test('keeps a PM inside their own projects', async ({ pmApi, adminApi, testClient }) => {
        const [pm, admin] = [await pmUser(pmApi), await adminUser(adminApi)];
        const own = await createProject(testClient.id, pm.id);
        const foreign = await createProject(testClient.id, admin.id);
        const scores = scoresOf({ health: 70 });

        // Without a projectId only the PM's own projects are evaluated
        await run(pm, undefined, scores);
        expect(await alertsOf(own.id)).toHaveLength(1);
        expect(await alertsOf(foreign.id)).toHaveLength(0);
        expect((await pmApi.post('/api/alerts/generate', { data: { projectId: foreign.id } })).status()).toBe(404);

        const [foreignAlert] = (await run(admin, foreign.id, scores)).created;
        expect((await list(pmApi, `/api/alerts?projectId=${foreign.id}`)).data).toEqual([]);
        expect((await escalate(pmApi, { alertId: foreignAlert.id })).status()).toBe(404);
        expect((await escalate(pmApi, { projectId: foreign.id, reason: 'x' })).status()).toBe(404);

        // An escalation assigned to the PM is visible even outside their projects
        const assigned = await escalate(adminApi, { projectId: foreign.id, reason: 'Help', assignedToUserId: pm.id });
        expect(assigned.status()).toBe(201);
        const visible = await list(pmApi, `/api/escalations?projectId=${foreign.id}`);
        expect(visible.data.map((e) => e.reason)).toEqual(['Help']);
    });

    test('limits what interns and clients can list, and paginates', async ({
        pmApi, adminApi, internApi, clientApi, testClient,
    }) => {
        const [pm, , internId, clientUserId] = [
            await pmUser(pmApi), 0, await userId(internApi), await userId(clientApi),
        ];
        const pmId = pm.id;
        const project = await createProject(testClient.id, pmId);
        const path = `/api/alerts?projectId=${project.id}`;
        // A health alert (escalated) and a delay-risk alert; the rest are stored below
        await run(pm, project.id, scoresOf({ health: 40, delay: 60 }));
        // Stored directly to test visibility (after running, because a run resolves open alerts
        // whose condition no longer applies)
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
        await storeAlert('health:stored', 'HEALTH');
        await storeAlert('milestone:risk', 'MILESTONE');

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

        // 2 generated alerts and 5 stored ones
        const page1 = await list(pmApi, `${path}&limit=4`);
        const page2 = await list(pmApi, `${path}&limit=4&cursor=${page1.nextCursor}`);
        expect([page1.count, page2.count, page2.nextCursor]).toEqual([4, 3, null]);
        expect(new Set([...page1.data, ...page2.data].map((a) => a.id)).size).toBe(7);
    });
});
