import express from "express";
import { getConfidence } from "../../controllers/intelligence/confidence.controller.js";
import { verifyToken } from "../../middleware/verify-token.middleware.js"; // Import the middleware

const router = express.Router();

// Add verifyToken right here!
router.get(
  "/projects/:id/confidence",
  verifyToken, 
  getConfidence
);

export default router;