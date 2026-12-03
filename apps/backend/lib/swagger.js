import swaggerJsdoc from "swagger-jsdoc";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { version } = require("../package.json");

const options = {
  definition: {
    openapi: "3.0.0",

    info: {
      title: "GIMSOI Project Tracker API",
      version,
      description:
        "API documentation for the GIMSOI Project Tracker, including project recommendations and AI insights.",
    },

    servers: [
      {
        url: "/",
        description: "Current API server",
      },
    ],

    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter your JWT access token.",
        },
      },

      schemas: {
        // Standard API response envelope.
        SuccessResponse: {
          type: "object",
          required: ["success", "message", "data"],
          properties: {
            success: {
              type: "boolean",
              example: true,
            },
            message: {
              type: "string",
            },
            data: {
              nullable: true,
              description: "Endpoint response data.",
            },
          },
        },

        // Standard API error response.
        ErrorResponse: {
          type: "object",
          properties: {
            success: {
              type: "boolean",
              example: false,
            },
            message: {
              type: "string",
              example: "An error occurred.",
            },
          },
        },

        // Evidence supporting an individual recommendation.
        RecommendationEvidence: {
          type: "object",
          description:
            "Evidence taken from actual project intelligence metrics.",
          required: ["metric", "value", "threshold"],
          additionalProperties: true,
          properties: {
            metric: {
              type: "string",
              example: "risk.score",
            },
            value: {
              type: "number",
              example: 85,
            },
            threshold: {
              type: "number",
              example: 70,
            },
            status: {
              type: "string",
              nullable: true,
              example: "INCOMPLETE",
            },
            components: {
              type: "object",
              nullable: true,
              additionalProperties: true,
            },
            level: {
              type: "string",
              nullable: true,
              example: "HIGH",
            },
            factors: {
              type: "object",
              nullable: true,
              additionalProperties: true,
            },
            category: {
              type: "string",
              nullable: true,
              example: "HIGH",
            },
            indicators: {
              type: "object",
              nullable: true,
              additionalProperties: true,
            },
          },
        },

        // Generated project recommendation.
        Recommendation: {
          type: "object",
          description:
            "An evidence-based recommendation generated from project intelligence and governed by project confidence.",
          required: [
            "type",
            "title",
            "description",
            "priority",
            "evidence",
          ],
          additionalProperties: true,
          properties: {
            type: {
              type: "string",
              description: "Recommendation category.",
              example: "PROJECT_RISK",
            },
            priority: {
              type: "string",
              description: "Assigned recommendation priority.",
              enum: ["HIGH", "CRITICAL"],
              example: "CRITICAL",
            },
            title: {
              type: "string",
              example:
                "Escalate project review to the PM or Owner",
            },
            description: {
              type: "string",
              example:
                "The project risk score is above 70. Arrange a project review to investigate the contributing risk factors.",
            },
            evidence: {
              $ref: "#/components/schemas/RecommendationEvidence",
            },
            tags: {
              type: "array",
              description:
                "Governance tags applied when recommendation verification or data completion is required.",
              items: {
                type: "string",
              },
              example: ["PM_VERIFICATION_REQUIRED"],
            },
            automatedActionsAllowed: {
              type: "boolean",
              description:
                "Indicates whether automated actions are allowed for this recommendation.",
              example: false,
            },
          },
        },

        // Individual checks supplied by Mojalefa's Confidence Framework.
        ConfidenceCheck: {
          type: "object",
          description:
            "A validation check supplied by the shared Confidence Framework.",
          additionalProperties: true,
          properties: {
            name: {
              type: "string",
              example: "Project Completeness",
            },
            score: {
              type: "number",
              example: 40,
            },
            maxScore: {
              type: "number",
              example: 40,
            },
            status: {
              type: "string",
              enum: ["PASS", "WARNING"],
              example: "PASS",
            },
            message: {
              type: "string",
              example: "Project description is available.",
            },
          },
        },

        // Missing confidence information used by restricted governance.
        MissingConfidenceData: {
          type: "object",
          properties: {
            name: {
              type: "string",
              example: "Project Description",
            },
            message: {
              type: "string",
              example: "Project description is missing.",
            },
          },
        },

        // Confidence governance applied to generated recommendations.
        ConfidenceGovernance: {
          type: "object",
          description:
            "Confidence-based governance restrictions applied to generated recommendations.",
          additionalProperties: true,
          properties: {
            confidenceScore: {
              type: "number",
              nullable: true,
              minimum: 0,
              maximum: 100,
              example: 85,
            },
            rating: {
              type: "string",
              enum: [
                "High Confidence",
                "Medium (Verify)",
                "Medium (Restricted)",
                "Low (Hold)",
              ],
              example: "High Confidence",
            },
            mode: {
              type: "string",
              enum: ["FULL", "VERIFY", "RESTRICTED", "HOLD"],
              example: "FULL",
            },
            automatedActionsAllowed: {
              type: "boolean",
              example: true,
            },
            requiresPMVerification: {
              type: "boolean",
              example: false,
            },
            missingData: {
              type: "array",
              description:
                "Missing or incomplete project data identified by the Confidence Framework.",
              items: {
                $ref: "#/components/schemas/MissingConfidenceData",
              },
            },
            notice: {
              type: "string",
              example:
                "Project data meets the high-confidence requirement.",
            },
          },
        },

        // Confidence information returned by recommendation generation.
        ConfidenceSummary: {
          type: "object",
          description:
            "Confidence score and rating supplied by the shared Confidence Framework.",
          properties: {
            confidenceScore: {
              type: "number",
              minimum: 0,
              maximum: 100,
              example: 85,
            },
            rating: {
              type: "string",
              enum: [
                "High Confidence",
                "Medium (Verify)",
                "Medium (Restricted)",
                "Low (Hold)",
              ],
              example: "High Confidence",
            },
          },
        },

        // Complete confidence information stored in recommendation history.
        ConfidenceFrameworkSnapshot: {
          type: "object",
          description:
            "Confidence Framework information preserved in recommendation history for traceability.",
          properties: {
            confidenceScore: {
              type: "number",
              minimum: 0,
              maximum: 100,
              example: 85,
            },
            rating: {
              type: "string",
              example: "High Confidence",
            },
            checks: {
              type: "array",
              items: {
                $ref: "#/components/schemas/ConfidenceCheck",
              },
            },
          },
        },

        // Response returned after generating project recommendations.
        RecommendationGenerationData: {
          type: "object",
          description:
            "Result of generating recommendations using project intelligence and confidence governance.",
          additionalProperties: true,
          properties: {
            projectId: {
              type: "string",
              format: "uuid",
            },
            generatedAt: {
              type: "string",
              format: "date-time",
            },
            totalRecommendations: {
              type: "integer",
              minimum: 0,
              example: 2,
            },
            recommendations: {
              type: "array",
              items: {
                $ref: "#/components/schemas/Recommendation",
              },
            },
            governance: {
              $ref: "#/components/schemas/ConfidenceGovernance",
            },
            confidence: {
              $ref: "#/components/schemas/ConfidenceSummary",
            },
            historyId: {
              type: "string",
              description:
                "Identifier of the saved recommendation history record.",
            },
          },
        },

        // Snapshot of an individual saved recommendation generation.
        RecommendationHistoryRecord: {
          type: "object",
          description:
            "A previously saved recommendation generation record.",
          additionalProperties: true,
          properties: {
            id: {
              type: "string",
              description: "Recommendation history record identifier.",
            },
            projectId: {
              type: "string",
              format: "uuid",
            },
            generatedByUserId: {
              type: "string",
            },
            recommendations: {
              type: "array",
              items: {
                $ref: "#/components/schemas/Recommendation",
              },
            },
            intelligenceSummary: {
              type: "object",
              description:
                "Snapshot of the intelligence metrics and confidence information used during recommendation generation.",
              properties: {
                projectId: {
                  type: "string",
                  format: "uuid",
                },
                generatedAt: {
                  type: "string",
                  format: "date-time",
                },
                health: {
                  type: "object",
                  nullable: true,
                  additionalProperties: true,
                },
                risk: {
                  type: "object",
                  nullable: true,
                  additionalProperties: true,
                },
                delayRisk: {
                  type: "object",
                  nullable: true,
                  additionalProperties: true,
                },
                confidence: {
                  $ref: "#/components/schemas/ConfidenceFrameworkSnapshot",
                },
              },
              additionalProperties: true,
            },
            totalRecommendations: {
              type: "integer",
              minimum: 0,
            },
            generatedAt: {
              type: "string",
              format: "date-time",
            },
          },
        },

        // Paginated recommendation history response.
        RecommendationHistoryData: {
          type: "object",
          description: "Paginated recommendation history.",
          additionalProperties: true,
          properties: {
            projectId: {
              type: "string",
              format: "uuid",
            },
            page: {
              type: "integer",
              example: 1,
            },
            limit: {
              type: "integer",
              example: 10,
            },
            total: {
              type: "integer",
              example: 25,
            },
            totalPages: {
              type: "integer",
              example: 3,
            },
            records: {
              type: "array",
              items: {
                $ref: "#/components/schemas/RecommendationHistoryRecord",
              },
            },
          },
        },

        // General recommendation response envelope.
        RecommendationResponse: {
          allOf: [
            {
              $ref: "#/components/schemas/SuccessResponse",
            },
          ],
        },
      },
    },

    tags: [
      {
        name: "Recommendations",
        description:
          "Project recommendations, AI insights, confidence governance and recommendation history.",
      },
    ],

    paths: {
      // GET: Retrieve the latest saved recommendations for a project.
      "/api/projects/{id}/recommendations": {
        get: {
          tags: ["Recommendations"],
          summary: "Get the latest project recommendations",
          description:
            "Retrieves the latest saved recommendation generation for a project. Returns data as null when no recommendation history exists. Accessible to ADMIN and PM roles.",
          security: [{ bearerAuth: [] }],

          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              description: "Project UUID.",
              schema: {
                type: "string",
                format: "uuid",
              },
            },
          ],

          responses: {
            200: {
              description:
                "Recommendations retrieved successfully, or no recommendation history exists yet.",
              content: {
                "application/json": {
                  schema: {
                    allOf: [
                      {
                        $ref: "#/components/schemas/SuccessResponse",
                      },
                      {
                        type: "object",
                        properties: {
                          data: {
                            nullable: true,
                            allOf: [
                              {
                                $ref: "#/components/schemas/RecommendationHistoryRecord",
                              },
                            ],
                          },
                        },
                      },
                    ],
                  },
                  examples: {
                    found: {
                      summary: "Recommendations found",
                      value: {
                        success: true,
                        message:
                          "Project recommendations retrieved successfully.",
                        data: {
                          id: "history-record-id",
                          projectId:
                            "00000000-0000-4000-8000-000000000001",
                          generatedByUserId: "user-id",
                          totalRecommendations: 2,
                          recommendations: [],
                          intelligenceSummary: {},
                          generatedAt: "2026-12-03T10:00:00.000Z",
                        },
                      },
                    },
                    empty: {
                      summary: "No recommendations generated yet",
                      value: {
                        success: true,
                        message:
                          "No recommendations have been generated for this project yet.",
                        data: null,
                      },
                    },
                  },
                },
              },
            },

            400: {
              description: "Invalid project ID.",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ErrorResponse",
                  },
                },
              },
            },

            401: {
              description: "Authentication required.",
            },

            403: {
              description:
                "User does not have the required ADMIN or PM role, or cannot access this project.",
            },

            404: {
              description: "Project not found.",
            },

            429: {
              description: "Too many requests.",
            },
          },
        },
      },

      // POST: Generate and save new project recommendations.
      "/api/recommendations/generate": {
        post: {
          tags: ["Recommendations"],
          summary: "Generate project recommendations",
          description:
            "Generates evidence-based recommendations using the Intelligence Engine and shared Confidence Framework. Applies confidence governance and saves the generated result to recommendation history for traceability. Accessible to ADMIN and PM roles.",
          security: [{ bearerAuth: [] }],

          parameters: [
            {
              name: "x-csrf-token",
              in: "header",
              required: true,
              description:
                "CSRF token required by the application's CSRF middleware.",
              schema: {
                type: "string",
              },
            },
          ],

          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["projectId"],
                  properties: {
                    projectId: {
                      type: "string",
                      format: "uuid",
                      description: "Project UUID.",
                    },
                  },
                },
                example: {
                  projectId:
                    "00000000-0000-4000-8000-000000000001",
                },
              },
            },
          },

          responses: {
            200: {
              description:
                "Recommendations generated and saved successfully.",
              content: {
                "application/json": {
                  schema: {
                    allOf: [
                      {
                        $ref: "#/components/schemas/SuccessResponse",
                      },
                      {
                        type: "object",
                        properties: {
                          data: {
                            $ref: "#/components/schemas/RecommendationGenerationData",
                          },
                        },
                      },
                    ],
                  },
                },
              },
            },

            400: {
              description:
                "Invalid request body or project ID.",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ErrorResponse",
                  },
                },
              },
            },

            401: {
              description: "Authentication required.",
            },

            403: {
              description:
                "User does not have the required ADMIN or PM role, or cannot access this project.",
            },

            404: {
              description: "Project not found.",
            },

            429: {
              description: "Too many requests.",
            },
          },
        },
      },

      // GET: Retrieve paginated recommendation history.
      "/api/recommendations/history": {
        get: {
          tags: ["Recommendations"],
          summary: "Get recommendation generation history",
          description:
            "Retrieves paginated recommendation history for an authorised project. Records are ordered by generation date, newest first. Accessible to ADMIN and PM roles.",
          security: [{ bearerAuth: [] }],

          parameters: [
            {
              name: "projectId",
              in: "query",
              required: true,
              description: "Project UUID.",
              schema: {
                type: "string",
                format: "uuid",
              },
            },
            {
              name: "page",
              in: "query",
              required: false,
              description: "Page number. Defaults to 1.",
              schema: {
                type: "integer",
                minimum: 1,
                default: 1,
              },
            },
            {
              name: "limit",
              in: "query",
              required: false,
              description:
                "Number of records per page. Defaults to 10; maximum 50.",
              schema: {
                type: "integer",
                minimum: 1,
                maximum: 50,
                default: 10,
              },
            },
          ],

          responses: {
            200: {
              description:
                "Paginated recommendation history retrieved successfully.",
              content: {
                "application/json": {
                  schema: {
                    allOf: [
                      {
                        $ref: "#/components/schemas/SuccessResponse",
                      },
                      {
                        type: "object",
                        properties: {
                          data: {
                            $ref: "#/components/schemas/RecommendationHistoryData",
                          },
                        },
                      },
                    ],
                  },
                },
              },
            },

            400: {
              description: "Invalid query parameters.",
              content: {
                "application/json": {
                  schema: {
                    $ref: "#/components/schemas/ErrorResponse",
                  },
                },
              },
            },

            401: {
              description: "Authentication required.",
            },

            403: {
              description:
                "User does not have the required ADMIN or PM role, or cannot access this project.",
            },

            404: {
              description: "Project not found.",
            },

            429: {
              description: "Too many requests.",
            },
          },
        },
      },
    },
  },

  apis: [
    "./routes/health.route.js",
    "./routes/recommendation.route.js",
  ],
};

export const swaggerSpec = swaggerJsdoc(options);