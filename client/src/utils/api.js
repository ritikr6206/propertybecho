import axios from 'axios';

const api = axios.create({
  baseURL: '/api', // Using proxy in Vite
});

// Request interceptor to add the auth token to headers
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle global errors (like token expiration)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token and maybe redirect to login if we have a global event bus or use AuthContext
      localStorage.removeItem('token');
      // window.location.href = '/login'; // Alternatively, handle in AuthContext
    }
    return Promise.reject(error);
  }
);

export default api;
