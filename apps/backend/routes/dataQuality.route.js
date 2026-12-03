import express from "express";

import {
  getDataQuality,
} from "../controllers/dataQuality.controller.js";

const router = express.Router();

router.get(
  "/projects/:id/data-quality",
  getDataQuality
);

export default router;