const multer = require("multer");
const ApiError = require("../utils/ApiError");

// ─── Memory Storage (for Cloudinary upload) ─────────────────────
const storage = multer.memoryStorage();

// ─── File Filter: PDF + Images ───────────────────────────────────
const fileFilter = (req, file, cb) => {
  const allowedTypes = /pdf|jpeg|jpg|png|webp/;
  const mimetype = allowedTypes.test(file.mimetype);
  const extname = allowedTypes.test(
    file.originalname.toLowerCase().split(".").pop()
  );

  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(
      new ApiError(
        "Only PDF and image files (jpg, jpeg, png, webp) are allowed for verification documents.",
        400
      ),
      false
    );
  }
};

// ─── Multer Upload Instance ─────────────────────────────────────
const uploadVerificationDocuments = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB per document
    files: 5, // Max 5 documents at once
  },
});

module.exports = uploadVerificationDocuments;
