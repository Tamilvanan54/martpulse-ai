const express = require('express');
const router = express.Router();
const {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} = require('../controllers/customerController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

router
  .route('/')
  .get(getCustomers)
  .post(authorize('owner', 'manager', 'cashier'), createCustomer);

router
  .route('/:id')
  .put(authorize('owner', 'manager', 'cashier'), updateCustomer)
  .delete(authorize('owner', 'manager'), deleteCustomer);

module.exports = router;
