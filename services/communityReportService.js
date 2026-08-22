const CommunityReport = require("../models/CommunityReport");

// ─────────────────────────────────────────────────────────────────
// Community Report Service
// ─────────────────────────────────────────────────────────────────
// DB-backed service that counts community reports for a property.
// Results are passed to the pure engine as listingData.communityReports.
// ─────────────────────────────────────────────────────────────────

// ── Configurable scoring thresholds ─────────────────────────────
const CONFIG = {
  // Score contribution per report count
  scorePerReport: 3,         // +3 per unique report
  maxScoreContribution: 15,  // Cap at 15 total
  minReportsToTrigger: 2,    // Require at least 2 reports to trigger
};

/**
 * Count community reports and compute fraud score contribution.
 *
 * @param {string} propertyId - The property's ObjectId
 * @returns {Promise<{
 *   totalReports: number,
 *   isTriggered: boolean,
 *   scoreContribution: number,
 *   reason: string,
 *   byReason: Object,
 * }>}
 */
const getCommunityReportSignals = async (propertyId) => {
  const [totalReports, byReason] = await Promise.all([
    CommunityReport.countDocuments({ property: propertyId }),
    CommunityReport.aggregate([
      { $match: { property: propertyId } },
      { $group: { _id: "$reason", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  const reasonBreakdown = byReason.reduce(
    (acc, r) => ({ ...acc, [r._id]: r.count }),
    {}
  );

  if (totalReports < CONFIG.minReportsToTrigger) {
    return {
      totalReports,
      isTriggered: false,
      scoreContribution: 0,
      reason: "",
      byReason: reasonBreakdown,
    };
  }

  const rawScore = totalReports * CONFIG.scorePerReport;
  const scoreContribution = Math.min(rawScore, CONFIG.maxScoreContribution);

  // Build reason string
  const reasonList = byReason
    .map((r) => `${r._id.replace(/_/g, " ")} (${r.count})`)
    .join(", ");

  return {
    totalReports,
    isTriggered: true,
    scoreContribution,
    reason: `${totalReports} community report(s) filed: ${reasonList}`,
    byReason: reasonBreakdown,
  };
};

module.exports = {
  getCommunityReportSignals,
  CONFIG,
};
