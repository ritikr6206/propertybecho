import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { Banknote, Clock, CheckCircle, XCircle, ArrowRight, Eye } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { getSocket } from '../services/socket';

const MyOffersPage = () => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  const { connected } = useSocket();

  useEffect(() => {
    const fetchMyOffers = async () => {
      try {
        const res = await api.get('/offers/my-offers');
        if (res.data.success) {
          setOffers(res.data.data);
        }
      } catch (error) {
        console.error("Failed to fetch my offers", error);
      } finally {
        setLoading(false);
      }
    };
    fetchMyOffers();
  }, []);

  // Real-time offer updates
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !connected) return;

    const handleOfferUpdated = () => {
      api.get('/offers/my-offers').then(res => {
        if (res.data.success) setOffers(res.data.data);
      }).catch(() => {});
    };

    socket.on('offer:updated', handleOfferUpdated);
    return () => socket.off('offer:updated', handleOfferUpdated);
  }, [connected]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'accepted': return <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-xs font-bold uppercase">Accepted</span>;
      case 'rejected': return <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-xs font-bold uppercase">Rejected</span>;
      case 'countered': return <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-xs font-bold uppercase">Countered</span>;
      case 'withdrawn': return <span className="bg-gray-100 text-gray-800 px-3 py-1 rounded-full text-xs font-bold uppercase">Withdrawn</span>;
      default: return <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-xs font-bold uppercase">Pending</span>;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="h-12 w-12 animate-spin rounded-full border-t-4 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="mb-8 flex items-center gap-3">
          <div className="bg-primary-100 p-3 rounded-full">
            <Banknote className="h-6 w-6 text-primary-600" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Offers</h1>
            <p className="text-gray-500 mt-1">Track the status of your offers on properties.</p>
          </div>
        </div>

        {offers.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center mt-8">
            <div className="bg-gray-50 h-24 w-24 rounded-full flex items-center justify-center mx-auto mb-6">
              <Banknote className="h-10 w-10 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No offers made yet</h3>
            <p className="text-gray-500 max-w-md mx-auto mb-6">
              When you make an offer on a property, it will appear here so you can track its status.
            </p>
            <Link 
              to="/properties"
              className="inline-flex items-center gap-2 bg-primary-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-primary-700 transition-colors"
            >
              Browse Properties <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {offers.map(offer => (
              <div key={offer._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col md:flex-row gap-6 items-start md:items-center">
                
                {/* Property Thumbnail */}
                <div className="w-full md:w-48 h-32 bg-gray-100 rounded-xl overflow-hidden flex-shrink-0 border border-gray-200">
                  {offer.property?.images && offer.property.images.length > 0 ? (
                    <img src={offer.property.images[0].url} alt={offer.property.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">No Image</div>
                  )}
                </div>

                {/* Offer Details */}
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-3 mb-2">
                    {getStatusBadge(offer.status)}
                    <span className="text-sm text-gray-500 flex items-center gap-1">
                      <Clock className="h-4 w-4" /> Updated {new Date(offer.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  
                  <Link to={`/properties/${offer.property?._id}`} className="text-xl font-bold text-gray-900 hover:text-primary-600 transition-colors line-clamp-1 mb-1">
                    {offer.property?.title || 'Property Unavailable'}
                  </Link>
                  <p className="text-gray-500 text-sm mb-4">
                    Listed Price: ₹{offer.property?.price?.toLocaleString('en-IN') || 0}
                  </p>

                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-gray-600 font-semibold text-sm">Your Offer:</span>
                    <span className="text-lg font-bold text-gray-900">₹{offer.offeredPrice.toLocaleString('en-IN')}</span>
                  </div>

                  {offer.expiresAt && new Date(offer.expiresAt) > new Date() && offer.status === 'pending' && (
                    <div className="text-xs text-amber-600 font-medium">
                      Expires on {new Date(offer.expiresAt).toLocaleDateString()}
                    </div>
                  )}
                  {offer.expiresAt && new Date(offer.expiresAt) < new Date() && offer.status === 'pending' && (
                    <div className="text-xs text-red-600 font-medium">
                      Expired
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="w-full md:w-auto flex md:flex-col gap-3 shrink-0 border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-6">
                  <Link 
                    to={`/offers/${offer._id}`}
                    className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-gray-50 hover:bg-gray-100 text-gray-700 px-6 py-3 rounded-xl font-medium transition-colors border border-gray-200"
                  >
                    <Eye className="h-4 w-4" /> View Details
                  </Link>
                </div>

              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
};

export default MyOffersPage;
