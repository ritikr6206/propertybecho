require("dotenv").config();
const mongoose = require("mongoose");
const Property = require("../models/Property");

const migrateStatus = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB");

    // 1. Migrate "active" -> "available"
    const activeRes = await Property.updateMany(
      { status: "active" },
      { $set: { status: "available" } }
    );
    console.log(`Migrated ${activeRes.modifiedCount} active properties to available.`);

    // 2. Migrate "inactive" -> "available" + isActive: false
    const inactiveRes = await Property.updateMany(
      { status: "inactive" },
      { $set: { status: "available", isActive: false } }
    );
    console.log(`Migrated ${inactiveRes.modifiedCount} inactive properties to available (isActive: false).`);

    // 3. Migrate "pending_verification" -> "available" + verificationStatus: "pending"
    const pendingRes = await Property.updateMany(
      { status: "pending_verification" },
      { $set: { status: "available", verificationStatus: "pending" } }
    );
    console.log(`Migrated ${pendingRes.modifiedCount} pending_verification properties to available (verificationStatus: pending).`);

    console.log("Migration complete.");
    process.exit(0);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
};

migrateStatus();
