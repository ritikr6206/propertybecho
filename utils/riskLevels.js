// ─── Risk Level Constants ────────────────────────────────────────
// Centralized risk level definitions for the Fraud Detection System.
// Used by FraudReport model, fraudScoreService, and controllers.

const RISK_LEVELS = {
  NONE: "none",
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  CRITICAL: "critical",
};

// Score thresholds that map a numeric fraudScore to a riskLevel
const RISK_THRESHOLDS = {
  NONE: 0,       // 0
  LOW: 20,       // 1–20
  MEDIUM: 40,    // 21–40
  HIGH: 70,      // 41–70
  CRITICAL: 100, // 71–100
};

/**
 * Derive risk level from a numeric fraud score (0–100).
 * @param {number} score - Fraud score between 0 and 100
 * @returns {string} Risk level string
 */
const getRiskLevelFromScore = (score) => {
  if (score <= 0) return RISK_LEVELS.NONE;
  if (score <= RISK_THRESHOLDS.LOW) return RISK_LEVELS.LOW;
  if (score <= RISK_THRESHOLDS.MEDIUM) return RISK_LEVELS.MEDIUM;
  if (score <= RISK_THRESHOLDS.HIGH) return RISK_LEVELS.HIGH;
  return RISK_LEVELS.CRITICAL;
};

// Valid fraud report statuses
const FRAUD_STATUSES = {
  PENDING: "pending",
  UNDER_REVIEW: "under_review",
  CONFIRMED: "confirmed",
  DISMISSED: "dismissed",
  ACTION_TAKEN: "action_taken",
};

// Valid fraud reason codes (will be expanded in future iterations)
const FRAUD_REASONS = {
  FAKE_LISTING: "fake_listing",
  MISLEADING_PHOTOS: "misleading_photos",
  WRONG_PRICE: "wrong_price",
  DUPLICATE_LISTING: "duplicate_listing",
  STOLEN_PHOTOS: "stolen_photos",
  IMPERSONATION: "impersonation",
  SCAM_CONTACT: "scam_contact",
  SUSPICIOUS_ACTIVITY: "suspicious_activity",
  OTHER: "other",
};

module.exports = {
  RISK_LEVELS,
  RISK_THRESHOLDS,
  getRiskLevelFromScore,
  FRAUD_STATUSES,
  FRAUD_REASONS,
};
