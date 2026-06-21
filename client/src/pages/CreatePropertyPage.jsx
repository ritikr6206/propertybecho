import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { Plus, Image as ImageIcon, X } from 'lucide-react';
import LocationPicker from '../components/LocationPicker';

const CreatePropertyPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Property Data State
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    propertyType: 'flat',
    listingType: 'sale',
    price: '',
    area: '',
    areaUnit: 'sqft',
    bedrooms: '',
    bathrooms: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    furnishing: 'unfurnished',
    amenities: '',
    latitude: '',
    longitude: '',
  });

  // Images State
  const [images, setImages] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    
    // Filter out non-images
    const validFiles = files.filter(file => file.type.startsWith('image/'));
    
    if (validFiles.length !== files.length) {
      alert("Please select only image files.");
    }

    if (images.length + validFiles.length > 10) {
      alert("You can only upload up to 10 images.");
      return;
    }

    setImages(prev => [...prev, ...validFiles]);
    
    // Generate previews
    const newPreviews = validFiles.map(file => URL.createObjectURL(file));
    setPreviewUrls(prev => [...prev, ...newPreviews]);
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
    setPreviewUrls(prev => {
      // Release object URL to avoid memory leaks
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // 1. Format data correctly
      const payload = {
        ...formData,
        price: Number(formData.price),
        area: Number(formData.area),
        bedrooms: formData.propertyType === 'land' ? 0 : Number(formData.bedrooms || 0),
        bathrooms: formData.propertyType === 'land' ? 0 : Number(formData.bathrooms || 0),
        // Split amenities by comma and trim
        amenities: formData.amenities ? formData.amenities.split(',').map(item => item.trim()) : [],
        // Include coordinates if set
        latitude: formData.latitude || undefined,
        longitude: formData.longitude || undefined,
      };

      // 2. Create property
      const res = await api.post('/properties', payload);
      
      if (res.data.success) {
        const propertyId = res.data.property._id;

        // 3. Upload images if any
        if (images.length > 0) {
          const imageFormData = new FormData();
          images.forEach(img => {
            imageFormData.append('images', img);
          });

          await api.put(`/properties/${propertyId}/images`, imageFormData, {
            headers: { 'Content-Type': 'multipart/form-data' }
          });
        }

        // Navigate to my properties or property details
        navigate('/my-properties');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to create property. Please check your inputs.');
      window.scrollTo(0, 0);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">List New Property</h1>
          <p className="text-gray-500 mt-1">Fill in the details below to publish your property to the marketplace.</p>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 font-medium text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          
          {/* Section 1: Basic Details */}
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-6 pb-4 border-b border-gray-100">Basic Details</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Property Title *</label>
                <input required type="text" name="title" value={formData.title} onChange={handleInputChange} placeholder="e.g. Beautiful 2 BHK Flat in Andheri West" className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Property Type *</label>
                <select required name="propertyType" value={formData.propertyType} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none">
                  <option value="flat">Flat / Apartment</option>
                  <option value="house">House / Villa</option>
                  <option value="commercial">Commercial Space</option>
                  <option value="land">Land / Plot</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Listing Type *</label>
                <select required name="listingType" value={formData.listingType} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none">
                  <option value="sale">For Sale</option>
                  <option value="rent">For Rent</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Price (₹) *</label>
                <input required type="number" min="0" name="price" value={formData.price} onChange={handleInputChange} placeholder="e.g. 5000000" className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Area *</label>
                  <input required type="number" min="0" name="area" value={formData.area} onChange={handleInputChange} placeholder="e.g. 1200" className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
                </div>
                <div className="w-1/3">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Unit</label>
                  <select name="areaUnit" value={formData.areaUnit} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none">
                    <option value="sqft">sq.ft</option>
                    <option value="sqm">sq.m</option>
                    <option value="acre">acre</option>
                    <option value="hectare">hectare</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Features & Location */}
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-6 pb-4 border-b border-gray-100">Features & Location</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {formData.propertyType !== 'land' && (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Bedrooms</label>
                    <input type="number" min="0" name="bedrooms" value={formData.bedrooms} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Bathrooms</label>
                    <input type="number" min="0" name="bathrooms" value={formData.bathrooms} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Furnishing</label>
                    <select name="furnishing" value={formData.furnishing} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none">
                      <option value="unfurnished">Unfurnished</option>
                      <option value="semi-furnished">Semi-Furnished</option>
                      <option value="fully-furnished">Fully-Furnished</option>
                    </select>
                  </div>
                </>
              )}

              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Full Address *</label>
                <input required type="text" name="address" value={formData.address} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">City *</label>
                <input required type="text" name="city" value={formData.city} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">State *</label>
                <input required type="text" name="state" value={formData.state} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Pincode *</label>
                <input required type="text" name="pincode" value={formData.pincode} onChange={handleInputChange} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
              </div>

              {/* Location Picker Map */}
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">📍 Pin Location on Map</label>
                <p className="text-xs text-gray-500 mb-3">Click on the map or drag the marker to set the exact property location. This helps buyers find your property.</p>
                <LocationPicker
                  position={formData.latitude && formData.longitude ? [parseFloat(formData.latitude), parseFloat(formData.longitude)] : null}
                  onChange={({ lat, lng }) => {
                    setFormData(prev => ({
                      ...prev,
                      latitude: lat.toString(),
                      longitude: lng.toString(),
                    }));
                  }}
                />
              </div>

            </div>
          </div>

          {/* Section 3: Description & Amenities */}
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-6 pb-4 border-b border-gray-100">Additional Information</h2>
            
            <div className="grid grid-cols-1 gap-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Description *</label>
                <textarea required name="description" rows="5" value={formData.description} onChange={handleInputChange} placeholder="Describe the property, neighborhood, nearby facilities..." className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none"></textarea>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Amenities (comma separated)</label>
                <input type="text" name="amenities" value={formData.amenities} onChange={handleInputChange} placeholder="e.g. Gym, Swimming Pool, 24x7 Security, Parking" className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 outline-none" />
              </div>
            </div>
          </div>

          {/* Section 4: Images */}
          <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">Property Images</h2>
              <span className="text-sm text-gray-500">{images.length}/10 images added</span>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              
              {/* Upload Button */}
              {images.length < 10 && (
                <label className="cursor-pointer border-2 border-dashed border-primary-300 bg-primary-50 rounded-xl aspect-square flex flex-col items-center justify-center text-primary-600 hover:bg-primary-100 transition-colors">
                  <ImageIcon className="h-8 w-8 mb-2" />
                  <span className="text-sm font-medium">Add Image</span>
                  <input type="file" multiple className="hidden" onChange={handleImageChange} />
                </label>
              )}

              {/* Image Previews */}
              {previewUrls.map((url, idx) => (
                <div key={idx} className="relative aspect-square rounded-xl overflow-hidden group border border-gray-200">
                  <img src={url} alt={`Preview ${idx}`} className="w-full h-full object-cover" />
                  <button 
                    type="button" 
                    onClick={() => removeImage(idx)}
                    className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  {idx === 0 && (
                    <div className="absolute bottom-0 left-0 right-0 bg-gray-900/80 text-white text-[10px] uppercase tracking-wider font-bold text-center py-1">
                      Cover Image
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end pt-4 pb-12">
            <button
              type="button"
              onClick={() => navigate('/my-properties')}
              className="mr-4 px-8 py-4 font-semibold text-gray-600 hover:text-gray-900 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-primary-600 hover:bg-primary-700 text-white px-10 py-4 rounded-xl font-bold transition-colors shadow-lg disabled:opacity-70 flex items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="h-5 w-5 animate-spin rounded-full border-t-2 border-white"></div>
                  Publishing...
                </>
              ) : (
                <>
                  <Plus className="h-5 w-5" /> Publish Property
                </>
              )}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

export default CreatePropertyPage;
