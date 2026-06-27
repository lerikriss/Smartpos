import { create } from 'zustand';
import { authAPI } from '../services/api';
import { initSocket, joinBusiness, disconnectSocket } from '../services/socket';

const useAuthStore = create((set, get) => ({
  user: JSON.parse(localStorage.getItem('smartpos_user') || 'null'),
  token: localStorage.getItem('smartpos_token') || null,
  isLoading: false,
  error: null,
  isAuthenticated: !!localStorage.getItem('smartpos_token'),

  login: async (credentials) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authAPI.login(credentials);
      localStorage.setItem('smartpos_token', data.token);
      localStorage.setItem('smartpos_user', JSON.stringify(data.user));
      
      // Init socket
      const socket = initSocket();
      if (data.user.business) {
        joinBusiness(data.user.business._id || data.user.business, data.user._id, data.user.role);
      }

      set({ user: data.user, token: data.token, isAuthenticated: true, isLoading: false });
      return data;
    } catch (err) {
      set({ error: err.message, isLoading: false });
      throw err;
    }
  },

  register: async (userData) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authAPI.register(userData);
      localStorage.setItem('smartpos_token', data.token);
      localStorage.setItem('smartpos_user', JSON.stringify(data.user));
      set({ user: data.user, token: data.token, isAuthenticated: true, isLoading: false });
      return data;
    } catch (err) {
      set({ error: err.message, isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    try { await authAPI.logout(); } catch {}
    localStorage.removeItem('smartpos_token');
    localStorage.removeItem('smartpos_user');
    disconnectSocket();
    set({ user: null, token: null, isAuthenticated: false });
  },

  refreshUser: async () => {
    try {
      const data = await authAPI.getMe();
      const user = data.user;
      localStorage.setItem('smartpos_user', JSON.stringify(user));
      set({ user });
      return user;
    } catch {}
  },

  updateUser: (updates) => {
    const user = { ...get().user, ...updates };
    localStorage.setItem('smartpos_user', JSON.stringify(user));
    set({ user });
  },

  hasRole: (...roles) => {
    const user = get().user;
    return user && roles.includes(user.role);
  },

  hasPermission: (permission) => {
    const user = get().user;
    return user?.role === 'owner' || user?.permissions?.[permission] === true;
  }
}));

export default useAuthStore;
