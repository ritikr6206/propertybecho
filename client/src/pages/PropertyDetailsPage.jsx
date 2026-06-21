import React, { useState, useEffect, useContext } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import PropertyCard from '../components/PropertyCard';
import OfferModal from '../components/OfferModal';
import { AuthContext } from '../context/AuthContext';
import { Home, Bed, Bath, Square, MapPin, Check, Heart, Share2, AlertCircle, Phone, MessageCircle, Banknote, ShieldCheck, FileText, CheckCircle, User, Clock } from 'lucide-react';
import PropertyMap from '../components/PropertyMap';
import NearbyAmenities from '../components/NearbyAmenities';

const PropertyDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [property, setProperty] = useState(null);
  const [similarProperties, setSimilarProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(null);
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [messageLoading, setMessageLoading] = useState(false);
  const [myApplication, setMyApplication] = useState(null);

  const fetchMyApplicationStatus = async () => {
    try {
      const res = await api.get(`/rentals/property/${id}/my-application`);
      if (res.data.success && res.data.hasApplied) {
        setMyApplication(res.data);
        console.log("My Application:", res.data);
      }
    } catch (error) {
      console.error('Error fetching my application status', error);
    }
  };

  useEffect(() => {
    if (user && property && property.listingType === 'rent' && user._id !== property.owner?._id) {
      fetchMyApplicationStatus();
    }
  }, [user, property, id]);

  const handleMessageSeller = async () => {
    setMessageLoading(true);
    try {
      const res = await api.post('/chats/conversations', { propertyId: property._id });
      if (res.data.success) {
        navigate(`/chats/${res.data.data._id}`);
      }
    } catch (err) {
      alert(err.response?.data?.error || "Failed to start conversation");
    } finally {
      setMessageLoading(false);
    }
  };

  useEffect(() => {
    const fetchPropertyDetails = async () => {
      setLoading(true);
      window.scrollTo(0, 0);
      try {
        const [propRes, similarRes] = await Promise.all([
          api.get(`/properties/${id}`),
          api.get(`/properties/${id}/similar?limit=3`)
        ]);

        if (propRes.data.success) {
          const propData = propRes.data.property;
          setProperty(propData);
          
          // Set cover image or first image as active
          const cover = propData.images?.find(img => img.isCover) || propData.images?.[0];
          setActiveImage(cover?.url || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&q=80&w=1200');
        }

        if (similarRes.data.success) {
          setSimilarProperties(similarRes.data.properties);
        }
      } catch (error) {
        console.error("Failed to fetch property details", error);
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchPropertyDetails();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="h-12 w-12 animate-spin rounded-full border-t-4 border-primary-500"></div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Property Not Found</h2>
        <p className="text-gray-500 mb-6">The property you are looking for does not exist or has been removed.</p>
        <Link to="/properties" className="bg-primary-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-primary-700 transition-colors">
          Back to Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      
      {/* Breadcrumb & Title Area */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
            <Link to="/" className="hover:text-primary-600">Home</Link>
            <span>/</span>
            <Link to="/properties" className="hover:text-primary-600">Properties</Link>
            <span>/</span>
            <span className="text-gray-900 font-medium truncate">{property.title}</span>
          </div>

          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="bg-primary-100 text-primary-700 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                  For {property.listingType}
                </span>
                <span className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                  {property.propertyType}
                </span>
                {property.isFeatured && (
                  <span className="bg-amber-100 text-amber-700 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                    Featured
                  </span>
                )}
              </div>
              
              {property.verificationLevel && ['document_verified', 'fully_verified'].includes(property.verificationLevel) && (
                <div className="flex items-center gap-2 mb-3 bg-green-50 text-green-700 px-3 py-1.5 rounded-lg border border-green-200 inline-flex">
                  <ShieldCheck className="w-5 h-5 text-green-600" />
                  <span className="font-semibold text-sm">Verified Property</span>
                  {property.verifiedAt && (
                    <span className="text-xs text-green-600 ml-2 border-l border-green-300 pl-2">
                      Verified On: {new Date(property.verifiedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </span>
                  )}
                </div>
              )}

              <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">{property.title}</h1>
              <div className="flex items-center text-gray-500">
                <MapPin className="h-5 w-5 mr-1 text-gray-400" />
                <span>{property.address}, {property.city}, {property.state} {property.pincode}</span>
              </div>
            </div>
            
            <div className="bg-gray-900 text-white px-6 py-4 rounded-2xl shadow-lg inline-block">
              <div className="text-sm text-gray-400 mb-1">Price</div>
              <div className="text-3xl font-bold">
                ₹{property.price.toLocaleString('en-IN')}
                {property.listingType === 'rent' && <span className="text-xl text-gray-400 font-medium"> /mo</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="flex flex-col lg:flex-row gap-8">
          
          {/* Main Content: Images & Details */}
          <div className="lg:w-2/3 space-y-8">
            
            {/* Image Gallery */}
            <div className="bg-white p-2 rounded-2xl shadow-sm border border-gray-100">
              <div className="aspect-[16/9] md:aspect-[21/9] rounded-xl overflow-hidden mb-2 bg-gray-100">
                <img src={activeImage} alt="Property" className="w-full h-full object-cover" />
              </div>
              {property.images && property.images.length > 0 && (
                <div className="flex gap-2 overflow-x-auto p-1 pb-2 scrollbar-hide">
                  {property.images.map((img) => (
                    <button 
                      key={img._id} 
                      onClick={() => setActiveImage(img.url)}
                      className={`flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border-2 transition-all ${activeImage === img.url ? 'border-primary-500 opacity-100' : 'border-transparent opacity-60 hover:opacity-100'}`}
                    >
                      <img src={img.url} alt="Thumbnail" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Key Features Overview */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 flex flex-wrap gap-y-8 justify-between text-center divide-x divide-gray-100">
              {(property.propertyType === 'flat' || property.propertyType === 'house') && (
                <>
                  <div className="flex-1 px-4">
                    <Bed className="h-8 w-8 text-primary-500 mx-auto mb-2" />
                    <div className="text-2xl font-bold text-gray-900">{property.bedrooms}</div>
                    <div className="text-sm text-gray-500 uppercase tracking-wide">Bedrooms</div>
                  </div>
                  <div className="flex-1 px-4">
                    <Bath className="h-8 w-8 text-primary-500 mx-auto mb-2" />
                    <div className="text-2xl font-bold text-gray-900">{property.bathrooms}</div>
                    <div className="text-sm text-gray-500 uppercase tracking-wide">Bathrooms</div>
                  </div>
                </>
              )}
              <div className="flex-1 px-4">
                <Square className="h-8 w-8 text-primary-500 mx-auto mb-2" />
                <div className="text-2xl font-bold text-gray-900">{property.area}</div>
                <div className="text-sm text-gray-500 uppercase tracking-wide">{property.areaUnit}</div>
              </div>
              {property.furnishing && (
                <div className="flex-1 px-4 hidden sm:block">
                  <CheckCircle className="h-8 w-8 text-primary-500 mx-auto mb-2" />
                  <div className="text-lg font-bold text-gray-900 capitalize mt-1">{property.furnishing.replace('-', ' ')}</div>
                  <div className="text-sm text-gray-500 uppercase tracking-wide">Furnishing</div>
                </div>
              )}
            </div>

            {/* Description */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
              <h3 className="text-xl font-bold text-gray-900 mb-6">Property Description</h3>
              <div className="text-gray-600 leading-relaxed whitespace-pre-line">
                {property.description}
              </div>
            </div>

            {/* Amenities */}
            {property.amenities && property.amenities.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
                <h3 className="text-xl font-bold text-gray-900 mb-6">Amenities</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {property.amenities.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-primary-500" />
                      <span className="text-gray-700 capitalize">{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Property Location Map */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
              <h3 className="text-xl font-bold text-gray-900 mb-6">Property Location</h3>
              <div className="mb-4 flex items-center gap-2 text-gray-600">
                <MapPin className="h-5 w-5 text-primary-500" />
                <span>{property.address}, {property.city}, {property.state} {property.pincode}</span>
              </div>
              <PropertyMap
                coordinates={property.location?.coordinates}
                address={`${property.address}, ${property.city}, ${property.state} ${property.pincode}`}
                title={property.title}
              />
            </div>

            {/* Nearby Amenities */}
            {property.location?.coordinates && property.location.coordinates[0] !== 0 && property.location.coordinates[1] !== 0 && (
              <NearbyAmenities
                latitude={property.location.coordinates[1]}
                longitude={property.location.coordinates[0]}
              />
            )}
          </div>

          {/* Sidebar: Seller Info & Actions */}
          <div className="lg:w-1/3 space-y-8">
            
            {/* Contact Seller Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 sticky top-24">
              <h3 className="text-lg font-bold text-gray-900 mb-6">Contact Seller</h3>
              
              <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
                {property.owner?.profileImage ? (
                  <img src={property.owner.profileImage} alt={property.owner.name} className="h-16 w-16 rounded-full object-cover" />
                ) : (
                  <div className="h-16 w-16 bg-primary-100 rounded-full flex items-center justify-center">
                    <User className="h-8 w-8 text-primary-600" />
                  </div>
                )}
                <div>
                  <h4 className="font-bold text-gray-900 text-lg">{property.owner?.name}</h4>
                  <p className="text-gray-500 text-sm flex items-center gap-1">
                    <CheckCircle className="h-4 w-4 text-green-500" /> Verified Owner
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {property.owner?.phone && (
                  <button className="w-full flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white py-4 rounded-xl font-bold transition-colors">
                    <Phone className="h-5 w-5" /> {property.owner.phone}
                  </button>
                )}
                
                {user && user._id !== property.owner?._id && (
                  <div className="mt-4 flex flex-col gap-2">
                    <div className="flex gap-3">
                      <button 
                        onClick={handleMessageSeller}
                        disabled={messageLoading}
                        className="flex-1 flex items-center justify-center gap-2 bg-primary-50 border border-primary-200 text-primary-700 hover:bg-primary-100 py-3 rounded-xl font-bold transition-colors"
                      >
                        <MessageCircle className="h-5 w-5" /> Message
                      </button>

                      {property.status === 'available' && (
                        property.listingType === 'rent' ? (
                          myApplication ? (
                             <button 
                               onClick={() => navigate(`/rentals/my-applications/${myApplication.applicationId}`)}
                               className="flex-1 flex items-center justify-center gap-2 border border-primary-600 bg-white text-primary-600 hover:bg-primary-50 py-3 rounded-xl font-bold transition-colors shadow-sm"
                             >
                               <CheckCircle className="h-5 w-5" /> View My Application
                             </button>
                          ) : (
                            <button 
                              onClick={() => navigate(`/rentals/apply/${property._id}`)}
                              className="flex-1 flex items-center justify-center gap-2 bg-white border border-primary-600 text-primary-600 hover:bg-primary-50 py-3 rounded-xl font-bold transition-colors shadow-sm"
                            >
                              <FileText className="h-5 w-5" /> Apply for Rent
                            </button>
                          )
                        ) : (
                          <button 
                            onClick={() => setIsOfferModalOpen(true)}
                            className="flex-1 flex items-center justify-center gap-2 bg-white border border-primary-600 text-primary-600 hover:bg-primary-50 py-3 rounded-xl font-bold transition-colors shadow-sm"
                          >
                            <Banknote className="h-5 w-5" /> Make Offer
                          </button>
                        )
                      )}
                    </div>
                    
                    {property.status === 'available' && property.listingType === 'rent' && myApplication && (
                      <div className="flex justify-end mt-1">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide
                          ${myApplication.status === 'approved' ? 'bg-green-100 text-green-800' :
                            myApplication.status === 'rejected' ? 'bg-red-100 text-red-800' :
                            myApplication.status === 'negotiating' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-blue-100 text-blue-800'}`}
                        >
                          Status: {myApplication.status.replace('_', ' ')}
                        </span>
                      </div>
                    )}
                  </div>
                )}


                {/* Owner Actions */}
                {user && property.owner && user._id === property.owner._id && (
                  <div className="mt-6 pt-6 border-t border-gray-100 flex flex-col gap-3">
                    {property.listingType === 'rent' && (
                      <Link 
                        to={`/rentals/property/${property._id}`}
                        className="w-full flex items-center justify-center gap-2 bg-primary-600 text-white hover:bg-primary-700 py-3 rounded-xl font-bold transition-colors shadow-sm"
                      >
                        <FileText className="h-5 w-5" /> View Rental Applications
                      </Link>
                    )}
                    {(!property.verificationLevel || property.verificationLevel === 'none') && (
                      <Link 
                        to={`/properties/${property._id}/verify`}
                        className="w-full flex items-center justify-center gap-2 bg-green-50 border border-green-200 text-green-700 hover:bg-green-100 py-3 rounded-xl font-bold transition-colors shadow-sm"
                      >
                        <ShieldCheck className="h-5 w-5 text-green-600" /> Get Property Verified
                      </Link>
                    )}
                  </div>
                )}
                
                <div className="flex items-center justify-center gap-2 text-sm text-gray-500 mt-6 pt-4 border-t border-gray-100">
                  <Clock className="h-4 w-4" /> Listed on {new Date(property.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Similar Properties */}
        {similarProperties.length > 0 && (
          <div className="mt-16 mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-8">Similar Properties You May Like</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {similarProperties.map(prop => (
                <PropertyCard key={prop._id} property={prop} />
              ))}
            </div>
          </div>
        )}

      </div>
      
      <OfferModal 
        isOpen={isOfferModalOpen} 
        onClose={() => setIsOfferModalOpen(false)} 
        property={property} 
        onSuccess={() => {
          alert("Your offer was submitted successfully!");
        }}
      />
    </div>
  );
};

export default PropertyDetailsPage;
