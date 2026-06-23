import { useState, useEffect, useContext, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  MapPin,
  IndianRupee,
  Hash,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Upload,
  ShieldCheck,
  ShieldX,
  MessageSquare,
  ChevronRight,
  User,
  Mail,
  Calendar,
  Tag,
  CircleDot,
  Loader2,
  X,
  Send,
  Ban,
  Flag,
  CreditCard,
  Eye,
  Download,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import api from '../utils/api';
import { AuthContext } from '../context/AuthContext';

const STATUSES = [
  'initiated',
  'in_progress',
  'documents_pending',
  'documents_submitted',
  'under_verification',
  'payment_pending',
  'payment_received',
  'completed',
];

const STATUS_META = {
  initiated: { label: 'Initiated', color: 'gray', bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300', dot: 'bg-gray-400' },
  in_progress: { label: 'In Progress', color: 'blue', bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-300', dot: 'bg-blue-500' },
  documents_pending: { label: 'Documents Pending', color: 'yellow', bg: 'bg-yellow-100', text: 'text-yellow-700', border: 'border-yellow-300', dot: 'bg-yellow-500' },
  documents_submitted: { label: 'Documents Submitted', color: 'indigo', bg: 'bg-indigo-100', text: 'text-indigo-700', border: 'border-indigo-300', dot: 'bg-indigo-500' },
  under_verification: { label: 'Under Verification', color: 'purple', bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-300', dot: 'bg-purple-500' },
  payment_pending: { label: 'Payment Pending', color: 'orange', bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-300', dot: 'bg-orange-500' },
  payment_received: { label: 'Payment Received', color: 'teal', bg: 'bg-teal-100', text: 'text-teal-700', border: 'border-teal-300', dot: 'bg-teal-500' },
  completed: { label: 'Completed', color: 'green', bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-300', dot: 'bg-green-500' },
  cancelled: { label: 'Cancelled', color: 'red', bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-300', dot: 'bg-red-500' },
  disputed: { label: 'Disputed', color: 'red', bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-300', dot: 'bg-red-500' },
};

const TIMELINE_ICONS = {
  status_change: RefreshCw,
  document: FileText,
  dispute: AlertTriangle,
  system: Sparkles,
  payment: CreditCard,
};

const DOCUMENT_TYPES = [
  'sale_agreement',
  'title_deed',
  'noc',
  'identity_proof',
  'address_proof',
  'encumbrance_certificate',
  'tax_receipt',
  'other',
];

function formatCurrency(amount) {
  if (amount == null) return '—';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

function relativeTime(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.initiated;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${meta.bg} ${meta.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

function TypeBadge({ type }) {
  const isSale = type === 'sale';
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${isSale ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}>
      <Tag className="w-3 h-3" />
      {isSale ? 'Sale' : 'Rental'}
    </span>
  );
}

function Avatar({ src, name, size = 'md' }) {
  const sizeClasses = size === 'sm' ? 'w-8 h-8 text-xs' : size === 'lg' ? 'w-14 h-14 text-lg' : 'w-10 h-10 text-sm';
  if (src) {
    return <img src={src} alt={name} className={`${sizeClasses} rounded-full object-cover ring-2 ring-white shadow`} />;
  }
  const initials = (name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className={`${sizeClasses} rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-white font-bold ring-2 ring-white shadow`}>
      {initials}
    </div>
  );
}

function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 animate-in fade-in zoom-in-95">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-gray-900">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function TransactionDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);

  const [transaction, setTransaction] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);

  const [cancelModal, setCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const [disputeModal, setDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeDescription, setDisputeDescription] = useState('');

  const [uploadDocType, setUploadDocType] = useState('sale_agreement');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const fetchTransaction = async () => {
    try {
      const { data } = await api.get(`/transactions/${id}`);
      setTransaction(data.data || data.transaction || data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load transaction');
    }
  };

  const fetchTimeline = async () => {
    try {
      const { data } = await api.get(`/transactions/${id}/timeline`);
      const timelineData = data.data || data.timeline || data || [];
      setTimeline(Array.isArray(timelineData) ? timelineData : []);
    } catch {
      setTimeline([]);
    }
  };

  const fetchDocuments = async () => {
    try {
      const { data } = await api.get(`/transactions/${id}/documents`);
      const docsData = data.data || data.documents || data || [];
      setDocuments(Array.isArray(docsData) ? docsData : []);
    } catch {
      setDocuments([]);
    }
  };

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      await Promise.all([fetchTransaction(), fetchTimeline(), fetchDocuments()]);
      setLoading(false);
    };
    loadAll();
  }, [id]);

  const getUserRole = () => {
    if (!transaction || !user) return null;
    if (user.role === 'admin') return 'admin';
    if (transaction.buyer?._id === user._id || transaction.buyer === user._id) return 'buyer';
    if (transaction.seller?._id === user._id || transaction.seller === user._id) return 'seller';
    return null;
  };

  const handleStatusUpdate = async (newStatus) => {
    setActionLoading(true);
    try {
      await api.patch(`/transactions/${id}/status`, { status: newStatus });
      await Promise.all([fetchTransaction(), fetchTimeline()]);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelReason.trim()) return;
    setActionLoading(true);
    try {
      await api.patch(`/transactions/${id}/cancel`, { reason: cancelReason.trim() });
      setCancelModal(false);
      setCancelReason('');
      await Promise.all([fetchTransaction(), fetchTimeline()]);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel transaction');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDispute = async () => {
    if (!disputeReason.trim()) return;
    setActionLoading(true);
    try {
      await api.post('/disputes', {
        transactionId: id,
        reason: disputeReason.trim(),
        description: disputeDescription.trim(),
      });
      setDisputeModal(false);
      setDisputeReason('');
      setDisputeDescription('');
      await Promise.all([fetchTransaction(), fetchTimeline()]);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to raise dispute');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDocumentUpload = async () => {
    if (!uploadFile) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('document', uploadFile);
      formData.append('documentType', uploadDocType);
      await api.post(`/transactions/${id}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await fetchDocuments();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  const handleDocumentAction = async (docId, action) => {
    try {
      await api.patch(`/transactions/${id}/documents/${docId}/verify`, { action });
      await fetchDocuments();
    } catch (err) {
      alert(err.response?.data?.message || `Failed to ${action} document`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
          <p className="text-sm text-gray-500 font-medium">Loading transaction…</p>
        </div>
      </div>
    );
  }

  if (error || !transaction) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md text-center">
          <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-gray-900 mb-2">Transaction Not Found</h2>
          <p className="text-sm text-gray-500 mb-6">{error || 'The requested transaction could not be loaded.'}</p>
          <Link to="/transactions" className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to Transactions
          </Link>
        </div>
      </div>
    );
  }

  const role = getUserRole();
  const status = transaction.status;
  const currentIdx = STATUSES.indexOf(status);
  const isTerminal = status === 'cancelled' || status === 'disputed' || status === 'completed';
  const property = transaction.property || {};
  const buyer = transaction.buyer || {};
  const seller = transaction.seller || {};

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <Link to="/transactions" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-indigo-600 font-medium mb-6 transition-colors group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          Back to Transactions
        </Link>

        {/* ───────── HEADER ───────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Property Snapshot */}
            <div className="flex-shrink-0">
              {property.images?.[0] ? (
                <img src={property.images[0]} alt={property.title} className="w-full lg:w-48 h-36 rounded-xl object-cover" />
              ) : (
                <div className="w-full lg:w-48 h-36 rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
                  <Building2 className="w-10 h-10 text-gray-300" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-start gap-3 mb-3">
                <TypeBadge type={transaction.type} />
                <StatusBadge status={status} />
              </div>

              <h1 className="text-2xl font-bold text-gray-900 mb-1 truncate">
                {property.title || 'Untitled Property'}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 mb-4">
                {property.city && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {property.city}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5" />
                  {transaction.transactionNumber || `PB-TXN-2026-${String(transaction._id).slice(-6).toUpperCase()}`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                {property.price != null && (
                  <div>
                    <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">Listed Price</p>
                    <p className="text-lg font-bold text-gray-900 flex items-center gap-1">
                      <IndianRupee className="w-4 h-4" />
                      {formatCurrency(property.price).replace('₹', '')}
                    </p>
                  </div>
                )}
                {transaction.agreedPrice != null && (
                  <div>
                    <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">Agreed Price</p>
                    <p className="text-lg font-bold text-emerald-600 flex items-center gap-1">
                      <IndianRupee className="w-4 h-4" />
                      {formatCurrency(transaction.agreedPrice).replace('₹', '')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ───────── STATUS PROGRESS BAR ───────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6 overflow-x-auto">
          <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-5">Transaction Progress</h2>

          {status === 'cancelled' || status === 'disputed' ? (
            <div className="flex items-center justify-center gap-3 py-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                {status === 'cancelled' ? <Ban className="w-5 h-5 text-red-600" /> : <AlertTriangle className="w-5 h-5 text-red-600" />}
              </div>
              <div>
                <p className="text-sm font-bold text-red-700">{STATUS_META[status].label}</p>
                {transaction.cancellationReason && (
                  <p className="text-xs text-red-500 mt-0.5">Reason: {transaction.cancellationReason}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center min-w-[700px]">
              {STATUSES.map((s, idx) => {
                const isCompleted = idx < currentIdx;
                const isCurrent = idx === currentIdx;
                const isFuture = idx > currentIdx;
                const meta = STATUS_META[s];
                return (
                  <div key={s} className="flex items-center flex-1 last:flex-none">
                    <div className="flex flex-col items-center relative group">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                          isCompleted
                            ? 'bg-green-500 text-white shadow-md shadow-green-200'
                            : isCurrent
                              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 ring-4 ring-indigo-100 animate-pulse'
                              : 'bg-gray-100 text-gray-400'
                        }`}
                      >
                        {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : idx + 1}
                      </div>
                      <p
                        className={`text-[10px] mt-2 font-medium text-center max-w-[80px] leading-tight ${
                          isCurrent ? 'text-indigo-700 font-bold' : isCompleted ? 'text-green-700' : 'text-gray-400'
                        }`}
                      >
                        {meta.label}
                      </p>
                    </div>
                    {idx < STATUSES.length - 1 && (
                      <div className={`flex-1 h-0.5 mx-1 rounded-full ${isCompleted ? 'bg-green-400' : 'bg-gray-200'}`} />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ───────── PARTIES INFO ───────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {[
            { label: 'Buyer', party: buyer, icon: User },
            { label: 'Seller', party: seller, icon: Building2 },
          ].map(({ label, party, icon: Icon }) => (
            <div key={label} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-indigo-600" />
                </div>
                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">{label}</h3>
              </div>
              <div className="flex items-center gap-4">
                <Avatar src={party.avatar} name={party.name} size="lg" />
                <div className="min-w-0">
                  <p className="text-base font-bold text-gray-900 truncate">{party.name || '—'}</p>
                  {party.email && (
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 mt-0.5 truncate">
                      <Mail className="w-3.5 h-3.5 flex-shrink-0" />
                      {party.email}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* ───────── TIMELINE ───────── */}
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-5 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-500" />
              Timeline
            </h2>

            {timeline.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No timeline events yet.</p>
            ) : (
              <div className="relative">
                <div className="absolute left-5 top-2 bottom-2 w-0.5 bg-gray-100" />
                <div className="space-y-6">
                  {timeline.map((event, idx) => {
                    const IconComp = TIMELINE_ICONS[event.eventType] || CircleDot;
                    return (
                      <div key={event._id || idx} className="relative flex gap-4 pl-0">
                        <div className="relative z-10 flex-shrink-0 w-10 h-10 rounded-full bg-gray-50 border-2 border-white shadow flex items-center justify-center">
                          <IconComp className="w-4 h-4 text-indigo-500" />
                        </div>
                        <div className="flex-1 min-w-0 pt-0.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-gray-900">{event.title}</p>
                            <span className="text-[11px] text-gray-400 whitespace-nowrap flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {relativeTime(event.createdAt || event.timestamp)}
                            </span>
                          </div>
                          {event.description && (
                            <p className="text-sm text-gray-500 mt-0.5">{event.description}</p>
                          )}
                          {event.triggeredBy && (
                            <div className="flex items-center gap-2 mt-2">
                              <Avatar src={event.triggeredBy.avatar} name={event.triggeredBy.name} size="sm" />
                              <span className="text-xs text-gray-500 font-medium">{event.triggeredBy.name}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ───────── ACTIONS ───────── */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-5 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              Actions
            </h2>

            <div className="space-y-3">
              {/* Seller actions */}
              {role === 'seller' && status === 'initiated' && (
                <button
                  onClick={() => handleStatusUpdate('in_progress')}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-between px-4 py-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <span>Accept & Start</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              {role === 'seller' && status === 'in_progress' && (
                <button
                  onClick={() => handleStatusUpdate('documents_pending')}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-between px-4 py-3 bg-yellow-50 hover:bg-yellow-100 text-yellow-700 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <span>Request Documents</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              {role === 'seller' && status === 'documents_submitted' && (
                <button
                  onClick={() => handleStatusUpdate('under_verification')}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-between px-4 py-3 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <span>Begin Verification</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              {/* Buyer actions */}
              {role === 'buyer' && status === 'documents_pending' && (
                <button
                  onClick={() => handleStatusUpdate('documents_submitted')}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-between px-4 py-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <span>Submit Documents</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              {/* Admin actions */}
              {role === 'admin' && status === 'under_verification' && (
                <button
                  onClick={() => handleStatusUpdate('payment_pending')}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-between px-4 py-3 bg-orange-50 hover:bg-orange-100 text-orange-700 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <span>Approve → Payment Pending</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
              {role === 'admin' && status === 'payment_received' && (
                <button
                  onClick={() => handleStatusUpdate('completed')}
                  disabled={actionLoading}
                  className="w-full flex items-center justify-between px-4 py-3 bg-green-50 hover:bg-green-100 text-green-700 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <span>Mark Completed</span>
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              )}

              {/* Chat */}
              {transaction.conversationId && (
                <button
                  onClick={() => navigate(`/chats/${transaction.conversationId}`)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-xl text-sm font-semibold transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    Open Chat
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              {/* Cancel + Dispute (only if not terminal) */}
              {!isTerminal && role && (
                <>
                  <hr className="border-gray-100 my-2" />
                  <button
                    onClick={() => setCancelModal(true)}
                    className="w-full flex items-center justify-between px-4 py-3 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-sm font-semibold transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Ban className="w-4 h-4" />
                      Cancel Transaction
                    </span>
                  </button>
                  <button
                    onClick={() => setDisputeModal(true)}
                    className="w-full flex items-center justify-between px-4 py-3 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-xl text-sm font-semibold transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Flag className="w-4 h-4" />
                      Raise Dispute
                    </span>
                  </button>
                </>
              )}

              {isTerminal && (
                <p className="text-xs text-gray-400 text-center py-3">No further actions available.</p>
              )}
            </div>
          </div>
        </div>

        {/* ───────── DOCUMENTS ───────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
          <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-5 flex items-center gap-2">
            <FileText className="w-4 h-4 text-indigo-500" />
            Documents
          </h2>

          {/* Upload Form */}
          {!isTerminal && role && (
            <div className="flex flex-col sm:flex-row gap-3 mb-6 p-4 bg-gray-50 rounded-xl border border-dashed border-gray-200">
              <select
                value={uploadDocType}
                onChange={(e) => setUploadDocType(e.target.value)}
                className="px-3 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                {DOCUMENT_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  </option>
                ))}
              </select>

              <div className="flex-1 flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={(e) => setUploadFile(e.target.files[0] || null)}
                  className="flex-1 text-sm text-gray-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-600 hover:file:bg-indigo-100 file:cursor-pointer file:transition-colors"
                />
              </div>

              <button
                onClick={handleDocumentUpload}
                disabled={!uploadFile || uploading}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                Upload
              </button>
            </div>
          )}

          {/* Document Grid */}
          {documents.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No documents uploaded yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {documents.map((doc) => (
                <div
                  key={doc._id}
                  className="border border-gray-100 rounded-xl p-4 hover:shadow-md hover:border-gray-200 transition-all group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-5 h-5 text-indigo-500" />
                    </div>
                    <StatusBadge status={doc.status || 'pending'} />
                  </div>

                  <h4 className="text-sm font-semibold text-gray-900 truncate mb-1">
                    {doc.title || doc.originalName || 'Document'}
                  </h4>

                  <span className="inline-block px-2 py-0.5 bg-gray-100 text-gray-500 rounded text-[11px] font-medium mb-3">
                    {(doc.documentType || doc.type || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  </span>

                  <div className="flex items-center gap-2 pt-3 border-t border-gray-50">
                    {doc.url && (
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-medium transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </a>
                    )}

                    {role === 'seller' && doc.status !== 'verified' && doc.status !== 'rejected' && (
                      <>
                        <button
                          onClick={() => handleDocumentAction(doc._id, 'verified')}
                          className="flex items-center gap-1 text-xs text-green-600 hover:text-green-800 font-medium transition-colors ml-auto"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verify
                        </button>
                        <button
                          onClick={() => handleDocumentAction(doc._id, 'rejected')}
                          className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700 font-medium transition-colors"
                        >
                          <ShieldX className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ───────── CANCEL MODAL ───────── */}
      <Modal open={cancelModal} onClose={() => setCancelModal(false)} title="Cancel Transaction">
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            Are you sure you want to cancel this transaction? This action cannot be undone.
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Reason</label>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              placeholder="Explain why you're cancelling…"
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={() => setCancelModal(false)}
              className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-800 transition-colors"
            >
              Go Back
            </button>
            <button
              onClick={handleCancel}
              disabled={!cancelReason.trim() || actionLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 text-white rounded-xl text-sm font-semibold hover:bg-red-700 transition-colors disabled:opacity-50"
            >
              {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
              Confirm Cancellation
            </button>
          </div>
        </div>
      </Modal>

      {/* ───────── DISPUTE MODAL ───────── */}
      <Modal open={disputeModal} onClose={() => setDisputeModal(false)} title="Raise a Dispute">
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            Raise a dispute if you believe there's an issue with this transaction. Our team will review it.
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Reason</label>
            <input
              type="text"
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Brief reason for the dispute"
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
            <textarea
              value={disputeDescription}
              onChange={(e) => setDisputeDescription(e.target.value)}
              rows={4}
              placeholder="Describe the issue in detail…"
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={() => setDisputeModal(false)}
              className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleDispute}
              disabled={!disputeReason.trim() || actionLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 text-white rounded-xl text-sm font-semibold hover:bg-amber-700 transition-colors disabled:opacity-50"
            >
              {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Submit Dispute
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
