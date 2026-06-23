const { getIO } = require("../socket/socketInstance");
const Transaction = require("../models/Transaction");
const TransactionEvent = require("../models/TransactionEvent");
const TransactionDocument = require("../models/TransactionDocument");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { isTransitionAllowed } = require("../services/transactionService");
const { uploadDocumentToCloudinary } = require("../config/cloudinary");

// @desc    Get my transactions
// @route   GET /api/transactions
// @access  Private
const getMyTransactions = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { status } = req.query;

  const filter = {
    $or: [{ buyer: userId }, { seller: userId }],
  };

  if (status && status !== "all") {
    if (status === "active") {
      filter.status = {
        $in: [
          "initiated",
          "in_progress",
          "documents_pending",
          "documents_submitted",
          "under_verification",
          "payment_pending",
          "payment_received",
        ],
      };
    } else {
      filter.status = status;
    }
  }

  const transactions = await Transaction.find(filter)
    .populate("buyer", "name profileImage email")
    .populate("seller", "name profileImage email")
    .sort("-createdAt")
    .lean();

  res.status(200).json({
    success: true,
    count: transactions.length,
    data: transactions,
  });
});

// @desc    Get transaction by ID
// @route   GET /api/transactions/:id
// @access  Private
const getTransactionById = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findById(req.params.id)
    .populate("buyer", "name profileImage email phone")
    .populate("seller", "name profileImage email phone")
    .populate("property", "title images city address propertyType listingType")
    .populate("offer")
    .populate("rentalApplication")
    .populate("transactionConversation");

  if (!transaction) {
    throw new ApiError("Transaction not found", 404);
  }

  const userId = req.user._id.toString();
  if (
    transaction.buyer._id.toString() !== userId &&
    transaction.seller._id.toString() !== userId &&
    req.user.role !== "admin"
  ) {
    throw new ApiError("Not authorized to view this transaction", 403);
  }

  res.status(200).json({
    success: true,
    data: transaction,
  });
});

// @desc    Update transaction status
// @route   PATCH /api/transactions/:id/status
// @access  Private
const updateTransactionStatus = asyncHandler(async (req, res) => {
  const { status: newStatus } = req.body;
  const userId = req.user._id.toString();

  const transaction = await Transaction.findById(req.params.id);
  if (!transaction) {
    throw new ApiError("Transaction not found", 404);
  }

  // Determine role
  let role;
  if (req.user.role === "admin") {
    role = "admin";
  } else if (transaction.seller.toString() === userId) {
    role = "seller";
  } else if (transaction.buyer.toString() === userId) {
    role = "buyer";
  } else {
    throw new ApiError("Not authorized to update this transaction", 403);
  }

  if (!isTransitionAllowed(transaction.status, newStatus, role)) {
    throw new ApiError(
      `You cannot transition from "${transaction.status}" to "${newStatus}" as ${role}`,
      400
    );
  }

  const fromStatus = transaction.status;
  transaction.status = newStatus;

  if (newStatus === "completed") {
    transaction.completedAt = Date.now();
  }

  await transaction.save();

  // Create timeline event
  await TransactionEvent.create({
    transaction: transaction._id,
    eventType: "status_change",
    title: `Status: ${newStatus.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}`,
    description: `Transaction status changed from "${fromStatus}" to "${newStatus}"`,
    triggeredBy: req.user._id,
    metadata: {
      fromStatus,
      toStatus: newStatus,
      ipAddress: req.ip,
      userAgent: req.get("User-Agent"),
    },
  });

  // Notify the other party
  const otherParty =
    transaction.buyer.toString() === userId
      ? transaction.seller
      : transaction.buyer;

  await Notification.create({
    user: otherParty,
    title: "Transaction Updated",
    message: `Transaction ${transaction.transactionNumber} status changed to "${newStatus.replace(/_/g, " ")}"`,
    type: "transaction_status_changed",
    relatedEntity: transaction._id,
    link: `/transactions/${transaction._id}`,
  });

  const io = getIO();
  if (io) {
    io.to(`user:${transaction.buyer.toString()}`).emit("transaction:updated", {
      transactionId: transaction._id,
      status: newStatus,
    });
    io.to(`user:${transaction.seller.toString()}`).emit("transaction:updated", {
      transactionId: transaction._id,
      status: newStatus,
    });
  }

  res.status(200).json({
    success: true,
    data: transaction,
  });
});

