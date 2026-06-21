import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../utils/api';
import { Users, FileText, Calendar, CheckCircle, XCircle } from 'lucide-react';

const PropertyApplicationsPage = () => {
  const { propertyId } = useParams();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApplications();
  }, [propertyId]);

  const fetchApplications = async () => {
    try {
      const res = await api.get(`/rentals/property/${propertyId}`);
      if (res.data.success) {
        setApplications(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching applications', err);
    } finally {
      setLoading(false);
    }
  };

  const pendingCount = applications.filter(a => ['pending', 'under_review'].includes(a.status)).length;

  if (loading) return <div className="max-w-7xl mx-auto px-4 py-12">Loading applicants...</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Rental Applications</h1>
          <p className="text-gray-500 mt-1">Review potential tenants for your property</p>
        </div>
        <Link to="/my-properties" className="mt-4 sm:mt-0 text-primary-600 hover:text-primary-700 font-medium">
          &larr; Back to My Properties
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg mr-4"><Users className="w-6 h-6" /></div>
          <div><p className="text-sm text-gray-500 font-medium">Total Applicants</p><p className="text-2xl font-bold text-gray-900">{applications.length}</p></div>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center">
          <div className="p-3 bg-yellow-50 text-yellow-600 rounded-lg mr-4"><FileText className="w-6 h-6" /></div>
          <div><p className="text-sm text-gray-500 font-medium">Pending Review</p><p className="text-2xl font-bold text-gray-900">{pendingCount}</p></div>
        </div>
      </div>

      {applications.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-100">
          <Users className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No applications yet</h3>
          <p className="text-gray-500">Wait for tenants to apply to this property.</p>
        </div>
      ) : (
        <div className="bg-white shadow-sm border border-gray-100 rounded-xl overflow-hidden">
          <ul className="divide-y divide-gray-200">
            {applications.map((app) => (
              <li key={app._id} className="hover:bg-gray-50 transition-colors">
                <Link to={`/rentals/application/${app._id}`} className="block p-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold text-lg">
                        {app.tenant?.name?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{app.tenant?.name}</p>
                        <p className="text-xs text-gray-500 flex items-center mt-1">
                          {app.occupation} • ₹{app.monthlyIncome?.toLocaleString('en-IN')}/mo income
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                        ${app.status === 'approved' ? 'bg-green-100 text-green-800' :
                          app.status === 'rejected' ? 'bg-red-100 text-red-800' :
                          app.status === 'withdrawn' ? 'bg-gray-100 text-gray-800' :
                          'bg-yellow-100 text-yellow-800'}
                      `}>
                        {app.status.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-gray-400 flex items-center">
                        <Calendar className="w-3 h-3 mr-1" />
                        {new Date(app.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default PropertyApplicationsPage;
