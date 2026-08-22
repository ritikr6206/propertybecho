const FraudReport = require("../models/FraudReport");
const Property = require("../models/Property");
const { getRiskLevelFromScore } = require("../utils/riskLevels");
const { computeScore } = require("./fraudScoreEngine");
const { detectDuplicates } = require("./duplicateDetectionService");
const { detectPriceAnomaly } = require("./priceAnomalyService");
const { analyzeOwnerReputation } = require("./ownerReputationService");
const { getCommunityReportSignals } = require("./communityReportService");
const { hashPropertyImages, detectSimilarImages } = require("./imageSimilarity/imageSimilarityService");

// ─────────────────────────────────────────────────────────────────
// Fraud Score Service
// ─────────────────────────────────────────────────────────────────
// Orchestration layer: fetches data from DB, runs all pre-compute
// enrichment (duplicate detection, etc.), then calls the pure engine.
//
// Separation of concerns:
//   fraudScoreEngine.js             → pure logic, no DB
//   fraudScoreService.js             → I/O + orchestration
//   duplicateDetectionService.js     → DB-backed duplicate signals
//   priceAnomalyService.js           → DB-backed price analysis
//   ownerReputationService.js        → DB-backed owner trust scoring
//   communityReportService.js        → DB-backed community report count
// ─────────────────────────────────────────────────────────────────

/**
 * Compute a fraud score for a property by ID.
 * Fetches property + owner from DB, runs duplicate detection,
 * then delegates to the pure scoring engine.
 *
 * @param {string} propertyId - The property's ObjectId
 * @returns {Promise<{
 *   score: number,
 *   riskLevel: string,
 *   reasons: string[],
 *   breakdown: Object[],
 *   duplicates: Object,
 * }>}
 */
const computeFraudScore = async (propertyId) => {
  const property = await Property.findById(propertyId)
    .populate("owner", "name email phone createdAt isVerified isBanned avatar")
    .lean();

  if (!property) {
    return { score: 0, riskLevel: "none", reasons: [], breakdown: [], duplicates: null, priceAnomaly: null, ownerReputation: null, communityReports: null, imageSimilarity: null };
  }

  const owner = property.owner || {};

  // ── Pre-compute: DB-backed enrichment (run in parallel) ──────
  // All detectors run before the pure engine so their results
  // can be passed as listingData fields.
  let duplicates = null;
  let priceAnomaly = null;
  let ownerReputation = null;
  let communityReports = null;
  let imageSimilarity = null;

  // ── Phase 1: Hash images (must complete before similarity check) ──
  if (property.images && property.images.length > 0) {
    try {
      await hashPropertyImages(property._id, property.images);
    } catch (err) {
      console.error("[fraudScoreService] Image hashing error:", err.message);
    }
  }

  // ── Phase 2: All enrichment services run in parallel ──────────
  const [dupResult, paResult, repResult, crResult, simResult] = await Promise.allSettled([
    detectDuplicates(property, property._id),
    detectPriceAnomaly(property, property._id),
    owner._id ? analyzeOwnerReputation(owner._id) : Promise.resolve(null),
    getCommunityReportSignals(property._id),
    detectSimilarImages(property._id),
  ]);

  if (dupResult.status === "fulfilled") {
    duplicates = dupResult.value;
  } else {
    console.error("[fraudScoreService] Duplicate detection error:", dupResult.reason?.message);
  }

  if (paResult.status === "fulfilled") {
    priceAnomaly = paResult.value;
  } else {
    console.error("[fraudScoreService] Price anomaly error:", paResult.reason?.message);
  }

  if (repResult.status === "fulfilled") {
    ownerReputation = repResult.value;
  } else {
    console.error("[fraudScoreService] Owner reputation error:", repResult.reason?.message);
  }

  if (crResult.status === "fulfilled") {
    communityReports = crResult.value;
  } else {
    console.error("[fraudScoreService] Community report error:", crResult.reason?.message);
  }

  if (simResult.status === "fulfilled") {
    imageSimilarity = simResult.value;
  } else {
    console.error("[fraudScoreService] Image similarity error:", simResult.reason?.message);
  }

  // ── Build listingData (enrichment bag passed to pure engine) ──
  const listingData = {
    duplicates,          // DUPLICATE_LISTING rule reads from here
    priceAnomaly,        // PRICE_ANOMALY rule reads from here
    ownerReputation,     // OWNER_LOW_REPUTATION rule reads from here
    communityReports,    // COMMUNITY_REPORTS rule reads from here
    imageSimilarity,     // STOLEN_IMAGES rule reads from here
  };

  // ── Run pure scoring engine ───────────────────────────────────
  const result = computeScore({ property, owner, listingData });

  return {
    score: result.fraudScore,
    riskLevel: result.riskLevel,
    reasons: result.reasons,
    breakdown: result.breakdown,
    duplicates,
    priceAnomaly,
    ownerReputation,
    communityReports,
    imageSimilarity,
  };
};

/**
 * Run fraud analysis on a property and create/update its FraudReport.
 *
 * @param {string} propertyId - The property's ObjectId
 * @param {string} ownerId - The property owner's ObjectId
 * @returns {Promise<Object>} The created or updated FraudReport document
 */
const analyzeProperty = async (propertyId, ownerId) => {
  const { score, riskLevel, reasons } = await computeFraudScore(propertyId);

  // Upsert: one FraudReport per property
  let report = await FraudReport.findOne({ property: propertyId });

  if (!report) {
    report = await FraudReport.create({
      property: propertyId,
      owner: ownerId,
      fraudScore: score,
      riskLevel,
      reasons,
    });
  } else {
    report.fraudScore = score;
    report.riskLevel = riskLevel;
    report.reasons = reasons;
    await report.save();
  }

  return report;
};

module.exports = {
  computeFraudScore,
  analyzeProperty,
};
