const Property = require("../models/Property");

// ─────────────────────────────────────────────────────────────────
// Duplicate Detection Service
// ─────────────────────────────────────────────────────────────────
// Detects duplicate or near-duplicate property listings using five
// independent signal types. Each signal computes a weighted
// confidence score (0–1). The final output includes per-signal
// breakdowns and an aggregated duplicate score contribution (0–30).
//
// This module DOES perform database queries (it is in the service
// layer, not the pure engine). Results are returned as a plain
// object and passed into the fraud engine as `listingData.duplicates`.
// ─────────────────────────────────────────────────────────────────

// ── Signal weights (must sum to 1.0) ───────────────────────────
const SIGNAL_WEIGHTS = {
  SAME_OWNER: 0.30,         // Highest signal — same owner, same type
  COORDINATE_PROXIMITY: 0.25, // Very close coordinates
  ADDRESS_SIMILARITY: 0.20, // Similar address text
  AREA_AND_TYPE: 0.15,      // Same area + property type
  PINCODE_AND_TYPE: 0.10,   // Same pincode + type (weakest alone)
};

// ── Max score contribution to fraud engine ──────────────────────
const MAX_DUPLICATE_SCORE = 30;

// ── Config ──────────────────────────────────────────────────────
const CONFIG = {
  // Radius in meters for coordinate proximity check
  coordinateProximityRadiusMeters: 100,
  // Area tolerance: properties within this % are considered "same area"
  areaTolerancePercent: 10,
  // Min confidence to be considered a probable duplicate
  duplicateConfidenceThreshold: 0.40,
  // Minimum confidence for high-confidence match
  highConfidenceThreshold: 0.75,
  // Max number of candidate properties to evaluate
  maxCandidates: 10,
};

// ─────────────────────────────────────────────────────────────────
// Signal Detectors (each returns { matched: boolean, detail: string })
// ─────────────────────────────────────────────────────────────────

/**
 * Signal 1 — SAME_OWNER
 * Same owner + same propertyType + same listingType → very strong signal.
 */
const detectSameOwner = (subject, candidate) => {
  const sameOwner = subject.owner.toString() === candidate.owner.toString();
  const sameType = subject.propertyType === candidate.propertyType;
  const sameListingType = subject.listingType === candidate.listingType;

  if (sameOwner && sameType && sameListingType) {
    return {
      matched: true,
      detail: `Same owner has another active ${subject.listingType} listing of ${subject.propertyType}`,
    };
  }
  return { matched: false, detail: "" };
};

/**
 * Signal 2 — COORDINATE_PROXIMITY
 * Uses Haversine formula to compute distance between two [lng, lat] pairs.
 * Flags if within CONFIG.coordinateProximityRadiusMeters.
 */
const haversineMeters = (coords1, coords2) => {
  const [lng1, lat1] = coords1;
  const [lng2, lat2] = coords2;

  const R = 6371000; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

const detectCoordinateProximity = (subject, candidate) => {
  const sCoords = subject.location && subject.location.coordinates;
  const cCoords = candidate.location && candidate.location.coordinates;

  // Skip if either has null coordinates or [0,0]
  if (!sCoords || !cCoords) return { matched: false, detail: "" };
  if (sCoords[0] === 0 && sCoords[1] === 0) return { matched: false, detail: "" };
  if (cCoords[0] === 0 && cCoords[1] === 0) return { matched: false, detail: "" };

  const distanceMeters = haversineMeters(sCoords, cCoords);

  if (distanceMeters <= CONFIG.coordinateProximityRadiusMeters) {
    return {
      matched: true,
      detail: `Another listing exists within ${Math.round(distanceMeters)}m of this property`,
    };
  }
  return { matched: false, detail: "" };
};

/**
 * Signal 3 — ADDRESS_SIMILARITY
 * Tokenizes and compares address strings using Jaccard similarity.
 * Flags if similarity ≥ 0.6.
 */
const jaccardSimilarity = (str1, str2) => {
  const tokenize = (s) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "")
        .split(/\s+/)
        .filter(Boolean)
    );

  const set1 = tokenize(str1);
  const set2 = tokenize(str2);

  const intersection = new Set([...set1].filter((t) => set2.has(t)));
  const union = new Set([...set1, ...set2]);

  return union.size === 0 ? 0 : intersection.size / union.size;
};

