import React, { useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, useMapEvents, useMap } from 'react-leaflet';
import api from '../utils/api';
import PropertyMarker from '../components/PropertyMarker';
import UseMyLocationButton from '../components/UseMyLocationButton';
import { SlidersHorizontal, Home, MapPin, ChevronLeft, Bed, Bath } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// ─── FlyToLocation ────────────────────────────────────────────────────────────
// Imperatively pans the map to a new center WITHOUT remounting MapContainer.
const FlyToLocation = ({ target }) => {
  const map = useMap();
  if (target) {
    map.flyTo([target.lat, target.lng], 13, { duration: 1.2 });
  }
  return null;
};

// ─── MapEventHandler ──────────────────────────────────────────────────────────
// Fires on both the initial render (load) and every subsequent move, so we
// always fetch on page load without any extra state.
const MapEventHandler = ({ onBoundsChange }) => {
  const map = useMapEvents({
    // "load" fires once Leaflet finishes setting up — triggers initial fetch
    load: () => {
      const bounds = map.getBounds();
      onBoundsChange({
        swLat: bounds.getSouthWest().lat,
        swLng: bounds.getSouthWest().lng,
        neLat: bounds.getNorthEast().lat,
        neLng: bounds.getNorthEast().lng,
      });
    },
    moveend: () => {
      const bounds = map.getBounds();
      onBoundsChange({
        swLat: bounds.getSouthWest().lat,
        swLng: bounds.getSouthWest().lng,
        neLat: bounds.getNorthEast().lat,
        neLng: bounds.getNorthEast().lng,
      });
    },
  });

  // Fire manually on first mount since "load" isn't always reliable in react-leaflet
  const firedRef = useRef(false);
  if (!firedRef.current && map) {
    firedRef.current = true;
    // Use setTimeout to let the map fully initialise before reading bounds
    setTimeout(() => {
      try {
        const bounds = map.getBounds();
        if (bounds.isValid()) {
          onBoundsChange({
            swLat: bounds.getSouthWest().lat,
            swLng: bounds.getSouthWest().lng,
            neLat: bounds.getNorthEast().lat,
            neLng: bounds.getNorthEast().lng,
          });
        }
      } catch (_) { /* map not ready yet */ }
    }, 300);
  }

  return null;
};

