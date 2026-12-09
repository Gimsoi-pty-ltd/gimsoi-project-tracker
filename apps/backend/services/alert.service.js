import prisma from "../lib/prisma.js";
import ROLES from "../constants/roles.js";
import {
  ALERT_SEVERITY,
  ALERT_SEVERITY_RANK,
  ALERT_STATUS,
} from "../constants/alert.constants.js";
import { createNotification } from "../controllers/notification.controller.js";
import { autoEscalate } from "./escalation.service.js";
import { calculateProjectConfidence } from "./confidence.service.js";
import { NotFoundError } from "../utils/errors.js";
import {
  applyConfidenceGate,
  confidenceMetadata,
  evaluateProjectConditions,
  shouldAutoEscalate,
} from "../utils/alertRules.util.js";
import {
  alertVisibilityFor,
  isManager,
  projectScopeFor,
  RESTRICTED_ESCALATION_FIELDS,
} from "../utils/alertAccess.util.js";

/**
 * Stores one condition. There is at most one open alert per project and
 * condition, enforced by the unique `openKey`.
 *
 * @returns {Promise<{ alert: Object|null, change: "created"|"raised"|"lowered"|"none" }>}
 */
const saveAlert = async (projectId, { key, metadata, ...fields }) => {
  const openKey = `${projectId}:${key}`;
  const data = { ...fields, metadata: JSON.stringify(metadata) };
  const existing = await prisma.alert.findUnique({ where: { openKey } });

  if (!existing) {
    try {
      const alert = await prisma.alert.create({ data: { ...data, projectId, openKey } });
      return { alert, change: "created" };
    } catch (error) {
      // A concurrent run created the same alert first.
      if (error.code === "P2002") return { alert: null, change: "none" };
      throw error;
    }
  }

  if (existing.severity === data.severity) {
    const isCurrent =
      existing.title === data.title &&
      existing.message === data.message &&
      existing.metadata === data.metadata;
    if (isCurrent) return { alert: existing, change: "none" };

    // Same severity, newer figures (score, days overdue, confidence): refresh quietly.
    await prisma.alert.updateMany({
      where: { id: existing.id, openKey },
      data: { title: data.title, message: data.message, metadata: data.metadata },
    });
    const refreshed = await prisma.alert.findUnique({ where: { id: existing.id } });
    return { alert: refreshed ?? existing, change: "none" };
  }

  // Matching on the old severity lets only one concurrent run report the change.
  const { count } = await prisma.alert.updateMany({
    where: { id: existing.id, openKey, severity: existing.severity },
    data,
  });
  if (count === 0) return { alert: null, change: "none" };

  const alert = await prisma.alert.findUnique({ where: { id: existing.id } });
  const isRaised = ALERT_SEVERITY_RANK[data.severity] > ALERT_SEVERITY_RANK[existing.severity];
  return { alert, change: isRaised ? "raised" : "lowered" };
};

/**
 * Recipients: the project creator, managing members, the affected assignee for
 * resource alerts, and all ADMINs for HIGH and CRITICAL. Never CLIENT users.
 */
const notifyAlert = async (project, alert, confidence) => {
  const managingMemberIds = project.members
    .filter((m) => m.role === "OWNER" || isManager(m.user.role))
    .map((m) => m.userId);
  const involvedIds = [project.createdByUserId, alert.subjectUserId, ...managingMemberIds].filter(
    Boolean,
  );
  const includeAdmins =
    ALERT_SEVERITY_RANK[alert.severity] >= ALERT_SEVERITY_RANK[ALERT_SEVERITY.HIGH];

  const recipients = await prisma.user.findMany({
    where: {
      isDeleted: false,
      role: { not: ROLES.CLIENT },
      OR: [{ id: { in: involvedIds } }, ...(includeAdmins ? [{ role: ROLES.ADMIN }] : [])],
    },
    select: { id: true },
  });

  const verifyTag = confidence.pmVerificationRequired ? " [PM VERIFY]" : "";
  const notice = confidence.missingDataNotice
    ? " Data confidence is low: required data is missing, so this alert is not escalated automatically."
    : "";

  await Promise.allSettled(
    recipients.map(({ id }) =>
      createNotification(
        id,
        `[${alert.severity} ALERT]${verifyTag} ${alert.title}`,
        `${alert.message}${notice}`,
        "ALERT",
      ),
    ),
  );
};

