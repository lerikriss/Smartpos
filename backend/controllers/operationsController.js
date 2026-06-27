const { InventoryStore, InventoryKitchen, Transfer, Recipe, Table, WaiterCall, Payment, Notification } = require('../models/index');
const Order = require('../models/Order');
const asyncHandler = require('../middleware/asyncHandler');
const { v4: uuidv4 } = require('uuid');

// ==================== INVENTORY STORE ====================

exports.getStoreInventory = asyncHandler(async (req, res) => {
  const { businessId } = req.params;
  const { lowStock, search, category } = req.query;
  const filter = { business: businessId, isActive: true };
  if (search) filter.name = { $regex: search, $options: 'i' };
  if (category) filter.category = category;

  const items = await InventoryStore.find(filter).sort('category name');
  const result = lowStock === 'true'
    ? items.filter(i => i.quantityInStock <= i.reorderLevel)
    : items;

  res.json({ success: true, count: result.length, items: result });
});

exports.createStoreItem = asyncHandler(async (req, res) => {
  req.body.business = req.body.businessId;
  const item = await InventoryStore.create(req.body);
  res.status(201).json({ success: true, message: 'Inventory item created', item });
});

exports.updateStoreItem = asyncHandler(async (req, res) => {
  const item = await InventoryStore.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
  res.json({ success: true, message: 'Item updated', item });
});

exports.restockItem = asyncHandler(async (req, res) => {
  const { quantity, notes } = req.body;
  const item = await InventoryStore.findById(req.params.id);
  if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

  item.quantityInStock += Number(quantity);
  item.quantityReceived += Number(quantity);
  item.lastRestocked = new Date();
  await item.save();

  req.io.to(`business:${item.business}`).emit('inventory_update', { type: 'restock', item });
  res.json({ success: true, message: 'Stock updated', item });
});

exports.recordWaste = asyncHandler(async (req, res) => {
  const { quantity, reason } = req.body;
  const item = await InventoryStore.findById(req.params.id);
  if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
  if (item.quantityInStock < quantity) {
    return res.status(400).json({ success: false, message: 'Cannot waste more than available stock' });
  }
  item.quantityInStock -= Number(quantity);
  item.quantityWasted += Number(quantity);
  await item.save();
  res.json({ success: true, message: 'Waste recorded', item });
});

exports.deleteStoreItem = asyncHandler(async (req, res) => {
  await InventoryStore.findByIdAndUpdate(req.params.id, { isActive: false });
  res.json({ success: true, message: 'Item removed' });
});

// ==================== INVENTORY KITCHEN ====================

exports.getKitchenInventory = asyncHandler(async (req, res) => {
  const items = await InventoryKitchen.find({ business: req.params.businessId })
    .populate('storeItem', 'name sku')
    .sort('name');
  res.json({ success: true, count: items.length, items });
});

exports.createKitchenItem = asyncHandler(async (req, res) => {
  req.body.business = req.body.businessId;
  const item = await InventoryKitchen.create(req.body);
  res.status(201).json({ success: true, message: 'Kitchen item created', item });
});

exports.updateKitchenItem = asyncHandler(async (req, res) => {
  const item = await InventoryKitchen.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
  res.json({ success: true, message: 'Kitchen item updated', item });
});

// ==================== TRANSFERS ====================

exports.createTransfer = asyncHandler(async (req, res) => {
  const { businessId, storeItemId, kitchenItemId, quantity, notes } = req.body;

  const storeItem = await InventoryStore.findById(storeItemId);
  if (!storeItem) return res.status(404).json({ success: false, message: 'Store item not found' });
  if (storeItem.quantityInStock < quantity) {
    return res.status(400).json({ success: false, message: `Insufficient stock. Available: ${storeItem.quantityInStock} ${storeItem.unit}` });
  }

  // Deduct from store
  storeItem.quantityInStock -= Number(quantity);
  storeItem.quantityTransferred += Number(quantity);
  await storeItem.save();

  // Add to kitchen
  const kitchenItem = await InventoryKitchen.findByIdAndUpdate(
    kitchenItemId,
    { $inc: { quantityAvailable: quantity } },
    { new: true }
  );

  const transfer = await Transfer.create({
    business: businessId,
    storeItem: storeItemId,
    kitchenItem: kitchenItemId,
    quantity,
    unit: storeItem.unit,
    notes,
    transferredBy: req.user._id,
    status: 'completed'
  });

  req.io.to(`business:${businessId}`).emit('inventory_update', { type: 'transfer', transfer, storeItem, kitchenItem });
  res.status(201).json({ success: true, message: 'Transfer completed', transfer, storeItem, kitchenItem });
});

