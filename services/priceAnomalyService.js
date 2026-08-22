const Property = require("../models/Property");

// ─────────────────────────────────────────────────────────────────
// Price Anomaly Detection Service
// ─────────────────────────────────────────────────────────────────
// Compares a subject property's price against comparable listings
// in the same market segment. Detects outliers using median-based
// deviation analysis on both absolute price and price-per-sqft.
//
// Results are returned as a plain object and passed into the fraud
// engine as `listingData.priceAnomaly`.
// ─────────────────────────────────────────────────────────────────

// ── Configurable Thresholds ─────────────────────────────────────

const CONFIG = {
  // ── Comparable property search tolerances ──
  areaTolerancePercent: 30,   // ±30% area range for comparables
  bedroomTolerance: 1,        // ±1 bedroom
  bathroomTolerance: 1,       // ±1 bathroom
  minComparables: 3,          // Need at least 3 to compute reliably
  maxComparables: 50,         // Cap query results

  // ── Deviation thresholds (percent below/above median) ──
  // Price deviation
  lowPriceDeviationPercent: 50,   // ≥50% below median → anomaly
  highPriceDeviationPercent: 200, // ≥200% above median → anomaly

  // Price-per-sqft deviation
  lowPriceSqftDeviationPercent: 50,
  highPriceSqftDeviationPercent: 200,

  // ── Score contribution ──
  maxScoreContribution: 20,   // Max fraud score points from this detector
};

// ─── Area normalization (same as fraudScoringRules.js) ──────────
const AREA_TO_SQFT = {
  sqft: 1,
  sqm: 10.764,
  sqyd: 9,
  acre: 43560,
  hectare: 107639,
  marla: 272.25,
  kanal: 5445,
};

const normalizeToSqft = (area, unit) => {
  const multiplier = AREA_TO_SQFT[unit] || 1;
  return area * multiplier;
};

// ─── Statistics helpers (pure functions) ────────────────────────

/**
 * Compute the median of a numeric array.
 * Sorts internally — input does not need to be pre-sorted.
 */
