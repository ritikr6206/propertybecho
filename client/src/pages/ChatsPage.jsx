import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { AuthContext } from '../context/AuthContext';
import { MessageCircle, Clock, Search, Archive } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { getSocket } from '../services/socket';

const ChatsPage = () => {
  const { user } = useContext(AuthContext);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const { connected, isUserOnline } = useSocket();

  // Listen for real-time chat updates
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !connected) return;

    const handleNewMessage = ({ message }) => {
      setConversations(prev => prev.map(conv => {
        if (conv._id === message.conversation) {
          return {
            ...conv,
            lastMessage: message.message,
            lastMessageAt: message.createdAt,
            unreadCount: (conv.unreadCount || 0) + (message.sender._id !== user._id ? 1 : 0),
          };
        }
        return conv;
      }).sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)));
    };

    socket.on('chat:newMessage', handleNewMessage);
    return () => socket.off('chat:newMessage', handleNewMessage);
  }, [connected, user]);

  useEffect(() => {
    fetchConversations();
  }, []);

  const fetchConversations = async () => {
    try {
      const res = await api.get('/chats/conversations');
      if (res.data.success) {
        setConversations(res.data.data);
      }
    } catch (error) {
      console.error("Failed to fetch conversations", error);
    } finally {
      setLoading(false);
    }
  };

  const handleArchive = async (e, id) => {
    e.preventDefault(); // Prevent navigating to chat
    if (!window.confirm("Are you sure you want to archive this conversation?")) return;

    try {
      await api.put(`/chats/conversations/${id}/archive`);
      // Remove from list
      setConversations(prev => prev.filter(c => c._id !== id));
    } catch (error) {
      alert("Failed to archive conversation");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="h-12 w-12 animate-spin rounded-full border-t-4 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="mb-8 flex items-center gap-3">
          <div className="bg-primary-100 p-3 rounded-full">
            <MessageCircle className="h-6 w-6 text-primary-600" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Messages</h1>
            <p className="text-gray-500 mt-1">Connect with buyers and sellers.</p>
          </div>
        </div>

        {conversations.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center mt-8">
            <div className="bg-gray-50 h-24 w-24 rounded-full flex items-center justify-center mx-auto mb-6">
              <MessageCircle className="h-10 w-10 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No active messages</h3>
            <p className="text-gray-500 max-w-md mx-auto mb-6">
              When you contact a seller or a buyer contacts you, your conversations will appear here.
            </p>
            <Link 
              to="/properties"
              className="inline-flex items-center gap-2 bg-primary-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-primary-700 transition-colors"
            >
              <Search className="h-4 w-4" /> Browse Properties
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="divide-y divide-gray-100">
              {conversations.map(conv => {
                const isBuyer = conv.buyer._id === user._id;
                const otherParty = isBuyer ? conv.seller : conv.buyer;
                
                return (
                  <Link 
                    key={conv._id} 
                    to={`/chats/${conv._id}`}
                    className="flex items-center gap-4 p-4 sm:p-6 hover:bg-gray-50 transition-colors group relative"
                  >
                    {/* Avatar */}
                    <div className="relative shrink-0">
                      <img 
                        src={otherParty.profileImage || `https://ui-avatars.com/api/?name=${otherParty.name}`} 
                        alt={otherParty.name} 
                        className="w-14 h-14 rounded-full object-cover border border-gray-200"
                      />
                      {conv.unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full border-2 border-white">
                          {conv.unreadCount}
                        </span>
                      )}
                      {isUserOnline(otherParty._id) && (
                        <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></span>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-1">
                        <h4 className="font-bold text-gray-900 truncate pr-4">
                          {otherParty.name}
                        </h4>
                        <span className="text-xs text-gray-400 whitespace-nowrap">
                          {conv.lastMessageAt ? new Date(conv.lastMessageAt).toLocaleDateString() : 'New'}
                        </span>
                      </div>
                      
                      <div className="text-sm font-medium text-primary-600 truncate mb-1">
                        {conv.propertySnapshot?.title || 'Unknown Property'}
                      </div>
                      
                      <p className={`text-sm truncate ${conv.unreadCount > 0 ? 'text-gray-900 font-semibold' : 'text-gray-500'}`}>
                        {conv.lastMessage || 'No messages yet'}
                      </p>
                    </div>

                    {/* Actions */}
                    <button 
                      onClick={(e) => handleArchive(e, conv._id)}
                      className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full opacity-0 group-hover:opacity-100 transition-all ml-2"
                      title="Archive Conversation"
                    >
                      <Archive className="h-5 w-5" />
                    </button>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default ChatsPage;
