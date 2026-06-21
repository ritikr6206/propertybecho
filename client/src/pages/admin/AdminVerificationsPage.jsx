import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ShieldCheck, FileText, CheckCircle, XCircle, AlertCircle, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';

const AdminVerificationsPage = () => {
  const [verifications, setVerifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pending'); // pending, approved, rejected
  
  // Modal state
  const [selectedVerification, setSelectedVerification] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [remarks, setRemarks] = useState('');

  const fetchVerifications = async (statusTab) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      // Map tabs to backend statuses
      const statusQuery = statusTab === 'pending' ? 'pending' : statusTab;
      const res = await axios.get(`/api/admin/verifications?status=${statusQuery}`, config);
      setVerifications(res.data.verifications);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVerifications(activeTab);
  }, [activeTab]);

  const handleAction = async (status) => {
    if ((status === 'needs_changes' || status === 'rejected') && !remarks.trim()) {
      alert('Remarks are required for this action.');
      return;
    }

    try {
      setActionLoading(true);
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.put(`/api/admin/verifications/${selectedVerification._id}/status`, {
        status,
        remarks: remarks.trim()
      }, config);
      
      closeModal();
      fetchVerifications(activeTab);
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const openModal = (verification) => {
    setSelectedVerification(verification);
    setRemarks(verification.adminRemarks || '');
  };

  const closeModal = () => {
    setSelectedVerification(null);
    setRemarks('');
  };

  const renderTabs = () => (
    <div className="flex border-b border-gray-200 mb-6">
      {['pending', 'approved', 'rejected'].map(tab => (
        <button
          key={tab}
          onClick={() => setActiveTab(tab)}
          className={`py-3 px-6 font-medium text-sm border-b-2 transition-colors ${
            activeTab === tab 
              ? 'border-primary-500 text-primary-600' 
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          {tab.charAt(0).toUpperCase() + tab.slice(1)}
        </button>
      ))}
    </div>
  );

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Verification Management</h1>
        <p className="text-gray-600 text-sm">Review property documents and approve or reject listings.</p>
      </div>

      {renderTabs()}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Property & Owner</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr><td colSpan="4" className="px-6 py-10 text-center text-gray-500">Loading...</td></tr>
              ) : verifications.length === 0 ? (
                <tr><td colSpan="4" className="px-6 py-10 text-center text-gray-500">No verifications found in this category.</td></tr>
              ) : (
                verifications.map(v => (
                  <tr key={v._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">
                        {v.property ? v.property.title : <span className="text-red-500">Deleted Property</span>}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        Owner: {v.owner?.name || 'Unknown'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        v.status === 'approved' ? 'bg-green-100 text-green-800' :
                        v.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {v.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(v.submittedAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button 
                        onClick={() => openModal(v)}
                        className="text-primary-600 hover:text-primary-900 flex items-center justify-end w-full"
                      >
                        <Eye className="w-4 h-4 mr-1" /> View Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Overlay */}
      {selectedVerification && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75" onClick={closeModal} />
            <span className="hidden sm:inline-block sm:align-middle sm:h-screen">&#8203;</span>
            <div className="inline-block px-4 pt-5 pb-4 overflow-hidden text-left align-bottom transition-all transform bg-white rounded-lg shadow-xl sm:my-8 sm:align-middle sm:max-w-3xl sm:w-full sm:p-6">
              
              <div className="mb-4">
                <h3 className="text-xl font-bold text-gray-900">Review Verification Request</h3>
                <p className="text-sm text-gray-500">
                  {selectedVerification.property ? selectedVerification.property.title : 'Deleted Property'}
                </p>
              </div>

              {/* Documents Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {selectedVerification.documents.map((doc, idx) => (
                  <div key={idx} className="border border-gray-200 rounded-lg p-4 flex flex-col">
                    <div className="font-semibold text-gray-800 mb-2 capitalize">{doc.documentType.replace('_', ' ')}</div>
                    <div className="flex-1 flex items-center justify-center bg-gray-100 rounded mb-4 overflow-hidden h-40">
                      {doc.url.toLowerCase().endsWith('.pdf') ? (
                        <FileText className="w-16 h-16 text-gray-400" />
                      ) : (
                        <img src={doc.url} alt="Document" className="object-cover h-full w-full" />
                      )}
                    </div>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-center w-full bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium py-2 px-4 rounded transition"
                    >
                      View Full Size
                    </a>
                  </div>
                ))}
              </div>

              {/* Remarks Box */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Admin Remarks / Rejection Notes
                </label>
                <textarea
                  className="w-full border border-gray-300 rounded-md shadow-sm p-3 focus:ring-primary-500 focus:border-primary-500"
                  rows="3"
                  placeholder="Enter remarks for the user (required for rejection/needs changes)..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                ></textarea>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 sm:mt-6 sm:flex sm:flex-row-reverse gap-3">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleAction('approved')}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-green-600 text-base font-medium text-white hover:bg-green-700 focus:outline-none sm:w-auto sm:text-sm"
                >
                  <CheckCircle className="w-5 h-5 mr-2" />
                  Approve
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleAction('rejected')}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none sm:mt-0 sm:w-auto sm:text-sm"
                >
                  <XCircle className="w-5 h-5 mr-2" />
                  Reject
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleAction('needs_changes')}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-yellow-500 text-base font-medium text-white hover:bg-yellow-600 focus:outline-none sm:mt-0 sm:w-auto sm:text-sm"
                >
                  <AlertCircle className="w-5 h-5 mr-2" />
                  Request Changes
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none sm:mt-0 sm:w-auto sm:text-sm mr-auto"
                >
                  Cancel
                </button>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminVerificationsPage;
