// ─────────────────────────────────────────────────────────────────
// Fraud Scoring Rules — Configurable Rule Definitions
// ─────────────────────────────────────────────────────────────────
// Each rule is a pure function: (property, owner, listingData) => result
// No database access. No side effects. Fully testable.
//
// Rule result: { triggered: boolean, score: number, reason: string }
// If not triggered, score = 0.
// ─────────────────────────────────────────────────────────────────

// ─── Rule Configuration ─────────────────────────────────────────
// Weights and thresholds can be tuned without changing rule logic.
// Set `enabled: false` to disable any rule.

const RULE_CONFIG = {
  NO_IMAGES: {
    enabled: true,
    weight: 15,
    description: "Property has no images",
  },
  FEW_IMAGES: {
    enabled: true,
    weight: 8,
    threshold: 2, // <= this many images triggers the rule
    description: "Property has very few images",
  },
  SHORT_DESCRIPTION: {
    enabled: true,
    weight: 10,
    threshold: 50, // characters
    description: "Property description is suspiciously short",
  },
  GENERIC_TITLE: {
    enabled: true,
    weight: 5,
    threshold: 10, // characters
    description: "Property title is too short or generic",
  },
  SPAM_TITLE: {
    enabled: true,
    weight: 12,
    description: "Title contains spam patterns (ALL CAPS, excessive punctuation, urgency words)",
  },
  SUSPICIOUSLY_LOW_PRICE: {
    enabled: true,
    weight: 15,
    // Minimum expected prices by property type (INR)
    thresholds: {
      flat: 100000,
      house: 200000,
      land: 50000,
      commercial: 100000,
    },
    description: "Price is suspiciously low for the property type",
  },
  SUSPICIOUSLY_HIGH_PRICE: {
    enabled: true,
    weight: 8,
    // Maximum realistic prices by property type (INR)
    thresholds: {
      flat: 500000000,       // 50 crore
      house: 1000000000,     // 100 crore
      land: 2000000000,      // 200 crore
      commercial: 5000000000, // 500 crore
    },
    description: "Price is unrealistically high",
  },
  NEW_ACCOUNT: {
    enabled: true,
    weight: 12,
    threshold: 7, // days
    description: "Property listed by a very new account",
  },
  NO_PHONE: {
    enabled: true,
    weight: 8,
    description: "Owner has no phone number on file",
  },
  UNVERIFIED_OWNER: {
    enabled: true,
    weight: 5,
    description: "Owner account is not verified",
  },
  MISSING_LOCATION: {
    enabled: true,
    weight: 7,
    description: "Property has no geolocation coordinates",
  },
  EXTREME_PRICE_PER_SQFT: {
    enabled: true,
    weight: 10,
    // Price per sqft range (INR)
    minPerSqft: 50,
    maxPerSqft: 500000,
    description: "Price per square foot is an extreme outlier",
  },
  ZERO_ROOMS: {
    enabled: true,
    weight: 7,
    description: "Non-land property has zero bedrooms and zero bathrooms",
  },
  MISSING_ADDRESS_DETAILS: {
    enabled: true,
    weight: 5,
    description: "Property is missing critical address fields",
  },
  REPEATED_CHARACTERS: {
    enabled: true,
    weight: 8,
    threshold: 4, // same character repeated N+ times
    description: "Description or title contains repeated character spam",
  },
  CONTACT_INFO_IN_DESCRIPTION: {
    enabled: true,
    weight: 10,
    description: "Description contains phone numbers or email addresses (bypassing platform)",
  },

  // ── Duplicate Listing (pre-computed by duplicateDetectionService) ──
  // The score contribution from this rule is dynamic: it is provided
  // directly by duplicateDetectionService and stored in listingData.duplicates.
  // The weight here is used only as a label; actual score comes from
  // listingData.duplicates.scoreContribution (max 30).
  DUPLICATE_LISTING: {
    enabled: true,
    weight: 30, // max contribution — actual value is dynamic per confidence
    description: "Duplicate or near-duplicate listing detected",
  },

  // ── Price Anomaly (pre-computed by priceAnomalyService) ──
  // Score contribution is dynamic based on deviation severity.
  PRICE_ANOMALY: {
    enabled: true,
    weight: 20, // max contribution — actual value is dynamic per deviation
    description: "Price is a statistical outlier compared to comparable properties",
  },

  // ── Suspicious Description Keywords ──
  // Score is the SUM of individual keyword scores, capped at `weight`.
  // Individual keyword scores are defined in utils/suspiciousKeywords.js.
  SUSPICIOUS_DESCRIPTION: {
    enabled: true,
    weight: 18, // cap — individual keyword scores add up to this max
    description: "Description contains suspicious or scam-related language",
  },

  // ── Owner Low Reputation (pre-computed by ownerReputationService) ──
  // Score contribution is dynamic based on how low the reputation is.
  OWNER_LOW_REPUTATION: {
    enabled: true,
    weight: 15, // max contribution — actual value scales with reputation deficit
    description: "Property owner has low platform reputation",
  },

  // ── Community Reports (pre-computed by communityReportService) ──
  // Score is dynamic based on number of reports filed by users.
  COMMUNITY_REPORTS: {
    enabled: true,
    weight: 15, // max contribution
    description: "Multiple users have reported this property",
  },

  // ── Stolen / Reused Images (pre-computed by imageSimilarityService) ──
  // Score is dynamic based on number of image matches found.
  STOLEN_IMAGES: {
    enabled: true,
    weight: 20, // max contribution
    description: "Property images match images from other listings",
  },
};

