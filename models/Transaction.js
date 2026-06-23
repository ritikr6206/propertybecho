const mongoose = require("mongoose");

// ─── Auto-increment counter for transaction numbers ─────────────
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});
const Counter = mongoose.model("Counter", counterSchema);

// ─── Transaction Schema ─────────────────────────────────────────
const transactionSchema = new mongoose.Schema(
  {
    transactionNumber: {
      type: String,
      unique: true,
    },

    transactionType: {
      type: String,
      enum: ["sale", "rental"],
      required: true,
    },

    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },

    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    offer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Offer",
    },

    rentalApplication: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RentalApplication",
    },

    transactionConversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
    },

    agreedPrice: {
      type: Number,
      required: true,
    },

    status: {
      type: String,
      enum: [
        "initiated",
        "in_progress",
        "documents_pending",
        "documents_submitted",
        "under_verification",
        "payment_pending",
        "payment_received",
        "completed",
        "cancelled",
        "disputed",
      ],
      default: "initiated",
    },

    // ── Future Razorpay Integration ──
    payment: {
      method: {
        type: String,
        enum: ["razorpay", "bank_transfer", "cash", "cheque"],
      },
      razorpayOrderId: String,
      razorpayPaymentId: String,
      paidAmount: Number,
      paidAt: Date,
      status: {
        type: String,
        enum: ["pending", "processing", "completed", "failed", "refunded"],
        default: "pending",
      },
    },

    // ── Escrow Readiness ──
    escrow: {
      enabled: {
        type: Boolean,
        default: false,
      },
      amount: Number,
      releasedAt: Date,
    },

    // ── Property Snapshot ──
    propertySnapshot: {
      title: String,
      price: Number,
      image: String,
      city: String,
    },

    // ── Cancellation ──
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    cancellationReason: String,

    completedAt: Date,
  },
  {
    timestamps: true,
  }
);

// ─── Indexes ────────────────────────────────────────────────────
transactionSchema.index({ buyer: 1, status: 1 });
transactionSchema.index({ seller: 1, status: 1 });
transactionSchema.index({ property: 1 });
transactionSchema.index({ offer: 1 }, { sparse: true });
transactionSchema.index({ rentalApplication: 1 }, { sparse: true });
transactionSchema.index({ status: 1, createdAt: -1 });
transactionSchema.index({ transactionNumber: 1 });

// ─── Auto-generate transaction number before save ───────────────
transactionSchema.pre("save", async function (next) {
  if (this.isNew && !this.transactionNumber) {
    const year = new Date().getFullYear();
    const counter = await Counter.findByIdAndUpdate(
      { _id: `transaction_${year}` },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    const paddedSeq = String(counter.seq).padStart(6, "0");
    this.transactionNumber = `PB-TXN-${year}-${paddedSeq}`;
  }
  next();
});

module.exports = mongoose.model("Transaction", transactionSchema);
