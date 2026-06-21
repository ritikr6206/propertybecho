import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../utils/api';

export const AuthContext = createContext();

export const useAuth = () => {
  return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [appliedProperties, setAppliedProperties] = useState([]);

  const fetchAppliedProperties = async () => {
    try {
      const res = await api.get('/rentals/my-applied-property-ids');
      if (res.data.success) {
        setAppliedProperties(res.data.data);
      }
    } catch (error) {
      console.error("Failed to fetch applied properties", error);
    }
  };

  useEffect(() => {
    // Check if user is logged in
    const checkLoggedIn = async () => {
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const res = await api.get('/auth/me');
          if (res.data.success) {
            setUser(res.data.user);
            fetchAppliedProperties();
          }
        } catch (error) {
          console.error("Auth check failed:", error);
          localStorage.removeItem('token');
          setUser(null);
        }
      }
      setLoading(false);
    };

    checkLoggedIn();
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data.success) {
      localStorage.setItem('token', res.data.token);
      setUser(res.data.user);
      fetchAppliedProperties();
    }
    return res.data;
  };

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    if (res.data.success) {
      localStorage.setItem('token', res.data.token);
      setUser(res.data.user);
      fetchAppliedProperties();
    }
    return res.data;
  };

  const logout = async () => {
    try {
      await api.get('/auth/logout');
    } catch (error) {
      console.error("Logout API call failed, still logging out locally", error);
    } finally {
      localStorage.removeItem('token');
      setUser(null);
      setAppliedProperties([]);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, appliedProperties, fetchAppliedProperties, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};
