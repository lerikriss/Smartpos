const express = require('express');
const router = express.Router();
const { createBusiness, getMyBusinesses, getBusiness, updateBusiness, deleteBusiness, addStaff, getStaff, updateFeatures } = require('../controllers/businessController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.route('/').get(getMyBusinesses).post(authorize('owner'), createBusiness);
router.route('/:id').get(getBusiness).put(updateBusiness).delete(authorize('owner'), deleteBusiness);
router.put('/:id/features', updateFeatures);
router.route('/:id/staff').get(getStaff).post(addStaff);

module.exports = router;
