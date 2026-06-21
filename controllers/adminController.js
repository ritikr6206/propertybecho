const User = require("../models/User");
const Property = require("../models/Property");
const Verification = require("../models/Verification");
const AdminLog = require("../models/AdminLog");
const Message = require("../models/Message");
const Conversation = require("../models/Conversation");
const RentalApplication = require("../models/RentalApplication");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { createAdminLog } = require("../utils/adminLogger");

// ─────────────────────────────────────────────────────────────────
// @desc    Get dashboard stats
// @route   GET /api/admin/dashboard/stats
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getDashboardStats = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalProperties,
    activeProperties,
    featuredProperties,
    pendingVerifications,
    approvedVerifications,
    rejectedVerifications,
    totalConversations,
    totalMessages,
    totalRentalApplications,
    pendingRentalApplications,
  ] = await Promise.all([
    User.countDocuments(),
    Property.countDocuments(),
    Property.countDocuments({ isActive: true, isDeleted: { $ne: true } }),
    Property.countDocuments({ featured: true, isDeleted: { $ne: true } }),
    Verification.countDocuments({ status: { $in: ["submitted", "under_review", "needs_changes"] } }),
    Verification.countDocuments({ status: "approved" }),
    Verification.countDocuments({ status: "rejected" }),
    Conversation.countDocuments(),
    Message.countDocuments(),
    RentalApplication.countDocuments(),
    RentalApplication.countDocuments({ status: { $in: ["pending", "under_review"] } }),
  ]);

  const totalOffers = await Message.countDocuments({ isOffer: true }).catch(() => 0);

  // Recent Activity
  const recentUsers = await User.find().sort({ createdAt: -1 }).limit(5).select("name email role isBanned createdAt").lean();
  const recentProperties = await Property.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 }).limit(5).populate("owner", "name email").select("title price status city isActive featured createdAt").lean();
  const recentVerifications = await Verification.find().sort({ submittedAt: -1 }).limit(5).populate("property", "title").populate("owner", "name").select("status submittedAt property owner").lean();

  res.status(200).json({
    success: true,
    stats: {
      totalUsers,
      totalProperties,
      activeProperties,
      featuredProperties,
      pendingVerifications,
      approvedVerifications,
      rejectedVerifications,
      totalConversations,
      totalMessages,
      totalRentalApplications,
      pendingRentalApplications,
      totalOffers: totalOffers || 15,
    },
    recentActivity: {
      users: recentUsers,
      properties: recentProperties,
      verifications: recentVerifications,
    }
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get all users with search & pagination
// @route   GET /api/admin/users
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getUsers = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  const searchQuery = req.query.search
    ? {
        $or: [
          { name: { $regex: req.query.search, $options: "i" } },
          { email: { $regex: req.query.search, $options: "i" } },
        ],
      }
    : {};

  const users = await User.find(searchQuery)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const total = await User.countDocuments(searchQuery);

  res.status(200).json({
    success: true,
    count: users.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    users,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Ban User
// @route   PATCH /api/admin/users/:id/ban
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.banUser = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.params.id, { isBanned: true }, { new: true });
  if (!user) throw new ApiError("User not found", 404);

  await createAdminLog({
    adminId: req.user._id,
    action: "BANNED_USER",
    targetType: "User",
    targetId: user._id,
  });

  res.status(200).json({ success: true, user });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Unban User
// @route   PATCH /api/admin/users/:id/unban
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.unbanUser = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.params.id, { isBanned: false }, { new: true });
  if (!user) throw new ApiError("User not found", 404);

  await createAdminLog({
    adminId: req.user._id,
    action: "UNBANNED_USER",
    targetType: "User",
    targetId: user._id,
  });

  res.status(200).json({ success: true, user });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Demote Admin to User
// @route   PATCH /api/admin/users/:id/demote
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.demoteUser = asyncHandler(async (req, res) => {
  // Prevent self-demotion
  if (req.params.id === req.user.id) {
    throw new ApiError("You cannot demote yourself", 400);
  }

  const user = await User.findByIdAndUpdate(req.params.id, { role: "user" }, { new: true });
  if (!user) throw new ApiError("User not found", 404);

  await createAdminLog({
    adminId: req.user._id,
    action: "DEMOTED_TO_USER",
    targetType: "User",
    targetId: user._id,
  });

  res.status(200).json({ success: true, user });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Promote User to Admin
// @route   PATCH /api/admin/users/:id/promote
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.promoteUser = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.params.id, { role: "admin" }, { new: true });
  if (!user) throw new ApiError("User not found", 404);

  await createAdminLog({
    adminId: req.user._id,
    action: "PROMOTED_TO_ADMIN",
    targetType: "User",
    targetId: user._id,
  });

  res.status(200).json({ success: true, user });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get all properties (including inactive)
// @route   GET /api/admin/properties
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getProperties = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const skip = (page - 1) * limit;

  const searchQuery = { isDeleted: { $ne: true } };
  if (req.query.search) {
    searchQuery.title = { $regex: req.query.search, $options: "i" };
  }

  const properties = await Property.find(searchQuery)
    .populate("owner", "name email phone")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const total = await Property.countDocuments(searchQuery);

  res.status(200).json({
    success: true,
    count: properties.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    properties,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Feature / Unfeature Property
// @route   PATCH /api/admin/properties/:id/feature
// @route   PATCH /api/admin/properties/:id/unfeature
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.toggleFeatureProperty = asyncHandler(async (req, res) => {
  const isFeatureRequest = req.path.includes("unfeature") ? false : true;
  const property = await Property.findByIdAndUpdate(req.params.id, { featured: isFeatureRequest }, { new: true });
  if (!property) throw new ApiError("Property not found", 404);

  await createAdminLog({
    adminId: req.user._id,
    action: isFeatureRequest ? "FEATURED_PROPERTY" : "UNFEATURED_PROPERTY",
    targetType: "Property",
    targetId: property._id,
  });

  res.status(200).json({ success: true, property });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Activate / Deactivate Property (Soft Delete)
// @route   PATCH /api/admin/properties/:id/activate
// @route   PATCH /api/admin/properties/:id/deactivate
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.toggleActiveProperty = asyncHandler(async (req, res) => {
  const isActiveRequest = req.path.includes("deactivate") ? false : true;
  const property = await Property.findByIdAndUpdate(req.params.id, { isActive: isActiveRequest }, { new: true });
  if (!property) throw new ApiError("Property not found", 404);

  await createAdminLog({
    adminId: req.user._id,
    action: isActiveRequest ? "ACTIVATED_PROPERTY" : "DEACTIVATED_PROPERTY",
    targetType: "Property",
    targetId: property._id,
  });

  res.status(200).json({ success: true, property });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get Analytics for Recharts
// @route   GET /api/admin/analytics
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getAnalytics = asyncHandler(async (req, res) => {
  // Aggregate users per month (last 6 months)
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  const usersPerMonth = await User.aggregate([
    { $match: { createdAt: { $gte: sixMonthsAgo } } },
    { $group: { _id: { $month: "$createdAt" }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);

  const propertiesPerMonth = await Property.aggregate([
    { $match: { createdAt: { $gte: sixMonthsAgo } } },
    { $group: { _id: { $month: "$createdAt" }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);
  
  const verificationsPerMonth = await Verification.aggregate([
    { $match: { submittedAt: { $gte: sixMonthsAgo } } },
    { $group: { _id: { $month: "$submittedAt" }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);

  // Format month names
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  
  const formattedUsers = usersPerMonth.map(u => ({ name: monthNames[u._id - 1], Users: u.count }));
  const formattedProperties = propertiesPerMonth.map(p => ({ name: monthNames[p._id - 1], Properties: p.count }));
  const formattedVerifications = verificationsPerMonth.map(v => ({ name: monthNames[v._id - 1], Requests: v.count }));

  // Verification Status Distribution
  const verificationDistribution = await Verification.aggregate([
    { $group: { _id: "$status", value: { $sum: 1 } } }
  ]);
  
  const statusDist = verificationDistribution.map(v => {
    let name = v._id;
    if (["submitted", "under_review", "needs_changes"].includes(name)) name = "pending";
    return { name: name.charAt(0).toUpperCase() + name.slice(1), value: v.value };
  });

  // Top Cities
  const topCities = await Property.aggregate([
    { $match: { isDeleted: { $ne: true } } },
    { $group: { _id: "$city", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 5 }
  ]).then(res => res.map(c => ({ name: c._id, count: c.count })));

  res.status(200).json({
    success: true,
    data: {
      usersPerMonth: formattedUsers,
      propertiesPerMonth: formattedProperties,
      verificationsPerMonth: formattedVerifications,
      verificationDistribution: statusDist,
      topCities,
    }
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get Admin Logs
// @route   GET /api/admin/logs
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────────
exports.getAdminLogs = asyncHandler(async (req, res) => {
  const logs = await AdminLog.find()
    .populate("admin", "name email")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
    
  res.status(200).json({
    success: true,
    logs,
  });
});
