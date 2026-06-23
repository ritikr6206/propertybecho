const mongoose = require("mongoose");

const disputeSchema = new mongoose.Schema(
  {
    transaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      required: true,
    },

    raisedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    againstUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    reason: {
      type: String,
      required: true,
      enum: [
        "payment_not_received",
        "property_mismatch",
        "document_fraud",
        "breach_of_agreement",
        "non_responsive",
        "other",
      ],
    },

    description: {
      type: String,
      required: true,
      maxlength: 2000,
    },

    status: {
      type: String,
      enum: ["open", "under_review", "resolved", "dismissed"],
      default: "open",
    },

    resolution: String,

    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    resolvedAt: Date,
  },
  {
    timestamps: true,
  }
);

disputeSchema.index({ transaction: 1 });
disputeSchema.index({ raisedBy: 1 });
disputeSchema.index({ status: 1 });

module.exports = mongoose.model("Dispute", disputeSchema);