const detectAddressSimilarity = (subject, candidate) => {
  const subjectAddr = `${subject.address || ""} ${subject.city || ""} ${subject.pincode || ""}`;
  const candidateAddr = `${candidate.address || ""} ${candidate.city || ""} ${candidate.pincode || ""}`;

  if (!subjectAddr.trim() || !candidateAddr.trim()) {
    return { matched: false, detail: "" };
  }

  const similarity = jaccardSimilarity(subjectAddr, candidateAddr);
  const THRESHOLD = 0.60;

  if (similarity >= THRESHOLD) {
    return {
      matched: true,
      detail: `Address is ${Math.round(similarity * 100)}% similar to an existing listing`,
    };
  }
  return { matched: false, detail: "" };
};

/**
 * Signal 4 — AREA_AND_TYPE
 * Same propertyType + area within CONFIG.areaTolerancePercent.
 * Normalizes area to sqft before comparison.
 */
const AREA_TO_SQFT = {
  sqft: 1,
  sqm: 10.764,
  sqyd: 9,
  acre: 43560,
  hectare: 107639,
  marla: 272.25,
  kanal: 5445,
};

const normalizeAreaToSqft = (area, unit) => {
  const multiplier = AREA_TO_SQFT[unit] || 1;
  return area * multiplier;
};

const detectAreaAndType = (subject, candidate) => {
  if (subject.propertyType !== candidate.propertyType) {
    return { matched: false, detail: "" };
  }

  if (!subject.area || !candidate.area) return { matched: false, detail: "" };

  const subjectAreaSqft = normalizeAreaToSqft(subject.area, subject.areaUnit || "sqft");
  const candidateAreaSqft = normalizeAreaToSqft(candidate.area, candidate.areaUnit || "sqft");

  const tolerance = CONFIG.areaTolerancePercent / 100;
  const pctDiff = Math.abs(subjectAreaSqft - candidateAreaSqft) / subjectAreaSqft;

  if (pctDiff <= tolerance) {
    return {
      matched: true,
      detail: `Existing ${candidate.propertyType} listing has nearly identical area (${candidate.area} ${candidate.areaUnit || "sqft"})`,
    };
  }
  return { matched: false, detail: "" };
};

/**
 * Signal 5 — PINCODE_AND_TYPE
 * Same pincode + same propertyType. Weakest signal on its own but
 * boosts confidence when combined with other signals.
 */
const detectPincodeAndType = (subject, candidate) => {
  const samePincode =
    subject.pincode &&
    candidate.pincode &&
    subject.pincode.trim() === candidate.pincode.trim();
  const sameType = subject.propertyType === candidate.propertyType;

  if (samePincode && sameType) {
    return {
      matched: true,
      detail: `Another ${candidate.propertyType} listing exists in pincode ${subject.pincode}`,
    };
  }
  return { matched: false, detail: "" };
};

// ─────────────────────────────────────────────────────────────────
// Confidence Scorer
// Given a set of signal results, computes an aggregate confidence.
// ─────────────────────────────────────────────────────────────────

const computeConfidence = (signals) => {
  let confidence = 0;
  const matched = [];

  if (signals.SAME_OWNER.matched) {
    confidence += SIGNAL_WEIGHTS.SAME_OWNER;
    matched.push({ signal: "SAME_OWNER", weight: SIGNAL_WEIGHTS.SAME_OWNER, detail: signals.SAME_OWNER.detail });
  }
  if (signals.COORDINATE_PROXIMITY.matched) {
    confidence += SIGNAL_WEIGHTS.COORDINATE_PROXIMITY;
    matched.push({ signal: "COORDINATE_PROXIMITY", weight: SIGNAL_WEIGHTS.COORDINATE_PROXIMITY, detail: signals.COORDINATE_PROXIMITY.detail });
  }
  if (signals.ADDRESS_SIMILARITY.matched) {
    confidence += SIGNAL_WEIGHTS.ADDRESS_SIMILARITY;
    matched.push({ signal: "ADDRESS_SIMILARITY", weight: SIGNAL_WEIGHTS.ADDRESS_SIMILARITY, detail: signals.ADDRESS_SIMILARITY.detail });
  }
  if (signals.AREA_AND_TYPE.matched) {
    confidence += SIGNAL_WEIGHTS.AREA_AND_TYPE;
    matched.push({ signal: "AREA_AND_TYPE", weight: SIGNAL_WEIGHTS.AREA_AND_TYPE, detail: signals.AREA_AND_TYPE.detail });
  }
  if (signals.PINCODE_AND_TYPE.matched) {
    confidence += SIGNAL_WEIGHTS.PINCODE_AND_TYPE;
    matched.push({ signal: "PINCODE_AND_TYPE", weight: SIGNAL_WEIGHTS.PINCODE_AND_TYPE, detail: signals.PINCODE_AND_TYPE.detail });
  }

  return {
    confidence: Math.min(confidence, 1), // cap at 1.0
    matched,
  };
};

