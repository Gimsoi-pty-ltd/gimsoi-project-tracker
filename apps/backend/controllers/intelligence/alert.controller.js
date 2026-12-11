import { asyncHandler } from "../../middleware/async-handler.middleware.js";
import { buildPage, parsePagination } from "../../utils/pagination.js";
import { evaluateAndGenerateAlerts, listAlerts } from "../../services/intelligence/alert.service.js";

/**
 * GET /api/alerts
 * List alerts available to the authenticated user.
 */
export const getAlerts = asyncHandler(async (req, res) => {
  const { limit, cursor } = parsePagination(req.query);
  const records = await listAlerts({ ...req.query, limit, cursor }, req.user);
  const { data, nextCursor } = buildPage(records, limit);

  res.status(200).json({ success: true, count: data.length, data, nextCursor });
});

/**
 * POST /api/alerts/generate
 * Evaluate project conditions and generate eligible alerts.
 */
export const generateAlertsHandler = asyncHandler(async (req, res) => {
  const { created, updated, resolvedCount } = await evaluateAndGenerateAlerts({
    projectId: req.body.projectId,
    user: req.user,
  });

  res.status(201).json({
    success: true,
    message: `Alert evaluation complete. ${created.length} new, ${updated.length} updated, ${resolvedCount} resolved.`,
    count: created.length,
    data: created,
    updated,
    resolvedCount,
  });
});
