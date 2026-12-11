import { z } from "zod";
import { ALERT_CATEGORY, ALERT_SEVERITY, ALERT_STATUS } from "../constants/alert.constants.js";

export const listAlertsSchema = z.object({
    projectId: z.string().uuid('projectId must be a valid UUID').optional(),
    category: z.enum(Object.values(ALERT_CATEGORY)).optional(),
    severity: z.enum(Object.values(ALERT_SEVERITY)).optional(),
    status: z.enum(Object.values(ALERT_STATUS)).optional(),
    limit: z.string().regex(/^\d+$/, 'limit must be a positive number').optional(),
    cursor: z.string().uuid('cursor must be a valid UUID').optional(),
});

// The body is optional: without projectId every project in the user's scope is evaluated.
export const generateAlertsSchema = z.object({
    projectId: z.string().uuid('projectId must be a valid UUID').optional(),
}).default({});
