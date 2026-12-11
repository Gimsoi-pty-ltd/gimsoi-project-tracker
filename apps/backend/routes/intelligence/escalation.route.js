import express from "express";
import { verifyToken } from "../../middleware/verify-token.middleware.js";
import authorize from "../../middleware/auth.middleware.js";
import { readLimiter, writeLimiter } from "../../middleware/rate-limiter.middleware.js";
import { requireCSRF } from "../../middleware/csrf.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import { getEscalations, createEscalationHandler } from "../../controllers/intelligence/escalation.controller.js";
import { createEscalationSchema, listEscalationsSchema } from "../../utils/intelligence/escalation.schema.js";

const router = express.Router();

/**
 * GET /api/escalations — VIEW_ESCALATIONS
 * Allowed: ADMIN, PM, INTERN (results are limited by role)
 */
router.get("/", readLimiter, verifyToken, authorize("VIEW_ESCALATIONS"), validate(listEscalationsSchema, "query"), getEscalations);

/**
 * POST /api/escalations/create — CREATE_ESCALATION
 * Allowed: ADMIN, PM
 */
router.post("/create", writeLimiter, verifyToken, authorize("CREATE_ESCALATION"), requireCSRF, validate(createEscalationSchema), createEscalationHandler);

export default router;
