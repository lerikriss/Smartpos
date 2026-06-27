// ============ routes/product.js ============
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/productController');
const { protect } = require('../middleware/auth');
router.use(protect);
router.route('/').post(ctrl.createProduct);
router.get('/business/:businessId', ctrl.getProducts);
router.get('/business/:businessId/categories', ctrl.getCategories);
router.get('/barcode/:code', ctrl.getByBarcode);
router.put('/bulk/availability', ctrl.bulkUpdateAvailability);
router.route('/:id').get(ctrl.getProduct).put(ctrl.updateProduct).delete(ctrl.deleteProduct);
module.exports = router;