// ─── MapSearchPage ─────────────────────────────────────────────────────────────
const MapSearchPage = () => {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    propertyType: '',
    listingType: '',
  });
  const [showFilters, setShowFilters] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState(null);
  // flyTarget drives FlyToLocation — set when "Use My Location" is clicked
  const [flyTarget, setFlyTarget] = useState(null);
  const debounceRef = useRef(null);

  // ── Fetch properties within the current map bounds ─────────────────────────
  const fetchPropertiesInBounds = useCallback(async (bounds) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams({
          swLat: bounds.swLat,
          swLng: bounds.swLng,
          neLat: bounds.neLat,
          neLng: bounds.neLng,
          limit: '50',
        });

        if (filters.propertyType) params.set('propertyType', filters.propertyType);
        if (filters.listingType) params.set('listingType', filters.listingType);

        const res = await api.get(`/location/bounds?${params.toString()}`);
        if (res.data.success) {
          setProperties(res.data.data);
        }
      } catch (error) {
        console.error('Failed to fetch properties:', error);
      } finally {
        setLoading(false);
      }
    }, 400);
  }, [filters]);

  // ── "Use My Location" handler – pans the (still mounted) map ─────────────
  const handleLocationDetected = ({ lat, lng }) => {
    setFlyTarget({ lat, lng });
  };

  const formatPrice = (price) => {
    if (price >= 10000000) return `₹${(price / 10000000).toFixed(1)} Cr`;
    if (price >= 100000) return `₹${(price / 100000).toFixed(1)} L`;
    return `₹${price.toLocaleString('en-IN')}`;
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex-shrink-0">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-gray-500 hover:text-gray-700">
              <ChevronLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary-600" />
              Explore Properties on Map
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <UseMyLocationButton onLocation={handleLocationDetected} />
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                showFilters
                  ? 'bg-primary-50 border-primary-200 text-primary-700'
                  : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
            </button>
          </div>
        </div>
      </div>

      {/* ── Filter Bar ─────────────────────────────────────────────────────── */}
      {showFilters && (
        <div className="bg-white border-b border-gray-200 px-4 py-4 flex-shrink-0">
          <div className="max-w-7xl mx-auto flex flex-wrap gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Property Type</label>
              <select
                value={filters.propertyType}
                onChange={(e) => setFilters(prev => ({ ...prev, propertyType: e.target.value }))}
                className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none"
              >
                <option value="">All Types</option>
                <option value="flat">Flat</option>
                <option value="house">House</option>
                <option value="land">Land</option>
                <option value="commercial">Commercial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Listing Type</label>
              <select
                value={filters.listingType}
                onChange={(e) => setFilters(prev => ({ ...prev, listingType: e.target.value }))}
                className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none"
              >
                <option value="">Buy &amp; Rent</option>
                <option value="sale">Buy</option>
                <option value="rent">Rent</option>
              </select>
            </div>
            <button
              onClick={() => setFilters({ propertyType: '', listingType: '' })}
              className="text-sm text-red-500 hover:text-red-700 font-medium"
            >
              Clear All
            </button>
          </div>
        </div>
      )}

      {/* ── Split Layout ───────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <div className="w-full md:w-96 overflow-y-auto border-r border-gray-200 bg-white flex-shrink-0">
          <div className="p-4 border-b border-gray-100">
            <p className="text-sm font-medium text-gray-700">
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="inline-block w-3 h-3 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                  Searching…
                </span>
              ) : (
                `${properties.length} propert${properties.length === 1 ? 'y' : 'ies'} found`
              )}
            </p>
          </div>

          {properties.length === 0 && !loading ? (
            <div className="p-8 text-center">
              <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">No properties found in this area.</p>
              <p className="text-gray-400 text-xs mt-1">Try zooming out or panning the map.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {properties.map((property) => {
                const coverImage = property.images?.find(img => img.isCover) || property.images?.[0];
                return (
                  <div
                    key={property._id}
                    onClick={() => setSelectedProperty(property._id)}
                    className={`p-4 cursor-pointer hover:bg-gray-50 transition-colors ${
                      selectedProperty === property._id ? 'bg-primary-50 border-l-4 border-primary-600' : ''
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className="w-24 h-20 rounded-lg overflow-hidden flex-shrink-0 bg-gray-100">
                        {coverImage ? (
                          <img src={coverImage.url} alt={property.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Home className="w-6 h-6 text-gray-300" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            property.listingType === 'rent' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                          }`}>
                            {property.listingType === 'rent' ? 'Rent' : 'Sale'}
                          </span>
                          <span className="text-[10px] text-gray-400 capitalize">{property.propertyType}</span>
                        </div>
                        <h4 className="text-sm font-semibold text-gray-900 truncate">{property.title}</h4>
                        <p className="text-xs text-gray-500 truncate flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" /> {property.city}, {property.state}
                        </p>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-sm font-bold text-primary-600">{formatPrice(property.price)}</span>
                          <div className="flex items-center gap-2 text-xs text-gray-400">
                            {property.bedrooms > 0 && (
                              <span className="flex items-center gap-0.5"><Bed className="w-3 h-3" />{property.bedrooms}</span>
                            )}
                            {property.bathrooms > 0 && (
                              <span className="flex items-center gap-0.5"><Bath className="w-3 h-3" />{property.bathrooms}</span>
                            )}
                          </div>
                        </div>
                        <Link
                          to={`/properties/${property._id}`}
                          className="text-xs text-primary-600 font-medium hover:underline mt-1 inline-block"
                          onClick={(e) => e.stopPropagation()}
                        >
                          View Details →
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Map — never remounts because it has no `key` prop */}
        <div className="hidden md:block flex-1">
          <MapContainer
            center={[20.5937, 78.9629]}
            zoom={5}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {/* Handles initial load + every subsequent pan/zoom */}
            <MapEventHandler onBoundsChange={fetchPropertiesInBounds} />
            {/* Imperatively flies to user location without remounting */}
            <FlyToLocation target={flyTarget} />
            {properties.map((property) => (
              <PropertyMarker key={property._id} property={property} />
            ))}
          </MapContainer>
        </div>
      </div>
    </div>
  );
};

export default MapSearchPage;
