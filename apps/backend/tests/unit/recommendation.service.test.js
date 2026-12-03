import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
    generateRecommendationsFromSummary,
    applyConfidenceGovernance,
} from "../../services/recommendation.service.js";

describe("Recommendation Service", () => {
    // ==========================================
    // RECOMMENDATION GENERATION TESTS
    // ==========================================

    it("generates all three recommendations when their thresholds are exceeded", () => {
        const summary = {
            projectId: "project-123",
            health: { score: 45, status: "NEEDS_ATTENTION" },
            risk: { score: 85, level: "CRITICAL", factors: {} },
            delayRisk: { score: 80, category: "HIGH", indicators: {} },
        };

        const result = generateRecommendationsFromSummary(summary);

        assert.equal(result.totalRecommendations, 3);
        assert.equal(result.recommendations.length, 3);

        assert.deepEqual(
            result.recommendations.map((item) => item.type),
            ["PROJECT_HEALTH", "PROJECT_RISK", "DELAY_RISK"]
        );
    });

    it("assigns the correct priority to each recommendation", () => {
        const summary = {
            projectId: "project-123",
            health: { score: 45 },
            risk: { score: 85 },
            delayRisk: { score: 80 },
        };

        const result = generateRecommendationsFromSummary(summary);

        assert.deepEqual(
            result.recommendations.map((item) => item.priority),
            ["HIGH", "CRITICAL", "HIGH"]
        );
    });

    it("does not generate recommendations when scores do not exceed thresholds", () => {
        const summary = {
            projectId: "project-123",
            health: { score: 60 },
            risk: { score: 70 },
            delayRisk: { score: 70 },
        };

        const result = generateRecommendationsFromSummary(summary);

        assert.equal(result.totalRecommendations, 0);
    });

    it("ignores missing and invalid scores", () => {
        const summary = {
            projectId: "project-123",
            health: {},
            risk: { score: "85" },
            delayRisk: { score: 120 },
        };

        const result = generateRecommendationsFromSummary(summary);

        assert.equal(result.totalRecommendations, 0);
    });

    it("includes evidence for every generated recommendation", () => {
        const summary = {
            projectId: "project-123",
            health: { score: 45 },
            risk: { score: 85 },
            delayRisk: { score: 80 },
        };

        const result = generateRecommendationsFromSummary(summary);

        for (const recommendation of result.recommendations) {
            assert.ok(recommendation.evidence);
            assert.ok(recommendation.evidence.metric);
            assert.equal(typeof recommendation.evidence.value, "number");
            assert.ok(recommendation.priority);
        }
    });

    it("includes the project ID and generation timestamp", () => {
        const result = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: 80 },
            risk: { score: 40 },
            delayRisk: { score: 30 },
        });

        assert.equal(result.projectId, "project-123");
        assert.ok(!Number.isNaN(Date.parse(result.generatedAt)));
    });

    it("rejects a missing intelligence summary", () => {
        assert.throws(
            () => generateRecommendationsFromSummary(null),
            /valid project intelligence summary/
        );
    });

    it("rejects a summary without a project ID", () => {
        assert.throws(
            () => generateRecommendationsFromSummary({
                health: { score: 40 },
            }),
            /Project ID is missing/
        );
    });

    // ==========================================
    // CONFIDENCE GOVERNANCE TESTS
    // ==========================================

    it("allows full recommendations with High Confidence", () => {
        const recommendations = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: 40 },
            risk: { score: 85 },
            delayRisk: { score: 80 },
        });

        const result = applyConfidenceGovernance(recommendations, {
            confidenceScore: 85,
            rating: "High Confidence",
            checks: [],
        });

        assert.equal(result.governance.mode, "FULL");
        assert.equal(result.governance.automatedActionsAllowed, true);
        assert.equal(result.recommendations.length, 3);
        assert.equal(result.governance.requiresPMVerification, false);
    });

    it("requires PM verification with Medium Verify confidence", () => {
        const recommendations = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: 40 },
        });

        const result = applyConfidenceGovernance(recommendations, {
            confidenceScore: 77,
            rating: "Medium (Verify)",
            checks: [],
        });

        assert.equal(result.governance.mode, "VERIFY");
        assert.equal(result.governance.automatedActionsAllowed, false);
        assert.equal(result.governance.requiresPMVerification, true);

        assert.ok(
            result.recommendations.every(
                (item) => item.tags.includes("PM_VERIFICATION_REQUIRED")
            )
        );
    });

    it("restricts automated actions with Medium Restricted confidence", () => {
        const recommendations = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: 40 },
        });

        const result = applyConfidenceGovernance(recommendations, {
            confidenceScore: 65,
            rating: "Medium (Restricted)",
            checks: [
                {
                    name: "Data completeness",
                    status: "WARNING",
                    message: "Some project data is missing.",
                },
            ],
        });

        assert.equal(result.governance.mode, "RESTRICTED");
        assert.equal(result.governance.automatedActionsAllowed, false);
        assert.equal(result.governance.requiresPMVerification, true);
        assert.equal(result.recommendations.length, 1);

        assert.ok(
            result.recommendations.every(
                (item) => item.tags.includes("DATA_COMPLETION_REQUIRED")
            )
        );

        assert.equal(result.governance.missingData.length, 1);
        assert.equal(
            result.governance.missingData[0].name,
            "Data completeness"
        );
    });

    it("suppresses recommendations with Low Hold confidence", () => {
        const recommendations = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: 40 },
            risk: { score: 85 },
        });

        const result = applyConfidenceGovernance(recommendations, {
            confidenceScore: 45,
            rating: "Low (Hold)",
            checks: [],
        });

        assert.equal(result.governance.mode, "HOLD");
        assert.equal(result.governance.automatedActionsAllowed, false);
        assert.equal(result.recommendations.length, 0);
        assert.equal(result.totalRecommendations, 0);
    });

    it("fails safely when confidence data is missing or invalid", () => {
        const recommendations = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: 40 },
        });

        const result = applyConfidenceGovernance(recommendations, {
            confidenceScore: null,
            rating: null,
            checks: [],
        });

        assert.equal(result.governance.mode, "HOLD");
        assert.equal(result.governance.rating, "Low (Hold)");
        assert.equal(result.governance.automatedActionsAllowed, false);
        assert.equal(result.recommendations.length, 0);
        assert.equal(result.totalRecommendations, 0);
    });

    // ==========================================
    // THRESHOLD AND INTEGRATION SAFETY TESTS
    // ==========================================

    it("respects exact intelligence recommendation thresholds", () => {
        const result = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: 60 },
            risk: { score: 70 },
            delayRisk: { score: 70 },
        });

        assert.equal(result.totalRecommendations, 0);
    });

    it("generates recommendations immediately beyond intelligence thresholds", () => {
        const result = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: 59 },
            risk: { score: 71 },
            delayRisk: { score: 71 },
        });

        assert.equal(result.totalRecommendations, 3);

        assert.deepEqual(
            result.recommendations.map((item) => item.priority),
            ["HIGH", "CRITICAL", "HIGH"]
        );
    });

    it("accepts the exact confidence governance boundaries", () => {
        const recommendations = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: 40 },
        });

        const cases = [
            { score: 80, rating: "High Confidence", mode: "FULL" },
            { score: 75, rating: "Medium (Verify)", mode: "VERIFY" },
            { score: 60, rating: "Medium (Restricted)", mode: "RESTRICTED" },
            { score: 59, rating: "Low (Hold)", mode: "HOLD" },
        ];

        for (const testCase of cases) {
            const result = applyConfidenceGovernance(recommendations, {
                confidenceScore: testCase.score,
                rating: testCase.rating,
                checks: [],
            });

            assert.equal(
                result.governance.mode,
                testCase.mode,
                `Incorrect governance mode at confidence ${testCase.score}`
            );
        }
    });

    it("does not invent recommendations when all intelligence scores are unavailable", () => {
        const result = generateRecommendationsFromSummary({
            projectId: "project-123",
            health: { score: null },
            risk: { score: null },
            delayRisk: { score: null },
        });

        assert.equal(result.totalRecommendations, 0);
        assert.deepEqual(result.recommendations, []);
    });
});
