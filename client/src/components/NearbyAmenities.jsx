import React, { useState, useEffect } from 'react';
import {
  Cross,
  GraduationCap,
  Landmark,
  UtensilsCrossed,
  Fuel,
  MapPin,
  Loader2,
  AlertCircle,
} from 'lucide-react';

// Category configuration
const CATEGORIES = [
  { key: 'hospital', label: 'Hospitals', icon: Cross, color: 'text-red-600', bg: 'bg-red-50' },
  { key: 'school', label: 'Schools', icon: GraduationCap, color: 'text-blue-600', bg: 'bg-blue-50' },
  { key: 'bank', label: 'Banks', icon: Landmark, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { key: 'restaurant', label: 'Restaurants', icon: UtensilsCrossed, color: 'text-orange-600', bg: 'bg-orange-50' },
  { key: 'fuel', label: 'Petrol Pumps', icon: Fuel, color: 'text-purple-600', bg: 'bg-purple-50' },
];

const SEARCH_RADIUS = 3000; // meters
const MAX_PER_CATEGORY = 3;

/**
 * Haversine formula to calculate distance between two points on a sphere.
 * Returns distance in kilometers.
 */
const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

const NearbyAmenities = ({ latitude, longitude }) => {
  const [amenities, setAmenities] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Don't render if coordinates are missing or zero
  const hasCoordinates = latitude && longitude && !(latitude === 0 && longitude === 0);

  useEffect(() => {
    if (!hasCoordinates) return;

    const fetchAmenities = async () => {
      setLoading(true);
      setError('');

      const query = `
[out:json];
(
  node["amenity"="hospital"](around:${SEARCH_RADIUS},${latitude},${longitude});
  node["amenity"="school"](around:${SEARCH_RADIUS},${latitude},${longitude});
  node["amenity"="bank"](around:${SEARCH_RADIUS},${latitude},${longitude});
  node["amenity"="restaurant"](around:${SEARCH_RADIUS},${latitude},${longitude});
  node["amenity"="fuel"](around:${SEARCH_RADIUS},${latitude},${longitude});
);
out body;
`.trim();

      try {
        const response = await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
        });

        if (!response.ok) {
          throw new Error(`Overpass API returned status ${response.status}`);
        }

        const data = await response.json();

        // Group results by amenity type and calculate distances
        const grouped = {};

        CATEGORIES.forEach((cat) => {
          grouped[cat.key] = [];
        });

        if (data.elements && Array.isArray(data.elements)) {
          data.elements.forEach((element) => {
            const amenityType = element.tags?.amenity;
            if (!amenityType || !grouped[amenityType]) return;

            const distance = haversineDistance(
              latitude,
              longitude,
              element.lat,
              element.lon
            );

            grouped[amenityType].push({
              id: element.id,
              name: element.tags?.name || `Unnamed ${amenityType}`,
              distance,
              lat: element.lat,
              lon: element.lon,
            });
          });
        }

        // Sort by distance and keep only closest MAX_PER_CATEGORY
        Object.keys(grouped).forEach((key) => {
          grouped[key].sort((a, b) => a.distance - b.distance);
          grouped[key] = grouped[key].slice(0, MAX_PER_CATEGORY);
        });

        setAmenities(grouped);
      } catch (err) {
        console.error('Error fetching nearby amenities:', err);
        setError('Unable to load nearby amenities. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchAmenities();
  }, [latitude, longitude, hasCoordinates]);

  if (!hasCoordinates) {
    return null;
  }

  // Check if there are any amenities to display
  const totalAmenities = Object.values(amenities).reduce(
    (sum, arr) => sum + arr.length,
    0
  );

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-primary-600" />
          <h3 className="text-lg font-bold text-gray-900">Nearby Amenities</h3>
        </div>
        <p className="text-sm text-gray-500 mt-0.5">
          Places within {SEARCH_RADIUS / 1000} km of this property
        </p>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-10 text-gray-400">
            <Loader2 className="h-8 w-8 animate-spin text-primary-500 mb-3" />
            <p className="text-sm font-medium text-gray-500">Searching nearby places...</p>
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="flex items-center gap-3 px-4 py-3 bg-red-50 rounded-xl">
            <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && totalAmenities === 0 && Object.keys(amenities).length > 0 && (
          <div className="text-center py-8 text-gray-400">
            <MapPin className="h-10 w-10 mx-auto mb-2 text-gray-300" />
            <p className="text-sm font-medium text-gray-500">No nearby amenities found</p>
            <p className="text-xs text-gray-400 mt-1">
              There are no listed amenities within {SEARCH_RADIUS / 1000} km.
            </p>
          </div>
        )}

        {/* Amenity categories */}
        {!loading && !error && totalAmenities > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CATEGORIES.map((category) => {
              const items = amenities[category.key];
              if (!items || items.length === 0) return null;

              const IconComponent = category.icon;

              return (
                <div
                  key={category.key}
                  className="bg-gray-50 rounded-xl p-4 border border-gray-100"
                >
                  {/* Category header */}
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`p-1.5 rounded-lg ${category.bg}`}>
                      <IconComponent className={`h-4 w-4 ${category.color}`} />
                    </div>
                    <h4 className="text-sm font-semibold text-gray-800">
                      {category.label}
                    </h4>
                  </div>

                  {/* Amenity list */}
                  <ul className="space-y-2">
                    {items.map((item) => (
                      <li key={item.id} className="flex items-start justify-between gap-2">
                        <span className="text-sm text-gray-700 line-clamp-1 flex-1">
                          {item.name}
                        </span>
                        <span className="text-xs font-medium text-gray-400 whitespace-nowrap">
                          {item.distance < 1
                            ? `${Math.round(item.distance * 1000)} m`
                            : `${item.distance.toFixed(1)} km`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default NearbyAmenities;
