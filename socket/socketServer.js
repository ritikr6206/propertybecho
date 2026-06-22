// ─── Socket.IO Server Initialization ────────────────────────────
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { setIO } = require("./socketInstance");
const { addUser, removeUser, getOnlineUsers } = require("./userPresence");
const { registerSocketEvents } = require("./socketEvents");

/**
 * Initialize Socket.IO on an existing HTTP server
 */
const initializeSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Store the io instance globally so controllers can emit events
  setIO(io);

  // ─── JWT Authentication Middleware ─────────────────────────────
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("name email role");

      if (!user) {
        return next(new Error("User not found"));
      }

      if (user.isBanned) {
        return next(new Error("Account banned"));
      }

      // Attach user info to the socket
      socket.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      };

      next();
    } catch (error) {
      if (error.name === "JsonWebTokenError") {
        return next(new Error("Invalid token"));
      }
      if (error.name === "TokenExpiredError") {
        return next(new Error("Token expired"));
      }
      return next(new Error("Authentication failed"));
    }
  });

  // ─── Connection Handler ────────────────────────────────────────
  io.on("connection", (socket) => {
    const userId = socket.user.id;
    const userName = socket.user.name;

    console.log(`🔌 Socket connected: ${userName} (${userId}) [${socket.id}]`);

    // Register user presence and join personal room
    addUser(userId, socket.id);
    socket.join(`user:${userId}`);

    // Broadcast online status to all connected clients
    io.emit("user:online", { userId });

    // Send current online users to the newly connected client
    socket.emit("users:online", { users: getOnlineUsers() });

    // Register all event handlers
    registerSocketEvents(io, socket);

    // ─── Disconnect Handler ──────────────────────────────────────
    socket.on("disconnect", (reason) => {
      console.log(`🔌 Socket disconnected: ${userName} (${userId}) [${reason}]`);

      const wentOffline = removeUser(userId, socket.id);

      if (wentOffline) {
        // Only broadcast offline if ALL sockets for this user are gone
        io.emit("user:offline", { userId });
      }
    });

    // ─── Error Handler ───────────────────────────────────────────
    socket.on("error", (error) => {
      console.error(`Socket error for ${userName}:`, error.message);
    });
  });

  console.log("⚡ Socket.IO initialized");

  return io;
};

module.exports = { initializeSocket };
