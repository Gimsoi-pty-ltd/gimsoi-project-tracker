import express from "express";

import {
  getRecommendationsController,
} from "../../controllers/intelligence/recommendation.controller.js";

const router = express.Router();

router.get(
  "/projects/:id/recommendations",
  getRecommendationsController
);

export default router;