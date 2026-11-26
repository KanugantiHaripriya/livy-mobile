const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getPeriodDashboard,
  logPeriod,
  saveDailyCheckin,
  deletePeriodLog,
  deleteCheckin
} = require('../controllers/periodController');

router.use(protect);
router.get('/dashboard', getPeriodDashboard);
router.post('/logs', logPeriod);
router.post('/checkin', saveDailyCheckin);
router.delete('/logs/:id', deletePeriodLog);
router.delete('/checkin/:id', deleteCheckin);

module.exports = router;