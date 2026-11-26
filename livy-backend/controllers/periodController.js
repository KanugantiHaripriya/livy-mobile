const db = require('../config/db');

// GET /api/period/dashboard
exports.getPeriodDashboard = async (req, res) => {
  try {
    const [logs] = await db.query(
      'SELECT * FROM period_logs WHERE user_id = ? ORDER BY start_date DESC LIMIT 12',
      [req.user.id]
    );

    const [checkins] = await db.query(
      'SELECT * FROM daily_cycle_checkins WHERE user_id = ? ORDER BY checkin_date DESC LIMIT 30',
      [req.user.id]
    );

    let avgCycleLength = 28;
    let avgDuration = 5;
    let nextEstimatedDate = null;

    if (logs.length >= 2) {
      let totalDiff = 0;
      let count = 0;
      for (let i = 0; i < logs.length - 1; i++) {
        const d1 = new Date(logs[i].start_date);
        const d2 = new Date(logs[i + 1].start_date);
        const diffDays = Math.round((d1 - d2) / (1000 * 60 * 60 * 24));
        if (diffDays >= 20 && diffDays <= 45) {
          totalDiff += diffDays;
          count++;
        }
      }
      if (count > 0) avgCycleLength = Math.round(totalDiff / count);
    }

    const completedLogs = logs.filter((l) => l.end_date);
    if (completedLogs.length > 0) {
      const totalDur = completedLogs.reduce((acc, l) => {
        const dur =
          Math.round((new Date(l.end_date) - new Date(l.start_date)) / (1000 * 60 * 60 * 24)) + 1;
        return acc + Math.max(1, dur);
      }, 0);
      avgDuration = Math.round(totalDur / completedLogs.length);
    }

    if (logs.length > 0) {
      const latestStart = new Date(logs[0].start_date);
      latestStart.setDate(latestStart.getDate() + avgCycleLength);
      nextEstimatedDate = latestStart.toISOString().slice(0, 10);
    }

    res.json({
      success: true,
      stats: {
        average_cycle_length: avgCycleLength,
        average_period_duration: avgDuration,
        next_estimated_period: nextEstimatedDate,
        disclaimer: 'Cycle predictions are estimates for personal awareness and not medical guarantees.'
      },
      logs,
      recent_checkins: checkins
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/period/logs
exports.logPeriod = async (req, res) => {
  try {
    const { start_date, end_date, flow_intensity, symptoms, mood, notes } = req.body;
    if (!start_date) {
      return res.status(400).json({ success: false, message: 'Start date is required.' });
    }

    const [result] = await db.query(
      `INSERT INTO period_logs (user_id, start_date, end_date, flow_intensity, symptoms, mood, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        start_date,
        end_date || null,
        flow_intensity || 'Medium',
        symptoms ? JSON.stringify(symptoms) : null,
        mood || null,
        notes || null
      ]
    );

    res.status(201).json({ success: true, id: result.insertId, message: 'Period log saved privately.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/period/checkin
exports.saveDailyCheckin = async (req, res) => {
  try {
    const { checkin_date, symptoms, mood, energy_level, notes } = req.body;
    const date = checkin_date || new Date().toISOString().slice(0, 10);

    await db.query(
      `INSERT INTO daily_cycle_checkins (user_id, checkin_date, symptoms, mood, energy_level, notes)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         symptoms = VALUES(symptoms),
         mood = VALUES(mood),
         energy_level = VALUES(energy_level),
         notes = VALUES(notes)`,
      [
        req.user.id,
        date,
        symptoms ? JSON.stringify(symptoms) : null,
        mood || null,
        energy_level || 'Moderate',
        notes || null
      ]
    );

    res.json({ success: true, message: 'Daily wellness check-in saved.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/period/logs/:id
exports.deletePeriodLog = async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM period_logs WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Period log not found.' });
    }
    res.json({ success: true, message: 'Period log deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/period/checkin/:id
exports.deleteCheckin = async (req, res) => {
  try {
    const [result] = await db.query(
      'DELETE FROM daily_cycle_checkins WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Check-in entry not found.' });
    }
    res.json({ success: true, message: 'Check-in entry deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};