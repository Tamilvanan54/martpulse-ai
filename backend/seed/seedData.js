require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const Employee = require('../models/Employee');
const Customer = require('../models/Customer');
const Alert = require('../models/Alert');
const { runOperationalHealthScan } = require('../utils/alertHelper');

const daysFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
};

const daysAgoAtHour = (daysAgo, hour, minute = 15) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d;
};

// Deterministic pseudo-random helper so seeded charts look consistent and balanced
let seedNum = 42;
const rand = () => {
  seedNum = (seedNum * 1664525 + 1013904223) % 4294967296;
  return seedNum / 4294967296;
};
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const seedData = async () => {
  await connectDB();

  console.log('Clearing existing collections...');
  await Promise.all([
    User.deleteMany(),
    Product.deleteMany(),
    Sale.deleteMany(),
    Expense.deleteMany(),
    Employee.deleteMany(),
    Customer.deleteMany(),
    Alert.deleteMany(),
  ]);

  // 1. Users (3 primary demo accounts + 3 extra staff accounts for Employee refs)
  console.log('Seeding users...');
  const owner = await User.create({
    name: 'Rajesh Sharma',
    email: 'owner@martpulse.in',
    password: 'password123',
    role: 'owner',
    phone: '9876543210',
  });

  const manager = await User.create({
    name: 'Priya Nair',
    email: 'manager@martpulse.in',
    password: 'password123',
    role: 'manager',
    phone: '9876543211',
  });

  const cashier = await User.create({
    name: 'Arjun Patel',
    email: 'cashier@martpulse.in',
    password: 'password123',
    role: 'cashier',
    phone: '9876543212',
  });

  const staffFloor1 = await User.create({
    name: 'Suresh Kumar',
    email: 'suresh@martpulse.in',
    password: 'password123',
    role: 'cashier',
    phone: '9876543213',
  });

  const staffFloor2 = await User.create({
    name: 'Kavitha Reddy',
    email: 'kavitha@martpulse.in',
    password: 'password123',
    role: 'cashier',
    phone: '9876543214',
  });

  const staffDelivery = await User.create({
    name: 'Vikram Singh',
    email: 'vikram@martpulse.in',
    password: 'password123',
    role: 'cashier',
    phone: '9876543215',
  });

  // 2. Products (25 realistic Indian supermarket items)
  console.log('Seeding 25 supermarket products...');
  const productSeeds = [
    // Dairy (includes low-stock & expiring-soon items)
    { sku: 'DAI-001', name: 'Amul Taaza Toned Milk 1L', category: 'Dairy', costPrice: 58, sellingPrice: 66, gstPercent: 0, stockQty: 8, reorderLevel: 25, expiryDate: daysFromNow(4), supplierName: 'Amul Dairy Hub' },
    { sku: 'DAI-002', name: 'Amul Butter Pasteurised 500g', category: 'Dairy', costPrice: 245, sellingPrice: 285, gstPercent: 12, stockQty: 34, reorderLevel: 15, expiryDate: daysFromNow(45), supplierName: 'Amul Dairy Hub' },
    { sku: 'DAI-003', name: 'Mother Dairy Classic Curd 400g', category: 'Dairy', costPrice: 28, sellingPrice: 35, gstPercent: 0, stockQty: 10, reorderLevel: 20, expiryDate: daysFromNow(3), supplierName: 'Mother Dairy Foods' },
    { sku: 'DAI-004', name: 'Fresh Paneer Block 200g', category: 'Dairy', costPrice: 74, sellingPrice: 95, gstPercent: 0, stockQty: 18, reorderLevel: 12, expiryDate: daysFromNow(6), supplierName: 'Nandini Fresh Supply' },

    // Grains
    { sku: 'GRN-001', name: 'Aashirvaad Shudh Chakki Atta 10kg', category: 'Grains', costPrice: 385, sellingPrice: 445, gstPercent: 5, stockQty: 42, reorderLevel: 15, expiryDate: daysFromNow(120), supplierName: 'ITC Agro Distributors' },
    { sku: 'GRN-002', name: 'India Gate Basmati Rice 5kg', category: 'Grains', costPrice: 465, sellingPrice: 549, gstPercent: 5, stockQty: 29, reorderLevel: 12, expiryDate: daysFromNow(180), supplierName: 'KRBL Wholesale' },
    { sku: 'GRN-003', name: 'Tata Sampann Toor Dal 1kg', category: 'Grains', costPrice: 142, sellingPrice: 175, gstPercent: 5, stockQty: 9, reorderLevel: 20, expiryDate: daysFromNow(140), supplierName: 'Tata Consumer Hub' },
    { sku: 'GRN-004', name: 'Fortune Sunlite Sunflower Oil 1L', category: 'Grains', costPrice: 128, sellingPrice: 155, gstPercent: 5, stockQty: 54, reorderLevel: 20, expiryDate: daysFromNow(150), supplierName: 'Adani Wilmar Depot' },
    { sku: 'GRN-005', name: 'Organic Quinoa Seeds 500g', category: 'Grains', costPrice: 180, sellingPrice: 240, gstPercent: 5, stockQty: 26, reorderLevel: 8, expiryDate: daysFromNow(210), supplierName: 'Organic India Foods' },

    // Snacks
    { sku: 'SNK-001', name: 'Haldiram Aloo Bhujia 400g', category: 'Snacks', costPrice: 84, sellingPrice: 105, gstPercent: 12, stockQty: 48, reorderLevel: 18, expiryDate: daysFromNow(90), supplierName: 'Haldiram Foods' },
    { sku: 'SNK-002', name: 'Britannia Good Day Butter 600g', category: 'Snacks', costPrice: 72, sellingPrice: 95, gstPercent: 18, stockQty: 38, reorderLevel: 15, expiryDate: daysFromNow(110), supplierName: 'Britannia Agencies' },
    { sku: 'SNK-003', name: 'Lays Classic Salted Chips 90g', category: 'Snacks', costPrice: 28, sellingPrice: 40, gstPercent: 12, stockQty: 11, reorderLevel: 25, expiryDate: daysFromNow(10), supplierName: 'PepsiCo Beverages & Snacks' },
    { sku: 'SNK-004', name: 'Maggi 2-Minute Noodles 12-Pack', category: 'Snacks', costPrice: 138, sellingPrice: 168, gstPercent: 12, stockQty: 44, reorderLevel: 18, expiryDate: daysFromNow(130), supplierName: 'Nestle Regional Supply' },

    // Beverages
    { sku: 'BEV-001', name: 'Tata Tea Gold 500g', category: 'Beverages', costPrice: 235, sellingPrice: 285, gstPercent: 5, stockQty: 32, reorderLevel: 12, expiryDate: daysFromNow(240), supplierName: 'Tata Consumer Hub' },
    { sku: 'BEV-002', name: 'Bru Instant Coffee 200g', category: 'Beverages', costPrice: 290, sellingPrice: 355, gstPercent: 18, stockQty: 22, reorderLevel: 10, expiryDate: daysFromNow(260), supplierName: 'HUL Distributors' },
    { sku: 'BEV-003', name: 'Tropicana Mixed Fruit Juice 1L', category: 'Beverages', costPrice: 88, sellingPrice: 120, gstPercent: 12, stockQty: 19, reorderLevel: 15, expiryDate: daysFromNow(9), supplierName: 'PepsiCo Beverages & Snacks' },
    { sku: 'BEV-004', name: 'Bisleri Mineral Water 1L (Pack of 12)', category: 'Beverages', costPrice: 165, sellingPrice: 220, gstPercent: 18, stockQty: 30, reorderLevel: 10, expiryDate: daysFromNow(180), supplierName: 'Bisleri Depot' },

    // Personal Care
    { sku: 'PRC-001', name: 'Dove Cream Beauty Bar (Pack of 4)', category: 'Personal Care', costPrice: 175, sellingPrice: 225, gstPercent: 18, stockQty: 28, reorderLevel: 12, expiryDate: daysFromNow(365), supplierName: 'HUL Distributors' },
    { sku: 'PRC-002', name: 'Colgate Strong Teeth 200g', category: 'Personal Care', costPrice: 88, sellingPrice: 118, gstPercent: 18, stockQty: 6, reorderLevel: 15, expiryDate: daysFromNow(300), supplierName: 'Colgate-Palmolive Depot' },
    { sku: 'PRC-003', name: 'Head & Shoulders Shampoo 340ml', category: 'Personal Care', costPrice: 245, sellingPrice: 315, gstPercent: 18, stockQty: 24, reorderLevel: 10, expiryDate: daysFromNow(320), supplierName: 'P&G Direct Supply' },
    { sku: 'PRC-004', name: 'Dettol Liquid Handwash 750ml', category: 'Personal Care', costPrice: 112, sellingPrice: 149, gstPercent: 18, stockQty: 31, reorderLevel: 12, expiryDate: daysFromNow(340), supplierName: 'Reckitt Wholesale' },

    // Household
    { sku: 'HSH-001', name: 'Surf Excel Easy Wash 2kg', category: 'Household', costPrice: 225, sellingPrice: 279, gstPercent: 18, stockQty: 36, reorderLevel: 14, expiryDate: daysFromNow(400), supplierName: 'HUL Distributors' },
    { sku: 'HSH-002', name: 'Vim Dishwash Liquid Gel 750ml', category: 'Household', costPrice: 128, sellingPrice: 165, gstPercent: 18, stockQty: 27, reorderLevel: 12, expiryDate: daysFromNow(380), supplierName: 'HUL Distributors' },
    { sku: 'HSH-003', name: 'Lizol Floor Cleaner Citrus 2L', category: 'Household', costPrice: 280, sellingPrice: 345, gstPercent: 18, stockQty: 7, reorderLevel: 12, expiryDate: daysFromNow(360), supplierName: 'Reckitt Wholesale' },
    { sku: 'HSH-004', name: 'Hit Cockroach Spray 400ml', category: 'Household', costPrice: 175, sellingPrice: 225, gstPercent: 18, stockQty: 23, reorderLevel: 8, expiryDate: daysFromNow(420), supplierName: 'Godrej Consumer Depot' },
  ];

  const products = await Product.insertMany(productSeeds);

  // Fast-moving weighted indices so top-5 chart looks realistic (grains, oil, dairy, detergent)
  const fastMoverIndices = [0, 1, 4, 5, 7, 9, 12, 13, 21];
  const regularIndices = [2, 3, 6, 10, 11, 14, 15, 16, 17, 18, 19, 20, 22, 23];
  const slowMoverIndices = [8, 24];

  // 3. Customers (10 repeat customers, a few with pending dues)
  console.log('Seeding 10 customers...');
  const customerData = [
    { name: 'Ananya Deshmukh', phone: '9820112233', pendingDue: 0 },
    { name: 'Karthik Iyer', phone: '9840223344', pendingDue: 640 },
    { name: 'Meera Krishnan', phone: '9789334455', pendingDue: 0 },
    { name: 'Rohan Malhotra', phone: '9910445566', pendingDue: 1250 },
    { name: 'Sneha Joshi', phone: '9822556677', pendingDue: 0 },
    { name: 'Deepak Verma', phone: '9833667788', pendingDue: 420 },
    { name: 'Lakshmi Menon', phone: '9845778899', pendingDue: 0 },
    { name: 'Siddharth Rao', phone: '9880889900', pendingDue: 0 },
    { name: 'Pooja Agarwal', phone: '9811990011', pendingDue: 0 },
    { name: 'Harish Bhat', phone: '9849001122', pendingDue: 0 },
  ];

  const customers = await Customer.insertMany(customerData);
  const custTotals = new Map(customers.map((c) => [String(c._id), { spent: 0, visits: 0, lastVisit: new Date() }]));

  // 4. Sales (60 days of realistic invoices with ~16% growth in current 30 days)
  console.log('Seeding 60 days of sales...');
  const salesToInsert = [];
  const paymentModes = ['UPI', 'UPI', 'UPI', 'Cash', 'Card', 'Card'];
  let invoiceSeq = 1001;

  for (let daysAgo = 59; daysAgo >= 0; daysAgo--) {
    const isCurrentPeriod = daysAgo < 30;
    const isWeekend = new Date(Date.now() - daysAgo * 86400000).getDay() % 6 === 0;
    const baseCount = isCurrentPeriod ? (isWeekend ? 7 : 5) : isWeekend ? 6 : 4;
    const invoicesToday = baseCount + randInt(0, 2);

    for (let s = 0; s < invoicesToday; s++) {
      const itemCount = randInt(2, 5);
      const chosenIds = new Set();
      const items = [];
      let baseTotal = 0;
      let gstTotal = 0;

      for (let k = 0; k < itemCount; k++) {
        let pIdx;
        const roll = rand();
        if (roll < 0.62) pIdx = pick(fastMoverIndices);
        else if (roll < 0.96) pIdx = pick(regularIndices);
        else pIdx = pick(slowMoverIndices);

        const p = products[pIdx];
        if (chosenIds.has(String(p._id))) continue;
        chosenIds.add(String(p._id));

        const qty = p.category === 'Grains' ? randInt(1, 2) : randInt(1, 3);
        const lineBase = p.sellingPrice * qty;
        const lineGst = Math.round(((lineBase * p.gstPercent) / 100) * 100) / 100;
        const subtotal = Math.round((lineBase + lineGst) * 100) / 100;

        baseTotal += lineBase;
        gstTotal += lineGst;

        items.push({
          productId: p._id,
          name: p.name,
          qty,
          unitPrice: p.sellingPrice,
          gstPercent: p.gstPercent,
          subtotal,
        });
      }

      if (items.length === 0) continue;

      const totalAmount = Math.round((baseTotal + gstTotal) * 100) / 100;
      const gstAmount = Math.round(gstTotal * 100) / 100;
      const soldAt = daysAgoAtHour(daysAgo, randInt(8, 21), randInt(0, 58));
      const attachCustomer = rand() < 0.55;
      const customer = attachCustomer ? pick(customers) : null;

      if (customer) {
        const entry = custTotals.get(String(customer._id));
        entry.spent += totalAmount;
        entry.visits += 1;
        if (soldAt > entry.lastVisit || entry.visits === 1) entry.lastVisit = soldAt;
      }

      const ym = `${soldAt.getFullYear()}${String(soldAt.getMonth() + 1).padStart(2, '0')}`;
      salesToInsert.push({
        invoiceNo: `MP-${ym}-${invoiceSeq++}`,
        cashierId: s % 2 === 0 ? cashier._id : manager._id,
        customerId: customer ? customer._id : null,
        items,
        totalAmount,
        gstAmount,
        paymentMode: pick(paymentModes),
        soldAt,
      });
    }
  }

  await Sale.insertMany(salesToInsert);

  // Update customers with accumulated visit counts & spent totals
  for (const customer of customers) {
    const entry = custTotals.get(String(customer._id));
    customer.totalSpent = Math.round(entry.spent * 100) / 100;
    customer.visitCount = entry.visits;
    customer.lastVisit = entry.lastVisit;
    await customer.save();
  }

  // 5. Expenses (2 months across all 6 categories, with Electricity spike in current period)
  console.log('Seeding 2 months of expenses...');
  const expenseSeeds = [
    // Previous 30-day window (30–59 days ago)
    { title: 'Store Shop Rent — Prev Month', category: 'Rent', amount: 42000, daysAgo: 52, notes: 'Main road ground floor shop rent' },
    { title: 'Staff Monthly Salaries — Prev Month', category: 'Salary', amount: 86000, daysAgo: 50, notes: 'Payroll for 5 store staff' },
    { title: 'Commercial Electricity Bill — Prev Month', category: 'Electricity', amount: 11800, daysAgo: 46, notes: 'Freezers, chillers & lighting' },
    { title: 'FMCG Weekly Restock Batch A', category: 'Supplier', amount: 52000, daysAgo: 44, notes: 'Grains, oil & dairy wholesale' },
    { title: 'FMCG Weekly Restock Batch B', category: 'Supplier', amount: 44000, daysAgo: 35, notes: 'Snacks, beverages & personal care' },
    { title: 'Expired Dairy & Produce Wastage', category: 'Wastage', amount: 3800, daysAgo: 39, notes: 'Unsold milk/curd write-off' },
    { title: 'AC Filter & Chiller Service', category: 'Maintenance', amount: 4200, daysAgo: 33, notes: 'Preventive maintenance' },

    // Current 30-day window (0–29 days ago)
    { title: 'Store Shop Rent — Current Month', category: 'Rent', amount: 42000, daysAgo: 26, notes: 'Main road ground floor shop rent' },
    { title: 'Staff Monthly Salaries — Current Month', category: 'Salary', amount: 88000, daysAgo: 24, notes: 'Includes weekend shift bonus' },
    { title: 'Commercial Electricity Bill — Spike', category: 'Electricity', amount: 17400, daysAgo: 18, notes: 'Cold-storage compressor over-usage (+47%)' },
    { title: 'FMCG Restock — Grains & Oil', category: 'Supplier', amount: 49500, daysAgo: 15, notes: 'Aashirvaad, Basmati & Fortune stock' },
    { title: 'FMCG Restock — Dairy & Beverages', category: 'Supplier', amount: 38500, daysAgo: 7, notes: 'Weekly replenishment' },
    { title: 'Damaged Packaging & Expired Stock', category: 'Wastage', amount: 6100, daysAgo: 10, notes: 'Juice & bakery spoilage (+60%)' },
    { title: 'POS Thermal Printer & Barcode Repair', category: 'Maintenance', amount: 3400, daysAgo: 4, notes: 'Lane 2 hardware servicing' },
  ];

  await Expense.insertMany(
    expenseSeeds.map((e) => ({
      title: e.title,
      category: e.category,
      amount: e.amount,
      date: daysAgoAtHour(e.daysAgo, 11, 30),
      notes: e.notes,
      addedBy: owner._id,
    }))
  );

  // 6. Employees (5 records with 20-day attendance logs & computed performance scores)
  console.log('Seeding 5 employees with attendance logs...');
  const buildLogs = (absentDays = [], lateDays = []) => {
    const logs = [];
    for (let i = 19; i >= 0; i--) {
      let status = 'Present';
      if (absentDays.includes(i)) status = 'Absent';
      else if (lateDays.includes(i)) status = 'Late';
      logs.push({ date: daysAgoAtHour(i, 9, 0), status });
    }
    return logs;
  };

  const empSeeds = [
    { userId: manager._id, designation: 'Store Manager', monthlySalary: 26000, shift: 'General (9AM-6PM)', logs: buildLogs([], [14]) },
    { userId: cashier._id, designation: 'Cashier', monthlySalary: 16500, shift: 'Morning (7AM-3PM)', logs: buildLogs([11], [6, 15]) },
    { userId: staffFloor1._id, designation: 'Floor Staff', monthlySalary: 14500, shift: 'Evening (3PM-11PM)', logs: buildLogs([], [10]) },
    { userId: staffFloor2._id, designation: 'Floor Staff', monthlySalary: 14500, shift: 'Morning (7AM-3PM)', logs: buildLogs([2, 12], [5, 8]) },
    { userId: staffDelivery._id, designation: 'Delivery', monthlySalary: 16500, shift: 'Evening (3PM-11PM)', logs: buildLogs([1, 3, 6, 9, 13], [2, 5, 11]) },
  ];

  for (const e of empSeeds) {
    const emp = new Employee({
      userId: e.userId,
      designation: e.designation,
      monthlySalary: e.monthlySalary,
      shift: e.shift,
      attendanceLogs: e.logs,
    });
    emp.recomputePerformanceScore();
    await emp.save();
  }

  // 7. Auto-generate operational alerts
  console.log('Running operational health scan to generate active alerts...');
  const generated = await runOperationalHealthScan();

  console.log('\n================================================');
  console.log('MartPulse AI Database Seeded Successfully!');
  console.log('================================================');
  console.log(`Products:  ${products.length}`);
  console.log(`Sales:     ${salesToInsert.length} invoices (last 60 days)`);
  console.log(`Expenses:  ${expenseSeeds.length} entries (last 60 days)`);
  console.log(`Employees: ${empSeeds.length} staff profiles`);
  console.log(`Customers: ${customers.length} repeat buyers`);
  console.log(`Alerts:    ${generated.length} active alerts generated`);
  console.log('\nDemo Login Credentials:');
  console.log('  Owner   -> owner@martpulse.in   / password123');
  console.log('  Manager -> manager@martpulse.in / password123');
  console.log('  Cashier -> cashier@martpulse.in / password123');
  console.log('================================================\n');

  await mongoose.disconnect();
  process.exit(0);
};

seedData().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
