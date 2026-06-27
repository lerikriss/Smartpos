import { create } from 'zustand';
import { notificationAPI } from '../services/api';
import toast from 'react-hot-toast';

const useNotificationStore = create((set, get) => ({
  notifications: [],
  unreadCount: 0,
  waiterCalls: [],
  isLoading: false,

  fetchNotifications: async (businessId) => {
    try {
      const data = await notificationAPI.getAll(businessId, { limit: 30 });
      const userId = JSON.parse(localStorage.getItem('smartpos_user') || '{}')._id;
      const unread = data.notifications.filter(n => !n.readBy?.includes(userId)).length;
      set({ notifications: data.notifications, unreadCount: unread });
    } catch {}
  },

  addNotification: (notification) => {
    set(state => ({
      notifications: [notification, ...state.notifications.slice(0, 49)],
      unreadCount: state.unreadCount + 1
    }));

    // Show toast based on type
    const icons = {
      new_order: '🛒', waiter_call: '🛎️', low_stock: '⚠️',
      payment_received: '💳', kitchen_update: '🍳', order_update: '📋'
    };
    const icon = icons[notification.type] || '🔔';
    toast(notification.message, {
      icon,
      duration: notification.priority === 'urgent' ? 8000 : 4000,
      style: {
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        border: '1px solid var(--border)',
        fontFamily: 'var(--font-body)'
      }
    });
  },

  markRead: async (id) => {
    await notificationAPI.markRead(id);
    const userId = JSON.parse(localStorage.getItem('smartpos_user') || '{}')._id;
    set(state => ({
      notifications: state.notifications.map(n =>
        n._id === id ? { ...n, readBy: [...(n.readBy || []), userId] } : n
      ),
      unreadCount: Math.max(0, state.unreadCount - 1)
    }));
  },

  markAllRead: async (businessId) => {
    await notificationAPI.markAllRead(businessId);
    const userId = JSON.parse(localStorage.getItem('smartpos_user') || '{}')._id;
    set(state => ({
      notifications: state.notifications.map(n => ({
        ...n, readBy: [...new Set([...(n.readBy || []), userId])]
      })),
      unreadCount: 0
    }));
  }
}));

export default useNotificationStore;
