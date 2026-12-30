const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Customer = require('../models/Customer');
const { checkProductLowStockAlert } = require('../utils/alertHelper');

const generateInvoiceNo = async () => {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const randomPart = String(Math.floor(1000 + Math.random() * 9000));
  const candidate = `MP-${ym}-${randomPart}`;
  const exists = await Sale.findOne({ invoiceNo: candidate });
  if (exists) {
    return `MP-${ym}-${Date.now().toString().slice(-5)}`;
  }
  return candidate;
};

// @desc    Get recent sales
// @route   GET /api/sales
// @access  Private
const getSales = async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const sales = await Sale.find()
      .populate('cashierId', 'name role')
      .populate('customerId', 'name phone')
      .sort({ soldAt: -1 })
      .limit(limit);

    res.json({ count: sales.length, sales });
  } catch (error) {
    next(error);
  }
};

// @desc    Get sale by ID
// @route   GET /api/sales/:id
// @access  Private
const getSaleById = async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .populate('cashierId', 'name email role')
      .populate('customerId', 'name phone pendingDue');
    if (!sale) {
      return res.status(404).json({ message: 'Sale invoice not found' });
    }
    res.json(sale);
  } catch (error) {
    next(error);
  }
};

// @desc    Create new POS sale invoice, decrement stock, update customer & trigger LOW_STOCK alert
// @route   POST /api/sales
// @access  Private (owner, manager, cashier)
const createSale = async (req, res, next) => {
  try {
    const { items, paymentMode, customerId, addToDue } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Cart cannot be empty' });
    }

    if (!['UPI', 'Cash', 'Card'].includes(paymentMode)) {
      return res.status(400).json({ message: 'Invalid payment mode. Use UPI, Cash, or Card.' });
    }

    const saleItems = [];
    const productsToUpdate = [];
    let totalSubtotal = 0;
    let totalGst = 0;

    for (const item of items) {
      const qty = Number(item.qty);
      if (!item.productId || !Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ message: 'Each item must include valid productId and positive qty' });
      }

      const product = await Product.findById(item.productId);
      if (!product) {
        return res.status(404).json({ message: `Product not found for ID ${item.productId}` });
      }

      if (product.stockQty < qty) {
        return res.status(400).json({
          message: `Insufficient stock for ${product.name}. Available: ${product.stockQty}, Requested: ${qty}`,
        });
      }

      const unitPrice = product.sellingPrice;
      const lineBase = unitPrice * qty;
      const lineGst = Math.round(((lineBase * (product.gstPercent || 0)) / 100) * 100) / 100;
      const subtotal = Math.round((lineBase + lineGst) * 100) / 100;

      totalSubtotal += lineBase;
      totalGst += lineGst;

      saleItems.push({
        productId: product._id,
        name: product.name,
        qty,
        unitPrice,
        gstPercent: product.gstPercent || 0,
        subtotal,
      });

      productsToUpdate.push({ product, qty });
    }

    const totalAmount = Math.round((totalSubtotal + totalGst) * 100) / 100;
    const gstAmount = Math.round(totalGst * 100) / 100;
    const invoiceNo = await generateInvoiceNo();

    // Create the sale invoice
    const sale = await Sale.create({
      invoiceNo,
      cashierId: req.user._id,
      customerId: customerId || null,
      items: saleItems,
      totalAmount,
      gstAmount,
      paymentMode,
      soldAt: new Date(),
    });

    // Decrement stock & check LOW_STOCK alert for each sold product
    const generatedAlerts = [];
    for (const entry of productsToUpdate) {
      entry.product.stockQty = Math.max(0, entry.product.stockQty - entry.qty);
      await entry.product.save();
      const alert = await checkProductLowStockAlert(entry.product);
      if (alert) generatedAlerts.push(alert);
    }

    // Update customer metrics if attached
    if (customerId) {
      const customer = await Customer.findById(customerId);
      if (customer) {
        customer.totalSpent = Math.round((customer.totalSpent + totalAmount) * 100) / 100;
        customer.visitCount += 1;
        customer.lastVisit = new Date();
        if (addToDue) {
          customer.pendingDue = Math.round((customer.pendingDue + totalAmount) * 100) / 100;
        }
        await customer.save();
      }
    }

    const populatedSale = await Sale.findById(sale._id)
      .populate('cashierId', 'name role')
      .populate('customerId', 'name phone pendingDue');

    res.status(201).json({
      sale: populatedSale,
      alertsTriggered: generatedAlerts.length,
      alerts: generatedAlerts,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getSales, getSaleById, createSale };
