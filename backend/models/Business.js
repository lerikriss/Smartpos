const mongoose = require('mongoose');

const businessSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Business name is required'],
    trim: true,
    maxlength: [100, 'Business name cannot exceed 100 characters']
  },
  slug: {
    type: String,
    unique: true,
    lowercase: true
  },
  type: {
    type: String,
    enum: ['restaurant', 'retail', 'supermarket', 'service', 'bar'],
    required: [true, 'Business type is required']
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  logo: {
    type: String,
    default: null
  },
  address: {
    street: String,
    city: String,
    state: String,
    country: String,
    zipCode: String
  },
  phone: String,
  email: String,
  currency: {
    type: String,
    default: 'NGN'
  },
  timezone: {
    type: String,
    default: 'Africa/Lagos'
  },
  taxRate: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  features: {
    tables: { type: Boolean, default: false },
    kitchen: { type: Boolean, default: false },
    inventory: { type: Boolean, default: true },
    waiterCall: { type: Boolean, default: false },
    barcodeScanner: { type: Boolean, default: false },
    recipes: { type: Boolean, default: false },
    qrPayment: { type: Boolean, default: false },
    multiCurrency: { type: Boolean, default: false },
    loyaltyProgram: { type: Boolean, default: false },
    onlineOrdering: { type: Boolean, default: false }
  },
  settings: {
    receiptHeader: String,
    receiptFooter: String,
    primaryColor: { type: String, default: '#FF6B35' },
    lowStockThreshold: { type: Number, default: 10 },
    autoDeductInventory: { type: Boolean, default: true },
    requireTableForOrder: { type: Boolean, default: false }
  },
  staff: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: String,
    joinedAt: { type: Date, default: Date.now }
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  subscription: {
    plan: { type: String, enum: ['free', 'basic', 'pro', 'enterprise'], default: 'free' },
    expiresAt: Date,
    isActive: { type: Boolean, default: true }
  }
}, {
  timestamps: true
});

// Generate slug from name
businessSchema.pre('save', function(next) {
  if (this.isModified('name')) {
    this.slug = this.name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Date.now();
  }
  // Auto-set features based on business type
  if (this.isNew) {
    const typeDefaults = {
      restaurant: { tables: true, kitchen: true, waiterCall: true, recipes: true, inventory: true },
      bar: { tables: true, kitchen: true, waiterCall: true, inventory: true },
      retail: { barcodeScanner: true, inventory: true },
      supermarket: { barcodeScanner: true, inventory: true, qrPayment: true },
      service: { inventory: false }
    };
    if (typeDefaults[this.type]) {
      this.features = { ...this.features.toObject?.() || this.features, ...typeDefaults[this.type] };
    }
  }
  next();
});

module.exports = mongoose.model('Business', businessSchema);
