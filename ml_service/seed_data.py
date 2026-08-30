"""
HybridGuard — Seed 2000 Property Listings into MongoDB
=======================================================
Generates 1500 legitimate + 500 fraudulent property listings
with realistic Indian real-estate data for ML training & evaluation.

Fraud types:
  - stolen_images    (100): Same images reused across different owners
  - price_manipulation (150): Prices 60-90% below market
  - duplicate         (100): Same address/coords, different owners
  - scam_description  (150): Urgency, contact info, pressure language
"""

import random
import math
import string
from datetime import datetime, timedelta
from bson import ObjectId
from pymongo import MongoClient

# ─────────────────────────────────────────────────────────────────
# MongoDB
# ─────────────────────────────────────────────────────────────────
MONGO_URI = (
    "mongodb+srv://ritik:ritik123@propertybecho.lfzmfkn.mongodb.net/"
    "real_estate_db?retryWrites=true&w=majority&appName=propertybecho"
)
DB_NAME = "real_estate_db"
COLLECTION = "properties"

# ─────────────────────────────────────────────────────────────────
# Constants
# ─────────────────────────────────────────────────────────────────
random.seed(42)

CITIES = [
    {"city": "Ghaziabad",      "state": "Uttar Pradesh",   "lat": 28.6692, "lng": 77.4538},
    {"city": "Noida",          "state": "Uttar Pradesh",   "lat": 28.5355, "lng": 77.3910},
    {"city": "Greater Noida",  "state": "Uttar Pradesh",   "lat": 28.4744, "lng": 77.5040},
    {"city": "Delhi",          "state": "Delhi",           "lat": 28.7041, "lng": 77.1025},
    {"city": "Gurugram",       "state": "Haryana",         "lat": 28.4595, "lng": 77.0266},
    {"city": "Faridabad",      "state": "Haryana",         "lat": 28.4089, "lng": 77.3178},
    {"city": "Lucknow",        "state": "Uttar Pradesh",   "lat": 26.8467, "lng": 80.9462},
    {"city": "Jaipur",         "state": "Rajasthan",       "lat": 26.9124, "lng": 75.7873},
    {"city": "Mumbai",         "state": "Maharashtra",     "lat": 19.0760, "lng": 72.8777},
    {"city": "Pune",           "state": "Maharashtra",     "lat": 18.5204, "lng": 73.8567},
    {"city": "Bangalore",      "state": "Karnataka",       "lat": 12.9716, "lng": 77.5946},
    {"city": "Hyderabad",      "state": "Telangana",       "lat": 17.3850, "lng": 78.4867},
    {"city": "Chennai",        "state": "Tamil Nadu",      "lat": 13.0827, "lng": 80.2707},
    {"city": "Kolkata",        "state": "West Bengal",     "lat": 22.5726, "lng": 88.3639},
    {"city": "Ahmedabad",      "state": "Gujarat",         "lat": 23.0225, "lng": 72.5714},
]

# Price multipliers by city tier (metro=high, tier2=medium)
CITY_TIER = {
    "Mumbai": 2.5, "Delhi": 2.0, "Bangalore": 1.8, "Gurugram": 1.7,
    "Hyderabad": 1.5, "Pune": 1.4, "Chennai": 1.3, "Kolkata": 1.2,
    "Noida": 1.3, "Ghaziabad": 1.0, "Greater Noida": 0.9,
    "Faridabad": 0.95, "Lucknow": 0.8, "Jaipur": 0.85, "Ahmedabad": 1.1,
}

PROPERTY_TYPES = ["flat", "house", "land", "commercial"]
PROPERTY_WEIGHTS = [0.50, 0.25, 0.15, 0.10]
LISTING_TYPES = ["sale", "rent"]
LISTING_WEIGHTS = [0.70, 0.30]

