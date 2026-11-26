const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getSummary,
  getTransactions,
  addTransaction,
  deleteTransaction,
  getBudgets,
  setBudget
} = require('../controllers/moneyController');

router.use(protect);
router.get('/summary', getSummary);
router.get('/transactions', getTransactions);
router.post('/transactions', addTransaction);
router.delete('/transactions/:id', deleteTransaction);
router.get('/budgets', getBudgets);
router.post('/budgets', setBudget);

module.exports = router;