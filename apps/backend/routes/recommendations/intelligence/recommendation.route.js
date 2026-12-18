import express from "express";

import { verifyToken } from "../../../middleware/verify-token.middleware.js";
import { requireAnyRole } from "../../../middleware/rbac.middleware.js";

import {
  readLimiter,
  writeLimiter,
} from "../../../middleware/rate-limiter.middleware.js";

import { requireCSRF } from "../../../middleware/csrf.middleware.js";

import {
  getProjectRecommendations,
  generateRecommendations,
} from "../../../controllers/recommendations/intelligence/recommendation.controller.js";

const router = express.Router();

/**
 * Project Intelligence Recommendations
 *
 * GET /api/projects/:id/recommendations
 * Retrieves current recommendations for a project.
 *
 * POST /api/recommendations/generate
 * Generates recommendations using current project intelligence.
 *
 * Access: ADMIN, PM
 */

// Retrieve project recommendations.
router.get(
  "/projects/:id/recommendations",
  readLimiter,
  verifyToken,
  requireAnyRole(["ADMIN", "PM"]),
  getProjectRecommendations
);

// Generate project recommendations.
router.post(
  "/recommendations/generate",
  writeLimiter,
  verifyToken,
  requireAnyRole(["ADMIN", "PM"]),
  requireCSRF,
  generateRecommendations
);

export default router;
