const Dispute = require("../models/Dispute");
const Transaction = require("../models/Transaction");
const TransactionEvent = require("../models/TransactionEvent");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { getIO } = require("../socket/socketInstance");

// @desc    Raise a dispute
// @route   POST /api/disputes
// @access  Private
const createDispute = asyncHandler(async (req, res) => {
  const { transactionId, reason, description } = req.body;
  const userId = req.user._id.toString();

  const transaction = await Transaction.findById(transactionId);
  if (!transaction) {
    throw new ApiError("Transaction not found", 404);
  }

  if (
    transaction.buyer.toString() !== userId &&
    transaction.seller.toString() !== userId
  ) {
    throw new ApiError("Not authorized to raise a dispute on this transaction", 403);
  }

  if (["completed", "cancelled"].includes(transaction.status)) {
    throw new ApiError(`Cannot dispute a ${transaction.status} transaction`, 400);
  }

  const againstUser =
    transaction.buyer.toString() === userId
      ? transaction.seller
      : transaction.buyer;

  const dispute = await Dispute.create({
    transaction: transactionId,
    raisedBy: req.user._id,
    againstUser,
    reason,
    description,
  });

  // Update transaction status
  transaction.status = "disputed";
  await transaction.save();

  // Timeline event
  await TransactionEvent.create({
    transaction: transactionId,
    eventType: "dispute",
    title: "Dispute Raised",
    description: `Dispute raised by ${req.user.name}: ${reason}`,
    triggeredBy: req.user._id,
    metadata: {
      fromStatus: transaction.status,
      toStatus: "disputed",
      ipAddress: req.ip,
      userAgent: req.get("User-Agent"),
    },
  });

  // Notify the other party
  await Notification.create({
    user: againstUser,
    title: "Dispute Raised",
    message: `A dispute has been raised on transaction ${transaction.transactionNumber}`,
    type: "dispute_opened",
    relatedEntity: dispute._id,
    link: `/transactions/${transactionId}`,
  });

  const io = getIO();
  if (io) {
    io.to(`user:${againstUser.toString()}`).emit("dispute:created", {
      disputeId: dispute._id,
      transactionId,
    });
  }

  res.status(201).json({
    success: true,
    data: dispute,
  });
});

// @desc    Get my disputes
// @route   GET /api/disputes/my
// @access  Private
const getMyDisputes = asyncHandler(async (req, res) => {
  const disputes = await Dispute.find({
    $or: [{ raisedBy: req.user._id }, { againstUser: req.user._id }],
  })
    .populate("transaction", "transactionNumber transactionType agreedPrice propertySnapshot status")
    .populate("raisedBy", "name profileImage")
    .populate("againstUser", "name profileImage")
    .sort("-createdAt");

  res.status(200).json({
    success: true,
    count: disputes.length,
    data: disputes,
  });
});

// @desc    Get dispute by ID
// @route   GET /api/disputes/:id
// @access  Private
const getDisputeById = asyncHandler(async (req, res) => {
  const dispute = await Dispute.findById(req.params.id)
    .populate("transaction")
    .populate("raisedBy", "name profileImage email")
    .populate("againstUser", "name profileImage email")
    .populate("resolvedBy", "name");

  if (!dispute) {
    throw new ApiError("Dispute not found", 404);
  }

  const userId = req.user._id.toString();
  if (
    dispute.raisedBy._id.toString() !== userId &&
    dispute.againstUser._id.toString() !== userId &&
    req.user.role !== "admin"
  ) {
    throw new ApiError("Not authorized to view this dispute", 403);
  }

  res.status(200).json({
    success: true,
    data: dispute,
  });
});

// @desc    Resolve a dispute (Admin only)
// @route   PATCH /api/disputes/:id/resolve
// @access  Private (Admin)
const resolveDispute = asyncHandler(async (req, res) => {
  const { resolution, status: newStatus } = req.body;

  if (req.user.role !== "admin") {
    throw new ApiError("Only admins can resolve disputes", 403);
  }

  const dispute = await Dispute.findById(req.params.id);
  if (!dispute) {
    throw new ApiError("Dispute not found", 404);
  }

  if (["resolved", "dismissed"].includes(dispute.status)) {
    throw new ApiError(`Dispute is already ${dispute.status}`, 400);
  }

  dispute.status = newStatus || "resolved";
  dispute.resolution = resolution;
  dispute.resolvedBy = req.user._id;
  dispute.resolvedAt = Date.now();
  await dispute.save();

  // If resolved, revert transaction from disputed
  const transaction = await Transaction.findById(dispute.transaction);
  if (transaction && transaction.status === "disputed") {
    transaction.status = "in_progress";
    await transaction.save();
  }

  // Timeline event
  await TransactionEvent.create({
    transaction: dispute.transaction,
    eventType: "dispute",
    title: `Dispute ${dispute.status === "resolved" ? "Resolved" : "Dismissed"}`,
    description: `Dispute ${dispute.status} by admin: ${resolution}`,
    triggeredBy: req.user._id,
    metadata: {
      ipAddress: req.ip,
      userAgent: req.get("User-Agent"),
    },
  });

  // Notify both parties
  const notifications = [dispute.raisedBy, dispute.againstUser].map((userId) =>
    Notification.create({
      user: userId,
      title: `Dispute ${dispute.status === "resolved" ? "Resolved" : "Dismissed"}`,
      message: `The dispute on transaction ${transaction.transactionNumber} has been ${dispute.status}.`,
      type: "dispute_resolved",
      relatedEntity: dispute._id,
      link: `/transactions/${dispute.transaction}`,
    })
  );
  await Promise.all(notifications);

  res.status(200).json({
    success: true,
    data: dispute,
  });
});

module.exports = {
  createDispute,
  getMyDisputes,
  getDisputeById,
  resolveDispute,
};
