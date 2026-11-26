const db = require('../config/db');

// GET /api/events
exports.getEvents = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM important_days WHERE user_id = ? ORDER BY event_date ASC',
      [req.user.id]
    );
    res.json({ success: true, events: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/events
exports.createEvent = async (req, res) => {
  try {
    const { title, category, event_date, repeat_option, reminder_time, notes } = req.body;
    if (!title || !event_date) {
      return res.status(400).json({ success: false, message: 'Event title and date are required.' });
    }

    const [result] = await db.query(
      `INSERT INTO important_days (user_id, title, category, event_date, repeat_option, reminder_time, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title.trim(),
        category || 'Personal',
        event_date,
        repeat_option || 'Yearly',
        reminder_time || '09:00:00',
        notes || null
      ]
    );

    res.status(201).json({ success: true, id: result.insertId, message: 'Important day added.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/events/:id
exports.updateEvent = async (req, res) => {
  try {
    const { title, category, event_date, repeat_option, reminder_time, notes } = req.body;
    if (!title || !event_date) {
      return res.status(400).json({ success: false, message: 'Event title and date are required.' });
    }

    const [result] = await db.query(
      `UPDATE important_days 
       SET title = ?, category = ?, event_date = ?, repeat_option = ?, reminder_time = ?, notes = ?
       WHERE id = ? AND user_id = ?`,
      [
        title.trim(),
        category || 'Personal',
        event_date,
        repeat_option || 'Yearly',
        reminder_time || '09:00:00',
        notes || null,
        req.params.id,
        req.user.id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    res.json({ success: true, message: 'Important day updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/events/:id
exports.deleteEvent = async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM important_days WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }
    res.json({ success: true, message: 'Important day removed.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};