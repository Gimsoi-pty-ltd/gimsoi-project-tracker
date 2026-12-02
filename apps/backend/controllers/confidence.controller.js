import { calculateProjectConfidence } from "../services/confidence.service.js";

export const getProjectConfidence = async (req, res, next) => {
  try {
    const { id } = req.params;
    const confidenceData = await calculateProjectConfidence(id);

    res.status(200).json({
      success: true,
      data: confidenceData,
    });
  } catch (error) {
    if (error.message === "Project not found") {
      return res.status(404).json({ success: false, message: error.message });
    }
    next(error);
  }
};