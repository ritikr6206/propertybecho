const User = require("../models/User");
const Verification = require("../models/Verification");
const Transaction = require("../models/Transaction");
const FraudReport = require("../models/FraudReport");

// ─────────────────────────────────────────────────────────────────
// Owner Reputation Service
// ─────────────────────────────────────────────────────────────────
// Computes a trust/reputation score (0–100) for a property owner
// by aggregating signals from profile, verifications, transactions,
// and previous fraud reports.
//
// High reputation → reduces fraud score.
// Low reputation  → increases fraud score.
// ─────────────────────────────────────────────────────────────────

// ── Configurable signal weights ─────────────────────────────────
const CONFIG = {
  // Positive signals
  verifiedProfile: 15,            // isVerified = true
  hasPhone: 5,                    // phone number on file
  hasAvatar: 5,                   // profile image uploaded
  accountAge6Months: 10,          // account > 6 months old
  accountAge1Year: 15,            // account > 1 year old (replaces 6mo)
  approvedVerificationEach: 10,   // per approved property verification (max 2)
  completedTransactionEach: 5,    // per completed transaction (max 5)

  // Negative signals
  bannedUser: -50,                // isBanned = true
  rejectedVerificationEach: -10,  // per rejected verification (max 3)
  confirmedFraudReportEach: -20,  // per confirmed fraud report (max 3)
  disputedTransactionEach: -10,   // per disputed transaction (max 3)
  newAccount: -10,                // account < 30 days old

  // Caps
  maxApprovedVerifications: 2,
  maxCompletedTransactions: 5,
  maxRejectedVerifications: 3,
  maxConfirmedFraudReports: 3,
  maxDisputedTransactions: 3,

  // Fraud engine integration
  lowReputationThreshold: 30,     // reputation below this → adds to fraud score
  maxScoreContribution: 15,       // max fraud score points from low reputation
};

// ── Account age thresholds (ms) ─────────────────────────────────
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
const SIX_MONTHS = 180 * 24 * 60 * 60 * 1000;
const ONE_YEAR = 365 * 24 * 60 * 60 * 1000;

// ─────────────────────────────────────────────────────────────────
// Main: analyzeOwnerReputation
// ─────────────────────────────────────────────────────────────────

/**
 * Analyze a property owner's reputation by aggregating multiple
 * trust signals from the database.
 *
 * @param {string} ownerId - The owner's User ObjectId
 * @returns {Promise<{
 *   reputationScore: number,       // 0–100
 *   isLowReputation: boolean,
 *   scoreContribution: number,     // 0–15 (for fraud engine)
 *   reason: string,
 *   signals: Object[],
 *   summary: Object,
 * }>}
 */
