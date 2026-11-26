import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { getDatabase } from '../database/db';

export const BASE_URL = 'offline://local-sqlite';

const VAULT_DIR = `${FileSystem.documentDirectory}livy_vault/`;

async function ensureVaultDir() {
  const info = await FileSystem.getInfoAsync(VAULT_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(VAULT_DIR, { intermediates: true });
  }
}

async function hashPassword(password) {
  return await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `livy_salt_${password}`
  );
}

function createHttpError(status, message) {
  const err = new Error(message);
  err.response = { status, data: { message } };
  return err;
}

/**
 * Resolves the active user's local SQLite ID.
 * If a legacy user object exists in AsyncStorage, migrates them safely into SQLite.
 */
async function getCurrentUserId(db) {
  const rawUser = await AsyncStorage.getItem('livy_user');
  if (!rawUser) {
    throw createHttpError(401, 'Not authenticated. Please log in.');
  }

  const parsed = JSON.parse(rawUser);
  const existing = await db.getFirstAsync(
    'SELECT id FROM users WHERE email = ?',
    [parsed.email]
  );

  if (existing) {
    return existing.id;
  }

  // Migrate existing AsyncStorage user into local SQLite safely
  const defaultHash = await hashPassword('livy1234');
  const result = await db.runAsync(
    'INSERT INTO users (full_name, email, password_hash, gender) VALUES (?, ?, ?, ?)',
    [
      parsed.full_name || 'Livy User',
      parsed.email,
      defaultHash,
      parsed.gender || 'Female'
    ]
  );

  const migratedUser = { ...parsed, id: result.lastInsertRowId };
  await AsyncStorage.setItem('livy_user', JSON.stringify(migratedUser));
  return result.lastInsertRowId;
}

function computeCycleStats(logs) {
  if (!logs || logs.length === 0) {
    return {
      average_cycle_length: 28,
      average_period_duration: 5,
      next_estimated_period: null
    };
  }

  // Average period duration
  let totalDuration = 0;
  logs.forEach((log) => {
    const start = new Date(log.start_date);
    const end = new Date(log.end_date || log.start_date);
    const days = Math.max(1, Math.round((end - start) / 86400000) + 1);
    totalDuration += days;
  });
  const avgDuration = Math.round(totalDuration / logs.length);

  // Average cycle length between consecutive start_dates (sorted DESC)
  let avgCycle = 28;
  if (logs.length >= 2) {
    let totalGap = 0;
    let count = 0;
    for (let i = 0; i < logs.length - 1; i++) {
      const newer = new Date(logs[i].start_date);
      const older = new Date(logs[i + 1].start_date);
      const diff = Math.round((newer - older) / 86400000);
      if (diff >= 15 && diff <= 60) {
        totalGap += diff;
        count++;
      }
    }
    if (count > 0) {
      avgCycle = Math.round(totalGap / count);
    }
  }

  const latestStart = new Date(logs[0].start_date);
  const nextDate = new Date(latestStart.getTime() + avgCycle * 86400000);
  const nextEstimated = nextDate.toISOString().slice(0, 10);

  return {
    average_cycle_length: avgCycle,
    average_period_duration: avgDuration,
    next_estimated_period: nextEstimated
  };
}

