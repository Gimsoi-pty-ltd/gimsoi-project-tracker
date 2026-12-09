import {
  getRecommendations,
} from "../../services/intelligence/recommendation.service.js";

export const getRecommendationsController =
  async (req, res, next) => {
    try {
      const result =
        await getRecommendations(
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