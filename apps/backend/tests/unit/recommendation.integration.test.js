import { describe, it, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";

// Mock data supplied by the two shared services.
let intelligenceSummary;
let confidenceResult;
let projectRecord;
let savedHistory;

// Mock Prisma operations. No real database connection is used.
const prismaMock = {
    project: {
        findUnique: async () => projectRecord,
    },

    recommendationHistory: {
        create: async ({ data }) => {
            savedHistory = {
                id: "history-123",
                ...data,
            };

            return savedHistory;
        },

        findFirst: async () => savedHistory,

        findMany: async () =>
            savedHistory ? [savedHistory] : [],

        count: async () => (savedHistory ? 1 : 0),
    },
};

// Mock the exact dependencies imported by recommendation.service.js.
mock.module(import.meta.resolve("../../lib/prisma.js"), {
    exports: {
        default: prismaMock,
    },
});

mock.module(
    import.meta.resolve(
        "../../services/intelligence/intelligenceSummary.service.js"
    ),
    {
        namedExports: {
            getIntelligenceSummary: async () => intelligenceSummary,
        },
    }
);

mock.module(
    import.meta.resolve("../../services/confidence.service.js"),
    {
        namedExports: {
            calculateProjectConfidence: async () => confidenceResult,
        },
    }
);

// Import the service only after registering the mocks.
const {
    generateProjectRecommendations,
    saveRecommendationHistory,
    getLatestProjectRecommendations,
    getRecommendationHistory,
} = await import("../../services/recommendation.service.js");

const PROJECT_ID = "project-123";
const USER_ID = "user-123";

const makeIntelligenceSummary = () => ({
    projectId: PROJECT_ID,
    generatedAt: new Date().toISOString(),
    health: {
        score: 45,
        status: "NEEDS_ATTENTION",
        components: {
            schedule: 40,
        },
    },
    risk: {
        score: 85,
        level: "CRITICAL",
        factors: {
            milestoneRisk: 85,
        },
    },
    delayRisk: {
        score: 80,
        category: "HIGH",
        indicators: {
            timelineConsumption: 80,
        },
    },
});

const makeConfidenceResult = () => ({
    projectId: PROJECT_ID,
    confidenceScore: 85,
    rating: "High Confidence",
    checks: [
        {
            name: "Data completeness",
            score: 40,
            maxScore: 40,
            status: "PASS",
            message: "Project data is complete.",
        },
    ],
});

const makeGeneratedRecommendations = () => ({
    projectId: PROJECT_ID,
    generatedAt: new Date().toISOString(),
    totalRecommendations: 1,
    recommendations: [
        {
            type: "PROJECT_HEALTH",
            priority: "HIGH",
            title: "Review blocked tasks",
            evidence: {
                metric: "health.score",
                value: 45,
            },
        },
    ],
});

beforeEach(() => {
    intelligenceSummary = makeIntelligenceSummary();
    confidenceResult = makeConfidenceResult();

    projectRecord = {
        id: PROJECT_ID,
        createdByUserId: USER_ID,
    };

    savedHistory = null;
});

describe("Recommendation Service - Mocked Integration", () => {
    it("generates recommendations using mocked Intelligence and Confidence services", async () => {
        const result = await generateProjectRecommendations({
            projectId: PROJECT_ID,
            userId: USER_ID,
            userRole: "ADMIN",
        });

        assert.equal(result.projectId, PROJECT_ID);
        assert.equal(result.governance.mode, "FULL");
        assert.equal(result.governance.confidenceScore, 85);

        assert.equal(result.totalRecommendations, 3);
        assert.deepEqual(
            result.recommendations.map((item) => item.priority),
            ["HIGH", "CRITICAL", "HIGH"]
        );

        assert.ok(result.historyId);
        assert.equal(result.historyId, "history-123");
    });

    it("stores recommendation history with intelligence and confidence evidence", async () => {
        const result = await generateProjectRecommendations({
            projectId: PROJECT_ID,
            userId: USER_ID,
            userRole: "ADMIN",
        });

        assert.ok(savedHistory);
        assert.equal(savedHistory.projectId, PROJECT_ID);
        assert.equal(savedHistory.generatedByUserId, USER_ID);

        assert.equal(
            savedHistory.intelligenceSummary.confidence.confidenceScore,
            85
        );

        assert.equal(
            savedHistory.intelligenceSummary.confidence.rating,
            "High Confidence"
        );

        assert.equal(
            savedHistory.totalRecommendations,
            result.totalRecommendations
        );

        assert.ok(Array.isArray(savedHistory.recommendations));
        assert.ok(savedHistory.generatedAt instanceof Date);
    });

    it("saves a recommendation history snapshot directly", async () => {
        const recommendations = makeGeneratedRecommendations();

        const result = await saveRecommendationHistory({
            projectId: PROJECT_ID,
            userId: USER_ID,
            summary: intelligenceSummary,
            generatedRecommendations: recommendations,
        });

        assert.equal(result.id, "history-123");
        assert.equal(result.projectId, PROJECT_ID);
        assert.equal(result.generatedByUserId, USER_ID);
        assert.equal(result.totalRecommendations, 1);
    });

    it("retrieves the latest recommendation history", async () => {
        await generateProjectRecommendations({
            projectId: PROJECT_ID,
            userId: USER_ID,
            userRole: "ADMIN",
        });

        const result = await getLatestProjectRecommendations({
            projectId: PROJECT_ID,
            userId: USER_ID,
            userRole: "ADMIN",
        });

        assert.equal(result.id, "history-123");
        assert.equal(result.projectId, PROJECT_ID);
    });

    it("retrieves paginated recommendation history", async () => {
        await generateProjectRecommendations({
            projectId: PROJECT_ID,
            userId: USER_ID,
            userRole: "ADMIN",
        });

        const result = await getRecommendationHistory({
            projectId: PROJECT_ID,
            userId: USER_ID,
            userRole: "ADMIN",
            page: 1,
            limit: 10,
        });

        assert.equal(result.projectId, PROJECT_ID);
        assert.equal(result.page, 1);
        assert.equal(result.limit, 10);
        assert.equal(result.total, 1);
        assert.equal(result.totalPages, 1);
        assert.equal(result.records.length, 1);
    });

    it("rejects generation when the project does not exist", async () => {
        projectRecord = null;

        await assert.rejects(
            generateProjectRecommendations({
                projectId: PROJECT_ID,
                userId: USER_ID,
                userRole: "ADMIN",
            }),
            /Project not found/
        );

        assert.equal(savedHistory, null);
    });

    it("rejects an intelligence summary belonging to another project", async () => {
        intelligenceSummary.projectId = "another-project";

        await assert.rejects(
            generateProjectRecommendations({
                projectId: PROJECT_ID,
                userId: USER_ID,
                userRole: "ADMIN",
            }),
            /intelligence summary does not match/
        );

        assert.equal(savedHistory, null);
    });

    it("rejects confidence data belonging to another project", async () => {
        confidenceResult.projectId = "another-project";

        await assert.rejects(
            generateProjectRecommendations({
                projectId: PROJECT_ID,
                userId: USER_ID,
                userRole: "ADMIN",
            }),
            /confidence result does not match/
        );

        assert.equal(savedHistory, null);
    });
});
