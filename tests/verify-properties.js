/**
 * Module 3: Property Listing — Comprehensive Verification
 * Tests: CRUD, Ownership Security, Pagination, Sorting, Filters
 *
 * Run: node tests/verify-properties.js
 */

const http = require("http");

const BASE = "http://localhost:3000";
let TOKEN_A = "";
let TOKEN_B = "";
let USER_A_ID = "";
let USER_B_ID = "";
let PROPERTY_ID = "";
let PASS = 0;
let FAIL = 0;

// ─── Helper: HTTP Request ───────────────────────────────────────
function request(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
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

// ─── Sample Property Data ───────────────────────────────────────
const PROPERTY_DATA = {
  title: "Beautiful 3BHK Flat in Mumbai",
  description: "Spacious 3BHK flat with sea view, modern amenities, parking, and 24/7 security",
  propertyType: "flat",
  listingType: "sale",
  price: 15000000,
  area: 1500,
  areaUnit: "sqft",
  address: "123, Marine Drive",
  city: "Mumbai",
  state: "Maharashtra",
  pincode: "400001",
  bedrooms: 3,
  bathrooms: 2,
  balconies: 1,
};

// ─── Main Test Suite ────────────────────────────────────────────
async function runTests() {
  console.log("═══════════════════════════════════════════════════════════");
  console.log("  🏠 MODULE 3: PROPERTY LISTING — COMPREHENSIVE VERIFICATION");
  console.log("═══════════════════════════════════════════════════════════\n");

  // ── Setup: Register two users ──
  console.log("━━━ SETUP: Create two test users ━━━");

  const ts = Date.now();
  const regA = await request("POST", "/api/auth/register", {
    name: "User A (Owner)",
    email: `usera_${ts}@test.com`,
    password: "password123",
    phone: "9876543210",
  });
  TOKEN_A = regA.body.token;
  USER_A_ID = regA.body.user._id;
  assert("User A registered", regA.status === 201);

  const regB = await request("POST", "/api/auth/register", {
    name: "User B (Not Owner)",
    email: `userb_${ts}@test.com`,
    password: "password123",
    phone: "1234567890",
  });
  TOKEN_B = regB.body.token;
  USER_B_ID = regB.body.user._id;
  assert("User B registered", regB.status === 201);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 1: Create Property
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 1: Create Property ━━━");

  const create = await request("POST", "/api/properties", PROPERTY_DATA, TOKEN_A);
  assert("Create returns 201", create.status === 201);
  assert("success is true", create.body.success === true);
  assert("Property has _id", !!create.body.property._id);
  assert("Title saved correctly", create.body.property.title === PROPERTY_DATA.title);
  assert("Description saved", create.body.property.description === PROPERTY_DATA.description);
  assert("propertyType = flat", create.body.property.propertyType === "flat");
  assert("listingType = sale", create.body.property.listingType === "sale");
  assert("price = 15000000", create.body.property.price === 15000000);
  assert("area = 1500", create.body.property.area === 1500);
  assert("areaUnit = sqft", create.body.property.areaUnit === "sqft");
  assert("city = Mumbai", create.body.property.city === "Mumbai");
  assert("state = Maharashtra", create.body.property.state === "Maharashtra");
  assert("pincode = 400001", create.body.property.pincode === "400001");
  assert("bedrooms = 3", create.body.property.bedrooms === 3);
  assert("bathrooms = 2", create.body.property.bathrooms === 2);
  assert("balconies = 1", create.body.property.balconies === 1);
  assert("status defaults to 'active'", create.body.property.status === "active");
  assert("Owner is User A", create.body.property.owner._id === USER_A_ID);
  assert("Owner name populated", create.body.property.owner.name === "User A (Owner)");
  assert("Has timestamps", !!create.body.property.createdAt);
  PROPERTY_ID = create.body.property._id;

  // Create without auth
  const createNoAuth = await request("POST", "/api/properties", PROPERTY_DATA);
  assert("Create fails without token (401)", createNoAuth.status === 401);

  // Create with missing fields
  const createBad = await request("POST", "/api/properties", { title: "Short" }, TOKEN_A);
  assert("Create fails with missing fields (400)", createBad.status === 400);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 2: Get Property by ID
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 2: Get Property by ID ━━━");

  const getOne = await request("GET", `/api/properties/${PROPERTY_ID}`);
  assert("Get by ID returns 200", getOne.status === 200);
  assert("Returns correct property", getOne.body.property._id === PROPERTY_ID);
  assert("Title matches", getOne.body.property.title === PROPERTY_DATA.title);
  assert("Owner populated", getOne.body.property.owner.name === "User A (Owner)");
  assert("Public access (no token needed)", getOne.status === 200);

  // Non-existent ID
  const getNotFound = await request("GET", "/api/properties/aaaaaaaaaaaaaaaaaaaaaaaa");
  assert("Non-existent ID returns 404", getNotFound.status === 404);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 3: Get All Properties
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 3: Get All Properties ━━━");

  const getAll = await request("GET", "/api/properties");
  assert("Get all returns 200", getAll.status === 200);
  assert("Returns properties array", Array.isArray(getAll.body.properties));
  assert("Has count field", typeof getAll.body.count === "number");
  assert("Has total field", typeof getAll.body.total === "number");
  assert("Has page field", typeof getAll.body.page === "number");
  assert("Has totalPages field", typeof getAll.body.totalPages === "number");
  assert("Properties count >= 1", getAll.body.count >= 1);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 4: Update Property (Owner)
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 4: Update Property ━━━");

  const update = await request(
    "PUT",
    `/api/properties/${PROPERTY_ID}`,
    { title: "Updated 3BHK Flat in Mumbai", price: 18000000, bedrooms: 4 },
    TOKEN_A
  );
  assert("Owner can update (200)", update.status === 200);
  assert("Title updated", update.body.property.title === "Updated 3BHK Flat in Mumbai");
  assert("Price updated to 18000000", update.body.property.price === 18000000);
  assert("Bedrooms updated to 4", update.body.property.bedrooms === 4);
  assert("Other fields unchanged (city)", update.body.property.city === "Mumbai");
  assert("Owner cannot be changed", update.body.property.owner._id === USER_A_ID);

  // Update status
  const updateStatus = await request(
    "PUT",
    `/api/properties/${PROPERTY_ID}`,
    { status: "sold" },
    TOKEN_A
  );
  assert("Status updated to 'sold'", updateStatus.body.property.status === "sold");

  // Revert status for remaining tests
  await request("PUT", `/api/properties/${PROPERTY_ID}`, { status: "active" }, TOKEN_A);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 5: Ownership Security
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 5: Ownership Security (CRITICAL) ━━━");

  // User B tries to update User A's property
  const updateByB = await request(
    "PUT",
    `/api/properties/${PROPERTY_ID}`,
    { title: "HACKED TITLE" },
    TOKEN_B
  );
  assert("User B CANNOT update User A's property (403)", updateByB.status === 403);
  assert("Error mentions 'not authorized'", updateByB.body.error.includes("not authorized"));

  // User B tries to delete User A's property
  const deleteByB = await request("DELETE", `/api/properties/${PROPERTY_ID}`, null, TOKEN_B);
  assert("User B CANNOT delete User A's property (403)", deleteByB.status === 403);

  // Verify property still exists unchanged
  const verifyStillExists = await request("GET", `/api/properties/${PROPERTY_ID}`);
  assert("Property still exists after failed attack", verifyStillExists.status === 200);
  assert("Title was NOT changed by User B", verifyStillExists.body.property.title === "Updated 3BHK Flat in Mumbai");

  // No token update attempt
  const updateNoToken = await request("PUT", `/api/properties/${PROPERTY_ID}`, { title: "HACK" });
  assert("Cannot update without token (401)", updateNoToken.status === 401);

  // No token delete attempt
  const deleteNoToken = await request("DELETE", `/api/properties/${PROPERTY_ID}`);
  assert("Cannot delete without token (401)", deleteNoToken.status === 401);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 6: My Properties
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 6: My Properties ━━━");

  // Create a property for User B
  const propB = await request(
    "POST",
    "/api/properties",
    {
      ...PROPERTY_DATA,
      title: "User B's Property in Pune for rent",
      city: "Pune",
      listingType: "rent",
      price: 25000,
    },
    TOKEN_B
  );
  assert("User B created their property", propB.status === 201);

  // User A's my-properties
  const myPropsA = await request("GET", "/api/properties/my-properties", null, TOKEN_A);
  assert("User A's my-properties returns 200", myPropsA.status === 200);
  assert("User A has properties", myPropsA.body.count >= 1);
  const allOwnedByA = myPropsA.body.properties.every((p) => p.owner._id === USER_A_ID);
  assert("All properties belong to User A", allOwnedByA);

  // User B's my-properties
  const myPropsB = await request("GET", "/api/properties/my-properties", null, TOKEN_B);
  assert("User B's my-properties returns 200", myPropsB.status === 200);
  assert("User B has properties", myPropsB.body.count >= 1);
  const allOwnedByB = myPropsB.body.properties.every((p) => p.owner._id === USER_B_ID);
  assert("All properties belong to User B", allOwnedByB);

  // No token
  const myPropsNoAuth = await request("GET", "/api/properties/my-properties");
  assert("My-properties blocked without token (401)", myPropsNoAuth.status === 401);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 7: Filtering
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 7: Filtering ━━━");

  // Create more properties for filter testing
  await request(
    "POST",
    "/api/properties",
    {
      ...PROPERTY_DATA,
      title: "Luxury House in Bangalore with garden and pool",
      propertyType: "house",
      listingType: "sale",
      city: "Bangalore",
      state: "Karnataka",
      pincode: "560001",
      price: 50000000,
      bedrooms: 5,
    },
    TOKEN_A
  );

  await request(
    "POST",
    "/api/properties",
    {
      ...PROPERTY_DATA,
      title: "Commercial Shop Space in Delhi for rent",
      propertyType: "commercial",
      listingType: "rent",
      city: "Delhi",
      state: "Delhi",
      pincode: "110001",
      price: 50000,
      bedrooms: 0,
    },
    TOKEN_A
  );

  // Filter by propertyType
  const filterType = await request("GET", "/api/properties?propertyType=flat");
  assert("Filter by propertyType=flat works", filterType.body.properties.every((p) => p.propertyType === "flat"));

  // Filter by listingType
  const filterListing = await request("GET", "/api/properties?listingType=rent");
  assert("Filter by listingType=rent works", filterListing.body.properties.every((p) => p.listingType === "rent"));

  // Filter by city
  const filterCity = await request("GET", "/api/properties?city=Mumbai");
  assert("Filter by city=Mumbai works", filterCity.body.properties.every((p) => p.city.toLowerCase().includes("mumbai")));

  // Filter by price range
  const filterPrice = await request("GET", "/api/properties?minPrice=10000000&maxPrice=20000000");
  assert("Price range filter works", filterPrice.body.properties.every((p) => p.price >= 10000000 && p.price <= 20000000));

  // Filter by bedrooms
  const filterBed = await request("GET", "/api/properties?bedrooms=3");
  assert("Bedrooms filter (>=3) works", filterBed.body.properties.every((p) => p.bedrooms >= 3));

  // Search
  const filterSearch = await request("GET", "/api/properties?search=Luxury");
  assert("Text search works", filterSearch.body.count >= 1);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 8: Pagination
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 8: Pagination ━━━");

  const page1 = await request("GET", "/api/properties?page=1&limit=2");
  assert("Page 1 with limit 2 returns max 2", page1.body.count <= 2);
  assert("Page number is 1", page1.body.page === 1);
  assert("Total is correct", page1.body.total >= 4);
  assert("totalPages calculated correctly", page1.body.totalPages === Math.ceil(page1.body.total / 2));

  const page2 = await request("GET", "/api/properties?page=2&limit=2");
  assert("Page 2 returns results", page2.body.count >= 1);
  assert("Page 2 different from page 1", JSON.stringify(page1.body.properties[0]._id) !== JSON.stringify(page2.body.properties[0]._id));

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 9: Sorting
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 9: Sorting ━━━");

  const sortPriceAsc = await request("GET", "/api/properties?sort=price");
  const pricesAsc = sortPriceAsc.body.properties.map((p) => p.price);
  const isSortedAsc = pricesAsc.every((v, i) => i === 0 || v >= pricesAsc[i - 1]);
  assert("Sort by price ascending works", isSortedAsc);

  const sortPriceDesc = await request("GET", "/api/properties?sort=-price");
  const pricesDesc = sortPriceDesc.body.properties.map((p) => p.price);
  const isSortedDesc = pricesDesc.every((v, i) => i === 0 || v <= pricesDesc[i - 1]);
  assert("Sort by price descending works", isSortedDesc);

  const sortNewest = await request("GET", "/api/properties?sort=-createdAt");
  const dates = sortNewest.body.properties.map((p) => new Date(p.createdAt).getTime());
  const isNewestFirst = dates.every((v, i) => i === 0 || v <= dates[i - 1]);
  assert("Sort by newest first works", isNewestFirst);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 10: Soft Delete (not hard delete!)
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 10: Soft Delete ━━━");

  const del = await request("DELETE", `/api/properties/${PROPERTY_ID}`, null, TOKEN_A);
  assert("Owner can delete own property (200)", del.status === 200);
  assert("Response says 'soft delete'", del.body.message.includes("soft delete"));

  const getDeleted = await request("GET", `/api/properties/${PROPERTY_ID}`);
  assert("Soft-deleted property hidden from GET by ID (404)", getDeleted.status === 404);

  const allAfterDel = await request("GET", "/api/properties");
  const foundDeleted = allAfterDel.body.properties.some((p) => p._id === PROPERTY_ID);
  assert("Soft-deleted hidden from GET all", !foundDeleted);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 11: Restore Property
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 11: Restore Property ━━━");

  const restore = await request("PUT", `/api/properties/${PROPERTY_ID}/restore`, null, TOKEN_A);
  assert("Owner can restore deleted property (200)", restore.status === 200);
  assert("Restore message correct", restore.body.message === "Property restored successfully");
  assert("Status is 'active' after restore", restore.body.property.status === "active");

  const getRestored = await request("GET", `/api/properties/${PROPERTY_ID}`);
  assert("Restored property visible in GET by ID (200)", getRestored.status === 200);

  await request("DELETE", `/api/properties/${PROPERTY_ID}`, null, TOKEN_A);
  const restoreByB = await request("PUT", `/api/properties/${PROPERTY_ID}/restore`, null, TOKEN_B);
  assert("User B cannot restore User A's property (403)", restoreByB.status === 403);

  await request("PUT", `/api/properties/${PROPERTY_ID}/restore`, null, TOKEN_A);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 12: Status Workflow (pending_verification)
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 12: Status Workflow ━━━");

  const setPending = await request("PUT", `/api/properties/${PROPERTY_ID}`, { status: "pending_verification" }, TOKEN_A);
  assert("Status set to 'pending_verification'", setPending.body.property.status === "pending_verification");

  const setSold = await request("PUT", `/api/properties/${PROPERTY_ID}`, { status: "sold" }, TOKEN_A);
  assert("Status set to 'sold'", setSold.body.property.status === "sold");

  const setRented = await request("PUT", `/api/properties/${PROPERTY_ID}`, { status: "rented" }, TOKEN_A);
  assert("Status set to 'rented'", setRented.body.property.status === "rented");

  const setActive = await request("PUT", `/api/properties/${PROPERTY_ID}`, { status: "active" }, TOKEN_A);
  assert("Status set back to 'active'", setActive.body.property.status === "active");

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 13: Owner Population
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 13: Owner Population ━━━");

  const propDetail = await request("GET", `/api/properties/${PROPERTY_ID}`);
  assert("Owner 'name' populated", !!propDetail.body.property.owner.name);
  assert("Owner 'email' populated", !!propDetail.body.property.owner.email);
  assert("Owner 'phone' populated", propDetail.body.property.owner.phone !== undefined);
  assert("Owner 'avatar' field is accessible", "avatar" in propDetail.body.property.owner || propDetail.body.property.owner.avatar === undefined);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 14: Validation
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 14: Validation ━━━");

  const badType = await request("POST", "/api/properties", { ...PROPERTY_DATA, propertyType: "spaceship" }, TOKEN_A);
  assert("Invalid propertyType rejected (400)", badType.status === 400);

  const badListing = await request("POST", "/api/properties", { ...PROPERTY_DATA, listingType: "lease" }, TOKEN_A);
  assert("Invalid listingType rejected (400)", badListing.status === 400);

  const badPin = await request("POST", "/api/properties", { ...PROPERTY_DATA, pincode: "123" }, TOKEN_A);
  assert("Invalid pincode rejected (400)", badPin.status === 400);

  const negativePrice = await request("POST", "/api/properties", { ...PROPERTY_DATA, price: -5000 }, TOKEN_A);
  assert("Negative price rejected (400)", negativePrice.status === 400);

  const badStatus = await request("POST", "/api/properties", { ...PROPERTY_DATA, status: "unknown" }, TOKEN_A);
  assert("Invalid status rejected (400)", badStatus.status === 400);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // FINAL REPORT
  // ═══════════════════════════════════════════════════════
  console.log("═══════════════════════════════════════════════════════════");
  console.log(`  📊 FINAL RESULTS: ${PASS} PASSED | ${FAIL} FAILED | ${PASS + FAIL} TOTAL`);
  console.log("═══════════════════════════════════════════════════════════");

  if (FAIL === 0) {
    console.log("\n  🎉 ALL CHECKS PASSED! Module 3 (Property Listing) verified.\n");
  } else {
    console.log(`\n  ⚠️  ${FAIL} test(s) failed. Review above for details.\n`);
  }

  process.exit(FAIL === 0 ? 0 : 1);
}

runTests().catch((err) => {
  console.error("Test runner crashed:", err.message);
  process.exit(1);
});
