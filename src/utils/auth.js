const crypto = require('crypto');
const { readJson, writeJson } = require('./storage');

const ADMIN_FILE = 'admin.json';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('voltbazaar-electricals-secret-2026').digest('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derivedKey };
}

function verifyPassword(password, salt, expectedHash) {
  const derivedKey = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derivedKey.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedKey, expectedBuf);
}

function ensureAdminSeeded() {
  const existing = readJson(ADMIN_FILE, null);
  if (existing && existing.username && existing.hash && existing.salt) {
    return existing;
  }
  const defaultUsername = process.env.ADMIN_USERNAME || 'admin';
  const defaultPassword = process.env.ADMIN_PASSWORD || 'VoltBazaar@2026';
  const { salt, hash } = hashPassword(defaultPassword);
  const adminData = {
    username: defaultUsername,
    salt,
    hash,
    updatedAt: new Date().toISOString()
  };
  writeJson(ADMIN_FILE, adminData);
  return adminData;
}

function createSessionToken(username) {
  const payload = {
    u: username,
    exp: Date.now() + TOKEN_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || !payload.u || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      cookies[key] = val;
    }
  });
  return cookies;
}

module.exports = {
  ADMIN_FILE,
  hashPassword,
  verifyPassword,
  ensureAdminSeeded,
  createSessionToken,
  verifySessionToken,
  parseCookies
};
