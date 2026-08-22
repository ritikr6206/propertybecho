// ─────────────────────────────────────────────────────────────────
// Suspicious Keywords — Configurable Dictionary
// ─────────────────────────────────────────────────────────────────
// Each keyword/phrase has an individual score contribution.
// Multiple matches compound (additive).
// Grouped by category for readability; the engine flattens them.
//
// To tune: change `score`, add/remove phrases, or set `enabled: false`.
// ─────────────────────────────────────────────────────────────────

const KEYWORD_CATEGORIES = [
  // ── Urgency / Pressure Tactics ──────────────────────────────
  {
    category: "urgency",
    label: "Urgency / pressure language",
    keywords: [
      { phrase: "urgent deal", score: 5 },
      { phrase: "urgent sale", score: 5 },
      { phrase: "limited time", score: 5 },
      { phrase: "act now", score: 4 },
      { phrase: "hurry up", score: 4 },
      { phrase: "don't miss", score: 3 },
      { phrase: "last chance", score: 4 },
      { phrase: "today only", score: 4 },
      { phrase: "selling fast", score: 3 },
      { phrase: "won't last", score: 3 },
      { phrase: "going soon", score: 3 },
      { phrase: "first come first serve", score: 3 },
      { phrase: "once in a lifetime", score: 4 },
      { phrase: "grab it", score: 3 },
    ],
  },

  // ── Trust Manipulation ──────────────────────────────────────
  {
    category: "trust_manipulation",
    label: "Trust manipulation phrases",
    keywords: [
      { phrase: "100% guaranteed", score: 6 },
      { phrase: "guaranteed return", score: 6 },
      { phrase: "no questions asked", score: 6 },
      { phrase: "trust me", score: 4 },
      { phrase: "genuine buyer only", score: 3 },
      { phrase: "serious buyers only", score: 2 },
      { phrase: "no risk", score: 4 },
      { phrase: "risk free", score: 4 },
      { phrase: "sure profit", score: 5 },
      { phrase: "guaranteed profit", score: 6 },
    ],
  },

  // ── Payment Red Flags ───────────────────────────────────────
  {
    category: "payment_red_flags",
    label: "Suspicious payment demands",
    keywords: [
      { phrase: "cash only", score: 6 },
      { phrase: "advance payment", score: 5 },
      { phrase: "pay first", score: 5 },
      { phrase: "direct payment", score: 4 },
      { phrase: "no bank", score: 5 },
      { phrase: "western union", score: 6 },
      { phrase: "money transfer", score: 4 },
      { phrase: "token amount", score: 3 },
      { phrase: "booking amount", score: 2 },
      { phrase: "pay in advance", score: 5 },
      { phrase: "upi only", score: 3 },
      { phrase: "gpay only", score: 3 },
    ],
  },

  // ── Scam Indicators ─────────────────────────────────────────
  {
    category: "scam_indicators",
    label: "Common scam patterns",
    keywords: [
      { phrase: "too good to be true", score: 5 },
      { phrase: "below market", score: 3 },
      { phrase: "distress sale", score: 4 },
      { phrase: "forced sale", score: 4 },
      { phrase: "leaving country", score: 5 },
      { phrase: "going abroad", score: 4 },
      { phrase: "nri selling", score: 3 },
      { phrase: "must sell", score: 3 },
      { phrase: "loss sale", score: 4 },
      { phrase: "throwaway price", score: 5 },
      { phrase: "unbelievable price", score: 4 },
      { phrase: "cheapest", score: 3 },
    ],
  },

  // ── Off-Platform Contact ────────────────────────────────────
  {
    category: "off_platform",
    label: "Off-platform contact solicitation",
    keywords: [
      { phrase: "call me", score: 4 },
      { phrase: "contact me directly", score: 4 },
      { phrase: "message me on whatsapp", score: 5 },
      { phrase: "dm me", score: 3 },
      { phrase: "text me", score: 3 },
      { phrase: "reach me at", score: 3 },
      { phrase: "personal number", score: 4 },
    ],
  },
];

// ─── Flatten for quick lookup ───────────────────────────────────
// Builds a flat array: [{ phrase, score, category, label }]
const FLAT_KEYWORDS = KEYWORD_CATEGORIES.flatMap((cat) =>
  cat.keywords.map((kw) => ({
    ...kw,
    category: cat.category,
    label: cat.label,
  }))
);

/**
 * Scan text for all matching suspicious keywords.
 *
 * @param {string} text - The text to scan (description, title, etc.)
 * @returns {{ totalScore: number, matchedKeywords: Object[], matchedCategories: string[] }}
 */
const scanText = (text) => {
  if (!text || typeof text !== "string") {
    return { totalScore: 0, matchedKeywords: [], matchedCategories: new Set() };
  }

  const lowerText = text.toLowerCase();
  const matchedKeywords = [];
  const matchedCategories = new Set();
  let totalScore = 0;

  for (const kw of FLAT_KEYWORDS) {
    if (lowerText.includes(kw.phrase)) {
      matchedKeywords.push({
        phrase: kw.phrase,
        score: kw.score,
        category: kw.category,
      });
      matchedCategories.add(kw.category);
      totalScore += kw.score;
    }
  }

  return {
    totalScore,
    matchedKeywords,
    matchedCategories: [...matchedCategories],
  };
};

module.exports = {
  KEYWORD_CATEGORIES,
  FLAT_KEYWORDS,
  scanText,
};
