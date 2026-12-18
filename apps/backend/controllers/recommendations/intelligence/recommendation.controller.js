import {
  generateProjectRecommendations,
} from "../../../services/recommendations/intelligence/recommendation.service.js";

import {
  getProjectById,
} from "../../../services/project.service.js";

import {
  assertOwnership,
} from "../../../utils/ownership.js";

import {
  NotFoundError,
} from "../../../utils/errors.js";

/**
 * Ensures the requesting user can access the project.
 */
async function checkProjectAccess(projectId, user) {
  const project = await getProjectById(projectId);

  if (!project) {
    throw new NotFoundError("Project not found");
  }

  assertOwnership(project, user.id, user.role);
}

/**
 * GET /api/projects/:id/recommendations
 */
export async function getProjectRecommendations(req, res, next) {
  try {
    const projectId = req.params.id;

    await checkProjectAccess(projectId, req.user);

    const result = await generateProjectRecommendations(projectId);

    return res.status(200).json({
      success: true,
      message: "Project recommendations retrieved successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/recommendations/generate
 */
export async function generateRecommendations(req, res, next) {
  try {
    const projectId = req.body?.projectId;

    if (
      projectId === undefined ||
      projectId === null ||
      !String(projectId).trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "projectId is required.",
      });
    }

    await checkProjectAccess(projectId, req.user);

    const result = await generateProjectRecommendations(projectId);

    return res.status(200).json({
      success: true,
      message: "Project recommendations generated successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