const median = (arr) => {
  const n = arr.length;
  if (n === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  return n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
};

/**
 * Compute percent deviation of a value from a reference.
 * Positive = above reference, negative = below reference.
 * Returns value in percentage points (e.g. -60 means 60% below).
 */
const percentDeviation = (value, reference) => {
  if (reference === 0) return 0;
  return ((value - reference) / reference) * 100;
};

// ─────────────────────────────────────────────────────────────────
// Main: detectPriceAnomaly
// ─────────────────────────────────────────────────────────────────

/**
 * Detect price anomalies for a property by comparing against
 * comparable listings in the same market segment.
 *
 * @param {Object} subjectProperty - The property being analyzed
 * @param {string} excludeId - The property's own _id to exclude
 * @returns {Promise<{
 *   isAnomaly: boolean,
 *   scoreContribution: number,
 *   reason: string,
 *   analysis: {
 *     comparablesFound: number,
 *     medianPrice: number,
 *     medianPricePerSqft: number,
 *     subjectPrice: number,
 *     subjectPricePerSqft: number,
 *     priceDeviation: number,
 *     pricePerSqftDeviation: number,
 *     anomalyType: string|null,
 *   }
 * }>}
 */
const detectPriceAnomaly = async (subjectProperty, excludeId) => {
  const subject = subjectProperty.toObject
    ? subjectProperty.toObject()
    : subjectProperty;

  // ── Guard: need price and area to analyze ──────────────────
  if (!subject.price || !subject.area || !subject.city || !subject.propertyType) {
    return {
      isAnomaly: false,
      scoreContribution: 0,
      reason: "",
      analysis: null,
    };
  }

  const subjectAreaSqft = normalizeToSqft(subject.area, subject.areaUnit || "sqft");
  const subjectPricePerSqft = subject.price / subjectAreaSqft;

  // ── Build comparable property query ────────────────────────
  const areaMin = subjectAreaSqft * (1 - CONFIG.areaTolerancePercent / 100);
  const areaMax = subjectAreaSqft * (1 + CONFIG.areaTolerancePercent / 100);

  const query = {
    _id: { $ne: excludeId },
    city: { $regex: new RegExp(`^${subject.city}$`, "i") },
    propertyType: subject.propertyType,
    isActive: true,
    price: { $gt: 0 },
    area: { $gt: 0 },
  };

  // Bedroom/bathroom range filters (only if subject has them)
  if (subject.bedrooms && subject.bedrooms > 0) {
    query.bedrooms = {
      $gte: Math.max(0, subject.bedrooms - CONFIG.bedroomTolerance),
      $lte: subject.bedrooms + CONFIG.bedroomTolerance,
    };
  }
  if (subject.bathrooms && subject.bathrooms > 0) {
    query.bathrooms = {
      $gte: Math.max(0, subject.bathrooms - CONFIG.bathroomTolerance),
      $lte: subject.bathrooms + CONFIG.bathroomTolerance,
    };
  }

  // ── Fetch comparables ──────────────────────────────────────
  const comparables = await Property.find(query)
    .select("price area areaUnit title city")
    .limit(CONFIG.maxComparables)
    .lean();

  // Filter by normalized area range (since DB stores raw area/unit)
  const filteredComparables = comparables.filter((c) => {
    const cAreaSqft = normalizeToSqft(c.area, c.areaUnit || "sqft");
    return cAreaSqft >= areaMin && cAreaSqft <= areaMax;
  });

  // ── Guard: need minimum comparables ─────────────────────────
  if (filteredComparables.length < CONFIG.minComparables) {
    return {
      isAnomaly: false,
      scoreContribution: 0,
      reason: "",
      analysis: {
        comparablesFound: filteredComparables.length,
        insufficientData: true,
      },
    };
  }

  // ── Compute market statistics ──────────────────────────────
  const prices = filteredComparables
    .map((c) => c.price)
    .sort((a, b) => a - b);

  const pricesPerSqft = filteredComparables
    .map((c) => {
      const cAreaSqft = normalizeToSqft(c.area, c.areaUnit || "sqft");
      return c.price / cAreaSqft;
    })
    .sort((a, b) => a - b);

  const medianPrice = median(prices);
  const medianPricePerSqft = median(pricesPerSqft);

  const priceDeviation = percentDeviation(subject.price, medianPrice);
  const pricePerSqftDeviation = percentDeviation(subjectPricePerSqft, medianPricePerSqft);

  // ── Determine anomaly ──────────────────────────────────────
  const anomalies = [];

  // Check absolute price
  if (priceDeviation <= -CONFIG.lowPriceDeviationPercent) {
    anomalies.push({
      type: "price_too_low",
      detail: `Price is ${Math.abs(Math.round(priceDeviation))}% below market median (₹${Math.round(medianPrice).toLocaleString("en-IN")})`,
      severity: Math.abs(priceDeviation) / 100, // normalize to 0–N
    });
  }
  if (priceDeviation >= CONFIG.highPriceDeviationPercent) {
    anomalies.push({
      type: "price_too_high",
      detail: `Price is ${Math.round(priceDeviation)}% above market median (₹${Math.round(medianPrice).toLocaleString("en-IN")})`,
      severity: priceDeviation / 100,
    });
  }

  // Check price per sqft
  if (pricePerSqftDeviation <= -CONFIG.lowPriceSqftDeviationPercent) {
    anomalies.push({
      type: "price_per_sqft_too_low",
      detail: `Price/sqft (₹${Math.round(subjectPricePerSqft).toLocaleString("en-IN")}) is ${Math.abs(Math.round(pricePerSqftDeviation))}% below market median (₹${Math.round(medianPricePerSqft).toLocaleString("en-IN")}/sqft)`,
      severity: Math.abs(pricePerSqftDeviation) / 100,
    });
  }
  if (pricePerSqftDeviation >= CONFIG.highPriceSqftDeviationPercent) {
    anomalies.push({
      type: "price_per_sqft_too_high",
      detail: `Price/sqft (₹${Math.round(subjectPricePerSqft).toLocaleString("en-IN")}) is ${Math.round(pricePerSqftDeviation)}% above market median (₹${Math.round(medianPricePerSqft).toLocaleString("en-IN")}/sqft)`,
      severity: pricePerSqftDeviation / 100,
    });
  }

  if (anomalies.length === 0) {
    return {
      isAnomaly: false,
      scoreContribution: 0,
      reason: "",
      analysis: {
        comparablesFound: filteredComparables.length,
        medianPrice: Math.round(medianPrice),
        medianPricePerSqft: Math.round(medianPricePerSqft),
        subjectPrice: subject.price,
        subjectPricePerSqft: Math.round(subjectPricePerSqft),
        priceDeviation: Math.round(priceDeviation),
        pricePerSqftDeviation: Math.round(pricePerSqftDeviation),
        anomalyType: null,
      },
    };
  }

  // ── Score contribution ─────────────────────────────────────
  // Use the highest severity anomaly to compute score
  const maxSeverity = Math.max(...anomalies.map((a) => a.severity));
  // Map severity (0.5 – 3+) to score (1 – maxScoreContribution)
  // severity 0.5 → min, severity 2.0 → max
  const normalized = Math.min((maxSeverity - 0.5) / 1.5, 1);
  const scoreContribution = Math.max(1, Math.round(normalized * CONFIG.maxScoreContribution));

  // ── Build reason string ────────────────────────────────────
  const anomalyDetails = anomalies.map((a) => a.detail).join("; ");
  const reason = `Price anomaly detected based on ${filteredComparables.length} comparable properties: ${anomalyDetails}`;

  // ── Determine primary anomaly type ─────────────────────────
  const isLow = anomalies.some(
    (a) => a.type === "price_too_low" || a.type === "price_per_sqft_too_low"
  );
  const anomalyType = isLow ? "suspiciously_low" : "suspiciously_high";

  return {
    isAnomaly: true,
    scoreContribution,
    reason,
    analysis: {
      comparablesFound: filteredComparables.length,
      medianPrice: Math.round(medianPrice),
      medianPricePerSqft: Math.round(medianPricePerSqft),
      subjectPrice: subject.price,
      subjectPricePerSqft: Math.round(subjectPricePerSqft),
      priceDeviation: Math.round(priceDeviation),
      pricePerSqftDeviation: Math.round(pricePerSqftDeviation),
      anomalyType,
      anomalies,
    },
  };
};

module.exports = {
  detectPriceAnomaly,
  // Exported for unit testing
  _helpers: {
    median,
    percentDeviation,
    normalizeToSqft,
  },
  CONFIG,
};
