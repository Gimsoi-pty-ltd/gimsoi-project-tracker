import {
  getProjectHealthScore,
} from "../../services/intelligence/healthScore.service.js";

import {
  getProjectRiskScore,
} from "../../services/intelligence/riskScore.service.js";

import {
  getProjectDelayRisk,
} from "../../services/intelligence/delayRisk.service.js";

import {
  getIntelligenceSummary,
} from "../../services/intelligence/intelligenceSummary.service.js";

import {
  getProjectDataQuality,
} from "../../services/intelligence/dataQuality.service.js";

export const getHealth =
  async (req, res, next) => {
    try {
      const result =
        await getProjectHealthScore(
          req.params.id
        );

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

export const getRisk =
  async (req, res, next) => {
    try {
      const result =
        await getProjectRiskScore(
          req.params.id
        );

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

export const getDelayRisk =
  async (req, res, next) => {
    try {
      const result =
        await getProjectDelayRisk(
          req.params.id
        );

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

export const getDataQuality =
  async (req, res, next) => {
    try {
      const result =
        await getProjectDataQuality(
          req.params.id
        );

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

export const getSummary =
  async (req, res, next) => {
    try {
      const result =
        await getIntelligenceSummary(
          req.params.id
        );

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };