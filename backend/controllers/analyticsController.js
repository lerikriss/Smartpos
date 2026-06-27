const Order = require('../models/Order');
const Payment = require('../models/index').Payment;
const Product = require('../models/Product');
const { InventoryStore } = require('../models/index');
const Business = require('../models/Business');
const mongoose = require('mongoose');
const asyncHandler = require('../middleware/asyncHandler');

// @desc    Get business dashboard summary
// @route   GET /api/analytics/business/:businessId/summary
exports.getBusinessSummary = asyncHandler(async (req, res) => {
  const { businessId } = req.params;
  const { period = 'today' } = req.query;
  const { start, end } = getDateRange(period);
  const bId = mongoose.Types.ObjectId(businessId);

  const [
    revenueData,
    orderStats,
    topProducts,
    recentOrders
  ] = await Promise.all([
    // Revenue aggregation
    Payment.aggregate([
      { $match: { business: bId, status: 'completed', createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
    ]),
    // Order stats
    Order.aggregate([
      { $match: { business: bId, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]),
    // Top selling products
    Order.aggregate([
      { $match: { business: bId, status: { $in: ['completed', 'served'] }, createdAt: { $gte: start, $lte: end } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, totalQty: { $sum: '$items.quantity' }, totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      { $sort: { totalQty: -1 } },
      { $limit: 10 }
    ]),
    // Recent orders
    Order.find({ business: businessId })
      .sort('-createdAt')
      .limit(10)
      .populate('createdBy', 'name')
      .populate('table', 'number')
  ]);

  const revenue = revenueData[0] || { total: 0, count: 0 };
  const orderStatusMap = {};
  orderStats.forEach(s => orderStatusMap[s._id] = s.count);

  res.json({
    success: true,
    period,
    summary: {
      totalRevenue: revenue.total,
      totalTransactions: revenue.count,
      totalOrders: orderStats.reduce((s, o) => s + o.count, 0),
      completedOrders: orderStatusMap.completed || 0,
      pendingOrders: (orderStatusMap.pending || 0) + (orderStatusMap.confirmed || 0),
      preparingOrders: orderStatusMap.preparing || 0,
      cancelledOrders: orderStatusMap.cancelled || 0
    },
    topProducts,
    recentOrders
  });
});

// @desc    Get sales chart data
// @route   GET /api/analytics/business/:businessId/sales-chart
exports.getSalesChart = asyncHandler(async (req, res) => {
  const { businessId } = req.params;
  const { period = '7days' } = req.query;
  const bId = mongoose.Types.ObjectId(businessId);

  let groupFormat, days;
  if (period === '7days') { days = 7; groupFormat = '%Y-%m-%d'; }
  else if (period === '30days') { days = 30; groupFormat = '%Y-%m-%d'; }
  else if (period === '12months') { days = 365; groupFormat = '%Y-%m'; }

  const start = new Date();
  start.setDate(start.getDate() - days);

  const data = await Payment.aggregate([
    { $match: { business: bId, status: 'completed', createdAt: { $gte: start } } },
    {
      $group: {
        _id: { $dateToString: { format: groupFormat, date: '$createdAt' } },
        revenue: { $sum: '$amount' },
        transactions: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  const orderData = await Order.aggregate([
    { $match: { business: bId, createdAt: { $gte: start } } },
    {
      $group: {
        _id: { $dateToString: { format: groupFormat, date: '$createdAt' } },
        orders: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  res.json({ success: true, period, salesData: data, orderData });
});

// @desc    Get revenue breakdown by payment method
// @route   GET /api/analytics/business/:businessId/payment-methods
exports.getPaymentMethodBreakdown = asyncHandler(async (req, res) => {
  const { businessId } = req.params;
  const { period = 'today' } = req.query;
  const { start, end } = getDateRange(period);
  const bId = mongoose.Types.ObjectId(businessId);

  const data = await Payment.aggregate([
    { $match: { business: bId, status: 'completed', createdAt: { $gte: start, $lte: end } } },
    { $group: { _id: '$method', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { total: -1 } }
  ]);

  res.json({ success: true, breakdown: data });
});

// @desc    Get category sales breakdown
// @route   GET /api/analytics/business/:businessId/category-sales
exports.getCategorySales = asyncHandler(async (req, res) => {
  const { businessId } = req.params;
  const { period = '7days' } = req.query;
  const days = period === '7days' ? 7 : period === '30days' ? 30 : 1;
  const start = new Date(); start.setDate(start.getDate() - days);
  const bId = mongoose.Types.ObjectId(businessId);

  const data = await Order.aggregate([
    { $match: { business: bId, status: { $in: ['completed', 'served'] }, createdAt: { $gte: start } } },
    { $unwind: '$items' },
    {
      $lookup: {
        from: 'products', localField: 'items.product', foreignField: '_id', as: 'productInfo'
      }
    },
    { $unwind: { path: '$productInfo', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: '$productInfo.category',
        totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        totalQty: { $sum: '$items.quantity' }
      }
    },
    { $sort: { totalRevenue: -1 } }
  ]);

  res.json({ success: true, categorySales: data });
});

// @desc    Get inventory analytics
// @route   GET /api/analytics/business/:businessId/inventory
exports.getInventoryAnalytics = asyncHandler(async (req, res) => {
  const items = await InventoryStore.find({ business: req.params.businessId, isActive: true });

  const lowStock = items.filter(i => i.quantityInStock <= i.reorderLevel);
  const totalValue = items.reduce((s, i) => s + (i.quantityInStock * i.costPrice), 0);
  const totalWaste = items.reduce((s, i) => s + i.quantityWasted, 0);
  const categories = {};
  items.forEach(i => {
    categories[i.category] = (categories[i.category] || 0) + i.quantityInStock;
  });

  res.json({
    success: true,
    totalItems: items.length,
    lowStockCount: lowStock.length,
    lowStockItems: lowStock,
    totalInventoryValue: totalValue,
    totalWasteQuantity: totalWaste,
    categoryBreakdown: Object.entries(categories).map(([cat, qty]) => ({ category: cat, quantity: qty }))
  });
});

// @desc    Get hourly heatmap data
// @route   GET /api/analytics/business/:businessId/hourly
exports.getHourlyData = asyncHandler(async (req, res) => {
  const { period = '7days' } = req.query;
  const days = period === '7days' ? 7 : 30;
  const start = new Date(); start.setDate(start.getDate() - days);
  const bId = mongoose.Types.ObjectId(req.params.businessId);

  const data = await Order.aggregate([
    { $match: { business: bId, createdAt: { $gte: start } } },
    {
      $group: {
        _id: { hour: { $hour: '$createdAt' }, dayOfWeek: { $dayOfWeek: '$createdAt' } },
        count: { $sum: 1 },
        revenue: { $sum: '$total' }
      }
    },
    { $sort: { '_id.dayOfWeek': 1, '_id.hour': 1 } }
  ]);

  res.json({ success: true, hourlyData: data });
});

// @desc    Get owner-level multi-business analytics
// @route   GET /api/analytics/owner/summary
exports.getOwnerSummary = asyncHandler(async (req, res) => {
  const businesses = await Business.find({ owner: req.user._id });
  const bIds = businesses.map(b => b._id);
  const { period = 'today' } = req.query;
  const { start, end } = getDateRange(period);

  const [revenueByBusiness, ordersByBusiness] = await Promise.all([
    Payment.aggregate([
      { $match: { business: { $in: bIds }, status: 'completed', createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: '$business',
          revenue: { $sum: '$amount' },
          transactions: { $sum: 1 }
        }
      }
    ]),
    Order.aggregate([
      { $match: { business: { $in: bIds }, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: '$business', orders: { $sum: 1 } } }
    ])
  ]);

  // Merge with business names
  const revenueMap = {};
  revenueByBusiness.forEach(r => revenueMap[r._id] = r);
  const orderMap = {};
  ordersByBusiness.forEach(o => orderMap[o._id] = o);

  const businessStats = businesses.map(b => ({
    business: { _id: b._id, name: b.name, type: b.type, logo: b.logo },
    revenue: revenueMap[b._id]?.revenue || 0,
    transactions: revenueMap[b._id]?.transactions || 0,
    orders: orderMap[b._id]?.orders || 0
  }));

  const totalRevenue = businessStats.reduce((s, b) => s + b.revenue, 0);
  const totalOrders = businessStats.reduce((s, b) => s + b.orders, 0);

  res.json({
    success: true,
    period,
    totalBusinesses: businesses.length,
    totalRevenue,
    totalOrders,
    businessStats: businessStats.sort((a, b) => b.revenue - a.revenue)
  });
});

// Helper: get start/end date based on period string
function getDateRange(period) {
  const now = new Date();
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  let start = new Date(now); start.setHours(0, 0, 0, 0);

  if (period === 'yesterday') {
    start.setDate(start.getDate() - 1);
    end.setDate(end.getDate() - 1);
    end.setHours(23, 59, 59, 999);
  } else if (period === 'week') {
    start.setDate(start.getDate() - 7);
  } else if (period === 'month') {
    start.setDate(1);
  } else if (period === 'year') {
    start = new Date(now.getFullYear(), 0, 1);
  }
  return { start, end };
}
