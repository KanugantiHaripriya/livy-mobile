import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as FileSystem from 'expo-file-system/legacy';
import * as ExpoCrypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CryptoJS from 'crypto-js';
import { getDatabase } from '../database/db';

// Polyfill Web Crypto getRandomValues for crypto-js in React Native
if (typeof global.crypto !== 'object') {
  global.crypto = {};
}
if (typeof global.crypto.getRandomValues !== 'function') {
  global.crypto.getRandomValues = (typedArray) => ExpoCrypto.getRandomValues(typedArray);
}

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_ANDROID_CLIENT_ID =
  '310611483312-j7bf4vujbprnu5sfina79648hgdvqrpb.apps.googleusercontent.com';
const REVERSED_CLIENT_SCHEME = 'com.googleusercontent.apps.310611483312-j7bf4vujbprnu5sfina79648hgdvqrpb';
const BACKUP_FILE_NAME = 'livy_encrypted_backup.enc';
const VAULT_DIR = `${FileSystem.documentDirectory}livy_vault/`;

const GOOGLE_DISCOVERY = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke'
};

function getLastBackupKey(userId) {
  return `@livy_last_google_backup_${userId}`;
}

export async function getLastBackupTimestamp(userId) {
  if (!userId) return null;
  try {
    return await AsyncStorage.getItem(getLastBackupKey(userId));
  } catch {
    return null;
  }
}

function encryptWithPassphrase(plainText, passphrase) {
  // Generate 64-bit random salt via ExpoCrypto so crypto-js never relies on Node crypto
  const saltBytes = ExpoCrypto.getRandomBytes(8);
  const saltWords = [];
  for (let i = 0; i < saltBytes.length; i += 4) {
    saltWords.push(
      ((saltBytes[i] << 24) |
        (saltBytes[i + 1] << 16) |
        (saltBytes[i + 2] << 8) |
        saltBytes[i + 3]) >>> 0
    );
  }
  const salt = CryptoJS.lib.WordArray.create(saltWords, 8);
  const keyAndIv = CryptoJS.EvpKDF(passphrase, salt, {
    keySize: 8 + 4,
    iterations: 1
  });
  const key = CryptoJS.lib.WordArray.create(keyAndIv.words.slice(0, 8), 32);
  const iv = CryptoJS.lib.WordArray.create(keyAndIv.words.slice(8, 12), 16);

  const encrypted = CryptoJS.AES.encrypt(plainText, key, { iv });
  const openSslPayload = CryptoJS.lib.WordArray.create([0x53616c74, 0x65645f5f], 8)
    .concat(salt)
    .concat(encrypted.ciphertext);

  return CryptoJS.enc.Base64.stringify(openSslPayload);
}

async function signInWithGoogleDrive() {
  const redirectUri = AuthSession.makeRedirectUri({
    native: `${REVERSED_CLIENT_SCHEME}:/oauth2redirect`
  });

  const request = new AuthSession.AuthRequest({
    clientId: GOOGLE_ANDROID_CLIENT_ID,
    scopes: ['https://www.googleapis.com/auth/drive.file'],
    redirectUri,
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
    extraParams: {
      access_type: 'offline',
      prompt: 'select_account'
    }
  });

  const result = await request.promptAsync(GOOGLE_DISCOVERY);

  if (result.type !== 'success' || !result.params?.code) {
    if (result.type === 'cancel' || result.type === 'dismiss') {
      throw new Error('Google sign-in was cancelled.');
    }
    throw new Error(
      result.params?.error_description ||
        result.params?.error ||
        'Google authentication did not complete.'
    );
  }

  const tokenResult = await AuthSession.exchangeCodeAsync(
    {
      clientId: GOOGLE_ANDROID_CLIENT_ID,
      code: result.params.code,
      redirectUri,
      extraParams: {
        code_verifier: request.codeVerifier
      }
    },
    GOOGLE_DISCOVERY
  );

  if (!tokenResult?.accessToken) {
    throw new Error('Could not obtain Google Drive access token.');
  }

  return tokenResult.accessToken;
}

