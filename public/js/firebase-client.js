import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

let app = null;
let auth = null;
let db = null;
let initPromise = null;

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function init() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const res = await fetch('/api/firebase-config');
    if (!res.ok) throw new Error('Failed to load Firebase config');
    const cfg = await res.json();
    app = initializeApp(cfg);
    auth = getAuth(app);
    db = getFirestore(app);
    return { app, auth, db };
  })();
  return initPromise;
}

async function getSettings() {
  await init();
  const snap = await getDoc(doc(db, 'settings', 'store'));
  return snap.exists() ? snap.data() : {};
}

async function updateSettings(data) {
  await init();
  await setDoc(doc(db, 'settings', 'store'), data, { merge: true });
  return data;
}

async function getCategories() {
  await init();
  const snap = await getDocs(collection(db, 'categories'));
  return snap.docs.map((d) => d.data()).sort((a, b) => a.name.localeCompare(b.name));
}

async function addCategory(name) {
  await init();
  const id = slugify(name);
  const cat = { id, name, icon: 'cpu' };
  await setDoc(doc(db, 'categories', id), cat);
  return cat;
}

async function deleteCategory(id) {
  await init();
  await deleteDoc(doc(db, 'categories', id));
}

async function getBrands() {
  await init();
  const snap = await getDocs(collection(db, 'brands'));
  return snap.docs.map((d) => d.data().name).sort((a, b) => a.localeCompare(b));
}

async function addBrand(name) {
  await init();
  const id = slugify(name);
  await setDoc(doc(db, 'brands', id), { id, name });
  return { id, name };
}

async function deleteBrand(name) {
  await init();
  const id = slugify(name);
  await deleteDoc(doc(db, 'brands', id));
}

async function getBanners(activeOnly = false) {
  await init();
  const snap = await getDocs(collection(db, 'banners'));
  const list = snap.docs.map((d) => d.data());
  return activeOnly ? list.filter((b) => b.active !== false) : list;
}

async function addBanner(banner) {
  await init();
  const id = `BNR-${Date.now().toString().slice(-4)}`;
  const docData = { id, ...banner, createdAt: new Date().toISOString() };
  await setDoc(doc(db, 'banners', id), docData);
  return docData;
}

async function deleteBanner(id) {
  await init();
  await deleteDoc(doc(db, 'banners', id));
}

async function getProducts(filters = {}) {
  await init();
  const snap = await getDocs(collection(db, 'products'));
  let products = snap.docs.map((d) => d.data());

  const { search, category, brand, featured, trending, sort } = filters;
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (p.id && p.id.toLowerCase().includes(q))
    );
  }
  if (category && category !== 'all') {
    const cat = String(category).toLowerCase();
    products = products.filter((p) => (p.category && p.category.toLowerCase() === cat) || (p.categoryId && p.categoryId.toLowerCase() === cat));
  }
  if (brand && brand !== 'all') {
    const b = String(brand).toLowerCase();
    products = products.filter((p) => p.brand && p.brand.toLowerCase() === b);
  }
  if (featured === 'true') products = products.filter((p) => Boolean(p.featured));
  if (trending === 'true') products = products.filter((p) => Boolean(p.trending));

  if (sort === 'price-asc') products.sort((a, b) => Number(a.price) - Number(b.price));
  else if (sort === 'price-desc') products.sort((a, b) => Number(b.price) - Number(a.price));
  else products.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  return products;
}

async function getProductById(id) {
  await init();
  const snap = await getDoc(doc(db, 'products', id));
  return snap.exists() ? snap.data() : null;
}

async function saveProduct(existingId, payload) {
  await init();
  let id = existingId;
  const now = new Date().toISOString();
  if (!id) {
    const snap = await getDocs(collection(db, 'products'));
    const maxNum = snap.docs.reduce((max, d) => {
      const m = /^EL-(\d+)$/.exec(d.id || '');
      return m ? Math.max(max, Number(m[1])) : max;
    }, 1000);
    id = `EL-${maxNum + 1}`;
  }
  const existing = existingId ? await getProductById(existingId) : null;
  const docData = {
    id,
    ...payload,
    categoryId: slugify(payload.category),
    createdAt: (existing && existing.createdAt) || now,
    updatedAt: now
  };
  await setDoc(doc(db, 'products', id), docData);
  return docData;
}

