import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { ShieldCheck, AlertTriangle, FileText, ExternalLink, Loader } from 'lucide-react';

const MyVerificationsPage = () => {
  const [verifications, setVerifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchVerifications();
  }, []);

  const fetchVerifications = async () => {
    try {
      setLoading(true);
      const res = await api.get('/verifications/my');
      if (res.data.success) {
        setVerifications(res.data.verifications);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load verifications');
    } finally {
      setLoading(false);
    }
  };

  const statusColors = {
    draft: 'bg-gray-100 text-gray-800 border-gray-200',
    submitted: 'bg-blue-50 text-blue-700 border-blue-200',
    under_review: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    needs_changes: 'bg-orange-50 text-orange-700 border-orange-200',
    approved: 'bg-green-50 text-green-700 border-green-200',
    rejected: 'bg-red-50 text-red-700 border-red-200'
  };

  const statusLabels = {
    draft: 'Draft',
    submitted: 'Submitted',
    under_review: 'Under Review',
    needs_changes: 'Needs Changes',
    approved: 'Approved',
    rejected: 'Rejected'
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader className="w-10 h-10 text-primary-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center">
              <ShieldCheck className="w-8 h-8 text-primary-600 mr-3" />
              My Verifications
            </h1>
            <p className="mt-2 text-gray-600">
              Track the verification status of your properties.
            </p>
          </div>
          <Link to="/my-properties" className="btn btn-outline border-gray-300 text-gray-700 hover:bg-gray-50">
            View My Properties
          </Link>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 text-red-700 p-4 rounded-lg flex items-center">
            <AlertTriangle className="h-5 w-5 mr-2" />
            {error}
          </div>
        )}

        {verifications.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-12 text-center border border-gray-100">
            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <FileText className="h-10 w-10 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No Verifications Yet</h3>
            <p className="text-gray-500 mb-8 max-w-md mx-auto">
              You haven't submitted any properties for verification. Verifying your property increases buyer trust and visibility.
            </p>
            <Link to="/my-properties" className="btn btn-primary">
              Go to My Properties
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <ul className="divide-y divide-gray-200">
              {verifications.map((verification) => (
                <li key={verification._id} className="p-6 hover:bg-gray-50 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-1">
                        {verification.property ? (
                          <Link to={`/properties/${verification.property._id}`} className="text-lg font-bold text-gray-900 hover:text-primary-600 truncate max-w-xs sm:max-w-md">
                            {verification.property.title}
                          </Link>
                        ) : (
                          <span className="text-lg font-bold text-red-500 italic">
                            Deleted Property
                          </span>
                        )}
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusColors[verification.status]}`}>
                          {statusLabels[verification.status]}
                        </span>
                      </div>
                      
                      <div className="text-sm text-gray-500 flex items-center flex-wrap gap-4 mt-2">
                        <span>
                          <span className="font-medium text-gray-700">Location:</span> {verification.property ? `${verification.property.city}, ${verification.property.state}` : 'N/A'}
                        </span>
                        <span>
                          <span className="font-medium text-gray-700">Submitted:</span> {formatDate(verification.submittedAt)}
                        </span>
                        {verification.reviewedAt && (
                          <span>
                            <span className="font-medium text-gray-700">Last Reviewed:</span> {formatDate(verification.reviewedAt)}
                          </span>
                        )}
                        <span>
                          <span className="font-medium text-gray-700">Documents:</span> {verification.documents.length} uploaded
                        </span>
                      </div>

                      {['needs_changes', 'rejected'].includes(verification.status) && verification.adminRemarks && (
                        <div className="mt-4 bg-red-50/50 rounded-lg p-3 border border-red-100">
                          <p className="text-sm text-red-800">
                            <span className="font-semibold">Admin Remarks:</span> {verification.adminRemarks}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 sm:mt-0 sm:ml-6 flex items-center space-x-3">
                      {['needs_changes', 'rejected'].includes(verification.status) ? (
                        <Link
                          to={`/properties/${verification.property._id}/verify`}
                          className="btn btn-primary py-2 px-4 text-sm"
                        >
                          Resubmit Documents
                        </Link>
                      ) : (
                        <Link
                          to={`/properties/${verification.property._id}/verify`}
                          className="text-primary-600 hover:text-primary-800 font-medium text-sm flex items-center"
                        >
                          View Status <ExternalLink className="w-4 h-4 ml-1" />
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyVerificationsPage;