# ── 50 Unsplash real-estate image URLs ───────────────────────────
IMAGE_POOL = [
    "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800",
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800",
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800",
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800",
    "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800",
    "https://images.unsplash.com/photo-1600573472591-ee6981cf81d6?w=800",
    "https://images.unsplash.com/photo-1605276374104-dee2a0ed3cd6?w=800",
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800",
    "https://images.unsplash.com/photo-1523217582562-09d0def993a6?w=800",
    "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=800",
    "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=800",
    "https://images.unsplash.com/photo-1599809275671-b5942cabc7a2?w=800",
    "https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?w=800",
    "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=800",
    "https://images.unsplash.com/photo-1600585153490-76fb20a32601?w=800",
    "https://images.unsplash.com/photo-1600573472592-401b489a3cdc?w=800",
    "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?w=800",
    "https://images.unsplash.com/photo-1602941525421-8f8b81d3edbb?w=800",
    "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800",
    "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=800",
    "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800",
    "https://images.unsplash.com/photo-1600607687644-c7171b42498f?w=800",
    "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800",
    "https://images.unsplash.com/photo-1600566753151-384129cf4e3e?w=800",
    "https://images.unsplash.com/photo-1576941089067-2de3c901e126?w=800",
    "https://images.unsplash.com/photo-1600047508006-aa31e217d155?w=800",
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800",
    "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=800",
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800",
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800",
    "https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800",
    "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?w=800",
    "https://images.unsplash.com/photo-1600566752355-35792bedcfea?w=800",
    "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800",
    "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=800",
    "https://images.unsplash.com/photo-1600596368742-84cbc8d0f538?w=800",
    "https://images.unsplash.com/photo-1600573472573-5c2d1e40bb44?w=800",
    "https://images.unsplash.com/photo-1600047509358-9dc75507daeb?w=800",
    "https://images.unsplash.com/photo-1601918774946-25832a4be0d6?w=800",
    "https://images.unsplash.com/photo-1600585153920-78e6a8e74e01?w=800",
    "https://images.unsplash.com/photo-1600563438938-a9a27215b4ef?w=800",
    "https://images.unsplash.com/photo-1600596406870-3c56e3e01a60?w=800",
    "https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?w=800",
    "https://images.unsplash.com/photo-1600585152220-90363fe7e115?w=800",
    "https://images.unsplash.com/photo-1600573472550-8090b5e0745e?w=800",
    "https://images.unsplash.com/photo-1600585152915-d208bec867a1?w=800",
    "https://images.unsplash.com/photo-1600566752229-250ed79470f8?w=800",
    "https://images.unsplash.com/photo-1600047508788-786f3865b4b9?w=800",
    "https://images.unsplash.com/photo-1600607688066-890987f18a86?w=800",
    "https://images.unsplash.com/photo-1600585154363-67eb9e2e2099?w=800",
]

# 10 "stolen" images used across multiple fraud listings
STOLEN_IMAGE_SET = IMAGE_POOL[:10]

LOCALITIES = {
    "Ghaziabad": ["Indirapuram", "Vaishali", "Vasundhara", "Raj Nagar Extension", "Kaushambi", "Crossings Republik", "Pratap Vihar", "Govindpuram"],
    "Noida": ["Sector 62", "Sector 137", "Sector 75", "Sector 50", "Sector 100", "Sector 44", "Sector 18", "Sector 128"],
    "Greater Noida": ["Pari Chowk", "Alpha 1", "Alpha 2", "Beta 1", "Omega 1", "Knowledge Park", "Techzone 4", "Sector 1"],
    "Delhi": ["Dwarka", "Rohini", "Saket", "Vasant Kunj", "Janakpuri", "Pitampura", "Lajpat Nagar", "Greater Kailash"],
    "Gurugram": ["Sector 49", "Sector 56", "Sector 82A", "Golf Course Road", "Sohna Road", "MG Road", "DLF Phase 3", "Sector 67"],
    "Faridabad": ["Sector 15", "Sector 21D", "NIT 3", "Sector 86", "Surajkund", "Ballabhgarh", "Sector 37", "Green Fields Colony"],
    "Lucknow": ["Gomti Nagar", "Hazratganj", "Aliganj", "Indira Nagar", "Mahanagar", "Vikas Nagar", "Jankipuram", "Chinhat"],
    "Jaipur": ["Vaishali Nagar", "Mansarovar", "Malviya Nagar", "C-Scheme", "Tonk Road", "Jagatpura", "Pratap Nagar", "Sodala"],
    "Mumbai": ["Andheri West", "Bandra", "Powai", "Goregaon", "Thane", "Malad", "Kandivali", "Borivali"],
    "Pune": ["Wakad", "Hinjawadi", "Kothrud", "Baner", "Hadapsar", "Viman Nagar", "Kharadi", "Aundh"],
    "Bangalore": ["Whitefield", "Electronic City", "Marathahalli", "Sarjapur Road", "HSR Layout", "Koramangala", "Indiranagar", "Yelahanka"],
    "Hyderabad": ["Gachibowli", "Madhapur", "HITEC City", "Kondapur", "Banjara Hills", "Kukatpally", "Manikonda", "Miyapur"],
    "Chennai": ["Anna Nagar", "Velachery", "OMR", "Adyar", "T. Nagar", "Porur", "Thoraipakkam", "Sholinganallur"],
    "Kolkata": ["Salt Lake", "New Town", "Rajarhat", "Dum Dum", "Garia", "Jadavpur", "Ballygunge", "Howrah"],
    "Ahmedabad": ["SG Highway", "Prahlad Nagar", "Bopal", "Satellite", "Vastrapur", "Gota", "Chandkheda", "Thaltej"],
}

