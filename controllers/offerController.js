const { getIO } = require("../socket/socketInstance");
const Offer = require("../models/Offer");
const Property = require("../models/Property");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// Helper to create notifications
const createNotification = async (userId, title, message, type, relatedEntity) => {
  await Notification.create({
    user: userId,
    title,
    message,
    type,
    relatedEntity,
  });
};

// @desc    Create a new offer
// @route   POST /api/offers
// @access  Private
const createOffer = asyncHandler(async (req, res) => {
  const { propertyId, offeredPrice, message } = req.body;

  const property = await Property.findById(propertyId);
  if (!property) {
    throw new ApiError("Property not found", 404);
  }

  if (property.status !== "available") {
    throw new ApiError("Offers can only be made on active properties", 400);
  }

  if (property.owner.toString() === req.user._id.toString()) {
    throw new ApiError("You cannot make an offer on your own property", 400);
  }

  // Prevent multiple pending/countered offers from same buyer
  const existingOffer = await Offer.findOne({
    property: propertyId,
    buyer: req.user._id,
    status: { $in: ["pending", "countered"] },
  });

  if (existingOffer) {
    throw new ApiError("You already have an active offer for this property", 400);
  }

  // Set expiry to 7 days from now
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  const offer = await Offer.create({
    property: propertyId,
    buyer: req.user._id,
    seller: property.owner,
    offeredPrice,
    message,
    expiresAt,
    history: [
      {
        action: "created",
        price: offeredPrice,
        message,
        byUser: req.user._id,
      },
    ],
  });

  await createNotification(
    property.owner,
    "New Offer Received",
    `You have received a new offer of ₹${offeredPrice.toLocaleString('en-IN')} for your property: ${property.title}`,
    "offer_received",
    offer._id
  );

  res.status(201).json({
    success: true,
    data: offer,
    message: "Offer submitted successfully",
  });
});

// @desc    Get offers made by the logged-in user
// @route   GET /api/offers/my-offers
// @access  Private
const getMyOffers = asyncHandler(async (req, res) => {
  const offers = await Offer.find({ buyer: req.user._id })
    .populate("property", "title images city propertyType listingType price status")
    .sort("-updatedAt");

  res.status(200).json({
    success: true,
    count: offers.length,
    data: offers,
  });
});

// @desc    Get offers received on user's properties
// @route   GET /api/offers/property-offers
// @access  Private
const getPropertyOffers = asyncHandler(async (req, res) => {
  const offers = await Offer.find({ seller: req.user._id })
    .populate("property", "title images city price")
    .populate("buyer", "name email phone profileImage")
    .sort("-createdAt");

  res.status(200).json({
    success: true,
    count: offers.length,
    data: offers,
  });
});

// @desc    Get a specific offer by ID
// @route   GET /api/offers/:id
// @access  Private
const getOfferById = asyncHandler(async (req, res) => {
  const offer = await Offer.findById(req.params.id)
    .populate("property", "title images city price status")
    .populate("buyer", "name email phone profileImage")
    .populate("seller", "name email phone profileImage")
    .populate("history.byUser", "name profileImage");

  if (!offer) {
    throw new ApiError("Offer not found", 404);
  }

  // Make sure user is involved in the offer
  if (
    offer.buyer._id.toString() !== req.user._id.toString() &&
    offer.seller._id.toString() !== req.user._id.toString()
  ) {
    throw new ApiError("Not authorized to view this offer", 403);
  }

  res.status(200).json({
    success: true,
    data: offer,
  });
});

