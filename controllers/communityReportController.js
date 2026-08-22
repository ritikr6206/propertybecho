const CommunityReport = require("../models/CommunityReport");
const Property = require("../models/Property");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { analyzeProperty } = require("../services/fraudScoreService");

// ─────────────────────────────────────────────────────────────────
// @desc    Submit a community report for a property
// @route   POST /api/community-reports/:propertyId
// @access  Private (authenticated users)
// ─────────────────────────────────────────────────────────────────
exports.submitReport = asyncHandler(async (req, res) => {
  const { propertyId } = req.params;
  const { reason, description } = req.body;

  // Validate property exists
  const property = await Property.findById(propertyId);
  if (!property) {
    throw new ApiError("Property not found", 404);
  }

  // Prevent self-reporting
  if (property.owner.toString() === req.user.id) {
    throw new ApiError("You cannot report your own property", 400);
  }

  // Check for duplicate (unique index will also catch this, but better UX)
  const existing = await CommunityReport.findOne({
    property: propertyId,
    reporter: req.user.id,
  });
  if (existing) {
    throw new ApiError("You have already reported this property", 409);
  }

  const report = await CommunityReport.create({
    property: propertyId,
    reporter: req.user.id,
    reason,
    description: description || "",
  });

  // Fire-and-forget: re-run fraud analysis with updated report count
  setImmediate(() => {
    analyzeProperty(propertyId, property.owner)
      .then((r) =>
        console.log(
          `[CommunityReport] Re-analyzed propertyId=${propertyId} score=${r.fraudScore} risk=${r.riskLevel}`
        )
      )
      .catch((err) =>
        console.error(
          `[CommunityReport] Re-analysis failed for propertyId=${propertyId}:`,
          err.message
        )
      );
  });

  res.status(201).json({
    success: true,
    message: "Report submitted successfully. Thank you for helping keep our platform safe.",
    report,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get all community reports for a property
// @route   GET /api/community-reports/property/:propertyId
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getReportsByProperty = asyncHandler(async (req, res) => {
  const reports = await CommunityReport.find({
    property: req.params.propertyId,
  })
    .populate("reporter", "name email avatar")
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: reports.length,
    reports,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get current user's submitted reports
// @route   GET /api/community-reports/my
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.getMyReports = asyncHandler(async (req, res) => {
  const reports = await CommunityReport.find({
    reporter: req.user.id,
  })
    .populate("property", "title city price images propertyType")
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: reports.length,
    reports,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Check if current user has already reported a property
// @route   GET /api/community-reports/check/:propertyId
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.checkIfReported = asyncHandler(async (req, res) => {
  const existing = await CommunityReport.findOne({
    property: req.params.propertyId,
    reporter: req.user.id,
  }).lean();

  res.status(200).json({
    success: true,
    hasReported: !!existing,
    report: existing || null,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get community report stats for a property (for admin)
// @route   GET /api/community-reports/stats/:propertyId
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getReportStats = asyncHandler(async (req, res) => {
  const [total, byReason] = await Promise.all([
    CommunityReport.countDocuments({ property: req.params.propertyId }),
    CommunityReport.aggregate([
      { $match: { property: require("mongoose").Types.ObjectId.createFromHexString(req.params.propertyId) } },
      { $group: { _id: "$reason", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  res.status(200).json({
    success: true,
    stats: {
      totalReports: total,
      byReason: byReason.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {}),
    },
  });
});
