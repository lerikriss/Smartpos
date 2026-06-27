const Business = require('../models/Business');
const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');

// @desc    Create business
// @route   POST /api/businesses
exports.createBusiness = asyncHandler(async (req, res) => {
  req.body.owner = req.user._id;
  const business = await Business.create(req.body);

  res.status(201).json({ success: true, message: 'Business created successfully', business });
});

// @desc    Get all businesses for owner
// @route   GET /api/businesses
exports.getMyBusinesses = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'owner'
    ? { owner: req.user._id }
    : { 'staff.user': req.user._id };

  const businesses = await Business.find(filter)
    .populate('owner', 'name email')
    .sort('-createdAt');

  res.json({ success: true, count: businesses.length, businesses });
});

// @desc    Get single business
// @route   GET /api/businesses/:id
exports.getBusiness = asyncHandler(async (req, res) => {
  const business = await Business.findById(req.params.id).populate('owner', 'name email');
  if (!business) return res.status(404).json({ success: false, message: 'Business not found' });

  // Access check
  const isOwner = business.owner._id.toString() === req.user._id.toString();
  const isStaff = business.staff?.some(s => s.user?.toString() === req.user._id.toString());
  if (!isOwner && !isStaff && req.user.role !== 'owner') {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  res.json({ success: true, business });
});

// @desc    Update business
// @route   PUT /api/businesses/:id
exports.updateBusiness = asyncHandler(async (req, res) => {
  let business = await Business.findById(req.params.id);
  if (!business) return res.status(404).json({ success: false, message: 'Business not found' });

  if (business.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'Only owner can update business details' });
  }

  business = await Business.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  res.json({ success: true, message: 'Business updated', business });
});

// @desc    Delete business
// @route   DELETE /api/businesses/:id
exports.deleteBusiness = asyncHandler(async (req, res) => {
  const business = await Business.findById(req.params.id);
  if (!business) return res.status(404).json({ success: false, message: 'Business not found' });

  if (business.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'Only owner can delete business' });
  }

  await business.deleteOne();
  res.json({ success: true, message: 'Business deleted successfully' });
});

// @desc    Add staff to business
// @route   POST /api/businesses/:id/staff
exports.addStaff = asyncHandler(async (req, res) => {
  const { email, role } = req.body;
  const business = await Business.findById(req.params.id);
  if (!business) return res.status(404).json({ success: false, message: 'Business not found' });

  if (business.owner.toString() !== req.user._id.toString() && req.user.role !== 'manager') {
    return res.status(403).json({ success: false, message: 'Not authorized to add staff' });
  }

  let staffUser = await User.findOne({ email });
  if (!staffUser) {
    // Create staff account with temp password
    const tempPassword = Math.random().toString(36).slice(-8);
    staffUser = await User.create({ name: email.split('@')[0], email, password: tempPassword, role, business: business._id });
  } else {
    staffUser.business = business._id;
    staffUser.role = role;
    await staffUser.save({ validateBeforeSave: false });
  }

  const alreadyStaff = business.staff.some(s => s.user?.toString() === staffUser._id.toString());
  if (!alreadyStaff) {
    business.staff.push({ user: staffUser._id, role });
    await business.save();
  }

  res.json({ success: true, message: 'Staff added successfully', staff: staffUser });
});

// @desc    Get business staff
// @route   GET /api/businesses/:id/staff
exports.getStaff = asyncHandler(async (req, res) => {
  const business = await Business.findById(req.params.id).populate('staff.user', 'name email role lastLogin isActive');
  if (!business) return res.status(404).json({ success: false, message: 'Business not found' });

  res.json({ success: true, staff: business.staff });
});

// @desc    Update business features
// @route   PUT /api/businesses/:id/features
exports.updateFeatures = asyncHandler(async (req, res) => {
  const business = await Business.findById(req.params.id);
  if (!business) return res.status(404).json({ success: false, message: 'Business not found' });

  if (business.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'Only owner can update features' });
  }

  business.features = { ...business.features.toObject(), ...req.body };
  await business.save();

  res.json({ success: true, message: 'Features updated', features: business.features });
});
