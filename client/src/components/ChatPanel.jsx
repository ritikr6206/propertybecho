import React, { useState, useEffect, useRef, useContext } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { AuthContext } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { getSocket } from '../services/socket';
import { Send, Loader, Check, CheckCheck, MessageCircle, Image as ImageIcon, ArrowLeft } from 'lucide-react';

/**
 * Unified chat panel for property chats.
 */
const ChatPanel = ({ conversation, onBack }) => {
  const { user } = useContext(AuthContext);
  const { connected, isUserOnline } = useSocket();

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sendLoading, setSendLoading] = useState(false);
  const [isOtherTyping, setIsOtherTyping] = useState(false);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // Derive properties
  const conversationId = conversation?._id;
  const otherParty = conversation?._otherParty;
  const propertyTitle = conversation?._propertyTitle;
  const propertyPrice = conversation?._propertyPrice;
  const propertyImage = conversation?._propertyImage;
  const propertyId = conversation?._propertyId;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Fetch messages
  const fetchMessages = async () => {
    if (!conversationId) return;
    try {
      const res = await api.get(`/chats/conversations/${conversationId}/messages`);
      if (res.data.success) {
        setMessages(res.data.data);
        setTimeout(scrollToBottom, 100);
      }
    } catch (err) {
      console.error('Failed to fetch messages:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch messages on mount or conversation change
  useEffect(() => {
    if (!conversationId) return;
    setLoading(true);
    setMessages([]);
    setIsOtherTyping(false);
    fetchMessages();
  }, [conversationId]);

  // Fallback polling when disconnected
  useEffect(() => {
    if (!conversationId || connected) return;
    const interval = setInterval(fetchMessages, 5000);
    return () => clearInterval(interval);
  }, [conversationId, connected]);

  // Socket events
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !connected || !conversationId) return;

    socket.emit('join:conversation', { conversationId });
    socket.emit('chat:markRead', { conversationId });

    const handleNewMessage = ({ message }) => {
      setMessages(prev => {
        if (prev.find(m => m._id === message._id)) return prev;
        return [...prev, message];
      });
      setTimeout(scrollToBottom, 100);
      socket.emit('chat:markRead', { conversationId });
    };

    const handleTyping = ({ userId: typingUserId }) => {
      if (typingUserId !== user?._id) {
        setIsOtherTyping(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => setIsOtherTyping(false), 3000);
      }
    };

    const handleStopTyping = ({ userId: typingUserId }) => {
      if (typingUserId !== user?._id) setIsOtherTyping(false);
    };

    const handleMessagesRead = ({ readBy }) => {
      if (readBy !== user?._id) {
        setMessages(prev => prev.map(msg =>
          msg.sender?._id === user?._id ? { ...msg, read: true } : msg
        ));
      }
    };

    socket.on('chat:newMessage', handleNewMessage);
    socket.on('chat:typing', handleTyping);
    socket.on('chat:stopTyping', handleStopTyping);
    socket.on('chat:messagesRead', handleMessagesRead);

    return () => {
      socket.emit('leave:conversation', { conversationId });
      socket.off('chat:newMessage', handleNewMessage);
      socket.off('chat:typing', handleTyping);
      socket.off('chat:stopTyping', handleStopTyping);
      socket.off('chat:messagesRead', handleMessagesRead);
    };
  }, [conversationId, connected, user]);

  // Send message
  const handleSend = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !conversationId) return;

    setSendLoading(true);
    try {
      const res = await api.post('/chats/messages', {
        conversationId,
        messageText: newMessage.trim()
      });

      // Only add locally when socket is disconnected (fallback)
      if (!connected && res.data.success) {
        setMessages(prev => [...prev, res.data.data]);
        setTimeout(scrollToBottom, 100);
      }
      setNewMessage('');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to send message');
    } finally {
      setSendLoading(false);
    }
  };

  // Typing emission
  const handleInputChange = (e) => {
    setNewMessage(e.target.value);
    const socket = getSocket();
    if (socket && connected && conversationId) {
      socket.emit('chat:typing', { conversationId });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('chat:stopTyping', { conversationId });
      }, 2000);
    }
  };

  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 text-center px-4">
        <div className="bg-gray-100 p-6 rounded-full mb-4">
          <MessageCircle className="h-12 w-12 text-gray-300" />
        </div>
        <h3 className="text-lg font-semibold text-gray-500 mb-1">Select a conversation</h3>
        <p className="text-sm text-gray-400 max-w-xs">
          Choose a conversation from the sidebar to start chatting
        </p>
      </div>
    );
  }

  const avatarUrl = otherParty?.profileImage || otherParty?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(otherParty?.name || 'U')}&background=6366f1&color=fff`;

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="shrink-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3">
        {onBack && (
          <button onClick={onBack} className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors lg:hidden">
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="relative">
          <img src={avatarUrl} alt={otherParty?.name} className="h-10 w-10 rounded-full object-cover border border-gray-200" />
          {isUserOnline(otherParty?._id) && (
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white"></span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-gray-900 text-sm truncate">{otherParty?.name}</h2>
          <p className="text-xs text-gray-500 truncate">
            {isUserOnline(otherParty?._id) ? (
              <span className="text-green-500 font-medium">● Online</span>
            ) : (
              <span className="text-blue-500">🏠 Property Chat</span>
            )}
          </p>
        </div>
      </div>

      {/* Property Snapshot */}
      {propertyTitle && (
        <Link
          to={propertyId ? `/properties/${propertyId}` : '#'}
          className="shrink-0 bg-primary-50 border-b border-primary-100 px-4 py-2.5 flex items-center gap-3 hover:bg-primary-100 transition-colors"
        >
          <div className="w-10 h-10 bg-gray-200 rounded-lg overflow-hidden shrink-0">
            {propertyImage ? (
              <img src={propertyImage} alt="Property" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ImageIcon className="h-4 w-4 text-gray-400" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-gray-900 truncate">{propertyTitle}</div>
            {propertyPrice && (
              <div className="text-[10px] font-semibold text-primary-700">₹{Number(propertyPrice).toLocaleString('en-IN')}</div>
            )}
          </div>
        </Link>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 bg-gray-50 space-y-3">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader className="h-8 w-8 animate-spin text-primary-500" />
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <MessageCircle className="h-12 w-12 text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm">No messages yet. Say hello!</p>
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.sender?._id === user?._id;
            return (
              <div key={msg._id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] rounded-2xl px-4 py-2 ${
                  isMe 
                    ? 'bg-primary-600 text-white rounded-br-sm' 
                    : 'bg-white text-gray-800 border border-gray-200 rounded-bl-sm shadow-sm'
                }`}>
                  <p className="text-sm whitespace-pre-wrap break-words mb-1">{msg.message}</p>
                  <div className={`flex items-center justify-end gap-1 text-[10px] ${isMe ? 'text-primary-100' : 'text-gray-400'}`}>
                    <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {isMe && (
                      msg.read ? <CheckCheck className="h-3 w-3 text-white" /> : <Check className="h-3 w-3" />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing Indicator */}
      {isOtherTyping && (
        <div className="shrink-0 px-4 py-1 bg-gray-50 border-t border-gray-100">
          <span className="text-xs text-gray-400 italic flex items-center gap-1">
            <span className="flex gap-0.5">
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
            </span>
            {otherParty?.name} is typing...
          </span>
        </div>
      )}

      {/* Input */}
      <div className="shrink-0 bg-white border-t border-gray-200 p-3">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={handleInputChange}
            placeholder="Type a message..."
            className="flex-1 bg-gray-100 border-transparent focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 rounded-full px-5 py-3 outline-none transition-all text-sm"
          />
          <button
            type="submit"
            disabled={sendLoading || !newMessage.trim()}
            className="bg-primary-600 text-white h-11 w-11 rounded-full flex items-center justify-center shrink-0 hover:bg-primary-700 disabled:opacity-50 transition-colors shadow-sm"
          >
            {sendLoading ? <Loader className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5 ml-0.5" />}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatPanel;
