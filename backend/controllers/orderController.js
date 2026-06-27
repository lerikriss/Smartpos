const Order = require('../models/Order');
const Product = require('../models/Product');
const { Table, Recipe, InventoryKitchen, Notification } = require('../models/index');
const asyncHandler = require('../middleware/asyncHandler');

// @desc    Create order
// @route   POST /api/orders
exports.createOrder = asyncHandler(async (req, res) => {
  const { businessId, items, tableId, tableNumber, type, notes, customer } = req.body;

  // Enrich items with current product prices
  const enrichedItems = await Promise.all(items.map(async (item) => {
    const product = await Product.findById(item.product);
    if (!product) throw new Error(`Product ${item.product} not found`);
    if (!product.isAvailable) throw new Error(`${product.name} is not available`);
    return {
      product: product._id,
      name: product.name,
      price: product.price,
      quantity: item.quantity,
      notes: item.notes || '',
      modifiers: item.modifiers || []
    };
  }));

  const subtotal = enrichedItems.reduce((sum, item) => {
    const modTotal = item.modifiers?.reduce((s, m) => s + (m.price || 0), 0) || 0;
    return sum + (item.price + modTotal) * item.quantity;
  }, 0);

  const order = await Order.create({
    business: businessId,
    items: enrichedItems,
    subtotal,
    total: subtotal,
    table: tableId || null,
    tableNumber,
    type: type || 'dine-in',
    notes,
    customer,
    createdBy: req.user._id
  });

  // Update table status
  if (tableId) {
    await Table.findByIdAndUpdate(tableId, { status: 'occupied', currentOrder: order._id });
  }

  // Auto-deduct inventory via recipes
  await deductInventoryForOrder(order, businessId);

  // Create notification
  const notification = await Notification.create({
    business: businessId,
    type: 'new_order',
    title: 'New Order',
    message: `Order #${order.orderNumber} - Table ${tableNumber || 'Takeaway'}`,
    data: { orderId: order._id, orderNumber: order.orderNumber, tableNumber },
    targetRoles: ['manager', 'kitchen_staff', 'cashier'],
    priority: 'high'
  });

  // Emit real-time events
  req.io.to(`business:${businessId}`).emit('new_order', {
    order: await order.populate('items.product', 'name image'),
    notification
  });
  req.io.to(`kitchen:${businessId}`).emit('kitchen_new_order', { order });

  await order.populate('items.product', 'name image category');
  res.status(201).json({ success: true, message: 'Order created successfully', order });
});

// @desc    Get orders for a business
// @route   GET /api/orders/business/:businessId
exports.getOrders = asyncHandler(async (req, res) => {
  const { businessId } = req.params;
  const { status, date, page = 1, limit = 50, type } = req.query;

  const filter = { business: businessId };
  if (status) filter.status = status;
  if (type) filter.type = type;
  if (date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    filter.createdAt = { $gte: start, $lte: end };
  }

  const skip = (page - 1) * limit;
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('createdBy', 'name')
      .populate('table', 'number name')
      .populate('items.product', 'name image')
      .sort('-createdAt')
      .skip(skip)
      .limit(Number(limit)),
    Order.countDocuments(filter)
  ]);

  res.json({ success: true, count: orders.length, total, pages: Math.ceil(total / limit), orders });
});

// @desc    Get single order
// @route   GET /api/orders/:id
exports.getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('createdBy', 'name')
    .populate('table', 'number name section')
    .populate('items.product', 'name image category');

  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
  res.json({ success: true, order });
});

// @desc    Update order status
// @route   PUT /api/orders/:id/status
exports.updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, staffNotes } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  const prevStatus = order.status;
  order.status = status;
  if (staffNotes) order.staffNotes = staffNotes;
  if (status === 'completed') order.completedAt = new Date();
  if (status === 'cancelled') order.cancelledAt = new Date();
  if (status === 'served' && order.table) {
    await Table.findByIdAndUpdate(order.table, { status: 'free', currentOrder: null });
  }
  await order.save();

  // Emit socket update
  req.io.to(`business:${order.business}`).emit('order_update', {
    orderId: order._id,
    orderNumber: order.orderNumber,
    status,
    prevStatus,
    tableNumber: order.tableNumber
  });
  req.io.to(`kitchen:${order.business}`).emit('kitchen_order_update', {
    orderId: order._id,
    status
  });

  res.json({ success: true, message: 'Order status updated', order });
});

// @desc    Update individual item status (kitchen use)
// @route   PUT /api/orders/:id/items/:itemId/status
exports.updateItemStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  const item = order.items.id(req.params.itemId);
  if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

  item.status = status;

  // If all items are ready, auto-update order to ready
  const allReady = order.items.every(i => ['ready', 'served', 'cancelled'].includes(i.status));
  if (allReady && order.status === 'preparing') order.status = 'ready';

  await order.save();

  req.io.to(`business:${order.business}`).emit('order_item_update', {
    orderId: order._id,
    itemId: req.params.itemId,
    status
  });

  res.json({ success: true, order });
});

// @desc    Cancel order
// @route   PUT /api/orders/:id/cancel
exports.cancelOrder = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
  if (['completed', 'cancelled'].includes(order.status)) {
    return res.status(400).json({ success: false, message: 'Order cannot be cancelled' });
  }

  order.status = 'cancelled';
  order.cancelledAt = new Date();
  order.cancelReason = reason;
  await order.save();

  if (order.table) {
    await Table.findByIdAndUpdate(order.table, { status: 'free', currentOrder: null });
  }

  req.io.to(`business:${order.business}`).emit('order_cancelled', { orderId: order._id, orderNumber: order.orderNumber });
  res.json({ success: true, message: 'Order cancelled', order });
});

// @desc    Get live kitchen orders
// @route   GET /api/orders/kitchen/:businessId
exports.getKitchenOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({
    business: req.params.businessId,
    status: { $in: ['pending', 'confirmed', 'preparing', 'ready'] }
  })
    .populate('table', 'number name')
    .sort('createdAt');

  res.json({ success: true, count: orders.length, orders });
});

// Helper: deduct inventory using recipes
async function deductInventoryForOrder(order, businessId) {
  try {
    for (const item of order.items) {
      const recipe = await Recipe.findOne({ product: item.product, business: businessId, isActive: true })
        .populate('ingredients.kitchenItem');

      if (!recipe) continue;

      for (const ingredient of recipe.ingredients) {
        const deductQty = ingredient.quantity * item.quantity;
        await InventoryKitchen.findByIdAndUpdate(
          ingredient.kitchenItem._id,
          {
            $inc: { quantityAvailable: -deductQty, quantityUsed: deductQty }
          }
        );

        // Check low stock
        const kitchenItem = await InventoryKitchen.findById(ingredient.kitchenItem._id);
        if (kitchenItem && kitchenItem.quantityAvailable <= kitchenItem.reorderLevel) {
          await Notification.create({
            business: businessId,
            type: 'low_stock',
            title: 'Low Stock Alert',
            message: `${kitchenItem.name} is running low (${kitchenItem.quantityAvailable} ${kitchenItem.unit} remaining)`,
            data: { itemId: kitchenItem._id, itemName: kitchenItem.name },
            targetRoles: ['manager', 'store_staff'],
            priority: 'high'
          });
        }
      }
    }
    order.inventoryDeducted = true;
    await order.save({ validateBeforeSave: false });
  } catch (err) {
    console.error('Inventory deduction error:', err.message);
  }
}
