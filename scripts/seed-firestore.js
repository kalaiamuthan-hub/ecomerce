require('dotenv').config({ quiet: true });
const path = require('path');
const fs = require('fs');
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { readJson } = require('../src/utils/storage');

async function main() {
  const saPath = path.resolve(process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './firebase-service-account.json');
  if (!fs.existsSync(saPath)) {
    throw new Error(`Service account file not found at ${saPath}`);
  }
  const serviceAccount = JSON.parse(fs.readFileSync(saPath, 'utf8'));

  if (getApps().length === 0) {
    initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id
    });
  }

  const db = getFirestore();
  const auth = getAuth();

  const categories = readJson('categories.json', []);
  const brands = readJson('brands.json', []);
  const banners = readJson('banners.json', []);
  const products = readJson('products.json', []);
  const settings = readJson('settings.json', {});

  const batch = db.batch();

  for (const c of categories) {
    batch.set(db.collection('categories').doc(c.id), c, { merge: true });
  }

  for (const b of brands) {
    const id = b.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    batch.set(db.collection('brands').doc(id), { id, name: b }, { merge: true });
  }

  for (const bnr of banners) {
    batch.set(db.collection('banners').doc(bnr.id), {
      ...bnr,
      createdAt: bnr.createdAt || new Date().toISOString()
    }, { merge: true });
  }

  for (const p of products) {
    batch.set(db.collection('products').doc(p.id), {
      ...p,
      stock: typeof p.stock === 'number' ? p.stock : (p.availability === 'Out of Stock' ? 0 : 25)
    }, { merge: true });
  }

  batch.set(db.collection('settings').doc('store'), settings, { merge: true });

  await batch.commit();

  const adminsSnap = await db.collection('admins').limit(1).get();
  if (adminsSnap.empty) {
    const usersList = await auth.listUsers(5);
    if (usersList.users.length > 0) {
      const firstUser = usersList.users[0];
      await db.collection('admins').doc(firstUser.uid).set({
        email: firstUser.email || '',
        role: 'admin',
        createdAt: new Date().toISOString()
      });
      console.log(`Registered admin UID in Firestore admins/${firstUser.uid} (${firstUser.email})`);
    }
  }

  console.log(`Seeded Firestore: ${categories.length} categories, ${brands.length} brands, ${banners.length} banners, ${products.length} products, and settings/store.`);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
