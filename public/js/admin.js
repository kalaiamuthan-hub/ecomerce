let adminProducts = [];
let adminCategories = [];
let adminBrands = [];
let adminBanners = [];
let adminOrders = [];
let currentUploadedImages = [];

function showLogin() {
  document.getElementById('admin-login-section').style.display = 'block';
  document.getElementById('admin-dashboard-section').style.display = 'none';
  document.getElementById('admin-logout-btn').style.display = 'none';
}

function showDashboard() {
  document.getElementById('admin-login-section').style.display = 'none';
  document.getElementById('admin-dashboard-section').style.display = 'block';
  document.getElementById('admin-logout-btn').style.display = 'inline-flex';
}

async function loadDashboardData() {
  await window.VoltFirebaseReady;
  const [products, categories, brands, banners, orders, settings] = await Promise.all([
    window.VoltFirebase.getProducts(),
    window.VoltFirebase.getCategories(),
    window.VoltFirebase.getBrands(),
    window.VoltFirebase.getBanners(false),
    window.VoltFirebase.getOrders(),
    window.VoltFirebase.getSettings()
  ]);

  adminProducts = products;
  adminCategories = categories;
  adminBrands = brands;
  adminBanners = banners;
  adminOrders = orders;

  document.getElementById('stat-products').textContent = products.length;
  document.getElementById('stat-categories').textContent = categories.length;
  document.getElementById('stat-brands').textContent = brands.length;
  document.getElementById('stat-banners').textContent = banners.length;
  document.getElementById('stat-orders').textContent = orders.length;

  populateProductSelects();
  renderAdminProducts();
  renderAdminOrders();
  renderAdminBanners();
  renderAdminCategories();
  renderAdminBrands();

  document.getElementById('set-whatsapp').value = settings.whatsappNumber || '';
  document.getElementById('set-shop-name').value = settings.shopName || '';
  document.getElementById('set-phone').value = settings.phone || '';
  document.getElementById('set-email').value = settings.email || '';
  document.getElementById('set-address').value = settings.address || '';
  document.getElementById('set-hours').value = settings.businessHours || '';
}

function populateProductSelects() {
  const esc = window.VoltBazaar.escapeHtml;
  document.getElementById('prod-category').innerHTML = adminCategories.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');
  document.getElementById('prod-brand').innerHTML = adminBrands.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
}

function renderAdminProducts() {
  const tbody = document.getElementById('admin-products-tbody');
  const q = (document.getElementById('admin-search').value || '').trim().toLowerCase();
  const esc = window.VoltBazaar.escapeHtml;
  const list = q ? adminProducts.filter((p) => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)) : adminProducts;

  tbody.innerHTML = list.length
    ? list.map((p) => `
        <tr>
          <td><img src="${esc(window.VoltBazaar.getImageUrl(p.images && p.images[0]))}" alt="" style="width:46px; height:40px; object-fit:cover; border-radius:4px;" /></td>
          <td><strong>${esc(p.name)}</strong><div style="font-size:0.75rem; color:var(--slate-500);">${esc(p.id)} &bull; Stock: ${p.stock ?? 0}</div></td>
          <td>${esc(p.category)}</td>
          <td>${esc(p.brand)}</td>
          <td><strong>${window.VoltBazaar.formatPrice(p.price)}</strong></td>
          <td>${esc(p.availability)}</td>
          <td>
            <div style="display:flex; gap:0.35rem;">
              <button type="button" class="btn btn-outline btn-sm" data-edit-id="${esc(p.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-id="${esc(p.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `).join('')
    : '<tr><td colspan="7" style="text-align:center;">No products found.</td></tr>';

  tbody.querySelectorAll('[data-edit-id]').forEach((b) => b.addEventListener('click', () => openEditProduct(b.dataset.editId)));
  tbody.querySelectorAll('[data-del-id]').forEach((b) => b.addEventListener('click', () => deleteProduct(b.dataset.delId)));
}

