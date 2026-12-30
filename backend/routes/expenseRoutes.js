const express = require('express');
const router = express.Router();
const {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
} = require('../controllers/expenseController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

router
  .route('/')
  .get(authorize('owner', 'manager'), getExpenses)
  .post(authorize('owner', 'manager'), createExpense);

router
  .route('/:id')
  .put(authorize('owner', 'manager'), updateExpense)
  .delete(authorize('owner', 'manager'), deleteExpense);

module.exports = router;
