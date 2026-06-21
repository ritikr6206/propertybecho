const Favorite = require("../models/Favorite");
const Property = require("../models/Property");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// @desc    Add property to favorites
// @route   POST /api/favorites/:propertyId
// @access  Private
const addFavorite = asyncHandler(async (req, res) => {
  const { propertyId } = req.params;

  // Verify property exists
  const property = await Property.findById(propertyId);
  if (!property) {
    throw new ApiError(`Property not found with id: ${propertyId}`, 404);
  }

  // Check if already favorited
  const existingFavorite = await Favorite.findOne({
    user: req.user._id,
    property: propertyId,
  });

  if (existingFavorite) {
    throw new ApiError("Property is already in your favorites", 400);
  }

  // Create favorite
  const favorite = await Favorite.create({
    user: req.user._id,
    property: propertyId,
  });

  res.status(201).json({
    success: true,
    data: favorite,
    message: "Property added to favorites",
  });
});

// @desc    Remove property from favorites
// @route   DELETE /api/favorites/:propertyId
// @access  Private
const removeFavorite = asyncHandler(async (req, res) => {
  const { propertyId } = req.params;

  const favorite = await Favorite.findOneAndDelete({
    user: req.user._id,
    property: propertyId,
  });

  if (!favorite) {
    throw new ApiError("Property not found in your favorites", 404);
  }

  res.status(200).json({
    success: true,
    data: {},
    message: "Property removed from favorites",
  });
});

// @desc    Get user's favorite properties
// @route   GET /api/favorites
// @access  Private
const getMyFavorites = asyncHandler(async (req, res) => {
  const favorites = await Favorite.find({ user: req.user._id })
    .populate({
      path: "property",
      match: { isDeleted: false, isActive: true }, // Don't return soft-deleted or inactive properties
      select: "-__v -isDeleted",
    })
    .sort("-createdAt");

  // Filter out favorites where the property was deleted (population returns null)
  const validFavorites = favorites.filter((fav) => fav.property !== null);

  // Extract the property objects for a cleaner response
  const properties = validFavorites.map((fav) => fav.property);

  res.status(200).json({
    success: true,
    count: properties.length,
    properties: properties,
    // also return raw favorites data if frontend needs the favorite _id or createdAt
    favoritesData: validFavorites
  });
});

module.exports = {
  addFavorite,
  removeFavorite,
  getMyFavorites,
};
