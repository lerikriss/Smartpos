import { create } from 'zustand';
import { businessAPI } from '../services/api';
import { joinBusiness } from '../services/socket';

const useBusinessStore = create((set, get) => ({
  businesses: [],
  activeBusiness: JSON.parse(localStorage.getItem('smartpos_active_business') || 'null'),
  isLoading: false,

  fetchBusinesses: async () => {
    set({ isLoading: true });
    try {
      const data = await businessAPI.getAll();
      set({ businesses: data.businesses, isLoading: false });
      // Auto-select if only one business
      if (!get().activeBusiness && data.businesses.length === 1) {
        get().setActiveBusiness(data.businesses[0]);
      }
      return data.businesses;
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  setActiveBusiness: (business) => {
    localStorage.setItem('smartpos_active_business', JSON.stringify(business));
    set({ activeBusiness: business });
    // Join socket room for this business
    const user = JSON.parse(localStorage.getItem('smartpos_user') || '{}');
    if (user._id) joinBusiness(business._id, user._id, user.role);
  },

  createBusiness: async (data) => {
    const result = await businessAPI.create(data);
    set(state => ({ businesses: [...state.businesses, result.business] }));
    return result;
  },

  updateBusiness: async (id, data) => {
    const result = await businessAPI.update(id, data);
    set(state => ({
      businesses: state.businesses.map(b => b._id === id ? result.business : b),
      activeBusiness: state.activeBusiness?._id === id ? result.business : state.activeBusiness
    }));
    return result;
  },

  updateFeatures: async (id, features) => {
    const result = await businessAPI.updateFeatures(id, features);
    set(state => ({
      businesses: state.businesses.map(b => b._id === id ? { ...b, features: result.features } : b),
      activeBusiness: state.activeBusiness?._id === id ? { ...state.activeBusiness, features: result.features } : state.activeBusiness
    }));
    return result;
  },

  getActiveFeatures: () => {
    return get().activeBusiness?.features || {};
  }
}));

export default useBusinessStore;
