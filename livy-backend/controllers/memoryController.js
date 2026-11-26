const db = require('../config/db');

// GET /api/memories?category=Personal&entry_type=Quote&search=learn
exports.getMemories = async (req, res) => {
  try {
    const { category, entry_type, search, favorite } = req.query;
    let sql = 'SELECT * FROM memories WHERE user_id = ?';
    const params = [req.user.id];

    if (category && category !== 'All') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (entry_type && entry_type !== 'All') {
      sql += ' AND entry_type = ?';
      params.push(entry_type);
    }
    if (favorite === 'true') {
      sql += ' AND is_favorite = TRUE';
    }
    if (search) {
      sql += ' AND (title LIKE ? OR content LIKE ? OR quote_author LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY memory_date DESC, id DESC';
    const [rows] = await db.query(sql, params);
    res.json({ success: true, memories: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/memories
exports.createMemory = async (req, res) => {
  try {
    const {
      title,
      entry_type,
      content,
      quote_author,
      mood,
      memory_date,
      location,
      category,
      is_favorite
    } = req.body;

    if (!title || !content || !memory_date) {
      return res.status(400).json({
        success: false,
        message: 'Title, content (diary/quote text), and date are required.'
      });
    }

    const [result] = await db.query(
      `INSERT INTO memories 
       (user_id, title, entry_type, content, quote_author, mood, memory_date, location, category, is_favorite)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title.trim(),
        entry_type || 'Diary',
        content.trim(),
        quote_author ? quote_author.trim() : null,
        mood || 'Calm',
        memory_date,
        location ? location.trim() : null,
        category || 'Everyday moments',
        Boolean(is_favorite)
      ]
    );

    res.status(201).json({
      success: true,
      id: result.insertId,
      message: 'Diary entry / quote saved!'
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/memories/:id
exports.updateMemory = async (req, res) => {
  try {
    const {
      title,
      entry_type,
      content,
      quote_author,
      mood,
      memory_date,
      location,
      category,
      is_favorite
    } = req.body;

    if (!title || !content || !memory_date) {
      return res.status(400).json({
        success: false,
        message: 'Title, content, and date are required.'
      });
    }

    const [result] = await db.query(
      `UPDATE memories 
       SET title = ?, entry_type = ?, content = ?, quote_author = ?, mood = ?, 
           memory_date = ?, location = ?, category = ?, is_favorite = ?
       WHERE id = ? AND user_id = ?`,
      [
        title.trim(),
        entry_type || 'Diary',
        content.trim(),
        quote_author ? quote_author.trim() : null,
        mood || 'Calm',
        memory_date,
        location ? location.trim() : null,
        category || 'Everyday moments',
        Boolean(is_favorite),
        req.params.id,
        req.user.id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Memory entry not found.' });
    }

    res.json({ success: true, message: 'Memory entry updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/memories/:id/favorite
exports.toggleFavorite = async (req, res) => {
  try {
    const [result] = await db.query(
      'UPDATE memories SET is_favorite = NOT is_favorite WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Memory entry not found.' });
    }

    res.json({ success: true, message: 'Favorite status updated.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/memories/:id
exports.deleteMemory = async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM memories WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Memory entry not found.' });
    }

    res.json({ success: true, message: 'Memory entry deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};