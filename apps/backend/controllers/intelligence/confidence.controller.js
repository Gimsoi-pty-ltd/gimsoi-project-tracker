import {
  getProjectConfidence,
} from "../../services/intelligence/confidence.service.js";

export const getConfidence =
  async (req, res, next) => {
    try {
      const result =
        await getProjectConfidence(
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
