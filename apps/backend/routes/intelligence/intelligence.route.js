import express from "express";

import {
  getHealth,
  getRisk,
  getDelayRisk,
  getSummary,
} from "../../controllers/intelligence/intelligence.controller.js";

const router = express.Router();

router.get(
  "/projects/:id/health",
  getHealth
);

router.get(
  "/projects/:id/risk",
  getRisk
);

router.get(
  "/projects/:id/delay-risk",
  getDelayRisk
);

router.get(
  "/projects/:id/intelligence-summary",
  getSummary
);

export default router;