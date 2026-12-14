import express from "express";

import {
  getHealth,
  getRisk,
  getDelayRisk,
  getSummary,
} from "../../controllers/intelligence/intelligence.controller.js";

import {
  verifyToken,
} from "../../middleware/verify-token.middleware.js";

const router = express.Router();

/**
 * GET
 * /api/projects/:id/health
 */
router.get(
  "/projects/:id/health",
  verifyToken,
  getHealth
);

/**
 * GET
 * /api/projects/:id/risk
 */
router.get(
  "/projects/:id/risk",
  verifyToken,
  getRisk
);

/**
 * GET
 * /api/projects/:id/delay-risk
 */
router.get(
  "/projects/:id/delay-risk",
  verifyToken,
  getDelayRisk
);

/**
 * GET
 * /api/projects/:id/intelligence-summary
 */
router.get(
  "/projects/:id/intelligence-summary",
  verifyToken,
  getSummary
);

export default router;