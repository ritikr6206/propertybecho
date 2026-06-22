import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';
import { User, Briefcase, IndianRupee, FileText, CheckCircle, XCircle, ArrowLeft, Download, MessageCircle, Home } from 'lucide-react';

const TenantApplicationDetailsPage = () => {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!applicationId) {
      navigate('/rentals/my-applications');
      return;
    }
    fetchApplication();
  }, [applicationId, navigate]);

  const fetchApplication = async () => {
    try {
      const res = await api.get(`/rentals/application/${applicationId}`);
      if (res.data.success) {
        setApplication(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching application details', err);
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (!window.confirm("Are you sure you want to withdraw this application?")) return;
    setActionLoading(true);
    try {
      await api.patch(`/rentals/${applicationId}/withdraw`);
      fetchApplication();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to withdraw');
    } finally {
      setActionLoading(false);
    }
  };

  const handleChat = async () => {
    setActionLoading(true);
    try {
      const res = await api.post('/chats/conversations', { 
        propertyId: application.property._id
      });
      if (res.data.success) {
        navigate(`/messages?chat=${res.data.data._id}`);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to open chat');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'pending': return 'bg-blue-100 text-blue-700';
      case 'under_review': return 'bg-indigo-100 text-indigo-700';
      case 'documents_verified': return 'bg-purple-100 text-purple-700';
      case 'negotiating': return 'bg-yellow-100 text-yellow-700';
      case 'approved': return 'bg-green-100 text-green-700';
      case 'rejected': return 'bg-red-100 text-red-700';
      case 'withdrawn': return 'bg-gray-100 text-gray-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  if (loading) return <div className="p-12 text-center text-gray-500">Loading details...</div>;
  if (!application) return <div className="p-12 text-center text-red-500">Application not found.</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button onClick={() => navigate('/rentals/my-applications')} className="flex items-center text-sm font-medium text-gray-500 hover:text-gray-900 mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to My Applications
      </button>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Header */}
        <div className="p-6 sm:p-8 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-4">
             <div className="h-16 w-16 flex-shrink-0 bg-gray-100 rounded-lg overflow-hidden">
              {application.property?.images?.[0] ? (
                <img src={application.property.images[0].url} alt={application.property.title} className="h-full w-full object-cover" />
              ) : (
                <Home className="h-full w-full p-4 text-gray-400" />
              )}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Application Details</h1>
              <Link to={`/properties/${application.property?._id}`} className="text-primary-600 hover:text-primary-700 font-semibold mt-1">
                {application.property?.title}
              </Link>
            </div>
          </div>
          <span className={`px-4 py-1.5 rounded-full text-sm font-bold uppercase tracking-wider ${getStatusColor(application.status)}`}>
            {application.status.replace('_', ' ')}
          </span>
        </div>

        {/* Content */}
        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          
          <div className="md:col-span-2 space-y-8">
            <section>
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <Briefcase className="w-5 h-5 mr-2 text-gray-400" /> Financial & Employment Submitted
              </h3>
              <div className="bg-gray-50 p-5 rounded-xl space-y-4">
                <div className="flex justify-between border-b border-gray-200 pb-3">
                  <span className="text-gray-500">Monthly Income</span>
                  <span className="font-bold text-green-600">₹{application.monthlyIncome?.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between border-b border-gray-200 pb-3">
                  <span className="text-gray-500">Occupation</span>
                  <span className="font-medium text-gray-900">{application.occupation}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Employer</span>
                  <span className="font-medium text-gray-900">{application.employer || 'Not provided'}</span>
                </div>
              </div>
            </section>

            {application.message && (
              <section>
                <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                  <MessageCircle className="w-5 h-5 mr-2 text-gray-400" /> Message to Landlord
                </h3>
                <div className="bg-primary-50 p-5 rounded-xl text-primary-900 text-sm leading-relaxed border border-primary-100">
                  "{application.message}"
                </div>
              </section>
            )}

            {application.status === 'rejected' && application.rejectionReason && (
              <section>
                <h3 className="text-lg font-semibold text-red-900 mb-4">Rejection Reason</h3>
                <div className="bg-red-50 p-5 rounded-xl text-red-700 text-sm border border-red-100">
                  {application.rejectionReason}
                </div>
              </section>
            )}
            
            <section>
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <FileText className="w-5 h-5 mr-2 text-gray-400" /> Timeline
              </h3>
              <div className="bg-white border border-gray-200 rounded-xl p-5">
                <ul className="space-y-4">
                   {application.statusHistory && application.statusHistory.map((history, idx) => (
                      <li key={idx} className="flex items-start">
                        <div className="flex-shrink-0 mt-1">
                          <CheckCircle className="h-4 w-4 text-primary-500" />
                        </div>
                        <div className="ml-3">
                          <p className="text-sm font-medium text-gray-900 capitalize">{history.status.replace('_', ' ')}</p>
                          <p className="text-xs text-gray-500">{new Date(history.date || application.createdAt).toLocaleString()}</p>
                          {history.reason && <p className="text-xs text-red-500 mt-1">{history.reason}</p>}
                        </div>
                      </li>
                   ))}
                </ul>
              </div>
            </section>
          </div>

          {/* Documents & Actions */}
          <div className="space-y-6">
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center">
                <FileText className="w-4 h-4 mr-2" /> Documents Submitted
              </h3>
              {application.documents && application.documents.length > 0 ? (
                <ul className="space-y-3">
                  {application.documents.map((doc, idx) => (
                    <li key={idx}>
                      <a href={doc.url} target="_blank" rel="noreferrer" className="flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors group">
                        <FileText className="w-8 h-8 text-primary-500 mr-3" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">Document {idx + 1}</p>
                        </div>
                        <Download className="w-4 h-4 text-gray-400 group-hover:text-primary-600" />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-500">No documents provided.</p>
              )}
            </div>

            {/* Actions for Tenant */}
            <div className="bg-gray-50 rounded-xl p-5 border border-gray-200">
              <h3 className="font-semibold text-gray-900 mb-4">Application Actions</h3>
              <div className="flex flex-col gap-3">

                {(application.status === 'pending' || application.status === 'submitted' || application.status === 'under_review') && (
                  <button
                    onClick={handleWithdraw}
                    disabled={actionLoading}
                    className="w-full flex items-center justify-center py-2.5 px-4 rounded-lg bg-white border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    <XCircle className="w-5 h-5 mr-2" /> Withdraw Application
                  </button>
                )}

                {application.status === 'approved' && (
                  <div className="flex flex-col gap-3">
                    <div className="text-center text-green-700 font-medium p-3 bg-green-100 rounded-lg">
                      Congratulations! Your application is approved.
                    </div>
                    <button
                      onClick={handleChat}
                      disabled={actionLoading}
                      className="w-full flex items-center justify-center py-2.5 px-4 rounded-lg bg-primary-600 text-white font-medium hover:bg-primary-700 transition-colors disabled:opacity-50"
                    >
                      <MessageCircle className="w-5 h-5 mr-2" /> Chat with Landlord
                    </button>
                  </div>
                )}
                
                {application.status === 'withdrawn' && (
                  <div className="text-center text-gray-500 font-medium p-3 bg-gray-100 rounded-lg">
                    You have withdrawn this application.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TenantApplicationDetailsPage;
