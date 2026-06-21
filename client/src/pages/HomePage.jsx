import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import PropertyCard from '../components/PropertyCard';
import { Search } from 'lucide-react';

const HomePage = () => {
  const [featuredProperties, setFeaturedProperties] = useState([]);
  const [recentProperties, setRecentProperties] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        setLoading(true);
        const [featuredRes, recentRes] = await Promise.all([
          api.get('/properties/featured?limit=3'),
          api.get('/properties/recent?limit=6')
        ]);
        
        if (featuredRes.data.success) {
          setFeaturedProperties(featuredRes.data.properties);
        }
        if (recentRes.data.success) {
          setRecentProperties(recentRes.data.properties);
        }
      } catch (error) {
        console.error("Error fetching homepage data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchHomeData();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/properties?q=${encodeURIComponent(searchQuery)}`);
    } else {
      navigate('/properties');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      
      {/* Hero Section */}
      <section className="relative h-[600px] flex items-center justify-center">
        {/* Background Image with Overlay */}
        <div className="absolute inset-0 z-0">
          <img 
            src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&q=80&w=2000" 
            alt="Luxury Home" 
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gray-900/60 mix-blend-multiply"></div>
          {/* Subtle gradient overlay for better text legibility */}
          <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 via-transparent to-transparent"></div>
        </div>

        {/* Hero Content */}
        <div className="relative z-10 text-center px-4 max-w-4xl mx-auto w-full">
          <span className="inline-block py-1 px-3 rounded-full bg-white/20 backdrop-blur-md text-white/90 text-sm font-semibold tracking-wider uppercase mb-6 border border-white/20 shadow-xl">
            Welcome to PropertyBecho
          </span>
          <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-6 tracking-tight drop-shadow-md">
            Find Your Dream <br/><span className="text-primary-400">Home Today</span>
          </h1>
          <p className="text-xl text-gray-200 mb-10 max-w-2xl mx-auto drop-shadow">
            Discover the perfect property that fits your lifestyle. Buy, sell, or rent with confidence.
          </p>

          {/* Search Box */}
          <div className="bg-white p-2 rounded-full shadow-2xl max-w-3xl mx-auto flex items-center transform transition-transform hover:scale-[1.01] duration-300">
            <form onSubmit={handleSearch} className="flex-grow flex items-center">
              <div className="pl-6 pr-4 text-gray-400">
                <Search className="h-5 w-5" />
              </div>
              <input 
                type="text" 
                placeholder="Search by city, locality, or property type..." 
                className="w-full py-4 bg-transparent outline-none text-gray-700 placeholder-gray-400 text-lg"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button 
                type="submit"
                className="bg-primary-600 hover:bg-primary-700 text-white px-8 py-4 rounded-full font-semibold transition-colors whitespace-nowrap ml-2 shadow-md"
              >
                Search
              </button>
            </form>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center justify-center gap-4 mt-8">
            <button 
              onClick={() => navigate('/properties?listingType=sale')}
              className="bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/30 text-white px-8 py-3 rounded-full font-medium transition-colors"
            >
              Buy Property
            </button>
            <button 
              onClick={() => navigate('/properties?listingType=rent')}
              className="bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/30 text-white px-8 py-3 rounded-full font-medium transition-colors"
            >
              Rent Property
            </button>
          </div>
        </div>
      </section>

      {/* Featured Properties Section */}
      <section className="py-20 px-4 max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Featured Properties</h2>
          <p className="text-gray-500 max-w-2xl mx-auto">
            Handpicked premium properties that offer the best value and comfort for you and your family.
          </p>
        </div>
        
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-10 w-10 animate-spin rounded-full border-t-4 border-primary-500"></div>
          </div>
        ) : featuredProperties.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredProperties.map((property) => (
              <PropertyCard key={property._id} property={property} />
            ))}
          </div>
        ) : (
          <div className="text-center py-10 bg-white rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-gray-500">No featured properties found at the moment.</p>
          </div>
        )}
      </section>

      {/* Recent Properties Section */}
      <section className="py-20 px-4 bg-gray-100">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-between items-end mb-12">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Recently Added</h2>
              <p className="text-gray-500 max-w-2xl">
                Check out the latest listings added to our marketplace.
              </p>
            </div>
            <button 
              onClick={() => navigate('/properties?sort=newest')}
              className="hidden md:inline-flex items-center text-primary-600 font-semibold hover:text-primary-700 transition-colors"
            >
              View all listings &rarr;
            </button>
          </div>
          
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="h-10 w-10 animate-spin rounded-full border-t-4 border-primary-500"></div>
            </div>
          ) : recentProperties.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {recentProperties.map((property) => (
                <PropertyCard key={property._id} property={property} />
              ))}
            </div>
          ) : (
            <div className="text-center py-10 bg-white rounded-2xl border border-gray-100 shadow-sm">
              <p className="text-gray-500">No recent properties found.</p>
            </div>
          )}
          
          <div className="mt-10 text-center md:hidden">
            <button 
              onClick={() => navigate('/properties?sort=newest')}
              className="bg-white border border-gray-200 text-gray-700 px-6 py-3 rounded-xl font-medium shadow-sm"
            >
              View all listings
            </button>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="py-20 px-4 bg-primary-900 text-white text-center">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">Ready to list your property?</h2>
          <p className="text-primary-100 mb-10 text-lg">
            Join thousands of sellers and landlords who trust PropertyBecho to find the right buyers and tenants quickly.
          </p>
          <button 
            onClick={() => navigate('/properties/create')}
            className="bg-white text-primary-900 hover:bg-gray-50 px-8 py-4 rounded-full font-bold text-lg shadow-xl transition-transform hover:scale-105"
          >
            Add Property Now
          </button>
        </div>
      </section>

    </div>
  );
};

export default HomePage;
