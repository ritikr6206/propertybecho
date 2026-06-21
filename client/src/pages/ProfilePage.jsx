import React, { useState, useContext, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../utils/api';
import { User, Camera, Mail, Phone, MapPin, FileText } from 'lucide-react';

const ProfilePage = () => {
  const { user, setUser } = useContext(AuthContext);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [appStats, setAppStats] = useState({ pending: 0, approved: 0, rejected: 0 });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        phone: user.phone || '',
        address: user.address || ''
      });
      fetchAppStats();
    }
  }, [user]);

  const fetchAppStats = async () => {
    try {
      const res = await api.get('/rentals/my-applications');
      if (res.data.success) {
        const apps = res.data.data;
        const pending = apps.filter(a => ['pending', 'submitted', 'under_review'].includes(a.status)).length;
        const approved = apps.filter(a => a.status === 'approved').length;
        const rejected = apps.filter(a => a.status === 'rejected').length;
        setAppStats({ pending, approved, rejected });
      }
    } catch (err) {
      console.error('Failed to fetch application stats', err);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');

    try {
      const res = await api.put('/profile/me', formData);
      if (res.data.success) {
        setMessage('Profile updated successfully');
        // Refresh user context
        const userRes = await api.get('/auth/me');
        setUser(userRes.data.user);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }

    const formData = new FormData();
    formData.append('profileImage', file);

    try {
      setMessage('Uploading image...');
      const res = await api.put('/profile/me/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      if (res.data.success) {
        setMessage('Profile image updated');
        // Refresh user context
        const userRes = await api.get('/auth/me');
        setUser(userRes.data.user);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to upload image');
      setMessage('');
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">My Profile</h1>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          
          {/* Header & Avatar */}
          <div className="bg-primary-600 h-32 relative">
            <div className="absolute -bottom-12 left-8">
              <div className="relative">
                {user.profileImage ? (
                  <img src={user.profileImage} alt={user.name} className="h-24 w-24 rounded-full object-cover border-4 border-white bg-white" />
                ) : (
                  <div className="h-24 w-24 rounded-full border-4 border-white bg-gray-100 flex items-center justify-center">
                    <User className="h-10 w-10 text-gray-400" />
                  </div>
                )}
                <label className="absolute bottom-0 right-0 bg-white p-1.5 rounded-full shadow-md cursor-pointer hover:bg-gray-50 transition-colors border border-gray-200">
                  <Camera className="h-4 w-4 text-gray-600" />
                  <input type="file" className="hidden" onChange={handleImageUpload} />
                </label>
              </div>
            </div>
          </div>

          {/* Form Content */}
          <div className="pt-16 p-8">
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-900">{user.name}</h2>
              <div className="flex items-center gap-2 text-gray-500 mt-1">
                <Mail className="h-4 w-4" /> {user.email}
              </div>
              <div className="mt-2 inline-block bg-green-100 text-green-800 text-xs px-2.5 py-1 rounded-full font-semibold uppercase tracking-wide">
                Role: {user.role}
              </div>
            </div>

            {/* Dashboard Cards Area */}
            <div className="mb-8">
              <div className="bg-gray-50 rounded-xl p-6 border border-gray-100">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary-600" />
                    My Rental Applications
                  </h3>
                  <Link to="/rentals/my-applications" className="text-sm font-medium text-primary-600 hover:text-primary-700">
                    View Applications &rarr;
                  </Link>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100 text-center">
                    <div className="text-2xl font-bold text-yellow-600">{appStats.pending}</div>
                    <div className="text-xs text-gray-500 font-medium uppercase mt-1">Pending</div>
                  </div>
                  <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100 text-center">
                    <div className="text-2xl font-bold text-green-600">{appStats.approved}</div>
                    <div className="text-xs text-gray-500 font-medium uppercase mt-1">Approved</div>
                  </div>
                  <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100 text-center">
                    <div className="text-2xl font-bold text-red-600">{appStats.rejected}</div>
                    <div className="text-xs text-gray-500 font-medium uppercase mt-1">Rejected</div>
                  </div>
                </div>
              </div>
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-4 border-b border-gray-100 pb-2">Profile Details</h3>

            {message && <div className="mb-6 p-4 bg-green-50 text-green-700 rounded-xl border border-green-100 font-medium text-sm">{message}</div>}
            {error && <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 font-medium text-sm">{error}</div>}

            <form onSubmit={handleUpdateProfile} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      className="pl-10 w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Phone className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className="pl-10 w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                  <div className="relative">
                    <div className="absolute top-3 left-3 flex items-start pointer-events-none">
                      <MapPin className="h-5 w-5 text-gray-400" />
                    </div>
                    <textarea
                      name="address"
                      rows="3"
                      value={formData.address}
                      onChange={handleChange}
                      className="pl-10 w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                    ></textarea>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-primary-600 hover:bg-primary-700 text-white px-8 py-3 rounded-xl font-medium transition-colors shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