async function deleteProduct(id) {
  await init();
  await deleteDoc(doc(db, 'products', id));
}

async function createOrder(orderInput) {
  await init();
  const user = auth.currentUser;
  const orderRef = `ORD-${Date.now().toString().slice(-6)}`;
  const now = new Date().toISOString();

  const record = {
    orderReference: orderRef,
    customerId: user ? user.uid : null,
    mode: orderInput.mode === 'buynow' ? 'Buy Now' : 'Cart',
    status: 'Awaiting WhatsApp Confirmation',
    customer: orderInput.customer,
    items: orderInput.items,
    totalItems: orderInput.totalItems,
    grandTotal: orderInput.grandTotal,
    createdAt: now,
    updatedAt: now
  };

  await setDoc(doc(db, 'orders', orderRef), record);

  if (user) {
    await setDoc(
      doc(db, 'customers', user.uid),
      {
        uid: user.uid,
        name: orderInput.customer.name,
        email: orderInput.customer.email || user.email || '',
        phone: orderInput.customer.phone,
        address: orderInput.customer.address,
        city: orderInput.customer.city,
        state: orderInput.customer.state,
        pincode: orderInput.customer.pincode,
        updatedAt: now
      },
      { merge: true }
    );
  }

  return record;
}

async function getOrders() {
  await init();
  const snap = await getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => d.data());
}

async function updateOrderStatus(orderRef, status) {
  await init();
  await setDoc(doc(db, 'orders', orderRef), { status, updatedAt: new Date().toISOString() }, { merge: true });
}

async function signInAdmin(email, password) {
  await init();
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const adminSnap = await getDoc(doc(db, 'admins', cred.user.uid));
  if (!adminSnap.exists()) {
    await signOut(auth);
    throw new Error('Access denied: this account does not have admin privileges.');
  }
  return cred.user;
}

async function signOutAdmin() {
  await init();
  await signOut(auth);
}

async function checkIsAdminUser(user) {
  if (!user) return false;
  await init();
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

function onAdminAuth(callback) {
  init().then(() => {
    onAuthStateChanged(auth, async (user) => {
      const isAdmin = await checkIsAdminUser(user);
      callback(isAdmin ? user : null);
    });
  });
}

async function uploadImagesToCloudinary(files) {
  await init();
  const user = auth.currentUser;
  if (!user) throw new Error('Admin login required to upload images.');

  for (const f of files) {
    if (!ALLOWED_TYPES.has(f.type)) {
      throw new Error(`Unsupported file type: ${f.name}. Only JPG, PNG, WebP, GIF, and SVG allowed.`);
    }
    if (f.size > MAX_FILE_BYTES) {
      throw new Error(`File too large: ${f.name} (max 5 MB).`);
    }
  }

  const idToken = await user.getIdToken();
  const signRes = await fetch('/api/cloudinary-sign', {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` }
  });
  const signData = await signRes.json();
  if (!signRes.ok) throw new Error(signData.error || 'Failed to sign Cloudinary upload.');

  const uploaded = [];
  for (const file of files) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('api_key', signData.apiKey);
    fd.append('timestamp', String(signData.timestamp));
    fd.append('signature', signData.signature);
    fd.append('folder', signData.folder);

    const upRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signData.cloudName)}/image/upload`, {
      method: 'POST',
      body: fd
    });
    const upData = await upRes.json();
    if (!upRes.ok) throw new Error((upData.error && upData.error.message) || 'Cloudinary upload failed.');

    uploaded.push({ url: upData.secure_url, publicId: upData.public_id });
  }

  return uploaded;
}

async function deleteCloudinaryImage(publicId) {
  if (!publicId) return;
  await init();
  const user = auth.currentUser;
  if (!user) return;
  const idToken = await user.getIdToken();
  await fetch('/api/cloudinary-delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify({ publicId })
  });
}

window.VoltFirebase = {
  init,
  getSettings,
  updateSettings,
  getCategories,
  addCategory,
  deleteCategory,
  getBrands,
  addBrand,
  deleteBrand,
  getBanners,
  addBanner,
  deleteBanner,
  getProducts,
  getProductById,
  saveProduct,
  deleteProduct,
  createOrder,
  getOrders,
  updateOrderStatus,
  signInAdmin,
  signOutAdmin,
  onAdminAuth,
  uploadImagesToCloudinary,
  deleteCloudinaryImage
};
