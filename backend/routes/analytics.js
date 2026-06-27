// routes/analytics.js
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');
router.use(protect);
router.get('/owner/summary', authorize('owner'), ctrl.getOwnerSummary);
router.get('/business/:businessId/summary', ctrl.getBusinessSummary);
router.get('/business/:businessId/sales-chart', ctrl.getSalesChart);
router.get('/business/:businessId/payment-methods', ctrl.getPaymentMethodBreakdown);
router.get('/business/:businessId/category-sales', ctrl.getCategorySales);
router.get('/business/:businessId/inventory', ctrl.getInventoryAnalytics);
router.get('/business/:businessId/hourly', ctrl.getHourlyData);
module.exports = router;
