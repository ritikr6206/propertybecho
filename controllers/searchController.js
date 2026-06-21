const Property = require("../models/Property");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// ─── Shared populate fields ──────────────────────────────────────
const OWNER_FIELDS = "name phone avatar";

// ─────────────────────────────────────────────────────────────────
// @desc    Advanced property search with full-text + filters
// @route   GET /api/properties/search
// @access  Public
//
// Query params:
//   q=sea view flat            → full-text search
//   propertyType=flat
//   listingType=sale
//   city=Mumbai
//   state=Maharashtra
//   minPrice=500000
//   maxPrice=5000000
//   minBedrooms=2
//   maxBedrooms=4
//   minBathrooms=1
//   furnishing=fully-furnished
//   status=active
//   sort=newest|oldest|price_asc|price_desc|popular
//   page=1&limit=12
// ─────────────────────────────────────────────────────────────────
exports.searchProperties = asyncHandler(async (req, res) => {
  const {
    q,
    propertyType,
    listingType,
    city,
    state,
    minPrice,
    maxPrice,
    minBedrooms,
    maxBedrooms,
    minBathrooms,
    furnishing,
    status = "available",
    sort = "newest",
    page = 1,
    limit = 12,
  } = req.query;

  // ── Build Filter ──
  const filter = { status, isActive: true };

  if (propertyType) filter.propertyType = propertyType;
  if (listingType) filter.listingType = listingType;
  if (furnishing) filter.furnishing = furnishing;

  // Location — case-insensitive regex
  if (city) filter.city = { $regex: city, $options: "i" };
  if (state) filter.state = { $regex: state, $options: "i" };

  // Price range
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }

  // Bedrooms range
  if (minBedrooms || maxBedrooms) {
    filter.bedrooms = {};
    if (minBedrooms) filter.bedrooms.$gte = Number(minBedrooms);
    if (maxBedrooms) filter.bedrooms.$lte = Number(maxBedrooms);
  }

  // Bathrooms min
  if (minBathrooms) filter.bathrooms = { $gte: Number(minBathrooms) };

  // ── Full-Text Search ──
  let query;
  if (q && q.trim()) {
    // Use MongoDB $text search when a keyword is provided
    filter.$text = { $search: q.trim() };
    query = Property.find(filter, { score: { $meta: "textScore" } });
  } else {
    query = Property.find(filter);
  }

  // ── Sort ──
  let sortObj;
  switch (sort) {
    case "oldest":
      sortObj = { createdAt: 1 };
      break;
    case "price_asc":
      sortObj = { price: 1 };
      break;
    case "price_desc":
      sortObj = { price: -1 };
      break;
    case "popular":
      sortObj = { views: -1 };
      break;
    case "newest":
    default:
      sortObj = { createdAt: -1 };
  }

  // When doing text search, boost by relevance score first, then apply sort
  if (q && q.trim()) {
    sortObj = { score: { $meta: "textScore" }, ...sortObj };
  }

  // ── Pagination ──
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit))); // cap at 50
  const skip = (pageNum - 1) * limitNum;

  // ── Execute ──
  const [properties, total] = await Promise.all([
    query
      .populate("owner", OWNER_FIELDS)
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Property.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    query: q || null,
    filters: { propertyType, listingType, city, state, minPrice, maxPrice, minBedrooms, maxBedrooms, furnishing, status },
    sort,
    count: properties.length,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum),
    hasNextPage: pageNum < Math.ceil(total / limitNum),
    hasPrevPage: pageNum > 1,
    properties,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get recently added active properties
// @route   GET /api/properties/recent
// @access  Public
//
// Query: ?limit=8&propertyType=flat&listingType=sale
// ─────────────────────────────────────────────────────────────────
exports.getRecentProperties = asyncHandler(async (req, res) => {
  const { limit = 8, propertyType, listingType, city } = req.query;

  const parsedLimit = parseInt(limit, 10);
  const limitNum = isNaN(parsedLimit) ? 8 : Math.min(20, Math.max(1, parsedLimit));

  const filter = { status: "available", isActive: true };
  if (propertyType) filter.propertyType = propertyType;
  if (listingType) filter.listingType = listingType;
  if (city) filter.city = { $regex: city, $options: "i" };

  const properties = await Property.find(filter)
    .populate("owner", OWNER_FIELDS)
    .sort({ createdAt: -1 })
    .limit(limitNum)
    .lean();

  res.status(200).json({
    success: true,
    count: properties.length,
    properties,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get featured (promoted) properties
// @route   GET /api/properties/featured
// @access  Public
//
// Query: ?limit=6&propertyType=flat&listingType=sale
// ─────────────────────────────────────────────────────────────────
exports.getFeaturedProperties = asyncHandler(async (req, res) => {
  const { limit = 6, propertyType, listingType, city } = req.query;

  const parsedLimit = parseInt(limit, 10);
  const limitNum = isNaN(parsedLimit) ? 6 : Math.min(20, Math.max(1, parsedLimit));

  const filter = { isFeatured: true, status: "available", isActive: true };
  if (propertyType) filter.propertyType = propertyType;
  if (listingType) filter.listingType = listingType;
  if (city) filter.city = { $regex: city, $options: "i" };

  const properties = await Property.find(filter)
    .populate("owner", OWNER_FIELDS)
    .sort({ createdAt: -1 })
    .limit(limitNum)
    .lean();

  res.status(200).json({
    success: true,
    count: properties.length,
    properties,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get similar properties (same type & city, similar price)
// @route   GET /api/properties/:id/similar
// @access  Public
//
// Logic:
//   1. Same propertyType + city
//   2. Price within ±50% of current price
//   3. Exclude the current property
//   4. Only active listings
// ─────────────────────────────────────────────────────────────────
exports.getSimilarProperties = asyncHandler(async (req, res) => {
  const { limit = 4 } = req.query;
  const parsedLimit = parseInt(limit, 10);
  const limitNum = isNaN(parsedLimit) ? 4 : Math.min(12, Math.max(1, parsedLimit));

  const property = await Property.findById(req.params.id);
  if (!property) {
    throw new ApiError(`Property not found with id: ${req.params.id}`, 404);
  }

  // Increment view count for the base property
  await Property.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });

  const priceMin = property.price * 0.5;
  const priceMax = property.price * 1.5;

  const similar = await Property.find({
    _id: { $ne: property._id },
    propertyType: property.propertyType,
    city: { $regex: property.city, $options: "i" },
    listingType: property.listingType,
    status: "available",
    isActive: true,
    price: { $gte: priceMin, $lte: priceMax },
  })
    .populate("owner", OWNER_FIELDS)
    .sort({ isFeatured: -1, createdAt: -1 }) // Featured first, then newest
    .limit(limitNum)
    .lean();

  // If not enough results from same city, fill with same type across any city
  let extraProperties = [];
  if (similar.length < limitNum) {
    const needed = limitNum - similar.length;
    const excludeIds = [property._id, ...similar.map((p) => p._id)];

    extraProperties = await Property.find({
      _id: { $nin: excludeIds },
      propertyType: property.propertyType,
      listingType: property.listingType,
      status: "available",
      isActive: true,
      price: { $gte: priceMin, $lte: priceMax },
    })
      .populate("owner", OWNER_FIELDS)
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(needed)
      .lean();
  }

  const allSimilar = [...similar, ...extraProperties];

  res.status(200).json({
    success: true,
    basedOn: {
      id: property._id,
      propertyType: property.propertyType,
      city: property.city,
      price: property.price,
    },
    count: allSimilar.length,
    properties: allSimilar,
  });
});
