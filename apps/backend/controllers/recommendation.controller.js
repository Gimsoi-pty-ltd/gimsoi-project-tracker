import { asyncHandler } from "../middleware/async-handler.middleware.js";
import * as recommendationService from "../services/recommendation.service.js";

/**
 * GET /api/projects/:id/recommendations
 * Retrieves the latest saved recommendations.
 */
export const getProjectRecommendations = asyncHandler(async (req, res) => {
    const { id: userId, role: userRole } = req.user;

    const data = await recommendationService.getLatestProjectRecommendations({
        projectId: req.params.id,
        userId,
        userRole,
    });

    return res.status(200).json({
        success: true,
        message: data
            ? "Project recommendations retrieved successfully."
            : "No recommendations have been generated for this project yet.",
        data,
    });
});

/**
 * POST /api/recommendations/generate
 * Generates recommendations and saves them to history.
 */
export const generateRecommendations = asyncHandler(async (req, res) => {
    const { projectId } = req.body;
    const { id: userId, role: userRole } = req.user;

    const data = await recommendationService.generateProjectRecommendations({
        projectId,
        userId,
        userRole,
    });

    return res.status(200).json({
        success: true,
        message: "Recommendations generated successfully.",
        data,
    });
});

/**
 * GET /api/recommendations/history
 * Retrieves paginated recommendation history for a project.
 */
export const getRecommendationHistory = asyncHandler(async (req, res) => {
    const { projectId, page, limit } = req.query;
    const { id: userId, role: userRole } = req.user;

    const data = await recommendationService.getRecommendationHistory({
        projectId,
        userId,
        userRole,
        page,
        limit,
    });

    return res.status(200).json({
        success: true,
        message: "Recommendation history retrieved successfully.",
        data,
    });
});
