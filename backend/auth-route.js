// Secured auth, Smart Kitchen backend. VPS par smart-kitchen-backend app me jodo.
// Password scrypt hash me database me rehta hai, plain kabhi nahi.
// Session token ka sirf hash database me rehta hai, browser ko httpOnly cookie milti hai.
//
// Tables, database smart_kitchen me ek baar banao:
// CREATE TABLE IF NOT EXISTS users (
//   id INT PRIMARY KEY AUTO_INCREMENT,
//   username VARCHAR(80) NOT NULL UNIQUE,
//   password_hash VARCHAR(255) NOT NULL,
//   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
// );
// CREATE TABLE IF NOT EXISTS sessions (
//   token_hash CHAR(64) PRIMARY KEY,
//   user_id INT NOT NULL,
//   expires_at DATETIME NOT NULL,
//   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
//   INDEX (user_id)
// );
//
// Pehla admin: backend env me SK_ADMIN_USER aur SK_ADMIN_PASSWORD rakho.
// Users table khali ho to pehle start par admin ban jayega. Password env se
// hash hokar database me jayega, code ya repo me password kabhi mat rakho.
//
// CORS: origin sirf https://skfurniture-six.vercel.app, credentials true.
// Cookie cross site hai isliye SameSite=None aur Secure rakha hai.

import crypto from 'node:crypto';

const COOKIE = 'sk_session';
const DAYS = 7;
const attempts = new Map();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return salt + ':' + hash;
}
function checkPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const mine = crypto.scryptSync(password, salt, 64);
  const theirs = Buffer.from(hash, 'hex');
  return mine.length === theirs.length && crypto.timingSafeEqual(mine, theirs);
}
const tokenHash = token => crypto.createHash('sha256').update(token).digest('hex');
function cookieValue(req) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return decodeURIComponent(v.join('='));
  }
  return '';
}
// Android Chrome cross site cookie block kar sakta hai, isliye wahi session
// token Bearer header se bhi chalta hai. Database me sirf hash rehta hai.
function requestToken(req) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7).trim();
  return cookieValue(req);
}
function setCookie(res, token, maxAgeSeconds) {
  res.setHeader('Set-Cookie',
    COOKIE + '=' + encodeURIComponent(token) +
    '; Path=/smart-kitchen-api; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=' + maxAgeSeconds);
}

export async function seedAdmin(db) {
  const username = process.env.SK_ADMIN_USER;
  const password = process.env.SK_ADMIN_PASSWORD;
  if (!username || !password) return;
  const [rows] = await db.query('SELECT COUNT(*) AS n FROM users');
  if (rows[0].n > 0) return;
  await db.query('INSERT INTO users (username, password_hash) VALUES (?, ?)',
    [username, hashPassword(password)]);
}

async function startSession(db, res, user) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + DAYS * 24 * 60 * 60 * 1000);
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    [tokenHash(token), user.id, expires]);
  setCookie(res, token, DAYS * 24 * 60 * 60);
  return token;
}

export function registerAuthRoutes(app, db) {
  // Pehli baar setup: users table khali ho tabhi admin banta hai, uske baad
  // ye route hamesha band. Admin ka email password owner khud live site par
  // secure saved login se bharta hai, password kahin print nahi hota.
  app.get('/auth/setup-status', async (req, res) => {
    try {
      const [rows] = await db.query('SELECT COUNT(*) AS n FROM users');
      res.json({ok: true, setupRequired: rows[0].n === 0});
    } catch (e) {
      res.status(500).json({ok: false, error: 'Setup check fail ho gaya.'});
    }
  });

  app.post('/auth/setup', async (req, res) => {
    try {
      const username = String((req.body || {}).username || '').trim();
      const password = String((req.body || {}).password || '');
      if (!username || password.length < 6) {
        return res.status(400).json({ok: false, error: 'Email aur kam se kam 6 character ka password chahiye.'});
      }
      const [rows] = await db.query('SELECT COUNT(*) AS n FROM users');
      if (rows[0].n > 0) {
        return res.status(409).json({ok: false, error: 'Admin pehle se bana hai. Sign in karo.'});
      }
      const [ins] = await db.query('INSERT INTO users (username, password_hash) VALUES (?, ?)',
        [username, hashPassword(password)]);
      const user = {id: ins.insertId, username};
      const token = await startSession(db, res, user);
      res.json({ok: true, user, token});
    } catch (e) {
      res.status(500).json({ok: false, error: 'Setup fail ho gaya.'});
    }
  });

  app.post('/auth/login', async (req, res) => {
    try {
      const username = String((req.body || {}).username || '').trim();
      const password = String((req.body || {}).password || '');
      const key = req.ip + '|' + username.toLowerCase();
      const now = Date.now();
      const recent = (attempts.get(key) || []).filter(t => now - t < 15 * 60 * 1000);
      if (recent.length >= 10) {
        return res.status(429).json({ok: false, error: 'Bahut zyada try ho gaya. 15 minute baad try karo.'});
      }
      const [rows] = await db.query('SELECT id, username, password_hash FROM users WHERE username = ?', [username]);
      const user = rows[0];
      if (!user || !checkPassword(password, user.password_hash)) {
        recent.push(now); attempts.set(key, recent);
        return res.status(401).json({ok: false, error: 'Username ya password galat hai.'});
      }
      attempts.delete(key);
      const token = await startSession(db, res, user);
      res.json({ok: true, user: {id: user.id, username: user.username}, token});
    } catch (e) {
      res.status(500).json({ok: false, error: 'Login fail ho gaya.'});
    }
  });

  app.get('/auth/me', requireAuth(db), (req, res) => {
    res.json({ok: true, user: req.user});
  });

  app.post('/auth/logout', async (req, res) => {
    try {
      // Sirf isi browser ka session delete hoga, dusre browser aur phone ka nahi.
      const token = requestToken(req);
      if (token) await db.query('DELETE FROM sessions WHERE token_hash = ?', [tokenHash(token)]);
    } catch {}
    setCookie(res, '', 0);
    res.json({ok: true});
  });
}

export function requireAuth(db) {
  return async (req, res, next) => {
    try {
      const token = requestToken(req);
      if (!token) return res.status(401).json({ok: false, error: 'Login required'});
      const [rows] = await db.query(
        `SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > NOW()`, [tokenHash(token)]);
      if (!rows.length) return res.status(401).json({ok: false, error: 'Session khatam ho gaya'});
      req.user = rows[0];
      next();
    } catch (e) {
      res.status(500).json({ok: false, error: 'Auth check fail ho gaya.'});
    }
  };
}
