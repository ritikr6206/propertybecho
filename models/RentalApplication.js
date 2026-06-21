const mongoose = require("mongoose");

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
      enum: ["pending", "submitted", "under_review", "documents_verified", "negotiating", "approved", "rejected", "withdrawn"],
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reason: {
      type: String,
    },
  },
  { _id: false }
);

const rentalApplicationSchema = new mongoose.Schema(
  {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "submitted", "under_review", "documents_verified", "negotiating", "approved", "rejected", "withdrawn"],
      default: "pending",
    },
    statusHistory: [statusHistorySchema],
    monthlyIncome: {
      type: Number,
      required: true,
    },
    occupation: {
      type: String,
      required: true,
    },
    employer: {
      type: String,
    },
    message: {
      type: String,
    },
    rejectionReason: {
      type: String,
    },
    documents: [
      {
        url: {
          type: String,
          required: true,
        },
        publicId: {
          type: String,
          required: true,
        },
        documentType: {
          type: String,
          required: true,
          enum: ["id_proof", "income_proof", "bank_statement", "other"],
        },
      },
    ],
    reviewedAt: {
      type: Date,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

// Indexes to speed up queries
rentalApplicationSchema.index({ property: 1, tenant: 1 });
rentalApplicationSchema.index({ landlord: 1, status: 1 });
rentalApplicationSchema.index({ tenant: 1, status: 1 });

module.exports = mongoose.model("RentalApplication", rentalApplicationSchema);
