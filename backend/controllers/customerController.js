const Customer = require('../models/Customer');

// @desc    Get all customers
// @route   GET /api/customers
// @access  Private
const getCustomers = async (req, res, next) => {
  try {
    const { search, duesOnly } = req.query;
    const filter = {};

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { phone: regex }];
    }

    if (duesOnly === 'true') {
      filter.pendingDue = { $gt: 0 };
    }

    const customers = await Customer.find(filter).sort({ totalSpent: -1 });
    const totalPendingDue = customers.reduce((sum, c) => sum + (c.pendingDue || 0), 0);
    const repeatBuyers = customers.filter((c) => c.visitCount >= 3).length;

    res.json({
      count: customers.length,
      totalPendingDue: Math.round(totalPendingDue * 100) / 100,
      repeatBuyers,
      customers,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create customer
// @route   POST /api/customers
// @access  Private (owner, manager, cashier)
const createCustomer = async (req, res, next) => {
  try {
    const { name, phone, pendingDue } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ message: 'Name and phone are required' });
    }

    const customer = await Customer.create({
      name,
      phone,
      pendingDue: pendingDue ? Number(pendingDue) : 0,
      totalSpent: 0,
      visitCount: 0,
      lastVisit: new Date(),
    });

    res.status(201).json(customer);
  } catch (error) {
    next(error);
  }
};

// @desc    Update customer (including settling dues)
// @route   PUT /api/customers/:id
// @access  Private (owner, manager, cashier)
const updateCustomer = async (req, res, next) => {
  try {
    const { name, phone, pendingDue, paymentAmount } = req.body;
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    if (name !== undefined) customer.name = name;
    if (phone !== undefined) customer.phone = phone;
    if (paymentAmount !== undefined && Number(paymentAmount) > 0) {
      customer.pendingDue = Math.max(0, Math.round((customer.pendingDue - Number(paymentAmount)) * 100) / 100);
    } else if (pendingDue !== undefined) {
      customer.pendingDue = Math.max(0, Number(pendingDue));
    }

    await customer.save();
    res.json(customer);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete customer
// @route   DELETE /api/customers/:id
// @access  Private (owner, manager)
const deleteCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.findByIdAndDelete(req.params.id);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }
    res.json({ message: 'Customer deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getCustomers, createCustomer, updateCustomer, deleteCustomer };
