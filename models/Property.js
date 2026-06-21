const mongoose = require("mongoose");

// ─── Property Schema ────────────────────────────────────────────
const propertySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Property title is required"],
      trim: true,
      minlength: [5, "Title must be at least 5 characters"],
      maxlength: [150, "Title cannot exceed 150 characters"],
    },
    description: {
      type: String,
      required: [true, "Property description is required"],
      trim: true,
      minlength: [20, "Description must be at least 20 characters"],
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },

    // ── Type & Listing ──
    propertyType: {
      type: String,
      required: [true, "Property type is required"],
      enum: {
        values: ["land", "flat", "house", "commercial"],
        message: "Property type must be: land, flat, house, or commercial",
      },
    },
    listingType: {
      type: String,
      required: [true, "Listing type is required"],
      enum: {
        values: ["sale", "rent"],
        message: "Listing type must be: sale or rent",
      },
    },

    // ── Pricing ──
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },

    // ── Area ──
    area: {
      type: Number,
      required: [true, "Area is required"],
      min: [1, "Area must be at least 1"],
    },
    areaUnit: {
      type: String,
      required: [true, "Area unit is required"],
      enum: {
        values: ["sqft", "sqm", "sqyd", "acre", "hectare", "marla", "kanal"],
        message:
          "Area unit must be: sqft, sqm, sqyd, acre, hectare, marla, or kanal",
      },
      default: "sqft",
    },

    // ── Location ──
    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
    },
    pincode: {
      type: String,
      required: [true, "Pincode is required"],
      trim: true,
      match: [/^[0-9]{6}$/, "Please provide a valid 6-digit pincode"],
    },

    // ── Geolocation ──
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        default: [0, 0], // [longitude, latitude]
      },
    },

    // ── Room Details ──
    bedrooms: {
      type: Number,
      default: 0,
      min: [0, "Bedrooms cannot be negative"],
    },
    bathrooms: {
      type: Number,
      default: 0,
      min: [0, "Bathrooms cannot be negative"],
    },
    balconies: {
      type: Number,
      default: 0,
      min: [0, "Balconies cannot be negative"],
    },

    // ── Ownership ──
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Property owner is required"],
    },

    // ── Images (Cloudinary) ──
    images: [
      {
        url: {
          type: String,
          required: true,
        },
        publicId: {
          type: String,
          required: true,
        },
        isCover: {
          type: Boolean,
          default: false,
        },
      },
    ],

    // ── Status ──
    status: {
      type: String,
      enum: {
        values: ["available", "sold", "rented", "under_offer"],
        message: "Status must be: available, sold, rented, or under_offer",
      },
      default: "available",
    },

    // ── Verification Status ──
    verificationStatus: {
      type: String,
      enum: {
        values: ["none", "pending", "approved", "rejected"],
        message: "Verification status must be: none, pending, approved, or rejected",
      },
      default: "none",
    },

    // ── Soft Delete ──
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },

    // ── Featured & Discovery ──
    isFeatured: {
      type: Boolean,
      default: false,
    },
    views: {
      type: Number,
      default: 0,
    },

    // ── Verification ──
    verificationLevel: {
      type: String,
      enum: {
        values: ['none', 'basic_verified', 'document_verified', 'fully_verified'],
        message: 'Invalid verification level',
      },
      default: 'none',
    },
    verificationScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },

    // ── Admin Controls ──
    featured: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    furnishing: {
      type: String,
      enum: {
        values: ["unfurnished", "semi-furnished", "fully-furnished"],
        message: "Furnishing must be: unfurnished, semi-furnished, or fully-furnished",
      },
      default: "unfurnished",
    },
    amenities: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// ─── Indexes for query performance ──────────────────────────────
propertySchema.index({ city: 1, propertyType: 1, listingType: 1 });
propertySchema.index({ city: 1, status: 1 });
propertySchema.index({ state: 1 });
propertySchema.index({ owner: 1 });
propertySchema.index({ price: 1 });
propertySchema.index({ status: 1 });
propertySchema.index({ createdAt: -1 });
propertySchema.index({ isDeleted: 1 });
propertySchema.index({ isFeatured: 1, status: 1 });
propertySchema.index({ bedrooms: 1 });
propertySchema.index({ bathrooms: 1 });
propertySchema.index({ propertyType: 1, city: 1, price: 1 }); // Similar properties
propertySchema.index({ location: "2dsphere" });

// ─── Text Index for search ──────────────────────────────────────
propertySchema.index({ title: "text", description: "text", city: "text", address: "text" });

// ─── Pre-find middleware: Exclude soft-deleted by default ────────
propertySchema.pre(/^find/, function () {
  if (this.getFilter().isDeleted === undefined) {
    this.where({ isDeleted: { $ne: true } });
  }
});

module.exports = mongoose.model("Property", propertySchema);
