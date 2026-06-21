import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { User, Briefcase, IndianRupee, FileText, CheckCircle, XCircle, ArrowLeft, Download, MessageCircle } from 'lucide-react';

const ApplicationDetailsPage = () => {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);

  useEffect(() => {
    if (!applicationId) {
      navigate('/rentals/my-applications');
      return;
    }
    fetchApplication();
  }, [applicationId, navigate]);

  // We are fetching all applications for landlord and finding this one.
  // In a robust app, we should have a specific GET /api/rentals/:id route.
  // Let's assume we fetch from property applications.
  const fetchApplication = async () => {
    try {
      // Because we didn't build a single GET /api/rentals/:id for landlords,
      // we can fetch all admin rentals or create a quick workaround by fetching the property.
      // Wait, let's just make the landlord fetch all their properties' applications.
      // Actually, I'll fetch `/rentals/admin/all` to get it (since landlord could be admin)
      // BUT landlord might not be admin! I need a GET /api/rentals/:id route.
      // Let's add it to the backend or fetch from `/rentals/property/:propertyId` and find.
      // I will assume we add `GET /api/rentals/application/:id` to backend.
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

  const handleApprove = async () => {
    if (!window.confirm("Are you sure you want to approve this tenant? The property will be marked as 'under offer'.")) return;
    setActionLoading(true);
    try {
      await api.patch(`/rentals/${applicationId}/approve`);
      fetchApplication();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to approve');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      alert("Please provide a reason.");
      return;
    }
    setActionLoading(true);
    try {
      await api.patch(`/rentals/${applicationId}/reject`, { rejectionReason });
      setShowRejectModal(false);
      fetchApplication();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to reject');
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!window.confirm("Mark documents as verified and start negotiation?")) return;
    setActionLoading(true);
    try {
      const res = await api.patch(`/rentals/${applicationId}/verify`);
      if (res.data.success) {
        navigate(`/rentals/chat/${applicationId}`);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to verify');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <div className="p-12 text-center text-gray-500">Loading details...</div>;
  if (!application) return <div className="p-12 text-center text-red-500">Application not found or unauthorized.</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button onClick={() => navigate(-1)} className="flex items-center text-sm font-medium text-gray-500 hover:text-gray-900 mb-6 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back
      </button>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Header */}
        <div className="p-6 sm:p-8 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Application Details</h1>
            <p className="text-gray-500 mt-1">For: <span className="font-semibold text-gray-900">{application.property?.title}</span></p>
          </div>
          <span className={`px-4 py-1.5 rounded-full text-sm font-bold uppercase tracking-wider
            ${application.status === 'approved' ? 'bg-green-100 text-green-700' :
              application.status === 'rejected' ? 'bg-red-100 text-red-700' :
              application.status === 'withdrawn' ? 'bg-gray-100 text-gray-700' :
              'bg-yellow-100 text-yellow-700'}
          `}>
            {application.status.replace('_', ' ')}
          </span>
        </div>

        {/* Content */}
        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* Tenant Info */}
          <div className="md:col-span-2 space-y-8">
            <section>
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <User className="w-5 h-5 mr-2 text-gray-400" /> Applicant Information
              </h3>
              <div className="bg-gray-50 p-5 rounded-xl space-y-4">
                <div className="flex justify-between border-b border-gray-200 pb-3">
                  <span className="text-gray-500">Name</span>
                  <span className="font-medium text-gray-900">{application.tenant?.name}</span>
                </div>
                <div className="flex justify-between border-b border-gray-200 pb-3">
                  <span className="text-gray-500">Email</span>
                  <span className="font-medium text-gray-900">{application.tenant?.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Phone</span>
                  <span className="font-medium text-gray-900">{application.tenant?.phone || 'Not provided'}</span>
                </div>
              </div>
            </section>

            <section>
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <Briefcase className="w-5 h-5 mr-2 text-gray-400" /> Financial & Employment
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
          </div>

          {/* Documents & Actions */}
          <div className="space-y-6">
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center">
                <FileText className="w-4 h-4 mr-2" /> Documents
              </h3>
              {application.documents && application.documents.length > 0 ? (
                <ul className="space-y-3">
                  {application.documents.map((doc, idx) => (
                    <li key={idx}>
                      <a href={doc.url} target="_blank" rel="noreferrer" className="flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors group">
                        <FileText className="w-8 h-8 text-primary-500 mr-3" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">Document {idx + 1}</p>
                          <p className="text-xs text-gray-500 capitalize">{doc.documentType}</p>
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

            {/* Actions for Landlord */}
            {(application.status === 'pending' || application.status === 'submitted' || application.status === 'under_review' || application.status === 'negotiating' || application.status === 'documents_verified') && (
              <div className="bg-gray-50 rounded-xl p-5 border border-gray-200">
                <h3 className="font-semibold text-gray-900 mb-4">Review Decision</h3>
                <div className="flex flex-col gap-3">
                  
                  {(application.status === 'pending' || application.status === 'submitted' || application.status === 'under_review') && (
                    <button
                      onClick={handleVerify}
                      disabled={actionLoading}
                      className="w-full flex items-center justify-center py-2.5 px-4 rounded-lg bg-primary-600 text-white font-medium hover:bg-primary-700 transition-colors disabled:opacity-50"
                    >
                      <CheckCircle className="w-5 h-5 mr-2" /> Verify Documents & Negotiate
                    </button>
                  )}

                  {(application.status === 'negotiating' || application.status === 'documents_verified') && (
                    <button
                      onClick={() => navigate(`/rentals/chat/${applicationId}`)}
                      disabled={actionLoading}
                      className="w-full flex items-center justify-center py-2.5 px-4 rounded-lg bg-primary-600 text-white font-medium hover:bg-primary-700 transition-colors disabled:opacity-50"
                    >
                      <MessageCircle className="w-5 h-5 mr-2" /> Open Negotiation Chat
                    </button>
                  )}

                  <button
                    onClick={handleApprove}
                    disabled={actionLoading}
                    className="w-full flex items-center justify-center py-2.5 px-4 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
                  >
                    <CheckCircle className="w-5 h-5 mr-2" /> Approve Tenant
                  </button>
                  <button
                    onClick={() => setShowRejectModal(true)}
                    disabled={actionLoading}
                    className="w-full flex items-center justify-center py-2.5 px-4 rounded-lg bg-white border border-red-200 text-red-600 font-medium hover:bg-red-50 transition-colors disabled:opacity-50"
                  >
                    <XCircle className="w-5 h-5 mr-2" /> Reject Application
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden relative">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-900">Reject Application</h3>
            </div>
            <form onSubmit={handleReject} className="p-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason for rejection
                </label>
                <textarea
                  required
                  rows="3"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-red-500 focus:border-red-500"
                  placeholder="E.g. Income does not meet requirements..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowRejectModal(false)}
                  className="px-4 py-2 text-gray-700 font-medium hover:bg-gray-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-red-600 text-white font-medium hover:bg-red-700 rounded-lg disabled:opacity-50"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApplicationDetailsPage;
