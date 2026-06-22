const { getIO } = require("../socket/socketInstance");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Property = require("../models/Property");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// @desc    Create or get a conversation for a property
// @route   POST /api/chats/conversations
// @access  Private
const createOrGetConversation = asyncHandler(async (req, res) => {
  const { propertyId, otherUserId } = req.body;

  const property = await Property.findById(propertyId);
  if (!property) {
    throw new ApiError("Property not found", 404);
  }

  const isOwner = property.owner.toString() === req.user._id.toString();
  let buyerId, sellerId;

  if (isOwner) {
    // Owner (landlord/seller) initiating chat — needs otherUserId (tenant/buyer)
    if (!otherUserId) {
      throw new ApiError("You cannot message yourself. Provide otherUserId for the other party.", 400);
    }
    if (otherUserId.toString() === req.user._id.toString()) {
      throw new ApiError("You cannot message yourself", 400);
    }
    buyerId = otherUserId;
    sellerId = req.user._id;
  } else {
    // Buyer/Tenant initiating chat
    buyerId = req.user._id;
    sellerId = property.owner;
  }

  // Check if conversation already exists
  let conversation = await Conversation.findOne({
    property: propertyId,
    buyer: buyerId,
    seller: sellerId,
  });

  if (!conversation) {
    const snapshotImage = property.images && property.images.length > 0 ? property.images[0].url : null;

    conversation = await Conversation.create({
      property: propertyId,
      buyer: buyerId,
      seller: sellerId,
      propertySnapshot: {
        title: property.title,
        price: property.price,
        image: snapshotImage,
      },
    });
  }

  res.status(200).json({
    success: true,
    data: conversation,
  });
});

// @desc    Get all conversations for the logged-in user
// @route   GET /api/chats/conversations
// @access  Private
const getMyConversations = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  // Find all conversations where user is buyer or seller, and NOT archived by them
  const conversations = await Conversation.find({
    $or: [{ buyer: userId }, { seller: userId }],
    archivedBy: { $ne: userId },
  })
    .populate("buyer", "name profileImage")
    .populate("seller", "name profileImage")
    .sort("-lastMessageAt")
    .lean();

  // Compute unread counts for each conversation
  for (let conv of conversations) {
    const unreadCount = await Message.countDocuments({
      conversation: conv._id,
      receiver: userId,
      read: false,
    });
    conv.unreadCount = unreadCount;
  }

  res.status(200).json({
    success: true,
    count: conversations.length,
    data: conversations,
  });
});

// @desc    Get conversation by ID
// @route   GET /api/chats/conversations/:id
// @access  Private
const getConversationById = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id)
    .populate("buyer", "name profileImage")
    .populate("seller", "name profileImage");

  if (!conversation) {
    throw new ApiError("Conversation not found", 404);
  }

  // Ensure user is part of the conversation
  if (
    conversation.buyer._id.toString() !== req.user._id.toString() &&
    conversation.seller._id.toString() !== req.user._id.toString()
  ) {
    throw new ApiError("Not authorized to view this conversation", 403);
  }

  res.status(200).json({
    success: true,
    data: conversation,
  });
});

// @desc    Archive a conversation
// @route   PUT /api/chats/conversations/:id/archive
// @access  Private
const archiveConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);

  if (!conversation) {
    throw new ApiError("Conversation not found", 404);
  }

  // Ensure user is part of the conversation
  if (
    conversation.buyer.toString() !== req.user._id.toString() &&
    conversation.seller.toString() !== req.user._id.toString()
  ) {
    throw new ApiError("Not authorized to modify this conversation", 403);
  }

  // Add user to archivedBy array if not already present
  if (!conversation.archivedBy.includes(req.user._id)) {
    conversation.archivedBy.push(req.user._id);
    await conversation.save();
  }

  res.status(200).json({
    success: true,
    message: "Conversation archived successfully",
  });
});

// @desc    Get messages for a conversation
// @route   GET /api/chats/conversations/:id/messages
// @access  Private
const getMessages = asyncHandler(async (req, res) => {
  const conversationId = req.params.id;
  const userId = req.user._id;

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new ApiError("Conversation not found", 404);
  }

  if (
    conversation.buyer.toString() !== userId.toString() &&
    conversation.seller.toString() !== userId.toString()
  ) {
    throw new ApiError("Not authorized to view these messages", 403);
  }

  const messages = await Message.find({ conversation: conversationId })
    .populate("sender", "name profileImage")
    .sort("createdAt");

  // Read Receipts: Mark all unread messages received by this user as read
  await Message.updateMany(
    {
      conversation: conversationId,
      receiver: userId,
      read: false,
    },
    {
      $set: { read: true },
    }
  );

  res.status(200).json({
    success: true,
    data: messages,
  });
});

// @desc    Send a message
// @route   POST /api/chats/messages
// @access  Private
const sendMessage = asyncHandler(async (req, res) => {
  const { conversationId, messageText } = req.body;
  const senderId = req.user._id;

  if (!messageText || messageText.trim() === "") {
    throw new ApiError("Message cannot be empty", 400);
  }

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new ApiError("Conversation not found", 404);
  }

  if (
    conversation.buyer.toString() !== senderId.toString() &&
    conversation.seller.toString() !== senderId.toString()
  ) {
    throw new ApiError("Not authorized to send messages in this conversation", 403);
  }

  // Determine receiver
  const receiverId = conversation.buyer.toString() === senderId.toString() ? conversation.seller : conversation.buyer;

  // Unarchive the conversation for both users if it was archived
  conversation.archivedBy = [];
  conversation.lastMessage = messageText;
  conversation.lastMessageAt = Date.now();
  await conversation.save();

  const message = await Message.create({
    conversation: conversationId,
    sender: senderId,
    receiver: receiverId,
    message: messageText,
  });

  // Create notification for receiver
  await Notification.create({
    user: receiverId,
    title: "New Message",
    message: `You have a new message regarding ${conversation.propertySnapshot.title}`,
    type: "system",
    relatedEntity: conversationId,
  });

  // Populate sender info before returning
  await message.populate("sender", "name profileImage");

    // Emit real-time events via Socket.IO
    const io = getIO();
    if (io) {
      io.to(`chat:${conversationId}`).emit("chat:newMessage", {
        message: message.toObject(),
      });
      io.to(`user:${receiverId}`).emit("notification:new", {
        notification: { title: "New Message", message: `New message regarding ${conversation.propertySnapshot.title}`, type: "system" },
      });
      const unreadNotifCount = await Notification.countDocuments({ user: receiverId, read: false });
      io.to(`user:${receiverId}`).emit("notification:unreadCount", { count: unreadNotifCount });
    }

  res.status(201).json({
    success: true,
    data: message,
  });
});

module.exports = {
  createOrGetConversation,
  getMyConversations,
  getConversationById,
  archiveConversation,
  getMessages,
  sendMessage,
};
