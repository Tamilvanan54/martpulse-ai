const express = require('express');
const router = express.Router();
const { getSales, getSaleById, createSale } = require('../controllers/saleController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

router.route('/').get(getSales).post(authorize('owner', 'manager', 'cashier'), createSale);
router.route('/:id').get(getSaleById);

module.exports = router;
