const mongoose = require('mongoose');

const attendanceLogSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['Present', 'Absent', 'Late'],
      required: true,
    },
  },
  { _id: false }
);

const employeeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    designation: {
      type: String,
      enum: ['Cashier', 'Floor Staff', 'Delivery', 'Store Manager'],
      required: [true, 'Designation is required'],
    },
    monthlySalary: {
      type: Number,
      required: [true, 'Monthly salary is required'],
      min: [0, 'Salary cannot be negative'],
    },
    shift: {
      type: String,
      enum: ['Morning (7AM-3PM)', 'Evening (3PM-11PM)', 'General (9AM-6PM)'],
      default: 'Morning (7AM-3PM)',
    },
    attendanceLogs: {
      type: [attendanceLogSchema],
      default: [],
    },
    performanceScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 85,
    },
  },
  { versionKey: false }
);

employeeSchema.methods.recomputePerformanceScore = function recompute() {
  const recentLogs = this.attendanceLogs.slice(-30);
  if (recentLogs.length === 0) {
    this.performanceScore = 85;
    return this.performanceScore;
  }
  let score = 0;
  for (const log of recentLogs) {
    if (log.status === 'Present') score += 100;
    else if (log.status === 'Late') score += 72;
    else score += 20;
  }
  this.performanceScore = Math.round(Math.min(100, Math.max(0, score / recentLogs.length)));
  return this.performanceScore;
};

module.exports = mongoose.model('Employee', employeeSchema);
