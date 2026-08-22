const express = require("express");
const http = require("http");
const path = require("path");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorHandler");
const { initializeSocket } = require("./socket/socketServer");
const rateLimit = require("express-rate-limit");

// ─── Load Environment Variables ─────────────────────────────────
dotenv.config();

// ─── Initialize Express App ─────────────────────────────────────
const app = express();

// ─── Global Middleware ──────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// ── Rate Limiting ───────────────────────────────────────────────
const isDev = process.env.NODE_ENV !== "production";
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 2000 : 200,
  message: { success: false, error: "Too many requests, please try again later" },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 500 : 10,
  message: { success: false, error: "Too many login attempts, please try again later" },
});
app.use("/api", globalLimiter);
app.use("/api/auth", authLimiter);

// ─── Serve Static Files (uploads) ───────────────────────────────
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ─── API Routes ─────────────────────────────────────────────────
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/profile", require("./routes/profileRoutes"));
app.use("/api/properties", require("./routes/propertyRoutes"));
app.use("/api/favorites", require("./routes/favoriteRoutes"));
app.use("/api/offers", require("./routes/offerRoutes"));
app.use("/api/chats", require("./routes/chatRoutes"));
app.use("/api/verifications", require("./routes/verificationRoutes"));
app.use("/api/rentals", require("./routes/rentalRoutes"));

app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/location", require("./routes/locationRoutes"));
app.use("/api/transactions", require("./routes/transactionRoutes"));
app.use("/api/disputes", require("./routes/disputeRoutes"));
app.use("/api/fraud-reports", require("./routes/fraudRoutes"));
app.use("/api/community-reports", require("./routes/communityReportRoutes"));

// ─── Health Check Route ─────────────────────────────────────────
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "🏠 Real Estate Platform API is running",
    version: "1.0.0",
    endpoints: {
      auth: {
        register: "POST /api/auth/register",
        login: "POST /api/auth/login",
        profile: "GET /api/auth/me",
        updateProfile: "PUT /api/auth/update-profile",
        changePassword: "PUT /api/auth/change-password",
      },
      profile: {
        getMyProfile: "GET /api/profile/me",
        updateMyProfile: "PUT /api/profile/me",
        uploadImage: "PUT /api/profile/me/image",
        deleteImage: "DELETE /api/profile/me/image",
        getPublicProfile: "GET /api/profile/user/:userId",
      },
      properties: {
        create: "POST /api/properties",
        getAll: "GET /api/properties",
        getById: "GET /api/properties/:id",
        update: "PUT /api/properties/:id",
        delete: "DELETE /api/properties/:id",
        restore: "PUT /api/properties/:id/restore",
        myProperties: "GET /api/properties/my-properties",
        uploadImages: "PUT /api/properties/:id/images",
        deleteImage: "DELETE /api/properties/:id/images/:imageId",
        setCover: "PUT /api/properties/:id/cover-image/:imageId",
      },
      search: {
        search: "GET /api/properties/search?q=&city=&propertyType=&listingType=&minPrice=&maxPrice=&minBedrooms=&sort=newest&page=1&limit=12",
        recent: "GET /api/properties/recent?limit=8",
        featured: "GET /api/properties/featured?limit=6",
        similar: "GET /api/properties/:id/similar?limit=4",
      },
      favorites: {
        add: "POST /api/favorites/:propertyId",
        remove: "DELETE /api/favorites/:propertyId",
        getMyFavorites: "GET /api/favorites",
      },
      offers: {
        create: "POST /api/offers",
        myOffers: "GET /api/offers/my-offers",
        propertyOffers: "GET /api/offers/property-offers",
        getById: "GET /api/offers/:id",
        accept: "PUT /api/offers/:id/accept",
        reject: "PUT /api/offers/:id/reject",
        counter: "PUT /api/offers/:id/counter",
      },
      chats: {
        createOrGetConversation: "POST /api/chats/conversations",
        getMyConversations: "GET /api/chats/conversations",
        getConversationById: "GET /api/chats/conversations/:id",
        archiveConversation: "PUT /api/chats/conversations/:id/archive",
        getMessages: "GET /api/chats/conversations/:id/messages",
        sendMessage: "POST /api/chats/messages",
      },
      admin: {
        getAllUsers: "GET /api/admin/users",
        getUserById: "GET /api/admin/users/:id",
        verifyUser: "PUT /api/admin/users/:id/verify",
        deleteUser: "DELETE /api/admin/users/:id",
        getAllProfiles: "GET /api/profile/all",
        deleteProfile: "DELETE /api/profile/:userId",
      },
      notifications: {
        getAll: "GET /api/notifications",
        getUnreadCount: "GET /api/notifications/unread-count",
        markRead: "PATCH /api/notifications/:id/read",
        markAllRead: "PATCH /api/notifications/read-all",
        delete: "DELETE /api/notifications/:id",
      },
      location: {
        nearby: "GET /api/location/nearby?lat=&lng=&radius=&limit=",
        bounds: "GET /api/location/bounds?swLat=&swLng=&neLat=&neLng=",
      },
    },
  });
});

// ─── Handle 404 ─────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Route ${req.originalUrl} not found`,
  });
});

// ─── Global Error Handler (must be last) ────────────────────────
app.use(errorHandler);

// ─── Start Server ───────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    // Create HTTP server and attach Socket.IO
    const server = http.createServer(app);
    initializeSocket(server);

    server.listen(PORT, () => {
      console.log(`\n🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
      console.log(`📡 API Base URL: http://localhost:${PORT}`);
      console.log(`📋 API Docs: http://localhost:${PORT}/`);
      console.log(`⚡ WebSocket: ws://localhost:${PORT}\n`);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();

// ── Graceful Shutdown ───────────────────────────────────────────
process.on("SIGTERM", () => {
  console.log("\n🛑 SIGTERM received. Shutting down gracefully...");
  process.exit(0);
});
process.on("SIGINT", () => {
  console.log("\n🛑 SIGINT received. Shutting down gracefully...");
  process.exit(0);
});
