const logger = require('../config/logger');

const connectedUsers = new Map(); // userId -> socketId

function initializeSocket(io) {
  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`);

    // Join business room
    socket.on('join_business', ({ businessId, userId, role }) => {
      if (!businessId) return;
      socket.join(`business:${businessId}`);

      // Kitchen staff also join kitchen room
      if (role === 'kitchen_staff') {
        socket.join(`kitchen:${businessId}`);
        logger.info(`Kitchen staff ${userId} joined kitchen:${businessId}`);
      }

      // Store staff join store room
      if (role === 'store_staff') {
        socket.join(`store:${businessId}`);
      }

      if (userId) {
        connectedUsers.set(userId, socket.id);
        socket.data.userId = userId;
        socket.data.businessId = businessId;
        socket.data.role = role;
      }

      io.to(`business:${businessId}`).emit('user_joined', { userId, role });
      logger.info(`User ${userId} (${role}) joined business:${businessId}`);
    });

    // Leave business room
    socket.on('leave_business', ({ businessId }) => {
      socket.leave(`business:${businessId}`);
      socket.leave(`kitchen:${businessId}`);
      socket.leave(`store:${businessId}`);
    });

    // POS / Tablet joins
    socket.on('join_pos', ({ businessId, tableNumber }) => {
      socket.join(`pos:${businessId}`);
      if (tableNumber) socket.join(`table:${businessId}:${tableNumber}`);
      socket.data.businessId = businessId;
    });

    // Kitchen screen heartbeat
    socket.on('kitchen_ping', ({ businessId }) => {
      socket.emit('kitchen_pong', { timestamp: Date.now() });
    });

    // Order sent to kitchen acknowledgment
    socket.on('order_acknowledged', ({ orderId, businessId }) => {
      io.to(`business:${businessId}`).emit('order_ack', { orderId, acknowledgedAt: new Date() });
    });

    // Waiter acknowledges call
    socket.on('waiter_on_way', ({ callId, businessId, tableNumber, waiterId }) => {
      io.to(`table:${businessId}:${tableNumber}`).emit('waiter_coming', { callId, waiterId });
      io.to(`business:${businessId}`).emit('waiter_dispatched', { callId, waiterId });
    });

    // Table QR session join
    socket.on('join_table', ({ businessId, tableNumber }) => {
      socket.join(`table:${businessId}:${tableNumber}`);
    });

    // Real-time typing / active order updates from kitchen
    socket.on('kitchen_status_update', ({ orderId, itemId, status, businessId }) => {
      io.to(`business:${businessId}`).emit('live_kitchen_update', { orderId, itemId, status, updatedAt: new Date() });
    });

    // Inventory threshold warning (emitted from backend, also can be triggered from store staff)
    socket.on('manual_low_stock_alert', ({ businessId, itemName, quantity }) => {
      io.to(`business:${businessId}`).emit('inventory_alert', { itemName, quantity, timestamp: new Date() });
    });

    // Payment QR scan confirmation
    socket.on('qr_payment_scanned', ({ orderId, businessId }) => {
      io.to(`business:${businessId}`).emit('payment_qr_scanned', { orderId, scannedAt: new Date() });
    });

    // Disconnect
    socket.on('disconnect', () => {
      if (socket.data.userId) {
        connectedUsers.delete(socket.data.userId);
        if (socket.data.businessId) {
          io.to(`business:${socket.data.businessId}`).emit('user_left', {
            userId: socket.data.userId,
            role: socket.data.role
          });
        }
      }
      logger.info(`Socket disconnected: ${socket.id}`);
    });

    // Error handling
    socket.on('error', (err) => {
      logger.error(`Socket error for ${socket.id}: ${err.message}`);
    });
  });

  // Utility: emit to specific user
  io.emitToUser = (userId, event, data) => {
    const socketId = connectedUsers.get(userId);
    if (socketId) io.to(socketId).emit(event, data);
  };

  logger.info('Socket.io initialized');
}

module.exports = { initializeSocket, connectedUsers };
