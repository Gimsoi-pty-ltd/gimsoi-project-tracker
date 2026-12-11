import prisma from "../../lib/prisma.js";
import ROLES from "../../constants/roles.js";
import { ALERT_STATUS, ESCALATION_STATUS } from "../../utils/intelligence/alert.constants.js";
import { createNotification } from "../../controllers/notification.controller.js";
import { ConflictError, NotFoundError, ValidationError } from "../../utils/errors.js";
import { resolveAssignee, routingNote, targetRoleForAlert } from "../../utils/intelligence/alertRules.util.js";
import {
  alertVisibilityFor,
  isManager,
  projectScopeFor,
  RESTRICTED_ESCALATION_FIELDS,
} from "../../utils/intelligence/alertAccess.util.js";

const ROUTING_USER_FIELDS = { id: true, role: true, isDeleted: true };
const OLDEST_FIRST = [{ createdAt: "asc" }, { id: "asc" }];

const ESCALATION_INCLUDE = {
  alert: true,
  project: { select: { id: true, name: true, status: true } },
  assignedToUser: { select: { id: true, fullName: true, email: true, role: true } },
};

const findOldestUser = (role) =>
  prisma.user.findFirst({
    where: { role, isDeleted: false },
    orderBy: OLDEST_FIRST,
    select: ROUTING_USER_FIELDS,
  });

/** Applies the routing rules to a project and returns { targetRole, assignee }. */
const routeEscalation = async (project, targetRole) => {
  const [creator, membership, anyPm, anyAdmin] = await Promise.all([
    project.createdByUserId
      ? prisma.user.findUnique({
          where: { id: project.createdByUserId },
          select: ROUTING_USER_FIELDS,
        })
      : null,
    prisma.projectMember.findFirst({
      where: {
        projectId: project.id,
        user: { role: ROLES.PROJECT_MANAGER, isDeleted: false },
      },
      orderBy: OLDEST_FIRST,
      include: { user: { select: ROUTING_USER_FIELDS } },
    }),
    findOldestUser(ROLES.PROJECT_MANAGER),
    findOldestUser(ROLES.ADMIN),
  ]);

  return resolveAssignee({
    targetRole,
    creator,
    memberPm: membership?.user,
    anyPm,
    anyAdmin,
  });
};

/** Notifies the assigned owner and every ADMIN. */
const notifyEscalation = async (escalation) => {
  const { assignedToUserId, targetRole, reason, project } = escalation;
  const admins = await prisma.user.findMany({
    where: { role: ROLES.ADMIN, isDeleted: false },
    select: { id: true },
  });

  const notifications = admins
    .filter((admin) => admin.id !== assignedToUserId)
    .map((admin) =>
      createNotification(
        admin.id,
        `[ESCALATION FILED] Project: ${project.name}`,
        `An escalation was routed to ${targetRole}: ${reason}`,
        "ALERT",
      ),
    );

  if (assignedToUserId) {
    notifications.push(
      createNotification(
        assignedToUserId,
        `[ESCALATION ASSIGNED] Project: ${project.name}`,
        `You have been assigned to an escalation: ${reason}`,
        "ALERT",
      ),
    );
  }

  await Promise.allSettled(notifications);
};

/**
 * Stores a routed escalation and sends its notifications.
 * `openKey` is unique, which allows only one unresolved escalation per alert,
 * even with concurrent requests. Whatever resolves an escalation must clear it.
 */
