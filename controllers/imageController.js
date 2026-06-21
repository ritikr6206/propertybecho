const Property = require("../models/Property");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const {
  uploadToCloudinary,
  deleteFromCloudinary,
} = require("../config/cloudinary");

// ─────────────────────────────────────────────────────────────────
// @desc    Upload images to a property (Cloudinary)
// @route   PUT /api/properties/:id/images
// @access  Private (Owner only)
// ─────────────────────────────────────────────────────────────────
exports.uploadImages = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.id);

  if (!property) {
    throw new ApiError(`Property not found with id: ${req.params.id}`, 404);
  }

  // ── Ownership Check ──
  if (property.owner.toString() !== req.user.id && req.user.role !== "admin") {
    throw new ApiError(
      "You are not authorized to upload images for this property.",
      403
    );
  }

  if (!req.files || req.files.length === 0) {
    throw new ApiError("Please upload at least one image", 400);
  }

  // Check total image limit (existing + new <= 10)
  const totalAfterUpload = property.images.length + req.files.length;
  if (totalAfterUpload > 10) {
    throw new ApiError(
      `Cannot upload ${req.files.length} image(s). Property already has ${property.images.length} image(s). Maximum is 10.`,
      400
    );
  }

  // Upload each file to Cloudinary
  const uploadPromises = req.files.map((file) =>
    uploadToCloudinary(file.buffer, "real-estate/properties")
  );

  const uploadResults = await Promise.all(uploadPromises);

  // Build image objects
  const newImages = uploadResults.map((result, index) => ({
    url: result.url,
    publicId: result.publicId,
    isCover: property.images.length === 0 && index === 0, // First ever image = cover
  }));

  property.images.push(...newImages);
  await property.save();

  await property.populate("owner", "name email phone avatar");

  res.status(200).json({
    success: true,
    message: `${newImages.length} image(s) uploaded successfully`,
    imagesCount: property.images.length,
    newImages,
    property,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Delete a specific image from a property
// @route   DELETE /api/properties/:id/images/:imageId
// @access  Private (Owner only)
// ─────────────────────────────────────────────────────────────────
exports.deleteImage = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.id);

  if (!property) {
    throw new ApiError(`Property not found with id: ${req.params.id}`, 404);
  }

  // ── Ownership Check ──
  if (property.owner.toString() !== req.user.id && req.user.role !== "admin") {
    throw new ApiError(
      "You are not authorized to delete images from this property.",
      403
    );
  }

  // Find the image subdocument
  const image = property.images.id(req.params.imageId);
  if (!image) {
    throw new ApiError(`Image not found with id: ${req.params.imageId}`, 404);
  }

  const wasCover = image.isCover;
  const publicId = image.publicId;

  // Delete from Cloudinary
  await deleteFromCloudinary(publicId);

  // Remove from MongoDB using pull
  property.images.pull({ _id: req.params.imageId });

  // If deleted image was the cover, make the first remaining image the cover
  if (wasCover && property.images.length > 0) {
    property.images[0].isCover = true;
  }

  await property.save();
  await property.populate("owner", "name email phone avatar");

  res.status(200).json({
    success: true,
    message: "Image deleted successfully",
    imagesCount: property.images.length,
    property,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Set a specific image as cover image
// @route   PUT /api/properties/:id/cover-image/:imageId
// @access  Private (Owner only)
// ─────────────────────────────────────────────────────────────────
exports.setCoverImage = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.id);

  if (!property) {
    throw new ApiError(`Property not found with id: ${req.params.id}`, 404);
  }

  // ── Ownership Check ──
  if (property.owner.toString() !== req.user.id && req.user.role !== "admin") {
    throw new ApiError(
      "You are not authorized to change the cover image for this property.",
      403
    );
  }

  // Find the target image
  const targetImage = property.images.id(req.params.imageId);
  if (!targetImage) {
    throw new ApiError(`Image not found with id: ${req.params.imageId}`, 404);
  }

  // Unset all covers, then set the target
  property.images.forEach((img) => {
    img.isCover = false;
  });
  targetImage.isCover = true;

  await property.save();
  await property.populate("owner", "name email phone avatar");

  res.status(200).json({
    success: true,
    message: "Cover image updated successfully",
    coverImage: {
      _id: targetImage._id,
      url: targetImage.url,
    },
    property,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get all images for a property
// @route   GET /api/properties/:id/images
// @access  Public
// ─────────────────────────────────────────────────────────────────
exports.getPropertyImages = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.id).select("images title");

  if (!property) {
    throw new ApiError(`Property not found with id: ${req.params.id}`, 404);
  }

  // Find cover image
  const coverImage = property.images.find((img) => img.isCover) || property.images[0] || null;

  res.status(200).json({
    success: true,
    count: property.images.length,
    coverImage,
    images: property.images,
  });
});
