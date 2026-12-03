const express = require('express');
const { readJson, writeJson } = require('../utils/storage');
const {
  verifyPassword,
  ensureAdminSeeded,
  createSessionToken,
  verifySessionToken,
  parseCookies
} = require('../utils/auth');
const { requireAdmin } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/upload');

const router = express.Router();

const ALLOWED_AVAILABILITY = new Set([
  'In Stock',
  'Limited Stock',
  'Available on Order',
  'Out of Stock'
]);

const ALLOWED_ORDER_STATUS = new Set([
  'Awaiting WhatsApp Confirmation',
  'Confirmed',
  'Dispatched',
  'Cancelled'
]);

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function validateProductInput(body) {
  const errors = [];
  const name = String(body.name || '').trim();
  const category = String(body.category || '').trim();
  const brand = String(body.brand || '').trim();
  const description = String(body.description || '').trim();
  const price = Number(body.price);
  const mrpPrice = body.mrpPrice !== undefined && body.mrpPrice !== '' && body.mrpPrice !== null ? Number(body.mrpPrice) : null;
  const availability = String(body.availability || 'In Stock').trim();

  if (!name || name.length < 2) errors.push('Product name must be at least 2 characters.');
  if (!category) errors.push('Category is required.');
  if (!brand) errors.push('Brand is required.');
  if (!Number.isFinite(price) || price < 0) errors.push('Price must be a valid non-negative number.');
  if (mrpPrice !== null && (!Number.isFinite(mrpPrice) || mrpPrice < price)) {
    errors.push('Original/MRP price must be greater than or equal to selling price.');
  }
  if (!description || description.length < 5) errors.push('Description must be at least 5 characters.');
  if (!ALLOWED_AVAILABILITY.has(availability)) errors.push('Invalid availability status.');

  let images = [];
  if (Array.isArray(body.images)) {
    images = body.images.map((u) => String(u).trim()).filter(Boolean);
  }
  if (images.length === 0) {
    images = ['/images/products/placeholder.svg'];
  }

  let variants = [];
  if (Array.isArray(body.variants)) {
    variants = body.variants.map((v) => String(v).trim()).filter(Boolean);
  }

  let specs = {};
  if (body.specs && typeof body.specs === 'object' && !Array.isArray(body.specs)) {
    for (const [k, v] of Object.entries(body.specs)) {
      const key = String(k).trim();
      const val = String(v).trim();
      if (key && val) specs[key] = val;
    }
  }

  return {
    errors,
    data: {
      name,
      category,
      categoryId: slugify(category),
      brand,
      price: Math.round(price * 100) / 100,
      mrpPrice: mrpPrice !== null ? Math.round(mrpPrice * 100) / 100 : null,
      description,
      availability,
      featured: Boolean(body.featured),
      trending: Boolean(body.trending),
      variants,
      images,
      specs
    }
  };
}

// --- Auth ---
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }
  const admin = ensureAdminSeeded();
  if (username !== admin.username || !verifyPassword(String(password), admin.salt, admin.hash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }
  const token = createSessionToken(admin.username);
  res.setHeader(
    'Set-Cookie',
    `vb_admin_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200`
  );
  res.json({ authenticated: true, username: admin.username });
});

router.post('/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'vb_admin_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
  res.json({ authenticated: false });
});

router.get('/me', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const session = verifySessionToken(cookies.vb_admin_session);
  if (!session) {
    return res.status(401).json({ authenticated: false });
  }
  res.json({ authenticated: true, username: session.u });
});

// --- Protected Routes ---
router.use(requireAdmin);

router.get('/overview', (req, res) => {
  const products = readJson('products.json', []);
  const categories = readJson('categories.json', []);
  const brands = readJson('brands.json', []);
  const banners = readJson('banners.json', []);
  const orders = readJson('orders.json', []);

  res.json({
    totalProducts: products.length,
    totalCategories: categories.length,
    totalBrands: brands.length,
    totalBanners: banners.length,
    totalOrders: orders.length
  });
});

router.post('/upload', (req, res) => {
  upload.array('images', 5)(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Image upload failed.' });
    }
    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'No image files were provided.' });
    }
    res.json({ urls: files.map((f) => `/uploads/${f.filename}`) });
  });
});

// --- Product CRUD ---
router.post('/products', (req, res) => {
  const { errors, data } = validateProductInput(req.body || {});
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  const products = readJson('products.json', []);
  const maxNum = products.reduce((max, p) => {
    const m = /^EL-(\d+)$/.exec(p.id || '');
    return m ? Math.max(max, Number(m[1])) : max;
  }, 1000);

  const now = new Date().toISOString();
  const newProduct = {
    id: `EL-${maxNum + 1}`,
    ...data,
    createdAt: now,
    updatedAt: now
  };

  products.unshift(newProduct);
  writeJson('products.json', products);
  res.status(201).json(newProduct);
});

router.put('/products/:id', (req, res) => {
  const products = readJson('products.json', []);
  const idx = products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Product not found.' });
  }
  const { errors, data } = validateProductInput(req.body || {});
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  products[idx] = {
    ...products[idx],
    ...data,
    updatedAt: new Date().toISOString()
  };
  writeJson('products.json', products);
  res.json(products[idx]);
});

