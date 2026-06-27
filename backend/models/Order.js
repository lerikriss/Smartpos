const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  name: String,
  price: Number,
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  notes: String,
  status: {
    type: String,
    enum: ['pending', 'preparing', 'ready', 'served', 'cancelled'],
    default: 'pending'
  },
  modifiers: [{
    name: String,
    price: { type: Number, default: 0 }
  }]
}, { _id: true });

const orderSchema = new mongoose.Schema({
  business: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Business',
    required: true,
    index: true
  },
  orderNumber: {
    type: String,
    unique: true
  },
  type: {
    type: String,
    enum: ['dine-in', 'takeaway', 'delivery', 'online'],
    default: 'dine-in'
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled'],
    default: 'pending',
    index: true
  },
  table: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Table',
    default: null
  },
  tableNumber: String,
  customer: {
    name: String,
    phone: String,
    email: String
  },
  items: [orderItemSchema],
  subtotal: {
    type: Number,
    default: 0
  },
  taxAmount: {
    type: Number,
    default: 0
  },
  discountAmount: {
    type: Number,
    default: 0
  },
  total: {
    type: Number,
    default: 0
  },
  notes: String,
  staffNotes: String,
  paymentStatus: {
    type: String,
    enum: ['unpaid', 'partial', 'paid', 'refunded'],
    default: 'unpaid'
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'qr', 'transfer', 'pos', 'mixed'],
    default: null
  },
  servedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  completedAt: Date,
  cancelledAt: Date,
  cancelReason: String,
  receiptSent: {
    type: Boolean,
    default: false
  },
  kitchenSentAt: Date,
  inventoryDeducted: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Auto-generate order number
orderSchema.pre('save', async function(next) {
  if (this.isNew && !this.orderNumber) {
    const count = await this.constructor.countDocuments({ business: this.business });
    this.orderNumber = `ORD-${Date.now()}-${String(count + 1).padStart(4, '0')}`;
  }
  // Calculate totals
  if (this.isModified('items')) {
    this.subtotal = this.items.reduce((sum, item) => {
      const modTotal = item.modifiers?.reduce((s, m) => s + m.price, 0) || 0;
      return sum + (item.price + modTotal) * item.quantity;
    }, 0);
  }
  next();
});

orderSchema.index({ business: 1, createdAt: -1 });
orderSchema.index({ business: 1, status: 1 });
orderSchema.index({ orderNumber: 1 });

module.exports = mongoose.model('Order', orderSchema);
