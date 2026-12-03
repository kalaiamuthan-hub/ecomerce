const path = require('path');
const fs = require('fs');
const express = require('express');
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const cloudinary = require('cloudinary').v2;

const router = express.Router();

function clean(v) {
  return String(v || '').trim().replace(/^["']|["'],?$/g, '').replace(/,$/, '').trim();
}

function getFirebaseAdmin() {
  if (getApps().length === 0) {
    const saPath = path.resolve(clean(process.env.FIREBASE_SERVICE_ACCOUNT_PATH) || './firebase-service-account.json');
    if (fs.existsSync(saPath)) {
      const sa = JSON.parse(fs.readFileSync(saPath, 'utf8'));
      initializeApp({ credential: cert(sa), projectId: sa.project_id });
    }
  }
  return { auth: getAuth(), db: getFirestore() };
}

function initCloudinary() {
  cloudinary.config({
    cloud_name: clean(process.env.CLOUDINARY_CLOUD_NAME),
    api_key: clean(process.env.CLOUDINARY_API_KEY),
    api_secret: clean(process.env.CLOUDINARY_API_SECRET)
  });
}

async function requireFirebaseAdmin(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const match = /^Bearer\s+(.+)$/i.exec(header);
    if (!match) return res.status(401).json({ error: 'Unauthorized. Missing Bearer token.' });

    const { auth, db } = getFirebaseAdmin();
    const decoded = await auth.verifyIdToken(match[1].trim());
    const adminDoc = await db.collection('admins').doc(decoded.uid).get();
    if (!adminDoc.exists) {
      return res.status(403).json({ error: 'Forbidden. Admin privileges required.' });
    }
    req.firebaseAdmin = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

router.get('/firebase-config', (req, res) => {
  res.json({
    apiKey: clean(process.env.FIREBASE_API_KEY),
    authDomain: clean(process.env.FIREBASE_AUTH_DOMAIN),
    projectId: clean(process.env.FIREBASE_PROJECT_ID),
    storageBucket: clean(process.env.FIREBASE_STORAGE_BUCKET),
    messagingSenderId: clean(process.env.FIREBASE_MESSAGING_SENDER_ID),
    appId: clean(process.env.FIREBASE_APP_ID)
  });
});

router.post('/cloudinary-sign', requireFirebaseAdmin, (req, res) => {
  initCloudinary();
  const cloudName = clean(process.env.CLOUDINARY_CLOUD_NAME);
  const apiKey = clean(process.env.CLOUDINARY_API_KEY);
  const apiSecret = clean(process.env.CLOUDINARY_API_SECRET);
  if (!cloudName || !apiKey || !apiSecret) {
    return res.status(500).json({ error: 'Cloudinary credentials missing.' });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'voltbazaar-products';
  const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, apiSecret);

  res.json({ cloudName, apiKey, timestamp, folder, signature });
});

router.post('/cloudinary-delete', requireFirebaseAdmin, async (req, res) => {
  try {
    const publicId = String((req.body && req.body.publicId) || '').trim();
    if (!publicId || !publicId.startsWith('voltbazaar-products/')) {
      return res.status(400).json({ error: 'Invalid Cloudinary publicId.' });
    }
    initCloudinary();
    const result = await cloudinary.uploader.destroy(publicId);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
