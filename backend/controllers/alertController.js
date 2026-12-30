const Alert = require('../models/Alert');
const { runOperationalHealthScan } = require('../utils/alertHelper');

// @desc    Get alerts (defaults to active unresolved alerts)
// @route   GET /api/alerts
// @access  Private
const getAlerts = async (req, res, next) => {
  try {
    const { includeResolved, type, severity } = req.query;
    const filter = {};

    if (includeResolved !== 'true') {
      filter.isResolved = false;
    }
    if (type && type !== 'All') {
      filter.type = type;
    }
    if (severity && severity !== 'All') {
      filter.severity = severity;
    }

    const alerts = await Alert.find(filter).sort({
      isResolved: 1,
      severity: 1, // 'high' sorts before 'medium'
      createdAt: -1,
    });

    const highCount = alerts.filter((a) => !a.isResolved && a.severity === 'high').length;
    const activeCount = alerts.filter((a) => !a.isResolved).length;

    res.json({
      count: alerts.length,
      activeCount,
      highCount,
      alerts,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark an alert as resolved
// @route   PATCH /api/alerts/:id/resolve
// @access  Private (owner, manager)
const resolveAlert = async (req, res, next) => {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      { isResolved: true },
      { new: true }
    );
    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }
    res.json(alert);
  } catch (error) {
    next(error);
  }
};

// @desc    Run automated store operational health scan
// @route   POST /api/alerts/scan
// @access  Private (owner, manager)
const scanAlerts = async (req, res, next) => {
  try {
    const touched = await runOperationalHealthScan();
    const activeAlerts = await Alert.find({ isResolved: false }).sort({ severity: 1, createdAt: -1 });
    res.json({
      message: `Health scan complete. ${touched.length} active issue(s) verified.`,
      activeCount: activeAlerts.length,
      alerts: activeAlerts,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAlerts, resolveAlert, scanAlerts };
