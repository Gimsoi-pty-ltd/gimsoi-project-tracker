import express from "express";

import {
  getHealth,
  getRisk,
  getDelayRisk,
  getDataQuality,
  getSummary,
} from "../../controllers/intelligence/intelligence.controller.js";

import { getConfidence } from "../../controllers/intelligence/confidence.controller.js";

const router = express.Router();

/**
 * Data Quality
 */
router.get(
  "/projects/:id/data-quality",
  getDataQuality
);

/**
 * Health
 */
router.get(
  "/projects/:id/health",
  getHealth
);

/**
 * Risk
 */
router.get(
  "/projects/:id/risk",
  getRisk
);

/**
 * Delay Risk
 */
router.get(
  "/projects/:id/delay-risk",
  getDelayRisk
);

/**
 * Intelligence Summary
 */
router.get(
  "/projects/:id/intelligence-summary",
  getSummary
);

/**
 * Confidence
 */
router.get(
  "/projects/:id/confidence",
  getConfidence
);

export default router;