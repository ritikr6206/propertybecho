import React, { useState, useEffect, useContext, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { AuthContext } from '../context/AuthContext';
import { ArrowLeft, Send, Image as ImageIcon, Loader, Check, CheckCheck, MessageCircle } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { getSocket } from '../services/socket';

const ChatDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [sendLoading, setSendLoading] = useState(false);
  const [error, setError] = useState('');
  const [isOtherTyping, setIsOtherTyping] = useState(false);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const { connected, isUserOnline } = useSocket();

  // Initial fetch + fallback polling when socket is disconnected
  useEffect(() => {
    fetchConversationAndMessages();
    
    let intervalId;
    if (!connected) {
      intervalId = setInterval(() => {
        fetchMessagesSilently();
      }, 5000);
    }

    return () => { if (intervalId) clearInterval(intervalId); };
  }, [id, connected]);

  // Real-time socket events
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !connected) return;

    socket.emit('join:conversation', { conversationId: id });
    socket.emit('chat:markRead', { conversationId: id });

    const handleNewMessage = ({ message }) => {
      setMessages(prev => {
        if (prev.find(m => m._id === message._id)) return prev;
        return [...prev, message];
      });
      setTimeout(scrollToBottom, 100);
      socket.emit('chat:markRead', { conversationId: id });
    };

    const handleTyping = ({ userId: typingUserId }) => {
      if (typingUserId !== user._id) {
        setIsOtherTyping(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => setIsOtherTyping(false), 3000);
      }
    };

    const handleStopTyping = ({ userId: typingUserId }) => {
      if (typingUserId !== user._id) setIsOtherTyping(false);
    };

    const handleMessagesRead = ({ readBy }) => {
      if (readBy !== user._id) {
        setMessages(prev => prev.map(msg =>
          msg.sender._id === user._id ? { ...msg, read: true } : msg
        ));
      }
    };

    socket.on('chat:newMessage', handleNewMessage);
    socket.on('chat:typing', handleTyping);
    socket.on('chat:stopTyping', handleStopTyping);
    socket.on('chat:messagesRead', handleMessagesRead);

    return () => {
      socket.emit('leave:conversation', { conversationId: id });
      socket.off('chat:newMessage', handleNewMessage);
      socket.off('chat:typing', handleTyping);
      socket.off('chat:stopTyping', handleStopTyping);
      socket.off('chat:messagesRead', handleMessagesRead);
    };
  }, [id, connected, user]);

  const fetchConversationAndMessages = async () => {
    try {
      const [convRes, msgRes] = await Promise.all([
        api.get(`/chats/conversations/${id}`),
        api.get(`/chats/conversations/${id}/messages`)
      ]);
      
      if (convRes.data.success) setConversation(convRes.data.data);
      if (msgRes.data.success) {
        setMessages(msgRes.data.data);
        scrollToBottom();
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load chat");
    } finally {
      setLoading(false);
    }
  };

  const fetchMessagesSilently = async () => {
    try {
      const msgRes = await api.get(`/chats/conversations/${id}/messages`);
      if (msgRes.data.success) {
        setMessages(prev => {
          // Only update if length changed or read status changed
          // Simple heuristic for phase 1
          if (prev.length !== msgRes.data.data.length) {
            setTimeout(scrollToBottom, 100);
            return msgRes.data.data;
          }
          // Also update to reflect read receipts
          return msgRes.data.data;
        });
      }
    } catch (error) {
      // ignore silent errors
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    setSendLoading(true);
    try {
      const res = await api.post('/chats/messages', {
        conversationId: id,
        messageText: newMessage.trim()
      });
      
      // When socket is connected, the 'chat:newMessage' event from the server
      // is the single source of truth — don't add locally to avoid duplicates.
      // When disconnected (fallback), add from REST response since no socket event will arrive.
      if (!connected && res.data.success) {
        setMessages(prev => [...prev, res.data.data]);
        scrollToBottom();
      }
      setNewMessage('');
    } catch (err) {
      alert(err.response?.data?.error || "Failed to send message");
    } finally {
      setSendLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="h-[calc(100vh-80px)] flex items-center justify-center bg-gray-50">
        <Loader className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className="h-[calc(100vh-80px)] flex flex-col items-center justify-center bg-gray-50 text-center px-4">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Chat Not Found</h2>
        <p className="text-gray-500 mb-6">{error || 'Unable to load conversation details.'}</p>
        <button onClick={() => navigate('/chats')} className="bg-primary-600 text-white px-6 py-2 rounded-xl">Go Back</button>
      </div>
    );
  }

  const isBuyer = conversation.buyer._id === user._id;
  const otherParty = isBuyer ? conversation.seller : conversation.buyer;

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] max-w-5xl mx-auto bg-white sm:border-x border-gray-200">
      
      {/* Header */}
      <div className="shrink-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-4">
        <button onClick={() => navigate('/chats')} className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </button>
        
        <img 
          src={otherParty.profileImage || `https://ui-avatars.com/api/?name=${otherParty.name}`} 
          alt={otherParty.name} 
          className="h-10 w-10 rounded-full object-cover border border-gray-200"
        />
        
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-gray-900 truncate">{otherParty.name}</h2>
          <p className="text-xs text-gray-500 truncate">
            {isUserOnline(otherParty._id) ? (
              <span className="text-green-500 font-medium">● Online</span>
            ) : (
              <span>{isBuyer ? 'Seller' : 'Buyer'}</span>
            )}
          </p>
        </div>
      </div>

      {/* Property Snapshot */}
      <Link 
        to={`/properties/${conversation.property}`} 
        className="shrink-0 bg-primary-50 border-b border-primary-100 px-4 py-3 flex items-center gap-4 hover:bg-primary-100 transition-colors"
      >
        <div className="w-12 h-12 bg-gray-200 rounded-lg overflow-hidden shrink-0">
          {conversation.propertySnapshot?.image ? (
            <img src={conversation.propertySnapshot.image} alt="Property" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center"><ImageIcon className="h-5 w-5 text-gray-400" /></div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold text-gray-900 truncate">{conversation.propertySnapshot?.title}</div>
          <div className="text-xs font-semibold text-primary-700">₹{conversation.propertySnapshot?.price?.toLocaleString('en-IN')}</div>
        </div>
      </Link>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 bg-gray-50 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <MessageCircle className="h-12 w-12 text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm max-w-xs">
              No messages yet. Send a message to start the conversation!
            </p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMe = msg.sender._id === user._id;
            
            return (
              <div key={msg._id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] rounded-2xl px-4 py-2 relative group ${
                  isMe ? 'bg-primary-600 text-white rounded-br-sm' : 'bg-white text-gray-800 border border-gray-200 rounded-bl-sm shadow-sm'
                }`}>
                  <p className="text-sm whitespace-pre-wrap break-words mb-1">{msg.message}</p>
                  <div className={`flex items-center justify-end gap-1 text-[10px] ${isMe ? 'text-primary-100' : 'text-gray-400'}`}>
                    <span>
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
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

      {/* Message Input */}
      <div className="shrink-0 bg-white border-t border-gray-200 p-4">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2 max-w-4xl mx-auto">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              const socket = getSocket();
              if (socket && connected) {
                socket.emit('chat:typing', { conversationId: id });
                if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                typingTimeoutRef.current = setTimeout(() => {
                  socket.emit('chat:stopTyping', { conversationId: id });
                }, 2000);
              }
            }}
            placeholder="Type a message..."
            className="flex-1 bg-gray-100 border-transparent focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 rounded-full px-5 py-3 outline-none transition-all text-sm"
          />
          <button
            type="submit"
            disabled={sendLoading || !newMessage.trim()}
            className="bg-primary-600 text-white h-12 w-12 rounded-full flex items-center justify-center shrink-0 hover:bg-primary-700 disabled:opacity-50 disabled:hover:bg-primary-600 transition-colors shadow-sm"
          >
            {sendLoading ? <Loader className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5 ml-1" />}
          </button>
        </form>
      </div>

    </div>
  );
};

export default ChatDetailsPage;