// ─────────────────────────────────────────────────────────────────
// Main: detectDuplicates
// ─────────────────────────────────────────────────────────────────

/**
 * Detect duplicate listings for a given property.
 *
 * @param {Object} subjectProperty - The property being analyzed (Mongoose doc or plain object)
 * @param {string} excludeId - The property's own _id to exclude from results
 * @returns {Promise<{
 *   hasDuplicates: boolean,
 *   confidence: number,         // 0.0 – 1.0
 *   scoreContribution: number,  // 0 – 30 (for fraud engine)
 *   reason: string,             // Human-readable summary
 *   matches: Object[],          // Per-candidate breakdowns
 * }>}
 */
const detectDuplicates = async (subjectProperty, excludeId) => {
  const subject = subjectProperty.toObject
    ? subjectProperty.toObject()
    : subjectProperty;

  // ── Build candidate query ────────────────────────────────────
  // Find active properties of same type in same city, excluding self
  const candidateQuery = {
    _id: { $ne: excludeId },
    propertyType: subject.propertyType,
    city: { $regex: new RegExp(`^${subject.city}$`, "i") },
    isActive: true,
  };

  const candidates = await Property.find(candidateQuery)
    .select("title address city state pincode location area areaUnit propertyType listingType price owner createdAt")
    .limit(CONFIG.maxCandidates)
    .lean();

  if (candidates.length === 0) {
    return {
      hasDuplicates: false,
      confidence: 0,
      scoreContribution: 0,
      reason: "",
      matches: [],
    };
  }

  // ── Evaluate each candidate ──────────────────────────────────
  const evaluatedMatches = [];

  for (const candidate of candidates) {
    const signals = {
      SAME_OWNER: detectSameOwner(subject, candidate),
      COORDINATE_PROXIMITY: detectCoordinateProximity(subject, candidate),
      ADDRESS_SIMILARITY: detectAddressSimilarity(subject, candidate),
      AREA_AND_TYPE: detectAreaAndType(subject, candidate),
      PINCODE_AND_TYPE: detectPincodeAndType(subject, candidate),
    };

    const { confidence, matched } = computeConfidence(signals);

    if (confidence >= CONFIG.duplicateConfidenceThreshold) {
      evaluatedMatches.push({
        propertyId: candidate._id,
        propertyTitle: candidate.title,
        confidence: parseFloat(confidence.toFixed(2)),
        matchedSignals: matched,
      });
    }
  }

  if (evaluatedMatches.length === 0) {
    return {
      hasDuplicates: false,
      confidence: 0,
      scoreContribution: 0,
      reason: "",
      matches: [],
    };
  }

  // ── Pick the best match (highest confidence) ──────────────────
  evaluatedMatches.sort((a, b) => b.confidence - a.confidence);
  const bestMatch = evaluatedMatches[0];

  // ── Score contribution ────────────────────────────────────────
  // Scale confidence (0.40–1.0) linearly to score (0–30)
  const normalized =
    (bestMatch.confidence - CONFIG.duplicateConfidenceThreshold) /
    (1 - CONFIG.duplicateConfidenceThreshold);
  const scoreContribution = Math.round(normalized * MAX_DUPLICATE_SCORE);

  // ── Build human-readable reason ──────────────────────────────
  const confidenceLabel =
    bestMatch.confidence >= CONFIG.highConfidenceThreshold
      ? "high-confidence"
      : "probable";

  const signalSummary = bestMatch.matchedSignals
    .map((s) => s.detail)
    .filter(Boolean)
    .join("; ");

  const reason = `${confidenceLabel} duplicate detected (${Math.round(bestMatch.confidence * 100)}% confidence): ${signalSummary}`;

  return {
    hasDuplicates: true,
    confidence: bestMatch.confidence,
    scoreContribution,
    reason,
    matches: evaluatedMatches,
  };
};

module.exports = {
  detectDuplicates,
  // Exported for unit testing individual signals
  _signals: {
    detectSameOwner,
    detectCoordinateProximity,
    detectAddressSimilarity,
    detectAreaAndType,
    detectPincodeAndType,
    jaccardSimilarity,
    haversineMeters,
  },
  CONFIG,
  SIGNAL_WEIGHTS,
  MAX_DUPLICATE_SCORE,
};
