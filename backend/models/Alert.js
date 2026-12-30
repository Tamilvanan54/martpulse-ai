const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['LOW_STOCK', 'EXPIRY_SOON', 'EXPENSE_SPIKE', 'STAFF_ISSUE'],
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    severity: {
      type: String,
      enum: ['high', 'medium'],
      default: 'medium',
    },
    isResolved: {
      type: Boolean,
      default: false,
    },
    referenceKey: {
      type: String,
      default: null,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false }
);

alertSchema.index({ isResolved: 1, createdAt: -1 });

module.exports = mongoose.model('Alert', alertSchema);
