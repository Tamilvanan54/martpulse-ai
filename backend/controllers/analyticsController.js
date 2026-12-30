const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const Product = require('../models/Product');
const Alert = require('../models/Alert');
const Customer = require('../models/Customer');

const calcGrowthPct = (curr, prev) => {
  if (prev <= 0) return curr > 0 ? 100 : 0;
  return Math.round(((curr - prev) / prev) * 1000) / 10;
};

// @desc    Comprehensive analytics dashboard using MongoDB Aggregation Pipelines
// @route   GET /api/analytics
// @access  Private
const getAnalytics = async (req, res, next) => {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 29);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const sixtyDaysAgo = new Date(thirtyDaysAgo);
    sixtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // 1. Current 30-day vs Previous 30-day Revenue & Expenses (gives smooth MoM comparison any day of the month)
    const [
      currSalesAgg,
      prevSalesAgg,
      currExpAgg,
      prevExpAgg,
      allTimeSalesAgg,
      allTimeExpAgg,
      productPerfAgg,
      expenseCategoryAgg,
      dailySalesAgg,
      dailyExpAgg,
      paymentModeAgg,
      products,
      activeAlertsCount,
      customerDuesAgg,
    ] = await Promise.all([
      Sale.aggregate([
        { $match: { soldAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: null,
            revenue: { $sum: '$totalAmount' },
            gst: { $sum: '$gstAmount' },
            orders: { $sum: 1 },
          },
        },
      ]),
      Sale.aggregate([
        { $match: { soldAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } } },
        {
          $group: {
            _id: null,
            revenue: { $sum: '$totalAmount' },
            orders: { $sum: 1 },
          },
        },
      ]),
      Expense.aggregate([
        { $match: { date: { $gte: thirtyDaysAgo } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { date: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Sale.aggregate([
        { $group: { _id: null, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } },
      ]),
      Expense.aggregate([
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      // Product revenue & units sold in last 30 days
      Sale.aggregate([
        { $match: { soldAt: { $gte: thirtyDaysAgo } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            name: { $first: '$items.name' },
            unitsSold: { $sum: '$items.qty' },
            revenue: { $sum: '$items.subtotal' },
          },
        },
        { $sort: { revenue: -1 } },
      ]),
      // Expense breakdown by category (last 30 days)
      Expense.aggregate([
        { $match: { date: { $gte: thirtyDaysAgo } } },
        { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
      ]),
      // Daily sales trend (last 30 days)
      Sale.aggregate([
        { $match: { soldAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$soldAt' } },
            revenue: { $sum: '$totalAmount' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      // Daily expenses trend (last 30 days)
      Expense.aggregate([
        { $match: { date: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            expense: { $sum: '$amount' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      // Payment mode distribution (last 30 days)
      Sale.aggregate([
        { $match: { soldAt: { $gte: thirtyDaysAgo } } },
        { $group: { _id: '$paymentMode', total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
      ]),
      Product.find().lean(),
      Alert.countDocuments({ isResolved: false }),
      Customer.aggregate([
        { $group: { _id: null, totalPendingDue: { $sum: '$pendingDue' } } },
      ]),
    ]);

    const currentRevenue = Math.round((currSalesAgg[0]?.revenue || 0) * 100) / 100;
    const prevRevenue = Math.round((prevSalesAgg[0]?.revenue || 0) * 100) / 100;
    const currentExpenses = Math.round((currExpAgg[0]?.total || 0) * 100) / 100;
    const prevExpenses = Math.round((prevExpAgg[0]?.total || 0) * 100) / 100;
    const netProfit = Math.round((currentRevenue - currentExpenses) * 100) / 100;
    const prevNetProfit = Math.round((prevRevenue - prevExpenses) * 100) / 100;

    // Fill complete 30-day timeline for smooth charting
    const salesByDate = Object.fromEntries(dailySalesAgg.map((d) => [d._id, d]));
    const expByDate = Object.fromEntries(dailyExpAgg.map((d) => [d._id, d.expense]));
    const dailyTrend = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(thirtyDaysAgo);
      d.setDate(thirtyDaysAgo.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      const rev = Math.round((salesByDate[key]?.revenue || 0) * 100) / 100;
      const exp = Math.round((expByDate[key] || 0) * 100) / 100;
      dailyTrend.push({
        date: key,
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        revenue: rev,
        expense: exp,
        profit: Math.round((rev - exp) * 100) / 100,
        orders: salesByDate[key]?.orders || 0,
      });
    }

    // Top 5 revenue products vs slow-moving products (including zero-sale products)
    const topProducts = productPerfAgg.slice(0, 5).map((p) => ({
      productId: p._id,
      name: p.name,
      unitsSold: p.unitsSold,
      revenue: Math.round(p.revenue * 100) / 100,
    }));

    const perfMap = new Map(productPerfAgg.map((p) => [String(p._id), p]));
    const slowMovingProducts = products
      .map((p) => {
        const perf = perfMap.get(String(p._id));
        return {
          productId: p._id,
          sku: p.sku,
          name: p.name,
          category: p.category,
          stockQty: p.stockQty,
          unitsSold: perf?.unitsSold || 0,
          revenue: Math.round((perf?.revenue || 0) * 100) / 100,
        };
      })
      .sort((a, b) => a.unitsSold - b.unitsSold || a.revenue - b.revenue)
      .slice(0, 5);

    const soon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const lowStockCount = products.filter((p) => p.stockQty <= p.reorderLevel).length;
    const expiringSoonCount = products.filter((p) => p.expiryDate && new Date(p.expiryDate) <= soon).length;

    const expenseBreakdown = expenseCategoryAgg.map((e) => ({
      category: e._id,
      total: Math.round(e.total * 100) / 100,
      count: e.count,
      sharePercent: currentExpenses > 0 ? Math.round((e.total / currentExpenses) * 1000) / 10 : 0,
    }));

    res.json({
      period: 'Last 30 Days vs Previous 30 Days',
      kpis: {
        totalRevenue: currentRevenue,
        previousRevenue: prevRevenue,
        revenueGrowthPct: calcGrowthPct(currentRevenue, prevRevenue),
        totalExpenses: currentExpenses,
        previousExpenses: prevExpenses,
        expenseGrowthPct: calcGrowthPct(currentExpenses, prevExpenses),
        netProfit,
        previousNetProfit: prevNetProfit,
        profitGrowthPct: calcGrowthPct(netProfit, prevNetProfit),
        profitMarginPct: currentRevenue > 0 ? Math.round((netProfit / currentRevenue) * 1000) / 10 : 0,
        totalOrders: currSalesAgg[0]?.orders || 0,
        avgOrderValue:
          (currSalesAgg[0]?.orders || 0) > 0
            ? Math.round((currentRevenue / currSalesAgg[0].orders) * 100) / 100
            : 0,
        lowStockCount,
        expiringSoonCount,
        activeAlertsCount,
        totalProducts: products.length,
        totalPendingDue: Math.round((customerDuesAgg[0]?.totalPendingDue || 0) * 100) / 100,
        allTimeRevenue: Math.round((allTimeSalesAgg[0]?.revenue || 0) * 100) / 100,
        allTimeExpenses: Math.round((allTimeExpAgg[0]?.total || 0) * 100) / 100,
      },
      topProducts,
      slowMovingProducts,
      expenseBreakdown,
      dailyTrend,
      paymentModes: paymentModeAgg.map((p) => ({
        mode: p._id,
        total: Math.round(p.total * 100) / 100,
        count: p.count,
      })),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAnalytics };
