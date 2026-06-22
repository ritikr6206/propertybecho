import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { Home, FileText, CheckCircle, XCircle, Clock, Trash2, MessageCircle } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { getSocket } from '../services/socket';

const TABS = ['All', 'Pending', 'Under Review', 'Approved', 'Rejected'];

const MyRentalApplicationsPage = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('All');
  const { connected } = useSocket();
  const navigate = useNavigate();

  useEffect(() => {
    fetchApplications();
  }, []);

  // Real-time rental application updates
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !connected) return;

    const handleRentalUpdated = () => {
      fetchApplications();
    };

    socket.on('rental:updated', handleRentalUpdated);
    return () => socket.off('rental:updated', handleRentalUpdated);
  }, [connected]);

  const fetchApplications = async () => {
    try {
      const res = await api.get('/rentals/my-applications');
      if (res.data.success) {
        setApplications(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching applications', err);
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async (id) => {
    if (!window.confirm('Are you sure you want to withdraw this application?')) return;
    try {
      await api.patch(`/rentals/${id}/withdraw`);
      fetchApplications();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to withdraw application');
    }
  };

  const handleChat = async (propertyId) => {
    try {
      const res = await api.post('/chats/conversations', { propertyId });
      if (res.data.success) {
        navigate(`/messages?chat=${res.data.data._id}`);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to open chat');
    }
  };

  const filteredApplications = applications.filter(app => {
    if (activeTab === 'All') return true;
    if (activeTab === 'Pending') return app.status === 'pending' || app.status === 'submitted';
    if (activeTab === 'Under Review') return app.status === 'under_review';
    if (activeTab === 'Approved') return app.status === 'approved';
    if (activeTab === 'Rejected') return app.status === 'rejected';
    return true;
  });

  const pendingCount = applications.filter(a => ['pending', 'submitted', 'under_review'].includes(a.status)).length;
  const negotiatingCount = applications.filter(a => ['negotiating', 'documents_verified'].includes(a.status)).length;
  const approvedCount = applications.filter(a => a.status === 'approved').length;
  const rejectedCount = applications.filter(a => a.status === 'rejected').length;

  const getStatusColor = (status) => {
    switch(status) {
      case 'pending':
      case 'submitted': return 'bg-blue-100 text-blue-700';
      case 'under_review': return 'bg-indigo-100 text-indigo-700';
      case 'documents_verified': return 'bg-purple-100 text-purple-700';
      case 'negotiating': return 'bg-yellow-100 text-yellow-700';
      case 'approved': return 'bg-green-100 text-green-700';
      case 'rejected': return 'bg-red-100 text-red-700';
      case 'withdrawn': return 'bg-gray-100 text-gray-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">Loading applications...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">My Rental Applications</h1>
        
        {/* Dashboard Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-8">
          <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 text-center">
            <p className="text-sm text-gray-500 font-medium">Applications Submitted</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{applications.length}</p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-blue-100 text-center">
            <p className="text-sm text-blue-600 font-medium">Pending</p>
            <p className="text-2xl font-bold text-blue-900 mt-1">{pendingCount}</p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-yellow-100 text-center">
            <p className="text-sm text-yellow-600 font-medium">Negotiating</p>
            <p className="text-2xl font-bold text-yellow-900 mt-1">{negotiatingCount}</p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-green-100 text-center">
            <p className="text-sm text-green-600 font-medium">Approved</p>
            <p className="text-2xl font-bold text-green-900 mt-1">{approvedCount}</p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-red-100 text-center">
            <p className="text-sm text-red-600 font-medium">Rejected</p>
            <p className="text-2xl font-bold text-red-900 mt-1">{rejectedCount}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex overflow-x-auto mb-6 bg-white p-2 rounded-xl shadow-sm border border-gray-100">
          {TABS.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-lg font-medium text-sm whitespace-nowrap transition-colors ${
                activeTab === tab ? 'bg-primary-50 text-primary-700' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {filteredApplications.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-100">
            <Home className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No applications found</h3>
            <p className="text-gray-500 mb-6">You don't have any applications matching this status.</p>
            {activeTab === 'All' && (
              <Link to="/properties?listingType=rent" className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700">
                Browse Rentals
              </Link>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <ul className="divide-y divide-gray-200">
              {filteredApplications.map((app) => (
                <li key={app._id} className="p-6">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-16 flex-shrink-0 bg-gray-100 rounded-lg overflow-hidden">
                        {app.property?.images?.[0] ? (
                          <img src={app.property.images[0].url} alt={app.property.title} className="h-full w-full object-cover" />
                        ) : (
                          <Home className="h-full w-full p-4 text-gray-400" />
                        )}
                      </div>
                      <div>
                        <Link to={`/properties/${app.property?._id}`} className="text-lg font-semibold text-gray-900 hover:text-primary-600">
                          {app.property?.title || 'Unknown Property'}
                        </Link>
                        <div className="text-sm text-gray-500 mt-1 flex items-center gap-4">
                          <span>₹{app.property?.price?.toLocaleString('en-IN')}/month</span>
                          <span className={`capitalize text-xs font-bold px-3 py-1 rounded-full ${getStatusColor(app.status)}`}>
                            {app.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          Applied: {new Date(app.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {app.status === 'rejected' && app.rejectionReason && (
                        <div className="text-sm text-red-600 max-w-xs text-right">
                          <span className="font-semibold block">Reason:</span> {app.rejectionReason}
                        </div>
                      )}
                      
                      {app.status === 'approved' && (
                        <button
                          onClick={() => handleChat(app.property?._id)}
                          className="flex items-center px-4 py-2 bg-primary-600 text-white hover:bg-primary-700 rounded-lg text-sm font-bold transition-colors"
                        >
                          <MessageCircle className="w-4 h-4 mr-2" /> Chat
                        </button>
                      )}

                      {(app.status === 'pending' || app.status === 'submitted' || app.status === 'under_review') && (
                        <button
                          onClick={() => handleWithdraw(app._id)}
                          className="flex items-center px-3 py-1.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-md text-sm font-medium transition-colors"
                        >
                          <Trash2 className="w-4 h-4 mr-1.5" /> Withdraw
                        </button>
                      )}

                      <Link
                        to={`/rentals/my-applications/${app._id}`}
                        className="flex items-center px-4 py-2 border border-primary-200 bg-primary-50 text-primary-700 hover:bg-primary-100 rounded-lg text-sm font-bold transition-colors"
                      >
                        <FileText className="w-4 h-4 mr-1.5" /> View Application
                      </Link>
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

export default MyRentalApplicationsPage;
