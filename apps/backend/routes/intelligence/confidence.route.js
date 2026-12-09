import express from "express";

import {
  getConfidence,
} from "../../controllers/intelligence/confidence.controller.js";

const router = express.Router();

router.get(
  "/projects/:id/confidence",
  getConfidence
);

export default router;