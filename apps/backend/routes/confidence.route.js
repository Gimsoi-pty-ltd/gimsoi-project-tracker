import express from "express";
import { getProjectConfidence } from "../controllers/confidence.controller.js";
import { verifyToken } from "../middleware/verify-token.middleware.js";

const router = express.Router();

// GET /api/projects/:id/confidence
router.get("/:id/confidence", verifyToken, getProjectConfidence);

export default router;