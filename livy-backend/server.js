require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const db = require('./config/db');
const { protect } = require('./middleware/authMiddleware');

const app = express();

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Health check route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '🌷 Livy Backend is alive! Your Life, Your Little Space.'
  });
});

// All 6 Module Routes + Auth
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/money', require('./routes/moneyRoutes'));
app.use('/api/period', require('./routes/periodRoutes'));
app.use('/api/events', require('./routes/eventRoutes'));
app.use('/api/tasks', require('./routes/taskRoutes'));
app.use('/api/memories', require('./routes/memoryRoutes'));
app.use('/api/documents', require('./routes/documentRoutes'));

// Home Screen Aggregated Endpoint
app.get('/api/home/overview', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const month = new Date().toISOString().slice(0, 7);

    const [[money]] = await db.query(
      `SELECT COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS monthly_expense
       FROM transactions WHERE user_id = ? AND DATE_FORMAT(transaction_date, '%Y-%m') = ?`,
      [userId, month]
    );

    const [[taskStats]] = await db.query(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN is_completed = TRUE THEN 1 ELSE 0 END) AS completed
       FROM tasks WHERE user_id = ?`,
      [userId]
    );

    const [tasks] = await db.query(
      'SELECT * FROM tasks WHERE user_id = ? ORDER BY is_completed ASC, due_date ASC LIMIT 4',
      [userId]
    );

    const [events] = await db.query(
      'SELECT * FROM important_days WHERE user_id = ? AND event_date >= CURDATE() ORDER BY event_date ASC LIMIT 3',
      [userId]
    );

    const [[memCount]] = await db.query('SELECT COUNT(*) AS count FROM memories WHERE user_id = ?', [userId]);

    res.json({
      success: true,
      overview: {
        monthly_expense: Number(money.monthly_expense),
        tasks_completed: Number(taskStats.completed || 0),
        tasks_total: Number(taskStats.total || 0),
        upcoming_events_count: events.length,
        memories_count: Number(memCount.count || 0),
        today_tasks: tasks,
        upcoming_events: events
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(400).json({ success: false, message: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🌷 Livy Backend running at http://localhost:${PORT}`);
});