import React, { useState } from 'react';
import { MessageCircle, Search, Home } from 'lucide-react';

const ConversationList = ({ 
  conversations, 
  activeId, 
  onSelect, 
  isUserOnline, 
  loading,
  user 
}) => {
  const [search, setSearch] = useState('');

  const filtered = conversations.filter(conv => {
    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      const name = conv._otherParty?.name?.toLowerCase() || '';
      const title = conv._propertyTitle?.toLowerCase() || '';
      return name.includes(q) || title.includes(q);
    }
    return true;
  });

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="shrink-0 px-4 pt-4 pb-4 border-b border-gray-100">
        <h2 className="text-xl font-bold text-gray-900 mb-3">Messages</h2>
        
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            className="w-full pl-10 pr-4 py-2.5 bg-gray-100 rounded-xl text-sm outline-none focus:bg-white focus:ring-2 focus:ring-primary-200 transition-all border border-transparent focus:border-primary-300"
          />
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="h-8 w-8 animate-spin rounded-full border-t-2 border-primary-500"></div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 px-4 text-center">
            <MessageCircle className="h-10 w-10 text-gray-300 mb-2" />
            <p className="text-sm text-gray-400">
              {search ? 'No matching conversations' : 'No conversations yet'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filtered.map(conv => {
              const isActive = conv._id === activeId;
              const other = conv._otherParty;
              const avatarUrl = other?.profileImage || other?.avatar || 
                `https://ui-avatars.com/api/?name=${encodeURIComponent(other?.name || 'U')}&background=6366f1&color=fff`;

              return (
                <button
                  key={conv._id}
                  onClick={() => onSelect(conv)}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors ${
                    isActive 
                      ? 'bg-primary-50 border-r-3 border-primary-500' 
                      : 'hover:bg-gray-50'
                  }`}
                >
                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <img 
                      src={avatarUrl} 
                      alt={other?.name} 
                      className="w-12 h-12 rounded-full object-cover border border-gray-200"
                    />
                    {conv.unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full border-2 border-white">
                        {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                      </span>
                    )}
                    {isUserOnline(other?._id) && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></span>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-0.5">
                      <h4 className={`text-sm truncate pr-2 ${conv.unreadCount > 0 ? 'font-bold text-gray-900' : 'font-semibold text-gray-700'}`}>
                        {other?.name || 'Unknown'}
                      </h4>
                      <span className="text-[10px] text-gray-400 whitespace-nowrap">
                        {conv.lastMessageAt ? formatTime(conv.lastMessageAt) : ''}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <Home className="h-3 w-3 text-primary-500" />
                      <span className="text-xs text-primary-600 font-medium truncate">
                        {conv._propertyTitle || 'Property'}
                      </span>
                    </div>

                    <p className={`text-xs truncate ${conv.unreadCount > 0 ? 'text-gray-800 font-medium' : 'text-gray-400'}`}>
                      {conv.lastMessage || 'No messages yet'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

function formatTime(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now - date;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return date.toLocaleDateString([], { weekday: 'short' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default ConversationList;
