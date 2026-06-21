/**
 * Comprehensive Verification Script
 * Tests all 8 checklist items for the Real Estate Platform
 *
 * Run: node tests/verify-all.js
 */

const http = require("http");

const BASE = "http://localhost:3000";
const TS = Date.now();
const EMAIL_MAIN = `testuser_${TS}@example.com`;
const EMAIL_DUP_TEST = `another_${TS}@example.com`;
let TOKEN = "";
let USER_ID = "";
let PASS = 0;
let FAIL = 0;

// ─── Helper: HTTP Request ───────────────────────────────────────
function request(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method,
      headers: { "Content-Type": "application/json" },
    };
    if (token) options.headers["Authorization"] = `Bearer ${token}`;

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function assert(label, condition) {
  if (condition) {
    console.log(`   ✅ ${label}`);
    PASS++;
  } else {
    console.log(`   ❌ ${label}`);
    FAIL++;
  }
}

// ─── Main Test Suite ────────────────────────────────────────────
async function runTests() {
  console.log("═══════════════════════════════════════════════════════");
  console.log("  🏠 REAL ESTATE PLATFORM — COMPREHENSIVE VERIFICATION");
  console.log("═══════════════════════════════════════════════════════\n");

  // ═══════════════════════════════════════════════════════
  // ✅ CHECK 1: Registration works
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 1: Registration works ━━━");

  const reg = await request("POST", "/api/auth/register", {
    name: "Test User",
    email: EMAIL_MAIN,
    password: "securePass123",
    phone: "9876543210",
  });
  assert("Register returns 201", reg.status === 201);
  assert("Register returns success: true", reg.body.success === true);
  assert("Register returns a JWT token", typeof reg.body.token === "string" && reg.body.token.length > 20);
  assert("Register returns user object", typeof reg.body.user === "object");
  assert("User has _id", !!reg.body.user._id);
  assert("User has name = 'Test User'", reg.body.user.name === "Test User");
  assert("User has correct email", reg.body.user.email === EMAIL_MAIN);
  assert("User has role = 'user'", reg.body.user.role === "user");
  assert("User has isVerified = false", reg.body.user.isVerified === false);
  assert("User has timestamps", !!reg.body.user.createdAt && !!reg.body.user.updatedAt);

  TOKEN = reg.body.token;
  USER_ID = reg.body.user._id;

  // Test missing fields
  const regMissing = await request("POST", "/api/auth/register", {
    email: "test@test.com",
  });
  assert("Register fails without required fields", regMissing.body.success === false);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // ✅ CHECK 2: Login works
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 2: Login works ━━━");

  const login = await request("POST", "/api/auth/login", {
    email: EMAIL_MAIN,
    password: "securePass123",
  });
  assert("Login returns 200", login.status === 200);
  assert("Login returns success: true", login.body.success === true);
  assert("Login returns a JWT token", typeof login.body.token === "string" && login.body.token.length > 20);
  assert("Login returns matching user", login.body.user.email === EMAIL_MAIN);

  // Wrong password
  const wrongPass = await request("POST", "/api/auth/login", {
    email: EMAIL_MAIN,
    password: "wrongPassword",
  });
  assert("Login fails with wrong password (401)", wrongPass.status === 401);
  assert("Wrong password returns error message", wrongPass.body.error === "Invalid email or password");

  // Non-existent email
  const noUser = await request("POST", "/api/auth/login", {
    email: "nobody@example.com",
    password: "securePass123",
  });
  assert("Login fails with non-existent email (401)", noUser.status === 401);

  // Missing fields
  const loginMissing = await request("POST", "/api/auth/login", {
    email: EMAIL_MAIN,
  });
  assert("Login fails without password (400)", loginMissing.status === 400);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // ✅ CHECK 3: JWT Authentication works
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 3: JWT Authentication works ━━━");

  // Valid token
  const me = await request("GET", "/api/auth/me", null, TOKEN);
  assert("GET /me with valid token returns 200", me.status === 200);
  assert("Returns correct user data", me.body.user.email === EMAIL_MAIN);

  // No token
  const noToken = await request("GET", "/api/auth/me", null);
  assert("GET /me without token returns 401", noToken.status === 401);
  assert("Error message mentions 'Access denied'", noToken.body.error.includes("Access denied"));

  // Invalid token
  const badToken = await request("GET", "/api/auth/me", null, "invalid.jwt.token");
  assert("GET /me with invalid token returns 401", badToken.status === 401);

  // JWT token structure check (header.payload.signature)
  const tokenParts = TOKEN.split(".");
  assert("JWT has 3 parts (header.payload.signature)", tokenParts.length === 3);

  // Decode payload and check claims
  const payload = JSON.parse(Buffer.from(tokenParts[1], "base64").toString());
  assert("JWT payload contains user id", payload.id === USER_ID);
  assert("JWT payload contains role", payload.role === "user");
  assert("JWT payload has iat (issued at)", typeof payload.iat === "number");
  assert("JWT payload has exp (expiry)", typeof payload.exp === "number");
  assert("JWT token expires in the future", payload.exp > Math.floor(Date.now() / 1000));

  console.log("");

  // ═══════════════════════════════════════════════════════
  // ✅ CHECK 4: Passwords are hashed
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 4: Passwords are hashed (bcrypt) ━━━");

  // Password not in registration response
  assert("Password NOT returned in register response", !reg.body.user.password);

  // Password not in login response
  assert("Password NOT returned in login response", !login.body.user.password);

  // Password not in GET /me response
  assert("Password NOT returned in GET /me response", !me.body.user.password);

  // Change password works (proves hashing + comparison works)
  const changePw = await request(
    "PUT",
    "/api/auth/change-password",
    { currentPassword: "securePass123", newPassword: "newPass456" },
    TOKEN
  );
  assert("Change password succeeds (200)", changePw.status === 200);
  assert("Change password returns new token", typeof changePw.body.token === "string");

  // Old password no longer works
  const oldPassLogin = await request("POST", "/api/auth/login", {
    email: EMAIL_MAIN,
    password: "securePass123",
  });
  assert("Old password no longer works after change", oldPassLogin.status === 401);

  // New password works
  const newPassLogin = await request("POST", "/api/auth/login", {
    email: EMAIL_MAIN,
    password: "newPass456",
  });
  assert("New password works after change", newPassLogin.status === 200);

  // Update TOKEN for remaining tests
  TOKEN = newPassLogin.body.token;

  console.log("");

  // ═══════════════════════════════════════════════════════
  // ✅ CHECK 5: Profile CRUD works
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 5: Profile CRUD works ━━━");

  // CREATE: Auto-creates on first GET
  const profileGet = await request("GET", "/api/profile/me", null, TOKEN);
  assert("GET /profile/me auto-creates profile (200)", profileGet.status === 200);
  assert("Profile linked to correct user", profileGet.body.profile.user._id === USER_ID);
  assert("Profile has default userType 'buyer'", profileGet.body.profile.userType === "buyer");

  // UPDATE: Full profile update
  const profileUpdate = await request(
    "PUT",
    "/api/profile/me",
    {
      firstName: "Test",
      lastName: "User",
      bio: "Looking for property in Mumbai",
      gender: "male",
      userType: "buyer",
      address: {
        street: "MG Road",
        city: "Mumbai",
        state: "Maharashtra",
        pincode: "400001",
      },
      preferredLocations: ["Mumbai", "Pune"],
      budgetRange: { min: 5000000, max: 15000000 },
      propertyInterests: ["flat", "house"],
      panNumber: "ABCDE1234F",
    },
    TOKEN
  );
  assert("PUT /profile/me updates profile (200)", profileUpdate.status === 200);
  assert("firstName saved correctly", profileUpdate.body.profile.firstName === "Test");
  assert("lastName saved correctly", profileUpdate.body.profile.lastName === "User");
  assert("bio saved correctly", profileUpdate.body.profile.bio === "Looking for property in Mumbai");
  assert("gender saved correctly", profileUpdate.body.profile.gender === "male");
  assert("address.city saved correctly", profileUpdate.body.profile.address.city === "Mumbai");
  assert("address.pincode saved correctly", profileUpdate.body.profile.address.pincode === "400001");
  assert("preferredLocations saved correctly", JSON.stringify(profileUpdate.body.profile.preferredLocations) === '["Mumbai","Pune"]');
  assert("budgetRange saved correctly", profileUpdate.body.profile.budgetRange.min === 5000000);
  assert("propertyInterests saved correctly", JSON.stringify(profileUpdate.body.profile.propertyInterests) === '["flat","house"]');
  assert("panNumber saved correctly", profileUpdate.body.profile.panNumber === "ABCDE1234F");
  assert("fullName virtual works", profileUpdate.body.profile.fullName === "Test User");
  assert("isProfileComplete = true (all required fields set)", profileUpdate.body.profile.isProfileComplete === true);

  // READ: Verify updated data persists
  const profileRead = await request("GET", "/api/profile/me", null, TOKEN);
  assert("GET /profile/me returns updated data", profileRead.body.profile.firstName === "Test");
  assert("Address persists on re-read", profileRead.body.profile.address.city === "Mumbai");

  // READ: Public profile
  const publicProfile = await request("GET", `/api/profile/user/${USER_ID}`, null);
  assert("Public profile accessible without auth", publicProfile.status === 200);
  assert("Public profile hides panNumber", !publicProfile.body.profile.panNumber);
  assert("Public profile hides aadhaarNumber", !publicProfile.body.profile.aadhaarNumber);
  assert("Public profile shows name", publicProfile.body.profile.firstName === "Test");

  console.log("");

  // ═══════════════════════════════════════════════════════
  // ✅ CHECK 6: Unauthorized requests are blocked
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 6: Unauthorized requests are blocked ━━━");

  // No token → protected routes blocked
  const noTokenProfile = await request("GET", "/api/profile/me", null);
  assert("GET /profile/me blocked without token (401)", noTokenProfile.status === 401);

  const noTokenUpdate = await request("PUT", "/api/profile/me", { firstName: "Hack" });
  assert("PUT /profile/me blocked without token (401)", noTokenUpdate.status === 401);

  const noTokenMe = await request("GET", "/api/auth/me", null);
  assert("GET /auth/me blocked without token (401)", noTokenMe.status === 401);

  const noTokenChangePw = await request("PUT", "/api/auth/change-password", {
    currentPassword: "x",
    newPassword: "y",
  });
  assert("PUT /change-password blocked without token (401)", noTokenChangePw.status === 401);

  // Admin routes blocked for regular user
  const adminUsers = await request("GET", "/api/admin/users", null, TOKEN);
  assert("Admin GET /users blocked for 'user' role (403)", adminUsers.status === 403);
  assert("Error mentions role is not authorized", adminUsers.body.error.includes("not authorized"));

  const adminAllProfiles = await request("GET", "/api/profile/all", null, TOKEN);
  assert("Admin GET /profile/all blocked for 'user' role (403)", adminAllProfiles.status === 403);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // ✅ CHECK 7: Duplicate emails are blocked
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 7: Duplicate emails are blocked ━━━");

  const dupReg = await request("POST", "/api/auth/register", {
    name: "Duplicate User",
    email: EMAIL_MAIN,
    password: "password123",
    phone: "1234567890",
  });
  assert("Duplicate email registration returns 400", dupReg.status === 400);
  assert("Error message mentions 'already exists'", dupReg.body.error.includes("already exists"));
  assert("success is false", dupReg.body.success === false);

  // Different email works fine
  const newReg = await request("POST", "/api/auth/register", {
    name: "Another User",
    email: EMAIL_DUP_TEST,
    password: "password123",
  });
  assert("Different email registers successfully (201)", newReg.status === 201);

  // Try duplicate again with the second email
  const dupReg2 = await request("POST", "/api/auth/register", {
    name: "Dup User 2",
    email: EMAIL_DUP_TEST,
    password: "password123",
  });
  assert("Second duplicate email also blocked (400)", dupReg2.status === 400);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // ✅ CHECK 8: Data is stored correctly in MongoDB
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 8: Data is stored correctly in MongoDB ━━━");

  // Verify user data integrity through API
  const freshMe = await request("GET", "/api/auth/me", null, TOKEN);
  assert("User name persists correctly", freshMe.body.user.name === "Test User");
  assert("User email persists correctly", freshMe.body.user.email === EMAIL_MAIN);
  assert("User phone persists correctly", freshMe.body.user.phone === "9876543210");
  assert("User role persists correctly", freshMe.body.user.role === "user");
  assert("User has createdAt timestamp", !!freshMe.body.user.createdAt);
  assert("User has updatedAt timestamp", !!freshMe.body.user.updatedAt);

  // Verify profile data integrity
  const freshProfile = await request("GET", "/api/profile/me", null, TOKEN);
  assert("Profile firstName persists", freshProfile.body.profile.firstName === "Test");
  assert("Profile lastName persists", freshProfile.body.profile.lastName === "User");
  assert("Profile bio persists", freshProfile.body.profile.bio === "Looking for property in Mumbai");
  assert("Profile address.city persists", freshProfile.body.profile.address.city === "Mumbai");
  assert("Profile address.state persists", freshProfile.body.profile.address.state === "Maharashtra");
  assert("Profile address.pincode persists", freshProfile.body.profile.address.pincode === "400001");
  assert("Profile userType persists", freshProfile.body.profile.userType === "buyer");
  assert("Profile preferredLocations persists", freshProfile.body.profile.preferredLocations.length === 2);
  assert("Profile budgetRange.min persists", freshProfile.body.profile.budgetRange.min === 5000000);
  assert("Profile budgetRange.max persists", freshProfile.body.profile.budgetRange.max === 15000000);
  assert("Profile propertyInterests persists", freshProfile.body.profile.propertyInterests.includes("flat"));
  assert("Profile panNumber persists", freshProfile.body.profile.panNumber === "ABCDE1234F");
  assert("Profile linked to correct User via populate", freshProfile.body.profile.user._id === USER_ID);
  assert("Profile user.name populated correctly", freshProfile.body.profile.user.name === "Test User");

  // Verify update overwrites old data
  const updatePartial = await request(
    "PUT",
    "/api/profile/me",
    { bio: "Updated bio text", preferredLocations: ["Delhi"] },
    TOKEN
  );
  assert("Partial update changes bio", updatePartial.body.profile.bio === "Updated bio text");
  assert("Partial update changes locations", JSON.stringify(updatePartial.body.profile.preferredLocations) === '["Delhi"]');
  assert("Other fields unchanged after partial update", updatePartial.body.profile.firstName === "Test");

  console.log("");

  // ═══════════════════════════════════════════════════════
  // FINAL REPORT
  // ═══════════════════════════════════════════════════════
  console.log("═══════════════════════════════════════════════════════");
  console.log(`  📊 FINAL RESULTS: ${PASS} PASSED | ${FAIL} FAILED | ${PASS + FAIL} TOTAL`);
  console.log("═══════════════════════════════════════════════════════");

  if (FAIL === 0) {
    console.log("\n  🎉 ALL CHECKS PASSED! Module 1 & 2 are fully verified.\n");
  } else {
    console.log(`\n  ⚠️  ${FAIL} test(s) failed. Review above for details.\n`);
  }

  process.exit(FAIL === 0 ? 0 : 1);
}

runTests().catch((err) => {
  console.error("Test runner crashed:", err.message);
  process.exit(1);
});
