const Property = require("../models/Property");
const RentalApplication = require("../models/RentalApplication");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { analyzeProperty } = require("../services/fraudScoreService");

// ── Fire-and-forget fraud analysis (never blocks the response) ──
const triggerFraudAnalysis = (propertyId, ownerId, action) => {
  setImmediate(() => {
    analyzeProperty(propertyId, ownerId)
      .then((report) => {
        console.log(
          `[FraudDetection] ${action}: propertyId=${propertyId} score=${report.fraudScore} risk=${report.riskLevel}`
        );
      })
      .catch((err) => {
        console.error(
          `[FraudDetection] ${action} failed for propertyId=${propertyId}:`,
          err.message
        );
      });
  });
};

// ─────────────────────────────────────────────────────────────────
// @desc    Create a new property listing
// @route   POST /api/properties
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.createProperty = asyncHandler(async (req, res) => {
  req.body.owner = req.user.id;

  // Construct GeoJSON location if coordinates are provided
  if (req.body.latitude && req.body.longitude) {
    req.body.location = {
      type: "Point",
      coordinates: [parseFloat(req.body.longitude), parseFloat(req.body.latitude)],
    };
  }

  const property = await Property.create(req.body);
  await property.populate("owner", "name email phone avatar");

  res.status(201).json({
    success: true,
    message: "Property listed successfully",
    property,
  });

  // ── Async fraud analysis (fire-and-forget, never blocks) ──
  triggerFraudAnalysis(property._id, req.user.id, "PROPERTY_CREATED");
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get all properties (with filters, pagination, sorting)
// @route   GET /api/properties
// @access  Public
//
// Query params:
//   ?propertyType=flat&listingType=sale     → Filter
//   ?city=Mumbai&state=Maharashtra          → Location filter
//   ?minPrice=500000&maxPrice=5000000       → Price range
//   ?status=active                          → Status filter
//   ?search=sea+view                        → Text search in title
//   ?sort=price,-createdAt                  → Sort (- for desc)
//   ?page=1&limit=10                        → Pagination
// ─────────────────────────────────────────────────────────────────
exports.getAllProperties = asyncHandler(async (req, res) => {
  const {
    propertyType,
    listingType,
    city,
    state,
    minPrice,
    maxPrice,
    status,
    search,
    bedrooms,
    sort,
    page = 1,
    limit = 10,
  } = req.query;

  // ── Build Filter Object ──
  const filter = { isActive: true };

  if (propertyType) filter.propertyType = propertyType;
  if (listingType) filter.listingType = listingType;
  if (city) filter.city = { $regex: city, $options: "i" };
  if (state) filter.state = { $regex: state, $options: "i" };
  if (status) filter.status = status;
  if (bedrooms) filter.bedrooms = { $gte: parseInt(bedrooms) };

  // Price range filter
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = parseInt(minPrice);
    if (maxPrice) filter.price.$lte = parseInt(maxPrice);
  }

  // Text search in title and description
  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
    ];
  }

  // ── Pagination ──
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  // ── Sort ──
  let sortObj = { createdAt: -1 }; // Default: newest first
  if (sort) {
    sortObj = {};
    sort.split(",").forEach((field) => {
      if (field.startsWith("-")) {
        sortObj[field.substring(1)] = -1;
      } else {
        sortObj[field] = 1;
      }
    });
  }

  // ── Execute Query ──
  const total = await Property.countDocuments(filter);
  const properties = await Property.find(filter)
    .populate("owner", "name email phone avatar")
    .sort(sortObj)
    .skip(skip)
    .limit(limitNum);

  res.status(200).json({
    success: true,
    count: properties.length,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
    properties,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get single property by ID
// @route   GET /api/properties/:id
// @access  Public
// ─────────────────────────────────────────────────────────────────
exports.getPropertyById = asyncHandler(async (req, res) => {
  const property = await Property.findOne({ _id: req.params.id, isDeleted: { $ne: true } }).populate(
    "owner",
    "name email phone"
  );

  if (!property) {
    throw new ApiError(`Property not found with id: ${req.params.id}`, 404);
  }

  res.status(200).json({
    success: true,
    property,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Update property
// @route   PUT /api/properties/:id
// @access  Private (Owner only)
// ─────────────────────────────────────────────────────────────────
exports.updateProperty = asyncHandler(async (req, res) => {
  let property = await Property.findById(req.params.id);

  if (!property) {
    throw new ApiError(`Property not found with id: ${req.params.id}`, 404);
  }

  // ── Ownership Check ──
  if (property.owner.toString() !== req.user.id && req.user.role !== "admin") {
    throw new ApiError(
      "You are not authorized to update this property. Only the owner can edit.",
      403
    );
  }

  // Prevent changing the owner field
  delete req.body.owner;

  // Update the property using save() for validation
  const allowedFields = [
    "title",
    "description",
    "propertyType",
    "listingType",
    "price",
    "area",
    "areaUnit",
    "address",
    "city",
    "state",
    "pincode",
    "location",
    "bedrooms",
    "bathrooms",
    "balconies",
    "images",
    "status",
    "furnishing",
    "amenities",
    "isFeatured",
  ];

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      property[field] = req.body[field];
    }
  });

  await property.save();
  await property.populate("owner", "name email phone avatar");

  res.status(200).json({
    success: true,
    message: "Property updated successfully",
    property,
  });

  // ── Async fraud analysis (fire-and-forget, never blocks) ──
  triggerFraudAnalysis(property._id, property.owner.toString(), "PROPERTY_UPDATED");
});

// ─────────────────────────────────────────────────────────────────
// @desc    Delete property
// @route   DELETE /api/properties/:id
// @access  Private (Owner only)
// ─────────────────────────────────────────────────────────────────
exports.deleteProperty = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.id);

  if (!property) {
    throw new ApiError(`Property not found with id: ${req.params.id}`, 404);
  }

  // ── Ownership Check ──
  if (property.owner.toString() !== req.user.id && req.user.role !== "admin") {
    throw new ApiError(
      "You are not authorized to delete this property. Only the owner can delete.",
      403
    );
  }

  // Soft Delete: Set isActive to false and mark as deleted
  property.isDeleted = true;
  property.deletedAt = new Date();
  property.isActive = false;
  await property.save();

  res.status(200).json({
    success: true,
    message: "Property deleted successfully (soft delete)",
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Restore soft-deleted property
// @route   PUT /api/properties/:id/restore
// @access  Private (Owner or Admin)
// ─────────────────────────────────────────────────────────────────
exports.restoreProperty = asyncHandler(async (req, res) => {
  // Explicitly include soft-deleted properties in the query
  const property = await Property.findOne({
    _id: req.params.id,
    isDeleted: true,
  });

  if (!property) {
    throw new ApiError(
      `Deleted property not found with id: ${req.params.id}`,
      404
    );
  }

  // ── Ownership Check ──
  if (property.owner.toString() !== req.user.id && req.user.role !== "admin") {
    throw new ApiError(
      "You are not authorized to restore this property.",
      403
    );
  }

  property.isDeleted = false;
  property.deletedAt = null;
  property.isActive = true;
  await property.save();

  await property.populate("owner", "name email phone avatar");

  res.status(200).json({
    success: true,
    message: "Property restored successfully",
    property,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get properties created by the logged-in user
// @route   GET /api/properties/my-properties
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.getMyProperties = asyncHandler(async (req, res) => {
  const { status, sort, page = 1, limit = 10 } = req.query;

  const filter = { owner: req.user.id };
  if (status) filter.status = status;

  // ── Pagination ──
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  // ── Sort ──
  let sortObj = { createdAt: -1 };
  if (sort) {
    sortObj = {};
    sort.split(",").forEach((field) => {
      if (field.startsWith("-")) {
        sortObj[field.substring(1)] = -1;
      } else {
        sortObj[field] = 1;
      }
    });
  }

  const total = await Property.countDocuments(filter);
  const properties = await Property.find(filter)
    .populate("owner", "name email phone avatar")
    .sort(sortObj)
    .skip(skip)
    .limit(limitNum);

  // Fetch rental application stats for these properties
  const propertyIds = properties.map((p) => p._id);
  const stats = await RentalApplication.aggregate([
    {
      $match: {
        property: { $in: propertyIds },
      },
    },
    {
      $group: {
        _id: "$property",
        totalApplications: { $sum: 1 },
        pendingApplications: {
          $sum: {
            $cond: [{ $in: ["$status", ["pending", "submitted", "under_review"]] }, 1, 0],
          },
        },
        approvedApplications: {
          $sum: {
            $cond: [{ $eq: ["$status", "approved"] }, 1, 0],
          },
        },
        rejectedApplications: {
          $sum: {
            $cond: [{ $eq: ["$status", "rejected"] }, 1, 0],
          },
        },
      },
    },
  ]);

  // Map stats to properties
  const propertiesWithStats = properties.map((property) => {
    const propStats = stats.find((s) => s._id.equals(property._id));
    return {
      ...property.toObject(),
      applicationStats: propStats || {
        totalApplications: 0,
        pendingApplications: 0,
        approvedApplications: 0,
        rejectedApplications: 0,
      },
    };
  });

  res.status(200).json({
    success: true,
    count: properties.length,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
    properties: propertiesWithStats,
  });
});