const analyzeOwnerReputation = async (ownerId) => {
  // ── Fetch all data in parallel ────────────────────────────────
  const [
    owner,
    approvedVerifications,
    rejectedVerifications,
    completedTransactions,
    disputedTransactions,
    confirmedFraudReports,
  ] = await Promise.all([
    User.findById(ownerId).select("name email phone isVerified isBanned avatar createdAt").lean(),
    Verification.countDocuments({ owner: ownerId, status: "approved" }),
    Verification.countDocuments({ owner: ownerId, status: "rejected" }),
    Transaction.countDocuments({
      $or: [{ buyer: ownerId }, { seller: ownerId }],
      status: "completed",
    }),
    Transaction.countDocuments({
      $or: [{ buyer: ownerId }, { seller: ownerId }],
      status: "disputed",
    }),
    FraudReport.countDocuments({
      owner: ownerId,
      status: { $in: ["confirmed", "action_taken"] },
    }),
  ]);

  if (!owner) {
    return {
      reputationScore: 0,
      isLowReputation: true,
      scoreContribution: CONFIG.maxScoreContribution,
      reason: "Owner not found",
      signals: [],
      summary: null,
    };
  }

  // ── Compute signals ───────────────────────────────────────────
  const signals = [];
  let rawScore = 50; // Start at neutral baseline

  const accountAge = Date.now() - new Date(owner.createdAt).getTime();

  // Positive: Verified profile
  if (owner.isVerified) {
    rawScore += CONFIG.verifiedProfile;
    signals.push({ signal: "VERIFIED_PROFILE", impact: CONFIG.verifiedProfile, detail: "Profile is verified" });
  }

  // Positive: Has phone
  if (owner.phone) {
    rawScore += CONFIG.hasPhone;
    signals.push({ signal: "HAS_PHONE", impact: CONFIG.hasPhone, detail: "Phone number on file" });
  }

  // Positive: Has avatar
  if (owner.avatar && owner.avatar.length > 0) {
    rawScore += CONFIG.hasAvatar;
    signals.push({ signal: "HAS_AVATAR", impact: CONFIG.hasAvatar, detail: "Profile image uploaded" });
  }

  // Positive: Account age (mutually exclusive tiers)
  if (accountAge >= ONE_YEAR) {
    rawScore += CONFIG.accountAge1Year;
    signals.push({ signal: "ACCOUNT_AGE_1Y", impact: CONFIG.accountAge1Year, detail: "Account is over 1 year old" });
  } else if (accountAge >= SIX_MONTHS) {
    rawScore += CONFIG.accountAge6Months;
    signals.push({ signal: "ACCOUNT_AGE_6M", impact: CONFIG.accountAge6Months, detail: "Account is over 6 months old" });
  }

  // Positive: Approved verifications
  const cappedApproved = Math.min(approvedVerifications, CONFIG.maxApprovedVerifications);
  if (cappedApproved > 0) {
    const impact = cappedApproved * CONFIG.approvedVerificationEach;
    rawScore += impact;
    signals.push({
      signal: "APPROVED_VERIFICATIONS",
      impact,
      detail: `${approvedVerifications} approved verification(s) (counted ${cappedApproved})`,
    });
  }

  // Positive: Completed transactions
  const cappedCompleted = Math.min(completedTransactions, CONFIG.maxCompletedTransactions);
  if (cappedCompleted > 0) {
    const impact = cappedCompleted * CONFIG.completedTransactionEach;
    rawScore += impact;
    signals.push({
      signal: "COMPLETED_TRANSACTIONS",
      impact,
      detail: `${completedTransactions} completed transaction(s) (counted ${cappedCompleted})`,
    });
  }

  // Negative: Banned
  if (owner.isBanned) {
    rawScore += CONFIG.bannedUser;
    signals.push({ signal: "BANNED_USER", impact: CONFIG.bannedUser, detail: "User is banned" });
  }

  // Negative: New account
  if (accountAge < THIRTY_DAYS) {
    rawScore += CONFIG.newAccount;
    const days = Math.floor(accountAge / (24 * 60 * 60 * 1000));
    signals.push({ signal: "NEW_ACCOUNT", impact: CONFIG.newAccount, detail: `Account is only ${days} day(s) old` });
  }

  // Negative: Rejected verifications
  const cappedRejected = Math.min(rejectedVerifications, CONFIG.maxRejectedVerifications);
  if (cappedRejected > 0) {
    const impact = cappedRejected * CONFIG.rejectedVerificationEach;
    rawScore += impact;
    signals.push({
      signal: "REJECTED_VERIFICATIONS",
      impact,
      detail: `${rejectedVerifications} rejected verification(s) (counted ${cappedRejected})`,
    });
  }

  // Negative: Confirmed fraud reports
  const cappedFraud = Math.min(confirmedFraudReports, CONFIG.maxConfirmedFraudReports);
  if (cappedFraud > 0) {
    const impact = cappedFraud * CONFIG.confirmedFraudReportEach;
    rawScore += impact;
    signals.push({
      signal: "CONFIRMED_FRAUD_REPORTS",
      impact,
      detail: `${confirmedFraudReports} confirmed fraud report(s) against this owner`,
    });
  }

  // Negative: Disputed transactions
  const cappedDisputed = Math.min(disputedTransactions, CONFIG.maxDisputedTransactions);
  if (cappedDisputed > 0) {
    const impact = cappedDisputed * CONFIG.disputedTransactionEach;
    rawScore += impact;
    signals.push({
      signal: "DISPUTED_TRANSACTIONS",
      impact,
      detail: `${disputedTransactions} disputed transaction(s) (counted ${cappedDisputed})`,
    });
  }

  // ── Clamp to 0–100 ────────────────────────────────────────────
  const reputationScore = Math.max(0, Math.min(100, rawScore));
  const isLowReputation = reputationScore < CONFIG.lowReputationThreshold;

  // ── Fraud score contribution ──────────────────────────────────
  // Map reputation (0 → max contribution, lowReputationThreshold → 0)
  let scoreContribution = 0;
  if (isLowReputation) {
    const normalized = 1 - reputationScore / CONFIG.lowReputationThreshold;
    scoreContribution = Math.round(normalized * CONFIG.maxScoreContribution);
  }

  // ── Build reason ──────────────────────────────────────────────
  let reason = "";
  if (isLowReputation) {
    const negativeSignals = signals
      .filter((s) => s.impact < 0)
      .map((s) => s.detail)
      .join("; ");
    reason = `Low owner reputation (${reputationScore}/100): ${negativeSignals || "insufficient positive trust signals"}`;
  }

  // ── Summary for admin display ─────────────────────────────────
  const summary = {
    ownerId: owner._id,
    ownerName: owner.name,
    ownerEmail: owner.email,
    isVerified: owner.isVerified,
    isBanned: owner.isBanned,
    accountAgeDays: Math.floor(accountAge / (24 * 60 * 60 * 1000)),
    approvedVerifications,
    rejectedVerifications,
    completedTransactions,
    disputedTransactions,
    confirmedFraudReports,
  };

  return {
    reputationScore,
    isLowReputation,
    scoreContribution,
    reason,
    signals,
    summary,
  };
};

module.exports = {
  analyzeOwnerReputation,
  CONFIG,
};
