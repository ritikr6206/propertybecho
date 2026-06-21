import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { Inbox, CheckCircle, XCircle, ArrowRight, Handshake, CornerUpRight, Eye } from 'lucide-react';

const PropertyOffersPage = () => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOffers();
  }, []);

  const fetchOffers = async () => {
    try {
      const res = await api.get('/offers/property-offers');
      if (res.data.success) {
        setOffers(res.data.data);
      }
    } catch (error) {
      console.error("Failed to fetch property offers", error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (offerId, action) => {
    if (!window.confirm(`Are you sure you want to ${action} this offer?`)) return;

    try {
      const res = await api.put(`/offers/${offerId}/${action}`);
      if (res.data.success) {
        fetchOffers(); // Refresh the list
      }
    } catch (error) {
      alert(error.response?.data?.error || `Failed to ${action} offer`);
    }
  };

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
            <Inbox className="h-6 w-6 text-primary-600" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Offers Received</h1>
            <p className="text-gray-500 mt-1">Manage and respond to offers on your properties.</p>
          </div>
        </div>

        {offers.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center mt-8">
            <div className="bg-gray-50 h-24 w-24 rounded-full flex items-center justify-center mx-auto mb-6">
              <Inbox className="h-10 w-10 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No offers received yet</h3>
            <p className="text-gray-500 max-w-md mx-auto mb-6">
              When a buyer makes an offer on one of your properties, it will appear here.
            </p>
            <Link 
              to="/my-properties"
              className="inline-flex items-center gap-2 bg-primary-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-primary-700 transition-colors"
            >
              Manage My Properties <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {offers.map(offer => (
              <div key={offer._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 flex flex-col md:flex-row gap-6 items-start">
                  
                  {/* Property Info */}
                  <div className="w-full md:w-48 flex flex-col gap-3 flex-shrink-0">
                    <div className="w-full h-32 bg-gray-100 rounded-xl overflow-hidden border border-gray-200">
                      {offer.property?.images && offer.property.images.length > 0 ? (
                        <img src={offer.property.images[0].url} alt={offer.property.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">No Image</div>
                      )}
                    </div>
                    <div>
                      <Link to={`/properties/${offer.property?._id}`} className="text-sm font-bold text-gray-900 hover:text-primary-600 transition-colors line-clamp-1">
                        {offer.property?.title || 'Property Unavailable'}
                      </Link>
                      <div className="text-xs text-gray-500">List Price: ₹{offer.property?.price?.toLocaleString('en-IN') || 0}</div>
                    </div>
                  </div>

                  {/* Buyer & Offer Details */}
                  <div className="flex-1 w-full border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-6">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <img 
                          src={offer.buyer?.profileImage || "https://ui-avatars.com/api/?name=" + (offer.buyer?.name || "User")} 
                          alt="Buyer" 
                          className="w-10 h-10 rounded-full bg-gray-200 border border-gray-300"
                        />
                        <div>
                          <div className="font-bold text-gray-900">{offer.buyer?.name || 'Unknown Buyer'}</div>
                          <div className="text-xs text-gray-500">{new Date(offer.createdAt).toLocaleDateString()}</div>
                        </div>
                      </div>
                      {getStatusBadge(offer.status)}
                    </div>

                    <div className="bg-primary-50 p-4 rounded-xl border border-primary-100 mb-4">
                      <div className="text-sm text-primary-600 font-semibold mb-1">Offered Price</div>
                      <div className="text-2xl font-bold text-primary-900">
                        ₹{offer.offeredPrice.toLocaleString('en-IN')}
                      </div>
                    </div>

                    {offer.message && (
                      <div className="text-sm text-gray-600 bg-gray-50 p-4 rounded-xl border border-gray-100 italic">
                        "{offer.message}"
                      </div>
                    )}
                  </div>

                </div>

                {/* Actions Footer */}
                <div className="bg-gray-50 p-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4">
                  <Link 
                    to={`/offers/${offer._id}`}
                    className="text-sm font-medium text-primary-600 hover:text-primary-700 flex items-center gap-1"
                  >
                    <Eye className="h-4 w-4" /> View Full Details & History
                  </Link>

                  {offer.status === 'pending' || offer.status === 'countered' ? (
                    <div className="flex gap-2 w-full md:w-auto">
                      <button 
                        onClick={() => handleStatusChange(offer._id, 'reject')}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-white text-red-600 border border-red-200 hover:bg-red-50 px-4 py-2 rounded-lg text-sm font-bold transition-colors"
                      >
                        <XCircle className="h-4 w-4" /> Reject
                      </button>
                      <button 
                        onClick={() => handleStatusChange(offer._id, 'accept')}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-green-600 text-white hover:bg-green-700 px-6 py-2 rounded-lg text-sm font-bold transition-colors shadow-sm"
                      >
                        <CheckCircle className="h-4 w-4" /> Accept
                      </button>
                    </div>
                  ) : null}
                </div>

              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
};

export default PropertyOffersPage;
