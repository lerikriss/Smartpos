const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  business: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Business',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true,
    maxlength: [200, 'Product name cannot exceed 200 characters']
  },
  description: {
    type: String,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative']
  },
  costPrice: {
    type: Number,
    default: 0,
    min: 0
  },
  barcode: {
    type: String,
    default: null,
    index: true
  },
  sku: {
    type: String,
    default: null,
    index: true
  },
  image: {
    type: String,
    default: null
  },
  animation: {
    type: {
      type: String,
      enum: ['steam', 'dew', 'sparkle', 'bubble', 'none'],
      default: 'none'
    },
    enabled: { type: Boolean, default: false }
  },
  stock: {
    type: Number,
    default: 0,
    min: 0
  },
  trackStock: {
    type: Boolean,
    default: true
  },
  unit: {
    type: String,
    default: 'piece',
    enum: ['piece', 'kg', 'g', 'litre', 'ml', 'pack', 'dozen', 'bottle', 'plate', 'cup']
  },
  taxable: {
    type: Boolean,
    default: true
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  preparationTime: {
    type: Number, // minutes
    default: 0
  },
  allergens: [String],
  tags: [String],
  sortOrder: {
    type: Number,
    default: 0
  },
  totalSold: {
    type: Number,
    default: 0
  },
  totalRevenue: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

productSchema.index({ business: 1, category: 1 });
productSchema.index({ business: 1, isAvailable: 1 });
productSchema.index({ barcode: 1, business: 1 });

module.exports = mongoose.model('Product', productSchema);
