const ApiError = require("../utils/ApiError");

// ─── Global Error Handler Middleware ────────────────────────────
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log error to console for dev
  if (process.env.NODE_ENV === "development") {
    console.error("❌ Error:", err);
  }

  // ── Mongoose Bad ObjectId ──
  if (err.name === "CastError") {
    const message = `Resource not found with id: ${err.value}`;
    error = new ApiError(message, 404);
  }

  // ── Mongoose Duplicate Key ──
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    const message = `Duplicate value for '${field}'. This ${field} already exists.`;
    error = new ApiError(message, 400);
  }

  // ── Mongoose Validation Error ──
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((val) => val.message);
    const message = messages.join(". ");
    error = new ApiError(message, 400);
  }

  // ── Send Response ──
  res.status(error.statusCode || 500).json({
    success: false,
    error: error.message || "Internal Server Error",
  });
};

module.exports = errorHandler;
