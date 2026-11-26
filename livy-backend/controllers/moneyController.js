const db = require('../config/db');

// GET /api/money/summary?month=2026-11
exports.getSummary = async (req, res) => {
  try {
    const userId = req.user.id;
    const month = req.query.month || new Date().toISOString().slice(0, 7);

    const [totals] = await db.query(
      `SELECT 
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expense
       FROM transactions
       WHERE user_id = ? AND DATE_FORMAT(transaction_date, '%Y-%m') = ?`,
      [userId, month]
    );

    const [categories] = await db.query(
      `SELECT category, COALESCE(SUM(amount), 0) AS spent
       FROM transactions
       WHERE user_id = ? AND type = 'expense' AND DATE_FORMAT(transaction_date, '%Y-%m') = ?
       GROUP BY category
       ORDER BY spent DESC`,
      [userId, month]
    );

    const [budgets] = await db.query(
      'SELECT category, monthly_limit FROM budgets WHERE user_id = ?',
      [userId]
    );

    const income = Number(totals[0].total_income);
    const expense = Number(totals[0].total_expense);

    res.json({
      success: true,
      month,
      summary: {
        total_income: income,
        total_expense: expense,
        remaining_balance: income - expense,
        category_breakdown: categories,
        budgets
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/money/budgets
exports.getBudgets = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM budgets WHERE user_id = ?', [req.user.id]);
    res.json({ success: true, budgets: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/money/transactions
exports.getTransactions = async (req, res) => {
  try {
    const { type, category, search } = req.query;
    let sql = 'SELECT * FROM transactions WHERE user_id = ?';
    const params = [req.user.id];

    if (type && ['income', 'expense'].includes(type)) {
      sql += ' AND type = ?';
      params.push(type);
    }
    if (category && category !== 'All') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (search) {
      sql += ' AND (title LIKE ? OR notes LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY transaction_date DESC, id DESC';
    const [rows] = await db.query(sql, params);
    res.json({ success: true, transactions: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/money/transactions
exports.addTransaction = async (req, res) => {
  try {
    const { title, amount, type, category, payment_method, transaction_date, notes } = req.body;
    if (!title || !amount || !type || !category || !transaction_date) {
      return res.status(400).json({ success: false, message: 'Missing required transaction fields.' });
    }

    const [result] = await db.query(
      `INSERT INTO transactions (user_id, title, amount, type, category, payment_method, transaction_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, title.trim(), amount, type, category, payment_method || 'UPI', transaction_date, notes || null]
    );

    res.status(201).json({ success: true, id: result.insertId, message: 'Transaction saved.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/money/transactions/:id
exports.deleteTransaction = async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM transactions WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Transaction not found.' });
    }
    res.json({ success: true, message: 'Transaction deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/money/budgets
exports.setBudget = async (req, res) => {
  try {
    const { category, monthly_limit } = req.body;
    if (!category || !monthly_limit) {
      return res.status(400).json({ success: false, message: 'Category and monthly limit are required.' });
    }

    await db.query(
      `INSERT INTO budgets (user_id, category, monthly_limit)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE monthly_limit = VALUES(monthly_limit)`,
      [req.user.id, category, monthly_limit]
    );
    res.json({ success: true, message: 'Budget saved.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};