// @desc    Cancel a transaction
// @route   PATCH /api/transactions/:id/cancel
// @access  Private
const cancelTransaction = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const userId = req.user._id.toString();

  const transaction = await Transaction.findById(req.params.id);
  if (!transaction) {
    throw new ApiError("Transaction not found", 404);
  }

  if (
    transaction.buyer.toString() !== userId &&
    transaction.seller.toString() !== userId &&
    req.user.role !== "admin"
  ) {
    throw new ApiError("Not authorized to cancel this transaction", 403);
  }

  if (["completed", "cancelled"].includes(transaction.status)) {
    throw new ApiError(`Cannot cancel a transaction that is ${transaction.status}`, 400);
  }

  const fromStatus = transaction.status;
  transaction.status = "cancelled";
  transaction.cancelledBy = req.user._id;
  transaction.cancellationReason = reason || "No reason provided";
  await transaction.save();

  await TransactionEvent.create({
    transaction: transaction._id,
    eventType: "status_change",
    title: "Transaction Cancelled",
    description: `Transaction cancelled by ${req.user.name}. Reason: ${reason || "No reason provided"}`,
    triggeredBy: req.user._id,
    metadata: {
      fromStatus,
      toStatus: "cancelled",
      ipAddress: req.ip,
      userAgent: req.get("User-Agent"),
    },
  });

  // Notify other party
  const otherParty =
    transaction.buyer.toString() === userId
      ? transaction.seller
      : transaction.buyer;

  await Notification.create({
    user: otherParty,
    title: "Transaction Cancelled",
    message: `Transaction ${transaction.transactionNumber} has been cancelled.`,
    type: "transaction_cancelled",
    relatedEntity: transaction._id,
    link: `/transactions/${transaction._id}`,
  });

  const io = getIO();
  if (io) {
    io.to(`user:${transaction.buyer.toString()}`).emit("transaction:updated", {
      transactionId: transaction._id,
      status: "cancelled",
    });
    io.to(`user:${transaction.seller.toString()}`).emit("transaction:updated", {
      transactionId: transaction._id,
      status: "cancelled",
    });
  }

  res.status(200).json({
    success: true,
    data: transaction,
  });
});

// @desc    Get transaction timeline
// @route   GET /api/transactions/:id/timeline
// @access  Private
const getTimeline = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findById(req.params.id);
  if (!transaction) {
    throw new ApiError("Transaction not found", 404);
  }

  const userId = req.user._id.toString();
  if (
    transaction.buyer.toString() !== userId &&
    transaction.seller.toString() !== userId &&
    req.user.role !== "admin"
  ) {
    throw new ApiError("Not authorized to view this timeline", 403);
  }

  const events = await TransactionEvent.find({ transaction: req.params.id })
    .populate("triggeredBy", "name profileImage")
    .sort("createdAt");

  res.status(200).json({
    success: true,
    data: events,
  });
});

