const express = require('express');
const { readJson, writeJson } = require('../utils/storage');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.post('/nav-check', (req, res) => {
  const code = Number(req.body && req.body.c);
  if (code === 68 || code === 71) {
    return res.json({ url: '/vb-manage-9x' });
  }
  res.json({ url: null });
});

router.get('/settings', (req, res) => {
  res.json(readJson('settings.json', {}));
});

router.get('/categories', (req, res) => {
  res.json(readJson('categories.json', []));
});

router.get('/brands', (req, res) => {
  res.json(readJson('brands.json', []));
});

router.get('/banners', (req, res) => {
  const banners = readJson('banners.json', []);
  res.json(banners.filter((b) => b.active !== false));
});

router.get('/products', (req, res) => {
  let products = readJson('products.json', []);
  const { search, category, brand, featured, trending, sort } = req.query;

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
    products = products.filter(
      (p) =>
        (p.category && p.category.toLowerCase() === cat) ||
        (p.categoryId && p.categoryId.toLowerCase() === cat)
    );
  }

  if (brand && brand !== 'all') {
    const b = String(brand).toLowerCase();
    products = products.filter((p) => p.brand && p.brand.toLowerCase() === b);
  }

  if (featured === 'true') {
    products = products.filter((p) => Boolean(p.featured));
  }

  if (trending === 'true') {
    products = products.filter((p) => Boolean(p.trending));
  }

  if (sort === 'price-asc') {
    products.sort((a, b) => Number(a.price) - Number(b.price));
  } else if (sort === 'price-desc') {
    products.sort((a, b) => Number(b.price) - Number(a.price));
  } else if (sort === 'newest') {
    products.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }

  res.json(products);
});

router.get('/products/:id', (req, res) => {
  const products = readJson('products.json', []);
  const product = products.find((p) => p.id === req.params.id);
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }
  res.json(product);
});

router.post('/orders', (req, res) => {
  const body = req.body || {};
  const customer = body.customer || {};
  const items = Array.isArray(body.items) ? body.items : [];

  const name = String(customer.name || '').trim();
  const phone = String(customer.phone || '').trim();
  const address = String(customer.address || '').trim();
  const city = String(customer.city || '').trim();
  const state = String(customer.state || '').trim();
  const pincode = String(customer.pincode || '').trim();
  const email = String(customer.email || '').trim();
  const notes = String(customer.notes || '').trim();

  if (name.length < 2 || phone.replace(/\D/g, '').length < 10 || address.length < 4 || !city || !state || !/^\d{6}$/.test(pincode)) {
    return res.status(400).json({ error: 'Please provide all required customer delivery details.' });
  }
  if (items.length === 0) {
    return res.status(400).json({ error: 'Order must contain at least one product.' });
  }

  const normalizedItems = items.map((item) => {
    const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
    const price = Math.max(0, Number(item.price) || 0);
    return {
      id: String(item.id || ''),
      name: String(item.name || ''),
      variant: item.variant ? String(item.variant) : '',
      quantity: qty,
      price,
      subtotal: Math.round(qty * price * 100) / 100
    };
  });

  const totalItems = normalizedItems.reduce((sum, i) => sum + i.quantity, 0);
  const grandTotal = Math.round(normalizedItems.reduce((sum, i) => sum + i.subtotal, 0) * 100) / 100;

  const orders = readJson('orders.json', []);
  const maxNum = orders.reduce((max, o) => {
    const m = /^ORD-(\d+)$/.exec(o.orderReference || '');
    return m ? Math.max(max, Number(m[1])) : max;
  }, 1000);

  const orderRecord = {
    orderReference: `ORD-${maxNum + 1}`,
    mode: body.mode === 'buynow' ? 'Buy Now' : 'Cart',
    status: 'Awaiting WhatsApp Confirmation',
    customer: { name, phone, address, city, state, pincode, email, notes },
    items: normalizedItems,
    totalItems,
    grandTotal,
    createdAt: new Date().toISOString()
  };

  orders.unshift(orderRecord);
  writeJson('orders.json', orders);
  res.status(201).json(orderRecord);
});

module.exports = router;