AMENITIES = [
    "24/7 water supply", "power backup", "covered parking", "lift", "gym",
    "swimming pool", "children's play area", "CCTV security", "gated community",
    "modular kitchen", "marble flooring", "vitrified tiles", "balcony",
    "servant quarter", "garden", "terrace", "rooftop access", "intercom",
    "fire safety", "rainwater harvesting", "solar panels", "club house",
    "jogging track", "badminton court", "indoor games room", "party hall",
    "visitor parking", "EV charging", "piped gas", "vastu compliant",
]

FURNISHING = ["unfurnished", "semi-furnished", "fully-furnished"]

PINCODES = {
    "Ghaziabad": ["201014", "201010", "201012", "201005", "201001"],
    "Noida": ["201301", "201304", "201305", "201303", "201306"],
    "Greater Noida": ["201310", "201308", "201312", "201306", "201009"],
    "Delhi": ["110075", "110085", "110017", "110070", "110058"],
    "Gurugram": ["122001", "122018", "122002", "122009", "122011"],
    "Faridabad": ["121001", "121002", "121003", "121004", "121005"],
    "Lucknow": ["226010", "226001", "226024", "226020", "226016"],
    "Jaipur": ["302021", "302020", "302017", "302001", "302015"],
    "Mumbai": ["400053", "400050", "400076", "400062", "400601"],
    "Pune": ["411057", "411033", "411038", "411045", "411028"],
    "Bangalore": ["560066", "560100", "560037", "560102", "560034"],
    "Hyderabad": ["500032", "500081", "500084", "500033", "500038"],
    "Chennai": ["600040", "600042", "600097", "600020", "600017"],
    "Kolkata": ["700091", "700156", "700136", "700028", "700075"],
    "Ahmedabad": ["380054", "380015", "380058", "380015", "380054"],
}

SOCIETY_NAMES = [
    "Gaur City", "ATS Pristine", "Supertech Capetown", "Mahagun Moderne",
    "Prateek Grand City", "Amrapali Sapphire", "Jaypee Greens", "Ace City",
    "Paramount Emotions", "Skytech Matrott", "Gulshan Homz", "CRC Sublimis",
    "Civitech Stadia", "The 3C Lotus", "Nirala Aspire", "Saya Gold Avenue",
    "Stellar One", "Assotech Windsor", "Galaxy Royale", "Apex Athena",
    "DLF The Ultima", "Godrej Summit", "Prestige Lakeside", "Sobha Dream Acres",
    "Brigade Gateway", "Hiranandani Gardens", "Lodha Bellezza", "Rustomjee Urbania",
    "Kalpataru Radiance", "Shapoorji Pallonji Joyville",
]


# ─────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────

def random_coord(base_lat, base_lng, radius_km=10):
    """Random coordinate within radius_km of base."""
    lat_offset = random.uniform(-radius_km, radius_km) / 111.0
    lng_offset = random.uniform(-radius_km, radius_km) / (111.0 * math.cos(math.radians(base_lat)))
    return round(base_lat + lat_offset, 6), round(base_lng + lng_offset, 6)


def random_images(count=None):
    """Pick random images from the pool."""
    if count is None:
        count = random.randint(3, 8)
    selected = random.sample(IMAGE_POOL, min(count, len(IMAGE_POOL)))
    return [{"url": url, "publicId": f"seed/{ObjectId()}"} for url in selected]


