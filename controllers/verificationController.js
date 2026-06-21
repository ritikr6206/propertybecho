const Verification = require("../models/Verification");
const Property = require("../models/Property");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { uploadDocumentToCloudinary } = require("../config/cloudinary");

// ─────────────────────────────────────────────────────────────────
// @desc    Submit or resubmit a property verification request
// @route   POST /api/verifications
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.submitVerification = asyncHandler(async (req, res) => {
  const { propertyId, documentType } = req.body;

  if (!propertyId || !documentType) {
    throw new ApiError("Property ID and document type are required", 400);
  }

  const property = await Property.findById(propertyId);
  if (!property) {
    throw new ApiError("Property not found", 404);
  }

  if (property.owner.toString() !== req.user.id) {
    throw new ApiError("Not authorized to verify this property", 403);
  }

  if (!req.files || req.files.length === 0) {
    throw new ApiError("Please upload at least one document", 400);
  }

  // Upload files to Cloudinary
  const uploadedDocs = [];
  const folder = `verifications/${propertyId}`;

  for (const file of req.files) {
    const result = await uploadDocumentToCloudinary(file.buffer, folder, file.mimetype);
    uploadedDocs.push({
      documentType,
      url: result.url,
      publicId: result.publicId,
    });
  }

  // Check if a verification already exists
  let verification = await Verification.findOne({ property: propertyId, owner: req.user.id });

  if (!verification) {
    verification = await Verification.create({
      property: propertyId,
      owner: req.user.id,
      documents: uploadedDocs,
      status: "submitted",
      submittedAt: Date.now(),
      verificationHistory: [
        {
          status: "submitted",
          remarks: "Initial submission",
        },
      ],
    });
  } else {
    // If it exists, append documents and update status
    verification.documents.push(...uploadedDocs);
    verification.status = "submitted";
    verification.submittedAt = Date.now();
    verification.verificationHistory.push({
      status: "submitted",
      remarks: "Resubmitted documents",
    });
    await verification.save();
  }

  // Notify Admins (For simplicity, we create a generic system notification or if there's a specific admin role, we'd notify them. 
  // If no admin user is easily queryable, we can just leave it for the admin dashboard. 
  // Let's create a system notification)
  await Notification.create({
    user: req.user.id, // For the user to see they submitted it
    type: "verification_submitted",
    title: "Verification Submitted",
    message: `Your verification request for ${property.title} has been submitted successfully.`,
    isRead: false,
  });

  res.status(201).json({
    success: true,
    verification,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get logged in user's verifications
// @route   GET /api/verifications/my
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.getMyVerifications = asyncHandler(async (req, res) => {
  const verifications = await Verification.find({ owner: req.user.id })
    .populate("property", "title city state isFeatured")
    .sort({ updatedAt: -1 });

  res.status(200).json({
    success: true,
    count: verifications.length,
    verifications,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get verification for a specific property
// @route   GET /api/verifications/property/:propertyId
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.getPropertyVerification = asyncHandler(async (req, res) => {
  const verification = await Verification.findOne({
    property: req.params.propertyId,
  }).populate("property", "title owner");

  if (!verification) {
    throw new ApiError("Verification not found", 404);
  }

  // Strict Privacy: Only the owner (or an admin) can view this
  if (
    verification.owner.toString() !== req.user.id &&
    req.user.role !== "admin"
  ) {
    throw new ApiError("Not authorized to view these documents", 403);
  }

  res.status(200).json({
    success: true,
    verification,
  });
});
