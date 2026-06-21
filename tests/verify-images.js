/**
 * Module 4: Image Management (Cloudinary) — Verification
 * Tests: Upload, Delete, Cover Image, Validation, Ownership
 *
 * Run: node tests/verify-images.js
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

const BASE = "http://localhost:3000";
const TS = Date.now();
let TOKEN_A = "";
let TOKEN_B = "";
let USER_A_ID = "";
let PROPERTY_ID = "";
let IMAGE_ID_1 = "";
let IMAGE_ID_2 = "";
let PASS = 0;
let FAIL = 0;

// ─── Helper: JSON Request ───────────────────────────────────────
function request(method, urlPath, body, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlPath, BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: { "Content-Type": "application/json" },
    };
    if (token) options.headers["Authorization"] = `Bearer ${token}`;
    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// ─── Helper: Multipart Upload ───────────────────────────────────
function uploadFile(urlPath, fieldName, filePaths, token) {
  return new Promise((resolve, reject) => {
    const boundary = "----FormBoundary" + Date.now();
    const url = new URL(urlPath, BASE);

    let body = Buffer.alloc(0);

    filePaths.forEach((filePath) => {
      const fileName = path.basename(filePath);
      const fileContent = fs.readFileSync(filePath);
      const header =
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\n` +
        `Content-Type: image/png\r\n\r\n`;
      body = Buffer.concat([body, Buffer.from(header), fileContent, Buffer.from("\r\n")]);
    });

    body = Buffer.concat([body, Buffer.from(`--${boundary}--\r\n`)]);

    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: "PUT",
      headers: {
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
        Authorization: `Bearer ${token}`,
      },
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

function assert(label, condition) {
  if (condition) { console.log(`   ✅ ${label}`); PASS++; }
  else { console.log(`   ❌ ${label}`); FAIL++; }
}

// ─── Create Test Image File ────────────────────────────────────
function createTestImage(filename) {
  // Valid 1x1 red pixel PNG (base64 encoded)
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwADhQGAWjR9awAAAABJRU5ErkJggg==",
    "base64"
  );
  const filePath = path.join(__dirname, filename);
  fs.writeFileSync(filePath, png);
  return filePath;
}

// ─── Main Test Suite ────────────────────────────────────────────
async function runTests() {
  console.log("═══════════════════════════════════════════════════════════");
  console.log("  📸 MODULE 4: IMAGE MANAGEMENT — COMPREHENSIVE VERIFICATION");
  console.log("═══════════════════════════════════════════════════════════\n");

  // Create test image files
  const testImg1 = createTestImage(`test_img1_${TS}.png`);
  const testImg2 = createTestImage(`test_img2_${TS}.png`);

  // ── Setup ──
  console.log("━━━ SETUP: Create users & property ━━━");

  const regA = await request("POST", "/api/auth/register", {
    name: "Image Owner", email: `imgowner_${TS}@test.com`, password: "pass123", phone: "9876543210",
  });
  TOKEN_A = regA.body.token;
  USER_A_ID = regA.body.user._id;
  assert("Owner registered", regA.status === 201);

  const regB = await request("POST", "/api/auth/register", {
    name: "Other User", email: `imgother_${TS}@test.com`, password: "pass123",
  });
  TOKEN_B = regB.body.token;
  assert("Other user registered", regB.status === 201);

  const prop = await request("POST", "/api/properties", {
    title: "Image Test Property in Mumbai",
    description: "A test property to verify image upload, delete, and cover functionality",
    propertyType: "flat", listingType: "sale", price: 5000000,
    area: 1000, areaUnit: "sqft", address: "Test Street",
    city: "Mumbai", state: "Maharashtra", pincode: "400001",
    bedrooms: 2, bathrooms: 1, balconies: 1,
  }, TOKEN_A);
  PROPERTY_ID = prop.body.property._id;
  assert("Property created", prop.status === 201);
  assert("Property starts with 0 images", prop.body.property.images.length === 0);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 1: Upload Images (Cloudinary)
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 1: Upload Images to Cloudinary ━━━");

  const upload1 = await uploadFile(`/api/properties/${PROPERTY_ID}/images`, "images", [testImg1], TOKEN_A);
  assert("First upload returns 200", upload1.status === 200);
  assert("Upload success message", upload1.body.success === true);
  assert("1 image uploaded", upload1.body.newImages.length === 1);
  assert("Image has URL (Cloudinary)", upload1.body.newImages[0].url.includes("cloudinary"));
  assert("Image has publicId", !!upload1.body.newImages[0].publicId);
  assert("First image auto-set as cover", upload1.body.newImages[0].isCover === true);
  assert("Property now has 1 image", upload1.body.imagesCount === 1);
  IMAGE_ID_1 = upload1.body.property.images[0]._id;

  // Upload second image
  const upload2 = await uploadFile(`/api/properties/${PROPERTY_ID}/images`, "images", [testImg2], TOKEN_A);
  assert("Second upload returns 200", upload2.status === 200);
  assert("Property now has 2 images", upload2.body.imagesCount === 2);
  assert("Second image NOT auto-cover", upload2.body.newImages[0].isCover === false);
  IMAGE_ID_2 = upload2.body.property.images[1]._id;

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 2: Get Property Images
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 2: Get Property Images ━━━");

  const getImgs = await request("GET", `/api/properties/${PROPERTY_ID}/images`);
  assert("Get images returns 200", getImgs.status === 200);
  assert("Returns correct count", getImgs.body.count === 2);
  assert("Has coverImage field", !!getImgs.body.coverImage);
  assert("Cover image URL is Cloudinary URL", getImgs.body.coverImage.url.includes("cloudinary"));
  assert("Images array has 2 items", getImgs.body.images.length === 2);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 3: Cover Image
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 3: Set Cover Image ━━━");

  // Set second image as cover
  const setCover = await request("PUT", `/api/properties/${PROPERTY_ID}/cover-image/${IMAGE_ID_2}`, null, TOKEN_A);
  assert("Set cover returns 200", setCover.status === 200);
  assert("Cover updated message", setCover.body.message === "Cover image updated successfully");
  assert("New cover is image 2", setCover.body.coverImage._id === IMAGE_ID_2);

  // Verify: image 1 is no longer cover, image 2 is cover
  const afterCover = await request("GET", `/api/properties/${PROPERTY_ID}/images`);
  const img1 = afterCover.body.images.find((i) => i._id === IMAGE_ID_1);
  const img2 = afterCover.body.images.find((i) => i._id === IMAGE_ID_2);
  assert("Image 1 is NOT cover anymore", img1.isCover === false);
  assert("Image 2 IS cover now", img2.isCover === true);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 4: Ownership Security
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 4: Ownership Security ━━━");

  const uploadByB = await uploadFile(`/api/properties/${PROPERTY_ID}/images`, "images", [testImg1], TOKEN_B);
  assert("Other user cannot upload images (403)", uploadByB.status === 403);

  const deleteByB = await request("DELETE", `/api/properties/${PROPERTY_ID}/images/${IMAGE_ID_1}`, null, TOKEN_B);
  assert("Other user cannot delete images (403)", deleteByB.status === 403);

  const coverByB = await request("PUT", `/api/properties/${PROPERTY_ID}/cover-image/${IMAGE_ID_1}`, null, TOKEN_B);
  assert("Other user cannot set cover (403)", coverByB.status === 403);

  // No token
  const uploadNoAuth = await uploadFile(`/api/properties/${PROPERTY_ID}/images`, "images", [testImg1], "");
  assert("No token cannot upload (401)", uploadNoAuth.status === 401);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 5: Delete Image
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 5: Delete Image ━━━");

  // Delete image 2 (current cover) — should reassign cover to image 1
  const delImg = await request("DELETE", `/api/properties/${PROPERTY_ID}/images/${IMAGE_ID_2}`, null, TOKEN_A);
  assert("Owner can delete image (200)", delImg.status === 200);
  assert("Delete message correct", delImg.body.message === "Image deleted successfully");
  assert("Property now has 1 image", delImg.body.imagesCount === 1);

  // Cover should auto-reassign to image 1
  const afterDel = await request("GET", `/api/properties/${PROPERTY_ID}/images`);
  assert("After deleting cover, first image becomes cover", afterDel.body.images[0].isCover === true);

  // Non-existent image ID
  const delBadId = await request("DELETE", `/api/properties/${PROPERTY_ID}/images/aaaaaaaaaaaaaaaaaaaaaaaa`, null, TOKEN_A);
  assert("Delete non-existent image returns 404", delBadId.status === 404);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 6: Image in Property Details
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 6: Images in Property Details ━━━");

  const propDetail = await request("GET", `/api/properties/${PROPERTY_ID}`);
  assert("Property detail has images array", Array.isArray(propDetail.body.property.images));
  assert("Images have url field", !!propDetail.body.property.images[0].url);
  assert("Images have publicId field", !!propDetail.body.property.images[0].publicId);
  assert("Images have isCover field", propDetail.body.property.images[0].isCover !== undefined);
  assert("Images have _id field", !!propDetail.body.property.images[0]._id);

  console.log("");

  // Cleanup test files
  try { fs.unlinkSync(testImg1); } catch {}
  try { fs.unlinkSync(testImg2); } catch {}

  // ═══════════════════════════════════════════════════════
  // FINAL REPORT
  // ═══════════════════════════════════════════════════════
  console.log("═══════════════════════════════════════════════════════════");
  console.log(`  📊 FINAL RESULTS: ${PASS} PASSED | ${FAIL} FAILED | ${PASS + FAIL} TOTAL`);
  console.log("═══════════════════════════════════════════════════════════");

  if (FAIL === 0) {
    console.log("\n  🎉 ALL CHECKS PASSED! Module 4 (Image Management) verified.\n");
  } else {
    console.log(`\n  ⚠️  ${FAIL} test(s) failed. Review above for details.\n`);
  }

  process.exit(FAIL === 0 ? 0 : 1);
}

runTests().catch((err) => {
  console.error("Test runner crashed:", err.message);
  process.exit(1);
});
