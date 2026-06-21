const mongoose = require("mongoose");

// ─── Profile Schema ─────────────────────────────────────────────
const profileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true, // One profile per user
    },

    // ── Personal Details ──
    firstName: {
      type: String,
      trim: true,
      maxlength: [30, "First name cannot exceed 30 characters"],
    },
    lastName: {
      type: String,
      trim: true,
      maxlength: [30, "Last name cannot exceed 30 characters"],
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [500, "Bio cannot exceed 500 characters"],
    },
    dateOfBirth: {
      type: Date,
    },
    gender: {
      type: String,
      enum: ["male", "female", "other", "prefer_not_to_say"],
    },
    profileImage: {
      type: String,
      default: "",
    },

    // ── Contact Details ──
    alternatePhone: {
      type: String,
      trim: true,
      match: [/^[0-9]{10}$/, "Please provide a valid 10-digit phone number"],
    },
    alternateEmail: {
      type: String,
      trim: true,
      lowercase: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        "Please provide a valid email",
      ],
    },

    // ── Address ──
    address: {
      street: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      pincode: {
        type: String,
        trim: true,
        match: [/^[0-9]{6}$/, "Please provide a valid 6-digit pincode"],
      },
      country: { type: String, trim: true, default: "India" },
    },

    // ── Real Estate Specific ──
    userType: {
      type: String,
      enum: ["buyer", "seller", "agent", "owner", "tenant"],
      default: "buyer",
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: [100, "Company name cannot exceed 100 characters"],
    },
    reraNumber: {
      type: String,
      trim: true, // RERA registration number (for agents/builders)
    },

    // ── Social Links ──
    socialLinks: {
      website: { type: String, trim: true },
      linkedin: { type: String, trim: true },
      facebook: { type: String, trim: true },
      instagram: { type: String, trim: true },
      twitter: { type: String, trim: true },
    },

    // ── Preferences ──
    preferredLocations: [
      {
        type: String,
        trim: true,
      },
    ],
    budgetRange: {
      min: { type: Number, min: 0 },
      max: { type: Number, min: 0 },
    },
    propertyInterests: [
      {
        type: String,
        enum: [
          "land",
          "plot",
          "flat",
          "house",
          "commercial",
          "pg",
          "shop",
        ],
      },
    ],

    // ── KYC / Verification ──
    aadhaarNumber: {
      type: String,
      trim: true,
      match: [/^[0-9]{12}$/, "Please provide a valid 12-digit Aadhaar number"],
    },
    panNumber: {
      type: String,
      trim: true,
      uppercase: true,
      match: [
        /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
        "Please provide a valid PAN number",
      ],
    },
    isProfileComplete: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// ─── Pre-save Hook: Check profile completeness ──────────────────
profileSchema.pre("save", function () {
  const requiredFields = [
    this.firstName,
    this.lastName,
    this.address?.city,
    this.address?.state,
    this.userType,
  ];
  this.isProfileComplete = requiredFields.every(
    (field) => field && field.toString().trim() !== ""
  );
});

// ─── Virtual: Full Name ─────────────────────────────────────────
profileSchema.virtual("fullName").get(function () {
  if (this.firstName && this.lastName) {
    return `${this.firstName} ${this.lastName}`;
  }
  return this.firstName || this.lastName || "";
});

// Ensure virtuals are included in JSON output
profileSchema.set("toJSON", { virtuals: true });
profileSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("Profile", profileSchema);
