const Alert = require('../models/Alert');
const Product = require('../models/Product');
const Expense = require('../models/Expense');
const Employee = require('../models/Employee');

const upsertActiveAlert = async ({ type, message, severity, referenceKey }) => {
  if (referenceKey) {
    const existing = await Alert.findOne({ referenceKey, isResolved: false });
    if (existing) {
      existing.message = message;
      existing.severity = severity;
      existing.type = type;
      await existing.save();
      return existing;
    }
  }
  return Alert.create({ type, message, severity, referenceKey, isResolved: false });
};

const checkProductLowStockAlert = async (product) => {
  if (!product) return null;
  const referenceKey = `LOW_STOCK:${product._id}`;
  if (product.stockQty <= product.reorderLevel) {
    const severity = product.stockQty === 0 || product.stockQty <= product.reorderLevel * 0.4 ? 'high' : 'medium';
    return upsertActiveAlert({
      type: 'LOW_STOCK',
      message: `${product.name} (${product.sku}) is low on stock: ${product.stockQty} left (reorder level: ${product.reorderLevel}).`,
      severity,
      referenceKey,
    });
  }
  await Alert.updateMany({ referenceKey, isResolved: false }, { isResolved: true });
  return null;
};

const runOperationalHealthScan = async () => {
  const createdOrUpdated = [];
  const now = new Date();
  const soon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  // 1. Low stock & expiry soon checks
  const products = await Product.find();
  for (const p of products) {
    if (p.stockQty <= p.reorderLevel) {
      const a = await checkProductLowStockAlert(p);
      if (a) createdOrUpdated.push(a);
    }
    if (p.expiryDate && p.expiryDate <= soon) {
      const daysLeft = Math.ceil((p.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const refKey = `EXPIRY_SOON:${p._id}`;
      const label =
        daysLeft < 0
          ? `expired ${Math.abs(daysLeft)} day(s) ago`
          : daysLeft === 0
            ? 'expires today'
            : `expires in ${daysLeft} day(s)`;
      const a = await upsertActiveAlert({
        type: 'EXPIRY_SOON',
        message: `${p.name} (${p.sku}) ${label}. Consider running a clearance discount.`,
        severity: daysLeft <= 5 ? 'high' : 'medium',
        referenceKey: refKey,
      });
      createdOrUpdated.push(a);
    }
  }

  // 2. Expense spike check (current month vs previous month by category)
  const startOfCurrent = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [currExpenses, prevExpenses] = await Promise.all([
    Expense.aggregate([
      { $match: { date: { $gte: startOfCurrent } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
    ]),
    Expense.aggregate([
      { $match: { date: { $gte: startOfPrev, $lt: startOfCurrent } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
    ]),
  ]);

  const prevMap = Object.fromEntries(prevExpenses.map((e) => [e._id, e.total]));
  for (const curr of currExpenses) {
    const prev = prevMap[curr._id] || 0;
    if (prev > 0 && curr.total > prev * 1.25 && curr.total - prev >= 1500) {
      const pct = Math.round(((curr.total - prev) / prev) * 100);
      const a = await upsertActiveAlert({
        type: 'EXPENSE_SPIKE',
        message: `${curr._id} expenses jumped ${pct}% vs last month (₹${curr.total.toLocaleString('en-IN')} vs ₹${prev.toLocaleString('en-IN')}).`,
        severity: pct >= 40 ? 'high' : 'medium',
        referenceKey: `EXPENSE_SPIKE:${curr._id}:${now.getFullYear()}-${now.getMonth() + 1}`,
      });
      createdOrUpdated.push(a);
    }
  }

  // 3. Staff attendance / performance check
  const employees = await Employee.find().populate('userId', 'name');
  for (const emp of employees) {
    const recent = emp.attendanceLogs.slice(-14);
    const absentCount = recent.filter((l) => l.status === 'Absent').length;
    const lateCount = recent.filter((l) => l.status === 'Late').length;
    if (absentCount >= 3 || emp.performanceScore < 70 || (absentCount >= 2 && lateCount >= 3)) {
      const name = emp.userId?.name || emp.designation;
      const a = await upsertActiveAlert({
        type: 'STAFF_ISSUE',
        message: `${name} (${emp.designation}) has ${absentCount} absences and ${lateCount} late marks recently (score: ${emp.performanceScore}/100).`,
        severity: absentCount >= 3 || emp.performanceScore < 65 ? 'high' : 'medium',
        referenceKey: `STAFF_ISSUE:${emp._id}`,
      });
      createdOrUpdated.push(a);
    }
  }

  return createdOrUpdated;
};

module.exports = {
  upsertActiveAlert,
  checkProductLowStockAlert,
  runOperationalHealthScan,
};
