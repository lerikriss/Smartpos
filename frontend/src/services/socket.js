import { io } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

let socket = null;

export const initSocket = () => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    });

    socket.on('connect', () => console.log('[Socket] Connected:', socket.id));
    socket.on('disconnect', (reason) => console.log('[Socket] Disconnected:', reason));
    socket.on('connect_error', (err) => console.error('[Socket] Error:', err.message));
  }
  return socket;
};

export const getSocket = () => socket;

export const joinBusiness = (businessId, userId, role) => {
  if (socket) {
    socket.emit('join_business', { businessId, userId, role });
  }
};

export const joinKitchen = (businessId) => {
  if (socket) {
    socket.emit('join_business', { businessId, role: 'kitchen_staff' });
  }
};

export const joinTable = (businessId, tableNumber) => {
  if (socket) {
    socket.emit('join_table', { businessId, tableNumber });
  }
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export default { initSocket, getSocket, joinBusiness, joinTable, disconnectSocket };
