const Verification = require("../models/Verification");
const Property = require("../models/Property");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// ─────────────────────────────────────────────────────────────────
// @desc    Get verifications for Admin (can filter by status)
// @route   GET /api/admin/verifications
// @access  Private (Admin only)
// ─────────────────────────────────────────────────────────────────
exports.getPendingVerifications = asyncHandler(async (req, res) => {
  const query = {};
  if (req.query.status) {
    if (req.query.status === "pending") {
      query.status = { $in: ["submitted", "under_review", "needs_changes"] };
    } else {
      query.status = req.query.status;
    }
  }

  const verifications = await Verification.find(query)
    .populate("property", "title city state price propertyType isActive isDeleted")
    .populate("owner", "name email phone")
    .sort({ submittedAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    count: verifications.length,
    verifications,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Update verification status (approve, reject, needs_changes)
// @route   PUT /api/verifications/admin/:id/status
// @access  Private (Admin only)
// ─────────────────────────────────────────────────────────────────
exports.updateVerificationStatus = asyncHandler(async (req, res) => {
  const { status, remarks } = req.body;

  if (!["under_review", "needs_changes", "approved", "rejected"].includes(status)) {
    throw new ApiError("Invalid status", 400);
  }

  if ((status === "needs_changes" || status === "rejected") && !remarks) {
    throw new ApiError("Remarks are required when requesting changes or rejecting", 400);
  }

  const verification = await Verification.findById(req.params.id);

  if (!verification) {
    throw new ApiError("Verification not found", 404);
  }

  // Update verification document
  verification.status = status;
  verification.adminRemarks = remarks || "";
  verification.reviewedAt = Date.now();
  verification.reviewedBy = req.user.id;

  // Add to history
  verification.verificationHistory.push({
    status,
    remarks: remarks || "",
    reviewedAt: Date.now(),
    reviewedBy: req.user.id,
  });

  await verification.save();

  // Create audit log
  const { createAdminLog } = require("../utils/adminLogger");
  await createAdminLog({
    adminId: req.user._id,
    action: `VERIFICATION_${status.toUpperCase()}`,
    targetType: "Verification",
    targetId: verification._id,
    metadata: { remarks }
  });

  // If approved, update the Property model
  if (status === "approved") {
    const property = await Property.findById(verification.property);
    property.verificationLevel = "document_verified";
    property.verifiedAt = Date.now();
    property.verificationScore = Math.min((property.verificationScore || 0) + 40, 100);
    await property.save();
  }

  // Generate Notification for the Property Owner
  let notifTitle = "Verification Update";
  let notifMessage = `Your verification request has been updated to ${status}.`;

  if (status === "approved") {
    notifTitle = "Property Verified!";
    notifMessage = "Congratulations! Your property documents have been verified.";
  } else if (status === "needs_changes") {
    notifTitle = "Verification Needs Changes";
    notifMessage = `Admin requested changes: ${remarks}. Please resubmit.`;
  } else if (status === "rejected") {
    notifTitle = "Verification Rejected";
    notifMessage = `Your verification was rejected. Reason: ${remarks}`;
  }

  let notifType = "system";
  if (status === "approved") {
    notifType = "verification_approved";
  } else if (status === "needs_changes") {
    notifType = "verification_needs_changes";
  } else if (status === "rejected") {
    notifType = "verification_rejected";
  }

  await Notification.create({
    user: verification.owner,
    type: notifType,
    title: notifTitle,
    message: notifMessage,
    isRead: false,
  });

  res.status(200).json({
    success: true,
    verification,
  });
});