def realistic_price(property_type, listing_type, area_sqft, city):
    """Generate a realistic price based on type, area, and city tier."""
    tier = CITY_TIER.get(city, 1.0)

    if listing_type == "rent":
        base_per_sqft = {"flat": 20, "house": 18, "commercial": 30, "land": 5}
        price = area_sqft * base_per_sqft.get(property_type, 15) * tier
        price *= random.uniform(0.7, 1.4)
        return max(5000, round(price / 100) * 100)

    # Sale prices
    base_per_sqft = {
        "flat": random.uniform(3000, 8000),
        "house": random.uniform(3500, 9000),
        "land": random.uniform(1500, 5000),
        "commercial": random.uniform(5000, 15000),
    }
    price = area_sqft * base_per_sqft.get(property_type, 4000) * tier
    price *= random.uniform(0.8, 1.3)
    return max(100000, round(price / 10000) * 10000)


def gen_description_legit(prop_type, bedrooms, bathrooms, area, city, locality, amenities_list):
    """Generate a realistic 50-300 word property description."""
    bhk = f"{bedrooms} BHK " if prop_type in ("flat", "house") and bedrooms > 0 else ""
    type_name = {"flat": "apartment", "house": "independent house", "land": "plot", "commercial": "commercial space"}[prop_type]

    intros = [
        f"Beautiful {bhk}{type_name} available in {locality}, {city}.",
        f"Well-maintained {bhk}{type_name} located in the heart of {locality}, {city}.",
        f"Spacious {bhk}{type_name} in premium society in {locality}, {city}.",
        f"Excellent {bhk}{type_name} with modern amenities in {locality}.",
        f"Premium {bhk}{type_name} in a gated community in {locality}, {city}.",
        f"Newly constructed {bhk}{type_name} in {locality}, {city}.",
        f"Ready to move {bhk}{type_name} at prime location in {locality}.",
    ]

    details = []
    if prop_type in ("flat", "house"):
        details.extend([
            f"The property has {bedrooms} bedrooms and {bathrooms} bathrooms with a total area of {area} sqft.",
            f"Spread across {area} sqft with well-ventilated rooms and ample natural light.",
            f"Each bedroom has attached bathroom with premium fittings. Total carpet area is {area} sqft.",
        ])
    elif prop_type == "land":
        details.extend([
            f"Total plot area of {area} sqft with clear title and all approvals.",
            f"Well-demarcated plot of {area} sqft, suitable for residential construction.",
        ])
    else:
        details.extend([
            f"Commercial space of {area} sqft ideal for office, showroom, or retail outlet.",
            f"Well-designed {area} sqft commercial space with all modern facilities.",
        ])

    nearby = [
        f"Located just 5 minutes from {random.choice(['metro station', 'bus stop', 'railway station'])}.",
        f"Close to reputed schools, hospitals, and shopping malls.",
        f"Excellent connectivity to {random.choice(['NH-24', 'NH-8', 'Expressway', 'Ring Road', 'Outer Ring Road'])}.",
        f"Walking distance to {random.choice(['market', 'park', 'temple', 'school', 'hospital'])}.",
    ]

    amenity_str = ", ".join(random.sample(amenities_list, min(5, len(amenities_list))))
    amenity_line = f"Amenities include {amenity_str}."

    society = random.choice(SOCIETY_NAMES) if random.random() > 0.3 else ""
    society_line = f"Part of the prestigious {society} community." if society else ""

    parts = [random.choice(intros), random.choice(details), random.choice(nearby), amenity_line]
    if society_line:
        parts.append(society_line)
    if random.random() > 0.5:
        parts.append(random.choice(nearby))
    parts.append("Contact for site visit and more details.")

    return " ".join(parts)


def gen_title_legit(prop_type, bedrooms, locality, city):
    """Generate a realistic property title."""
    bhk = f"{bedrooms} BHK " if prop_type in ("flat", "house") and bedrooms > 0 else ""
    type_names = {"flat": "Flat", "house": "Villa", "land": "Plot", "commercial": "Office Space"}
    templates = [
        f"{bhk}{type_names[prop_type]} in {locality}, {city}",
        f"Spacious {bhk}{type_names[prop_type]} near {locality}",
        f"Premium {bhk}{type_names[prop_type]} for Sale in {locality}",
        f"{bhk}{type_names[prop_type]} with Parking in {locality}",
        f"Affordable {bhk}{type_names[prop_type]} in {locality}, {city}",
        f"Beautiful {bhk}{type_names[prop_type]} in {random.choice(SOCIETY_NAMES)}",
        f"Ready to Move {bhk}{type_names[prop_type]} in {locality}",
    ]
    return random.choice(templates)