export async function backupToGoogleDrive(userId, passphrase) {
  const cleanPass = String(passphrase || '').trim();
  if (!cleanPass || cleanPass.length < 4) {
    throw new Error('Please enter a secret passphrase of at least 4 characters.');
  }

  const db = await getDatabase();
  const user = await db.getFirstAsync(
    'SELECT full_name, email, password_hash, gender, created_at FROM users WHERE id = ?',
    [userId]
  );
  if (!user) {
    throw new Error('User profile not found on this device.');
  }

  const transactions = await db.getAllAsync('SELECT * FROM transactions WHERE user_id = ?', [userId]);
  const budgets = await db.getAllAsync('SELECT * FROM budgets WHERE user_id = ?', [userId]);
  const period_logs = await db.getAllAsync('SELECT * FROM period_logs WHERE user_id = ?', [userId]);
  const period_checkins = await db.getAllAsync('SELECT * FROM period_checkins WHERE user_id = ?', [userId]);
  const events = await db.getAllAsync('SELECT * FROM events WHERE user_id = ?', [userId]);
  const tasks = await db.getAllAsync('SELECT * FROM tasks WHERE user_id = ?', [userId]);
  const memories = await db.getAllAsync('SELECT * FROM memories WHERE user_id = ?', [userId]);
  const rawDocs = await db.getAllAsync('SELECT * FROM documents WHERE user_id = ?', [userId]);

  const documents = [];
  for (const doc of rawDocs) {
    let base64Data = null;
    if (doc.local_uri) {
      try {
        const info = await FileSystem.getInfoAsync(doc.local_uri);
        if (info.exists) {
          base64Data = await FileSystem.readAsStringAsync(doc.local_uri, {
            encoding: FileSystem.EncodingType.Base64
          });
        }
      } catch {
        base64Data = null;
      }
    }
    documents.push({ ...doc, base64Data });
  }

  const timestamp = new Date().toISOString();
  const payload = {
    app: 'Livy',
    version: 1,
    exportedAt: timestamp,
    user,
    data: {
      transactions,
      budgets,
      period_logs,
      period_checkins,
      events,
      tasks,
      memories,
      documents
    }
  };

  const encryptedCiphertext = encryptWithPassphrase(
    JSON.stringify(payload),
    cleanPass
  );

  const accessToken = await signInWithGoogleDrive();

  const query = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const searchJson = await searchRes.json();
  if (!searchRes.ok) {
    throw new Error(searchJson.error?.message || 'Failed to check existing Google Drive backup.');
  }

  const existingFileId = searchJson.files?.[0]?.id;
  const boundary = 'livy_backup_boundary_2026';
  const metadata = {
    name: BACKUP_FILE_NAME,
    mimeType: 'application/octet-stream'
  };

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/octet-stream\r\n\r\n` +
    `${encryptedCiphertext}\r\n` +
    `--${boundary}--`;

  const uploadUrl = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

  const uploadRes = await fetch(uploadUrl, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`
    },
    body: multipartBody
  });

  const uploadJson = await uploadRes.json();
  if (!uploadRes.ok) {
    throw new Error(uploadJson.error?.message || 'Failed to upload encrypted backup to Google Drive.');
  }

  await AsyncStorage.setItem(getLastBackupKey(userId), timestamp);

  return {
    timestamp,
    counts: {
      transactions: transactions.length,
      tasks: tasks.length,
      memories: memories.length,
      events: events.length,
      documents: documents.length
    }
  };
}

