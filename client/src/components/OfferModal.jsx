import React, { useState } from 'react';
import { X, Loader } from 'lucide-react';
import api from '../utils/api';

const OfferModal = ({ isOpen, onClose, property, onSuccess }) => {
  const [offeredPrice, setOfferedPrice] = useState(property?.price || '');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !property) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await api.post('/offers', {
        propertyId: property._id,
        offeredPrice: Number(offeredPrice),
        message
      });

      if (res.data.success) {
        onSuccess();
        onClose();
        // Reset form
        setOfferedPrice(property.price);
        setMessage('');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit offer. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden relative">
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Make an Offer</h3>
            <p className="text-sm text-gray-500 mt-1 line-clamp-1">{property.title}</p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          <div className="mb-6 p-4 bg-primary-50 rounded-xl border border-primary-100">
            <div className="text-sm text-primary-600 font-semibold mb-1">Listed Price</div>
            <div className="text-2xl font-bold text-primary-900">
              ₹{property.price.toLocaleString('en-IN')}
            </div>
          </div>

          {error && (
            <div className="mb-6 p-3 bg-red-50 text-red-600 rounded-xl text-sm font-medium border border-red-100">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Your Offer Price (₹) *</label>
              <input
                type="number"
                required
                min="0"
                value={offeredPrice}
                onChange={(e) => setOfferedPrice(e.target.value)}
                placeholder="e.g. 1850000"
                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none text-lg font-semibold"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Message to Seller (Optional)</label>
              <textarea
                rows="3"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Introduce yourself or add terms for your offer..."
                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none resize-none"
              ></textarea>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary-600 hover:bg-primary-700 text-white py-4 rounded-xl font-bold transition-colors shadow-lg disabled:opacity-70 flex justify-center items-center gap-2"
            >
              {loading ? <Loader className="h-5 w-5 animate-spin" /> : 'Submit Offer'}
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};

export default OfferModal;
