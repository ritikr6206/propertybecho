const { getIO } = require("../socket/socketInstance");
const RentalApplication = require("../models/RentalApplication");
const Property = require("../models/Property");
const Notification = require("../models/Notification");
const ApiError = require("../utils/ApiError");
const { uploadDocumentToCloudinary } = require("../config/cloudinary");

// @desc    Apply for a rental property
// @route   POST /api/rentals/apply
// @access  Private
exports.applyForRental = async (req, res, next) => {
  try {
    const { propertyId, monthlyIncome, occupation, employer, message } = req.body;

    const property = await Property.findById(propertyId);
    if (!property) {
      throw new ApiError("Property not found", 404);
    }

    if (property.listingType !== "rent") {
      throw new ApiError("This property is not available for rent", 400);
    }

    if (property.status !== "available") {
      throw new ApiError("This property is no longer available", 400);
    }

    if (property.owner.equals(req.user._id)) {
      throw new ApiError("You cannot apply to your own property", 400);
    }

    // Check for existing active application
    const existing = await RentalApplication.findOne({
      property: propertyId,
      tenant: req.user._id,
      status: { 
        $in: [
          'pending',
          'under_review',
          'documents_verified',
          'negotiating',
          'approved'
        ] 
      },
    });

    if (existing) {
      throw new ApiError("You have already applied for this property", 400);
    }

    // Process Documents
    const documentData = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        // Upload each document to Cloudinary
        const result = await uploadDocumentToCloudinary(
          file.buffer,
          "real-estate/rentals",
          file.mimetype
        );
        documentData.push({
          url: result.url,
          publicId: result.publicId,
          documentType: "other", // Defaulting as we don't have explicit fields mapped in this array easily, or you can derive it from frontend payload if it was structured
        });
      }
    } else {
      throw new ApiError("At least one identification or income document is required", 400);
    }

    // Create Application
    const application = await RentalApplication.create({
      property: propertyId,
      tenant: req.user._id,
      landlord: property.owner,
      monthlyIncome,
      occupation,
      employer,
      message,
      documents: documentData,
      statusHistory: [
        {
          status: "pending",
          changedBy: req.user._id,
        },
      ],
    });

    // Notify Landlord
    await Notification.create({
      user: property.owner,
      title: "New Rental Application",
      message: `You have a new application from ${req.user.name} for ${property.title}.`,
      type: "rental_application_submitted",
      relatedEntity: application._id,
      link: `/rentals/property/${property._id}` // For landlord's dashboard
    });

    // Notify Tenant
    await Notification.create({
      user: req.user._id,
      title: "Application Submitted",
      message: `Rental application submitted successfully for ${property.title}.`,
      type: "rental_application_submitted",
      relatedEntity: application._id,
      link: `/rentals/my-applications/${application._id}`
    });

    res.status(201).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get tenant's rental applications
