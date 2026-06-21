const AdminLog = require("../models/AdminLog");

/**
 * Creates an audit log entry for admin actions
 * @param {Object} params
 * @param {String} params.adminId - ObjectId of the admin performing the action
 * @param {String} params.action - Description of the action (e.g. "BANNED_USER", "FEATURED_PROPERTY")
 * @param {String} params.targetType - Model name of the target ("User", "Property", "Verification", "System")
 * @param {String} params.targetId - ObjectId of the target
 * @param {Object} params.metadata - Any additional data to store
 */
const createAdminLog = async ({ adminId, action, targetType, targetId = null, metadata = {} }) => {
  try {
    await AdminLog.create({
      admin: adminId,
      action,
      targetType,
      targetId,
      metadata,
    });
  } catch (error) {
    console.error("Failed to create admin audit log:", error);
  }
};

module.exports = { createAdminLog };
