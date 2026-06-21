import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { Plus, Edit, Trash2, MapPin, Eye, ImageIcon, FileText } from 'lucide-react';

const MyPropertiesPage = () => {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchMyProperties = async () => {
    try {
      const res = await api.get('/properties/my-properties');
      if (res.data.success) {
        setProperties(res.data.properties);
      }
    } catch (error) {
      console.error("Error fetching my properties", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyProperties();
  }, []);

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this property? It will be deactivated.")) {
      try {
        await api.delete(`/properties/${id}`);
        // Remove from UI or re-fetch
        fetchMyProperties();
      } catch (error) {
        alert("Failed to delete property.");
      }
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Properties</h1>
            <p className="text-gray-500 mt-1">Manage all your property listings in one place.</p>
          </div>
          <Link 
            to="/properties/create"
            className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-xl font-medium transition-colors shadow-sm flex items-center gap-2"
          >
            <Plus className="h-5 w-5" /> Add New Property
          </Link>
        </div>

        {properties.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
            <div className="bg-gray-50 h-24 w-24 rounded-full flex items-center justify-center mx-auto mb-6">
              <Plus className="h-10 w-10 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Properties Yet</h3>
            <p className="text-gray-500 max-w-md mx-auto mb-6">
              You haven't listed any properties yet. Create your first listing to start receiving inquiries.
            </p>
            <Link 
              to="/properties/create"
              className="inline-flex items-center gap-2 bg-white border border-primary-600 text-primary-600 px-6 py-3 rounded-xl font-medium hover:bg-primary-50 transition-colors"
            >
              <Plus className="h-5 w-5" /> Create Listing
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-sm font-semibold text-gray-600 uppercase tracking-wider">
                    <th className="p-4 pl-6">Property Details</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Stats</th>
                    <th className="p-4 text-right pr-6">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {properties.map((property) => (
                    <tr key={property._id} className="hover:bg-gray-50/50 transition-colors group">
                      <td className="p-4 pl-6">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-lg bg-gray-100 overflow-hidden flex-shrink-0 border border-gray-200 flex items-center justify-center">
                            {property.images && property.images.length > 0 ? (
                              <img 
                                src={property.images[0].url} 
                                alt={property.title} 
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-6 w-6 text-gray-400" />
                            )}
                          </div>
                          <div>
                            <Link to={`/properties/${property._id}`} className="font-bold text-gray-900 hover:text-primary-600 line-clamp-1 mb-1">
                              {property.title}
                            </Link>
                            <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                              <MapPin className="h-3 w-3" /> {property.city}
                              <span className="px-1.5 py-0.5 bg-gray-100 rounded uppercase">{property.propertyType}</span>
                              <span className="px-1.5 py-0.5 bg-gray-100 rounded uppercase">{property.listingType}</span>
                            </div>
                            <div className="font-semibold text-gray-900">
                              ₹{property.price.toLocaleString('en-IN')}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                          ${property.status === 'available' ? 'bg-green-100 text-green-800' : 
                            property.status === 'sold' || property.status === 'rented' ? 'bg-blue-100 text-blue-800' : 
                            'bg-yellow-100 text-yellow-800'}
                        `}>
                          {property.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col gap-1.5 text-sm">
                          <div className="flex items-center text-gray-600">
                            <Eye className="h-4 w-4 text-gray-400 mr-1" /> {property.views || 0} views
                          </div>
                          {property.listingType === 'rent' && property.applicationStats && (
                            <div className="mt-2 space-y-1">
                              <div className="text-xs font-semibold text-gray-700">
                                Applications: {property.applicationStats.totalApplications}
                              </div>
                              <div className="flex gap-2 text-[10px] font-medium uppercase">
                                <span className="text-yellow-600 bg-yellow-50 px-1.5 py-0.5 rounded">
                                  Pending: {property.applicationStats.pendingApplications}
                                </span>
                                <span className="text-green-600 bg-green-50 px-1.5 py-0.5 rounded">
                                  Appr: {property.applicationStats.approvedApplications}
                                </span>
                                <span className="text-red-600 bg-red-50 px-1.5 py-0.5 rounded">
                                  Rej: {property.applicationStats.rejectedApplications}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-4 pr-6 text-right space-x-2">
                        <Link 
                          to={`/properties/${property._id}`}
                          className="p-2 inline-flex items-center justify-center text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                          title="View"
                        >
                          <Eye className="h-5 w-5" />
                        </Link>
                        {property.listingType === 'rent' && (
                          <Link 
                            to={`/rentals/property/${property._id}`}
                            className="inline-flex items-center justify-center text-xs font-medium text-white bg-primary-600 hover:bg-primary-700 px-3 py-1.5 rounded-lg transition-colors"
                          >
                            <FileText className="h-3 w-3 mr-1" />
                            View Applications {property.applicationStats?.totalApplications > 0 && `(${property.applicationStats.totalApplications})`}
                          </Link>
                        )}
                        {/* Edit and Delete to be implemented via modal or another page, here we use buttons */}
                        <button 
                          className="p-2 inline-flex items-center justify-center text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit"
                          onClick={() => alert("Edit functionality can be implemented by navigating to an edit form.")}
                        >
                          <Edit className="h-5 w-5" />
                        </button>
                        <button 
                          onClick={() => handleDelete(property._id)}
                          className="p-2 inline-flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyPropertiesPage;
