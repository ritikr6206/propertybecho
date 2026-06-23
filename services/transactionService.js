const Transaction = require("../models/Transaction");
const TransactionEvent = require("../models/TransactionEvent");
const Notification = require("../models/Notification");
const Conversation = require("../models/Conversation");
const { getIO } = require("../socket/socketInstance");

/**
 * Create a transaction from an accepted offer (sale).
 *
 * @param {Object} offer - The accepted Offer document (populated with property)
 * @param {Object} property - The Property document
 * @param {string} sellerId - The seller's user ID
 */
const createTransactionFromOffer = async (offer, property, sellerId) => {
  const snapshotImage =
    property.images && property.images.length > 0
      ? property.images[0].url
      : null;

  // Create a dedicated conversation for this transaction
  let conversation = await Conversation.findOne({
    property: property._id,
    buyer: offer.buyer,
    seller: sellerId,
  });

  if (!conversation) {
    conversation = await Conversation.create({
      property: property._id,
      buyer: offer.buyer,
      seller: sellerId,
      propertySnapshot: {
        title: property.title,
        price: property.price,
        image: snapshotImage,
      },
    });
  }

  const transaction = await Transaction.create({
    transactionType: "sale",
    property: property._id,
    buyer: offer.buyer,
    seller: sellerId,
    offer: offer._id,
    transactionConversation: conversation._id,
    agreedPrice: offer.offeredPrice,
    propertySnapshot: {
      title: property.title,
      price: offer.offeredPrice,
      image: snapshotImage,
      city: property.city,
    },
  });

  // Create initial timeline event
  await TransactionEvent.create({
    transaction: transaction._id,
    eventType: "system",
    title: "Transaction Created",
    description: `Sale transaction initiated for ${property.title} at ₹${offer.offeredPrice.toLocaleString("en-IN")}`,
    triggeredBy: sellerId,
    metadata: {
      fromStatus: null,
      toStatus: "initiated",
    },
  });

  // Notify buyer
  await Notification.create({
    user: offer.buyer,
    title: "Transaction Started",
    message: `A transaction (${transaction.transactionNumber}) has been created for ${property.title}. Track your deal progress in My Transactions.`,
    type: "transaction_created",
    relatedEntity: transaction._id,
    link: `/transactions/${transaction._id}`,
  });

  // Notify seller
  await Notification.create({
    user: sellerId,
    title: "Transaction Started",
    message: `Transaction ${transaction.transactionNumber} created for ${property.title}. Manage your deal in My Transactions.`,
    type: "transaction_created",
    relatedEntity: transaction._id,
    link: `/transactions/${transaction._id}`,
  });

  // Emit real-time notifications
  const io = getIO();
  if (io) {
    io.to(`user:${offer.buyer.toString()}`).emit("transaction:created", {
      transactionId: transaction._id,
      transactionNumber: transaction.transactionNumber,
    });
    io.to(`user:${sellerId.toString()}`).emit("transaction:created", {
      transactionId: transaction._id,
      transactionNumber: transaction.transactionNumber,
    });
  }

  return transaction;
};

/**
 * Create a transaction from an approved rental application.
 *
 * @param {Object} application - The approved RentalApplication document (populated with property)
 * @param {Object} property - The Property document
 */
const createTransactionFromRental = async (application, property) => {
  const snapshotImage =
    property.images && property.images.length > 0
      ? property.images[0].url
      : null;

  // Create a dedicated conversation for this transaction
  let conversation = await Conversation.findOne({
    property: property._id,
    buyer: application.tenant,
    seller: application.landlord,
  });

  if (!conversation) {
    conversation = await Conversation.create({
      property: property._id,
      buyer: application.tenant,
      seller: application.landlord,
      propertySnapshot: {
        title: property.title,
        price: property.price,
        image: snapshotImage,
      },
    });
  }

  const transaction = await Transaction.create({
    transactionType: "rental",
    property: property._id,
    buyer: application.tenant,
    seller: application.landlord,
    rentalApplication: application._id,
    transactionConversation: conversation._id,
    agreedPrice: property.price,
    propertySnapshot: {
      title: property.title,
      price: property.price,
      image: snapshotImage,
      city: property.city,
    },
  });

  // Create initial timeline event
  await TransactionEvent.create({
    transaction: transaction._id,
    eventType: "system",
    title: "Transaction Created",
    description: `Rental transaction initiated for ${property.title} at ₹${property.price.toLocaleString("en-IN")}/month`,
    triggeredBy: application.landlord,
    metadata: {
      fromStatus: null,
      toStatus: "initiated",
    },
  });

  // Notify tenant
  await Notification.create({
    user: application.tenant,
    title: "Transaction Started",
    message: `A transaction (${transaction.transactionNumber}) has been created for ${property.title}. Track your rental progress in My Transactions.`,
    type: "transaction_created",
    relatedEntity: transaction._id,
    link: `/transactions/${transaction._id}`,
  });

  // Notify landlord
  await Notification.create({
    user: application.landlord,
    title: "Transaction Started",
    message: `Transaction ${transaction.transactionNumber} created for ${property.title}. Manage it in My Transactions.`,
    type: "transaction_created",
    relatedEntity: transaction._id,
    link: `/transactions/${transaction._id}`,
  });

  // Emit real-time notifications
  const io = getIO();
  if (io) {
    io.to(`user:${application.tenant.toString()}`).emit("transaction:created", {
      transactionId: transaction._id,
      transactionNumber: transaction.transactionNumber,
    });
    io.to(`user:${application.landlord.toString()}`).emit("transaction:created", {
      transactionId: transaction._id,
      transactionNumber: transaction.transactionNumber,
    });
  }

  return transaction;
};

/**
 * Role-based status transition map.
 * Key = current status, Value = { role: [allowed next statuses] }
 */
const STATUS_TRANSITIONS = {
  initiated: {
    seller: ["in_progress"],
    buyer: ["cancelled"],
    admin: ["cancelled"],
  },
  in_progress: {
    seller: ["documents_pending"],
    buyer: ["cancelled"],
    admin: ["cancelled"],
  },
  documents_pending: {
    seller: [],
    buyer: ["documents_submitted", "cancelled"],
    admin: ["cancelled"],
  },
  documents_submitted: {
    seller: ["under_verification"],
    buyer: ["cancelled"],
    admin: ["under_verification", "cancelled"],
  },
  under_verification: {
    seller: [],
    buyer: [],
    admin: ["payment_pending", "documents_pending", "cancelled"],
  },
  payment_pending: {
    seller: ["payment_received"],
    buyer: ["cancelled"],
    admin: ["payment_received", "cancelled"],
  },
  payment_received: {
    seller: [],
    buyer: [],
    admin: ["completed"],
  },
};

/**
 * Check if a status transition is allowed for a given role.
 */
const isTransitionAllowed = (currentStatus, newStatus, role) => {
  const allowed = STATUS_TRANSITIONS[currentStatus];
  if (!allowed) return false;
  const roleTransitions = allowed[role];
  if (!roleTransitions) return false;
  return roleTransitions.includes(newStatus);
};

module.exports = {
  createTransactionFromOffer,
  createTransactionFromRental,
  STATUS_TRANSITIONS,
  isTransitionAllowed,
};
