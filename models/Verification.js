const mongoose = require("mongoose");

const verificationSchema = new mongoose.Schema(
  {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    documents: [
      {
        documentType: {
          type: String,
          required: true,
          trim: true,
        },
        url: {
          type: String,
          required: true,
        },
        publicId: {
          type: String,
          required: true,
        },
        uploadedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    status: {
      type: String,
      enum: {
        values: [
          "draft",
          "submitted",
          "under_review",
          "needs_changes",
          "approved",
          "rejected",
        ],
        message: "Invalid verification status",
      },
      default: "draft",
    },
    adminRemarks: {
      type: String,
      default: "",
    },
    verificationHistory: [
      {
        status: {
          type: String,
          required: true,
        },
        remarks: {
          type: String,
          default: "",
        },
        reviewedAt: {
          type: Date,
          default: Date.now,
        },
        reviewedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      },
    ],
    submittedAt: {
      type: Date,
    },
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
verificationSchema.index({ property: 1, owner: 1 });
verificationSchema.index({ status: 1 });

const Verification = mongoose.model("Verification", verificationSchema);

module.exports = Verification;
