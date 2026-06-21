import React, { useState, useCallback, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Crosshair, Loader2 } from 'lucide-react';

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

const INDIA_CENTER = [20.5937, 78.9629];
const DEFAULT_ZOOM = 5;
const PLACED_ZOOM = 13;

// Component to handle map click events
const MapClickHandler = ({ onClick }) => {
  useMapEvents({
    click(e) {
      onClick(e.latlng);
    },
  });
  return null;
};

// Component to recenter the map when position changes externally
const RecenterMap = ({ position }) => {
  const map = useMap();
  const prevPosition = useRef(position);

  useEffect(() => {
    if (
      position &&
      (prevPosition.current?.[0] !== position[0] || prevPosition.current?.[1] !== position[1])
    ) {
      map.flyTo(position, Math.max(map.getZoom(), PLACED_ZOOM), { duration: 1 });
      prevPosition.current = position;
    }
  }, [position, map]);

  return null;
};

const LocationPicker = ({ position, onChange }) => {
  const [markerPos, setMarkerPos] = useState(
    position && position[0] && position[1] ? position : null
  );
  const [detecting, setDetecting] = useState(false);
  const [geoError, setGeoError] = useState('');
  const markerRef = useRef(null);

  // Sync external position prop changes
  useEffect(() => {
    if (position && position[0] && position[1]) {
      setMarkerPos(position);
    }
  }, [position]);

  const handlePositionChange = useCallback(
    (latlng) => {
      const lat = parseFloat(latlng.lat.toFixed(6));
      const lng = parseFloat(latlng.lng.toFixed(6));
      setMarkerPos([lat, lng]);
      if (onChange) {
        onChange({ lat, lng });
      }
    },
    [onChange]
  );

  const handleMapClick = useCallback(
    (latlng) => {
      handlePositionChange(latlng);
    },
    [handlePositionChange]
  );

  const handleMarkerDragEnd = useCallback(() => {
    const marker = markerRef.current;
    if (marker) {
      handlePositionChange(marker.getLatLng());
    }
  }, [handlePositionChange]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }

    setDetecting(true);
    setGeoError('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latlng = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        handlePositionChange(latlng);
        setDetecting(false);
      },
      (err) => {
        setDetecting(false);
        switch (err.code) {
          case err.PERMISSION_DENIED:
            setGeoError('Location permission denied. Please allow location access in your browser settings.');
            break;
          case err.POSITION_UNAVAILABLE:
            setGeoError('Location information is unavailable. Please try again.');
            break;
          case err.TIMEOUT:
            setGeoError('Location request timed out. Please try again.');
            break;
          default:
            setGeoError('An unknown error occurred while detecting location.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const center = markerPos || INDIA_CENTER;
  const zoom = markerPos ? PLACED_ZOOM : DEFAULT_ZOOM;

  return (
    <div className="space-y-3">
      {/* Header with detect button */}
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
          <MapPin className="h-4 w-4 text-primary-600" />
          Pin Property Location
        </label>
        <button
          type="button"
          onClick={handleDetectLocation}
          disabled={detecting}
          className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-primary-700 bg-primary-50 hover:bg-primary-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {detecting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Crosshair className="h-4 w-4" />
          )}
          {detecting ? 'Detecting...' : 'Detect My Location'}
        </button>
      </div>

      {/* Error message */}
      {geoError && (
        <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{geoError}</p>
      )}

      {/* Map */}
      <div className="rounded-xl overflow-hidden border border-gray-200 shadow-sm" style={{ height: '400px' }}>
        <MapContainer
          center={center}
          zoom={zoom}
          scrollWheelZoom={true}
          style={{ height: '100%', width: '100%' }}
          className="z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onClick={handleMapClick} />
          <RecenterMap position={markerPos} />
          {markerPos && (
            <Marker
              position={markerPos}
              draggable={true}
              ref={markerRef}
              eventHandlers={{ dragend: handleMarkerDragEnd }}
            />
          )}
        </MapContainer>
      </div>

      {/* Coordinate display */}
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-500 mb-1">Latitude</label>
          <input
            type="text"
            readOnly
            value={markerPos ? markerPos[0] : '—'}
            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 cursor-default"
          />
        </div>
        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-500 mb-1">Longitude</label>
          <input
            type="text"
            readOnly
            value={markerPos ? markerPos[1] : '—'}
            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 cursor-default"
          />
        </div>
      </div>

      {!markerPos && (
        <p className="text-xs text-gray-400 text-center">
          Click on the map or use "Detect My Location" to set the property's coordinates.
        </p>
      )}
    </div>
  );
};

export default LocationPicker;
