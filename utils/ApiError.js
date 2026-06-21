// Custom error class for API errors
class ApiError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // Distinguishes operational errors from programming bugs

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
