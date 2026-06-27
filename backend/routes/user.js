const express = require('express');
const router = express.Router();
const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

// Get users for a business
router.get('/business/:businessId', asyncHandler(async (req, res) => {
  const users = await User.find({ business: req.params.businessId }).select('-password').sort('name');
  res.json({ success: true, count: users.length, users });
}));

// Create staff user (manager/owner only)
router.post('/', authorize('owner', 'manager'), asyncHandler(async (req, res) => {
  const user = await User.create(req.body);
  res.status(201).json({ success: true, message: 'User created', user });
}));

// Update user
router.put('/:id', asyncHandler(async (req, res) => {
  const { name, phone, role, isActive } = req.body;
  const user = await User.findByIdAndUpdate(req.params.id, { name, phone, role, isActive }, { new: true, runValidators: true });
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  res.json({ success: true, message: 'User updated', user });
}));

// Deactivate user
router.put('/:id/deactivate', authorize('owner', 'manager'), asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  res.json({ success: true, message: 'User deactivated', user });
}));

module.exports = router;
