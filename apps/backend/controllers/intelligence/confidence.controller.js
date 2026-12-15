import { getProjectConfidence } from "../../services/intelligence/confidence.service.js";

export async function getConfidence(req, res, next) {
  try {
    const result = await getProjectConfidence(req.params.id);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}