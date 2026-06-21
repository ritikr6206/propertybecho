const RentalConversation = require("../models/RentalConversation");
const RentalMessage = require("../models/RentalMessage");
const RentalApplication = require("../models/RentalApplication");
const ApiError = require("../utils/ApiError");

// @desc    Get conversation by Application ID
// @route   GET /api/rental-chats/application/:applicationId
// @access  Private
exports.getConversationByApplication = async (req, res, next) => {
  try {
    let conversation = await RentalConversation.findOne({ application: req.params.applicationId })
      .populate("tenant", "name email avatar")
      .populate("landlord", "name email avatar")
      .populate({
        path: "application",
        populate: {
          path: "property",
          select: "title price images city"
        }
      });

    if (!conversation) {
      const application = await RentalApplication.findById(req.params.applicationId);
      if (!application) {
        throw new ApiError("Application not found", 404);
      }
      
      let newConv = await RentalConversation.create({
        application: application._id,
        tenant: application.tenant,
        landlord: application.landlord
      });

      conversation = await RentalConversation.findById(newConv._id)
        .populate("tenant", "name email avatar")
        .populate("landlord", "name email avatar")
        .populate({
          path: "application",
          populate: {
            path: "property",
            select: "title price images city"
          }
        });
    }

    const isTenant = conversation.tenant._id.toString() === req.user._id.toString() || conversation.tenant.toString() === req.user._id.toString();
    const isLandlord = conversation.landlord._id.toString() === req.user._id.toString() || conversation.landlord.toString() === req.user._id.toString();
    
    if (!isTenant && !isLandlord) {
      throw new ApiError("Not authorized to view this conversation", 403);
    }

    res.status(200).json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all messages for a conversation
// @route   GET /api/rental-chats/:conversationId/messages
// @access  Private
exports.getMessages = async (req, res, next) => {
  try {
    const conversation = await RentalConversation.findById(req.params.conversationId);
    
    if (!conversation) {
      throw new ApiError("Conversation not found", 404);
    }

    const isTenant = conversation.tenant.toString() === req.user._id.toString();
    const isLandlord = conversation.landlord.toString() === req.user._id.toString();
    
    if (!isTenant && !isLandlord) {
      throw new ApiError("Not authorized to view these messages", 403);
    }

    // Mark all messages NOT sent by this user as read
    await RentalMessage.updateMany(
      {
        conversation: req.params.conversationId,
        sender: { $ne: req.user._id },
        readBy: { $ne: req.user._id },
      },
      {
        $addToSet: { readBy: req.user._id },
      }
    );

    const messages = await RentalMessage.find({ conversation: req.params.conversationId })
      .populate("sender", "name avatar")
      .sort("createdAt");

    res.status(200).json({
      success: true,
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Send a message
// @route   POST /api/rental-chats/:conversationId/messages
// @access  Private
exports.sendMessage = async (req, res, next) => {
  try {
    const { message } = req.body;
    
    if (!message) {
      throw new ApiError("Message content is required", 400);
    }

    const conversation = await RentalConversation.findById(req.params.conversationId);
    
    if (!conversation) {
      throw new ApiError("Conversation not found", 404);
    }

    const isTenant = conversation.tenant.toString() === req.user._id.toString();
    const isLandlord = conversation.landlord.toString() === req.user._id.toString();
    
    if (!isTenant && !isLandlord) {
      throw new ApiError("Not authorized to send messages in this conversation", 403);
    }

    // Sender has implicitly read their own message
    const newMessage = await RentalMessage.create({
      conversation: req.params.conversationId,
      sender: req.user._id,
      message,
      readBy: [req.user._id],
    });

    conversation.lastMessage = message;
    conversation.lastMessageAt = Date.now();
    await conversation.save();

    await newMessage.populate("sender", "name avatar");

    res.status(201).json({
      success: true,
      data: newMessage,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark messages as read
// @route   PATCH /api/rental-chats/:conversationId/read
// @access  Private
exports.markAsRead = async (req, res, next) => {
  try {
    const conversation = await RentalConversation.findById(req.params.conversationId);
    
    if (!conversation) {
      throw new ApiError("Conversation not found", 404);
    }

    const isTenant = conversation.tenant.toString() === req.user._id.toString();
    const isLandlord = conversation.landlord.toString() === req.user._id.toString();
    
    if (!isTenant && !isLandlord) {
      throw new ApiError("Not authorized", 403);
    }

    const result = await RentalMessage.updateMany(
      {
        conversation: req.params.conversationId,
        sender: { $ne: req.user._id },
        readBy: { $ne: req.user._id },
      },
      {
        $addToSet: { readBy: req.user._id },
      }
    );

    res.status(200).json({
      success: true,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    next(error);
  }
};
