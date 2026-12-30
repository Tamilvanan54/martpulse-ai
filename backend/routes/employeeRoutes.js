const express = require('express');
const router = express.Router();
const {
  getEmployees,
  createEmployee,
  updateEmployee,
  markAttendance,
  deleteEmployee,
} = require('../controllers/employeeController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

router
  .route('/')
  .get(authorize('owner', 'manager'), getEmployees)
  .post(authorize('owner', 'manager'), createEmployee);

router.post('/:id/attendance', authorize('owner', 'manager'), markAttendance);

router
  .route('/:id')
  .put(authorize('owner', 'manager'), updateEmployee)
  .delete(authorize('owner'), deleteEmployee);

module.exports = router;
