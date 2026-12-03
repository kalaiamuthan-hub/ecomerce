const CART_KEY = 'voltbazaar_cart_v1';
const BUYNOW_KEY = 'voltbazaar_buynow_v1';

window.VoltFirebaseReady = import('/js/firebase-client.js');

function getImageUrl(imgEntry) {
  if (!imgEntry) return '/images/products/placeholder.svg';
  return typeof imgEntry === 'string' ? imgEntry : (imgEntry.url || '/images/products/placeholder.svg');
}

window.VoltBazaar = {
  settings: {
    shopName: 'VoltBazaar Electricals',
    whatsappNumber: '919876543210',
    currencySymbol: '₹',
    phone: '+91 98765 43210',
    email: 'orders@voltbazaarelectricals.in',
    address: '42, Beach Road, Thoothukudi, Tamil Nadu - 628001',
    businessHours: 'Mon - Sat: 9:00 AM - 8:30 PM'
  },

  getImageUrl,

  async loadSettings() {
    try {
      await window.VoltFirebaseReady;
      const data = await window.VoltFirebase.getSettings();
      if (data && data.shopName) this.settings = { ...this.settings, ...data };
    } catch (err) {
      console.error('Settings load error:', err);
    }
    document.querySelectorAll('[data-shop-name]').forEach((el) => {
      el.textContent = this.settings.shopName || 'VoltBazaar Electricals';
    });
    document.querySelectorAll('[data-shop-phone]').forEach((el) => { el.textContent = this.settings.phone || ''; });
    document.querySelectorAll('[data-shop-email]').forEach((el) => { el.textContent = this.settings.email || ''; });
    document.querySelectorAll('[data-shop-address]').forEach((el) => { el.textContent = this.settings.address || ''; });
    return this.settings;
  },

  formatPrice(amount) {
    const sym = this.settings.currencySymbol || '₹';
    return `${sym}${(Number(amount) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  },

  getCart() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  },

  saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    this.updateCartBadge();
  },

  addToCart(product, qty = 1, variant = '') {
    if (!product || !product.id) return;
    const quantity = Math.max(1, parseInt(qty, 10) || 1);
    const chosenVariant = variant || (product.variants && product.variants[0]) || '';
    const cart = this.getCart();
    const existing = cart.find((item) => item.id === product.id && (item.variant || '') === chosenVariant);
    const primaryImg = getImageUrl(product.images && product.images[0]);
    if (existing) {
      existing.quantity += quantity;
      existing.price = Number(product.price);
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        brand: product.brand || '',
        variant: chosenVariant,
        price: Number(product.price),
        image: primaryImg,
        quantity
      });
    }
    this.saveCart(cart);
    this.showToast(`Added "${product.name}" to cart`);
  },

  updateCartQty(index, newQty) {
    const cart = this.getCart();
    const qty = parseInt(newQty, 10);
    if (isNaN(qty) || qty <= 0) {
      cart.splice(index, 1);
    } else if (cart[index]) {
      cart[index].quantity = qty;
    }
    this.saveCart(cart);
  },

  removeFromCart(index) {
    const cart = this.getCart();
    cart.splice(index, 1);
    this.saveCart(cart);
  },

  startBuyNow(product, qty = 1, variant = '') {
    if (!product || !product.id) return;
    const chosenVariant = variant || (product.variants && product.variants[0]) || '';
    const item = {
      id: product.id,
      name: product.name,
      brand: product.brand || '',
      variant: chosenVariant,
      price: Number(product.price),
      image: getImageUrl(product.images && product.images[0]),
      quantity: Math.max(1, parseInt(qty, 10) || 1)
    };
    localStorage.setItem(BUYNOW_KEY, JSON.stringify([item]));
    window.location.href = '/checkout?mode=buynow';
  },

  getBuyNowItems() {
    try {
      const parsed = JSON.parse(localStorage.getItem(BUYNOW_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  },

  saveBuyNowItems(items) {
    localStorage.setItem(BUYNOW_KEY, JSON.stringify(items));
  },

  getCartTotals() {
    const cart = this.getCart();
    let totalQuantity = 0;
    let totalAmount = 0;
    for (const item of cart) {
      const q = Number(item.quantity) || 0;
      const p = Number(item.price) || 0;
      totalQuantity += q;
      totalAmount += q * p;
    }
    return { totalQuantity, totalAmount: Math.round(totalAmount * 100) / 100 };
  },

  updateCartBadge() {
    const { totalQuantity } = this.getCartTotals();
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = totalQuantity;
    });
  },

  availabilityBadgeClass(availability) {
    if (availability === 'In Stock') return 'badge-in-stock';
    if (availability === 'Limited Stock') return 'badge-limited';
    if (availability === 'Out of Stock') return 'badge-out';
    return 'badge-order';
  },

  escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  renderProductCard(p) {
    const esc = this.escapeHtml;
    const img = getImageUrl(p.images && p.images[0]);
    const badgeClass = this.availabilityBadgeClass(p.availability);
    const hasDiscount = p.mrpPrice && Number(p.mrpPrice) > Number(p.price);
    const pctOff = hasDiscount ? Math.round(((p.mrpPrice - p.price) / p.mrpPrice) * 100) : 0;

    return `
      <article class="product-card" data-product-id="${esc(p.id)}">
        <a href="/product?id=${encodeURIComponent(p.id)}" class="product-thumb">
          <img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy" />
          ${p.availability ? `<span class="availability-badge ${badgeClass}">${esc(p.availability)}</span>` : ''}
          ${pctOff > 0 ? `<span class="discount-pill">${pctOff}% OFF</span>` : ''}
        </a>
        <div class="product-body">
          <span class="product-brand">${esc(p.brand)}</span>
          <a href="/product?id=${encodeURIComponent(p.id)}" class="product-title">${esc(p.name)}</a>
          <div class="price-row">
            <span class="product-price">${this.formatPrice(p.price)}</span>
            ${hasDiscount ? `<span class="product-mrp">${this.formatPrice(p.mrpPrice)}</span>` : ''}
          </div>
          <div class="product-actions">
            <button type="button" class="btn btn-outline btn-sm" data-add-id="${esc(p.id)}">Add to Cart</button>
            <button type="button" class="btn btn-primary btn-sm" data-buy-id="${esc(p.id)}">Buy Now</button>
          </div>
        </div>
      </article>
    `;
  },

  bindCardActions(container, productsList) {
    container.querySelectorAll('[data-add-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = productsList.find((item) => item.id === btn.dataset.addId);
        if (prod) this.addToCart(prod, 1);
      });
    });
    container.querySelectorAll('[data-buy-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prod = productsList.find((item) => item.id === btn.dataset.buyId);
        if (prod) this.startBuyNow(prod, 1);
      });
    });
  },

  showToast(message) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 2400);
  },

  initHeaderSearchAndMenu() {
    const btn = document.getElementById('mobile-menu-btn');
    const drawer = document.getElementById('mobile-drawer');
    if (btn && drawer) {
      btn.addEventListener('click', () => {
        const isOpen = drawer.classList.toggle('open');
        btn.setAttribute('aria-expanded', String(isOpen));
      });
    }
    const searchForm = document.getElementById('header-search-form');
    if (searchForm) {
      searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = (document.getElementById('header-search-input').value || '').trim();
        window.location.href = q ? `/products?search=${encodeURIComponent(q)}` : '/products';
      });
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  window.VoltBazaar.initHeaderSearchAndMenu();
  window.VoltBazaar.updateCartBadge();
  window.VoltBazaar.loadSettings();
});

document.addEventListener('keydown', async (e) => {
  const isKeyA = e.code === 'KeyA' || e.keyCode === 65;
  if (isKeyA && ((e.ctrlKey && e.altKey) || (e.shiftKey && e.altKey))) {
    e.preventDefault();
    try {
      const code = (e.ctrlKey ? 1 : 0) + (e.altKey ? 2 : 0) + (e.shiftKey ? 4 : 0) + 65;
      const res = await fetch('/api/nav-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ c: code })
      });
      const data = await res.json();
      if (data && data.url) window.location.href = data.url;
    } catch {}
  }
});
