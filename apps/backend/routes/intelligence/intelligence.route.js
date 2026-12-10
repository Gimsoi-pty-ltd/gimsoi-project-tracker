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

import { z } from "zod";
import { validate } from "../../middleware/validate.middleware.js";

const projectIdParams = z.object({ id: z.string().uuid("Project id must be a valid UUID") });

const router = express.Router();

router.get(
  "/projects/:id/health",
  verifyToken, validate(projectIdParams, "params"),
  getHealth
);

router.get(
  "/projects/:id/risk",
  verifyToken, validate(projectIdParams, "params"),
  getRisk
);

router.get(
  "/projects/:id/delay-risk",
  verifyToken, validate(projectIdParams, "params"),
  getDelayRisk
);

router.get(
  "/projects/:id/intelligence-summary",
  verifyToken, validate(projectIdParams, "params"),
  getSummary
);

export default router;