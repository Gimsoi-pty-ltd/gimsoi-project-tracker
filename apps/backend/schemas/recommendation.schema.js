import { z } from "zod";

export const generateRecommendationSchema = z.object({
    projectId: z.string().uuid("A valid project ID is required."),
});

export const projectRecommendationParamsSchema = z.object({
    id: z.string().uuid("A valid project ID is required."),
});

export const recommendationHistoryQuerySchema = z.object({
    projectId: z.string().uuid("A valid project ID is required."),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
});
