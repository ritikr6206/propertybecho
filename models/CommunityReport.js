const mongoose = require("mongoose");

// ─── Community Report Schema ────────────────────────────────────
// User-submitted reports about suspicious properties.
// Separate from FraudReport (admin-side automated analysis).
// ─────────────────────────────────────────────────────────────────
const communityReportSchema = new mongoose.Schema(
  {
    // ── Target Property ──
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: [true, "Property reference is required"],
    },

    // ── Reporter (the user who filed the report) ──
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Reporter reference is required"],
    },

    // ── Report Reason ──
    reason: {
      type: String,
      required: [true, "Report reason is required"],
      enum: {
        values: [
          "fake_property",
          "duplicate_listing",
          "fake_images",
          "wrong_address",
          "scam",
        ],
        message: "Invalid report reason",
      },
    },

    // ── Optional description ──
    description: {
      type: String,
      maxlength: [500, "Description cannot exceed 500 characters"],
      default: "",
    },

    // ── Admin review status ──
    status: {
      type: String,
      enum: ["pending", "reviewed", "dismissed"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  }
);

// ── Prevent duplicate reports: one report per user per property ──
communityReportSchema.index({ property: 1, reporter: 1 }, { unique: true });

// ── Query performance indexes ───────────────────────────────────
communityReportSchema.index({ property: 1, status: 1 });
communityReportSchema.index({ reporter: 1, createdAt: -1 });

module.exports = mongoose.model("CommunityReport", communityReportSchema);
