// ─── Shared Socket.IO Instance ──────────────────────────────────
// Singleton module to avoid circular dependencies between
// socketServer.js and controllers that need to emit events.

let io = null;

const setIO = (ioInstance) => {
  io = ioInstance;
};

const getIO = () => {
  if (!io) {
    console.warn("⚠️ Socket.IO not initialized yet — event will be skipped");
  }
  return io;
};

module.exports = { setIO, getIO };
