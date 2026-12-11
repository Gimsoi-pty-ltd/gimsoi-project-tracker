/**
 * Who may see which projects, alerts and escalation details.
 */
import ROLES from "../constants/roles.js";
import { ALERT_CATEGORY, CLIENT_VISIBLE_CATEGORIES } from "../constants/alert.constants.js";

export const isManager = (role) =>
  role === ROLES.ADMIN || role === ROLES.PROJECT_MANAGER;

/** Prisma Project filter: ADMIN sees all; everyone else, projects they created or belong to. */
export const projectScopeFor = ({ id, role }) => {
  if (role === ROLES.ADMIN) return { isDeleted: false };

  return {
    isDeleted: false,
    OR: [{ createdByUserId: id }, { members: { some: { userId: id } } }],
  };
};

/** Prisma Alert filter applied on top of the project scope. */
export const alertVisibilityFor = ({ id, role }) => {
  if (isManager(role)) return {};

  // Interns see resource alerts only when the alert is about them.
  if (role === ROLES.INTERN) {
    return {
      OR: [{ category: { not: ALERT_CATEGORY.RESOURCE } }, { subjectUserId: id }],
    };
  }

  return { category: { in: [...CLIENT_VISIBLE_CATEGORIES] } };
};

// Escalation fields hidden from anyone who is not an ADMIN or PM.
export const RESTRICTED_ESCALATION_FIELDS = Object.freeze({
  notes: true,
  escalatedByUserId: true,
});
