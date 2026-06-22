import React, { useState, useEffect, useContext } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { AuthContext } from '../context/AuthContext';
import { ArrowLeft, Clock, History, User, AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { getSocket } from '../services/socket';

const OfferDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [offer, setOffer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Counter offer state
  const [isCountering, setIsCountering] = useState(false);
  const [counterPrice, setCounterPrice] = useState('');
  const [counterMessage, setCounterMessage] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchOfferDetails();
  }, [id]);

  // Real-time offer updates
  const { connected } = useSocket();
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !connected) return;

    const handleOfferUpdated = ({ offerId }) => {
      if (offerId === id || offerId?.toString() === id) {
        fetchOfferDetails();
      }
    };

    socket.on('offer:updated', handleOfferUpdated);
    return () => socket.off('offer:updated', handleOfferUpdated);
  }, [id, connected]);

  const fetchOfferDetails = async () => {
    try {
      const res = await api.get(`/offers/${id}`);
      if (res.data.success) {
        setOffer(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to fetch offer details');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (action, data = {}) => {
    if (action !== 'counter' && !window.confirm(`Are you sure you want to ${action} this offer?`)) return;
    
    setActionLoading(true);
    try {
      const res = await api.put(`/offers/${id}/${action}`, data);
      if (res.data.success) {
        setIsCountering(false);
        fetchOfferDetails();
      }
    } catch (err) {
      alert(err.response?.data?.error || `Failed to ${action} offer`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCounterSubmit = (e) => {
    e.preventDefault();
    if (!counterPrice || Number(counterPrice) <= 0) {
      alert("Please enter a valid counter price");
      return;
    }
    handleAction('counter', { counterPrice: Number(counterPrice), message: counterMessage });
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'accepted': return <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-bold uppercase">Accepted</span>;
      case 'rejected': return <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-bold uppercase">Rejected</span>;
      case 'countered': return <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-sm font-bold uppercase">Countered</span>;
      case 'withdrawn': return <span className="bg-gray-100 text-gray-800 px-3 py-1 rounded-full text-sm font-bold uppercase">Withdrawn</span>;
      default: return <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-bold uppercase">Pending</span>;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="h-12 w-12 animate-spin rounded-full border-t-4 border-primary-500"></div>
      </div>
    );
  }

  if (error || !offer) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4 text-center">
        <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Oops!</h2>
        <p className="text-gray-600 mb-6">{error || 'Offer not found'}</p>
        <button onClick={() => navigate(-1)} className="bg-primary-600 text-white px-6 py-2 rounded-xl">Go Back</button>
      </div>
    );
  }

  const isSeller = offer.seller._id === user?._id;
  const isBuyer = offer.buyer._id === user?._id;

  // Determine if it's the current user's turn to respond to a counter offer
  // If it's pending, seller responds. If it's countered, whoever didn't make the last counter responds.
  const lastHistory = offer.history[offer.history.length - 1];
  const lastActorId = lastHistory?.byUser?._id;
  const canRespond = 
    offer.status === 'pending' ? isSeller : 
    offer.status === 'countered' ? (user?._id !== lastActorId) : false;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <button onClick={() => navigate(-1)} className="flex items-center text-gray-500 hover:text-gray-900 mb-6 transition-colors">
          <ArrowLeft className="h-5 w-5 mr-1" /> Back
        </button>

        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Offer Details</h1>
          {getStatusBadge(offer.status)}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-8">
            
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-primary-50">
                <div>
                  <div className="text-sm text-primary-600 font-bold mb-1">Current Offer Price</div>
                  <div className="text-3xl font-bold text-primary-900">₹{offer.offeredPrice.toLocaleString('en-IN')}</div>
                </div>
                {offer.expiresAt && new Date(offer.expiresAt) > new Date() && offer.status === 'pending' && (
                  <div className="text-sm font-medium text-amber-700 bg-amber-100 px-3 py-1 rounded-full">
                    Expires {new Date(offer.expiresAt).toLocaleDateString()}
                  </div>
                )}
              </div>

              {/* Action Area */}
              {canRespond && !isCountering && (
                <div className="p-6 bg-gray-50 border-b border-gray-100 flex flex-wrap gap-4 justify-end">
                  <button 
                    onClick={() => handleAction('reject')}
                    disabled={actionLoading}
                    className="flex items-center gap-2 px-6 py-3 bg-white border border-red-200 text-red-600 rounded-xl font-bold hover:bg-red-50 transition-colors"
                  >
                    <XCircle className="h-5 w-5" /> Reject
                  </button>
                  <button 
                    onClick={() => setIsCountering(true)}
                    disabled={actionLoading}
                    className="flex items-center gap-2 px-6 py-3 bg-white border border-amber-200 text-amber-600 rounded-xl font-bold hover:bg-amber-50 transition-colors"
                  >
                    <History className="h-5 w-5" /> Counter
                  </button>
                  <button 
                    onClick={() => handleAction('accept')}
                    disabled={actionLoading}
                    className="flex items-center gap-2 px-8 py-3 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-colors shadow-sm"
                  >
                    <CheckCircle className="h-5 w-5" /> Accept Offer
                  </button>
                </div>
              )}

              {/* Counter Offer Form */}
              {isCountering && (
                <div className="p-6 bg-amber-50 border-b border-amber-100">
                  <h4 className="font-bold text-amber-900 mb-4">Make a Counter Offer</h4>
                  <form onSubmit={handleCounterSubmit} className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Counter Price (₹)</label>
                      <input
                        type="number"
                        required
                        value={counterPrice}
                        onChange={(e) => setCounterPrice(e.target.value)}
                        className="w-full p-3 bg-white border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500"
                        placeholder="Enter new amount"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-1">Message (Optional)</label>
                      <textarea
                        value={counterMessage}
                        onChange={(e) => setCounterMessage(e.target.value)}
                        className="w-full p-3 bg-white border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500 resize-none"
                        rows="2"
                        placeholder="Add a note to your counter offer..."
                      />
                    </div>
                    <div className="flex gap-3 justify-end pt-2">
                      <button 
                        type="button" 
                        onClick={() => setIsCountering(false)}
                        className="px-6 py-2 text-gray-600 hover:bg-gray-100 rounded-xl font-medium"
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit"
                        disabled={actionLoading}
                        className="px-6 py-2 bg-amber-600 text-white hover:bg-amber-700 rounded-xl font-bold shadow-sm"
                      >
                        {actionLoading ? 'Sending...' : 'Send Counter Offer'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Property Snapshot */}
              <div className="p-6 flex gap-4 items-center">
                <img 
                  src={offer.property.images?.[0]?.url || 'https://via.placeholder.com/100'} 
                  alt="Property" 
                  className="w-20 h-20 rounded-xl object-cover border border-gray-200"
                />
                <div>
                  <Link to={`/properties/${offer.property._id}`} className="text-lg font-bold text-gray-900 hover:text-primary-600 mb-1 block">
                    {offer.property.title}
                  </Link>
                  <p className="text-sm text-gray-500 flex items-center gap-2">
                    <span className="capitalize">{offer.property.status}</span>
                    <span>•</span>
                    <span>Listed for ₹{offer.property.price.toLocaleString('en-IN')}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Negotiation History */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                <History className="h-5 w-5 text-gray-400" /> Negotiation History
              </h3>
              
              <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-200 before:to-transparent">
                {offer.history.map((event, index) => {
                  const isCurrentUserEvent = event.byUser?._id === user?._id;
                  
                  return (
                    <div key={index} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-white bg-gray-100 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 overflow-hidden z-10">
                        <img src={event.byUser?.profileImage || `https://ui-avatars.com/api/?name=${event.byUser?.name || 'U'}`} alt="Avatar" className="w-full h-full object-cover" />
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl border border-gray-100 bg-gray-50 shadow-sm">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-gray-900 text-sm">
                            {isCurrentUserEvent ? 'You' : event.byUser?.name}
                          </span>
                          <span className="text-xs text-gray-500">{new Date(event.date).toLocaleDateString()}</span>
                        </div>
                        <div className="text-sm font-medium capitalize text-primary-600 mb-2">
                          {event.action}
                        </div>
                        {event.price && (
                          <div className="text-sm font-bold text-gray-900 mb-2">
                            Price: ₹{event.price.toLocaleString('en-IN')}
                          </div>
                        )}
                        {event.message && (
                          <div className="text-sm text-gray-600 italic bg-white p-2 rounded-lg border border-gray-100">
                            "{event.message}"
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }).reverse()}
              </div>
            </div>

          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            
            {/* Counterparty Info */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">
                {isSeller ? 'Buyer Info' : 'Seller Info'}
              </h3>
              <div className="flex items-center gap-4">
                <img 
                  src={(isSeller ? offer.buyer.profileImage : offer.seller.profileImage) || "https://ui-avatars.com/api/?name=U"} 
                  className="w-16 h-16 rounded-full object-cover border border-gray-200"
                  alt="Profile"
                />
                <div>
                  <h4 className="font-bold text-gray-900 text-lg">
                    {isSeller ? offer.buyer.name : offer.seller.name}
                  </h4>
                  <p className="text-sm text-gray-500">
                    {isSeller ? offer.buyer.email : offer.seller.email}
                  </p>
                </div>
              </div>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
};

export default OfferDetailsPage;
