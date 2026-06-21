const Profile = require("../models/Profile");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const fs = require("fs");
const path = require("path");

// ─────────────────────────────────────────────────────────────────
// @desc    Get current user's profile
// @route   GET /api/profile/me
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.getMyProfile = asyncHandler(async (req, res) => {
  let profile = await Profile.findOne({ user: req.user.id }).populate("user", [
    "name",
    "email",
    "phone",
    "role",
    "isVerified",
  ]);

  if (!profile) {
    // Auto-create a blank profile if none exists
    profile = await Profile.create({ user: req.user.id });
    profile = await Profile.findOne({ user: req.user.id }).populate("user", [
      "name",
      "email",
      "phone",
      "role",
      "isVerified",
    ]);
  }

  res.status(200).json({
    success: true,
    profile,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Create or update user profile
// @route   PUT /api/profile/me
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.updateMyProfile = asyncHandler(async (req, res) => {
  const {
    firstName,
    lastName,
    bio,
    dateOfBirth,
    gender,
    alternatePhone,
    alternateEmail,
    address,
    userType,
    companyName,
    reraNumber,
    socialLinks,
    preferredLocations,
    budgetRange,
    propertyInterests,
    aadhaarNumber,
    panNumber,
  } = req.body;

  // Build profile fields object
  const profileFields = {};
  profileFields.user = req.user.id;

  if (firstName !== undefined) profileFields.firstName = firstName;
  if (lastName !== undefined) profileFields.lastName = lastName;
  if (bio !== undefined) profileFields.bio = bio;
  if (dateOfBirth !== undefined) profileFields.dateOfBirth = dateOfBirth;
  if (gender !== undefined) profileFields.gender = gender;
  if (alternatePhone !== undefined) profileFields.alternatePhone = alternatePhone;
  if (alternateEmail !== undefined) profileFields.alternateEmail = alternateEmail;
  if (userType !== undefined) profileFields.userType = userType;
  if (companyName !== undefined) profileFields.companyName = companyName;
  if (reraNumber !== undefined) profileFields.reraNumber = reraNumber;
  if (aadhaarNumber !== undefined) profileFields.aadhaarNumber = aadhaarNumber;
  if (panNumber !== undefined) profileFields.panNumber = panNumber;

  // Build nested objects
  if (address) {
    profileFields.address = {};
    if (address.street !== undefined) profileFields.address.street = address.street;
    if (address.city !== undefined) profileFields.address.city = address.city;
    if (address.state !== undefined) profileFields.address.state = address.state;
    if (address.pincode !== undefined) profileFields.address.pincode = address.pincode;
    if (address.country !== undefined) profileFields.address.country = address.country;
  }

  if (socialLinks) {
    profileFields.socialLinks = {};
    if (socialLinks.website !== undefined) profileFields.socialLinks.website = socialLinks.website;
    if (socialLinks.linkedin !== undefined) profileFields.socialLinks.linkedin = socialLinks.linkedin;
    if (socialLinks.facebook !== undefined) profileFields.socialLinks.facebook = socialLinks.facebook;
    if (socialLinks.instagram !== undefined) profileFields.socialLinks.instagram = socialLinks.instagram;
    if (socialLinks.twitter !== undefined) profileFields.socialLinks.twitter = socialLinks.twitter;
  }

  if (preferredLocations !== undefined) profileFields.preferredLocations = preferredLocations;
  if (budgetRange !== undefined) profileFields.budgetRange = budgetRange;
  if (propertyInterests !== undefined) profileFields.propertyInterests = propertyInterests;

  let profile = await Profile.findOne({ user: req.user.id });

  if (profile) {
    // Update existing profile using save() to trigger pre-save hooks
    Object.keys(profileFields).forEach((key) => {
      if (key !== "user") {
        profile[key] = profileFields[key];
      }
    });
    await profile.save();
    profile = await Profile.findOne({ user: req.user.id }).populate("user", [
      "name",
      "email",
      "phone",
      "role",
      "isVerified",
    ]);
  } else {
    // Create new profile
    profile = await Profile.create(profileFields);
    profile = await Profile.findOne({ user: req.user.id }).populate("user", [
      "name",
      "email",
      "phone",
      "role",
      "isVerified",
    ]);
  }

  res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    profile,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Upload profile image
// @route   PUT /api/profile/me/image
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.uploadProfileImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError("Please upload an image file", 400);
  }

  // Build the image URL
  const imageUrl = `/uploads/profiles/${req.file.filename}`;

  let profile = await Profile.findOne({ user: req.user.id });

  if (profile) {
    // Delete old image if it exists
    if (profile.profileImage) {
      const oldImagePath = path.join(
        __dirname,
        "..",
        profile.profileImage
      );
      if (fs.existsSync(oldImagePath)) {
        fs.unlinkSync(oldImagePath);
      }
    }

    profile.profileImage = imageUrl;
    await profile.save();
  } else {
    // Create profile with image
    profile = await Profile.create({
      user: req.user.id,
      profileImage: imageUrl,
    });
  }

  // Also update the avatar field in User model
  await User.findByIdAndUpdate(req.user.id, { avatar: imageUrl });

  profile = await Profile.findOne({ user: req.user.id }).populate("user", [
    "name",
    "email",
    "phone",
    "role",
    "isVerified",
  ]);

  res.status(200).json({
    success: true,
    message: "Profile image uploaded successfully",
    imageUrl,
    profile,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Delete profile image
// @route   DELETE /api/profile/me/image
// @access  Private
// ─────────────────────────────────────────────────────────────────
exports.deleteProfileImage = asyncHandler(async (req, res) => {
  const profile = await Profile.findOne({ user: req.user.id });

  if (!profile || !profile.profileImage) {
    throw new ApiError("No profile image found to delete", 404);
  }

  // Delete image file from disk
  const imagePath = path.join(__dirname, "..", profile.profileImage);
  if (fs.existsSync(imagePath)) {
    fs.unlinkSync(imagePath);
  }

  profile.profileImage = "";
  await profile.save();

  // Also clear avatar in User model
  await User.findByIdAndUpdate(req.user.id, { avatar: "" });

  res.status(200).json({
    success: true,
    message: "Profile image deleted successfully",
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get any user's public profile by user ID
// @route   GET /api/profile/user/:userId
// @access  Public
// ─────────────────────────────────────────────────────────────────
exports.getProfileByUserId = asyncHandler(async (req, res) => {
  const profile = await Profile.findOne({
    user: req.params.userId,
  }).populate("user", ["name", "email", "phone", "role", "isVerified"]);

  if (!profile) {
    throw new ApiError("Profile not found for this user", 404);
  }

  // Return only public-safe fields (hide KYC data)
  const publicProfile = profile.toObject();
  delete publicProfile.aadhaarNumber;
  delete publicProfile.panNumber;

  res.status(200).json({
    success: true,
    profile: publicProfile,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Get all profiles (Admin)
// @route   GET /api/profile/all
// @access  Private/Admin
// ─────────────────────────────────────────────────────────────────
exports.getAllProfiles = asyncHandler(async (req, res) => {
  const profiles = await Profile.find()
    .populate("user", ["name", "email", "phone", "role", "isVerified"])
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: profiles.length,
    profiles,
  });
});

// ─────────────────────────────────────────────────────────────────
// @desc    Delete user profile (Admin)
// @route   DELETE /api/profile/:userId
// @access  Private/Admin
// ─────────────────────────────────────────────────────────────────
exports.deleteProfile = asyncHandler(async (req, res) => {
  const profile = await Profile.findOne({ user: req.params.userId });

  if (!profile) {
    throw new ApiError("Profile not found", 404);
  }

  // Delete profile image if exists
  if (profile.profileImage) {
    const imagePath = path.join(__dirname, "..", profile.profileImage);
    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }
  }

  await Profile.findOneAndDelete({ user: req.params.userId });

  res.status(200).json({
    success: true,
    message: "Profile deleted successfully",
  });
});
