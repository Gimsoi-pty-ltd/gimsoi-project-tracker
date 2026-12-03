
import { Router } from "express";

import {
    getProjectRecommendations,
    generateRecommendations,
    getRecommendationHistory,
} from "../controllers/recommendation.controller.js";

import { verifyToken } from "../middleware/verify-token.middleware.js";
import { requireAnyRole } from "../middleware/rbac.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
    readLimiter,
    writeLimiter,
} from "../middleware/rate-limiter.middleware.js";
import { requireCSRF } from "../middleware/csrf.middleware.js";

import {
    generateRecommendationSchema,
    projectRecommendationParamsSchema,
    recommendationHistoryQuerySchema,
} from "../schemas/recommendation.schema.js";

const router = Router();

/**
 * GET /api/projects/:id/recommendations
 * Retrieve the latest recommendations for a project.
 */
router.get(
    "/projects/:id/recommendations",
    readLimiter,
    verifyToken,
    requireAnyRole(["ADMIN", "PM"]),
    validate(projectRecommendationParamsSchema, "params"),
    getProjectRecommendations
);

/**
 * POST /api/recommendations/generate
 * Generate and store recommendations for a project.
 */
router.post(
    "/recommendations/generate",
    writeLimiter,
    verifyToken,
    requireAnyRole(["ADMIN", "PM"]),
    requireCSRF,
    validate(generateRecommendationSchema, "body"),
    generateRecommendations
);

/**
 * GET /api/recommendations/history
 * Retrieve paginated recommendation history for a project.
 */
router.get(
    "/recommendations/history",
    readLimiter,
    verifyToken,
    requireAnyRole(["ADMIN", "PM"]),
    validate(recommendationHistoryQuerySchema, "query"),
    getRecommendationHistory
);

export default router;
