import React, { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { Upload, FileText, CheckCircle, AlertCircle } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';

const RentalApplicationPage = () => {
  const { propertyId } = useParams();
  const navigate = useNavigate();
  const { fetchAppliedProperties } = useContext(AuthContext);
  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    monthlyIncome: '',
    occupation: '',
    employer: '',
    message: '',
  });

  const [documents, setDocuments] = useState([]);

  useEffect(() => {
    fetchProperty();
  }, [propertyId]);

  const fetchProperty = async () => {
    try {
      const res = await api.get(`/properties/${propertyId}`);
      if (res.data.success && res.data.property) {
        setProperty(res.data.property);
      } else {
        setError('Property data is missing from the server response');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Property not found or unavailable');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleDocumentChange = (e) => {
    const files = Array.from(e.target.files);
    if (documents.length + files.length > 5) {
      alert("Maximum 5 documents allowed.");
      return;
    }
    setDocuments(prev => [...prev, ...files]);
  };

  const removeDocument = (index) => {
    setDocuments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const data = new FormData();
      data.append('propertyId', propertyId);
      data.append('monthlyIncome', formData.monthlyIncome);
      data.append('occupation', formData.occupation);
      data.append('employer', formData.employer);
      data.append('message', formData.message);

      documents.forEach(doc => {
        data.append('documents', doc);
      });

      const res = await api.post('/rentals/apply', data, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (res.data.success) {
        setSuccess(true);
        if (fetchAppliedProperties) fetchAppliedProperties();
        setTimeout(() => {
          navigate(`/rentals/my-applications/${res.data.data._id}`);
        }, 2000);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-8 text-center">Loading property...</div>;
  if (!property) return <div className="p-8 text-center text-red-600">{error}</div>;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 bg-primary-50 border-b border-primary-100">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Rental Application</h1>
          <p className="text-gray-600">Applying for <span className="font-semibold">{property?.title}</span> (₹{property?.price?.toLocaleString('en-IN')}/mo)</p>
        </div>

        {success ? (
          <div className="p-12 text-center">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Application Submitted!</h2>
            <p className="text-gray-600">The landlord will review your application soon.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {error && (
              <div className="p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Monthly Income (₹) *</label>
                <input
                  type="number"
                  name="monthlyIncome"
                  value={formData.monthlyIncome}
                  onChange={handleInputChange}
                  required
                  min="0"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                  placeholder="e.g. 80000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Occupation *</label>
                <input
                  type="text"
                  name="occupation"
                  value={formData.occupation}
                  onChange={handleInputChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                  placeholder="e.g. Software Engineer"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Employer (Optional)</label>
              <input
                type="text"
                name="employer"
                value={formData.employer}
                onChange={handleInputChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                placeholder="Company name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Message to Landlord</label>
              <textarea
                name="message"
                value={formData.message}
                onChange={handleInputChange}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                placeholder="Introduce yourself and explain why you're a good fit..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Documents (ID, Income Proof, etc) *</label>
              <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-xl">
                <div className="space-y-1 text-center">
                  <Upload className="mx-auto h-12 w-12 text-gray-400" />
                  <div className="flex text-sm text-gray-600 justify-center">
                    <label className="relative cursor-pointer bg-white rounded-md font-medium text-primary-600 hover:text-primary-500">
                      <span>Upload files</span>
                      <input type="file" multiple onChange={handleDocumentChange} className="sr-only" accept=".pdf,image/*" />
                    </label>
                  </div>
                  <p className="text-xs text-gray-500">PDF, PNG, JPG up to 10MB each</p>
                </div>
              </div>

              {documents.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {documents.map((doc, index) => (
                    <li key={index} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center">
                        <FileText className="w-4 h-4 text-gray-400 mr-2" />
                        <span className="text-sm font-medium text-gray-700">{doc.name}</span>
                      </div>
                      <button type="button" onClick={() => removeDocument(index)} className="text-red-500 hover:text-red-700 text-sm font-medium">Remove</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="px-6 py-2 border border-gray-300 rounded-xl text-gray-700 font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || documents.length === 0}
                className="px-6 py-2 bg-primary-600 text-white rounded-xl font-bold hover:bg-primary-700 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default RentalApplicationPage;
