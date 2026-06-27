import axios from 'axios';
import toast from 'react-hot-toast';

const BASE_URL = process.env.REACT_APP_API_URL || '/api';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000
});

// Request interceptor - attach token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('smartpos_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle errors
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.message || error.message || 'Something went wrong';
    if (error.response?.status === 401) {
      localStorage.removeItem('smartpos_token');
      localStorage.removeItem('smartpos_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    } else if (error.response?.status === 403) {
      toast.error('You do not have permission to perform this action');
    } else if (error.response?.status >= 500) {
      toast.error('Server error. Please try again.');
    }
    return Promise.reject({ message, status: error.response?.status });
  }
);

// Auth API
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/password', data),
  logout: () => api.post('/auth/logout')
};

// Business API
export const businessAPI = {
  create: (data) => api.post('/businesses', data),
  getAll: () => api.get('/businesses'),
  getOne: (id) => api.get(`/businesses/${id}`),
  update: (id, data) => api.put(`/businesses/${id}`, data),
  delete: (id) => api.delete(`/businesses/${id}`),
  updateFeatures: (id, data) => api.put(`/businesses/${id}/features`, data),
  addStaff: (id, data) => api.post(`/businesses/${id}/staff`, data),
  getStaff: (id) => api.get(`/businesses/${id}/staff`)
};

// Product API
export const productAPI = {
  create: (data) => api.post('/products', data),
  getAll: (businessId, params) => api.get(`/products/business/${businessId}`, { params }),
  getOne: (id) => api.get(`/products/${id}`),
  update: (id, data) => api.put(`/products/${id}`, data),
  delete: (id) => api.delete(`/products/${id}`),
  getByBarcode: (code) => api.get(`/products/barcode/${code}`),
  getCategories: (businessId) => api.get(`/products/business/${businessId}/categories`),
  bulkUpdateAvailability: (data) => api.put('/products/bulk/availability', data)
};

// Order API
export const orderAPI = {
  create: (data) => api.post('/orders', data),
  getAll: (businessId, params) => api.get(`/orders/business/${businessId}`, { params }),
  getOne: (id) => api.get(`/orders/${id}`),
  updateStatus: (id, data) => api.put(`/orders/${id}/status`, data),
  updateItemStatus: (orderId, itemId, data) => api.put(`/orders/${orderId}/items/${itemId}/status`, data),
  cancel: (id, data) => api.put(`/orders/${id}/cancel`, data),
  getKitchenOrders: (businessId) => api.get(`/orders/kitchen/${businessId}`)
};

// Table API
export const tableAPI = {
  getAll: (businessId) => api.get(`/tables/business/${businessId}`),
  create: (data) => api.post('/tables', data),
  update: (id, data) => api.put(`/tables/${id}`, data),
  updateStatus: (id, data) => api.put(`/tables/${id}/status`, data),
  delete: (id) => api.delete(`/tables/${id}`)
};

// Waiter Call API
export const waiterCallAPI = {
  create: (data) => api.post('/waiter-calls', data),
  getAll: (businessId, params) => api.get(`/waiter-calls/business/${businessId}`, { params }),
  resolve: (id) => api.put(`/waiter-calls/${id}/resolve`),
  acknowledge: (id) => api.put(`/waiter-calls/${id}/acknowledge`)
};

// Inventory API
export const inventoryAPI = {
  // Store
  getStore: (businessId, params) => api.get(`/inventory/store/business/${businessId}`, { params }),
  createStore: (data) => api.post('/inventory/store', data),
  updateStore: (id, data) => api.put(`/inventory/store/${id}`, data),
  restock: (id, data) => api.put(`/inventory/store/${id}/restock`, data),
  recordWaste: (id, data) => api.put(`/inventory/store/${id}/waste`, data),
  deleteStore: (id) => api.delete(`/inventory/store/${id}`),
  // Kitchen
  getKitchen: (businessId) => api.get(`/inventory/kitchen/business/${businessId}`),
  createKitchen: (data) => api.post('/inventory/kitchen', data),
  updateKitchen: (id, data) => api.put(`/inventory/kitchen/${id}`, data)
};

// Transfer API
export const transferAPI = {
  create: (data) => api.post('/transfers', data),
  getAll: (businessId) => api.get(`/transfers/business/${businessId}`)
};

// Recipe API
export const recipeAPI = {
  create: (data) => api.post('/recipes', data),
  getAll: (businessId) => api.get(`/recipes/business/${businessId}`),
  getOne: (id) => api.get(`/recipes/${id}`),
  update: (id, data) => api.put(`/recipes/${id}`, data),
  delete: (id) => api.delete(`/recipes/${id}`)
};

// Payment API
export const paymentAPI = {
  create: (data) => api.post('/payments', data),
  getAll: (businessId, params) => api.get(`/payments/business/${businessId}`, { params }),
  getSummary: (businessId, params) => api.get(`/payments/business/${businessId}/summary`, { params })
};

// Analytics API
export const analyticsAPI = {
  getOwnerSummary: (params) => api.get('/analytics/owner/summary', { params }),
  getBusinessSummary: (businessId, params) => api.get(`/analytics/business/${businessId}/summary`, { params }),
  getSalesChart: (businessId, params) => api.get(`/analytics/business/${businessId}/sales-chart`, { params }),
  getPaymentMethods: (businessId, params) => api.get(`/analytics/business/${businessId}/payment-methods`, { params }),
  getCategorySales: (businessId, params) => api.get(`/analytics/business/${businessId}/category-sales`, { params }),
  getInventory: (businessId) => api.get(`/analytics/business/${businessId}/inventory`),
  getHourly: (businessId, params) => api.get(`/analytics/business/${businessId}/hourly`, { params })
};

// Notification API
export const notificationAPI = {
  getAll: (businessId, params) => api.get(`/notifications/business/${businessId}`, { params }),
  markRead: (id) => api.put(`/notifications/${id}/read`),
  markAllRead: (businessId) => api.put(`/notifications/business/${businessId}/read-all`)
};

export default api;
