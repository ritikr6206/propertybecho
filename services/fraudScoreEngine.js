const { RULE_CONFIG, rules } = require("./fraudScoringRules");
const { getRiskLevelFromScore } = require("../utils/riskLevels");

// ─────────────────────────────────────────────────────────────────
// Fraud Score Engine — Pure Scoring Function
// ─────────────────────────────────────────────────────────────────
// This is a PURE function: no database reads, no database writes,
// no side effects. It takes data in and returns a score.
//
// Input:  { property, owner, listingData }
// Output: { fraudScore, riskLevel, reasons }
// ─────────────────────────────────────────────────────────────────

/**
 * Run all enabled fraud scoring rules against the input data.
 *
 * @param {Object} input
 * @param {Object} input.property   - Property document (plain object)
 * @param {Object} input.owner      - Owner/User document (plain object)
 * @param {Object} [input.listingData] - Additional listing context (optional)
 * @param {Object} [configOverrides] - Override default RULE_CONFIG (for testing)
 * @returns {{ fraudScore: number, riskLevel: string, reasons: string[] }}
 */
const computeScore = (
  { property = {}, owner = {}, listingData = {} },
  configOverrides = null
) => {
  const config = configOverrides || RULE_CONFIG;
  const triggeredReasons = [];
  let totalScore = 0;

  // Run each rule that is enabled
  for (const [ruleName, ruleConfig] of Object.entries(config)) {
    // Skip disabled rules
    if (!ruleConfig.enabled) continue;

    // Skip if no rule implementation exists
    const ruleFn = rules[ruleName];
    if (!ruleFn) continue;

    try {
      const result = ruleFn(property, owner, listingData, ruleConfig);

      if (result.triggered) {
        totalScore += result.score;
        triggeredReasons.push({
          ...result,      // spread first so rule/score/reason below always win
          rule: ruleName,
          score: result.score,
          reason: result.reason,
        });
      }
    } catch (error) {
      // Individual rule failures should not crash the engine
      console.error(`Fraud scoring rule "${ruleName}" failed:`, error.message);
    }
  }

  // Cap score at 100
  const fraudScore = Math.min(totalScore, 100);
  const riskLevel = getRiskLevelFromScore(fraudScore);

  // Flatten reasons to string array for backward compatibility
  const reasons = triggeredReasons.map((r) => r.reason);

  return {
    fraudScore,
    riskLevel,
    reasons,
    // Detailed breakdown for admin/debugging
    breakdown: triggeredReasons,
  };
};

/**
 * Run a single rule by name (useful for testing individual rules).
 *
 * @param {string} ruleName - Rule name from RULE_CONFIG
 * @param {Object} input - { property, owner, listingData }
 * @param {Object} [configOverride] - Override config for this rule
 * @returns {{ triggered: boolean, score: number, reason: string } | null}
 */
const runSingleRule = (ruleName, { property = {}, owner = {}, listingData = {} }, configOverride = null) => {
  const ruleFn = rules[ruleName];
  if (!ruleFn) return null;

  const ruleConfig = configOverride || RULE_CONFIG[ruleName];
  if (!ruleConfig || !ruleConfig.enabled) return null;

  return ruleFn(property, owner, listingData, ruleConfig);
};

/**
 * Get list of all available rules with their current configuration.
 *
 * @returns {Object[]} Array of { name, enabled, weight, description }
 */
const listRules = () => {
  return Object.entries(RULE_CONFIG).map(([name, config]) => ({
    name,
    enabled: config.enabled,
    weight: config.weight,
    description: config.description,
    hasImplementation: !!rules[name],
  }));
};

module.exports = {
  computeScore,
  runSingleRule,
  listRules,
};