export async function restoreFromGoogleDrive(userId, passphrase) {
  const cleanPass = String(passphrase || '').trim();
  if (!cleanPass) {
    throw new Error('Please enter your backup decryption passphrase.');
  }

  const accessToken = await signInWithGoogleDrive();

  const query = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const searchJson = await searchRes.json();
  if (!searchRes.ok) {
    throw new Error(searchJson.error?.message || 'Could not search Google Drive for backups.');
  }

  const backupFile = searchJson.files?.[0];
  if (!backupFile?.id) {
    throw new Error('No Livy backup file (livy_encrypted_backup.enc) found on this Google Drive.');
  }

  const downloadRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${backupFile.id}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!downloadRes.ok) {
    throw new Error('Failed to download backup file from Google Drive.');
  }

  const encryptedCiphertext = await downloadRes.text();

  let parsed;
  try {
    const bytes = CryptoJS.AES.decrypt(encryptedCiphertext, cleanPass);
    const decryptedText = bytes.toString(CryptoJS.enc.Utf8);
    if (!decryptedText) {
      throw new Error('Empty output');
    }
    parsed = JSON.parse(decryptedText);
  } catch {
    throw new Error('Incorrect passphrase or corrupted backup file.');
  }

  if (parsed?.app !== 'Livy' || !parsed?.data) {
    throw new Error('Invalid Livy backup file format.');
  }

  const db = await getDatabase();

  const vaultDirInfo = await FileSystem.getInfoAsync(VAULT_DIR);
  if (!vaultDirInfo.exists) {
    await FileSystem.makeDirectoryAsync(VAULT_DIR, { intermediates: true });
  }

  const oldDocs = await db.getAllAsync('SELECT local_uri FROM documents WHERE user_id = ?', [userId]);
  for (const oldDoc of oldDocs) {
    if (oldDoc.local_uri) {
      await FileSystem.deleteAsync(oldDoc.local_uri, { idempotent: true }).catch(() => {});
    }
  }

  await db.runAsync('DELETE FROM transactions WHERE user_id = ?', [userId]);
  await db.runAsync('DELETE FROM budgets WHERE user_id = ?', [userId]);
  await db.runAsync('DELETE FROM period_logs WHERE user_id = ?', [userId]);
  await db.runAsync('DELETE FROM period_checkins WHERE user_id = ?', [userId]);
  await db.runAsync('DELETE FROM events WHERE user_id = ?', [userId]);
  await db.runAsync('DELETE FROM tasks WHERE user_id = ?', [userId]);
  await db.runAsync('DELETE FROM memories WHERE user_id = ?', [userId]);
  await db.runAsync('DELETE FROM documents WHERE user_id = ?', [userId]);

  const d = parsed.data;
  for (const row of d.transactions || []) {
    await db.runAsync(
      `INSERT INTO transactions (user_id, title, amount, type, category, payment_method, transaction_date, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, row.title, row.amount, row.type, row.category, row.payment_method || 'UPI', row.transaction_date, row.notes || null, row.created_at || new Date().toISOString()]
    );
  }
  for (const row of d.budgets || []) {
    await db.runAsync('INSERT INTO budgets (user_id, category, monthly_limit) VALUES (?, ?, ?)', [userId, row.category, row.monthly_limit]);
  }
  for (const row of d.period_logs || []) {
    await db.runAsync(
      'INSERT INTO period_logs (user_id, start_date, end_date, flow_intensity, created_at) VALUES (?, ?, ?, ?, ?)',
      [userId, row.start_date, row.end_date, row.flow_intensity || 'Medium', row.created_at || new Date().toISOString()]
    );
  }
  for (const row of d.period_checkins || []) {
    await db.runAsync(
      'INSERT INTO period_checkins (user_id, checkin_date, symptoms, mood, energy_level, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, row.checkin_date, row.symptoms || '[]', row.mood || null, row.energy_level || null, row.notes || null, row.created_at || new Date().toISOString()]
    );
  }
  for (const row of d.events || []) {
    await db.runAsync(
      'INSERT INTO events (user_id, title, event_date, category, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, row.title, row.event_date, row.category || 'Birthday', row.notes || null, row.created_at || new Date().toISOString()]
    );
  }
  for (const row of d.tasks || []) {
    await db.runAsync(
      'INSERT INTO tasks (user_id, title, category, priority, due_date, is_completed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, row.title, row.category || 'Personal', row.priority || 'Medium', row.due_date, row.is_completed ? 1 : 0, row.created_at || new Date().toISOString()]
    );
  }
  for (const row of d.memories || []) {
    await db.runAsync(
      'INSERT INTO memories (user_id, title, entry_type, content, quote_author, mood, memory_date, category, is_favorite, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, row.title || null, row.entry_type || 'Diary', row.content, row.quote_author || null, row.mood || 'Calm', row.memory_date, row.category || 'Personal', row.is_favorite ? 1 : 0, row.created_at || new Date().toISOString()]
    );
  }
  for (const row of d.documents || []) {
    const safeName = (row.original_filename || `doc_${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const restoredUri = `${VAULT_DIR}${Date.now()}_${Math.floor(Math.random() * 1000)}_${safeName}`;
    if (row.base64Data) {
      await FileSystem.writeAsStringAsync(restoredUri, row.base64Data, {
        encoding: FileSystem.EncodingType.Base64
      });
    }
    await db.runAsync(
      'INSERT INTO documents (user_id, title, category, description, original_filename, mime_type, file_size, local_uri, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, row.title, row.category || 'Personal', row.description || null, row.original_filename, row.mime_type || 'application/octet-stream', row.file_size || 0, restoredUri, row.created_at || new Date().toISOString()]
    );
  }

  return {
    counts: {
      transactions: (d.transactions || []).length,
      tasks: (d.tasks || []).length,
      memories: (d.memories || []).length,
      events: (d.events || []).length,
      documents: (d.documents || []).length
    }
  };
}


