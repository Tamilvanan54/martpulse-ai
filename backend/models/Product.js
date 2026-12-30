const mongoose = require('mongoose');

const PRODUCT_CATEGORIES = [
  'Dairy',
  'Snacks',
  'Beverages',
  'Grains',
  'Personal Care',
  'Household',
];

const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: PRODUCT_CATEGORIES,
    },
    costPrice: {
      type: Number,
      required: [true, 'Cost price is required'],
      min: [0, 'Cost price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    gstPercent: {
      type: Number,
      default: 5,
      min: [0, 'GST cannot be negative'],
      max: [28, 'GST cannot exceed 28%'],
    },
    stockQty: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: [0, 'Stock quantity cannot be negative'],
      default: 0,
    },
    reorderLevel: {
      type: Number,
      required: true,
      min: [0, 'Reorder level cannot be negative'],
      default: 15,
    },
    expiryDate: {
      type: Date,
      required: false,
    },
    supplierName: {
      type: String,
      trim: true,
      default: 'General Distributor',
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

productSchema.pre('save', function updateTimestamp(next) {
  this.updatedAt = new Date();
  next();
});

productSchema.pre('findOneAndUpdate', function updateQueryTimestamp(next) {
  this.set({ updatedAt: new Date() });
  next();
});

productSchema.index({ name: 'text', sku: 'text', supplierName: 'text' });

module.exports = mongoose.model('Product', productSchema);
module.exports.PRODUCT_CATEGORIES = PRODUCT_CATEGORIES;
