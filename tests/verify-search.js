/**
 * Module 5: Search & Discovery Engine — Verification
 * Tests: Text Search, Filters, Sorting, Pagination, Featured, Recent, Similar
 *
 * Run: node tests/verify-search.js
 */

const http = require("http");

const BASE = "http://localhost:3000";
const TS = Date.now();
let TOKEN = "";
let PROP_ID_1 = "";
let PROP_ID_2 = "";
let PROP_ID_3 = "";
let PASS = 0;
let FAIL = 0;

// ─── HTTP helper ────────────────────────────────────────────────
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
      res.on("data", (c) => (data += c));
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

function assert(label, condition) {
  if (condition) { console.log(`   ✅ ${label}`); PASS++; }
  else { console.log(`   ❌ ${label}`); FAIL++; }
}

// ─── Sample properties ──────────────────────────────────────────
const BASE_PROP = {
  description: "Spacious and well-maintained property with all modern amenities nearby",
  area: 1000, areaUnit: "sqft",
  address: "Test Address",
  state: "Bihar",
  pincode: "846001",
  bathrooms: 1, balconies: 1,
};

async function runTests() {
  console.log("═══════════════════════════════════════════════════════════");
  console.log("  🔍 MODULE 5: SEARCH & DISCOVERY — COMPREHENSIVE VERIFICATION");
  console.log("═══════════════════════════════════════════════════════════\n");

  // ── SETUP ──
  console.log("━━━ SETUP: Seed test data ━━━");

  const reg = await request("POST", "/api/auth/register", {
    name: "Search Tester", email: `search_${TS}@test.com`, password: "pass123", phone: "9876543210",
  });
  TOKEN = reg.body.token;
  assert("Test user registered", reg.status === 201);

  // Property 1: 2BHK Flat, Sale, Darbhanga, ₹35L
  const p1 = await request("POST", "/api/properties", {
    ...BASE_PROP,
    title: "Beautiful 2 BHK Sea View Flat in Darbhanga",
    propertyType: "flat", listingType: "sale",
    price: 3500000, bedrooms: 2, city: "Darbhanga",
    furnishing: "semi-furnished",
    amenities: ["parking", "gym", "pool"],
  }, TOKEN);
  PROP_ID_1 = p1.body.property._id;
  assert("Property 1 (Flat, Sale, Darbhanga) created", p1.status === 201);

  // Property 2: 3BHK House, Sale, Darbhanga, ₹60L
  const p2 = await request("POST", "/api/properties", {
    ...BASE_PROP,
    title: "Luxury 3 BHK House with Garden in Darbhanga",
    propertyType: "house", listingType: "sale",
    price: 6000000, bedrooms: 3, city: "Darbhanga",
    furnishing: "fully-furnished",
    amenities: ["parking", "garden", "security"],
  }, TOKEN);
  PROP_ID_2 = p2.body.property._id;
  assert("Property 2 (House, Sale, Darbhanga) created", p2.status === 201);

  // Property 3: Commercial Shop, Rent, Patna, ₹25K/mo — Featured
  const p3 = await request("POST", "/api/properties", {
    ...BASE_PROP,
    title: "Prime Commercial Shop Space for Rent in Patna Market",
    propertyType: "commercial", listingType: "rent",
    price: 25000, bedrooms: 0, city: "Patna",
    furnishing: "unfurnished",
    amenities: ["parking", "cctv"],
    isFeatured: true,
  }, TOKEN);
  PROP_ID_3 = p3.body.property._id;
  assert("Property 3 (Commercial, Rent, Patna, Featured) created", p3.status === 201);

  // Property 4: 4BHK Flat, Sale, Mumbai, ₹2Cr
  const p4 = await request("POST", "/api/properties", {
    ...BASE_PROP,
    title: "Premium 4 BHK Penthouse in Mumbai Bandra West",
    propertyType: "flat", listingType: "sale",
    price: 20000000, bedrooms: 4, city: "Mumbai",
    state: "Maharashtra", pincode: "400050",
    furnishing: "fully-furnished",
  }, TOKEN);
  assert("Property 4 (Flat, Mumbai, 4BHK) created", p4.status === 201);

  // Property 5: Land, Sale, Darbhanga, ₹8L
  const p5 = await request("POST", "/api/properties", {
    ...BASE_PROP,
    title: "Agricultural Land Sale Near Darbhanga Ring Road",
    propertyType: "land", listingType: "sale",
    price: 800000, bedrooms: 0, city: "Darbhanga",
  }, TOKEN);
  assert("Property 5 (Land, Darbhanga) created", p5.status === 201);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 1: Basic Search Endpoint
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 1: Basic Search Endpoint ━━━");

  const allSearch = await request("GET", "/api/properties/search");
  assert("GET /search returns 200", allSearch.status === 200);
  assert("Returns success true", allSearch.body.success === true);
  assert("Has properties array", Array.isArray(allSearch.body.properties));
  assert("Has count", typeof allSearch.body.count === "number");
  assert("Has total", typeof allSearch.body.total === "number");
  assert("Has page", typeof allSearch.body.page === "number");
  assert("Has totalPages", typeof allSearch.body.totalPages === "number");
  assert("Has hasNextPage", typeof allSearch.body.hasNextPage === "boolean");
  assert("Has hasPrevPage", typeof allSearch.body.hasPrevPage === "boolean");
  assert("hasPrevPage is false on page 1", allSearch.body.hasPrevPage === false);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 2: Text Search (the big one)
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 2: Full-Text Search ━━━");

  // Search for "Darbhanga"
  const searchDarbhanga = await request("GET", "/api/properties/search?q=Darbhanga");
  assert("Search 'Darbhanga' returns 200", searchDarbhanga.status === 200);
  assert("Search 'Darbhanga' returns results", searchDarbhanga.body.count >= 1);
  assert("Query is reflected in response", searchDarbhanga.body.query === "Darbhanga");

  // Search for "2 BHK"
  const search2bhk = await request("GET", "/api/properties/search?q=2+BHK");
  assert("Search '2 BHK' returns results", search2bhk.body.count >= 1);

  // Search for "Commercial Shop"
  const searchShop = await request("GET", "/api/properties/search?q=Commercial+Shop");
  assert("Search 'Commercial Shop' returns results", searchShop.body.count >= 1);

  // Search for "Agricultural Land"
  const searchLand = await request("GET", "/api/properties/search?q=Agricultural+Land");
  assert("Search 'Agricultural Land' returns results", searchLand.body.count >= 1);

  // Search for "Sea View"
  const searchSea = await request("GET", "/api/properties/search?q=Sea+View");
  assert("Search 'Sea View' returns results", searchSea.body.count >= 1);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 3: Filter by Property Type
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 3: Filter by Property Type ━━━");

  const filterFlat = await request("GET", "/api/properties/search?propertyType=flat");
  assert("Filter propertyType=flat works", filterFlat.body.properties.every((p) => p.propertyType === "flat"));
  assert("propertyType filter has results", filterFlat.body.count >= 1);

  const filterHouse = await request("GET", "/api/properties/search?propertyType=house");
  assert("Filter propertyType=house works", filterHouse.body.properties.every((p) => p.propertyType === "house"));

  const filterCommercial = await request("GET", "/api/properties/search?propertyType=commercial");
  assert("Filter propertyType=commercial works", filterCommercial.body.properties.every((p) => p.propertyType === "commercial"));

  const filterLand = await request("GET", "/api/properties/search?propertyType=land");
  assert("Filter propertyType=land works", filterLand.body.properties.every((p) => p.propertyType === "land"));

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 4: Filter by Listing Type
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 4: Filter by Listing Type ━━━");

  const filterSale = await request("GET", "/api/properties/search?listingType=sale");
  assert("Filter listingType=sale works", filterSale.body.properties.every((p) => p.listingType === "sale"));

  const filterRent = await request("GET", "/api/properties/search?listingType=rent");
  assert("Filter listingType=rent works", filterRent.body.properties.every((p) => p.listingType === "rent"));

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 5: Filter by City
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 5: Filter by City ━━━");

  const filterCity = await request("GET", "/api/properties/search?city=Darbhanga");
  assert("Filter city=Darbhanga works", filterCity.body.count >= 3);
  assert("All results are in Darbhanga", filterCity.body.properties.every((p) =>
    p.city.toLowerCase().includes("darbhanga")
  ));

  // Case insensitive city search
  const filterCityLower = await request("GET", "/api/properties/search?city=darbhanga");
  assert("City filter is case-insensitive", filterCityLower.body.count >= 1);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 6: Price Range Filter
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 6: Price Range Filter ━━━");

  // Properties under ₹40L
  const filterUnder40L = await request("GET", "/api/properties/search?maxPrice=4000000");
  assert("maxPrice=4000000 filter works", filterUnder40L.body.properties.every((p) => p.price <= 4000000));

  // Properties between ₹30L and ₹70L
  const filterRange = await request("GET", "/api/properties/search?minPrice=3000000&maxPrice=7000000");
  assert("Price range [30L-70L] works", filterRange.body.properties.every((p) => p.price >= 3000000 && p.price <= 7000000));

  // The buyer scenario: "2BHK flat for sale in Darbhanga under ₹40L"
  const buyerScenario = await request("GET", "/api/properties/search?q=2+BHK&propertyType=flat&listingType=sale&city=Darbhanga&maxPrice=4000000");
  assert("Buyer scenario: 2BHK flat sale Darbhanga <40L returns results", buyerScenario.body.count >= 1);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 7: Bedrooms Filter
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 7: Bedrooms Filter ━━━");

  const filter2Plus = await request("GET", "/api/properties/search?minBedrooms=2");
  assert("minBedrooms=2 returns 2BHK+", filter2Plus.body.properties.every((p) => p.bedrooms >= 2));

  const filterExact3 = await request("GET", "/api/properties/search?minBedrooms=3&maxBedrooms=3");
  assert("minBedrooms=3&maxBedrooms=3 returns exactly 3BHK", filterExact3.body.properties.every((p) => p.bedrooms === 3));

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 8: Sorting
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 8: Sorting ━━━");

  const sortNewest = await request("GET", "/api/properties/search?sort=newest");
  assert("sort=newest returns 200", sortNewest.status === 200);
  const datesNewest = sortNewest.body.properties.map((p) => new Date(p.createdAt).getTime());
  assert("Newest sort is descending", datesNewest.every((v, i) => i === 0 || v <= datesNewest[i - 1]));

  const sortOldest = await request("GET", "/api/properties/search?sort=oldest");
  const datesOldest = sortOldest.body.properties.map((p) => new Date(p.createdAt).getTime());
  assert("Oldest sort is ascending", datesOldest.every((v, i) => i === 0 || v >= datesOldest[i - 1]));

  const sortPriceAsc = await request("GET", "/api/properties/search?sort=price_asc");
  const pricesAsc = sortPriceAsc.body.properties.map((p) => p.price);
  assert("price_asc sort is ascending", pricesAsc.every((v, i) => i === 0 || v >= pricesAsc[i - 1]));

  const sortPriceDesc = await request("GET", "/api/properties/search?sort=price_desc");
  const pricesDesc = sortPriceDesc.body.properties.map((p) => p.price);
  assert("price_desc sort is descending", pricesDesc.every((v, i) => i === 0 || v <= pricesDesc[i - 1]));

  const sortPopular = await request("GET", "/api/properties/search?sort=popular");
  assert("sort=popular returns 200", sortPopular.status === 200);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 9: Pagination
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 9: Pagination ━━━");

  const page1 = await request("GET", "/api/properties/search?page=1&limit=2");
  assert("Page 1 limit=2 returns max 2", page1.body.count <= 2);
  assert("page=1 correct", page1.body.page === 1);
  assert("totalPages calculated", page1.body.totalPages >= 1);
  assert("hasPrevPage false on page 1", page1.body.hasPrevPage === false);

  const page2 = await request("GET", "/api/properties/search?page=2&limit=2");
  assert("Page 2 returns results", page2.body.count >= 1);
  assert("page=2 correct", page2.body.page === 2);
  assert("hasPrevPage true on page 2", page2.body.hasPrevPage === true);
  if (page1.body.properties.length > 0 && page2.body.properties.length > 0) {
    assert("Page 2 different from page 1", page1.body.properties[0]._id !== page2.body.properties[0]._id);
  }

  // Limit capped at 50
  const bigLimit = await request("GET", "/api/properties/search?limit=999");
  assert("limit capped at 50", bigLimit.body.count <= 50);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 10: Furnishing Filter
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 10: Furnishing Filter ━━━");

  const filterFurnished = await request("GET", "/api/properties/search?furnishing=fully-furnished");
  assert("Filter fully-furnished works", filterFurnished.body.properties.every((p) => p.furnishing === "fully-furnished"));

  const filterSemiFurnished = await request("GET", "/api/properties/search?furnishing=semi-furnished");
  assert("Filter semi-furnished works", filterSemiFurnished.body.properties.every((p) => p.furnishing === "semi-furnished"));

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 11: Recent Properties
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 11: Recent Properties ━━━");

  const recent = await request("GET", "/api/properties/recent");
  assert("GET /recent returns 200", recent.status === 200);
  assert("Recent has success true", recent.body.success === true);
  assert("Recent has properties array", Array.isArray(recent.body.properties));
  assert("Recent returns properties", recent.body.count >= 1);

  // Default limit=8
  const recentDefault = await request("GET", "/api/properties/recent");
  assert("Recent respects default limit=8", recentDefault.body.count <= 8);

  // Custom limit
  const recent3 = await request("GET", "/api/properties/recent?limit=3");
  assert("Recent respects custom limit=3", recent3.body.count <= 3);

  // Recent sorted newest first
  if (recent.body.properties.length > 1) {
    const r1 = new Date(recent.body.properties[0].createdAt).getTime();
    const r2 = new Date(recent.body.properties[1].createdAt).getTime();
    assert("Recent is sorted newest first", r1 >= r2);
  } else {
    assert("Recent is sorted newest first (single result)", true);
  }

  // Filter recent by type
  const recentFlats = await request("GET", "/api/properties/recent?propertyType=flat");
  assert("Recent can filter by propertyType", recentFlats.body.properties.every((p) => p.propertyType === "flat"));

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 12: Featured Properties
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 12: Featured Properties ━━━");

  const featured = await request("GET", "/api/properties/featured");
  assert("GET /featured returns 200", featured.status === 200);
  assert("Featured has properties array", Array.isArray(featured.body.properties));
  assert("Featured returns only isFeatured=true", featured.body.properties.every((p) => p.isFeatured === true));
  assert("Property 3 (commercial) is in featured", featured.body.properties.some((p) => p._id === PROP_ID_3));
  assert("Non-featured properties not in list", !featured.body.properties.some((p) => p._id === PROP_ID_1));

  // Mark Property 1 as featured and verify
  await request("PUT", `/api/properties/${PROP_ID_1}`, { isFeatured: true }, TOKEN);
  const featured2 = await request("GET", "/api/properties/featured");
  assert("After marking, Property 1 appears in featured", featured2.body.properties.some((p) => p._id === PROP_ID_1));

  // Default limit=6
  const featuredDefault = await request("GET", "/api/properties/featured");
  assert("Featured respects default limit=6", featuredDefault.body.count <= 6);

  // Unmark it
  await request("PUT", `/api/properties/${PROP_ID_1}`, { isFeatured: false }, TOKEN);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 13: Similar Properties
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 13: Similar Properties ━━━");

  const similar = await request("GET", `/api/properties/${PROP_ID_1}/similar`);
  assert("GET /:id/similar returns 200", similar.status === 200);
  assert("Similar has success true", similar.body.success === true);
  assert("Similar has properties array", Array.isArray(similar.body.properties));
  assert("Similar has basedOn field", !!similar.body.basedOn);
  assert("basedOn has propertyType", !!similar.body.basedOn.propertyType);
  assert("basedOn has city", !!similar.body.basedOn.city);
  assert("basedOn has price", !!similar.body.basedOn.price);

  // The returned properties should be different from the base property
  assert("Similar does not include base property", !similar.body.properties.some((p) => p._id === PROP_ID_1));

  // Non-existent property
  const similarBad = await request("GET", "/api/properties/aaaaaaaaaaaaaaaaaaaaaaaa/similar");
  assert("Similar with invalid ID returns 404", similarBad.status === 404);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // CHECK 14: isFeatured & Furnishing in Property Details
  // ═══════════════════════════════════════════════════════
  console.log("━━━ CHECK 14: New Fields in Property Details ━━━");

  const detail = await request("GET", `/api/properties/${PROP_ID_1}`);
  assert("Property detail has isFeatured field", detail.body.property.isFeatured !== undefined);
  assert("Property detail has views field", typeof detail.body.property.views === "number");
  assert("Property detail has furnishing field", !!detail.body.property.furnishing);
  assert("Property detail has amenities array", Array.isArray(detail.body.property.amenities));
  assert("Amenities saved correctly", detail.body.property.amenities.length === 3);
  assert("furnishing = semi-furnished", detail.body.property.furnishing === "semi-furnished");

  const detail3 = await request("GET", `/api/properties/${PROP_ID_3}`);
  assert("Property 3 isFeatured=true saved", detail3.body.property.isFeatured === true);

  console.log("");

  // ═══════════════════════════════════════════════════════
  // FINAL REPORT
  // ═══════════════════════════════════════════════════════
  console.log("═══════════════════════════════════════════════════════════");
  console.log(`  📊 FINAL RESULTS: ${PASS} PASSED | ${FAIL} FAILED | ${PASS + FAIL} TOTAL`);
  console.log("═══════════════════════════════════════════════════════════");

  if (FAIL === 0) {
    console.log("\n  🎉 ALL CHECKS PASSED! Module 5 (Search & Discovery) verified.\n");
  } else {
    console.log(`\n  ⚠️  ${FAIL} test(s) failed. Review above for details.\n`);
  }

  process.exit(FAIL === 0 ? 0 : 1);
}

runTests().catch((err) => {
  console.error("Test runner crashed:", err.message);
  process.exit(1);
});
