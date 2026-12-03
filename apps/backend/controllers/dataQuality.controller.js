import {
  getProjectDataQuality,
} from "../services/dataQuality.service.js";

export const getDataQuality = async (
  req,
  res,
  next
) => {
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