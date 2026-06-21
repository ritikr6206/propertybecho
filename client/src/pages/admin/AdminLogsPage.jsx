import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Loader, Activity, User, Home, Shield, Settings } from 'lucide-react';

const AdminLogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const token = localStorage.getItem('token');
        const config = { headers: { Authorization: `Bearer ${token}` } };
        const res = await axios.get('/api/admin/logs', config);
        setLogs(res.data.logs);
        setLoading(false);
      } catch (err) {
        console.error(err);
        setLoading(false);
      }
    };
    fetchLogs();
  }, []);

  const getTargetIcon = (type) => {
    switch (type) {
      case 'User': return <User className="w-5 h-5 text-blue-500" />;
      case 'Property': return <Home className="w-5 h-5 text-indigo-500" />;
      case 'Verification': return <Shield className="w-5 h-5 text-green-500" />;
      default: return <Settings className="w-5 h-5 text-gray-500" />;
    }
  };

  const formatAction = (action) => {
    return action.replace(/_/g, ' ').toUpperCase();
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center">
          <Activity className="w-6 h-6 mr-2 text-primary-600" />
          Audit Logs
        </h1>
        <p className="text-sm text-gray-600 mt-1">Review recent administrative actions.</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date & Time</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Admin</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Target</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Details</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr><td colSpan="5" className="px-6 py-10 text-center"><Loader className="w-6 h-6 animate-spin mx-auto text-primary-600" /></td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan="5" className="px-6 py-10 text-center text-gray-500">No logs found.</td></tr>
              ) : (
                logs.map(log => (
                  <tr key={log._id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{log.admin?.name || 'Unknown'}</div>
                      <div className="text-xs text-gray-500">{log.admin?.email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2 py-1 text-xs font-semibold rounded-md bg-gray-100 text-gray-700">
                        {formatAction(log.action)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        {getTargetIcon(log.targetType)}
                        <span className="text-sm font-medium text-gray-800">{log.targetType}</span>
                      </div>
                      <div className="text-xs text-gray-500 font-mono mt-1">{log.targetId}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                      {log.metadata && Object.keys(log.metadata).length > 0 ? (
                        <pre className="text-[10px] bg-gray-50 p-2 rounded border border-gray-200 overflow-x-auto">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      ) : (
                        '-'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminLogsPage;
