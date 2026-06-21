const Property = require("../models/Property");
const ApiError = require("../utils/ApiError");

// @desc    Get nearby properties
// @route   GET /api/location/nearby
// @access  Public
exports.getNearbyProperties = async (req, res, next) => {
  try {
    const { lat, lng, radius = 10, limit = 20, propertyType, listingType } = req.query;

    if (!lat || !lng) {
      throw new ApiError("Latitude and longitude are required", 400);
    }

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    const maxRadius = Math.min(parseFloat(radius), 50); // Cap at 50km

    // Validate coordinates
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new ApiError("Invalid coordinates", 400);
    }

    const query = {
      location: {
        $nearSphere: {
          $geometry: {
            type: "Point",
            coordinates: [longitude, latitude],
          },
          $maxDistance: maxRadius * 1000, // Convert km to meters
        },
      },
      // Only include properties that have been pinned (non-zero coordinates)
      "location.type": "Point",
      status: { $in: ["available", "under_offer"] },
      isDeleted: { $ne: true },
    };

    if (propertyType) query.propertyType = propertyType;
    if (listingType) query.listingType = listingType;

    const properties = await Property.find(query)
      .limit(parseInt(limit))
      .populate("owner", "name email avatar")
      .select("title price address city state pincode location propertyType listingType bedrooms bathrooms area images");

    // Calculate distance for each property
    const propertiesWithDistance = properties.map(prop => {
      const propObj = prop.toObject();
      const [propLng, propLat] = prop.location.coordinates;
      propObj.distance = calculateDistance(latitude, longitude, propLat, propLng);
      return propObj;
    });

    res.status(200).json({
      success: true,
      count: propertiesWithDistance.length,
      data: propertiesWithDistance,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get properties within map bounds
// @route   GET /api/location/bounds
// @access  Public
exports.getPropertiesInBounds = async (req, res, next) => {
  try {
    const { swLat, swLng, neLat, neLng, propertyType, listingType, limit = 50 } = req.query;

    if (!swLat || !swLng || !neLat || !neLng) {
      throw new ApiError("Map bounds are required (swLat, swLng, neLat, neLng)", 400);
    }

    const query = {
      location: {
        $geoWithin: {
          $box: [
            [parseFloat(swLng), parseFloat(swLat)],
            [parseFloat(neLng), parseFloat(neLat)],
          ],
        },
      },
      // Only include properties that have been pinned (non-zero coordinates)
      "location.type": "Point",
      status: { $in: ["available", "under_offer"] },
      isDeleted: { $ne: true },
    };

    if (propertyType) query.propertyType = propertyType;
    if (listingType) query.listingType = listingType;

    const properties = await Property.find(query)
      .limit(parseInt(limit))
      .populate("owner", "name email avatar")
      .select("title price address city state pincode location propertyType listingType bedrooms bathrooms area images");

    res.status(200).json({
      success: true,
      count: properties.length,
      data: properties,
    });
  } catch (error) {
    next(error);
  }
};

// Haversine formula to calculate distance between two coordinates in km
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10; // Round to 1 decimal
}

function toRad(deg) {
  return deg * (Math.PI / 180);
}
