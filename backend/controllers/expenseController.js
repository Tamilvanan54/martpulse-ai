const Expense = require('../models/Expense');
const { upsertActiveAlert } = require('../utils/alertHelper');

// @desc    Get expenses with optional month (YYYY-MM) and category filters
// @route   GET /api/expenses
// @access  Private (owner, manager)
const getExpenses = async (req, res, next) => {
  try {
    const { month, category } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const [year, m] = month.split('-').map(Number);
      const start = new Date(year, m - 1, 1);
      const end = new Date(year, m, 1);
      filter.date = { $gte: start, $lt: end };
    }

    const expenses = await Expense.find(filter)
      .populate('addedBy', 'name role')
      .sort({ date: -1 });

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);
    const byCategory = expenses.reduce((acc, e) => {
      acc[e.category] = (acc[e.category] || 0) + e.amount;
      return acc;
    }, {});

    res.json({
      count: expenses.length,
      total,
      byCategory,
      expenses,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create expense
// @route   POST /api/expenses
// @access  Private (owner, manager)
const createExpense = async (req, res, next) => {
  try {
    const { title, category, amount, date, notes } = req.body;
    if (!title || !category || !amount) {
      return res.status(400).json({ message: 'Title, category, and amount are required' });
    }

    const expense = await Expense.create({
      title,
      category,
      amount: Number(amount),
      date: date ? new Date(date) : new Date(),
      notes: notes || '',
      addedBy: req.user._id,
    });

    // Check if this single expense creates a spike vs previous month
    const expDate = new Date(expense.date);
    const startOfCurr = new Date(expDate.getFullYear(), expDate.getMonth(), 1);
    const startOfPrev = new Date(expDate.getFullYear(), expDate.getMonth() - 1, 1);

    const [currAgg, prevAgg] = await Promise.all([
      Expense.aggregate([
        { $match: { category, date: { $gte: startOfCurr } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { category, date: { $gte: startOfPrev, $lt: startOfCurr } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);

    const currTotal = currAgg[0]?.total || 0;
    const prevTotal = prevAgg[0]?.total || 0;
    if (prevTotal > 0 && currTotal > prevTotal * 1.25 && currTotal - prevTotal >= 1500) {
      const pct = Math.round(((currTotal - prevTotal) / prevTotal) * 100);
      await upsertActiveAlert({
        type: 'EXPENSE_SPIKE',
        message: `${category} expenses spiked ${pct}% vs last month (₹${currTotal.toLocaleString('en-IN')} vs ₹${prevTotal.toLocaleString('en-IN')}).`,
        severity: pct >= 40 ? 'high' : 'medium',
        referenceKey: `EXPENSE_SPIKE:${category}:${expDate.getFullYear()}-${expDate.getMonth() + 1}`,
      });
    }

    const populated = await Expense.findById(expense._id).populate('addedBy', 'name role');
    res.status(201).json(populated);
  } catch (error) {
    next(error);
  }
};

// @desc    Update expense
// @route   PUT /api/expenses/:id
// @access  Private (owner, manager)
const updateExpense = async (req, res, next) => {
  try {
    const expense = await Expense.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).populate('addedBy', 'name role');

    if (!expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }
    res.json(expense);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete expense
// @route   DELETE /api/expenses/:id
// @access  Private (owner, manager)
const deleteExpense = async (req, res, next) => {
  try {
    const expense = await Expense.findByIdAndDelete(req.params.id);
    if (!expense) {
      return res.status(404).json({ message: 'Expense not found' });
    }
    res.json({ message: 'Expense deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getExpenses, createExpense, updateExpense, deleteExpense };
