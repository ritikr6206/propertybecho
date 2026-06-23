const mongoose = require("mongoose");

const transactionDocumentSchema = new mongoose.Schema(
  {
    transaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      required: true,
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    documentType: {
      type: String,
      enum: [
        "agreement",
        "id_proof",
        "payment_receipt",
        "property_deed",
        "inspection_report",
        "other",
      ],
      required: true,
    },

    title: {
      type: String,
      required: true,
    },

    url: {
      type: String,
      required: true,
    },

    publicId: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },

    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    verifiedAt: Date,

    rejectionReason: String,
  },
  {
    timestamps: true,
  }
);

transactionDocumentSchema.index({ transaction: 1, documentType: 1 });

module.exports = mongoose.model("TransactionDocument", transactionDocumentSchema);
