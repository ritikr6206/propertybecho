// ─────────────────────────────────────────────────────────────────
// ML Bridge — HTTP Client for Python ML Microservice
// ─────────────────────────────────────────────────────────────────
// Generic bridge to call any ML endpoint on the Flask service.
// If the ML service is down or slow, returns null (graceful fallback).
// The calling code can then use heuristic-only scoring.
// ─────────────────────────────────────────────────────────────────

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:5001";
const TIMEOUT_MS = 8000;

/**
 * Call an ML endpoint and return the JSON response.
 * Returns null if the service is unavailable or errors out.
 */
const callML = async (endpoint, body, timeout = TIMEOUT_MS) => {
  const url = `${ML_SERVICE_URL}${endpoint}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!response.ok) {
      const errorBody = await response.text();
      console.warn(`[mlBridge] ${endpoint} returned ${response.status}: ${errorBody}`);
      return null;
    }

    return await response.json();
  } catch (err) {
    if (err.name === "AbortError") {
      console.warn(`[mlBridge] ${endpoint} timed out after ${timeout}ms`);
    } else {
      console.warn(`[mlBridge] ${endpoint} failed: ${err.message}`);
    }
    return null;
  }
};

/**
 * Check if the ML service is healthy.
 */
const checkHealth = async () => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const response = await fetch(`${ML_SERVICE_URL}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

module.exports = { callML, checkHealth, ML_SERVICE_URL };
