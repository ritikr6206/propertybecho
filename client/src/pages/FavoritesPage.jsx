import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import PropertyCard from '../components/PropertyCard';
import { AuthContext } from '../context/AuthContext';
import { Heart, Search } from 'lucide-react';

const FavoritesPage = () => {
  const [favoriteProperties, setFavoriteProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useContext(AuthContext);

  useEffect(() => {
    const fetchFavoritesData = async () => {
      try {
        const res = await api.get('/favorites');
        if (res.data.success) {
          setFavoriteProperties(res.data.properties);
        }
      } catch (error) {
        console.error("Error fetching favorites page data", error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchFavoritesData();
    }
  }, [user]);

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
        <Heart className="h-16 w-16 text-gray-300 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Sign in to view favorites</h2>
        <p className="text-gray-500 mb-6 text-center max-w-md">You need to be logged in to save properties and view your wishlist.</p>
        <Link to="/login" className="bg-primary-600 text-white px-8 py-3 rounded-xl font-medium hover:bg-primary-700 transition-colors">
          Login Now
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="h-12 w-12 animate-spin rounded-full border-t-4 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="mb-8 flex items-center gap-3">
          <div className="bg-red-100 p-3 rounded-full">
            <Heart className="h-6 w-6 text-red-500 fill-red-500" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Favorites</h1>
            <p className="text-gray-500 mt-1">Properties you've saved to review later.</p>
          </div>
        </div>

        {favoriteProperties.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center mt-8">
            <div className="bg-gray-50 h-24 w-24 rounded-full flex items-center justify-center mx-auto mb-6">
              <Heart className="h-10 w-10 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Your wishlist is empty</h3>
            <p className="text-gray-500 max-w-md mx-auto mb-6">
              You haven't saved any properties yet. Click the heart icon on any property to save it here.
            </p>
            <Link 
              to="/properties"
              className="inline-flex items-center gap-2 bg-primary-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-primary-700 transition-colors"
            >
              <Search className="h-5 w-5" /> Browse Properties
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {favoriteProperties.map((property) => (
              <PropertyCard key={property._id} property={property} />
            ))}
          </div>
        )}

      </div>
    </div>
  );
};

export default FavoritesPage;
