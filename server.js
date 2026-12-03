require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const { ensureAdminSeeded } = require('./src/utils/auth');
const publicRoutes = require('./src/routes/public');
const adminRoutes = require('./src/routes/admin');
const cloudRoutes = require('./src/routes/cloudinary');

const app = express();
const PORT = process.env.PORT || 3000;

ensureAdminSeeded();

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', cloudRoutes);
app.use('/api', publicRoutes);
app.use('/api/admin', adminRoutes);

app.get('/products', (req, res) => res.sendFile(path.join(__dirname, 'public', 'products.html')));
app.get('/product', (req, res) => res.sendFile(path.join(__dirname, 'public', 'product.html')));
app.get('/cart', (req, res) => res.sendFile(path.join(__dirname, 'public', 'cart.html')));
app.get('/checkout', (req, res) => res.sendFile(path.join(__dirname, 'public', 'checkout.html')));
app.get('/vb-manage-9x', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

app.listen(PORT, () => {
  console.log(`VoltBazaar Electricals server running at http://localhost:${PORT}`);
});
