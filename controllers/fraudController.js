const FraudReport = require("../models/FraudReport");
const Property = require("../models/Property");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { createAdminLog } = require("../utils/adminLogger");
const { FRAUD_STATUSES } = require("../utils/riskLevels");
const fraudService = require("../services/fraudService");
const { analyzeProperty } = require("../services/fraudScoreService");

// ─────────────────────────────────────────────────────────────────
// @desc    Get fraud report for a specific property
// @route   GET /api/fraud-reports/property/:propertyId
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getReportByProperty = asyncHandler(async (req, res) => {
  const report = await fraudService.getOrCreateReport(req.params.propertyId);

  if (!report) {
    throw new ApiError("Property not found", 404);
  }

  res.status(200).json({
    success: true,
    report,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get all fraud reports (with filters & pagination)
// @route   GET /api/fraud-reports
// @access  Private (Admin)
//
// Query params:
//   ?status=pending          → Filter by status
//   ?riskLevel=high          → Filter by risk level
//   ?page=1&limit=10         → Pagination
// ─────────────────────────────────────────────────────────────────
exports.getAllReports = asyncHandler(async (req, res) => {
  const { status, riskLevel, page, limit } = req.query;

  const result = await fraudService.getReports({
    status,
    riskLevel,
    page,
    limit,
  });

  res.status(200).json({
    success: true,
    count: result.reports.length,
    total: result.total,
    page: result.page,
    totalPages: result.totalPages,
    reports: result.reports,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get a single fraud report by its ID
// @route   GET /api/fraud-reports/:id
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getReportById = asyncHandler(async (req, res) => {
  const report = await FraudReport.findById(req.params.id)
    .populate("property", "title city price status owner images propertyType listingType")
    .populate("owner", "name email phone createdAt")
    .populate("reviewedBy", "name email")
    .populate("reviewHistory.reviewedBy", "name email");

  if (!report) {
    throw new ApiError("Fraud report not found", 404);
  }

  res.status(200).json({
    success: true,
    report,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Update fraud report status (admin review)
// @route   PUT /api/fraud-reports/:id/status
// @access  Private (Admin)
//
// Body: { status, reviewNotes }
// ─────────────────────────────────────────────────────────────────
exports.updateReportStatus = asyncHandler(async (req, res) => {
  const { status, reviewNotes } = req.body;

  // Validate status
  const validStatuses = Object.values(FRAUD_STATUSES);
  if (!status || !validStatuses.includes(status)) {
    throw new ApiError(
      `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      400
    );
  }

  // Require notes for confirmed and action_taken statuses
  if (
    [FRAUD_STATUSES.CONFIRMED, FRAUD_STATUSES.ACTION_TAKEN].includes(status) &&
    !reviewNotes
  ) {
    throw new ApiError("Review notes are required when confirming fraud or taking action", 400);
  }

  const report = await fraudService.updateReportStatus(req.params.id, {
    status,
    reviewNotes,
    adminId: req.user._id,
  });

  if (!report) {
    throw new ApiError("Fraud report not found", 404);
  }

  // Create admin audit log
  await createAdminLog({
    adminId: req.user._id,
    action: `FRAUD_REPORT_${status.toUpperCase()}`,
    targetType: "FraudReport",
    targetId: report._id,
    metadata: { status, reviewNotes },
  });

  res.status(200).json({
    success: true,
    message: `Fraud report status updated to ${status}`,
    report,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Trigger fraud analysis for a property
// @route   POST /api/fraud-reports/analyze/:propertyId
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.analyzeProperty = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.propertyId);

  if (!property) {
    throw new ApiError("Property not found", 404);
  }

  const report = await analyzeProperty(property._id, property.owner);

  // Re-fetch with populated fields
  const populatedReport = await FraudReport.findById(report._id)
    .populate("property", "title city price status images")
    .populate("owner", "name email");

  await createAdminLog({
    adminId: req.user._id,
    action: "FRAUD_ANALYSIS_TRIGGERED",
    targetType: "FraudReport",
    targetId: report._id,
    metadata: { propertyId: property._id, fraudScore: report.fraudScore },
  });

  res.status(200).json({
    success: true,
    message: "Fraud analysis completed",
    report: populatedReport,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get fraud report summary stats (for admin dashboard)
// @route   GET /api/fraud-reports/stats
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getStats = asyncHandler(async (req, res) => {
  const [
    totalReports,
    pendingReports,
    underReviewReports,
    confirmedReports,
    dismissedReports,
    actionTakenReports,
    highRiskCount,
    criticalRiskCount,
  ] = await Promise.all([
    FraudReport.countDocuments(),
    FraudReport.countDocuments({ status: FRAUD_STATUSES.PENDING }),
    FraudReport.countDocuments({ status: FRAUD_STATUSES.UNDER_REVIEW }),
    FraudReport.countDocuments({ status: FRAUD_STATUSES.CONFIRMED }),
    FraudReport.countDocuments({ status: FRAUD_STATUSES.DISMISSED }),
    FraudReport.countDocuments({ status: FRAUD_STATUSES.ACTION_TAKEN }),
    FraudReport.countDocuments({ riskLevel: "high" }),
    FraudReport.countDocuments({ riskLevel: "critical" }),
  ]);

  res.status(200).json({
    success: true,
    stats: {
      totalReports,
      pendingReports,
      underReviewReports,
      confirmedReports,
      dismissedReports,
      actionTakenReports,
      highRiskCount,
      criticalRiskCount,
    },
  });
});
