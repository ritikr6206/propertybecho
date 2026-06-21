import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Users, Building2, CheckCircle, Clock, XCircle, 
  MessageSquare, MessagesSquare, Star, Key
} from 'lucide-react';
import StatCard from '../../components/admin/StatCard';
import { Link } from 'react-router-dom';

const AdminDashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        const token = localStorage.getItem('token');
        const config = { headers: { Authorization: `Bearer ${token}` } };
        const res = await axios.get('/api/admin/dashboard/stats', config);
        setData(res.data);
        setLoading(false);
      } catch (err) {
        setError('Failed to load dashboard statistics.');
        setLoading(false);
      }
    };
    fetchDashboardStats();
  }, []);

  if (loading) return <div className="text-center py-20 text-gray-500">Loading dashboard...</div>;
  if (error) return <div className="text-center py-20 text-red-500">{error}</div>;

  const { stats, recentActivity } = data;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Admin Dashboard</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
        <StatCard title="Total Users" value={stats.totalUsers} icon={Users} colorClass="bg-blue-100 text-blue-600" />
        <StatCard title="Total Properties" value={stats.totalProperties} icon={Building2} colorClass="bg-indigo-100 text-indigo-600" />
        <StatCard title="Active Properties" value={stats.activeProperties} icon={CheckCircle} colorClass="bg-green-100 text-green-600" />
        <StatCard title="Featured Properties" value={stats.featuredProperties} icon={Star} colorClass="bg-yellow-100 text-yellow-600" />
        
        <StatCard title="Pending Verifications" value={stats.pendingVerifications} icon={Clock} colorClass="bg-orange-100 text-orange-600" />
        <StatCard title="Approved Verifications" value={stats.approvedVerifications} icon={CheckCircle} colorClass="bg-emerald-100 text-emerald-600" />
        <StatCard title="Rejected Verifications" value={stats.rejectedVerifications} icon={XCircle} colorClass="bg-red-100 text-red-600" />
        <StatCard title="Total Conversations" value={stats.totalConversations} icon={MessageSquare} colorClass="bg-purple-100 text-purple-600" />
      </div>

      {/* Recent Activity Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Recent Users */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex justify-between items-center">
            <h2 className="font-semibold text-gray-800">Recent Users</h2>
            <Link to="/admin/users" className="text-xs font-medium text-primary-600 hover:text-primary-800">View All</Link>
          </div>
          <ul className="divide-y divide-gray-200">
            {recentActivity.users.map(user => (
              <li key={user._id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">{user.name}</p>
                  <p className="text-xs text-gray-500">{user.email}</p>
                </div>
                {user.isBanned && <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs">Banned</span>}
              </li>
            ))}
          </ul>
        </div>

        {/* Recent Properties */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex justify-between items-center">
            <h2 className="font-semibold text-gray-800">Recent Properties</h2>
            <Link to="/admin/properties" className="text-xs font-medium text-primary-600 hover:text-primary-800">View All</Link>
          </div>
          <ul className="divide-y divide-gray-200">
            {recentActivity.properties.map(prop => (
              <li key={prop._id} className="p-4 flex flex-col">
                <div className="flex justify-between items-start mb-1">
                  <p className="text-sm font-medium text-gray-900 truncate max-w-[200px]">{prop.title}</p>
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-wide ${prop.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                    {prop.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-xs text-gray-500">{prop.city} • ₹{prop.price?.toLocaleString('en-IN')}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* Recent Verifications */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex justify-between items-center">
            <h2 className="font-semibold text-gray-800">Recent Verifications</h2>
            <Link to="/admin/verifications" className="text-xs font-medium text-primary-600 hover:text-primary-800">View All</Link>
          </div>
          <ul className="divide-y divide-gray-200">
            {recentActivity.verifications.map(verif => (
              <li key={verif._id} className="p-4 flex flex-col">
                <div className="flex justify-between items-start mb-1">
                  <p className="text-sm font-medium text-gray-900 truncate max-w-[180px]">{verif.property ? verif.property.title : 'Deleted Property'}</p>
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-wide ${
                    verif.status === 'approved' ? 'bg-green-100 text-green-700' : 
                    verif.status === 'rejected' ? 'bg-red-100 text-red-700' : 
                    'bg-yellow-100 text-yellow-700'
                  }`}>
                    {verif.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-gray-500">By {verif.owner ? verif.owner.name : 'Unknown User'}</p>
              </li>
            ))}
          </ul>
        </div>

      </div>
    </div>
  );
};

export default AdminDashboardPage;