# ─────────────────────────────────────────────────────────────────
# Generate Legitimate Listings
# ─────────────────────────────────────────────────────────────────

def generate_legit_listing(owner_id):
    """Generate one legitimate property listing."""
    city_data = random.choice(CITIES)
    city = city_data["city"]
    locality = random.choice(LOCALITIES[city])
    prop_type = random.choices(PROPERTY_TYPES, weights=PROPERTY_WEIGHTS, k=1)[0]
    listing_type = random.choices(LISTING_TYPES, weights=LISTING_WEIGHTS, k=1)[0]

    area_ranges = {"flat": (500, 3500), "house": (1000, 8000), "land": (1000, 40000), "commercial": (500, 5000)}
    area = random.randint(*area_ranges[prop_type])

    bed_map = {"flat": min(max(1, area // 500), 5), "house": min(max(2, area // 800), 5), "land": 0, "commercial": 0}
    bedrooms = bed_map[prop_type]
    if bedrooms > 0:
        bedrooms = max(1, bedrooms + random.randint(-1, 1))
    bathrooms = max(1, bedrooms - random.randint(0, 1)) if bedrooms > 0 else random.randint(1, 3)

    price = realistic_price(prop_type, listing_type, area, city)
    lat, lng = random_coord(city_data["lat"], city_data["lng"])
    pincode = random.choice(PINCODES[city])
    amenities_list = random.sample(AMENITIES, random.randint(3, 10))

    title = gen_title_legit(prop_type, bedrooms, locality, city)
    description = gen_description_legit(prop_type, bedrooms, bathrooms, area, city, locality, amenities_list)

    return {
        "title": title,
        "description": description,
        "propertyType": prop_type,
        "listingType": listing_type,
        "price": price,
        "area": area,
        "areaUnit": "sqft",
        "address": f"{random.randint(1, 500)}, {locality}, {city}",
        "city": city,
        "state": city_data["state"],
        "pincode": pincode,
        "location": {"type": "Point", "coordinates": [lng, lat]},
        "bedrooms": bedrooms,
        "bathrooms": bathrooms,
        "balconies": random.randint(0, 3) if prop_type in ("flat", "house") else 0,
        "owner": owner_id,
        "images": random_images(),
        "status": "available",
        "isDeleted": False,
        "isActive": True,
        "isFeatured": random.random() < 0.05,
        "views": random.randint(0, 500),
        "furnishing": random.choice(FURNISHING) if prop_type != "land" else "unfurnished",
        "amenities": amenities_list,
        "verificationStatus": "none",
        "verificationLevel": "none",
        "verificationScore": 0,
        "createdAt": datetime.utcnow() - timedelta(days=random.randint(1, 180)),
        "updatedAt": datetime.utcnow(),
        "_fraud_label": False,
        "_fraud_type": "legitimate",
    }


# ─────────────────────────────────────────────────────────────────
# Generate Fraudulent Listings
# ─────────────────────────────────────────────────────────────────

def generate_fraud_stolen_images(owner_id, stolen_img_idx):
    """Type 1: Stolen images — reuse same images across different owners."""
    listing = generate_legit_listing(owner_id)
    # Use stolen images (1-2 from the set)
    stolen = STOLEN_IMAGE_SET[stolen_img_idx % len(STOLEN_IMAGE_SET)]
    listing["images"] = [
        {"url": stolen, "publicId": f"stolen/{ObjectId()}"},
        {"url": STOLEN_IMAGE_SET[(stolen_img_idx + 1) % len(STOLEN_IMAGE_SET)], "publicId": f"stolen/{ObjectId()}"},
    ] + random_images(random.randint(1, 3))
    listing["_fraud_label"] = True
    listing["_fraud_type"] = "stolen_images"
    return listing


def generate_fraud_price_manipulation(owner_id):
    """Type 2: Price 60-90% below market value."""
    listing = generate_legit_listing(owner_id)
    # Slash price by 60-90%
    discount = random.uniform(0.60, 0.90)
    listing["price"] = max(10000, round(listing["price"] * (1 - discount) / 1000) * 1000)
    listing["_fraud_label"] = True
    listing["_fraud_type"] = "price_manipulation"
    return listing


# Shared state for duplicate listings
_duplicate_bases = []

def generate_fraud_duplicate(owner_id, pair_index):
    """Type 3: Duplicate listing — same address/coords, different owner."""
    global _duplicate_bases

    if pair_index % 2 == 0:
        # Create the "original" listing
        base = generate_legit_listing(owner_id)
        _duplicate_bases.append(base)
        base["_fraud_label"] = True
        base["_fraud_type"] = "duplicate"
        return base
    else:
        # Create a duplicate with slightly different title but same location
        if not _duplicate_bases:
            return generate_legit_listing(owner_id)
        base = _duplicate_bases[-1]
        dup = dict(base)
        dup["_id"] = None  # will be auto-generated
        dup["owner"] = owner_id
        # Slightly modify title
        prefixes = ["Urgent - ", "Resale - ", "Best Deal - ", "Owner Direct - ", "Immediate - "]
        dup["title"] = random.choice(prefixes) + base["title"]
        # Slightly offset coordinates (within 100m)
        coords = base["location"]["coordinates"]
        dup["location"] = {
            "type": "Point",
            "coordinates": [
                round(coords[0] + random.uniform(-0.0009, 0.0009), 6),
                round(coords[1] + random.uniform(-0.0009, 0.0009), 6),
            ]
        }
        dup["images"] = list(base["images"])  # same images
        dup["createdAt"] = datetime.utcnow() - timedelta(days=random.randint(1, 30))
        dup["updatedAt"] = datetime.utcnow()
        dup["_fraud_label"] = True
        dup["_fraud_type"] = "duplicate"
        if "_id" in dup:
            del dup["_id"]
        return dup


def generate_fraud_scam_description(owner_id):
    """Type 4: Scam descriptions with urgency, contact info, pressure."""
    listing = generate_legit_listing(owner_id)

    phone = f"{random.choice(['9', '8', '7'])}{random.randint(100000000, 999999999)}"

    scam_titles = [
        "URGENT SALE!!! BEST DEAL GUARANTEED!!!",
        "HURRY!!! LIMITED TIME OFFER DON'T MISS!!!",
        f"CALL NOW {phone} CHEAPEST FLAT EVER!!!",
        "ACT FAST!!! BELOW MARKET RATE!!! ONLY 2 LEFT!!!",
        "GUARANTEED RETURNS!!! INVESTMENT OPPORTUNITY!!!",
        "DISTRESS SALE!! HALF PRICE!! CALL NOW!!",
        "OWNER LEAVING COUNTRY - THROWAWAY PRICE!!!",
        f"WHATSAPP {phone} FOR SECRET DEAL!!!",
        "ONCE IN LIFETIME!! 50% OFF MARKET RATE!!!",
        "URGENT!! NO BROKER!! DIRECT DEAL!!",
    ]

    scam_descriptions_short = [
        "Best deal call now",
        "Urgent sale whatsapp me",
        f"Contact {phone}",
        "Cheap flat act fast",
        "Half price guaranteed returns",
    ]

    scam_descriptions_long = [
        f"URGENT SALE! This property is available at throwaway price. Owner leaving country. Call now on WhatsApp {phone} for best deal. Limited time offer, act fast! Don't miss this once in a lifetime opportunity. Guaranteed 200% returns on investment. Below market rate. First come first served. No brokers please, direct deal only!",
        f"HURRY UP! Only 2 units left in this prime location. Contact me directly on telegram @deals4u or whatsapp {phone}. Special discount for today only. Guaranteed appreciation. Cheapest deal in entire city. Pay advance to book. Won't find better price anywhere!",
        f"Below market rate! Guaranteed 20% rental returns. This property won't last long. Only serious buyers contact on personal number {phone}. Cash buyers preferred. Advance payment gets extra 10% discount. Western union or direct transfer accepted. Don't wait, act now or regret later!",
        f"Distress sale by NRI owner! Premium flat at half price. Direct deal, no broker fees. WhatsApp me at {phone}. Cash preferred, same day registration. All documents ready. First person to pay advance gets the deal. Limited period offer, don't miss!",
        f"SECRET CLEARANCE SALE! Developer offloading unsold inventory at 40% below market. Not advertised anywhere else. DM me on telegram for exclusive details. Guaranteed clear title and immediate possession. Pay advance ₹50,000 to reserve. Call {phone} NOW!",
    ]

    if random.random() < 0.3:
        listing["description"] = random.choice(scam_descriptions_short)
    else:
        listing["description"] = random.choice(scam_descriptions_long)

    listing["title"] = random.choice(scam_titles)
    # Optionally slash the price too
    if random.random() < 0.4:
        listing["price"] = max(10000, round(listing["price"] * random.uniform(0.1, 0.4) / 1000) * 1000)

    listing["_fraud_label"] = True
    listing["_fraud_type"] = "scam_description"
    return listing


# ─────────────────────────────────────────────────────────────────
# Main Seeding Function
# ─────────────────────────────────────────────────────────────────

def seed_database():
    print("=" * 60)
    print("  HybridGuard — Seeding 2000 Property Listings")
    print("=" * 60)

    # Create 200 unique owner IDs
    owner_ids = [ObjectId() for _ in range(200)]
    print(f"Created {len(owner_ids)} unique owner IDs")

    # Separate pools for legit and fraud owners
    legit_owners = owner_ids[:150]   # 150 owners for legit properties
    fraud_owners = owner_ids[150:]   # 50 owners for fraud properties

    listings = []

    # ── 1. Generate 1500 legitimate listings ─────────────────────
    print("Generating 1500 legitimate listings...")
    for i in range(1500):
        owner = random.choice(legit_owners)
        listings.append(generate_legit_listing(owner))

    # ── 2. Generate 100 stolen-image fraud listings ──────────────
    print("Generating 100 stolen-image fraud listings...")
    for i in range(100):
        owner = random.choice(fraud_owners)
        listings.append(generate_fraud_stolen_images(owner, i))

    # ── 3. Generate 150 price-manipulation fraud listings ────────
    print("Generating 150 price-manipulation fraud listings...")
    for i in range(150):
        owner = random.choice(fraud_owners)
        listings.append(generate_fraud_price_manipulation(owner))

    # ── 4. Generate 100 duplicate fraud listings ─────────────────
    print("Generating 100 duplicate fraud listings...")
    for i in range(100):
        owner = random.choice(fraud_owners)
        listings.append(generate_fraud_duplicate(owner, i))

    # ── 5. Generate 150 scam-description fraud listings ──────────
    print("Generating 150 scam-description fraud listings...")
    for i in range(150):
        owner = random.choice(fraud_owners)
        listings.append(generate_fraud_scam_description(owner))

    # ── Verify counts ────────────────────────────────────────────
    total = len(listings)
    fraud_count = sum(1 for l in listings if l["_fraud_label"])
    legit_count = total - fraud_count
    print(f"\nGenerated: {total} total ({legit_count} legit, {fraud_count} fraud)")

    fraud_types = {}
    for l in listings:
        ft = l["_fraud_type"]
        fraud_types[ft] = fraud_types.get(ft, 0) + 1
    for ft, count in sorted(fraud_types.items()):
        print(f"  {ft}: {count}")

    # ── Insert into MongoDB ──────────────────────────────────────
    print(f"\nConnecting to MongoDB...")
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=15000)
    db = client[DB_NAME]
    collection = db[COLLECTION]

    # Remove any previously seeded data (with _fraud_label field)
    deleted = collection.delete_many({"_fraud_label": {"$exists": True}})
    print(f"Cleaned up {deleted.deleted_count} previously seeded documents")

    # Clean up _id=None entries
    for l in listings:
        if "_id" in l and l["_id"] is None:
            del l["_id"]

    # Insert in batches
    batch_size = 200
    inserted = 0
    for i in range(0, len(listings), batch_size):
        batch = listings[i:i + batch_size]
        result = collection.insert_many(batch)
        inserted += len(result.inserted_ids)
        print(f"  Inserted batch {i // batch_size + 1}: {len(result.inserted_ids)} docs (total: {inserted})")

    # ── Verify ───────────────────────────────────────────────────
    final_count = collection.count_documents({"_fraud_label": {"$exists": True}})
    fraud_in_db = collection.count_documents({"_fraud_label": True})
    legit_in_db = collection.count_documents({"_fraud_label": False})

    print(f"\n{'=' * 60}")
    print(f"  SEEDING COMPLETE")
    print(f"  Total seeded: {final_count}")
    print(f"  Legitimate:   {legit_in_db}")
    print(f"  Fraudulent:   {fraud_in_db}")
    print(f"{'=' * 60}")

    client.close()
    return final_count


if __name__ == "__main__":
    count = seed_database()
    if count == 2000:
        print("\n✓ All 2000 documents inserted successfully!")
    else:
        print(f"\n⚠ Expected 2000, got {count}")