// @desc    Upload transaction document
// @route   POST /api/transactions/:id/documents
// @access  Private
const uploadDocument = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findById(req.params.id);
  if (!transaction) {
    throw new ApiError("Transaction not found", 404);
  }

  const userId = req.user._id.toString();
  if (
    transaction.buyer.toString() !== userId &&
    transaction.seller.toString() !== userId
  ) {
    throw new ApiError("Not authorized to upload documents for this transaction", 403);
  }

  if (!req.files || req.files.length === 0) {
    throw new ApiError("Please upload at least one document", 400);
  }

  const { documentType, title } = req.body;

  const documents = [];
  for (const file of req.files) {
    const result = await uploadDocumentToCloudinary(
      file.buffer,
      "real-estate/transactions",
      file.mimetype
    );

    const doc = await TransactionDocument.create({
      transaction: transaction._id,
      uploadedBy: req.user._id,
      documentType: documentType || "other",
      title: title || file.originalname,
      url: result.url,
      publicId: result.publicId,
    });

    documents.push(doc);
  }

  // Create timeline event
  await TransactionEvent.create({
    transaction: transaction._id,
    eventType: "document",
    title: "Document Uploaded",
    description: `${documents.length} document(s) uploaded by ${req.user.name}`,
    triggeredBy: req.user._id,
    metadata: {
      ipAddress: req.ip,
      userAgent: req.get("User-Agent"),
      extra: { documentCount: documents.length },
    },
  });

  // Notify other party
  const otherParty =
    transaction.buyer.toString() === userId
      ? transaction.seller
      : transaction.buyer;

  await Notification.create({
    user: otherParty,
    title: "Transaction Document Uploaded",
    message: `A new document has been uploaded for transaction ${transaction.transactionNumber}`,
    type: "transaction_document_uploaded",
    relatedEntity: transaction._id,
    link: `/transactions/${transaction._id}`,
  });

  res.status(201).json({
    success: true,
    data: documents,
  });
});

// @desc    Verify a transaction document
// @route   PATCH /api/transactions/:id/documents/:docId/verify
// @access  Private (seller or admin)
const verifyDocument = asyncHandler(async (req, res) => {
  const { action, rejectionReason } = req.body;

  const transaction = await Transaction.findById(req.params.id);
  if (!transaction) {
    throw new ApiError("Transaction not found", 404);
  }

  const userId = req.user._id.toString();
  if (transaction.seller.toString() !== userId && req.user.role !== "admin") {
    throw new ApiError("Not authorized to verify documents", 403);
  }

  const doc = await TransactionDocument.findById(req.params.docId);
  if (!doc || doc.transaction.toString() !== transaction._id.toString()) {
    throw new ApiError("Document not found", 404);
  }

  if (action === "verify") {
    doc.status = "verified";
    doc.verifiedBy = req.user._id;
    doc.verifiedAt = Date.now();
  } else if (action === "reject") {
    doc.status = "rejected";
    doc.verifiedBy = req.user._id;
    doc.verifiedAt = Date.now();
    doc.rejectionReason = rejectionReason || "No reason provided";
  } else {
    throw new ApiError("Action must be 'verify' or 'reject'", 400);
  }

  await doc.save();

  await TransactionEvent.create({
    transaction: transaction._id,
    eventType: "document",
    title: `Document ${action === "verify" ? "Verified" : "Rejected"}`,
    description: `Document "${doc.title}" was ${action === "verify" ? "verified" : "rejected"} by ${req.user.name}`,
    triggeredBy: req.user._id,
    metadata: {
      ipAddress: req.ip,
      userAgent: req.get("User-Agent"),
    },
  });

  // Notify uploader
  await Notification.create({
    user: doc.uploadedBy,
    title: `Document ${action === "verify" ? "Verified" : "Rejected"}`,
    message: `Your document "${doc.title}" for transaction ${transaction.transactionNumber} was ${action === "verify" ? "verified" : "rejected"}.`,
    type: "transaction_document_verified",
    relatedEntity: transaction._id,
    link: `/transactions/${transaction._id}`,
  });

  res.status(200).json({
    success: true,
    data: doc,
  });
});

// @desc    Get documents for a transaction
// @route   GET /api/transactions/:id/documents
// @access  Private
const getDocuments = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findById(req.params.id);
  if (!transaction) {
    throw new ApiError("Transaction not found", 404);
  }

  const userId = req.user._id.toString();
  if (
    transaction.buyer.toString() !== userId &&
    transaction.seller.toString() !== userId &&
    req.user.role !== "admin"
  ) {
    throw new ApiError("Not authorized to view these documents", 403);
  }

  const documents = await TransactionDocument.find({ transaction: req.params.id })
    .populate("uploadedBy", "name profileImage")
    .populate("verifiedBy", "name")
    .sort("-createdAt");

  res.status(200).json({
    success: true,
    data: documents,
  });
});

module.exports = {
  getMyTransactions,
  getTransactionById,
  updateTransactionStatus,
  cancelTransaction,
  getTimeline,
  uploadDocument,
  verifyDocument,
  getDocuments,
};