/**
 * Confidence rating for a project (GM-AI-001 section 6), read from the Confidence
 * Framework service. A failed lookup is logged and treated as LOW_HOLD, so it never
 * enables automation.
 */
const confidenceFor = async (projectId) => {
  try {
    const { confidenceScore, rating } = await calculateProjectConfidence(projectId);
    return confidenceMetadata({ score: confidenceScore, rating });
  } catch (error) {
    console.error(`[alerts] confidence unavailable for project ${projectId}: ${error.message}`);
    return confidenceMetadata(null);
  }
};

const needsEscalation = async (alert, change) => {
  if (!shouldAutoEscalate(alert)) return false;
  if (change === "created" || change === "raised") return true;
  // Retry if an earlier run saved the alert but failed to escalate it.
  return (await prisma.escalation.count({ where: { alertId: alert.id } })) === 0;
};

/** Resolves open alerts whose condition no longer applies. */
const resolveClearedAlerts = async (projectId, activeOpenKeys) => {
  const { count } = await prisma.alert.updateMany({
    where: {
      projectId,
      status: ALERT_STATUS.OPEN,
      openKey: { not: null, notIn: activeOpenKeys },
    },
    data: { status: ALERT_STATUS.RESOLVED, openKey: null },
  });
  return count;
};

/**
 * Evaluates project conditions, then creates, updates and resolves alerts.
 *
 * @param {Object} options
 * @param {string} [options.projectId] - evaluate one project; otherwise every project in the user's scope
 * @param {{ id: string, role: string }} options.user - the user triggering the evaluation
 * @returns {Promise<{ created: Array, updated: Array, resolvedCount: number }>}
 */
export const evaluateAndGenerateAlerts = async ({ projectId, user }) => {
  const projects = await prisma.project.findMany({
    where: { AND: [projectScopeFor(user), { id: projectId }] },
    include: {
      tasks: {
        where: { isDeleted: false },
        include: { assignee: { select: { id: true, fullName: true, isDeleted: true } } },
      },
      phases: { where: { isDeleted: false } },
      members: { include: { user: { select: { id: true, role: true } } } },
    },
  });

  if (projectId && projects.length === 0) throw new NotFoundError("Project not found");

  const now = new Date();
  const result = { created: [], updated: [], resolvedCount: 0 };

  for (const project of projects) {
    // There are no milestone or blocker tables yet, so Health, Milestone, Dependency,
    // Delay Risk and Risk Score are N/A. Pass { milestones, blockers } here once they exist.
    const conditions = evaluateProjectConditions(project, now);

    // Confidence gates automation only: alerts are still created, but below 75
    // they are not escalated automatically (a manual escalation still works).
    const confidence = conditions.length > 0 ? await confidenceFor(project.id) : null;
    const gate = confidence ? applyConfidenceGate(confidence.rating) : null;

    for (const condition of conditions) {
      const { alert, change } = await saveAlert(project.id, {
        ...condition,
        metadata: { ...condition.metadata, confidence },
      });
      if (!alert) continue;

      if (change === "created") result.created.push(alert);
      if (change === "raised" || change === "lowered") result.updated.push(alert);
      if (change === "created" || change === "raised") await notifyAlert(project, alert, confidence);

      if (gate.allowAutoEscalate && (await needsEscalation(alert, change))) {
        await autoEscalate({ alert, project, escalatedByUserId: user.id });
      }
    }

    result.resolvedCount += await resolveClearedAlerts(
      project.id,
      conditions.map(({ key }) => `${project.id}:${key}`),
    );
  }

  return result;
};

/**
 * Lists the alerts the user may see.
 * Returns up to limit + 1 records for cursor pagination.
 */
export const listAlerts = async (
  { category, severity, status, projectId, limit, cursor },
  user,
) => {
  let escalations = false;
  if (isManager(user.role)) escalations = true;
  else if (user.role === ROLES.INTERN) escalations = { omit: RESTRICTED_ESCALATION_FIELDS };

  return prisma.alert.findMany({
    where: {
      AND: [
        { project: projectScopeFor(user) },
        alertVisibilityFor(user),
        { category, severity, status, projectId },
      ],
    },
    include: {
      project: { select: { id: true, name: true, status: true } },
      ...(escalations ? { escalations } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
  });
};
