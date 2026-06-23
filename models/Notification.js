const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: [
        "offer_received", 
        "offer_accepted", 
        "offer_rejected", 
        "offer_countered", 
        "system",
        "verification_submitted",
        "verification_approved",
        "verification_rejected",
        "verification_needs_changes",
        "rental_application_submitted",
        "rental_application_approved",
        "rental_application_rejected",
        "rental_application_withdrawn",
        "transaction_created",
        "transaction_status_changed",
        "transaction_completed",
        "transaction_cancelled",
        "transaction_document_uploaded",
        "transaction_document_verified",
        "dispute_opened",
        "dispute_resolved"
      ],
      required: true,
    },
    read: {
      type: Boolean,
      default: false,
    },
    relatedEntity: {
      type: mongoose.Schema.Types.ObjectId,
      // Can be an Offer ID or Property ID or RentalApplication ID
    },
    link: {
      type: String, // Deep link to the entity
    },
  },
  {
    timestamps: true,
  }
);

// Performance indexes for faster querying
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