// @route   GET /api/rentals/my-applications
// @access  Private
exports.getMyApplications = async (req, res, next) => {
  try {
    const applications = await RentalApplication.find({ tenant: req.user._id })
      .populate("property", "title city price images")
      .populate("landlord", "name email phone")
      .sort("-createdAt");

    res.status(200).json({
      success: true,
      count: applications.length,
      data: applications,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get applications for a specific property (Landlord)
// @route   GET /api/rentals/property/:propertyId
// @access  Private
exports.getPropertyApplications = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.propertyId);
    if (!property) {
      throw new ApiError("Property not found", 404);
    }

    if (!property.owner.equals(req.user._id)) {
      throw new ApiError("Not authorized to view these applications", 403);
    }

    const applications = await RentalApplication.find({ property: req.params.propertyId })
      .populate("tenant", "name email phone avatar")
      .sort("-createdAt");

    res.status(200).json({
      success: true,
      count: applications.length,
      data: applications,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single application by ID
// @route   GET /api/rentals/application/:id
// @access  Private
exports.getApplicationById = async (req, res, next) => {
  try {
    const application = await RentalApplication.findById(req.params.id)
      .populate("property", "title city price images")
      .populate("tenant", "name email phone avatar")
      .populate("landlord", "name email phone");

    if (!application) {
      throw new ApiError("Application not found", 404);
    }

    // Allow tenant, landlord, or admin
    if (
      !application.tenant.equals(req.user._id) &&
      !application.landlord.equals(req.user._id) &&
      req.user.role !== "admin"
    ) {
      throw new ApiError("Not authorized to view this application", 403);
    }

    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify documents & initiate negotiation
// @route   PATCH /api/rentals/:id/verify
// @access  Private
exports.verifyDocuments = async (req, res, next) => {
  try {
    const application = await RentalApplication.findById(req.params.id).populate("property");

    if (!application) {
      throw new ApiError("Application not found", 404);
    }

    if (!application.landlord.equals(req.user._id)) {
      throw new ApiError("Not authorized to verify this application", 403);
    }

    if (application.status !== "pending" && application.status !== "under_review" && application.status !== "submitted") {
      throw new ApiError(`Cannot verify an application that is ${application.status}`, 400);
    }

    // Update Application
    application.status = "approved"; // Changing to approved directly or keeping under review based on flow
    application.statusHistory.push({
      status: "documents_verified",
      changedBy: req.user._id,
    });
    await application.save();

    // Notify Tenant
    await Notification.create({
      user: application.tenant,
      title: "Documents Verified",
      message: `Your documents for ${application.property.title} have been verified.`,
      type: "system",
      relatedEntity: application._id,
      link: `/rentals/my-applications/${application._id}`
    });

    const io = getIO();
    if (io) {
      io.to(`user:${application.tenant.toString()}`).emit("rental:updated", { applicationId: application._id, status: application.status });
      io.to(`user:${application.landlord.toString()}`).emit("rental:updated", { applicationId: application._id, status: application.status });
    }

    res.status(200).json({
      success: true,
      data: application
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve a rental application
// @route   PATCH /api/rentals/:id/approve
// @access  Private
exports.approveApplication = async (req, res, next) => {
  try {
    const application = await RentalApplication.findById(req.params.id).populate("property");

    if (!application) {
      throw new ApiError("Application not found", 404);
    }

    if (!application.landlord.equals(req.user._id)) {
      throw new ApiError("Not authorized to approve this application", 403);
    }

    if (application.status === "rejected" || application.status === "withdrawn" || application.status === "approved") {
      throw new ApiError(`Cannot approve an application that is already ${application.status}`, 400);
    }

    // Update Application
    application.status = "approved";
    application.reviewedAt = Date.now();
    application.reviewedBy = req.user._id;
    application.statusHistory.push({
      status: "approved",
      changedBy: req.user._id,
    });
    await application.save();

    // Auto-Lock Property
    const property = await Property.findById(application.property._id);
    property.status = "under_offer";
    await property.save();

    // Notify Tenant
    await Notification.create({
      user: application.tenant,
      title: "Rental Application Approved!",
      message: `Your application for ${property.title} has been approved by the landlord.`,
      type: "rental_application_approved",
      relatedEntity: application._id,
      link: `/rentals/my-applications`
    });

    // Auto-create transaction
    const { createTransactionFromRental } = require("../services/transactionService");
    await createTransactionFromRental(application, property);

    const io = getIO();
    if (io) {
      io.to(`user:${application.tenant.toString()}`).emit("rental:updated", { applicationId: application._id, status: application.status });
      io.to(`user:${application.landlord.toString()}`).emit("rental:updated", { applicationId: application._id, status: application.status });
    }

    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reject a rental application
// @route   PATCH /api/rentals/:id/reject
// @access  Private
exports.rejectApplication = async (req, res, next) => {
  try {
    const { rejectionReason } = req.body;
    
    if (!rejectionReason) {
      throw new ApiError("Please provide a reason for rejection", 400);
    }

    const application = await RentalApplication.findById(req.params.id).populate("property");

    if (!application) {
      throw new ApiError("Application not found", 404);
    }

    if (!application.landlord.equals(req.user._id)) {
      throw new ApiError("Not authorized to reject this application", 403);
    }

    // Update Application
    application.status = "rejected";
    application.rejectionReason = rejectionReason;
    application.reviewedAt = Date.now();
    application.reviewedBy = req.user._id;
    application.statusHistory.push({
      status: "rejected",
      changedBy: req.user._id,
      reason: rejectionReason,
    });
    await application.save();

    // Notify Tenant
    await Notification.create({
      user: application.tenant,
      title: "Rental Application Update",
      message: `Your application for ${application.property.title} was not successful. Reason: ${rejectionReason}`,
      type: "rental_application_rejected",
      relatedEntity: application._id,
      link: `/rentals/my-applications`
    });

    const io = getIO();
    if (io) {
      io.to(`user:${application.tenant.toString()}`).emit("rental:updated", { applicationId: application._id, status: application.status });
      io.to(`user:${application.landlord.toString()}`).emit("rental:updated", { applicationId: application._id, status: application.status });
    }

    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Withdraw a rental application
// @route   PATCH /api/rentals/:id/withdraw
// @access  Private
exports.withdrawApplication = async (req, res, next) => {
  try {
    const application = await RentalApplication.findById(req.params.id).populate("property");

    if (!application) {
      throw new ApiError("Application not found", 404);
    }

    if (!application.tenant.equals(req.user._id)) {
      throw new ApiError("Not authorized to withdraw this application", 403);
    }

    if (application.status === "rejected" || application.status === "approved") {
      throw new ApiError(`Cannot withdraw an application that is already ${application.status}`, 400);
    }

    // Update Application
    application.status = "withdrawn";
    application.statusHistory.push({
      status: "withdrawn",
      changedBy: req.user._id,
    });
    await application.save();

    // Notify Landlord
    await Notification.create({
      user: application.landlord,
      title: "Rental Application Withdrawn",
      message: `The tenant has withdrawn their application for ${application.property.title}.`,
      type: "rental_application_withdrawn",
      relatedEntity: application._id,
    });

    const io = getIO();
    if (io) {
      io.to(`user:${application.tenant.toString()}`).emit("rental:updated", { applicationId: application._id, status: application.status });
      io.to(`user:${application.landlord.toString()}`).emit("rental:updated", { applicationId: application._id, status: application.status });
    }

    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all rental applications (Admin)
// @route   GET /api/rentals/admin/all
// @access  Private (Admin)
exports.getAllRentalApplications = async (req, res, next) => {
  try {
    const applications = await RentalApplication.find()
      .populate("property", "title city listingType")
      .populate("tenant", "name email")
      .populate("landlord", "name email")
      .sort("-createdAt");

    res.status(200).json({
      success: true,
      count: applications.length,
      data: applications,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get tenant's application for a specific property
// @route   GET /api/rentals/property/:propertyId/my-application
// @access  Private
exports.getMyApplicationForProperty = async (req, res, next) => {
  try {
    const application = await RentalApplication.findOne({
      tenant: req.user._id,
      property: req.params.propertyId,
      status: { 
        $in: [
          'pending',
          'under_review',
          'documents_verified',
          'negotiating',
          'approved'
        ] 
      }
    });

    if (application) {
      return res.status(200).json({
        success: true,
        hasApplied: true,
        applicationId: application._id,
        status: application.status
      });
    }

    res.status(200).json({
      success: true,
      hasApplied: false
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get an array of property IDs the user has actively applied to
// @route   GET /api/rentals/my-applied-property-ids
// @access  Private
exports.getMyAppliedPropertyIds = async (req, res, next) => {
  try {
    const applications = await RentalApplication.find({
      tenant: req.user._id,
      status: { 
        $in: [
          'pending',
          'under_review',
          'documents_verified',
          'negotiating',
          'approved'
        ] 
      }
    }).select('property');

    const propertyIds = applications.map(app => app.property);

    res.status(200).json({
      success: true,
      data: propertyIds
    });
  } catch (error) {
    next(error);
  }
};
