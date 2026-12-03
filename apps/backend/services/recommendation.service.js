import prisma from "../lib/prisma.js";
import { NotFoundError } from "../utils/errors.js";
import { assertOwnership } from "../utils/ownership.js";

import { getIntelligenceSummary } from "./intelligence/intelligenceSummary.service.js";
import { calculateProjectConfidence } from "./confidence.service.js";

const isValidScore = (score) =>
    typeof score === "number" &&
    Number.isFinite(score) &&
    score >= 0 &&
    score <= 100;

/**
 * Generates recommendations from valid Intelligence Summary scores.
 *
 * Unavailable and incomplete scores are deliberately ignored.
 * The service does not calculate or invent intelligence scores.
 */
export const generateRecommendationsFromSummary = (summary) => {
    if (!summary || typeof summary !== "object") {
        throw new Error("A valid project intelligence summary is required.");
    }

    const { projectId, health, risk, delayRisk } = summary;

    if (!projectId) {
        throw new Error("Project ID is missing from the intelligence summary.");
    }

    const recommendations = [];

    // Rule 1: Project Health below 60 -> HIGH priority
    if (isValidScore(health?.score) && health.score < 60) {
        recommendations.push({
            type: "PROJECT_HEALTH",
            title: "Review blocked tasks and overdue work",
            description:
                "The project health score is below 60. Review blocked tasks and overdue work to improve project progress.",
            priority: "HIGH",
            evidence: {
                metric: "health.score",
                value: health.score,
                threshold: 60,
                status: health.status ?? null,
                components: health.components ?? {},
            },
        });
    }

    // Rule 2: Project Risk above 70 -> CRITICAL priority
    if (isValidScore(risk?.score) && risk.score > 70) {
        recommendations.push({
            type: "PROJECT_RISK",
            title: "Escalate project review to the PM or Owner",
            description:
                "The project risk score is above 70. Arrange a project review to investigate the contributing risk factors.",
            priority: "CRITICAL",
            evidence: {
                metric: "risk.score",
                value: risk.score,
                threshold: 70,
                level: risk.level ?? null,
                factors: risk.factors ?? {},
            },
        });
    }

    // Rule 3: Delay Risk above 70 -> HIGH priority
    if (isValidScore(delayRisk?.score) && delayRisk.score > 70) {
        recommendations.push({
            type: "DELAY_RISK",
            title: "Rebalance workload and address critical tasks",
            description:
                "The project delay risk score is above 70. Review workload distribution and resolve critical tasks that may affect delivery.",
            priority: "HIGH",
            evidence: {
                metric: "delayRisk.score",
                value: delayRisk.score,
                threshold: 70,
                category: delayRisk.category ?? null,
                indicators: delayRisk.indicators ?? {},
            },
        });
    }

    return {
        projectId,
        generatedAt: new Date().toISOString(),
        totalRecommendations: recommendations.length,
        recommendations,
    };
};

/**
 * Applies Mojalefa's Confidence Framework governance rules.
 *
 * The confidence score and rating come directly from the
 * shared confidence service. This service does not recalculate them.
 */
export const applyConfidenceGovernance = (
    generatedRecommendations,
    confidence
) => {
    const confidenceScore = confidence?.confidenceScore;
    const rating = confidence?.rating;

    // Fail safely if the confidence service returns invalid data.
    if (!isValidScore(confidenceScore) || !rating) {
        return {
            ...generatedRecommendations,
            totalRecommendations: 0,
            recommendations: [],
            governance: {
                confidenceScore: null,
                rating: "Low (Hold)",
                mode: "HOLD",
                automatedActionsAllowed: false,
                requiresPMVerification: false,
                notice:
                    "Recommendations are on hold because project confidence data is unavailable or invalid.",
            },
        };
    }

    // HIGH CONFIDENCE: Full recommendation access.
    if (rating === "High Confidence" && confidenceScore >= 80) {
        return {
            ...generatedRecommendations,
            governance: {
                confidenceScore,
                rating,
                mode: "FULL",
                automatedActionsAllowed: true,
                requiresPMVerification: false,
                notice: "Project data meets the high-confidence requirement.",
            },
        };
    }

    // MEDIUM (VERIFY): Recommendations require PM verification.
    if (
        rating === "Medium (Verify)" &&
        confidenceScore >= 75 &&
        confidenceScore < 80
    ) {
        const recommendations = generatedRecommendations.recommendations.map(
            (recommendation) => ({
                ...recommendation,
                tags: ["PM_VERIFICATION_REQUIRED"],
                automatedActionsAllowed: false,
            })
        );

        return {
            ...generatedRecommendations,
            totalRecommendations: recommendations.length,
            recommendations,
            governance: {
                confidenceScore,
                rating,
                mode: "VERIFY",
                automatedActionsAllowed: false,
                requiresPMVerification: true,
                notice:
                    "A Project Manager must verify each recommendation before action is taken.",
            },
        };
    }

    // MEDIUM (RESTRICTED): Advisory recommendations only.
    // Automated actions are disabled and missing data must be addressed.
    if (
        rating === "Medium (Restricted)" &&
        confidenceScore >= 60 &&
        confidenceScore < 75
    ) {
        const recommendations = generatedRecommendations.recommendations.map(
            (recommendation) => ({
                ...recommendation,
                tags: ["DATA_COMPLETION_REQUIRED"],
                automatedActionsAllowed: false,
            })
        );

        const missingChecks = (confidence.checks ?? [])
            .filter((check) => check.status !== "PASS")
            .map((check) => ({
                name: check.name,
                message: check.message,
            }));

        return {
            ...generatedRecommendations,
            totalRecommendations: recommendations.length,
            recommendations,
            governance: {
                confidenceScore,
                rating,
                mode: "RESTRICTED",
                automatedActionsAllowed: false,
                requiresPMVerification: true,
                missingData: missingChecks,
                notice:
                    "Automated actions are disabled. Complete or verify missing project data before relying on recommendations.",
            },
        };
    }

    // LOW (HOLD): Suppress recommendations entirely.
    return {
        ...generatedRecommendations,
        totalRecommendations: 0,
        recommendations: [],
        governance: {
            confidenceScore,
            rating: "Low (Hold)",
            mode: "HOLD",
            automatedActionsAllowed: false,
            requiresPMVerification: false,
            notice:
                "Recommendations are suppressed because project confidence is below 60%. Improve project data completeness and quality first.",
        },
    };
};

