const FraudReport = require("../models/FraudReport");
const Property = require("../models/Property");
const Notification = require("../models/Notification");
const { FRAUD_STATUSES, RISK_LEVELS } = require("../utils/riskLevels");
const { analyzeProperty } = require("./fraudScoreService");

// ─────────────────────────────────────────────────────────────────
// Fraud Service
// ─────────────────────────────────────────────────────────────────
// Business logic layer for fraud report operations.
// Decoupled from HTTP request/response (controller handles that).
// ─────────────────────────────────────────────────────────────────

/**
 * Get or create a FraudReport for a property.
 * If no report exists, runs fraud analysis to create one.
 *
 * @param {string} propertyId
 * @returns {Promise<Object>} FraudReport document
 */
const getOrCreateReport = async (propertyId) => {
  let report = await FraudReport.findOne({ property: propertyId })
    .populate("property", "title city price status owner images")
    .populate("owner", "name email")
    .populate("reviewedBy", "name email");

  if (!report) {
    const property = await Property.findById(propertyId);
    if (!property) return null;

    report = await analyzeProperty(propertyId, property.owner);
    // Re-populate after creation
    report = await FraudReport.findById(report._id)
      .populate("property", "title city price status owner images")
      .populate("owner", "name email")
      .populate("reviewedBy", "name email");
  }

  return report;
};

/**
 * Get all fraud reports with optional filters.
 *
 * @param {Object} filters - { status, riskLevel, page, limit }
 * @returns {Promise<{ reports: Object[], total: number, page: number, totalPages: number }>}
 */
const getReports = async ({ status, riskLevel, page = 1, limit = 10 }) => {
  const query = {};
  if (status) query.status = status;
  if (riskLevel) query.riskLevel = riskLevel;

  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  const [reports, total] = await Promise.all([
    FraudReport.find(query)
      .populate("property", "title city price status images")
      .populate("owner", "name email")
      .populate("reviewedBy", "name email")
      .sort({ fraudScore: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    FraudReport.countDocuments(query),
  ]);

  return {
    reports,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
  };
};

/**
 * Update the status of a fraud report (admin action).
 *
 * @param {string} reportId
 * @param {Object} params - { status, reviewNotes, adminId }
 * @returns {Promise<Object>} Updated FraudReport document
 */
const updateReportStatus = async (reportId, { status, reviewNotes, adminId }) => {
  const report = await FraudReport.findById(reportId);
  if (!report) return null;

  report.status = status;
  report.reviewNotes = reviewNotes || "";
  report.reviewedBy = adminId;
  report.reviewedAt = Date.now();

  // Append to review history
  report.reviewHistory.push({
    status,
    notes: reviewNotes || "",
    reviewedBy: adminId,
    reviewedAt: Date.now(),
  });

  await report.save();

  // Notify the property owner about the review
  const property = await Property.findById(report.property).select("title");
  const propertyTitle = property ? property.title : "your property";

  let notifTitle = "Fraud Review Update";
  let notifMessage = `The fraud review for "${propertyTitle}" has been updated.`;

  if (status === FRAUD_STATUSES.DISMISSED) {
    notifTitle = "Fraud Review Cleared";
    notifMessage = `"${propertyTitle}" has been cleared by our review team.`;
  } else if (status === FRAUD_STATUSES.CONFIRMED) {
    notifTitle = "Fraud Report Confirmed";
    notifMessage = `A fraud concern on "${propertyTitle}" has been confirmed. Please contact support.`;
  } else if (status === FRAUD_STATUSES.ACTION_TAKEN) {
    notifTitle = "Action Taken on Fraud Report";
    notifMessage = `Action has been taken regarding "${propertyTitle}". See details in your account.`;
  }

  await Notification.create({
    user: report.owner,
    type: "system",
    title: notifTitle,
    message: notifMessage,
  });

  return report;
};

module.exports = {
  getOrCreateReport,
  getReports,
  updateReportStatus,
};
