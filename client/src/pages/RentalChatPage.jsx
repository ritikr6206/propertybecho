import React, { useState, useEffect, useRef, useContext, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { AuthContext } from '../context/AuthContext';
import { Send, ArrowLeft, Building, Clock, AlertCircle, RefreshCw, Check, CheckCheck } from 'lucide-react';

const RentalChatPage = () => {
  const { applicationId } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);

  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);
  const conversationIdRef = useRef(null);

  // Fetch the conversation object (and auto-create if missing)
  const fetchConversation = useCallback(async () => {
    try {
      setError(null);
      const res = await api.get(`/rental-chats/application/${applicationId}`);
      if (res.data.success && res.data.data && res.data.data._id) {
        setConversation(res.data.data);
        conversationIdRef.current = res.data.data._id;
        return res.data.data._id;
      } else {
        setError('Failed to load conversation data.');
        return null;
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to load chat. Please try again.';
      setError(msg);
      console.error('fetchConversation error:', err.response?.data || err.message);
      return null;
    }
  }, [applicationId]);

  // Fetch messages using a known conversationId
  const fetchMessages = useCallback(async (cid) => {
    if (!cid) return;
    try {
      const res = await api.get(`/rental-chats/${cid}/messages`);
      if (res.data.success) {
        setMessages(res.data.data);
      }
    } catch (err) {
      console.error('fetchMessages error:', err.response?.data || err.message);
    }
  }, []);

  // Initial load: fetch conversation, then fetch messages
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setLoading(true);
      const cid = await fetchConversation();
      if (!cancelled && cid) {
        await fetchMessages(cid);
      }
      if (!cancelled) {
        setLoading(false);
      }
    };
    init();
    return () => { cancelled = true; };
  }, [applicationId, fetchConversation, fetchMessages]);

  // Polling: only start when we have a valid conversationId
  useEffect(() => {
    const cid = conversationIdRef.current;
    if (!cid) return;
    const interval = setInterval(() => fetchMessages(cid), 3000);
    return () => clearInterval(interval);
  }, [conversation, fetchMessages]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Send a message — guard against null conversationId
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const cid = conversationIdRef.current;
    if (!cid) {
      setError('Chat is not connected. Please refresh the page.');
      return;
    }

    setSending(true);
    try {
      const res = await api.post(`/rental-chats/${cid}/messages`, { message: newMessage });
      if (res.data.success) {
        setMessages(prev => [...prev, res.data.data]);
        setNewMessage('');
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to send message.';
      console.error('sendMessage error:', err.response?.data || err.message);
      setError(msg);
    } finally {
      setSending(false);
    }
  };

  // Retry handler
  const handleRetry = () => {
    setLoading(true);
    setError(null);
    fetchConversation().then(cid => {
      if (cid) fetchMessages(cid);
      setLoading(false);
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-80px)]">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500 font-medium">Loading chat...</p>
        </div>
      </div>
    );
  }

  if (error && !conversationIdRef.current) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-80px)]">
        <div className="text-center max-w-md">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-gray-900 mb-2">Could not load chat</h2>
          <p className="text-gray-500 mb-6">{error}</p>
          <button
            onClick={handleRetry}
            className="inline-flex items-center gap-2 bg-primary-600 text-white px-6 py-2.5 rounded-xl font-medium hover:bg-primary-700 transition-colors"
          >
            <RefreshCw className="w-4 h-4" /> Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-80px)] flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white px-6 py-4 border-b border-gray-200 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div className="flex items-center">
          <button onClick={() => navigate(-1)} className="mr-4 text-gray-400 hover:text-gray-600 transition-colors">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Rental Negotiation</h1>
            <p className="text-sm text-green-600 font-medium flex items-center mt-0.5">
              <Building className="w-3 h-3 mr-1" /> Active Negotiation
            </p>
          </div>
        </div>
      </div>

      {/* Inline error banner */}
      {error && conversationIdRef.current && (
        <div className="bg-red-50 border-b border-red-200 px-6 py-3 flex items-center justify-between">
          <p className="text-red-700 text-sm font-medium">{error}</p>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 text-sm font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        <div className="text-center pb-6">
          <span className="inline-block bg-gray-200 text-gray-600 text-xs px-3 py-1 rounded-full font-medium">
            Documents Verified. You can now negotiate terms.
          </span>
        </div>

        {messages.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <p className="text-sm">No messages yet. Start the negotiation!</p>
          </div>
        )}

        {messages.map((msg, index) => {
          const isMine = msg.sender?._id === user?._id;
          // Check if the OTHER user has read this message
          const readByOther = isMine && msg.readBy && msg.readBy.length > 1;
          return (
            <div key={msg._id || index} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-2xl px-5 py-3 ${
                isMine ? 'bg-primary-600 text-white rounded-tr-none' : 'bg-white border border-gray-200 text-gray-900 rounded-tl-none shadow-sm'
              }`}>
                {!isMine && (
                  <p className="text-xs font-medium text-gray-500 mb-1">{msg.sender?.name}</p>
                )}
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{msg.message}</p>
                <div className={`text-[11px] mt-2 flex items-center justify-end gap-1 ${isMine ? 'text-primary-100' : 'text-gray-400'}`}>
                  <Clock className="w-3 h-3" />
                  <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {isMine && (
                    readByOther ? (
                      <CheckCheck className="w-4 h-4 ml-1 text-blue-300" />
                    ) : (
                      <Check className="w-4 h-4 ml-1" />
                    )
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="bg-white p-4 border-t border-gray-200">
        <form onSubmit={handleSendMessage} className="flex gap-3">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type your message..."
            className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
            disabled={!conversationIdRef.current || sending}
          />
          <button
            type="submit"
            disabled={!newMessage.trim() || !conversationIdRef.current || sending}
            className="bg-primary-600 text-white p-3 rounded-xl hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-w-[50px]"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
};

export default RentalChatPage;
