const { test, expect } = require("@playwright/test");

// ─────────────────────────────────────────────────────────────────
// Module 17: Fraud Detection System — E2E Tests (Infrastructure)
// ─────────────────────────────────────────────────────────────────

test.describe("Fraud Detection API", () => {
  test("GET /api/fraud-reports requires authentication", async ({ request }) => {
    const response = await request.get("/api/fraud-reports");
    expect(response.status()).toBe(401);
  });

  test("GET /api/fraud-reports/stats requires admin role", async ({ request }) => {
    const response = await request.get("/api/fraud-reports/stats");
    expect(response.status()).toBe(401);
  });
});
