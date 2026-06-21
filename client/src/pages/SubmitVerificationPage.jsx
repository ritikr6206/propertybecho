import React, { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';
import { AuthContext } from '../context/AuthContext';
import { Upload, FileText, CheckCircle, AlertTriangle, ArrowLeft, Loader, Info, X } from 'lucide-react';

const SubmitVerificationPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);

  const [property, setProperty] = useState(null);
  const [verification, setVerification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [documentType, setDocumentType] = useState('Sale Deed');
  const [files, setFiles] = useState([]);

  const documentTypes = [
    'Sale Deed',
    'Registry',
    'Mutation',
    'Khatian',
    'Jamabandi',
    'Property Tax Receipt',
    'Builder Agreement',
    'Occupancy Certificate',
    'Aadhaar / ID Proof',
    'Other'
  ];

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      setLoading(true);
      // Fetch property details to ensure they own it
      const propRes = await api.get(`/properties/${id}`);
      if (propRes.data.success) {
        const ownerId = propRes.data.property.owner._id || propRes.data.property.owner;
        if (ownerId.toString() !== user._id.toString()) {
          navigate('/properties'); // Not the owner
          return;
        }
        setProperty(propRes.data.property);
      }

      // Fetch existing verification
      try {
        const verifRes = await api.get(`/verifications/property/${id}`);
        if (verifRes.data.success) {
          setVerification(verifRes.data.verification);
        }
      } catch (err) {
        // 404 means no verification exists yet, which is fine
        if (err.response && err.response.status !== 404) {
          throw err;
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length + files.length > 5) {
      setError('You can only upload up to 5 documents at a time.');
      return;
    }
    
    const validFiles = selectedFiles.filter(file => {
      const isValidType = file.type.startsWith('image/') || file.type === 'application/pdf';
      const isValidSize = file.size <= 10 * 1024 * 1024; // 10MB
      return isValidType && isValidSize;
    });

    if (validFiles.length !== selectedFiles.length) {
      setError('Some files were rejected. Only images and PDFs under 10MB are allowed.');
    }

    setFiles([...files, ...validFiles]);
  };

  const removeFile = (index) => {
    setFiles(files.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (files.length === 0) {
      setError('Please select at least one document to upload.');
      return;
    }

    try {
      setSubmitLoading(true);
      const formData = new FormData();
      formData.append('propertyId', id);
      formData.append('documentType', documentType);
      
      files.forEach(file => {
        formData.append('documents', file);
      });

      const res = await api.post('/verifications', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (res.data.success) {
        setVerification(res.data.verification);
        setFiles([]);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit verification');
    } finally {
      setSubmitLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader className="w-10 h-10 text-primary-600 animate-spin" />
      </div>
    );
  }

  if (!property) return null;

  const canSubmit = !verification || ['needs_changes', 'rejected'].includes(verification.status);
  
  const statusColors = {
    draft: 'bg-gray-100 text-gray-800',
    submitted: 'bg-blue-100 text-blue-800',
    under_review: 'bg-yellow-100 text-yellow-800',
    needs_changes: 'bg-orange-100 text-orange-800',
    approved: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800'
  };

  const statusLabels = {
    draft: 'Draft',
    submitted: 'Submitted',
    under_review: 'Under Review',
    needs_changes: 'Needs Changes',
    approved: 'Approved',
    rejected: 'Rejected'
  };

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <Link to={`/properties/${id}`} className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-700">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back to Property
          </Link>
        </div>

        <div className="bg-white shadow-sm rounded-xl overflow-hidden border border-gray-200">
          <div className="px-6 py-5 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-900">Property Verification</h1>
              <p className="text-sm text-gray-500 mt-1">{property.title}</p>
            </div>
            {verification && (
              <span className={`px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wider ${statusColors[verification.status]}`}>
                {statusLabels[verification.status]}
              </span>
            )}
          </div>

          <div className="p-6">
            {error && (
              <div className="mb-6 bg-red-50 text-red-700 p-4 rounded-lg flex items-start">
                <AlertTriangle className="h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            {verification && !canSubmit && (
              <div className="text-center py-10">
                {verification.status === 'approved' ? (
                  <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                ) : (
                  <FileText className="w-16 h-16 text-blue-500 mx-auto mb-4" />
                )}
                <h3 className="text-lg font-medium text-gray-900">Verification {statusLabels[verification.status]}</h3>
                <p className="text-gray-500 mt-2 max-w-md mx-auto">
                  {verification.status === 'approved' 
                    ? "Your property documents have been verified successfully. Your property now has a Verified badge!"
                    : "Your documents are currently under review by our admin team. We will notify you once the review is complete."}
                </p>
                <div className="mt-6">
                  <Link to="/my-verifications" className="btn btn-primary">
                    Go to My Verifications
                  </Link>
                </div>
              </div>
            )}

            {canSubmit && (
              <div>
                {verification && (
                  <div className={`mb-6 p-4 rounded-lg flex items-start ${verification.status === 'rejected' ? 'bg-red-50' : 'bg-orange-50'}`}>
                    <Info className={`w-5 h-5 mr-3 flex-shrink-0 ${verification.status === 'rejected' ? 'text-red-500' : 'text-orange-500'}`} />
                    <div>
                      <h4 className={`text-sm font-semibold ${verification.status === 'rejected' ? 'text-red-800' : 'text-orange-800'}`}>
                        {verification.status === 'rejected' ? 'Verification Rejected' : 'Changes Requested'}
                      </h4>
                      <p className={`text-sm mt-1 ${verification.status === 'rejected' ? 'text-red-700' : 'text-orange-700'}`}>
                        Admin remarks: <span className="font-medium">{verification.adminRemarks}</span>
                      </p>
                      <p className={`text-xs mt-2 ${verification.status === 'rejected' ? 'text-red-600' : 'text-orange-600'}`}>
                        Please resubmit the requested documents below.
                      </p>
                    </div>
                  </div>
                )}

                <div className="bg-blue-50 rounded-lg p-4 mb-6 flex items-start">
                  <Info className="w-5 h-5 text-blue-500 mr-3 mt-0.5 flex-shrink-0" />
                  <div className="text-sm text-blue-800">
                    <p className="font-semibold mb-1">Why verify your property?</p>
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Gain buyer trust with a "Verified Property" badge</li>
                      <li>Get up to 3x more leads and views</li>
                      <li>Rank higher in search results</li>
                    </ul>
                    <p className="mt-2 text-xs text-blue-600">Your documents are strictly confidential and will only be seen by our verification team.</p>
                  </div>
                </div>

                <form onSubmit={handleSubmit}>
                  <div className="mb-5">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Document Type</label>
                    <select
                      value={documentType}
                      onChange={(e) => setDocumentType(e.target.value)}
                      className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-primary-500 focus:border-primary-500 p-2.5 border"
                    >
                      {documentTypes.map(type => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Upload Documents</label>
                    <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:bg-gray-50 transition-colors">
                      <div className="space-y-1 text-center">
                        <Upload className="mx-auto h-12 w-12 text-gray-400" />
                        <div className="flex text-sm text-gray-600 justify-center">
                          <label htmlFor="file-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-primary-600 hover:text-primary-500 focus-within:outline-none">
                            <span>Upload a file</span>
                            <input id="file-upload" name="file-upload" type="file" multiple className="sr-only" onChange={handleFileChange} accept=".pdf,.jpg,.jpeg,.png,.webp" />
                          </label>
                          <p className="pl-1">or drag and drop</p>
                        </div>
                        <p className="text-xs text-gray-500">
                          PDF, PNG, JPG up to 10MB
                        </p>
                      </div>
                    </div>
                  </div>

                  {files.length > 0 && (
                    <div className="mb-6">
                      <h4 className="text-sm font-medium text-gray-700 mb-3">Selected Files ({files.length})</h4>
                      <ul className="space-y-2 border border-gray-200 rounded-lg divide-y divide-gray-200">
                        {files.map((file, idx) => (
                          <li key={idx} className="flex items-center justify-between p-3 text-sm">
                            <div className="flex items-center truncate">
                              <FileText className="w-4 h-4 text-gray-400 mr-2 flex-shrink-0" />
                              <span className="truncate text-gray-700 font-medium">{file.name}</span>
                              <span className="ml-2 text-gray-500 text-xs">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFile(idx)}
                              className="text-red-500 hover:text-red-700 p-1"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex justify-end pt-4 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => navigate(`/properties/${id}`)}
                      className="btn bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 mr-3"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitLoading || files.length === 0}
                      className="btn btn-primary flex items-center"
                    >
                      {submitLoading ? (
                        <>
                          <Loader className="w-4 h-4 mr-2 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        verification ? 'Resubmit Documents' : 'Submit Verification'
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubmitVerificationPage;
