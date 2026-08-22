import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Shield, AlertTriangle, CheckCircle, Clock, ExternalLink, RefreshCw, Search, Ban, XCircle } from 'lucide-react';

const AdminFraudReportDetailPage = () => {
  const { id } = useParams();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [actionNotes, setActionNotes] = useState('');
  const [activeAction, setActiveAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    fetchReport();
  }, [id]);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const { data } = await axios.get(`/api/fraud-reports/${id}`, config);
      setReport(data.report);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load report details.');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (status, requiresNotes = false) => {
    if (requiresNotes && activeAction !== status) {
      setActiveAction(status);
      setActionNotes('');
      return;
    }

    if (requiresNotes && !actionNotes.trim()) {
      alert('Review notes are required for this action.');
      return;
    }

    if (status === 'confirmed' || status === 'action_taken') {
      if (!window.confirm(`Are you sure you want to proceed with this action?`)) {
        return;
      }
    }

    try {
      setActionLoading(true);
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.put(`/api/fraud-reports/${id}/status`, { status, reviewNotes: actionNotes }, config);
      
      setActionNotes('');
      setActiveAction(null);
      fetchReport();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReAnalyze = async () => {
    try {
      setAnalyzing(true);
      const token = localStorage.getItem('token');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.post(`/api/fraud-reports/analyze/${report.property._id}`, {}, config);
      fetchReport();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to re-analyze property.');
    } finally {
      setAnalyzing(false);
    }
  };

  const getRiskColor = (level) => {
    switch (level) {
      case 'none': return 'bg-green-100 text-green-800';
      case 'low': return 'bg-blue-100 text-blue-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'high': return 'bg-orange-100 text-orange-800';
      case 'critical': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'under_review': return 'bg-blue-100 text-blue-800';
      case 'confirmed': return 'bg-red-100 text-red-800';
      case 'dismissed': return 'bg-green-100 text-green-800';
      case 'action_taken': return 'bg-gray-800 text-white';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getScoreColor = (score) => {
    if (score < 30) return 'text-green-600';
    if (score < 70) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (loading) {
    return <div className="p-6 text-center text-gray-500">Loading report details...</div>;
  }

  if (error || !report) {
    return <div className="p-6 text-center text-red-500">{error || 'Report not found'}</div>;
  }

  const { property, owner } = report;

  return (
    <div className="space-y-6">
      {/* Section 1: Header */}
      <div>
        <Link to="/admin/fraud-reports" className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back to Fraud Reports
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900">Fraud Report — {property?.title || 'Unknown Property'}</h1>
          <div className="flex items-center gap-2">
            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getRiskColor(report.riskLevel)}`}>
              Risk: {report.riskLevel}
            </span>
            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(report.status)}`}>
              Status: {report.status.replace('_', ' ')}
            </span>
          </div>
        </div>
      </div>

      {/* Section 2: Property & Owner Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Property Details</h2>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="w-32 h-32 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
              {property?.images?.[0]?.url ? (
                <img src={property.images[0].url} alt={property.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-400">No Image</div>
              )}
            </div>
            <div className="flex-1 space-y-2">
              <h3 className="font-medium text-gray-900">{property?.title || 'N/A'}</h3>
              <p className="text-sm text-gray-500">
                {property?.propertyType} • {property?.listingType}
              </p>
              <p className="text-sm text-gray-900 font-semibold">₹{property?.price?.toLocaleString() || 'N/A'}</p>
              <p className="text-sm text-gray-500">{property?.city || 'N/A'}</p>
              <p className="text-sm text-gray-500">Status: {property?.status}</p>
              {property?._id && (
                <Link to={`/properties/${property._id}`} target="_blank" className="inline-flex items-center text-sm text-indigo-600 hover:text-indigo-800">
                  <ExternalLink className="w-4 h-4 mr-1" />
                  View on Marketplace
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Owner Details</h2>
          <div className="space-y-3">
            <p className="text-sm">
              <span className="text-gray-500">Name:</span> <span className="font-medium text-gray-900">{owner?.name || 'N/A'}</span>
            </p>
            <p className="text-sm">
              <span className="text-gray-500">Email:</span> <span className="font-medium text-gray-900">{owner?.email || 'N/A'}</span>
            </p>
            <p className="text-sm">
              <span className="text-gray-500">Phone:</span> <span className="font-medium text-gray-900">{owner?.phone || 'N/A'}</span>
            </p>
            {/* Assuming there's a route for user properties */}
            <div className="pt-2">
               <span className="inline-flex items-center text-sm text-indigo-600 hover:text-indigo-800 cursor-pointer">
                 <Search className="w-4 h-4 mr-1" />
                 View all properties by this owner
               </span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Fraud Analysis */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Fraud Analysis</h2>
          <div className="flex flex-col items-end">
            <span className="text-sm text-gray-500">Fraud Score</span>
            <span className={`text-3xl font-bold ${getScoreColor(report.fraudScore)}`}>
              {report.fraudScore}/100
            </span>
          </div>
        </div>
        
        <div className="mt-4">
          <h3 className="text-sm font-medium text-gray-700 mb-3">Detected Issues</h3>
          {report.reasons && report.reasons.length > 0 ? (
            <ul className="space-y-2">
              {report.reasons.map((reason, idx) => (
                <li key={idx} className="flex items-start text-sm text-gray-700">
                  <AlertTriangle className="w-4 h-4 text-orange-500 mr-2 mt-0.5 flex-shrink-0" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-center text-sm text-green-600">
              <CheckCircle className="w-4 h-4 mr-2" />
              No issues detected
            </div>
          )}
        </div>
      </div>

      {/* Section 4: Admin Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Admin Actions</h2>
        <div className="mb-4 text-sm text-gray-500">
          Current Status: <span className="font-semibold text-gray-900">{report.status.replace('_', ' ')}</span>
        </div>

        <div className="flex flex-wrap gap-3 mb-4">
          <button
            onClick={() => handleStatusUpdate('under_review')}
            disabled={actionLoading || report.status === 'under_review'}
            className="inline-flex items-center px-4 py-2 bg-blue-50 text-blue-700 text-sm font-medium rounded-lg hover:bg-blue-100 disabled:opacity-50 border border-blue-200"
          >
            <Search className="w-4 h-4 mr-2" />
            Investigate
          </button>
          <button
            onClick={() => handleStatusUpdate('dismissed')}
            disabled={actionLoading || report.status === 'dismissed'}
            className="inline-flex items-center px-4 py-2 bg-green-50 text-green-700 text-sm font-medium rounded-lg hover:bg-green-100 disabled:opacity-50 border border-green-200"
          >
            <CheckCircle className="w-4 h-4 mr-2" />
            Mark Clean
          </button>
          <button
            onClick={() => handleStatusUpdate('confirmed', true)}
            disabled={actionLoading || report.status === 'confirmed'}
            className="inline-flex items-center px-4 py-2 bg-red-50 text-red-700 text-sm font-medium rounded-lg hover:bg-red-100 disabled:opacity-50 border border-red-200"
          >
            <AlertTriangle className="w-4 h-4 mr-2" />
            Confirm Fraud
          </button>
          <button
            onClick={() => handleStatusUpdate('action_taken', true)}
            disabled={actionLoading || report.status === 'action_taken'}
            className="inline-flex items-center px-4 py-2 bg-gray-800 text-white text-sm font-medium rounded-lg hover:bg-gray-900 disabled:opacity-50"
          >
            <Ban className="w-4 h-4 mr-2" />
            Suspend Listing
          </button>
        </div>

        {activeAction && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Review Notes (Required for {activeAction.replace('_', ' ')})
            </label>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm mb-3"
              rows="3"
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
              placeholder="Enter notes about this action..."
            ></textarea>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setActiveAction(null); setActionNotes(''); }}
                className="px-4 py-2 text-sm text-gray-700 hover:text-gray-900"
              >
                Cancel
              </button>
              <button
                onClick={() => handleStatusUpdate(activeAction, true)}
                disabled={actionLoading || !actionNotes.trim()}
                className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-md hover:bg-indigo-700 disabled:opacity-50"
              >
                Submit Action
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Section 5: Review History */}
      {report.reviewHistory && report.reviewHistory.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Review History</h2>
          <div className="space-y-6">
            {report.reviewHistory.map((history, idx) => (
              <div key={idx} className="relative flex gap-4">
                <div className="absolute left-3 top-6 bottom-0 w-px bg-gray-200"></div>
                <div className="relative z-10 flex-shrink-0 w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center border-2 border-white ring-4 ring-white">
                  <Clock className="w-3 h-3 text-indigo-600" />
                </div>
                <div className="flex-1 pb-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-900">
                      {history.reviewedBy?.name || 'Unknown Admin'} changed status to {history.status.replace('_', ' ')}
                    </p>
                    <span className="text-xs text-gray-500">
                      {history.reviewedAt ? new Date(history.reviewedAt).toLocaleString() : 'N/A'}
                    </span>
                  </div>
                  {history.reviewNotes && (
                    <div className="mt-2 text-sm text-gray-600 bg-gray-50 p-3 rounded-md">
                      {history.reviewNotes}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 6: Re-Analyze Button */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Re-run Analysis</h2>
          <p className="text-sm text-gray-500">Force a fresh fraud analysis on this property.</p>
        </div>
        <button
          onClick={handleReAnalyze}
          disabled={analyzing}
          className="inline-flex items-center px-4 py-2 bg-white text-gray-700 text-sm font-medium rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${analyzing ? 'animate-spin' : ''}`} />
          {analyzing ? 'Analyzing...' : 'Re-run Fraud Analysis'}
        </button>
      </div>
    </div>
  );
};

export default AdminFraudReportDetailPage;
