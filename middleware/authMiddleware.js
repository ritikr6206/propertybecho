const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

// ─── Protect Routes: Verify JWT Token ───────────────────────────
const protect = asyncHandler(async (req, res, next) => {
  let token;

  // Check for token in Authorization header (Bearer <token>)
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  // If no token found
  if (!token) {
    throw new ApiError("Access denied. No token provided. Please login.", 401);
  }

  try {
    // Verify the token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach user to request object (exclude password)
    req.user = await User.findById(decoded.id);

    if (!req.user) {
      throw new ApiError("User belonging to this token no longer exists.", 401);
    }

    if (req.user.isBanned) {
      throw new ApiError("Your account has been banned. Please contact support.", 403);
    }

    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError") {
      throw new ApiError("Invalid token. Please login again.", 401);
    }
    if (error.name === "TokenExpiredError") {
      throw new ApiError("Token expired. Please login again.", 401);
    }
    throw error;
  }
});

// ─── Authorize by Role ──────────────────────────────────────────
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new ApiError(
        `Role '${req.user.role}' is not authorized to access this route`,
        403
      );
    }
    next();
  };
};

module.exports = { protect, authorize };
