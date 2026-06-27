// routes/notification.js
const express = require('express');
const router = express.Router();
const { Notification } = require('../models/index');
const asyncHandler = require('../middleware/asyncHandler');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/business/:businessId', asyncHandler(async (req, res) => {
  const { limit = 20, unread } = req.query;
  const filter = { business: req.params.businessId };
  if (unread === 'true') filter.readBy = { $ne: req.user._id };
  const notifications = await Notification.find(filter).sort('-createdAt').limit(Number(limit));
  res.json({ success: true, notifications });
}));

router.put('/:id/read', asyncHandler(async (req, res) => {
  await Notification.findByIdAndUpdate(req.params.id, { $addToSet: { readBy: req.user._id } });
  res.json({ success: true, message: 'Marked as read' });
}));

router.put('/business/:businessId/read-all', asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { business: req.params.businessId, readBy: { $ne: req.user._id } },
    { $addToSet: { readBy: req.user._id } }
  );
  res.json({ success: true, message: 'All notifications marked as read' });
}));

module.exports = router;
