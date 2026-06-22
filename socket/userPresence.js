// ─── User Presence Tracker ──────────────────────────────────────
// In-memory map: userId → Set<socketId>
// Supports multiple tabs/devices per user

const onlineUsers = new Map();

/**
 * Register a socket for a user
 */
const addUser = (userId, socketId) => {
  if (!onlineUsers.has(userId)) {
    onlineUsers.set(userId, new Set());
  }
  onlineUsers.get(userId).add(socketId);
};

/**
 * Unregister a socket for a user
 * Returns true if user went fully offline (last socket disconnected)
 */
const removeUser = (userId, socketId) => {
  const sockets = onlineUsers.get(userId);
  if (!sockets) return false;

  sockets.delete(socketId);
  if (sockets.size === 0) {
    onlineUsers.delete(userId);
    return true; // User is now offline
  }
  return false; // User still has other sockets
};

/**
 * Check if a user is online
 */
const isOnline = (userId) => {
  return onlineUsers.has(userId) && onlineUsers.get(userId).size > 0;
};

/**
 * Get all online user IDs
 */
const getOnlineUsers = () => {
  return Array.from(onlineUsers.keys());
};

/**
 * Get socket IDs for a user
 */
const getUserSockets = (userId) => {
  return onlineUsers.get(userId) || new Set();
};

module.exports = {
  addUser,
  removeUser,
  isOnline,
  getOnlineUsers,
  getUserSockets,
};