function renderAdminOrders() {
  const tbody = document.getElementById('admin-orders-tbody');
  const esc = window.VoltBazaar.escapeHtml;
  if (adminOrders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--slate-500);">No order enquiries recorded yet.</td></tr>';
    return;
  }
  tbody.innerHTML = adminOrders.map((o) => `
    <tr>
      <td><strong>${esc(o.orderReference)}</strong><div style="font-size:0.74rem; color:var(--slate-500);">${esc(o.mode)}</div></td>
      <td><strong>${esc(o.customer.name)}</strong><div style="font-size:0.76rem; color:var(--slate-500);">${esc(o.customer.phone)} &bull; ${esc(o.customer.city)}</div></td>
      <td>${o.totalItems} item(s)</td>
      <td><strong>${window.VoltBazaar.formatPrice(o.grandTotal)}</strong></td>
      <td><span class="availability-badge badge-order" style="position:static;">${esc(o.status)}</span></td>
      <td>
        <select class="form-control" data-order-status="${esc(o.orderReference)}" style="padding:0.3rem; font-size:0.8rem;">
          ${['Awaiting WhatsApp Confirmation', 'Confirmed', 'Dispatched', 'Cancelled']
            .map((st) => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`)
            .join('')}
        </select>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-order-status]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      await window.VoltFirebase.updateOrderStatus(sel.dataset.orderStatus, sel.value);
      window.VoltBazaar.showToast('Order status updated in Firestore');
      await loadDashboardData();
    });
  });
}

