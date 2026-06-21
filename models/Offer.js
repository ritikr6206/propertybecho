const mongoose = require("mongoose");

const historySchema = new mongoose.Schema({
  action: {
    type: String,
    enum: ["created", "accepted", "rejected", "countered", "withdrawn"],
    required: true,
  },
  price: {
    type: Number,
  },
  message: {
    type: String,
  },
  byUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  date: {
    type: Date,
    default: Date.now,
  },
}, { _id: false });

const offerSchema = new mongoose.Schema(
  {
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
    offeredPrice: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "countered", "withdrawn"],
      default: "pending",
    },
    message: {
      type: String,
    },
    expiresAt: {
      type: Date,
    },
    history: [historySchema],
  },
  {
    timestamps: true,
  }
);

// Prevent multiple active offers from the same buyer on the same property
// (Though we can handle this purely in logic, a partial index is safe if supported.
// Instead, we'll enforce it in the controller logic as "status" changes make unique indexes tricky.)

module.exports = mongoose.model("Offer", offerSchema);