/**
 * Saves a recommendation generation snapshot to the database.
 */
export const saveRecommendationHistory = async ({
    projectId,
    userId,
    summary,
    generatedRecommendations,
}) => {
    return prisma.recommendationHistory.create({
        data: {
            projectId,
            generatedByUserId: userId,
            recommendations: generatedRecommendations.recommendations,
            intelligenceSummary: summary,
            totalRecommendations:
                generatedRecommendations.totalRecommendations,
            generatedAt: new Date(generatedRecommendations.generatedAt),
        },
    });
};

/**
 * Retrieves Intelligence and Confidence data, generates recommendations,
 * applies governance, saves history and returns the result.
 */
export const generateProjectRecommendations = async ({
    projectId,
    userId,
    userRole,
}) => {
    if (!projectId) {
        throw new Error("Project ID is required.");
    }

    // Confirm that the requested project exists.
    const project = await prisma.project.findUnique({
        where: { id: String(projectId) },
        select: {
            id: true,
            createdByUserId: true,
        },
    });

    if (!project) {
        throw new NotFoundError("Project not found.");
    }

    // Preserve the existing project ownership/access check.
    assertOwnership(project, userId, userRole);

    // Both services are called directly within the same backend.
    const [summary, confidence] = await Promise.all([
        getIntelligenceSummary(project.id),
        calculateProjectConfidence(project.id),
    ]);

    // Protect against receiving data for a different project.
    if (String(summary?.projectId) !== String(project.id)) {
        throw new Error(
            "The intelligence summary does not match the requested project."
        );
    }

    if (String(confidence?.projectId) !== String(project.id)) {
        throw new Error(
            "The confidence result does not match the requested project."
        );
    }

    // Generate recommendations only from valid intelligence scores.
    const baseRecommendations =
        generateRecommendationsFromSummary(summary);

    // Apply confidence governance before returning recommendations.
    const governedRecommendations = applyConfidenceGovernance(
        baseRecommendations,
        confidence
    );

    // Store both intelligence and confidence information for traceability.
    const historySnapshot = {
        ...summary,
        confidence: {
            confidenceScore: confidence.confidenceScore,
            rating: confidence.rating,
            checks: confidence.checks,
        },
    };

    const history = await saveRecommendationHistory({
        projectId: project.id,
        userId,
        summary: historySnapshot,
        generatedRecommendations: governedRecommendations,
    });

    return {
        ...governedRecommendations,
        confidence: {
            confidenceScore: confidence.confidenceScore,
            rating: confidence.rating,
        },
        historyId: history.id,
    }; 
}; 

/**
 * Retrieves the latest saved recommendation generation for a project.
 * Does not generate new recommendations or create a history record.
 */
export const getLatestProjectRecommendations = async ({
    projectId,
    userId,
    userRole,
}) => {
    const project = await prisma.project.findUnique({
        where: { id: String(projectId) },
        select: {
            id: true,
            createdByUserId: true,
        },
    });

    if (!project) {
        throw new NotFoundError("Project not found.");
    }

    assertOwnership(project, userId, userRole);

    return prisma.recommendationHistory.findFirst({
        where: {
            projectId: project.id,
        },
        orderBy: {
            generatedAt: "desc",
        },
    });
};

/**
 * Retrieves paginated recommendation history for an authorised project.
 */
export const getRecommendationHistory = async ({
    projectId,
    userId,
    userRole,
    page = 1,
    limit = 10,
}) => {
    const project = await prisma.project.findUnique({
        where: { id: String(projectId) },
        select: {
            id: true,
            createdByUserId: true,
        },
    });

    if (!project) {
        throw new NotFoundError("Project not found.");
    }

    assertOwnership(project, userId, userRole);

    const skip = (page - 1) * limit;

    const [records, total] = await Promise.all([
        prisma.recommendationHistory.findMany({
            where: {
                projectId: project.id,
            },
            orderBy: {
                generatedAt: "desc",
            },
            skip,
            take: limit,
        }),
        prisma.recommendationHistory.count({
            where: {
                projectId: project.id,
            },
        }),
    ]);

    return {
        projectId: project.id,
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        records,
    };
};

