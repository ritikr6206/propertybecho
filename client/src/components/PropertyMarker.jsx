import React from 'react';
import { Marker, Popup } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';

const PropertyMarker = ({ property }) => {
  // MongoDB stores [lng, lat] → swap to Leaflet [lat, lng]
  const coordinates = property?.location?.coordinates;

  if (
    !coordinates ||
    !Array.isArray(coordinates) ||
    coordinates.length < 2 ||
    (coordinates[0] === 0 && coordinates[1] === 0)
  ) {
    return null;
  }

  const lat = coordinates[1];
  const lng = coordinates[0];
  const position = [lat, lng];

  // Get cover image or first image or fallback
  const coverImage =
    property.images?.find((img) => img.isCover)?.url ||
    property.images?.[0]?.url ||
    'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&q=80&w=400';

  // Format price
  const formattedPrice = property.price
    ? `₹${property.price.toLocaleString('en-IN')}`
    : 'Price on request';

  return (
    <Marker position={position}>
      <Popup minWidth={240} maxWidth={280}>
        <div className="flex flex-col" style={{ minWidth: '220px' }}>
          {/* Property image */}
          <div
            className="w-full overflow-hidden rounded-t-lg"
            style={{ height: '120px' }}
          >
            <img
              src={coverImage}
              alt={property.title}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>

          {/* Property info */}
          <div className="p-2.5">
            <h4
              className="text-sm font-bold text-gray-900 mb-1 line-clamp-1"
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {property.title}
            </h4>

            <p className="text-base font-bold text-primary-600 mb-1.5">
              {formattedPrice}
              {property.listingType === 'rent' && (
                <span className="text-xs font-normal text-gray-400"> /mo</span>
              )}
            </p>

            <div className="flex items-center text-xs text-gray-500 mb-2">
              <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {[property.address, property.city].filter(Boolean).join(', ')}
              </span>
            </div>

            <Link
              to={`/properties/${property._id}`}
              className="block w-full text-center text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 px-3 py-1.5 rounded-md transition-colors"
            >
              View Details →
            </Link>
          </div>
        </div>
      </Popup>
    </Marker>
  );
};

export default PropertyMarker;
