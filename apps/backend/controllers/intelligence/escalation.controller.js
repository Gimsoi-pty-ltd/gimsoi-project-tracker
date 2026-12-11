import { asyncHandler } from "../../middleware/async-handler.middleware.js";
import { buildPage, parsePagination } from "../../utils/pagination.js";
import { createEscalation, listEscalations } from "../../services/intelligence/escalation.service.js";

/**
 * GET /api/escalations
 * List escalations available to the authenticated user.
 */
export const getEscalations = asyncHandler(async (req, res) => {
  const { limit, cursor } = parsePagination(req.query);
  const records = await listEscalations({ ...req.query, limit, cursor }, req.user);
  const { data, nextCursor } = buildPage(records, limit);

  res.status(200).json({ success: true, count: data.length, data, nextCursor });
});

/**
 * POST /api/escalations/create
 * Create an escalation from a qualifying condition or authorised action.
 */
export const createEscalationHandler = asyncHandler(async (req, res) => {
  const escalation = await createEscalation(req.body, req.user);

  res.status(201).json({
    success: true,
    message: "Escalation created successfully",
    data: escalation,
  });
});
