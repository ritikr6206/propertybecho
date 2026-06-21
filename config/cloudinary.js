const cloudinary = require("cloudinary").v2;

// ─── Configure Cloudinary ───────────────────────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * Upload a buffer to Cloudinary
 * @param {Buffer} fileBuffer - The file buffer from multer memoryStorage
 * @param {string} folder - Cloudinary folder name
 * @returns {Promise<{url, publicId}>}
 */
const uploadToCloudinary = (fileBuffer, folder = "real-estate/properties") => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [
          { width: 1200, height: 800, crop: "limit" }, // Max dimensions
          { quality: "auto", fetch_format: "auto" }, // Auto-optimize
        ],
      },
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
          });
        }
      }
    );
    stream.end(fileBuffer);
  });
};

/**
 * Upload a document (pdf, image) to Cloudinary
 * @param {Buffer} fileBuffer - The file buffer from multer
 * @param {string} folder - Cloudinary folder name
 * @param {string} mimetype - The file mimetype (e.g. application/pdf)
 * @returns {Promise<{url, publicId}>}
 */
const uploadDocumentToCloudinary = (fileBuffer, folder = "verifications", mimetype = "") => {
  return new Promise((resolve, reject) => {
    const isPdf = mimetype === "application/pdf";
    
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: isPdf ? "raw" : "auto", 
      },
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
          });
        }
      }
    );
    stream.end(fileBuffer);
  });
};

/**
 * Delete an image from Cloudinary by its public ID
 * @param {string} publicId
 * @returns {Promise}
 */
const deleteFromCloudinary = async (publicId) => {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error("Cloudinary Deletion Error:", error);
  }
};

module.exports = { uploadToCloudinary, uploadDocumentToCloudinary, deleteFromCloudinary };