const api = {
  async get(url) {
    const db = await getDatabase();
    const [path, queryString] = url.split('?');
    const params = new URLSearchParams(queryString || '');
    const userId = await getCurrentUserId(db);

    // 1. HOME OVERVIEW
    if (path === '/home/overview') {
      const currentMonth = new Date().toISOString().slice(0, 7);
      const todayStr = new Date().toISOString().slice(0, 10);

      const expenseRow = await db.getFirstAsync(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM transactions
         WHERE user_id = ? AND type = 'expense' AND transaction_date LIKE ?`,
        [userId, `${currentMonth}%`]
      );

      const eventsRow = await db.getFirstAsync(
        `SELECT COUNT(*) AS count FROM events WHERE user_id = ? AND event_date >= ?`,
        [userId, todayStr]
      );

      const memoriesRow = await db.getFirstAsync(
        `SELECT COUNT(*) AS count FROM memories WHERE user_id = ?`,
        [userId]
      );

      const allTasks = await db.getAllAsync(
        `SELECT * FROM tasks WHERE user_id = ? ORDER BY is_completed ASC, due_date ASC, id DESC`,
        [userId]
      );

      const todayTasks = allTasks.filter((t) => String(t.due_date).slice(0, 10) <= todayStr).slice(0, 5);
      const tasksCompleted = allTasks.filter((t) => Number(t.is_completed) === 1).length;

      return {
        data: {
          overview: {
            monthly_expense: Number(expenseRow?.total || 0),
            upcoming_events_count: Number(eventsRow?.count || 0),
            memories_count: Number(memoriesRow?.count || 0),
            tasks_completed: tasksCompleted,
            tasks_total: allTasks.length,
            today_tasks: todayTasks.map((t) => ({
              ...t,
              is_completed: Boolean(t.is_completed)
            }))
          }
        }
      };
    }

    // 2. MONEY TRACKER
    if (path === '/money/summary') {
      const month = params.get('month') || new Date().toISOString().slice(0, 7);
      const rows = await db.getAllAsync(
        `SELECT type, category, COALESCE(SUM(amount), 0) AS total
         FROM transactions
         WHERE user_id = ? AND transaction_date LIKE ?
         GROUP BY type, category`,
        [userId, `${month}%`]
      );

      let totalIncome = 0;
      let totalExpense = 0;
      const categoryBreakdown = [];

      rows.forEach((r) => {
        if (r.type === 'income') {
          totalIncome += Number(r.total);
        } else {
          totalExpense += Number(r.total);
          categoryBreakdown.push({
            category: r.category,
            spent: Number(r.total)
          });
        }
      });

      const budgets = await db.getAllAsync(
        'SELECT * FROM budgets WHERE user_id = ?',
        [userId]
      );

      return {
        data: {
          summary: {
            total_income: totalIncome,
            total_expense: totalExpense,
            remaining_balance: totalIncome - totalExpense,
            category_breakdown: categoryBreakdown,
            budgets
          }
        }
      };
    }

    if (path === '/money/transactions') {
      const transactions = await db.getAllAsync(
        'SELECT * FROM transactions WHERE user_id = ? ORDER BY transaction_date DESC, id DESC',
        [userId]
      );
      return { data: { transactions } };
    }

    if (path === '/money/budgets') {
      const budgets = await db.getAllAsync(
        'SELECT * FROM budgets WHERE user_id = ?',
        [userId]
      );
      return { data: { budgets } };
    }

    // 3. PERIOD / CYCLE TRACKER
    if (path === '/period/dashboard') {
      const logs = await db.getAllAsync(
        'SELECT * FROM period_logs WHERE user_id = ? ORDER BY start_date DESC, id DESC',
        [userId]
      );
      const checkinsRaw = await db.getAllAsync(
        'SELECT * FROM period_checkins WHERE user_id = ? ORDER BY checkin_date DESC, id DESC LIMIT 30',
        [userId]
      );

      const recentCheckins = checkinsRaw.map((c) => ({
        ...c,
        symptoms: c.symptoms ? JSON.parse(c.symptoms) : []
      }));

      return {
        data: {
          stats: computeCycleStats(logs),
          logs,
          recent_checkins: recentCheckins
        }
      };
    }

    // 4. IMPORTANT DAYS & EVENTS
    if (path === '/events') {
      const events = await db.getAllAsync(
        'SELECT * FROM events WHERE user_id = ? ORDER BY event_date ASC, id DESC',
        [userId]
      );
      return { data: { events } };
    }

    // 5. TO-DO TASKS
    if (path === '/tasks') {
      const tasks = await db.getAllAsync(
        'SELECT * FROM tasks WHERE user_id = ? ORDER BY is_completed ASC, due_date ASC, id DESC',
        [userId]
      );
      return {
        data: {
          tasks: tasks.map((t) => ({
            ...t,
            is_completed: Boolean(t.is_completed)
          }))
        }
      };
    }

    // 6. BEST MOMENTS & MEMORIES
    if (path === '/memories') {
      const memories = await db.getAllAsync(
        'SELECT * FROM memories WHERE user_id = ? ORDER BY memory_date DESC, id DESC',
        [userId]
      );
      return {
        data: {
          memories: memories.map((m) => ({
            ...m,
            is_favorite: Boolean(m.is_favorite)
          }))
        }
      };
    }

    // 7. IMPORTANT DOCUMENTS VAULT
    if (path === '/documents') {
      const documents = await db.getAllAsync(
        'SELECT * FROM documents WHERE user_id = ? ORDER BY created_at DESC, id DESC',
        [userId]
      );
      return { data: { documents } };
    }

    throw createHttpError(404, `Unknown offline GET route: ${path}`);
  },

  async post(url, body = {}) {
    const db = await getDatabase();

    // AUTH: REGISTER
    if (url === '/auth/register') {
      const { full_name, email, password, gender } = body;
      const cleanEmail = String(email || '').trim().toLowerCase();

      const existing = await db.getFirstAsync(
        'SELECT id FROM users WHERE email = ?',
        [cleanEmail]
      );
      if (existing) {
        throw createHttpError(409, 'An account with this email already exists on this device.');
      }

      const passwordHash = await hashPassword(password);
      const res = await db.runAsync(
        'INSERT INTO users (full_name, email, password_hash, gender) VALUES (?, ?, ?, ?)',
        [full_name.trim(), cleanEmail, passwordHash, gender || 'Female']
      );

      return {
        data: {
          message: 'Account created locally.',
          user: {
            id: res.lastInsertRowId,
            full_name: full_name.trim(),
            email: cleanEmail,
            gender: gender || 'Female'
          }
        }
      };
    }

    // AUTH: LOGIN
    if (url === '/auth/login') {
      const { email, password } = body;
      const cleanEmail = String(email || '').trim().toLowerCase();
      const userRow = await db.getFirstAsync(
        'SELECT * FROM users WHERE email = ?',
        [cleanEmail]
      );

      if (!userRow) {
        throw createHttpError(401, 'No local account found with that email. Please register first or restore from Google Drive.');
      }

      const inputHash = await hashPassword(password);
      if (inputHash !== userRow.password_hash) {
        throw createHttpError(401, 'Incorrect password.');
      }

      const userObj = {
        id: userRow.id,
        full_name: userRow.full_name,
        email: userRow.email,
        gender: userRow.gender || 'Female'
      };

      return {
        data: {
          token: `local_token_${userRow.id}_${Date.now()}`,
          user: userObj
        }
      };
    }

    // AUTH: FORGOT PASSWORD
    if (url === '/auth/forgot-password') {
      const { email, new_password } = body;
      const cleanEmail = String(email || '').trim().toLowerCase();
      const userRow = await db.getFirstAsync(
        'SELECT id FROM users WHERE email = ?',
        [cleanEmail]
      );

      if (!userRow) {
        throw createHttpError(404, 'No local account found with that email.');
      }

      const newHash = await hashPassword(new_password);
      await db.runAsync(
        'UPDATE users SET password_hash = ? WHERE id = ?',
        [newHash, userRow.id]
      );

      return { data: { message: 'Password updated successfully.' } };
    }

    const userId = await getCurrentUserId(db);

    // MONEY: ADD TRANSACTION
    if (url === '/money/transactions') {
      const { title, amount, type, category, payment_method, transaction_date, notes } = body;
      const res = await db.runAsync(
        `INSERT INTO transactions (user_id, title, amount, type, category, payment_method, transaction_date, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          title,
          Number(amount),
          type,
          category,
          payment_method || 'UPI',
          transaction_date || new Date().toISOString().slice(0, 10),
          notes || null
        ]
      );
      return { data: { id: res.lastInsertRowId } };
    }

    // MONEY: SET BUDGET
    if (url === '/money/budgets') {
      const { category, monthly_limit } = body;
      await db.runAsync(
        `INSERT INTO budgets (user_id, category, monthly_limit)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id, category) DO UPDATE SET monthly_limit = excluded.monthly_limit`,
        [userId, category, Number(monthly_limit)]
      );
      return { data: { message: 'Budget saved.' } };
    }

    // PERIOD: CHECK-IN
    if (url === '/period/checkin') {
      const { checkin_date, symptoms, mood, energy_level, notes } = body;
      const symptomsJson = JSON.stringify(symptoms || []);

      const existing = await db.getFirstAsync(
        'SELECT id FROM period_checkins WHERE user_id = ? AND checkin_date = ?',
        [userId, checkin_date]
      );

      if (existing) {
        await db.runAsync(
          `UPDATE period_checkins SET symptoms = ?, mood = ?, energy_level = ?, notes = ? WHERE id = ?`,
          [symptomsJson, mood || null, energy_level || null, notes || null, existing.id]
        );
        return { data: { id: existing.id } };
      }

      const res = await db.runAsync(
        `INSERT INTO period_checkins (user_id, checkin_date, symptoms, mood, energy_level, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, checkin_date, symptomsJson, mood || null, energy_level || null, notes || null]
      );
      return { data: { id: res.lastInsertRowId } };
    }

    // PERIOD: LOGS
    if (url === '/period/logs') {
      const { start_date, end_date, flow_intensity } = body;
      const res = await db.runAsync(
        `INSERT INTO period_logs (user_id, start_date, end_date, flow_intensity)
         VALUES (?, ?, ?, ?)`,
        [userId, start_date, end_date || start_date, flow_intensity || 'Medium']
      );
      return { data: { id: res.lastInsertRowId } };
    }

    // EVENTS: CREATE
    if (url === '/events') {
      const { title, event_date, category, notes } = body;
      const res = await db.runAsync(
        `INSERT INTO events (user_id, title, event_date, category, notes)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, title, event_date, category || 'Birthday', notes || null]
      );
      return { data: { id: res.lastInsertRowId } };
    }

    // TASKS: CREATE
    if (url === '/tasks') {
      const { title, category, priority, due_date } = body;
      const res = await db.runAsync(
        `INSERT INTO tasks (user_id, title, category, priority, due_date, is_completed)
         VALUES (?, ?, ?, ?, ?, 0)`,
        [userId, title, category || 'Personal', priority || 'Medium', due_date]
      );
      return { data: { id: res.lastInsertRowId } };
    }

    // MEMORIES: CREATE
    if (url === '/memories') {
      const { title, entry_type, content, quote_author, mood, memory_date, category, is_favorite } = body;
      const res = await db.runAsync(
        `INSERT INTO memories (user_id, title, entry_type, content, quote_author, mood, memory_date, category, is_favorite)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          title || null,
          entry_type || 'Diary',
          content,
          quote_author || null,
          mood || 'Calm',
          memory_date || new Date().toISOString().slice(0, 10),
          category || 'Personal',
          is_favorite ? 1 : 0
        ]
      );
      return { data: { id: res.lastInsertRowId } };
    }

    // DOCUMENTS: SAVE FILE LOCALLY IN VAULT
    if (url === '/documents') {
      await ensureVaultDir();

      // Supports both FormData (legacy call signature) and plain JSON object
      let title = 'Document';
      let category = 'Personal';
      let description = null;
      let fileObj = null;

      if (body && typeof body.getParts === 'function') {
        const parts = body.getParts();
        parts.forEach((p) => {
          if (p.fieldName === 'title') title = p.string;
          if (p.fieldName === 'category') category = p.string;
          if (p.fieldName === 'description') description = p.string;
          if (p.fieldName === 'file') fileObj = p;
        });
      } else if (body && body._parts) {
        body._parts.forEach(([key, val]) => {
          if (key === 'title') title = val;
          if (key === 'category') category = val;
          if (key === 'description') description = val;
          if (key === 'file') fileObj = val;
        });
      } else {
        title = body.title || 'Document';
        category = body.category || 'Personal';
        description = body.description || null;
        fileObj = body.file;
      }

      if (!fileObj || !fileObj.uri) {
        throw createHttpError(400, 'No file selected.');
      }

      const originalName = fileObj.name || `doc_${Date.now()}`;
      const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const destUri = `${VAULT_DIR}${Date.now()}_${safeName}`;

      await FileSystem.copyAsync({
        from: fileObj.uri,
        to: destUri
      });

      const fileInfo = await FileSystem.getInfoAsync(destUri);
      const fileSize = fileInfo.exists && fileInfo.size ? fileInfo.size : 0;

      const res = await db.runAsync(
        `INSERT INTO documents (user_id, title, category, description, original_filename, mime_type, file_size, local_uri)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          title,
          category,
          description,
          originalName,
          fileObj.type || 'application/octet-stream',
          fileSize,
          destUri
        ]
      );

      return { data: { id: res.lastInsertRowId } };
    }

    throw createHttpError(404, `Unknown offline POST route: ${url}`);
  },

  async put(url, body = {}) {
    const db = await getDatabase();
    const userId = await getCurrentUserId(db);

    if (url === '/auth/profile') {
      const { full_name } = body;
      await db.runAsync(
        'UPDATE users SET full_name = ? WHERE id = ?',
        [full_name, userId]
      );
      const updated = await db.getFirstAsync(
        'SELECT id, full_name, email, gender FROM users WHERE id = ?',
        [userId]
      );
      return { data: { user: updated } };
    }

    if (url.startsWith('/events/')) {
      const id = Number(url.split('/').pop());
      const { title, event_date, category, notes } = body;
      await db.runAsync(
        `UPDATE events SET title = ?, event_date = ?, category = ?, notes = ?
         WHERE id = ? AND user_id = ?`,
        [title, event_date, category, notes || null, id, userId]
      );
      return { data: { message: 'Event updated.' } };
    }

    if (url.startsWith('/tasks/')) {
      const id = Number(url.split('/').pop());
      const { title, category, priority, due_date } = body;
      await db.runAsync(
        `UPDATE tasks SET title = ?, category = ?, priority = ?, due_date = ?
         WHERE id = ? AND user_id = ?`,
        [title, category, priority, due_date, id, userId]
      );
      return { data: { message: 'Task updated.' } };
    }

    if (url.startsWith('/memories/')) {
      const id = Number(url.split('/').pop());
      const { title, entry_type, content, quote_author, mood, category } = body;
      await db.runAsync(
        `UPDATE memories SET title = ?, entry_type = ?, content = ?, quote_author = ?, mood = ?, category = ?
         WHERE id = ? AND user_id = ?`,
        [title || null, entry_type, content, quote_author || null, mood, category, id, userId]
      );
      return { data: { message: 'Memory updated.' } };
    }

    throw createHttpError(404, `Unknown offline PUT route: ${url}`);
  },

  async patch(url) {
    const db = await getDatabase();
    const userId = await getCurrentUserId(db);

    if (url.startsWith('/tasks/') && url.endsWith('/toggle')) {
      const id = Number(url.split('/')[2]);
      await db.runAsync(
        `UPDATE tasks SET is_completed = CASE WHEN is_completed = 1 THEN 0 ELSE 1 END
         WHERE id = ? AND user_id = ?`,
        [id, userId]
      );
      return { data: { message: 'Task toggled.' } };
    }

    if (url.startsWith('/memories/') && url.endsWith('/favorite')) {
      const id = Number(url.split('/')[2]);
      await db.runAsync(
        `UPDATE memories SET is_favorite = CASE WHEN is_favorite = 1 THEN 0 ELSE 1 END
         WHERE id = ? AND user_id = ?`,
        [id, userId]
      );
      return { data: { message: 'Favorite toggled.' } };
    }

    throw createHttpError(404, `Unknown offline PATCH route: ${url}`);
  },

  async delete(url) {
    const db = await getDatabase();
    const userId = await getCurrentUserId(db);

    if (url.startsWith('/money/transactions/')) {
      const id = Number(url.split('/').pop());
      await db.runAsync('DELETE FROM transactions WHERE id = ? AND user_id = ?', [id, userId]);
      return { data: { message: 'Deleted.' } };
    }

    if (url.startsWith('/period/logs/')) {
      const id = Number(url.split('/').pop());
      await db.runAsync('DELETE FROM period_logs WHERE id = ? AND user_id = ?', [id, userId]);
      return { data: { message: 'Deleted.' } };
    }

    if (url.startsWith('/period/checkin/')) {
      const id = Number(url.split('/').pop());
      await db.runAsync('DELETE FROM period_checkins WHERE id = ? AND user_id = ?', [id, userId]);
      return { data: { message: 'Deleted.' } };
    }

    if (url.startsWith('/events/')) {
      const id = Number(url.split('/').pop());
      await db.runAsync('DELETE FROM events WHERE id = ? AND user_id = ?', [id, userId]);
      return { data: { message: 'Deleted.' } };
    }

    if (url.startsWith('/tasks/')) {
      const id = Number(url.split('/').pop());
      await db.runAsync('DELETE FROM tasks WHERE id = ? AND user_id = ?', [id, userId]);
      return { data: { message: 'Deleted.' } };
    }

    if (url.startsWith('/memories/')) {
      const id = Number(url.split('/').pop());
      await db.runAsync('DELETE FROM memories WHERE id = ? AND user_id = ?', [id, userId]);
      return { data: { message: 'Deleted.' } };
    }

    if (url.startsWith('/documents/')) {
      const id = Number(url.split('/').pop());
      const doc = await db.getFirstAsync(
        'SELECT local_uri FROM documents WHERE id = ? AND user_id = ?',
        [id, userId]
      );
      if (doc?.local_uri) {
        const info = await FileSystem.getInfoAsync(doc.local_uri);
        if (info.exists) {
          await FileSystem.deleteAsync(doc.local_uri, { idempotent: true });
        }
      }
      await db.runAsync('DELETE FROM documents WHERE id = ? AND user_id = ?', [id, userId]);
      return { data: { message: 'Deleted.' } };
    }

    throw createHttpError(404, `Unknown offline DELETE route: ${url}`);
  }
};

export default api;