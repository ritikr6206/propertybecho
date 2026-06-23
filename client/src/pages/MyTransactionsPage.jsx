import { useState, useEffect, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calendar,
  FileText,
  Home,
  IndianRupee,
  Loader2,
  Search,
  Tag,
  User,
} from 'lucide-react';
import api from '../utils/api';
import { AuthContext } from '../context/AuthContext';

const STATUS_CONFIG = {
  initiated: { label: 'Initiated', bg: 'bg-gray-100', text: 'text-gray-700', dot: 'bg-gray-400' },
  in_progress: { label: 'In Progress', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  documents_pending: { label: 'Documents Pending', bg: 'bg-yellow-50', text: 'text-yellow-700', dot: 'bg-yellow-500' },
  documents_submitted: { label: 'Documents Submitted', bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500' },
  under_verification: { label: 'Under Verification', bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-500' },
  payment_pending: { label: 'Payment Pending', bg: 'bg-orange-50', text: 'text-orange-700', dot: 'bg-orange-500' },
  payment_received: { label: 'Payment Received', bg: 'bg-teal-50', text: 'text-teal-700', dot: 'bg-teal-500' },
  completed: { label: 'Completed', bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  cancelled: { label: 'Cancelled', bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
  disputed: { label: 'Disputed', bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-600' },
};

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

function formatINR(amount) {
  if (amount == null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function relativeTime(dateString) {
  if (!dateString) return '';
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffDay > 30) {
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  if (diffDay > 0) return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`;
  if (diffHr > 0) return `${diffHr} hour${diffHr > 1 ? 's' : ''} ago`;
  if (diffMin > 0) return `${diffMin} minute${diffMin > 1 ? 's' : ''} ago`;
  return 'Just now';
}

function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.initiated;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${config.bg} ${config.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

function TypeBadge({ type }) {
  const isSale = type === 'sale';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold tracking-wide uppercase ${
        isSale
          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
          : 'bg-sky-50 text-sky-700 ring-1 ring-sky-600/20'
      }`}
    >
      {isSale ? <Home className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
      {isSale ? 'Sale' : 'Rental'}
    </span>
  );
}

function PropertyImage({ src, title }) {
  if (src) {
    return (
      <img
        src={src}
        alt={title}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    );
  }
  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500">
      <Home className="h-10 w-10 text-white/60" />
    </div>
  );
}

function OtherPartyAvatar({ name }) {
  const initials = name
    ? name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '?';
  return (
    <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-[10px] font-bold text-white shadow-sm">
      {initials}
    </div>
  );
}

function TransactionCard({ transaction, currentUserId }) {
  const navigate = useNavigate();
  const {
    _id,
    transactionNumber,
    transactionType,
    property,
    agreedPrice,
    status,
    buyer,
    seller,
    tenant,
    landlord,
    createdAt,
  } = transaction;

  const otherParty =
    transactionType === 'sale'
      ? buyer?._id === currentUserId
        ? seller
        : buyer
      : tenant?._id === currentUserId
        ? landlord
        : tenant;

  const otherPartyName = otherParty?.name || 'Unknown';
  const propertyTitle = property?.title || 'Untitled Property';
  const propertyCity = property?.address?.city || property?.city || '';
  const propertyImage =
    property?.images?.[0]?.url || property?.images?.[0] || property?.image || null;

  return (
    <div
      onClick={() => navigate(`/transactions/${_id}`)}
      className="group cursor-pointer overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all duration-200 hover:border-gray-200 hover:shadow-md"
    >
      <div className="relative h-44 overflow-hidden">
        <PropertyImage src={propertyImage} title={propertyTitle} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
        <div className="absolute left-3 top-3">
          <TypeBadge type={transactionType} />
        </div>
        <div className="absolute bottom-3 left-3 right-3">
          <p className="truncate text-sm font-semibold text-white drop-shadow-sm">
            {propertyTitle}
          </p>
          {propertyCity && (
            <p className="mt-0.5 truncate text-xs text-white/80">{propertyCity}</p>
          )}
        </div>
      </div>

      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-mono text-xs text-gray-400">
            {transactionNumber || `PB-TXN-${_id?.slice(-6)?.toUpperCase()}`}
          </p>
          <StatusBadge status={status} />
        </div>

        <div className="mb-3 flex items-center gap-1.5">
          <IndianRupee className="h-4 w-4 text-gray-500" />
          <span className="text-lg font-bold text-gray-900">{formatINR(agreedPrice)}</span>
        </div>

        <div className="flex items-center justify-between border-t border-gray-50 pt-3">
          <div className="flex items-center gap-2">
            <OtherPartyAvatar name={otherPartyName} />
            <div>
              <p className="text-xs font-medium text-gray-700 truncate max-w-[120px]">
                {otherPartyName}
              </p>
              <p className="text-[10px] text-gray-400">
                {transactionType === 'sale'
                  ? buyer?._id === currentUserId
                    ? 'Seller'
                    : 'Buyer'
                  : tenant?._id === currentUserId
                    ? 'Landlord'
                    : 'Tenant'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-xs text-gray-400">
            <Calendar className="h-3 w-3" />
            {relativeTime(createdAt)}
          </div>
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="h-44 animate-pulse bg-gray-200" />
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <div className="h-3 w-32 animate-pulse rounded bg-gray-200" />
          <div className="h-5 w-20 animate-pulse rounded-full bg-gray-200" />
        </div>
        <div className="h-6 w-28 animate-pulse rounded bg-gray-200" />
        <div className="flex items-center justify-between border-t border-gray-50 pt-3">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 animate-pulse rounded-full bg-gray-200" />
            <div className="h-3 w-20 animate-pulse rounded bg-gray-200" />
          </div>
          <div className="h-3 w-16 animate-pulse rounded bg-gray-200" />
        </div>
      </div>
    </div>
  );
}

function EmptyState({ tab }) {
  const messages = {
    all: "You don't have any transactions yet.",
    active: 'No active transactions at the moment.',
    completed: 'No completed transactions to show.',
    cancelled: 'No cancelled transactions.',
  };
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50/50 px-6 py-20">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm">
        <FileText className="h-8 w-8 text-gray-300" />
      </div>
      <p className="mb-1 text-base font-semibold text-gray-700">No transactions found</p>
      <p className="mb-6 text-sm text-gray-400">{messages[tab] || messages.all}</p>
      <Link
        to="/properties"
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:shadow-md hover:brightness-110"
      >
        <Search className="h-4 w-4" />
        Browse Properties
      </Link>
    </div>
  );
}

export default function MyTransactionsPage() {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState('all');
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchTransactions() {
      setLoading(true);
      setError(null);
      try {
        const params = activeTab !== 'all' ? { status: activeTab } : {};
        const { data } = await api.get('/api/transactions', { params });
        if (!cancelled) {
          setTransactions(data.transactions || data.data || data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to load transactions.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchTransactions();
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  return (
    <div className="min-h-screen bg-gray-50/80">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
              My Transactions
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Track and manage all your property transactions
            </p>
          </div>
          <Link
            to="/properties"
            className="inline-flex items-center gap-2 self-start rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:shadow-md hover:brightness-110 sm:self-auto"
          >
            <Search className="h-4 w-4" />
            Browse Properties
          </Link>
        </div>

        <div className="mb-6">
          <nav className="flex gap-1 rounded-xl bg-white p-1 shadow-sm ring-1 ring-gray-100">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                  activeTab === tab.key
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-sm'
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState tab={activeTab} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {transactions.map((txn) => (
              <TransactionCard
                key={txn._id}
                transaction={txn}
                currentUserId={user?._id}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