function renderAdminBanners() {
  const el = document.getElementById('admin-banners-list');
  const esc = window.VoltBazaar.escapeHtml;
  el.innerHTML = adminBanners.map((b) => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:0.75rem; border:1px solid var(--slate-200); border-radius:6px; margin-bottom:0.5rem;">
      <div>
        <strong>${esc(b.title)}</strong>
        <div style="font-size:0.8rem; color:var(--slate-500);">${esc(b.badge)} &bull; ${esc(b.ctaText)} (${esc(b.ctaLink)})</div>
      </div>
      <button type="button" class="btn btn-danger btn-sm" data-del-bnr="${esc(b.id)}">Delete</button>
    </div>
  `).join('');
  el.querySelectorAll('[data-del-bnr]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await window.VoltFirebase.deleteBanner(btn.dataset.delBnr);
      window.VoltBazaar.showToast('Banner deleted');
      await loadDashboardData();
    });
  });
}

function renderAdminCategories() {
  const el = document.getElementById('admin-categories-list');
  const esc = window.VoltBazaar.escapeHtml;
  el.innerHTML = adminCategories.map((c) => `
    <span style="display:inline-flex; align-items:center; gap:0.35rem; padding:0.3rem 0.65rem; background:var(--slate-100); border-radius:999px; font-size:0.82rem; font-weight:600;">
      ${esc(c.name)} <button type="button" data-del-cat="${esc(c.id)}" style="border:none; background:none; color:var(--danger); cursor:pointer;">&times;</button>
    </span>
  `).join('');
  el.querySelectorAll('[data-del-cat]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await window.VoltFirebase.deleteCategory(btn.dataset.delCat);
      await loadDashboardData();
    });
  });
}

function renderAdminBrands() {
  const el = document.getElementById('admin-brands-list');
  const esc = window.VoltBazaar.escapeHtml;
  el.innerHTML = adminBrands.map((b) => `
    <span style="display:inline-flex; align-items:center; gap:0.35rem; padding:0.3rem 0.65rem; background:var(--slate-100); border-radius:999px; font-size:0.82rem; font-weight:600;">
      ${esc(b)} <button type="button" data-del-brand="${esc(b)}" style="border:none; background:none; color:var(--danger); cursor:pointer;">&times;</button>
    </span>
  `).join('');
  el.querySelectorAll('[data-del-brand]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await window.VoltFirebase.deleteBrand(btn.dataset.delBrand);
      await loadDashboardData();
    });
  });
}

function renderImagePreview() {
  const preview = document.getElementById('prod-image-preview');
  const esc = window.VoltBazaar.escapeHtml;
  preview.innerHTML = currentUploadedImages.map((imgEntry, idx) => {
    const url = window.VoltBazaar.getImageUrl(imgEntry);
    return `
      <div style="position:relative; width:70px; height:58px; border:1px solid var(--slate-300); border-radius:4px; overflow:hidden;">
        <img src="${esc(url)}" style="width:100%; height:100%; object-fit:cover;" />
        <button type="button" data-rm-img="${idx}" style="position:absolute; top:1px; right:1px; background:var(--danger); color:#fff; border:none; border-radius:50%; width:18px; height:18px; font-size:11px; cursor:pointer;">&times;</button>
      </div>
    `;
  }).join('');

  preview.querySelectorAll('[data-rm-img]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = parseInt(btn.dataset.rmImg, 10);
      const removed = currentUploadedImages.splice(idx, 1)[0];
      if (removed && typeof removed === 'object' && removed.publicId) {
        try { await window.VoltFirebase.deleteCloudinaryImage(removed.publicId); } catch {}
      }
      renderImagePreview();
    });
  });
}

function openAddProduct() {
  document.getElementById('product-form-title').textContent = 'Add New Product';
  document.getElementById('prod-id').value = '';
  document.getElementById('prod-name').value = '';
  document.getElementById('prod-price').value = '';
  document.getElementById('prod-mrp').value = '';
  document.getElementById('prod-stock').value = '25';
  document.getElementById('prod-variants').value = '';
  document.getElementById('prod-availability').value = 'In Stock';
  document.getElementById('prod-featured').checked = false;
  document.getElementById('prod-trending').checked = false;
  document.getElementById('prod-description').value = '';
  document.getElementById('prod-specs').value = '';
  document.getElementById('prod-form-error').textContent = '';
  currentUploadedImages = [];
  renderImagePreview();
  document.getElementById('product-form-panel').style.display = 'block';
}

function openEditProduct(id) {
  const p = adminProducts.find((item) => item.id === id);
  if (!p) return;
  document.getElementById('product-form-title').textContent = `Edit Product (${p.id})`;
  document.getElementById('prod-id').value = p.id;
  document.getElementById('prod-name').value = p.name;
  document.getElementById('prod-price').value = p.price;
  document.getElementById('prod-mrp').value = p.mrpPrice || '';
  document.getElementById('prod-stock').value = p.stock ?? 25;
  document.getElementById('prod-category').value = p.category;
  document.getElementById('prod-brand').value = p.brand;
  document.getElementById('prod-variants').value = Array.isArray(p.variants) ? p.variants.join(', ') : '';
  document.getElementById('prod-availability').value = p.availability || 'In Stock';
  document.getElementById('prod-featured').checked = Boolean(p.featured);
  document.getElementById('prod-trending').checked = Boolean(p.trending);
  document.getElementById('prod-description').value = p.description || '';
  document.getElementById('prod-specs').value = p.specs ? Object.entries(p.specs).map(([k, v]) => `${k}: ${v}`).join('\n') : '';
  document.getElementById('prod-form-error').textContent = '';
  currentUploadedImages = Array.isArray(p.images) ? [...p.images] : [];
  renderImagePreview();
  document.getElementById('product-form-panel').style.display = 'block';
}

async function deleteProduct(id) {
  if (!confirm(`Delete product ${id}?`)) return;
  const prod = adminProducts.find((p) => p.id === id);
  if (prod && Array.isArray(prod.images)) {
    for (const img of prod.images) {
      if (img && typeof img === 'object' && img.publicId) {
        try { await window.VoltFirebase.deleteCloudinaryImage(img.publicId); } catch {}
      }
    }
  }
  await window.VoltFirebase.deleteProduct(id);
  window.VoltBazaar.showToast('Product deleted from Firestore');
  await loadDashboardData();
}

document.addEventListener('DOMContentLoaded', async () => {
  await window.VoltFirebaseReady;
  window.VoltFirebase.onAdminAuth(async (adminUser) => {
    if (adminUser) {
      showDashboard();
      await loadDashboardData();
    } else {
      showLogin();
    }
  });

  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach((t) => t.classList.remove('active'));
      document.querySelectorAll('.admin-tab-panel').forEach((p) => { p.style.display = 'none'; });
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`).style.display = 'block';
    });
  });

  document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.textContent = '';
    try {
      await window.VoltFirebase.signInAdmin(
        document.getElementById('login-username').value.trim(),
        document.getElementById('login-password').value
      );
    } catch (err) {
      errEl.textContent = err.message || 'Login failed.';
    }
  });

  document.getElementById('admin-logout-btn').addEventListener('click', async () => {
    await window.VoltFirebase.signOutAdmin();
    showLogin();
  });

  document.getElementById('open-add-product-btn').addEventListener('click', openAddProduct);
  document.getElementById('cancel-product-btn').addEventListener('click', () => {
    document.getElementById('product-form-panel').style.display = 'none';
  });
  document.getElementById('admin-search').addEventListener('input', renderAdminProducts);

  document.getElementById('prod-image-upload').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const errEl = document.getElementById('prod-form-error');
    errEl.textContent = '';
    try {
      window.VoltBazaar.showToast('Uploading to Cloudinary...');
      const uploaded = await window.VoltFirebase.uploadImagesToCloudinary(files);
      currentUploadedImages = [...currentUploadedImages, ...uploaded];
      renderImagePreview();
      window.VoltBazaar.showToast('Image(s) uploaded to Cloudinary');
    } catch (err) {
      errEl.textContent = err.message || 'Upload failed';
    }
  });

  document.getElementById('product-crud-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('prod-form-error');
    errEl.textContent = '';

    const id = document.getElementById('prod-id').value;
    const specs = {};
    document.getElementById('prod-specs').value.trim().split('\n').forEach((line) => {
      const idx = line.indexOf(':');
      if (idx > 0) specs[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    });
    const variants = document.getElementById('prod-variants').value.split(',').map((v) => v.trim()).filter(Boolean);
    const images = currentUploadedImages.length ? currentUploadedImages : ['/images/products/placeholder.svg'];

    try {
      await window.VoltFirebase.saveProduct(id || null, {
        name: document.getElementById('prod-name').value.trim(),
        price: Number(document.getElementById('prod-price').value),
        mrpPrice: document.getElementById('prod-mrp').value ? Number(document.getElementById('prod-mrp').value) : null,
        stock: Math.max(0, parseInt(document.getElementById('prod-stock').value, 10) || 0),
        category: document.getElementById('prod-category').value,
        brand: document.getElementById('prod-brand').value,
        variants,
        availability: document.getElementById('prod-availability').value,
        featured: document.getElementById('prod-featured').checked,
        trending: document.getElementById('prod-trending').checked,
        description: document.getElementById('prod-description').value.trim(),
        images,
        specs
      });
      document.getElementById('product-form-panel').style.display = 'none';
      window.VoltBazaar.showToast(id ? 'Product updated in Firestore' : 'Product added to Firestore');
      await loadDashboardData();
    } catch (err) {
      errEl.textContent = err.message || 'Save failed';
    }
  });

  document.getElementById('add-banner-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await window.VoltFirebase.addBanner({
      title: document.getElementById('bnr-title').value.trim(),
      badge: document.getElementById('bnr-badge').value.trim(),
      subtitle: document.getElementById('bnr-subtitle').value.trim(),
      ctaText: document.getElementById('bnr-cta').value.trim(),
      ctaLink: document.getElementById('bnr-link').value.trim(),
      image: '/images/hero-electrical.jpg',
      active: true
    });
    e.target.reset();
    window.VoltBazaar.showToast('Banner added');
    await loadDashboardData();
  });

  document.getElementById('add-category-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('new-category-name');
    await window.VoltFirebase.addCategory(input.value.trim());
    input.value = '';
    await loadDashboardData();
  });

  document.getElementById('add-brand-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('new-brand-name');
    await window.VoltFirebase.addBrand(input.value.trim());
    input.value = '';
    await loadDashboardData();
  });

  document.getElementById('admin-settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await window.VoltFirebase.updateSettings({
      whatsappNumber: document.getElementById('set-whatsapp').value.replace(/\D/g, ''),
      shopName: document.getElementById('set-shop-name').value.trim(),
      phone: document.getElementById('set-phone').value.trim(),
      email: document.getElementById('set-email').value.trim(),
      address: document.getElementById('set-address').value.trim(),
      businessHours: document.getElementById('set-hours').value.trim()
    });
    window.VoltBazaar.showToast('Settings saved in Firestore');
    await window.VoltBazaar.loadSettings();
  });
});
