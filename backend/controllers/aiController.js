const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const Product = require('../models/Product');
const Employee = require('../models/Employee');
const Customer = require('../models/Customer');
const Alert = require('../models/Alert');

const formatINR = (num) => `₹${Math.round(num || 0).toLocaleString('en-IN')}`;

const buildStoreContext = async () => {
  const now = new Date();
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(now.getDate() - 29);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const sixtyDaysAgo = new Date(thirtyDaysAgo);
  sixtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const soon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [
    currSalesAgg,
    prevSalesAgg,
    currExpAgg,
    prevExpAgg,
    topProductsAgg,
    expenseByCatAgg,
    prevExpenseByCatAgg,
    products,
    employees,
    customers,
    activeAlerts,
  ] = await Promise.all([
    Sale.aggregate([
      { $match: { soldAt: { $gte: thirtyDaysAgo } } },
      { $group: { _id: null, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } },
    ]),
    Sale.aggregate([
      { $match: { soldAt: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } } },
      { $group: { _id: null, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } },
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
    Expense.aggregate([
      { $match: { date: { $gte: thirtyDaysAgo } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } },
    ]),
    Expense.aggregate([
      { $match: { date: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
    ]),
    Product.find().lean(),
    Employee.find().populate('userId', 'name role').lean(),
    Customer.find().sort({ totalSpent: -1 }).lean(),
    Alert.find({ isResolved: false }).sort({ severity: 1, createdAt: -1 }).lean(),
  ]);

  const currentRevenue = Math.round(currSalesAgg[0]?.revenue || 0);
  const previousRevenue = Math.round(prevSalesAgg[0]?.revenue || 0);
  const currentExpenses = Math.round(currExpAgg[0]?.total || 0);
  const previousExpenses = Math.round(prevExpAgg[0]?.total || 0);
  const netProfit = currentRevenue - currentExpenses;
  const previousProfit = previousRevenue - previousExpenses;

  const revenueGrowthPct =
    previousRevenue > 0 ? Math.round(((currentRevenue - previousRevenue) / previousRevenue) * 1000) / 10 : 0;
  const expenseGrowthPct =
    previousExpenses > 0 ? Math.round(((currentExpenses - previousExpenses) / previousExpenses) * 1000) / 10 : 0;
  const profitGrowthPct =
    previousProfit !== 0 ? Math.round(((netProfit - previousProfit) / Math.abs(previousProfit)) * 1000) / 10 : 0;

  const lowStockProducts = products
    .filter((p) => p.stockQty <= p.reorderLevel)
    .sort((a, b) => a.stockQty - b.stockQty)
    .map((p) => ({ name: p.name, sku: p.sku, stockQty: p.stockQty, reorderLevel: p.reorderLevel, supplier: p.supplierName }));

  const expiringProducts = products
    .filter((p) => p.expiryDate && new Date(p.expiryDate) <= soon)
    .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate))
    .map((p) => ({
      name: p.name,
      sku: p.sku,
      stockQty: p.stockQty,
      daysLeft: Math.ceil((new Date(p.expiryDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
    }));

  const prevExpMap = Object.fromEntries(prevExpenseByCatAgg.map((e) => [e._id, e.total]));
  const expenses = expenseByCatAgg.map((e) => ({
    category: e._id,
    currentTotal: Math.round(e.total),
    previousTotal: Math.round(prevExpMap[e._id] || 0),
    changePct:
      prevExpMap[e._id] > 0 ? Math.round(((e.total - prevExpMap[e._id]) / prevExpMap[e._id]) * 100) : 0,
  }));

  const perfMap = new Map(topProductsAgg.map((p) => [String(p._id), p]));
  const slowProducts = products
    .map((p) => ({
      name: p.name,
      unitsSold: perfMap.get(String(p._id))?.unitsSold || 0,
      stockQty: p.stockQty,
    }))
    .sort((a, b) => a.unitsSold - b.unitsSold)
    .slice(0, 5);

  const staffSummary = employees
    .map((emp) => {
      const recent = (emp.attendanceLogs || []).slice(-30);
      return {
        name: emp.userId?.name || emp.designation,
        designation: emp.designation,
        shift: emp.shift,
        performanceScore: emp.performanceScore,
        absentCount: recent.filter((l) => l.status === 'Absent').length,
        lateCount: recent.filter((l) => l.status === 'Late').length,
        presentCount: recent.filter((l) => l.status === 'Present').length,
      };
    })
    .sort((a, b) => a.performanceScore - b.performanceScore);

  const dueCustomers = customers
    .filter((c) => c.pendingDue > 0)
    .map((c) => ({ name: c.name, phone: c.phone, pendingDue: c.pendingDue }));

  return {
    metrics: {
      currentRevenue,
      previousRevenue,
      revenueGrowthPct,
      currentOrders: currSalesAgg[0]?.orders || 0,
      previousOrders: prevSalesAgg[0]?.orders || 0,
      currentExpenses,
      previousExpenses,
      expenseGrowthPct,
      netProfit,
      previousProfit,
      profitGrowthPct,
      profitMarginPct: currentRevenue > 0 ? Math.round((netProfit / currentRevenue) * 1000) / 10 : 0,
    },
    topProducts: topProductsAgg.slice(0, 5).map((p) => ({
      name: p.name,
      unitsSold: p.unitsSold,
      revenue: Math.round(p.revenue),
    })),
    slowProducts,
    lowStockProducts,
    expiringProducts,
    expenses,
    staffSummary,
    dueCustomers,
    totalPendingDue: Math.round(dueCustomers.reduce((s, c) => s + c.pendingDue, 0)),
    activeAlerts: activeAlerts.map((a) => ({ type: a.type, severity: a.severity, message: a.message })),
  };
};

const generateRuleBasedAnswer = (question, ctx) => {
  const q = question.toLowerCase();
  const { metrics, topProducts, slowProducts, lowStockProducts, expiringProducts, expenses, staffSummary, dueCustomers, activeAlerts } = ctx;

  // 1. Top revenue products
  if (/(top|best|most revenue|highest selling|popular|star product|fast)/.test(q)) {
    if (topProducts.length === 0) return 'No sales records found in the last 30 days to rank top products yet.';
    const lines = topProducts
      .map((p, i) => `${i + 1}. **${p.name}** — ${formatINR(p.revenue)} (${p.unitsSold} units sold)`)
      .join('\n');
    const topRev = topProducts.reduce((s, p) => s + p.revenue, 0);
    const share = metrics.currentRevenue > 0 ? Math.round((topRev / metrics.currentRevenue) * 100) : 0;
    return `Here are your **Top 5 Revenue-Generating Products** (last 30 days):\n\n${lines}\n\nTogether, these 5 items drive **${share}%** of your total revenue (${formatINR(metrics.currentRevenue)}). Ensure they never drop below reorder level!`;
  }

  // 2. Slow-moving products
  if (/(slow|dead stock|least|worst selling|not selling)/.test(q)) {
    const lines = slowProducts
      .map((p, i) => `${i + 1}. **${p.name}** — ${p.unitsSold} units sold (${p.stockQty} in stock)`)
      .join('\n');
    return `Your **slowest-moving products** in the last 30 days are:\n\n${lines}\n\n**Recommendation:** Bundle these with fast-moving essentials or offer a 10–15% weekend promo to free up shelf space and working capital.`;
  }

  // 3. Low stock / reorder / inventory
  if (/(low stock|out of stock|reorder|running low|restock|inventory)/.test(q)) {
    if (lowStockProducts.length === 0) return 'All inventory items are currently above their reorder levels. No restocking is urgently required.';
    const lines = lowStockProducts
      .map((p) => `- **${p.name}** (${p.sku}): **${p.stockQty} left** (reorder at ${p.reorderLevel}) — Supplier: ${p.supplier}`)
      .join('\n');
    return `You have **${lowStockProducts.length} product(s) running low on stock**:\n\n${lines}\n\n**Action:** Raise purchase orders immediately for items with fewer than 5 units to avoid missed sales.`;
  }

  // 4. Expiring soon
  if (/(expir|spoil|wastage|shelf life|bad batch)/.test(q)) {
    if (expiringProducts.length === 0) return 'No products are expiring within the next 14 days.';
    const lines = expiringProducts
      .map((p) => `- **${p.name}** (${p.sku}): ${p.daysLeft <= 0 ? 'Expired / Today' : `${p.daysLeft} day(s) left`} (${p.stockQty} units)`)
      .join('\n');
    return `**${expiringProducts.length} product(s) are expiring soon** (next 14 days):\n\n${lines}\n\n**Recommendation:** Place these on front-shelf clearance (15–30% off) today to recover cost and cut wastage.`;
  }

  // 5. Expenses / cost cutting
  if (/(expense|cost|cut|reduce|spend|spending|bill|electricity|wastage|save)/.test(q)) {
    const lines = expenses
      .map((e) => {
        const trend = e.changePct > 0 ? `+${e.changePct}% vs prev` : `${e.changePct}% vs prev`;
        return `- **${e.category}:** ${formatINR(e.currentTotal)} (${trend})`;
      })
      .join('\n');
    const biggestJump = [...expenses].sort((a, b) => b.changePct - a.changePct)[0];
    const focus = biggestJump && biggestJump.changePct > 10
      ? `Your biggest jump is **${biggestJump.category}** (+${biggestJump.changePct}%). Audit chiller/AC timings or supplier rates here first.`
      : `Top spend category is **${expenses[0]?.category || 'N/A'}** (${formatINR(expenses[0]?.currentTotal || 0)}). Review variable costs like Electricity and Wastage for quick savings.`;
    return `Here is your **30-day Expense Breakdown** (Total: ${formatINR(metrics.currentExpenses)}, ${metrics.expenseGrowthPct >= 0 ? '+' : ''}${metrics.expenseGrowthPct}% vs previous 30 days):\n\n${lines}\n\n**Where to reduce:** ${focus}`;
  }

  // 6. Employees / staff performance
  if (/(employee|staff|attendance|perform|team|cashier|worker|absent|late)/.test(q)) {
    if (staffSummary.length === 0) return 'No employee records found yet.';
    const lines = staffSummary
      .map(
        (s) =>
          `- **${s.name}** (${s.designation}) — Score: **${s.performanceScore}/100** | Present: ${s.presentCount}, Late: ${s.lateCount}, Absent: ${s.absentCount}`
      )
      .join('\n');
    const needsAttention = staffSummary.filter((s) => s.performanceScore < 75 || s.absentCount >= 3);
    const note =
      needsAttention.length > 0
        ? `**Needs coaching:** ${needsAttention.map((s) => s.name).join(', ')} due to low attendance/punctuality.`
        : 'All staff members are maintaining healthy attendance scores.';
    return `**Team Performance Summary (recent 30 logs):**\n\n${lines}\n\n${note}`;
  }

  // 7. Customers / pending dues
  if (/(customer|due|credit|udhaar|pending|repeat|buyer)/.test(q)) {
    if (dueCustomers.length === 0) return 'Great news — there are no pending customer dues right now!';
    const lines = dueCustomers
      .map((c) => `- **${c.name}** (${c.phone}): **${formatINR(c.pendingDue)}** pending`)
      .join('\n');
    return `Total pending customer dues stand at **${formatINR(ctx.totalPendingDue)}** across ${dueCustomers.length} customer(s):\n\n${lines}\n\nConsider sending polite UPI payment reminders to collect these balances.`;
  }

  // 8. Immediate attention / operational alerts
  if (/(immediate|attention|alert|urgent|issue|priority|today|action|problem|risk)/.test(q)) {
    const highAlerts = activeAlerts.filter((a) => a.severity === 'high');
    const topList = activeAlerts
      .slice(0, 6)
      .map((a) => `- [${a.severity.toUpperCase()} | ${a.type}] ${a.message}`)
      .join('\n');
    return activeAlerts.length === 0
      ? 'No unresolved alerts! Store operations look healthy right now.'
      : `There are **${activeAlerts.length} active alert(s)** (**${highAlerts.length} high priority**) requiring attention:\n\n${topList}\n\nPrioritize **LOW_STOCK** on fast movers and **EXPIRY_SOON** items before shift close today.`;
  }

  // 9. Performance / MoM comparison / profit / revenue
  if (/(perform|month|previous|mom|compare|growth|profit|revenue|how is|summary|overview|doing)/.test(q)) {
    const revDir = metrics.revenueGrowthPct >= 0 ? 'up' : 'down';
    const profDir = metrics.profitGrowthPct >= 0 ? 'up' : 'down';
    return `**Business Performance (Last 30 Days vs Previous 30 Days):**\n\n- **Revenue:** ${formatINR(metrics.currentRevenue)} (**${revDir} ${Math.abs(metrics.revenueGrowthPct)}%** from ${formatINR(metrics.previousRevenue)}) across ${metrics.currentOrders} invoices\n- **Expenses:** ${formatINR(metrics.currentExpenses)} (${metrics.expenseGrowthPct >= 0 ? '+' : ''}${metrics.expenseGrowthPct}% from ${formatINR(metrics.previousExpenses)})\n- **Net Profit:** **${formatINR(metrics.netProfit)}** (**${profDir} ${Math.abs(metrics.profitGrowthPct)}%**, ${metrics.profitMarginPct}% margin)\n\n**Operational pulse:** ${lowStockProducts.length} low-stock item(s), ${expiringProducts.length} expiring soon, and ${activeAlerts.length} active alert(s) to clear.`;
  }

  // Default executive snapshot
  return `Here is a live **MartPulse AI Store Snapshot** (last 30 days):\n\n- **Revenue:** ${formatINR(metrics.currentRevenue)} (${metrics.revenueGrowthPct >= 0 ? '+' : ''}${metrics.revenueGrowthPct}% vs previous period)\n- **Expenses:** ${formatINR(metrics.currentExpenses)} | **Net Profit:** ${formatINR(metrics.netProfit)} (${metrics.profitMarginPct}% margin)\n- **Top Seller:** ${topProducts[0]?.name || 'N/A'} (${formatINR(topProducts[0]?.revenue || 0)})\n- **Immediate Attention:** ${lowStockProducts.length} low-stock, ${expiringProducts.length} expiring soon, ${activeAlerts.length} active alert(s)\n\nTry asking about **top revenue products**, **low stock items**, **month-over-month growth**, **expense cuts**, **staff performance**, or **pending customer dues**.`;
};

const callGeminiAPI = async (question, ctx) => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const systemPrompt = [
    'You are MartPulse AI, a concise, sharp retail business operations copilot for an Indian supermarket owner.',
    'Answer ONLY using the exact JSON metrics provided below. Do NOT invent products, numbers, or facts.',
    'Format currency in INR (₹). Keep answers structured with short bullet points and actionable next steps.',
    'Live Store Data JSON:',
    JSON.stringify(ctx),
  ].join('\n');

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\nOwner Question: ${question}` }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 500,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API returned ${response.status}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? text.trim() : null;
};

// @desc    Ask the context-aware AI Business Copilot
// @route   POST /api/ai/ask
// @access  Private
const askCopilot = async (req, res, next) => {
  try {
    const { question } = req.body;
    if (!question || !String(question).trim()) {
      return res.status(400).json({ message: 'Please provide a question for MartPulse AI.' });
    }

    const cleanQuestion = String(question).trim();
    const context = await buildStoreContext();

    let answer = null;
    let engine = 'data-backed-engine';

    if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
      try {
        answer = await callGeminiAPI(cleanQuestion, context);
        if (answer) engine = 'gemini';
      } catch (err) {
        console.warn(`Gemini fallback activated: ${err.message}`);
      }
    }

    if (!answer) {
      answer = generateRuleBasedAnswer(cleanQuestion, context);
    }

    res.json({
      question: cleanQuestion,
      answer,
      engine,
      timestamp: new Date().toISOString(),
      snapshot: {
        revenue: context.metrics.currentRevenue,
        netProfit: context.metrics.netProfit,
        activeAlerts: context.activeAlerts.length,
        lowStockCount: context.lowStockProducts.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { askCopilot };
