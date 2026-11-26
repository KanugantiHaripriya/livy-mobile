const db = require('../config/db');

// GET /api/tasks?status=pending&search=java
exports.getTasks = async (req, res) => {
  try {
    const { status, search } = req.query;
    let sql = 'SELECT * FROM tasks WHERE user_id = ?';
    const params = [req.user.id];

    if (status === 'completed') sql += ' AND is_completed = TRUE';
    if (status === 'pending') sql += ' AND is_completed = FALSE';
    if (search) {
      sql += ' AND title LIKE ?';
      params.push(`%${search}%`);
    }

    sql += ' ORDER BY is_completed ASC, FIELD(priority, "High", "Medium", "Low"), due_date ASC';
    const [rows] = await db.query(sql, params);
    res.json({ success: true, tasks: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/tasks
exports.createTask = async (req, res) => {
  try {
    const { title, description, due_date, priority, category } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, message: 'Task title is required.' });
    }

    const [result] = await db.query(
      `INSERT INTO tasks (user_id, title, description, due_date, priority, category)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title.trim(),
        description || null,
        due_date || null,
        priority || 'Medium',
        category || 'Personal'
      ]
    );

    res.status(201).json({ success: true, id: result.insertId, message: 'Task created.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/tasks/:id
exports.updateTask = async (req, res) => {
  try {
    const { title, description, due_date, priority, category } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, message: 'Task title is required.' });
    }

    const [result] = await db.query(
      `UPDATE tasks 
       SET title = ?, description = ?, due_date = ?, priority = ?, category = ?
       WHERE id = ? AND user_id = ?`,
      [
        title.trim(),
        description || null,
        due_date || null,
        priority || 'Medium',
        category || 'Personal',
        req.params.id,
        req.user.id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    res.json({ success: true, message: 'Task updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/tasks/:id/toggle
exports.toggleTask = async (req, res) => {
  try {
    const [result] = await db.query(
      'UPDATE tasks SET is_completed = NOT is_completed WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }
    res.json({ success: true, message: 'Task status updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/tasks/:id
exports.deleteTask = async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM tasks WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }
    res.json({ success: true, message: 'Task deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};