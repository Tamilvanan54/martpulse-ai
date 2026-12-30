const Employee = require('../models/Employee');
const User = require('../models/User');
const { upsertActiveAlert } = require('../utils/alertHelper');

// @desc    Get all employees
// @route   GET /api/employees
// @access  Private (owner, manager)
const getEmployees = async (req, res, next) => {
  try {
    const employees = await Employee.find()
      .populate('userId', 'name email phone role')
      .sort({ performanceScore: -1 });

    const formatted = employees.map((emp) => {
      const obj = emp.toObject();
      const recent = obj.attendanceLogs.slice(-30);
      const present = recent.filter((l) => l.status === 'Present').length;
      const late = recent.filter((l) => l.status === 'Late').length;
      const absent = recent.filter((l) => l.status === 'Absent').length;
      return {
        ...obj,
        summary: { present, late, absent, totalLogged: recent.length },
      };
    });

    res.json({ count: formatted.length, employees: formatted });
  } catch (error) {
    next(error);
  }
};

// @desc    Create employee (creates linked User if userId not supplied)
// @route   POST /api/employees
// @access  Private (owner, manager)
const createEmployee = async (req, res, next) => {
  try {
    let { userId, name, email, phone, designation, monthlySalary, shift } = req.body;

    if (!userId) {
      if (!name || !email) {
        return res.status(400).json({ message: 'Either userId or name & email are required' });
      }
      let user = await User.findOne({ email: email.toLowerCase() });
      if (!user) {
        user = await User.create({
          name,
          email: email.toLowerCase(),
          phone: phone || '',
          role: designation === 'Store Manager' ? 'manager' : 'cashier',
          password: `Mart@${Math.floor(1000 + Math.random() * 9000)}`,
        });
      }
      userId = user._id;
    }

    const employee = await Employee.create({
      userId,
      designation,
      monthlySalary: Number(monthlySalary),
      shift: shift || 'Morning (7AM-3PM)',
      attendanceLogs: [],
      performanceScore: 85,
    });

    const populated = await Employee.findById(employee._id).populate('userId', 'name email phone role');
    res.status(201).json(populated);
  } catch (error) {
    next(error);
  }
};

// @desc    Update employee
// @route   PUT /api/employees/:id
// @access  Private (owner, manager)
const updateEmployee = async (req, res, next) => {
  try {
    const { designation, monthlySalary, shift, performanceScore } = req.body;
    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      { designation, monthlySalary, shift, ...(performanceScore !== undefined ? { performanceScore } : {}) },
      { new: true, runValidators: true }
    ).populate('userId', 'name email phone role');

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    res.json(employee);
  } catch (error) {
    next(error);
  }
};

// @desc    Mark daily attendance & recompute performance score
// @route   POST /api/employees/:id/attendance
// @access  Private (owner, manager)
const markAttendance = async (req, res, next) => {
  try {
    const { status, date } = req.body;
    if (!['Present', 'Absent', 'Late'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Present, Absent, or Late' });
    }

    const employee = await Employee.findById(req.params.id).populate('userId', 'name email phone role');
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    const targetDate = date ? new Date(date) : new Date();
    const dateKey = targetDate.toISOString().slice(0, 10);

    const existingIdx = employee.attendanceLogs.findIndex(
      (log) => new Date(log.date).toISOString().slice(0, 10) === dateKey
    );

    if (existingIdx >= 0) {
      employee.attendanceLogs[existingIdx].status = status;
    } else {
      employee.attendanceLogs.push({ date: targetDate, status });
    }

    employee.recomputePerformanceScore();
    await employee.save();

    // Auto-flag staff issue if repeated absences or score dips below 70
    const recent = employee.attendanceLogs.slice(-14);
    const absentCount = recent.filter((l) => l.status === 'Absent').length;
    const lateCount = recent.filter((l) => l.status === 'Late').length;

    if (absentCount >= 3 || employee.performanceScore < 70) {
      await upsertActiveAlert({
        type: 'STAFF_ISSUE',
        message: `${employee.userId?.name || employee.designation} (${employee.designation}) has ${absentCount} absences and ${lateCount} late marks in recent shifts (score: ${employee.performanceScore}/100).`,
        severity: absentCount >= 3 || employee.performanceScore < 65 ? 'high' : 'medium',
        referenceKey: `STAFF_ISSUE:${employee._id}`,
      });
    }

    res.json(employee);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete employee
// @route   DELETE /api/employees/:id
// @access  Private (owner)
const deleteEmployee = async (req, res, next) => {
  try {
    const employee = await Employee.findByIdAndDelete(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    res.json({ message: 'Employee removed successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getEmployees,
  createEmployee,
  updateEmployee,
  markAttendance,
  deleteEmployee,
};
