const fs = require('fs');
const path = require('path');
const db = require('../config/db');

const getMimeFromFilename = (filename, fallback = 'application/octet-stream') => {
  const ext = path.extname(filename || '').toLowerCase();
  const map = {
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.heic': 'image/heic',
    '.heif': 'image/heif',
    '.gif': 'image/gif',
    '.bmp': 'image/bmp',
    '.svg': 'image/svg+xml',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.txt': 'text/plain',
    '.csv': 'text/csv'
  };
  return map[ext] || fallback;
};

exports.getDocuments = async (req, res) => {
  try {
    const { category, search } = req.query;
    let sql = `SELECT id, title, category, description, original_filename, mime_type, file_size, expiry_date, created_at
               FROM documents WHERE user_id = ?`;
    const params = [req.user.id];

    if (category && category !== 'All') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (search) {
      sql += ' AND (title LIKE ? OR description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY created_at DESC';
    const [rows] = await db.query(sql, params);
    res.json({ success: true, documents: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Document file is required.' });
    }

    const { title, category, description, expiry_date } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Document title is required.' });
    }

    const resolvedMime =
      !req.file.mimetype || req.file.mimetype === 'application/octet-stream'
        ? getMimeFromFilename(req.file.originalname, 'application/octet-stream')
        : req.file.mimetype;

    const [result] = await db.query(
      `INSERT INTO documents (user_id, title, category, description, file_path, original_filename, mime_type, file_size, expiry_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title.trim(),
        category || 'Personal',
        description && description.trim() ? description.trim() : null,
        req.file.filename,
        req.file.originalname,
        resolvedMime,
        req.file.size,
        expiry_date || null
      ]
    );

    res.status(201).json({ success: true, id: result.insertId, message: 'Document stored securely.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.downloadDocument = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT file_path, original_filename, mime_type FROM documents WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Document not found.' });

    const doc = rows[0];
    const fullPath = path.join(__dirname, '..', 'uploads', 'documents', doc.file_path);
    if (!fs.existsSync(fullPath)) return res.status(404).json({ success: false, message: 'Stored file missing.' });

    const contentType = doc.mime_type || getMimeFromFilename(doc.original_filename);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.original_filename)}"`);
    fs.createReadStream(fullPath).pipe(res);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteDocument = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT file_path FROM documents WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.user.id
    ]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Document not found.' });

    const fullPath = path.join(__dirname, '..', 'uploads', 'documents', rows[0].file_path);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);

    await db.query('DELETE FROM documents WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json({ success: true, message: 'Document deleted permanently.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
