import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, Trash2, Clock, AlertCircle, ChevronLeft } from 'lucide-react';
import api from '../utils/api';
import { useSocket } from '../context/SocketContext';
import { getSocket } from '../services/socket';

const NotificationsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const { connected } = useSocket();

  useEffect(() => {
    fetchNotifications();
  }, []);

  // Listen for real-time notifications
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !connected) return;

    const handleNewNotification = ({ notification }) => {
      setNotifications(prev => [notification, ...prev]);
    };

    socket.on('notification:new', handleNewNotification);
    return () => socket.off('notification:new', handleNewNotification);
  }, [connected]);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError(null);
      // Fetch a larger limit since this is the full page
      const res = await api.get('/notifications?limit=50');
      if (res.data.success) {
        setNotifications(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  const handleNotificationClick = async (notification) => {
    try {
      if (!notification.read) {
        await api.patch(`/notifications/${notification._id}/read`);
        setNotifications(prev => prev.map(n => 
          n._id === notification._id ? { ...n, read: true } : n
        ));
      }
      
      if (notification.link) {
        navigate(notification.link);
      }
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation(); // Prevent clicking the notification itself
    if (window.confirm('Are you sure you want to delete this notification?')) {
      try {
        await api.delete(`/notifications/${id}`);
        setNotifications(prev => prev.filter(n => n._id !== id));
      } catch (error) {
        console.error('Failed to delete notification:', error);
      }
    }
  };

  // Group notifications by timeframe
  const groupedNotifications = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const groups = {
      Today: [],
      Yesterday: [],
      Earlier: []
    };

    notifications.forEach(n => {
      const nDate = new Date(n.createdAt);
      if (nDate >= today) {
        groups.Today.push(n);
      } else if (nDate >= yesterday) {
        groups.Yesterday.push(n);
      } else {
        groups.Earlier.push(n);
      }
    });

    return groups;
  };

  const getTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    
    if (diffInSeconds < 60) return 'Just now';
    
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    
    return date.toLocaleDateString();
  };

  const renderIcon = (type, read) => {
    if (type.includes('offer')) {
      return (
        <div className={`p-3 rounded-full ${!read ? 'bg-primary-100 text-primary-600' : 'bg-gray-100 text-gray-500'}`}>
          <AlertCircle className="w-5 h-5" />
        </div>
      );
    }
    if (type.includes('verification')) {
      return (
        <div className={`p-3 rounded-full ${!read ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-500'}`}>
          <CheckCheck className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className={`p-3 rounded-full ${!read ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-500'}`}>
        <Bell className="w-5 h-5" />
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
      </div>
    );
  }

  const groups = groupedNotifications();
  const hasUnread = notifications.some(n => !n.read);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <Link to="/" className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-700 mb-4">
            <ChevronLeft className="w-4 h-4 mr-1" /> Back to Home
          </Link>
          <div className="flex justify-between items-end">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
              <p className="text-gray-600 mt-1">Manage your alerts and activities</p>
            </div>
            {notifications.length > 0 && hasUnread && (
              <button 
                onClick={handleMarkAllRead}
                className="flex items-center px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors shadow-sm"
              >
                <CheckCheck className="w-4 h-4 mr-2 text-primary-600" /> Mark all as read
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6 flex items-center">
            <AlertCircle className="w-5 h-5 mr-2" /> {error}
          </div>
        )}

        {/* Content */}
        {notifications.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
            <div className="mx-auto w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
              <Bell className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">No Notifications</h3>
            <p className="text-gray-500">You're all caught up! We'll notify you when something happens.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {Object.entries(groups).map(([groupName, items]) => {
              if (items.length === 0) return null;
              
              return (
                <div key={groupName} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="bg-gray-50 border-b border-gray-100 px-6 py-3">
                    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wider">{groupName}</h3>
                  </div>
                  <ul className="divide-y divide-gray-100">
                    {items.map(notification => (
                      <li 
                        key={notification._id}
                        onClick={() => handleNotificationClick(notification)}
                        className={`group flex items-start gap-4 p-6 hover:bg-gray-50 cursor-pointer transition-colors relative ${!notification.read ? 'bg-primary-50/20' : ''}`}
                      >
                        {!notification.read && (
                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary-600"></div>
                        )}
                        
                        <div className="flex-shrink-0">
                          {renderIcon(notification.type, notification.read)}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start">
                            <h4 className={`text-base ${!notification.read ? 'font-semibold text-gray-900' : 'font-medium text-gray-800'}`}>
                              {notification.title}
                            </h4>
                            <span className="text-xs text-gray-500 whitespace-nowrap flex items-center">
                              <Clock className="w-3 h-3 mr-1" />
                              {getTimeAgo(notification.createdAt)}
                            </span>
                          </div>
                          <p className={`mt-1 text-sm ${!notification.read ? 'text-gray-700' : 'text-gray-500'}`}>
                            {notification.message}
                          </p>
                          
                          {notification.link && (
                            <div className="mt-3 inline-flex items-center text-sm font-medium text-primary-600 hover:text-primary-700">
                              View details
                            </div>
                          )}
                        </div>
                        
                        <div className="flex-shrink-0 ml-4 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={(e) => handleDelete(e, notification._id)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                            title="Delete notification"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
