import React from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, ExternalLink, Navigation } from 'lucide-react';

// Fix default marker icon issue
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const PropertyMap = ({ coordinates, address, title }) => {
  // Check if coordinates are valid
  // MongoDB stores coordinates as [longitude, latitude]
  const hasValidCoordinates =
    coordinates &&
    Array.isArray(coordinates) &&
    coordinates.length >= 2 &&
    !(coordinates[0] === 0 && coordinates[1] === 0);

  if (!hasValidCoordinates) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-xl flex flex-col items-center justify-center text-gray-400 py-16 px-6">
        <MapPin className="h-12 w-12 mb-3 text-gray-300" />
        <p className="text-base font-medium text-gray-500">Location not available on map</p>
        <p className="text-sm text-gray-400 mt-1">
          The owner has not pinned this property's location.
        </p>
      </div>
    );
  }

  // Swap MongoDB [lng, lat] → Leaflet [lat, lng]
  const lat = coordinates[1];
  const lng = coordinates[0];
  const position = [lat, lng];

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  return (
    <div className="space-y-3">
      {/* Map */}
      <div className="rounded-xl overflow-hidden border border-gray-200 shadow-sm" style={{ height: '350px' }}>
        <MapContainer
          center={position}
          zoom={15}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
          className="z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={position}>
            <Popup>
              <div className="text-sm">
                <p className="font-semibold text-gray-900 mb-1">{title || 'Property Location'}</p>
                {address && <p className="text-gray-500 text-xs">{address}</p>}
              </div>
            </Popup>
          </Marker>
        </MapContainer>
      </div>

      {/* Action buttons */}
      <div className="flex gap-3">
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-50 text-primary-700 hover:bg-primary-100 rounded-xl text-sm font-medium transition-colors"
        >
          <ExternalLink className="h-4 w-4" />
          Open in Google Maps
        </a>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-50 text-green-700 hover:bg-green-100 rounded-xl text-sm font-medium transition-colors"
        >
          <Navigation className="h-4 w-4" />
          Get Directions
        </a>
      </div>
    </div>
  );
};

export default PropertyMap;
