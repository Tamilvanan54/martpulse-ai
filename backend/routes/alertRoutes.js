const express = require('express');
const router = express.Router();
const { getAlerts, resolveAlert, scanAlerts } = require('../controllers/alertController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/', getAlerts);
router.post('/scan', authorize('owner', 'manager'), scanAlerts);
router.patch('/:id/resolve', authorize('owner', 'manager'), resolveAlert);

module.exports = router;
