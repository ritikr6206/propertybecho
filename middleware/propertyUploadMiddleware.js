const multer = require("multer");
const ApiError = require("../utils/ApiError");

// ─── Memory Storage (for Cloudinary upload) ─────────────────────
// Files stored in memory as Buffer, then sent to Cloudinary
const storage = multer.memoryStorage();

// ─── File Filter: Only images ───────────────────────────────────
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|webp/;
  const mimetype = allowedTypes.test(file.mimetype);
  const extname = allowedTypes.test(
    file.originalname.toLowerCase().split(".").pop()
  );

  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(
      new ApiError(
        "Only image files (jpg, jpeg, png, webp) are allowed. PDF, EXE, ZIP etc. are rejected.",
        400
      ),
      false
    );
  }
};

// ─── Multer Upload Instance ─────────────────────────────────────
const uploadPropertyImages = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB per file
    files: 10, // Max 10 images at once
  },
});

module.exports = uploadPropertyImages;
