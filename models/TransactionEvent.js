const mongoose = require("mongoose");

const transactionEventSchema = new mongoose.Schema(
  {
    transaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      required: true,
    },

    eventType: {
      type: String,
      enum: [
        "status_change",
        "payment",
        "document",
        "message",
        "dispute",
        "system",
      ],
      required: true,
    },

    title: {
      type: String,
      required: true,
    },

    description: {
      type: String,
    },

    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    metadata: {
      fromStatus: String,
      toStatus: String,
      ipAddress: String,
      userAgent: String,
      extra: mongoose.Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
  }
);

transactionEventSchema.index({ transaction: 1, createdAt: 1 });

module.exports = mongoose.model("TransactionEvent", transactionEventSchema);
