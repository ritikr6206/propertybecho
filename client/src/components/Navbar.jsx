import React, { useContext, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Home, User, LogOut, Menu, X, Heart, MapPin } from 'lucide-react';
import api from '../utils/api';
import NotificationDropdown from './NotificationDropdown';

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const navigate = useNavigate();

  // Poll for unread notifications every 30 seconds
  useEffect(() => {
    let intervalId;
    
    const fetchUnreadCount = async () => {
      try {
        if (user) {
          const res = await api.get('/notifications/unread-count');
          if (res.data.success) {
            setUnreadCount(res.data.data.count);
          }
        }
      } catch (error) {
        console.error('Failed to fetch unread count:', error);
      }
    };

    if (user) {
      fetchUnreadCount();
      intervalId = setInterval(fetchUnreadCount, 30000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [user]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md shadow-sm border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex items-center gap-2">
              <Home className="h-6 w-6 text-primary-600" />
              <span className="font-bold text-xl tracking-tight text-gray-900">
                Property<span className="text-primary-600">Becho</span>
              </span>
            </Link>
          </div>

          {/* Desktop Menu */}
          <div className="hidden md:flex md:items-center md:space-x-8">
            <Link to="/properties" className="text-gray-600 hover:text-primary-600 font-medium transition-colors">
              Marketplace
            </Link>
            <Link to="/map-search" className="text-gray-600 hover:text-primary-600 font-medium transition-colors flex items-center gap-1">
              <MapPin className="w-4 h-4" /> Map Search
            </Link>
            
            {user ? (
              <div className="flex items-center space-x-4">
                <Link to="/properties/create" className="text-gray-600 hover:text-primary-600 font-medium transition-colors">
                  List Property
                </Link>
                <Link to="/my-properties" className="text-gray-600 hover:text-primary-600 font-medium transition-colors">
                  My Properties
                </Link>
                <Link to="/favorites" className="text-gray-600 hover:text-primary-600 font-medium transition-colors flex items-center">
                  <Heart className="h-5 w-5 mr-1" /> Favorites
                </Link>
                
                <NotificationDropdown 
                  unreadCount={unreadCount} 
                  setUnreadCount={setUnreadCount} 
                />

                <div className="relative group">
                  <button className="flex items-center space-x-2 bg-gray-50 hover:bg-gray-100 py-2 px-3 rounded-full transition-colors border border-gray-200">
                    {user.profileImage ? (
                      <img src={user.profileImage} alt={user.name} className="h-6 w-6 rounded-full object-cover" />
                    ) : (
                      <User className="h-5 w-5 text-gray-500" />
                    )}
                    <span className="text-sm font-medium text-gray-700 truncate max-w-[100px]">{user.name}</span>
                  </button>
                  <div className="absolute right-0 w-48 mt-2 bg-white rounded-xl shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 transform origin-top-right border border-gray-100">
                    <Link to="/profile" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600 rounded-t-xl">
                      Profile
                    </Link>
                    <Link to="/chats" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600">
                      Messages
                    </Link>
                    <Link to="/my-offers" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600">
                      My Offers
                    </Link>
                    <Link to="/my-verifications" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600">
                      My Verifications
                    </Link>
                    <Link to="/rentals/my-applications" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600">
                      My Rental Applications
                    </Link>
                    <Link to="/property-offers" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600 border-b border-gray-100">
                      Property Offers
                    </Link>
                    {user.role === 'admin' && (
                      <Link to="/admin/verifications" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-primary-600 bg-gray-50/50">
                        Admin Verifications
                      </Link>
                    )}
                    <button 
                      onClick={handleLogout}
                      className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-b-xl"
                    >
                      Logout
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center space-x-4">
                <Link to="/login" className="text-gray-600 hover:text-primary-600 font-medium transition-colors">
                  Login
                </Link>
                <Link to="/register" className="bg-primary-600 hover:bg-primary-700 text-white px-5 py-2 rounded-full font-medium transition-colors shadow-sm">
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="text-gray-600 hover:text-primary-600 focus:outline-none"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 shadow-lg absolute w-full">
          <div className="px-4 pt-2 pb-6 space-y-1">
            <Link 
              to="/properties" 
              className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50"
              onClick={() => setIsOpen(false)}
            >
              Marketplace
            </Link>
            <Link 
              to="/map-search" 
              className="px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50 flex items-center gap-2"
              onClick={() => setIsOpen(false)}
            >
              <MapPin className="w-5 h-5 text-gray-500" /> Map Search
            </Link>
            
            {user ? (
              <>
                <Link 
                  to="/properties/create" 
                  className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50"
                  onClick={() => setIsOpen(false)}
                >
                  List Property
                </Link>
                <Link 
                  to="/my-properties" 
                  className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50"
                  onClick={() => setIsOpen(false)}
                >
                  My Properties
                </Link>
                <Link 
                  to="/favorites" 
                  className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50 flex items-center"
                  onClick={() => setIsOpen(false)}
                >
                  <Heart className="h-5 w-5 mr-2 text-red-500" /> Favorites
                </Link>
                <Link 
                  to="/profile" 
                  className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50"
                  onClick={() => setIsOpen(false)}
                >
                  Profile
                </Link>
                <Link 
                  to="/chats" 
                  className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50"
                  onClick={() => setIsOpen(false)}
                >
                  Messages
                </Link>
                <Link 
                  to="/my-offers" 
                  className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50"
                  onClick={() => setIsOpen(false)}
                >
                  My Offers
                </Link>
                <Link 
                  to="/my-verifications" 
                  className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50"
                  onClick={() => setIsOpen(false)}
                >
                  My Verifications
                </Link>
                <Link 
                  to="/rentals/my-applications" 
                  className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50"
                  onClick={() => setIsOpen(false)}
                >
                  My Rental Applications
                </Link>
                <Link 
                  to="/property-offers" 
                  className="block px-3 py-3 rounded-md text-base font-medium text-gray-900 hover:bg-gray-50"
                  onClick={() => setIsOpen(false)}
                >
                  Property Offers
                </Link>
                {user.role === 'admin' && (
                  <Link 
                    to="/admin/verifications" 
                    className="block px-3 py-3 rounded-md text-base font-medium text-primary-700 hover:bg-primary-50 bg-primary-50/50"
                    onClick={() => setIsOpen(false)}
                  >
                    Admin Verifications
                  </Link>
                )}
                <button
                  onClick={() => { handleLogout(); setIsOpen(false); }}
                  className="block w-full text-left px-3 py-3 rounded-md text-base font-medium text-red-600 hover:bg-red-50"
                >
                  Logout
                </button>
              </>
            ) : (
              <div className="mt-4 flex flex-col space-y-2 px-3">
                <Link 
                  to="/login" 
                  className="w-full text-center px-4 py-2 border border-primary-600 text-primary-600 rounded-full font-medium"
                  onClick={() => setIsOpen(false)}
                >
                  Login
                </Link>
                <Link 
                  to="/register" 
                  className="w-full text-center px-4 py-2 bg-primary-600 text-white rounded-full font-medium"
                  onClick={() => setIsOpen(false)}
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
