import React, { useState, useEffect, useContext } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../utils/api';
import { AuthContext } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { getSocket } from '../services/socket';
import ConversationList from '../components/ConversationList';
import ChatPanel from '../components/ChatPanel';

const MessagesPage = () => {
  const { user } = useContext(AuthContext);
  const { connected, isUserOnline } = useSocket();
  const [searchParams] = useSearchParams();

  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeConversation, setActiveConversation] = useState(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  // Normalize conversations into a unified format
  const normalizePropertyConv = (conv) => {
    const isBuyer = conv.buyer?._id === user?._id;
    const other = isBuyer ? conv.seller : conv.buyer;
    return {
      ...conv,
      _otherParty: other,
      _propertyTitle: conv.propertySnapshot?.title,
      _propertyPrice: conv.propertySnapshot?.price,
      _propertyImage: conv.propertySnapshot?.image,
      _propertyId: conv.property,
    };
  };

  // Fetch all conversations
  const fetchConversations = async () => {
    try {
      const propRes = await api.get('/chats/conversations');
      const propConvs = (propRes.data.success ? propRes.data.data : []).map(normalizePropertyConv);

      setConversations(propConvs);

      // Handle URL params for deep linking (e.g., ?chat=abc)
      const chatId = searchParams.get('chat');
      
      if (chatId) {
        const found = propConvs.find(c => c._id === chatId);
        if (found) {
          setActiveConversation(found);
          setMobileShowChat(true);
        }
      }
    } catch (err) {
      console.error('Failed to fetch conversations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  // Real-time conversation list updates
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !connected) return;

    const handleNewPropertyMessage = ({ message }) => {
      setConversations(prev => prev.map(conv => {
        if (conv._id === message.conversation) {
          return {
            ...conv,
            lastMessage: message.message,
            lastMessageAt: message.createdAt,
            unreadCount: activeConversation?._id === conv._id ? conv.unreadCount : (conv.unreadCount || 0) + (message.sender?._id !== user?._id ? 1 : 0),
          };
        }
        return conv;
      }).sort((a, b) => new Date(b.lastMessageAt || b.createdAt) - new Date(a.lastMessageAt || a.createdAt)));
    };

    socket.on('chat:newMessage', handleNewPropertyMessage);

    return () => {
      socket.off('chat:newMessage', handleNewPropertyMessage);
    };
  }, [connected, user, activeConversation]);

  // Select conversation
  const handleSelect = (conv) => {
    setActiveConversation(conv);
    setMobileShowChat(true);

    // Clear unread count for selected conversation
    setConversations(prev => prev.map(c => 
      c._id === conv._id ? { ...c, unreadCount: 0 } : c
    ));
  };

  const handleBack = () => {
    setMobileShowChat(false);
    // Refresh conversations to get updated unread counts
    fetchConversations();
  };

  return (
    <div className="h-[calc(100vh-64px)] flex bg-white overflow-hidden">
      {/* Sidebar — hidden on mobile when chat is open */}
      <div className={`w-full lg:w-[380px] lg:min-w-[380px] border-r border-gray-200 ${
        mobileShowChat ? 'hidden lg:flex lg:flex-col' : 'flex flex-col'
      }`}>
        <ConversationList
          conversations={conversations}
          activeId={activeConversation?._id}
          onSelect={handleSelect}
          isUserOnline={isUserOnline}
          loading={loading}
          user={user}
        />
      </div>

      {/* Chat Panel — hidden on mobile when list is shown */}
      <div className={`flex-1 ${
        mobileShowChat ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'
      }`}>
        <ChatPanel
          conversation={activeConversation}
          onBack={handleBack}
        />
      </div>
    </div>
  );
};

export default MessagesPage;
