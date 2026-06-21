// Wraps async controller functions to automatically catch errors
// and forward them to the Express error handler.
// Compatible with Express v5.
const asyncHandler = (fn) => (req, res, next) => {
  return Promise.resolve(fn(req, res, next)).catch((err) => {
    next(err);
  });
};

module.exports = asyncHandler;