// @desc    Accept an offer
// @route   PUT /api/offers/:id/accept
// @access  Private
const acceptOffer = asyncHandler(async (req, res) => {
  const offer = await Offer.findById(req.params.id).populate("property");

  if (!offer) {
    throw new ApiError("Offer not found", 404);
  }

  if (offer.seller.toString() !== req.user._id.toString()) {
    throw new ApiError("Not authorized to accept this offer", 403);
  }

  if (offer.property.status !== "available") {
    throw new ApiError("Cannot accept an offer on an inactive/sold property", 400);
  }

  offer.status = "accepted";
  offer.history.push({
    action: "accepted",
    byUser: req.user._id,
  });
  await offer.save();

  // Update property status
  const property = await Property.findById(offer.property._id);
  property.status = property.listingType === "sale" ? "sold" : "rented";
  await property.save();

  // Reject all other pending offers for this property
  const otherOffers = await Offer.find({
    property: offer.property._id,
    _id: { $ne: offer._id },
    status: { $in: ["pending", "countered"] },
  });

  for (const otherOffer of otherOffers) {
    otherOffer.status = "rejected";
    otherOffer.history.push({
      action: "rejected",
      message: "Property sold to another buyer",
      byUser: req.user._id,
    });
    await otherOffer.save();

    await createNotification(
      otherOffer.buyer,
      "Offer Rejected",
      `Your offer for ${property.title} was rejected as the property has been sold.`,
      "offer_rejected",
      otherOffer._id
    );
  }

  await createNotification(
    offer.buyer,
    "Offer Accepted! 🎉",
    `Your offer of ₹${offer.offeredPrice.toLocaleString('en-IN')} for ${property.title} has been accepted!`,
    "offer_accepted",
    offer._id
  );

  // Auto-create transaction
  const { createTransactionFromOffer } = require("../services/transactionService");
  await createTransactionFromOffer(offer, property, req.user._id);

  // Emit real-time offer update
  const io = getIO();
  if (io) {
    io.to(`user:${offer.buyer.toString()}`).emit("offer:updated", { offerId: offer._id, status: "accepted" });
    io.to(`user:${offer.seller.toString()}`).emit("offer:updated", { offerId: offer._id, status: "accepted" });
  }

  res.status(200).json({
    success: true,
    data: offer,
    message: "Offer accepted successfully",
  });
});

// @desc    Reject an offer
// @route   PUT /api/offers/:id/reject
// @access  Private
const rejectOffer = asyncHandler(async (req, res) => {
  const offer = await Offer.findById(req.params.id).populate("property");

  if (!offer) {
    throw new ApiError("Offer not found", 404);
  }

  if (offer.seller.toString() !== req.user._id.toString()) {
    throw new ApiError("Not authorized to reject this offer", 403);
  }

  offer.status = "rejected";
  offer.history.push({
    action: "rejected",
    byUser: req.user._id,
  });
  await offer.save();

  await createNotification(
    offer.buyer,
    "Offer Rejected",
    `Your offer for ${offer.property.title} was rejected.`,
    "offer_rejected",
    offer._id
  );

  const io2 = getIO();
  if (io2) {
    io2.to(`user:${offer.buyer.toString()}`).emit("offer:updated", { offerId: offer._id, status: "rejected" });
  }

  res.status(200).json({
    success: true,
    data: offer,
    message: "Offer rejected",
  });
});

// @desc    Counter an offer
// @route   PUT /api/offers/:id/counter
// @access  Private
const counterOffer = asyncHandler(async (req, res) => {
  const { counterPrice, message } = req.body;

  const offer = await Offer.findById(req.params.id).populate("property");

  if (!offer) {
    throw new ApiError("Offer not found", 404);
  }

  if (
    offer.buyer.toString() !== req.user._id.toString() &&
    offer.seller.toString() !== req.user._id.toString()
  ) {
    throw new ApiError("Not authorized to counter this offer", 403);
  }

  if (offer.property.status !== "available") {
    throw new ApiError("Cannot counter an offer on an inactive/sold property", 400);
  }

  offer.status = "countered";
  offer.offeredPrice = counterPrice;
  offer.history.push({
    action: "countered",
    price: counterPrice,
    message,
    byUser: req.user._id,
  });
  await offer.save();

  // Determine who receives the notification
  const notifyUser = offer.seller.toString() === req.user._id.toString() ? offer.buyer : offer.seller;

  await createNotification(
    notifyUser,
    "Counter Offer Received",
    `You have received a counter offer of ₹${counterPrice.toLocaleString('en-IN')} for ${offer.property.title}`,
    "offer_countered",
    offer._id
  );

  const io3 = getIO();
  if (io3) {
    io3.to(`user:${offer.buyer.toString()}`).emit("offer:updated", { offerId: offer._id, status: "countered" });
    io3.to(`user:${offer.seller.toString()}`).emit("offer:updated", { offerId: offer._id, status: "countered" });
  }

  res.status(200).json({
    success: true,
    data: offer,
    message: "Counter offer sent",
  });
});

module.exports = {
  createOffer,
  getMyOffers,
  getPropertyOffers,
  getOfferById,
  acceptOffer,
  rejectOffer,
  counterOffer,
};
