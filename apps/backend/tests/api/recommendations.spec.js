import { test, expect } from "../fixtures/authFixtures.js";

test.describe("Recommendations API", () => {
  test("PM can generate recommendations, retrieve the latest result and view history", async ({
    pmApi,
    testProject,
  }) => {
    // A newly created project should not have recommendation history.
    const initialResponse = await pmApi.get(
      `/api/projects/${testProject.id}/recommendations`
    );

    expect(initialResponse.status()).toBe(200);

    const initialBody = await initialResponse.json();

    expect(initialBody.success).toBe(true);
    expect(initialBody.data).toBeNull();

    // Generate recommendations for the project.
    const generateResponse = await pmApi.post(
      "/api/recommendations/generate",
      {
        data: {
          projectId: testProject.id,
        },
      }
    );

    expect(generateResponse.status()).toBe(200);

    const generatedBody = await generateResponse.json();

    expect(generatedBody.success).toBe(true);
    expect(generatedBody.data.projectId).toBe(testProject.id);
    expect(generatedBody.data.generatedAt).toBeDefined();
    expect(Number.isInteger(generatedBody.data.totalRecommendations)).toBe(true);
    expect(generatedBody.data.recommendations).toBeInstanceOf(Array);
    expect(generatedBody.data.governance).toBeDefined();
    expect(generatedBody.data.confidence).toBeDefined();
    expect(generatedBody.data.historyId).toBeDefined();

    // Retrieve the latest saved generation.
    const latestResponse = await pmApi.get(
      `/api/projects/${testProject.id}/recommendations`
    );

    expect(latestResponse.status()).toBe(200);

    const latestBody = await latestResponse.json();

    expect(latestBody.success).toBe(true);
    expect(latestBody.data.id).toBe(generatedBody.data.historyId);
    expect(latestBody.data.projectId).toBe(testProject.id);

    // Retrieve paginated recommendation history.
    const historyResponse = await pmApi.get(
      `/api/recommendations/history?projectId=${testProject.id}&page=1&limit=10`
    );

    expect(historyResponse.status()).toBe(200);

    const historyBody = await historyResponse.json();

    expect(historyBody.success).toBe(true);
    expect(historyBody.data.projectId).toBe(testProject.id);
    expect(historyBody.data.page).toBe(1);
    expect(historyBody.data.limit).toBe(10);
    expect(historyBody.data.total).toBeGreaterThanOrEqual(1);
    expect(historyBody.data.records).toBeInstanceOf(Array);

    expect(
      historyBody.data.records.some(
        (record) => record.id === generatedBody.data.historyId
      )
    ).toBe(true);
  });

  test("ADMIN can retrieve project recommendations", async ({
    adminApi,
    testProject,
  }) => {
    const response = await adminApi.get(
      `/api/projects/${testProject.id}/recommendations`
    );

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(body.success).toBe(true);
    expect(body.data).toBeNull();
  });

  test("CLIENT cannot retrieve project recommendations", async ({
    clientApi,
    testProject,
  }) => {
    const response = await clientApi.get(
      `/api/projects/${testProject.id}/recommendations`
    );

    expect(response.status()).toBe(403);
  });

  test("INTERN cannot retrieve project recommendations", async ({
    internApi,
    testProject,
  }) => {
    const response = await internApi.get(
      `/api/projects/${testProject.id}/recommendations`
    );

    expect(response.status()).toBe(403);
  });

  test("CLIENT cannot generate recommendations", async ({
    clientApi,
    testProject,
  }) => {
    const response = await clientApi.post(
      "/api/recommendations/generate",
      {
        data: {
          projectId: testProject.id,
        },
      }
    );

    expect(response.status()).toBe(403);
  });

  test("INTERN cannot generate recommendations", async ({
    internApi,
    testProject,
  }) => {
    const response = await internApi.post(
      "/api/recommendations/generate",
      {
        data: {
          projectId: testProject.id,
        },
      }
    );

    expect(response.status()).toBe(403);
  });

  test("rejects an invalid project ID when retrieving recommendations", async ({
    pmApi,
  }) => {
    const response = await pmApi.get(
      "/api/projects/not-a-valid-uuid/recommendations"
    );

    expect(response.status()).toBe(400);
  });

  test("rejects an invalid project ID when generating recommendations", async ({
    pmApi,
  }) => {
    const response = await pmApi.post(
      "/api/recommendations/generate",
      {
        data: {
          projectId: "not-a-valid-uuid",
        },
      }
    );

    expect(response.status()).toBe(400);
  });

  test("rejects recommendation history requests without a project ID", async ({
    pmApi,
  }) => {
    const response = await pmApi.get(
      "/api/recommendations/history"
    );

    expect(response.status()).toBe(400);
  });
});
