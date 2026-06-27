const express = require('express');
const ops = require('../controllers/operationsController');
const { protect, authorize } = require('../middleware/auth');

// =========== TABLE ROUTES ===========
const tableRouter = express.Router();
tableRouter.use(protect);
tableRouter.get('/business/:businessId', ops.getTables);
tableRouter.post('/', ops.createTable);
tableRouter.put('/:id', ops.updateTable);
tableRouter.put('/:id/status', ops.updateTableStatus);
tableRouter.delete('/:id', ops.deleteTable);
module.exports.tableRouter = tableRouter;

// =========== WAITER CALL ROUTES ===========
const waiterCallRouter = express.Router();
waiterCallRouter.use(protect);
waiterCallRouter.post('/', ops.createWaiterCall);
waiterCallRouter.get('/business/:businessId', ops.getWaiterCalls);
waiterCallRouter.put('/:id/resolve', ops.resolveWaiterCall);
waiterCallRouter.put('/:id/acknowledge', ops.acknowledgeWaiterCall);
module.exports.waiterCallRouter = waiterCallRouter;

// =========== INVENTORY ROUTES ===========
const inventoryRouter = express.Router();
inventoryRouter.use(protect);
// Store inventory
inventoryRouter.get('/store/business/:businessId', ops.getStoreInventory);
inventoryRouter.post('/store', ops.createStoreItem);
inventoryRouter.put('/store/:id', ops.updateStoreItem);
inventoryRouter.put('/store/:id/restock', ops.restockItem);
inventoryRouter.put('/store/:id/waste', ops.recordWaste);
inventoryRouter.delete('/store/:id', ops.deleteStoreItem);
// Kitchen inventory
inventoryRouter.get('/kitchen/business/:businessId', ops.getKitchenInventory);
inventoryRouter.post('/kitchen', ops.createKitchenItem);
inventoryRouter.put('/kitchen/:id', ops.updateKitchenItem);
module.exports.inventoryRouter = inventoryRouter;

// =========== TRANSFER ROUTES ===========
const transferRouter = express.Router();
transferRouter.use(protect);
transferRouter.post('/', ops.createTransfer);
transferRouter.get('/business/:businessId', ops.getTransfers);
module.exports.transferRouter = transferRouter;

// =========== RECIPE ROUTES ===========
const recipeRouter = express.Router();
recipeRouter.use(protect);
recipeRouter.post('/', ops.createRecipe);
recipeRouter.get('/business/:businessId', ops.getRecipes);
recipeRouter.get('/:id', ops.getRecipe);
recipeRouter.put('/:id', ops.updateRecipe);
recipeRouter.delete('/:id', ops.deleteRecipe);
module.exports.recipeRouter = recipeRouter;

// =========== PAYMENT ROUTES ===========
const paymentRouter = express.Router();
paymentRouter.use(protect);
paymentRouter.post('/', ops.createPayment);
paymentRouter.get('/business/:businessId', ops.getPayments);
paymentRouter.get('/business/:businessId/summary', ops.getPaymentSummary);
module.exports.paymentRouter = paymentRouter;
