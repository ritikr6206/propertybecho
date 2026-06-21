import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Star, StarOff, ToggleLeft, ToggleRight, ExternalLink } from 'lucide-react';
import AdminSearchBar from '../../components/admin/AdminSearchBar';

const AdminPropertiesPage = () => {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchProperties = async () => {
    try {
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const res = await axios.get(`/api/admin/properties?page=${page}&limit=10&search=${searchTerm}`, config);
      setProperties(res.data.properties);
      setTotalPages(res.data.pages);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const delayDebounceFn = setTimeout(() => {
      fetchProperties();
    }, 500);
    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm, page]);

  const handleAction = async (propertyId, action) => {
    try {
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.patch(`/api/admin/properties/${propertyId}/${action}`, {}, config);
      fetchProperties();
    } catch (err) {
      alert(`Failed to ${action} property.`);
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4 sm:mb-0">Property Management</h1>
        <AdminSearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm} placeholder="Search properties..." />
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Property</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Owner</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price / Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Marketplace Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Listing Status</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr><td colSpan="6" className="px-6 py-10 text-center text-gray-500">Loading properties...</td></tr>
              ) : properties.length === 0 ? (
                <tr><td colSpan="6" className="px-6 py-10 text-center text-gray-500">No properties found.</td></tr>
              ) : (
                properties.map(property => (
                  <tr key={property._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <Link to={`/properties/${property._id}`} target="_blank" className="text-sm font-medium text-primary-600 hover:text-primary-800 flex items-center">
                          {property.title.length > 30 ? property.title.substring(0, 30) + '...' : property.title}
                          <ExternalLink className="w-3 h-3 ml-1" />
                        </Link>
                        <div className="text-xs text-gray-500 mt-1">{property.city}, {property.state}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{property.owner?.name || 'Unknown'}</div>
                      <div className="text-xs text-gray-500">{property.owner?.email || 'N/A'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-semibold text-gray-900">₹{property.price?.toLocaleString('en-IN')}</div>
                      <div className="text-xs text-gray-500 capitalize">{property.propertyType} • {property.listingType}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full capitalize ${
                        property.status === 'available' ? 'bg-green-100 text-green-800' :
                        property.status === 'sold' || property.status === 'rented' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {property.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${property.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          {property.isActive ? 'Active' : 'Inactive'}
                        </span>
                        {property.featured && (
                          <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">
                            Featured
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        {property.featured ? (
                          <button 
                            onClick={() => handleAction(property._id, 'unfeature')}
                            className="text-yellow-600 hover:text-yellow-900 bg-yellow-50 p-1.5 rounded-md"
                            title="Remove Featured"
                          >
                            <StarOff className="w-4 h-4" />
                          </button>
                        ) : (
                          <button 
                            onClick={() => handleAction(property._id, 'feature')}
                            className="text-yellow-600 hover:text-yellow-900 bg-yellow-50 p-1.5 rounded-md"
                            title="Mark Featured"
                          >
                            <Star className="w-4 h-4" />
                          </button>
                        )}

                        {property.isActive ? (
                          <button 
                            onClick={() => {
                              if(window.confirm('Are you sure you want to delist this property? It will be hidden from the marketplace.')) {
                                handleAction(property._id, 'deactivate')
                              }
                            }}
                            className="text-red-600 hover:text-red-900 bg-red-50 px-3 py-1.5 rounded-md flex items-center text-xs font-semibold"
                            title="Delist Property"
                          >
                            <ToggleLeft className="w-4 h-4 mr-1" /> Delist
                          </button>
                        ) : (
                          <button 
                            onClick={() => {
                              if(window.confirm('Are you sure you want to relist this property? It will appear back on the marketplace.')) {
                                handleAction(property._id, 'activate')
                              }
                            }}
                            className="text-green-600 hover:text-green-900 bg-green-50 px-3 py-1.5 rounded-md flex items-center text-xs font-semibold"
                            title="Relist Property"
                          >
                            <ToggleRight className="w-4 h-4 mr-1" /> Relist
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="bg-white px-4 py-3 border-t border-gray-200 flex items-center justify-between sm:px-6">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-sm text-gray-700">Page {page} of {totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPropertiesPage;
