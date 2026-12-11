import { z } from "zod";
import ROLES from "../constants/roles.js";
import { ESCALATION_STATUS } from "../constants/alert.constants.js";

const targetRole = z.enum([ROLES.ADMIN, ROLES.PROJECT_MANAGER]);

export const listEscalationsSchema = z.object({
    projectId: z.string().uuid('projectId must be a valid UUID').optional(),
    status: z.enum(Object.values(ESCALATION_STATUS)).optional(),
    targetRole: targetRole.optional(),
    limit: z.string().regex(/^\d+$/, 'limit must be a positive number').optional(),
    cursor: z.string().uuid('cursor must be a valid UUID').optional(),
});

export const createEscalationSchema = z.object({
    alertId: z.string().uuid('alertId must be a valid UUID').optional(),
    projectId: z.string().uuid('projectId must be a valid UUID').optional(),
    reason: z.string().trim().min(1, 'reason cannot be empty').max(1000).optional(),
    notes: z.string().trim().max(5000).optional(),
    targetRole: targetRole.optional(),
    assignedToUserId: z.string().uuid('assignedToUserId must be a valid UUID').optional(),
})
    .refine((data) => data.alertId || data.projectId, {
        message: 'alertId or projectId is required',
    })
    .refine((data) => data.alertId || data.reason, {
        message: 'reason is required for a manual escalation',
    });