exports.getTransfers = asyncHandler(async (req, res) => {
  const transfers = await Transfer.find({ business: req.params.businessId })
    .populate('storeItem', 'name unit')
    .populate('kitchenItem', 'name unit')
    .populate('transferredBy', 'name')
    .sort('-createdAt')
    .limit(100);
  res.json({ success: true, count: transfers.length, transfers });
});

// ==================== RECIPES ====================

exports.createRecipe = asyncHandler(async (req, res) => {
  req.body.business = req.body.businessId;
  const recipe = await Recipe.create(req.body);
  await recipe.populate('product', 'name').populate('ingredients.kitchenItem', 'name unit');
  res.status(201).json({ success: true, message: 'Recipe created', recipe });
});

exports.getRecipes = asyncHandler(async (req, res) => {
  const recipes = await Recipe.find({ business: req.params.businessId })
    .populate('product', 'name image price')
    .populate('ingredients.kitchenItem', 'name unit quantityAvailable');
  res.json({ success: true, count: recipes.length, recipes });
});

exports.getRecipe = asyncHandler(async (req, res) => {
  const recipe = await Recipe.findById(req.params.id)
    .populate('product', 'name image price')
    .populate('ingredients.kitchenItem', 'name unit quantityAvailable');
  if (!recipe) return res.status(404).json({ success: false, message: 'Recipe not found' });
  res.json({ success: true, recipe });
});

exports.updateRecipe = asyncHandler(async (req, res) => {
  const recipe = await Recipe.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!recipe) return res.status(404).json({ success: false, message: 'Recipe not found' });
  res.json({ success: true, message: 'Recipe updated', recipe });
});

exports.deleteRecipe = asyncHandler(async (req, res) => {
  await Recipe.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Recipe deleted' });
});

// ==================== TABLES ====================

exports.getTables = asyncHandler(async (req, res) => {
  const tables = await Table.find({ business: req.params.businessId, isActive: true })
    .populate('currentOrder', 'orderNumber status total createdAt')
    .sort('number');
  res.json({ success: true, count: tables.length, tables });
});

exports.createTable = asyncHandler(async (req, res) => {
  req.body.business = req.body.businessId;
  const table = await Table.create(req.body);
  res.status(201).json({ success: true, message: 'Table created', table });
});

exports.updateTable = asyncHandler(async (req, res) => {
  const table = await Table.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
  res.json({ success: true, message: 'Table updated', table });
});

exports.updateTableStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const table = await Table.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
  req.io.to(`business:${table.business}`).emit('table_update', { tableId: table._id, status });
  res.json({ success: true, table });
});

exports.deleteTable = asyncHandler(async (req, res) => {
  await Table.findByIdAndUpdate(req.params.id, { isActive: false });
  res.json({ success: true, message: 'Table removed' });
});

// ==================== WAITER CALLS ====================

exports.createWaiterCall = asyncHandler(async (req, res) => {
  const { businessId, tableId, tableNumber, message, priority } = req.body;
  const call = await WaiterCall.create({ business: businessId, table: tableId, tableNumber, message, priority });

  const notification = await Notification.create({
    business: businessId,
    type: 'waiter_call',
    title: '🛎️ Waiter Requested',
    message: `Table ${tableNumber} needs assistance`,
    data: { callId: call._id, tableNumber, tableId },
    targetRoles: ['waiter', 'manager'],
    priority: 'urgent'
  });

  req.io.to(`business:${businessId}`).emit('waiter_call', { call, notification });
  res.status(201).json({ success: true, message: 'Waiter called', call });
});

