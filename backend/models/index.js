const mongoose = require('mongoose');

// TABLE MODEL
const tableSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  number: { type: String, required: true },
  name: { type: String, default: null },
  capacity: { type: Number, default: 4, min: 1 },
  status: { type: String, enum: ['free', 'occupied', 'reserved', 'cleaning'], default: 'free' },
  currentOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
  section: { type: String, default: 'Main' },
  qrCode: { type: String, default: null },
  position: { x: { type: Number, default: 0 }, y: { type: Number, default: 0 } },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

tableSchema.index({ business: 1, number: 1 }, { unique: true });

// WAITER CALL MODEL
const waiterCallSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
  tableNumber: String,
  message: { type: String, default: 'Customer needs assistance' },
  status: { type: String, enum: ['pending', 'acknowledged', 'resolved'], default: 'pending' },
  priority: { type: String, enum: ['low', 'normal', 'urgent'], default: 'normal' },
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolvedAt: Date,
  acknowledgedAt: Date
}, { timestamps: true });

// INVENTORY STORE MODEL
const inventoryStoreSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  name: { type: String, required: true, trim: true },
  sku: { type: String, default: null },
  barcode: { type: String, default: null },
  category: { type: String, default: 'General' },
  unit: { type: String, default: 'piece', enum: ['piece', 'kg', 'g', 'litre', 'ml', 'pack', 'dozen', 'bottle', 'bag', 'carton'] },
  quantityInStock: { type: Number, default: 0, min: 0 },
  quantityReceived: { type: Number, default: 0 },
  quantityTransferred: { type: Number, default: 0 },
  quantityWasted: { type: Number, default: 0 },
  costPrice: { type: Number, default: 0 },
  reorderLevel: { type: Number, default: 10 },
  supplier: {
    name: String,
    phone: String,
    email: String
  },
  lastRestocked: Date,
  expiryDate: Date,
  location: String,
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

inventoryStoreSchema.index({ business: 1, name: 1 });

// INVENTORY KITCHEN MODEL
const inventoryKitchenSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  storeItem: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryStore', default: null },
  name: { type: String, required: true, trim: true },
  unit: { type: String, default: 'piece' },
  quantityAvailable: { type: Number, default: 0, min: 0 },
  quantityUsed: { type: Number, default: 0 },
  quantityWasted: { type: Number, default: 0 },
  reorderLevel: { type: Number, default: 5 },
  lastUpdated: { type: Date, default: Date.now }
}, { timestamps: true });

// TRANSFER MODEL
const transferSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  storeItem: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryStore', required: true },
  kitchenItem: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryKitchen', required: true },
  quantity: { type: Number, required: true, min: 0.01 },
  unit: String,
  notes: String,
  status: { type: String, enum: ['pending', 'completed', 'cancelled'], default: 'completed' },
  transferredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

// RECIPE MODEL
const recipeSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, unique: true },
  productName: String,
  ingredients: [{
    kitchenItem: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryKitchen', required: true },
    name: String,
    quantity: { type: Number, required: true, min: 0 },
    unit: String
  }],
  yield: { type: Number, default: 1 },
  preparationTime: { type: Number, default: 0 },
  instructions: String,
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

// PAYMENT MODEL
const paymentSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  orderNumber: String,
  amount: { type: Number, required: true, min: 0 },
  method: { type: String, enum: ['cash', 'card', 'qr', 'transfer', 'pos', 'mixed'], required: true },
  status: { type: String, enum: ['pending', 'completed', 'failed', 'refunded', 'partial'], default: 'pending' },
  reference: { type: String, unique: true, sparse: true },
  qrData: String,
  cashReceived: Number,
  changeDue: Number,
  tip: { type: Number, default: 0 },
  notes: String,
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  completedAt: Date,
  refundedAt: Date,
  refundAmount: Number,
  refundReason: String
}, { timestamps: true });

// NOTIFICATION MODEL
const notificationSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  type: {
    type: String,
    enum: ['new_order', 'order_update', 'waiter_call', 'low_stock', 'payment_received', 'kitchen_update', 'system'],
    required: true
  },
  title: { type: String, required: true },
  message: { type: String, required: true },
  data: mongoose.Schema.Types.Mixed,
  targetRoles: [{ type: String, enum: ['owner', 'manager', 'cashier', 'kitchen_staff', 'store_staff', 'waiter'] }],
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  isGlobal: { type: Boolean, default: false },
  priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' }
}, { timestamps: true });

module.exports = {
  Table: mongoose.model('Table', tableSchema),
  WaiterCall: mongoose.model('WaiterCall', waiterCallSchema),
  InventoryStore: mongoose.model('InventoryStore', inventoryStoreSchema),
  InventoryKitchen: mongoose.model('InventoryKitchen', inventoryKitchenSchema),
  Transfer: mongoose.model('Transfer', transferSchema),
  Recipe: mongoose.model('Recipe', recipeSchema),
  Payment: mongoose.model('Payment', paymentSchema),
  Notification: mongoose.model('Notification', notificationSchema)
};
