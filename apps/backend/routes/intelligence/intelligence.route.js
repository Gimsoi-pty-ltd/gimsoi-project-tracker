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

router.get(
  "/projects/:id/health",
  verifyToken,
  getHealth
);

router.get(
  "/projects/:id/risk",
  verifyToken,
  getRisk
);

router.get(
  "/projects/:id/delay-risk",
  verifyToken,
  getDelayRisk
);

router.get(
  "/projects/:id/intelligence-summary",
  verifyToken,
  getSummary
);

export default router;