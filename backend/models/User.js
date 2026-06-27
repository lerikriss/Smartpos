const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false
  },
  role: {
    type: String,
    enum: ['owner', 'manager', 'cashier', 'kitchen_staff', 'store_staff', 'waiter'],
    default: 'cashier'
  },
  business: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Business',
    default: null
  },
  avatar: {
    type: String,
    default: null
  },
  phone: {
    type: String,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date,
    default: null
  },
  permissions: {
    canManageInventory: { type: Boolean, default: false },
    canManageStaff: { type: Boolean, default: false },
    canViewAnalytics: { type: Boolean, default: false },
    canProcessRefunds: { type: Boolean, default: false },
    canManageMenu: { type: Boolean, default: false }
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Auto-set permissions based on role
userSchema.pre('save', function(next) {
  const rolePermissions = {
    owner: { canManageInventory: true, canManageStaff: true, canViewAnalytics: true, canProcessRefunds: true, canManageMenu: true },
    manager: { canManageInventory: true, canManageStaff: true, canViewAnalytics: true, canProcessRefunds: true, canManageMenu: true },
    cashier: { canManageInventory: false, canManageStaff: false, canViewAnalytics: false, canProcessRefunds: false, canManageMenu: false },
    kitchen_staff: { canManageInventory: true, canManageStaff: false, canViewAnalytics: false, canProcessRefunds: false, canManageMenu: false },
    store_staff: { canManageInventory: true, canManageStaff: false, canViewAnalytics: false, canProcessRefunds: false, canManageMenu: false },
    waiter: { canManageInventory: false, canManageStaff: false, canViewAnalytics: false, canProcessRefunds: false, canManageMenu: false }
  };
  if (this.isModified('role')) {
    this.permissions = rolePermissions[this.role] || this.permissions;
  }
  next();
});

// Compare password
userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate JWT
userSchema.methods.getSignedJwtToken = function() {
  return jwt.sign(
    { id: this._id, role: this.role, business: this.business },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