exports.getWaiterCalls = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = { business: req.params.businessId };
  if (status) filter.status = status;
  const calls = await WaiterCall.find(filter).populate('table', 'number name').sort('-createdAt').limit(50);
  res.json({ success: true, count: calls.length, calls });
});

exports.resolveWaiterCall = asyncHandler(async (req, res) => {
  const call = await WaiterCall.findByIdAndUpdate(
    req.params.id,
    { status: 'resolved', resolvedBy: req.user._id, resolvedAt: new Date() },
    { new: true }
  );
  if (!call) return res.status(404).json({ success: false, message: 'Waiter call not found' });
  req.io.to(`business:${call.business}`).emit('waiter_call_resolved', { callId: call._id });
  res.json({ success: true, message: 'Call resolved', call });
});

exports.acknowledgeWaiterCall = asyncHandler(async (req, res) => {
  const call = await WaiterCall.findByIdAndUpdate(
    req.params.id,
    { status: 'acknowledged', acknowledgedAt: new Date() },
    { new: true }
  );
  req.io.to(`business:${call.business}`).emit('waiter_call_acknowledged', { callId: call._id });
  res.json({ success: true, call });
});

// ==================== PAYMENTS ====================

exports.createPayment = asyncHandler(async (req, res) => {
  const { orderId, businessId, amount, method, cashReceived, tip, notes } = req.body;

  const order = await Order.findById(orderId);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  const changeDue = method === 'cash' && cashReceived ? cashReceived - amount : 0;
  const reference = `PAY-${uuidv4().split('-')[0].toUpperCase()}`;

  const payment = await Payment.create({
    business: businessId,
    order: orderId,
    orderNumber: order.orderNumber,
    amount,
    method,
    cashReceived: cashReceived || null,
    changeDue: changeDue > 0 ? changeDue : 0,
    tip: tip || 0,
    notes,
    reference,
    status: 'completed',
    completedAt: new Date(),
    processedBy: req.user._id
  });

  // Update order payment status
  const totalPaid = amount + (tip || 0);
  order.paymentStatus = totalPaid >= order.total ? 'paid' : 'partial';
  order.paymentMethod = method;
  if (order.paymentStatus === 'paid') order.status = 'completed';
  await order.save();

  // Free the table
  if (order.table && order.paymentStatus === 'paid') {
    await Table.findByIdAndUpdate(order.table, { status: 'free', currentOrder: null });
  }

  // Emit event
  req.io.to(`business:${businessId}`).emit('payment_success', {
    orderId: order._id,
    orderNumber: order.orderNumber,
    amount,
    method,
    reference
  });

  res.status(201).json({ success: true, message: 'Payment processed', payment, changeDue });
});

exports.getPayments = asyncHandler(async (req, res) => {
  const { date, method, page = 1, limit = 50 } = req.query;
  const filter = { business: req.params.businessId };
  if (method) filter.method = method;
  if (date) {
    const start = new Date(date); start.setHours(0, 0, 0, 0);
    const end = new Date(date); end.setHours(23, 59, 59, 999);
    filter.createdAt = { $gte: start, $lte: end };
  }
  const skip = (page - 1) * limit;
  const [payments, total] = await Promise.all([
    Payment.find(filter).populate('processedBy', 'name').sort('-createdAt').skip(skip).limit(Number(limit)),
    Payment.countDocuments(filter)
  ]);
  res.json({ success: true, count: payments.length, total, payments });
});

exports.getPaymentSummary = asyncHandler(async (req, res) => {
  const { date } = req.query;
  const start = date ? new Date(date) : new Date(); start.setHours(0, 0, 0, 0);
  const end = date ? new Date(date) : new Date(); end.setHours(23, 59, 59, 999);

  const summary = await Payment.aggregate([
    { $match: { business: require('mongoose').Types.ObjectId(req.params.businessId), status: 'completed', createdAt: { $gte: start, $lte: end } } },
    { $group: { _id: '$method', total: { $sum: '$amount' }, count: { $sum: 1 } } }
  ]);

  const grandTotal = summary.reduce((s, g) => s + g.total, 0);
  res.json({ success: true, summary, grandTotal });
});