const recordEscalation = async ({ projectId, alert, route, reason, notes, escalatedByUserId }) => {
  let escalation;
  try {
    escalation = await prisma.escalation.create({
      data: {
        alertId: alert?.id ?? null,
        openKey: alert?.id ?? null,
        projectId,
        targetRole: route.targetRole,
        assignedToUserId: route.assignee?.id ?? null,
        status: ESCALATION_STATUS.PENDING,
        reason: reason || alert.title,
        // Records the guide's target and SLA next to any notes.
        notes: [notes, alert ? routingNote(alert) : null].filter(Boolean).join(" ") || null,
        escalatedByUserId,
      },
      include: ESCALATION_INCLUDE,
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw new ConflictError("This alert already has an unresolved escalation");
    }
    throw error;
  }

  await notifyEscalation(escalation);
  return escalation;
};

/** Validates a manually chosen owner against the routing rules. */
const routeToChosenUser = async (userId, expectedRole) => {
  const assignee = await prisma.user.findUnique({
    where: { id: userId },
    select: ROUTING_USER_FIELDS,
  });

  if (!assignee || assignee.isDeleted) {
    throw new ValidationError("Assigned user does not exist or is inactive");
  }
  if (!isManager(assignee.role)) {
    throw new ValidationError("Escalations can only be assigned to an ADMIN or PM");
  }
  if (expectedRole && assignee.role !== expectedRole) {
    throw new ValidationError(`Assigned user must have the ${expectedRole} role`);
  }

  return { targetRole: assignee.role, assignee };
};

/**
 * Creates an escalation from an open alert, or manually for a project.
 *
 * @param {Object} input - validated request body
 * @param {{ id: string, role: string }} actor - the authenticated user
 */
export const createEscalation = async (
  { alertId, projectId, reason, notes, targetRole, assignedToUserId },
  actor,
) => {
  let alert = null;

  if (alertId) {
    alert = await prisma.alert.findFirst({
      where: { id: alertId, project: projectScopeFor(actor) },
    });
    if (!alert) throw new NotFoundError("Alert not found");
    if (projectId && projectId !== alert.projectId) {
      throw new ValidationError("projectId does not match the alert's project");
    }
    if (alert.status !== ALERT_STATUS.OPEN) {
      throw new ConflictError("Only open alerts can be escalated");
    }
  }

  const project = await prisma.project.findFirst({
    where: { AND: [{ id: alert?.projectId ?? projectId }, projectScopeFor(actor)] },
  });
  if (!project) throw new NotFoundError("Project not found");

  // An alert routed to an ADMIN (Business Owner, Sponsor) cannot be sent elsewhere.
  const alertRole = targetRoleForAlert(alert);
  const requiredRole = alert && alertRole === ROLES.ADMIN ? ROLES.ADMIN : null;
  if (requiredRole && targetRole && targetRole !== requiredRole) {
    throw new ValidationError(`This alert must be escalated to ${requiredRole}`);
  }

  const route = assignedToUserId
    ? await routeToChosenUser(assignedToUserId, requiredRole || targetRole)
    : await routeEscalation(project, targetRole || alertRole);

  return recordEscalation({
    projectId: project.id,
    alert,
    route,
    reason,
    notes,
    escalatedByUserId: actor.id,
  });
};

/**
 * Escalates an alert without a manual action. If the alert already has an
 * unresolved escalation aimed at a different role (for example it has since
 * become critical), that escalation is moved to the correct owner.
 *
 * @returns {Promise<Object|null>} the new or moved escalation, or null if nothing changed
 */
export const autoEscalate = async ({ alert, project, escalatedByUserId }) => {
  const route = await routeEscalation(project, targetRoleForAlert(alert));
  const existing = await prisma.escalation.findUnique({ where: { openKey: alert.id } });

  if (existing) {
    if (existing.targetRole === route.targetRole) return null;

    const moved = await prisma.escalation.update({
      where: { id: existing.id },
      data: {
        targetRole: route.targetRole,
        assignedToUserId: route.assignee?.id ?? null,
        status: ESCALATION_STATUS.PENDING,
      },
      include: ESCALATION_INCLUDE,
    });
    await notifyEscalation(moved);
    return moved;
  }

  try {
    return await recordEscalation({
      projectId: project.id,
      alert,
      route,
      notes: `Created automatically for a ${alert.severity} alert.`,
      escalatedByUserId,
    });
  } catch (error) {
    // A concurrent run escalated the same alert first.
    if (error instanceof ConflictError) return null;
    throw error;
  }
};

/**
 * Lists escalations for the user's projects, plus any assigned to them.
 * Returns up to limit + 1 records for cursor pagination.
 */
export const listEscalations = async (
  { projectId, status, targetRole, limit, cursor },
  user,
) => {
  const conditions = [{ projectId, status, targetRole }, { project: { isDeleted: false } }];

  if (user.role !== ROLES.ADMIN) {
    conditions.push({
      OR: [{ project: projectScopeFor(user) }, { assignedToUserId: user.id }],
    });
  }

  const hasFullAccess = isManager(user.role);
  if (!hasFullAccess) {
    conditions.push({ OR: [{ alertId: null }, { alert: alertVisibilityFor(user) }] });
  }

  return prisma.escalation.findMany({
    where: { AND: conditions },
    include: hasFullAccess
      ? ESCALATION_INCLUDE
      : {
          ...ESCALATION_INCLUDE,
          assignedToUser: { select: { id: true, fullName: true, role: true } },
        },
    ...(hasFullAccess ? {} : { omit: RESTRICTED_ESCALATION_FIELDS }),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
  });
};