router.delete('/products/:id', (req, res) => {
  const products = readJson('products.json', []);
  const filtered = products.filter((p) => p.id !== req.params.id);
  if (filtered.length === products.length) {
    return res.status(404).json({ error: 'Product not found.' });
  }
  writeJson('products.json', filtered);
  res.json({ deleted: true, id: req.params.id });
});

// --- Categories ---
router.post('/categories', (req, res) => {
  const name = String((req.body && req.body.name) || '').trim();
  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Category name must be at least 2 characters.' });
  }
  const categories = readJson('categories.json', []);
  const id = slugify(name);
  if (categories.some((c) => c.id === id || c.name.toLowerCase() === name.toLowerCase())) {
    return res.status(409).json({ error: 'Category already exists.' });
  }
  const newCat = { id, name, icon: 'cpu' };
  categories.push(newCat);
  writeJson('categories.json', categories);
  res.status(201).json(newCat);
});

router.delete('/categories/:id', (req, res) => {
  const categories = readJson('categories.json', []);
  const filtered = categories.filter((c) => c.id !== req.params.id);
  if (filtered.length === categories.length) {
    return res.status(404).json({ error: 'Category not found.' });
  }
  writeJson('categories.json', filtered);
  res.json({ deleted: true });
});

// --- Brands ---
router.post('/brands', (req, res) => {
  const name = String((req.body && req.body.name) || '').trim();
  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Brand name must be at least 2 characters.' });
  }
  const brands = readJson('brands.json', []);
  if (brands.some((b) => b.toLowerCase() === name.toLowerCase())) {
    return res.status(409).json({ error: 'Brand already exists.' });
  }
  brands.push(name);
  writeJson('brands.json', brands);
  res.status(201).json({ name });
});

router.delete('/brands/:name', (req, res) => {
  const target = decodeURIComponent(req.params.name).toLowerCase();
  const brands = readJson('brands.json', []);
  const filtered = brands.filter((b) => b.toLowerCase() !== target);
  if (filtered.length === brands.length) {
    return res.status(404).json({ error: 'Brand not found.' });
  }
  writeJson('brands.json', filtered);
  res.json({ deleted: true });
});

// --- Banners ---
router.get('/banners', (req, res) => {
  res.json(readJson('banners.json', []));
});

router.post('/banners', (req, res) => {
  const body = req.body || {};
  const title = String(body.title || '').trim();
  if (!title || title.length < 3) {
    return res.status(400).json({ error: 'Banner title is required.' });
  }
  const banners = readJson('banners.json', []);
  const newBanner = {
    id: `BNR-${Date.now().toString().slice(-4)}`,
    title,
    subtitle: String(body.subtitle || '').trim(),
    badge: String(body.badge || 'SPECIAL OFFER').trim(),
    ctaText: String(body.ctaText || 'Shop Now').trim(),
    ctaLink: String(body.ctaLink || '/products').trim(),
    image: String(body.image || '/images/hero-electrical.jpg').trim(),
    active: body.active !== false
  };
  banners.unshift(newBanner);
  writeJson('banners.json', banners);
  res.status(201).json(newBanner);
});

router.delete('/banners/:id', (req, res) => {
  const banners = readJson('banners.json', []);
  const filtered = banners.filter((b) => b.id !== req.params.id);
  if (filtered.length === banners.length) {
    return res.status(404).json({ error: 'Banner not found.' });
  }
  writeJson('banners.json', filtered);
  res.json({ deleted: true });
});

// --- Order Enquiry History ---
router.get('/orders', (req, res) => {
  res.json(readJson('orders.json', []));
});

router.put('/orders/:ref/status', (req, res) => {
  const status = String((req.body && req.body.status) || '').trim();
  if (!ALLOWED_ORDER_STATUS.has(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  const orders = readJson('orders.json', []);
  const idx = orders.findIndex((o) => o.orderReference === req.params.ref);
  if (idx === -1) {
    return res.status(404).json({ error: 'Order not found.' });
  }
  orders[idx].status = status;
  orders[idx].updatedAt = new Date().toISOString();
  writeJson('orders.json', orders);
  res.json(orders[idx]);
});

// --- Store Settings ---
router.put('/settings', (req, res) => {
  const current = readJson('settings.json', {});
  const body = req.body || {};
  const whatsappNumber = String(body.whatsappNumber || current.whatsappNumber || '').replace(/\D/g, '');
  if (!whatsappNumber || whatsappNumber.length < 10 || whatsappNumber.length > 15) {
    return res.status(400).json({ error: 'WhatsApp number must contain 10 to 15 digits (including country code).' });
  }

  const updated = {
    ...current,
    shopName: String(body.shopName || current.shopName || 'VoltBazaar Electricals').trim(),
    tagline: String(body.tagline || current.tagline || '').trim(),
    whatsappNumber,
    phone: String(body.phone || current.phone || '').trim(),
    email: String(body.email || current.email || '').trim(),
    address: String(body.address || current.address || '').trim(),
    businessHours: String(body.businessHours || current.businessHours || '').trim()
  };
  writeJson('settings.json', updated);
  res.json(updated);
});

module.exports = router;
