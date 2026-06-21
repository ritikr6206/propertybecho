import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Bed, Bath, Square, Heart, ShieldCheck } from 'lucide-react';
import { FavoritesContext } from '../context/FavoritesContext';
import { AuthContext } from '../context/AuthContext';

const PropertyCard = ({ property }) => {
  const { favorites, toggleFavorite } = useContext(FavoritesContext);
  const { user, appliedProperties } = useContext(AuthContext);
  
  const isFavorite = favorites.includes(property._id);
  const hasApplied = appliedProperties?.includes(property._id);

  // Use cover image or fallback
  const coverImage = property.images?.find((img) => img.isCover)?.url 
    || property.images?.[0]?.url 
    || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&q=80&w=800';

  const handleFavoriteClick = async (e) => {
    e.preventDefault();
    if (!user) {
      alert("Please login to save properties.");
      return;
    }
    await toggleFavorite(property._id);
  };

  const isVerified = property.verificationLevel === 'document_verified' || property.verificationLevel === 'fully_verified';

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden group hover:shadow-md transition-all duration-300 relative">
      {/* Favorite Button */}
      <button 
        onClick={handleFavoriteClick}
        className="absolute top-4 right-4 z-10 p-2 bg-white/90 backdrop-blur-sm rounded-full shadow-sm hover:scale-110 transition-transform"
      >
        <Heart className={`h-5 w-5 ${isFavorite ? 'fill-red-500 text-red-500' : 'text-gray-400'}`} />
      </button>

      {/* Image Container */}
      <div className="relative h-64 overflow-hidden bg-gray-200">
        <img 
          src={coverImage} 
          alt={property.title} 
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        
        {/* Badges */}
        <div className="absolute top-4 left-4 flex flex-col gap-2 items-start">
          <div className="flex gap-2">
            <span className="bg-white/90 backdrop-blur-sm text-gray-900 px-3 py-1 rounded-full text-xs font-semibold shadow-sm uppercase tracking-wider">
              {property.listingType === 'sale' ? 'For Sale' : 'For Rent'}
            </span>
            {property.isFeatured && (
              <span className="bg-primary-500/90 backdrop-blur-sm text-white px-3 py-1 rounded-full text-xs font-semibold shadow-sm uppercase tracking-wider">
                Featured
              </span>
            )}
            {hasApplied && (
              <span className="bg-green-100/90 border border-green-200 backdrop-blur-sm text-green-700 px-3 py-1 rounded-full text-xs font-bold shadow-sm flex items-center">
                ✓ Applied
              </span>
            )}
          </div>
          {isVerified && (
            <span className="bg-green-500/90 backdrop-blur-sm text-white px-3 py-1 rounded-full text-xs font-semibold shadow-sm uppercase tracking-wider flex items-center">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Verified
            </span>
          )}
        </div>
        
        {/* Price Tag */}
        <div className="absolute bottom-4 left-4 bg-gray-900/90 backdrop-blur-sm text-white px-4 py-1.5 rounded-lg font-bold shadow-sm">
          ₹{property.price.toLocaleString('en-IN')}
          {property.listingType === 'rent' && <span className="text-xs font-medium text-gray-300"> /mo</span>}
        </div>
      </div>

      {/* Content */}
      <div className="p-5">
        <div className="flex items-center text-gray-500 text-xs mb-2 uppercase tracking-wide font-medium">
          <span className="bg-primary-50 text-primary-700 px-2 py-0.5 rounded-md">{property.propertyType}</span>
        </div>
        
        <Link to={`/properties/${property._id}`}>
          <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-1 group-hover:text-primary-600 transition-colors">
            {property.title}
          </h3>
        </Link>
        
        <div className="flex items-center text-gray-500 text-sm mb-4">
          <MapPin className="h-4 w-4 mr-1 text-gray-400 flex-shrink-0" />
          <span className="line-clamp-1">{property.city}, {property.state}</span>
        </div>

        {/* Features */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-100 text-sm text-gray-600">
          {(property.propertyType === 'flat' || property.propertyType === 'house') && (
            <>
              <div className="flex items-center gap-1.5">
                <Bed className="h-4 w-4 text-gray-400" />
                <span className="font-medium">{property.bedrooms}</span> Beds
              </div>
              <div className="flex items-center gap-1.5">
                <Bath className="h-4 w-4 text-gray-400" />
                <span className="font-medium">{property.bathrooms}</span> Baths
              </div>
            </>
          )}
          <div className="flex items-center gap-1.5">
            <Square className="h-4 w-4 text-gray-400" />
            <span className="font-medium">{property.area}</span> {property.areaUnit}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PropertyCard;
