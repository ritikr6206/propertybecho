import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { connectSocket, disconnectSocket, getSocket } from '../services/socket';
import api from '../utils/api';

const SocketContext = createContext();

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const [unreadCount, setUnreadCount] = useState(0);
  const socketRef = useRef(null);

  // Fetch initial unread count via REST
  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await api.get('/notifications/unread-count');
      if (res.data.success) {
        setUnreadCount(res.data.data.count);
      }
    } catch (error) {
      console.error('Failed to fetch unread count:', error);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      disconnectSocket();
      socketRef.current = null;
      setConnected(false);
      setOnlineUsers(new Set());
      setUnreadCount(0);
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) return;

    // Connect socket
    const socket = connectSocket(token);
    socketRef.current = socket;

    // Fetch initial unread count
    fetchUnreadCount();

    // Connection events
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    // User presence events
    const onUserOnline = ({ userId }) => {
      setOnlineUsers(prev => new Set(prev).add(userId));
    };
    const onUserOffline = ({ userId }) => {
      setOnlineUsers(prev => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    };
    const onUsersOnline = ({ users }) => {
      setOnlineUsers(new Set(users));
    };

    // Notification events
    const onUnreadCount = ({ count }) => {
      setUnreadCount(count);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('user:online', onUserOnline);
    socket.on('user:offline', onUserOffline);
    socket.on('users:online', onUsersOnline);
    socket.on('notification:unreadCount', onUnreadCount);

    // Set connected state if already connected
    if (socket.connected) setConnected(true);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('user:online', onUserOnline);
      socket.off('user:offline', onUserOffline);
      socket.off('users:online', onUsersOnline);
      socket.off('notification:unreadCount', onUnreadCount);
      disconnectSocket();
      socketRef.current = null;
      setConnected(false);
    };
  }, [user, fetchUnreadCount]);

  const value = {
    socket: socketRef.current,
    connected,
    onlineUsers,
    unreadCount,
    setUnreadCount,
    isUserOnline: (userId) => onlineUsers.has(userId),
    getSocket,
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};

export default SocketContext;