// ─── Rule Implementations ───────────────────────────────────────
// Each rule receives: (property, owner, listingData, config)
// Returns: { triggered: boolean, score: number, reason: string }

const rules = {
  /**
   * Rule: NO_IMAGES
   * Flags properties with zero images.
   */
  NO_IMAGES: (property, _owner, _listingData, config) => {
    const images = property.images || [];
    if (images.length === 0) {
      return {
        triggered: true,
        score: config.weight,
        reason: config.description,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: FEW_IMAGES
   * Flags properties with very few images (but not zero — that's NO_IMAGES).
   */
  FEW_IMAGES: (property, _owner, _listingData, config) => {
    const images = property.images || [];
    if (images.length > 0 && images.length <= config.threshold) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (${images.length} image${images.length > 1 ? "s" : ""})`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: SHORT_DESCRIPTION
   * Flags descriptions that are too short.
   */
  SHORT_DESCRIPTION: (property, _owner, _listingData, config) => {
    const desc = (property.description || "").trim();
    if (desc.length < config.threshold) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (${desc.length} characters)`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: GENERIC_TITLE
   * Flags titles that are too short.
   */
  GENERIC_TITLE: (property, _owner, _listingData, config) => {
    const title = (property.title || "").trim();
    if (title.length < config.threshold) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (${title.length} characters)`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: SPAM_TITLE
   * Detects spam patterns in titles: ALL CAPS, excessive punctuation,
   * urgency words like "URGENT", "CALL NOW", "HURRY".
   */
  SPAM_TITLE: (property, _owner, _listingData, config) => {
    const title = (property.title || "").trim();
    if (!title) return { triggered: false, score: 0, reason: "" };

    const signals = [];

    // Check ALL CAPS (ignore short titles)
    if (title.length > 10 && title === title.toUpperCase() && /[A-Z]/.test(title)) {
      signals.push("ALL CAPS");
    }

    // Check excessive punctuation (3+ consecutive ! or ?)
    if (/[!?]{3,}/.test(title)) {
      signals.push("excessive punctuation");
    }

    // Check urgency/spam keywords
    const spamKeywords = [
      "urgent", "hurry", "call now", "limited time",
      "guaranteed", "100%", "best deal", "act now",
      "don't miss", "once in lifetime", "free",
    ];
    const lowerTitle = title.toLowerCase();
    const foundKeywords = spamKeywords.filter((kw) => lowerTitle.includes(kw));
    if (foundKeywords.length > 0) {
      signals.push(`spam keywords: ${foundKeywords.join(", ")}`);
    }

    if (signals.length > 0) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (${signals.join("; ")})`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: SUSPICIOUSLY_LOW_PRICE
   * Flags prices far below minimum expected for the property type.
   */
  SUSPICIOUSLY_LOW_PRICE: (property, _owner, _listingData, config) => {
    const price = property.price;
    const type = property.propertyType;
    if (!price || !type) return { triggered: false, score: 0, reason: "" };

    const minPrice = config.thresholds[type];
    if (minPrice && price < minPrice) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (₹${price.toLocaleString("en-IN")} for ${type}, minimum expected: ₹${minPrice.toLocaleString("en-IN")})`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: SUSPICIOUSLY_HIGH_PRICE
   * Flags prices that are unrealistically high.
   */
  SUSPICIOUSLY_HIGH_PRICE: (property, _owner, _listingData, config) => {
    const price = property.price;
    const type = property.propertyType;
    if (!price || !type) return { triggered: false, score: 0, reason: "" };

    const maxPrice = config.thresholds[type];
    if (maxPrice && price > maxPrice) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (₹${price.toLocaleString("en-IN")} for ${type})`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: NEW_ACCOUNT
   * Flags listings from very recently created accounts.
   */
  NEW_ACCOUNT: (_property, owner, _listingData, config) => {
    if (!owner || !owner.createdAt) return { triggered: false, score: 0, reason: "" };

    const accountAge = Date.now() - new Date(owner.createdAt).getTime();
    const thresholdMs = config.threshold * 24 * 60 * 60 * 1000;

    if (accountAge < thresholdMs) {
      const ageDays = Math.floor(accountAge / (24 * 60 * 60 * 1000));
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (account is ${ageDays} day${ageDays !== 1 ? "s" : ""} old)`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: NO_PHONE
   * Flags owners without a phone number on file.
   */
  NO_PHONE: (_property, owner, _listingData, config) => {
    if (!owner || !owner.phone) {
      return {
        triggered: true,
        score: config.weight,
        reason: config.description,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: UNVERIFIED_OWNER
   * Flags listings from unverified accounts.
   */
  UNVERIFIED_OWNER: (_property, owner, _listingData, config) => {
    if (!owner || !owner.isVerified) {
      return {
        triggered: true,
        score: config.weight,
        reason: config.description,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: MISSING_LOCATION
   * Flags properties without geolocation coordinates or with [0, 0].
   */
  MISSING_LOCATION: (property, _owner, _listingData, config) => {
    const loc = property.location;
    const hasLocation =
      loc &&
      loc.coordinates &&
      Array.isArray(loc.coordinates) &&
      loc.coordinates.length === 2 &&
      !(loc.coordinates[0] === 0 && loc.coordinates[1] === 0);

    if (!hasLocation) {
      return {
        triggered: true,
        score: config.weight,
        reason: config.description,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: EXTREME_PRICE_PER_SQFT
   * Flags properties where price/sqft is an extreme outlier.
   * Only applies when area > 0 and areaUnit is sqft.
   */
  EXTREME_PRICE_PER_SQFT: (property, _owner, _listingData, config) => {
    const price = property.price;
    let area = property.area;
    const unit = property.areaUnit;

    if (!price || !area || area <= 0) return { triggered: false, score: 0, reason: "" };

    // Normalize area to sqft for comparison
    const conversionToSqft = {
      sqft: 1,
      sqm: 10.764,
      sqyd: 9,
      acre: 43560,
      hectare: 107639,
      marla: 272.25,
      kanal: 5445,
    };
    const multiplier = conversionToSqft[unit] || 1;
    const areaSqft = area * multiplier;

    const pricePerSqft = price / areaSqft;

    if (pricePerSqft < config.minPerSqft || pricePerSqft > config.maxPerSqft) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (₹${Math.round(pricePerSqft).toLocaleString("en-IN")}/sqft)`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: ZERO_ROOMS
   * Flags non-land properties with 0 bedrooms AND 0 bathrooms.
   */
  ZERO_ROOMS: (property, _owner, _listingData, config) => {
    if (property.propertyType === "land") {
      return { triggered: false, score: 0, reason: "" };
    }

    const bedrooms = property.bedrooms || 0;
    const bathrooms = property.bathrooms || 0;

    if (bedrooms === 0 && bathrooms === 0) {
      return {
        triggered: true,
        score: config.weight,
        reason: config.description,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: MISSING_ADDRESS_DETAILS
   * Flags properties missing critical address fields.
   */
  MISSING_ADDRESS_DETAILS: (property, _owner, _listingData, config) => {
    const missing = [];
    if (!property.address || property.address.trim().length < 5) missing.push("address");
    if (!property.city || property.city.trim().length < 2) missing.push("city");
    if (!property.state || property.state.trim().length < 2) missing.push("state");
    if (!property.pincode) missing.push("pincode");

    if (missing.length >= 2) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (missing: ${missing.join(", ")})`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: REPEATED_CHARACTERS
   * Detects character spam like "aaaaaaa" or "!!!!!!" in title/description.
   */
  REPEATED_CHARACTERS: (property, _owner, _listingData, config) => {
    const text = `${property.title || ""} ${property.description || ""}`;
    const regex = new RegExp(`(.)\\1{${config.threshold - 1},}`, "gi");
    const matches = text.match(regex);

    if (matches && matches.length > 0) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (found: "${matches[0].substring(0, 10)}...")`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: DUPLICATE_LISTING
   * Reads pre-computed duplicate detection results from listingData.
   * The actual DB query is performed by duplicateDetectionService BEFORE
   * the engine runs, keeping this function pure.
   *
   * listingData.duplicates shape:
   *   { hasDuplicates, confidence, scoreContribution, reason, matches[] }
   */
  DUPLICATE_LISTING: (_property, _owner, listingData, _config) => {
    const dup = listingData && listingData.duplicates;
    if (!dup || !dup.hasDuplicates) {
      return { triggered: false, score: 0, reason: "" };
    }

    return {
      triggered: true,
      // Score contribution is dynamic (0–30) based on confidence
      score: dup.scoreContribution,
      reason: dup.reason,
      // Extra metadata for the breakdown
      confidence: dup.confidence,
      matchCount: (dup.matches || []).length,
    };
  },

  /**
   * Rule: PRICE_ANOMALY
   * Reads pre-computed price anomaly detection results from listingData.
   * The actual DB query + statistical analysis is performed by
   * priceAnomalyService BEFORE the engine runs.
   *
   * listingData.priceAnomaly shape:
   *   { isAnomaly, scoreContribution, reason, analysis }
   */
  PRICE_ANOMALY: (_property, _owner, listingData, _config) => {
    const pa = listingData && listingData.priceAnomaly;
    if (!pa || !pa.isAnomaly) {
      return { triggered: false, score: 0, reason: "" };
    }

    return {
      triggered: true,
      score: pa.scoreContribution,
      reason: pa.reason,
      // Extra metadata for the breakdown
      anomalyType: pa.analysis && pa.analysis.anomalyType,
      comparablesFound: pa.analysis && pa.analysis.comparablesFound,
      priceDeviation: pa.analysis && pa.analysis.priceDeviation,
    };
  },

  /**
   * Rule: CONTACT_INFO_IN_DESCRIPTION
   * Detects phone numbers or email addresses embedded in the description,
   * which suggests the user is trying to bypass platform communication.
   */
  CONTACT_INFO_IN_DESCRIPTION: (property, _owner, _listingData, config) => {
    const desc = (property.description || "").toLowerCase();
    if (!desc) return { triggered: false, score: 0, reason: "" };

    const signals = [];

    // Phone number patterns (Indian: 10 digits, may have +91 prefix)
    const phoneRegex = /(?:\+91[\s-]?)?[6-9]\d{9}/;
    if (phoneRegex.test(desc)) {
      signals.push("phone number detected");
    }

    // Email pattern
    const emailRegex = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
    if (emailRegex.test(desc)) {
      signals.push("email address detected");
    }

    // WhatsApp / Telegram mentions
    if (/whatsapp|telegram|call me|contact me at/i.test(desc)) {
      signals.push("direct contact solicitation");
    }

    if (signals.length > 0) {
      return {
        triggered: true,
        score: config.weight,
        reason: `${config.description} (${signals.join("; ")})`,
      };
    }
    return { triggered: false, score: 0, reason: "" };
  },

  /**
   * Rule: SUSPICIOUS_DESCRIPTION
   * Scans the property description (and title) for suspicious keywords
   * and phrases commonly associated with scams.
   *
   * Each keyword has its own score contribution (defined in
   * utils/suspiciousKeywords.js). Scores are additive and capped
   * at config.weight.
   */
  SUSPICIOUS_DESCRIPTION: (property, _owner, _listingData, config) => {
    const { scanText } = require("../utils/suspiciousKeywords");

    // Scan both title and description
    const text = `${property.title || ""} ${property.description || ""}`;
    const { totalScore, matchedKeywords, matchedCategories } = scanText(text);

    if (matchedKeywords.length === 0) {
      return { triggered: false, score: 0, reason: "" };
    }

    // Cap score at rule weight
    const cappedScore = Math.min(totalScore, config.weight);

    // Build human-readable reason
    const keywordList = matchedKeywords
      .map((kw) => `"${kw.phrase}" (+${kw.score})`)
      .join(", ");
    const categoryList = matchedCategories.join(", ");

    return {
      triggered: true,
      score: cappedScore,
      reason: `${config.description} — found ${matchedKeywords.length} suspicious phrase(s) in categories: ${categoryList} [${keywordList}]`,
      // Extra metadata for breakdown
      matchedKeywords,
      matchedCategories,
      rawScore: totalScore,
    };
  },

  /**
   * Rule: OWNER_LOW_REPUTATION
   * Reads pre-computed owner reputation analysis from listingData.
   * The actual DB queries are performed by ownerReputationService
   * BEFORE the engine runs.
   *
   * listingData.ownerReputation shape:
   *   { reputationScore, isLowReputation, scoreContribution, reason, signals[], summary }
   */
  OWNER_LOW_REPUTATION: (_property, _owner, listingData, _config) => {
    const rep = listingData && listingData.ownerReputation;
    if (!rep || !rep.isLowReputation) {
      return { triggered: false, score: 0, reason: "" };
    }

    return {
      triggered: true,
      score: rep.scoreContribution,
      reason: rep.reason,
      // Extra metadata for breakdown
      reputationScore: rep.reputationScore,
      signalCount: (rep.signals || []).length,
    };
  },

  /**
   * Rule: COMMUNITY_REPORTS
   * Reads pre-computed community report signals from listingData.
   * The DB query is performed by communityReportService BEFORE the engine runs.
   *
   * listingData.communityReports shape:
   *   { totalReports, isTriggered, scoreContribution, reason, byReason }
   */
  COMMUNITY_REPORTS: (_property, _owner, listingData, _config) => {
    const cr = listingData && listingData.communityReports;
    if (!cr || !cr.isTriggered) {
      return { triggered: false, score: 0, reason: "" };
    }

    return {
      triggered: true,
      score: cr.scoreContribution,
      reason: cr.reason,
      // Extra metadata for breakdown
      totalReports: cr.totalReports,
      byReason: cr.byReason,
    };
  },

  /**
   * Rule: STOLEN_IMAGES
   * Reads pre-computed image similarity results from listingData.
   * The image download, hashing, and comparison are performed by
   * imageSimilarityService BEFORE the engine runs.
   *
   * listingData.imageSimilarity shape:
   *   { isDetected, scoreContribution, reason, matches[], matchedPropertyCount }
   */
  STOLEN_IMAGES: (_property, _owner, listingData, _config) => {
    const sim = listingData && listingData.imageSimilarity;
    if (!sim || !sim.isDetected) {
      return { triggered: false, score: 0, reason: "" };
    }

    return {
      triggered: true,
      score: sim.scoreContribution,
      reason: sim.reason,
      // Extra metadata for breakdown
      matchCount: sim.matches ? sim.matches.length : 0,
      matchedPropertyCount: sim.matchedPropertyCount || 0,
    };
  },
};

module.exports = { RULE_CONFIG, rules };
