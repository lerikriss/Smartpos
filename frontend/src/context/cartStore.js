import { create } from 'zustand';

const useCartStore = create((set, get) => ({
  items: [],
  selectedTable: null,
  orderType: 'dine-in',
  orderNotes: '',
  customer: { name: '', phone: '' },
  discount: 0,

  addItem: (product, quantity = 1, notes = '', modifiers = []) => {
    const items = get().items;
    const existing = items.find(i => i.product._id === product._id && i.notes === notes);
    if (existing) {
      set({ items: items.map(i => i.product._id === product._id && i.notes === notes
        ? { ...i, quantity: i.quantity + quantity }
        : i
      )});
    } else {
      set({ items: [...items, { product, quantity, notes, modifiers, id: Date.now() }] });
    }
  },

  removeItem: (id) => {
    set({ items: get().items.filter(i => i.id !== id) });
  },

  updateQuantity: (id, quantity) => {
    if (quantity <= 0) {
      get().removeItem(id);
      return;
    }
    set({ items: get().items.map(i => i.id === id ? { ...i, quantity } : i) });
  },

  updateItemNotes: (id, notes) => {
    set({ items: get().items.map(i => i.id === id ? { ...i, notes } : i) });
  },

  clearCart: () => {
    set({ items: [], selectedTable: null, orderNotes: '', discount: 0 });
  },

  setTable: (table) => set({ selectedTable: table }),
  setOrderType: (type) => set({ orderType: type }),
  setOrderNotes: (notes) => set({ orderNotes: notes }),
  setCustomer: (customer) => set({ customer }),
  setDiscount: (discount) => set({ discount }),

  getSubtotal: () => {
    return get().items.reduce((sum, item) => {
      const modTotal = item.modifiers?.reduce((s, m) => s + (m.price || 0), 0) || 0;
      return sum + (item.product.price + modTotal) * item.quantity;
    }, 0);
  },

  getTotal: () => {
    const subtotal = get().getSubtotal();
    const discount = get().discount;
    return Math.max(0, subtotal - discount);
  },

  getItemCount: () => {
    return get().items.reduce((sum, i) => sum + i.quantity, 0);
  },

  buildOrderPayload: (businessId, userId) => {
    const state = get();
    return {
      businessId,
      items: state.items.map(i => ({
        product: i.product._id,
        quantity: i.quantity,
        notes: i.notes,
        modifiers: i.modifiers
      })),
      tableId: state.selectedTable?._id || null,
      tableNumber: state.selectedTable?.number || null,
      type: state.orderType,
      notes: state.orderNotes,
      customer: state.customer,
      discountAmount: state.discount
    };
  }
}));

export default useCartStore;
