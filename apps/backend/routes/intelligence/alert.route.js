import express from "express";
import { verifyToken } from "../../middleware/verify-token.middleware.js";
import authorize from "../../middleware/auth.middleware.js";
import { readLimiter, writeLimiter } from "../../middleware/rate-limiter.middleware.js";
import { requireCSRF } from "../../middleware/csrf.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import { getAlerts, generateAlertsHandler } from "../../controllers/intelligence/alert.controller.js";
import { generateAlertsSchema, listAlertsSchema } from "../../utils/intelligence/alert.schema.js";

const router = express.Router();

/**
 * GET /api/alerts — VIEW_ALERTS
 * Allowed: ADMIN, PM, INTERN, CLIENT (results are limited by role)
 */
router.get("/", readLimiter, verifyToken, authorize("VIEW_ALERTS"), validate(listAlertsSchema, "query"), getAlerts);

/**
 * POST /api/alerts/generate — GENERATE_ALERTS
 * Allowed: ADMIN, PM
 */
router.post("/generate", writeLimiter, verifyToken, authorize("GENERATE_ALERTS"), requireCSRF, validate(generateAlertsSchema), generateAlertsHandler);

export default router;
