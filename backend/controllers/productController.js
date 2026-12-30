const { Readable } = require('stream');
const csv = require('csv-parser');
const Product = require('../models/Product');
const { checkProductLowStockAlert, upsertActiveAlert } = require('../utils/alertHelper');

const decorateProduct = (p) => {
  const now = new Date();
  const soon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const obj = typeof p.toObject === 'function' ? p.toObject() : p;
  const daysToExpiry = obj.expiryDate
    ? Math.ceil((new Date(obj.expiryDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    : null;
  return {
    ...obj,
    isLowStock: obj.stockQty <= obj.reorderLevel,
    isExpiringSoon: Boolean(obj.expiryDate && new Date(obj.expiryDate) <= soon),
    daysToExpiry,
    profitMarginPercent:
      obj.sellingPrice > 0
        ? Math.round(((obj.sellingPrice - obj.costPrice) / obj.sellingPrice) * 1000) / 10
        : 0,
  };
};

// @desc    Get all products with search, category & flag filters
// @route   GET /api/products
// @access  Private
const getProducts = async (req, res, next) => {
  try {
    const { search, category, status } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { sku: regex }, { supplierName: regex }];
    }

    const products = await Product.find(filter).sort({ updatedAt: -1, name: 1 });
    let result = products.map(decorateProduct);

    if (status === 'low-stock') {
      result = result.filter((p) => p.isLowStock);
    } else if (status === 'expiring-soon') {
      result = result.filter((p) => p.isExpiringSoon);
    }

    res.json({
      count: result.length,
      products: result,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Private
const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json(decorateProduct(product));
  } catch (error) {
    next(error);
  }
};

// @desc    Create a product
// @route   POST /api/products
// @access  Private (owner, manager)
const createProduct = async (req, res, next) => {
  try {
    const {
      sku,
      name,
      category,
      costPrice,
      sellingPrice,
      gstPercent,
      stockQty,
      reorderLevel,
      expiryDate,
      supplierName,
    } = req.body;

    if (!sku || !name || !category || costPrice === undefined || sellingPrice === undefined) {
      return res.status(400).json({ message: 'SKU, name, category, costPrice, and sellingPrice are required' });
    }

    const product = await Product.create({
      sku,
      name,
      category,
      costPrice: Number(costPrice),
      sellingPrice: Number(sellingPrice),
      gstPercent: gstPercent !== undefined ? Number(gstPercent) : 5,
      stockQty: stockQty !== undefined ? Number(stockQty) : 0,
      reorderLevel: reorderLevel !== undefined ? Number(reorderLevel) : 15,
      expiryDate: expiryDate || null,
      supplierName: supplierName || 'General Distributor',
    });

    await checkProductLowStockAlert(product);

    if (product.expiryDate) {
      const daysLeft = Math.ceil((new Date(product.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      if (daysLeft <= 14) {
        await upsertActiveAlert({
          type: 'EXPIRY_SOON',
          message: `${product.name} (${product.sku}) expires in ${Math.max(daysLeft, 0)} day(s).`,
          severity: daysLeft <= 5 ? 'high' : 'medium',
          referenceKey: `EXPIRY_SOON:${product._id}`,
        });
      }
    }

    res.status(201).json(decorateProduct(product));
  } catch (error) {
    next(error);
  }
};

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Private (owner, manager)
const updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updatedAt: new Date() },
      { new: true, runValidators: true }
    );

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    await checkProductLowStockAlert(product);
    res.json(decorateProduct(product));
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Private (owner, manager)
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Bulk import products from CSV file or raw CSV text
// @route   POST /api/products/import
// @access  Private (owner, manager)
const importProductsCSV = async (req, res, next) => {
  try {
    let csvBuffer;
    if (req.file && req.file.buffer) {
      csvBuffer = req.file.buffer;
    } else if (req.body && req.body.csvText) {
      csvBuffer = Buffer.from(req.body.csvText, 'utf-8');
    } else {
      return res.status(400).json({ message: 'Please upload a CSV file or provide csvText' });
    }

    const rows = [];
    await new Promise((resolve, reject) => {
      Readable.from(csvBuffer.toString('utf-8'))
        .pipe(csv({ mapHeaders: ({ header }) => header.trim() }))
        .on('data', (data) => rows.push(data))
        .on('end', resolve)
        .on('error', reject);
    });

    if (rows.length === 0) {
      return res.status(400).json({ message: 'CSV contains no product rows' });
    }

    let imported = 0;
    let updated = 0;
    const errors = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      try {
        const sku = (row.sku || row.SKU || '').trim().toUpperCase();
        const name = (row.name || row.Name || '').trim();
        const category = (row.category || row.Category || '').trim();

        if (!sku || !name || !category) {
          errors.push(`Row ${i + 2}: missing sku, name, or category`);
          continue;
        }

        const payload = {
          sku,
          name,
          category,
          costPrice: Number(row.costPrice || row.cost_price || 0),
          sellingPrice: Number(row.sellingPrice || row.selling_price || 0),
          gstPercent: Number(row.gstPercent || row.gst_percent || 5),
          stockQty: Number(row.stockQty || row.stock_qty || 0),
          reorderLevel: Number(row.reorderLevel || row.reorder_level || 15),
          expiryDate: row.expiryDate || row.expiry_date ? new Date(row.expiryDate || row.expiry_date) : null,
          supplierName: (row.supplierName || row.supplier_name || 'CSV Import Supplier').trim(),
          updatedAt: new Date(),
        };

        const existing = await Product.findOne({ sku });
        if (existing) {
          Object.assign(existing, payload);
          await existing.save();
          await checkProductLowStockAlert(existing);
          updated++;
        } else {
          const created = await Product.create(payload);
          await checkProductLowStockAlert(created);
          imported++;
        }
      } catch (rowErr) {
        errors.push(`Row ${i + 2}: ${rowErr.message}`);
      }
    }

    res.status(200).json({
      message: `CSV import complete: ${imported} added, ${updated} updated.`,
      imported,
      updated,
      failed: errors.length,
      errors: errors.slice(0, 10),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  importProductsCSV,
};
