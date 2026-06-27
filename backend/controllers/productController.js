const Product = require('../models/Product');
const asyncHandler = require('../middleware/asyncHandler');

// @desc    Create product
// @route   POST /api/products
exports.createProduct = asyncHandler(async (req, res) => {
  req.body.business = req.body.businessId;
  const product = await Product.create(req.body);
  res.status(201).json({ success: true, message: 'Product created', product });
});

// @desc    Get products for a business
// @route   GET /api/products/business/:businessId
exports.getProducts = asyncHandler(async (req, res) => {
  const { category, available, featured, search, page = 1, limit = 100 } = req.query;
  const filter = { business: req.params.businessId };

  if (category) filter.category = category;
  if (available !== undefined) filter.isAvailable = available === 'true';
  if (featured !== undefined) filter.isFeatured = featured === 'true';
  if (search) filter.name = { $regex: search, $options: 'i' };

  const skip = (page - 1) * limit;
  const [products, total] = await Promise.all([
    Product.find(filter).sort('sortOrder name').skip(skip).limit(Number(limit)),
    Product.countDocuments(filter)
  ]);

  // Group by category
  const categories = [...new Set(products.map(p => p.category))];

  res.json({ success: true, count: products.length, total, categories, products });
});

// @desc    Get single product
// @route   GET /api/products/:id
exports.getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, product });
});

// @desc    Update product
// @route   PUT /api/products/:id
exports.updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, message: 'Product updated', product });
});

// @desc    Delete product
// @route   DELETE /api/products/:id
exports.deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, message: 'Product deleted' });
});

// @desc    Get by barcode
// @route   GET /api/products/barcode/:code
exports.getByBarcode = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ barcode: req.params.code });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, product });
});

// @desc    Bulk update availability
// @route   PUT /api/products/bulk/availability
exports.bulkUpdateAvailability = asyncHandler(async (req, res) => {
  const { productIds, isAvailable } = req.body;
  await Product.updateMany({ _id: { $in: productIds } }, { isAvailable });
  res.json({ success: true, message: `${productIds.length} products updated` });
});

// @desc    Get categories for a business
// @route   GET /api/products/business/:businessId/categories
exports.getCategories = asyncHandler(async (req, res) => {
  const categories = await Product.distinct('category', { business: req.params.businessId });
  res.json({ success: true, categories });
});
