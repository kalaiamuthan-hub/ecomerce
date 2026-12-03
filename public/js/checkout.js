const params = new URLSearchParams(window.location.search);
const checkoutMode = params.get('mode') === 'buynow' ? 'buynow' : 'cart';

function getCheckoutItems() {
  return checkoutMode === 'buynow'
    ? window.VoltBazaar.getBuyNowItems()
    : window.VoltBazaar.getCart();
}

function saveCheckoutItems(items) {
  if (checkoutMode === 'buynow') {
    window.VoltBazaar.saveBuyNowItems(items);
  } else {
    window.VoltBazaar.saveCart(items);
  }
}

function renderCheckoutSummary() {
  const items = getCheckoutItems();
  const emptyEl = document.getElementById('checkout-empty');
  const contentEl = document.getElementById('checkout-content');
  const listEl = document.getElementById('checkout-items-list');
  const badgeEl = document.getElementById('checkout-mode-badge');

  badgeEl.textContent = checkoutMode === 'buynow' ? 'Buy Now (Direct Order)' : 'Cart Checkout';

  if (items.length === 0) {
    emptyEl.style.display = 'block';
    contentEl.style.display = 'none';
    return;
  }

  emptyEl.style.display = 'none';
  contentEl.style.display = 'grid';

  const esc = window.VoltBazaar.escapeHtml;
  let totalItems = 0;
  let grandTotal = 0;

  listEl.innerHTML = items
    .map((item, idx) => {
      const qty = Number(item.quantity) || 1;
      const price = Number(item.price) || 0;
      const subtotal = qty * price;
      totalItems += qty;
      grandTotal += subtotal;
      return `
        <div class="cart-item-row">
          <img src="${esc(item.image || '/images/products/placeholder.svg')}" alt="${esc(item.name)}" class="cart-item-img" />
          <div>
            <strong style="font-size:0.9rem; color:var(--navy-900); display:block;">${esc(item.name)}</strong>
            <div style="font-size:0.78rem; color:var(--slate-500);">
              ID: ${esc(item.id)} ${item.variant ? `&bull; ${esc(item.variant)}` : ''}
            </div>
            <div style="font-size:0.82rem; color:var(--slate-600); margin:0.2rem 0 0.35rem;">
              ${window.VoltBazaar.formatPrice(price)} &times; ${qty} = <strong>${window.VoltBazaar.formatPrice(subtotal)}</strong>
            </div>
            <div class="qty-stepper">
              <button type="button" data-co-dec="${idx}">&minus;</button>
              <span>${qty}</span>
              <button type="button" data-co-inc="${idx}">+</button>
            </div>
          </div>
          <div style="font-weight:800; color:var(--navy-900);">${window.VoltBazaar.formatPrice(subtotal)}</div>
        </div>
      `;
    })
    .join('');

  document.getElementById('co-total-items').textContent = totalItems;
  document.getElementById('co-grand-total').textContent = window.VoltBazaar.formatPrice(Math.round(grandTotal * 100) / 100);

  listEl.querySelectorAll('[data-co-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.coInc, 10);
      const list = getCheckoutItems();
      if (list[idx]) {
        list[idx].quantity += 1;
        saveCheckoutItems(list);
        renderCheckoutSummary();
      }
    });
  });

  listEl.querySelectorAll('[data-co-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.coDec, 10);
      const list = getCheckoutItems();
      if (list[idx] && list[idx].quantity > 1) {
        list[idx].quantity -= 1;
        saveCheckoutItems(list);
        renderCheckoutSummary();
      }
    });
  });
}

function validateForm() {
  ['err-name', 'err-phone', 'err-address', 'err-city', 'err-state', 'err-pincode'].forEach((id) => {
    document.getElementById(id).textContent = '';
  });

  const name = document.getElementById('co-name').value.trim();
  const phone = document.getElementById('co-phone').value.trim();
  const address = document.getElementById('co-address').value.trim();
  const city = document.getElementById('co-city').value.trim();
  const state = document.getElementById('co-state').value.trim();
  const pincode = document.getElementById('co-pincode').value.trim();
  const email = document.getElementById('co-email').value.trim();
  const notes = document.getElementById('co-notes').value.trim();

  let ok = true;
  if (name.length < 2) { document.getElementById('err-name').textContent = 'Enter your full name.'; ok = false; }
  if (phone.replace(/\D/g, '').length < 10) { document.getElementById('err-phone').textContent = 'Enter a valid 10-digit mobile number.'; ok = false; }
  if (address.length < 4) { document.getElementById('err-address').textContent = 'Enter your delivery address.'; ok = false; }
  if (city.length < 2) { document.getElementById('err-city').textContent = 'Enter your city.'; ok = false; }
  if (state.length < 2) { document.getElementById('err-state').textContent = 'Enter your state.'; ok = false; }
  if (!/^\d{6}$/.test(pincode)) { document.getElementById('err-pincode').textContent = 'Enter a valid 6-digit pincode.'; ok = false; }

  return ok ? { name, phone, address, city, state, pincode, email, notes } : null;
}

function buildWhatsAppMessage(order) {
  const sym = window.VoltBazaar.settings.currencySymbol || '₹';
  const c = order.customer;
  const lines = [
    'NEW WEBSITE ORDER',
    '',
    `Order Reference: ${order.orderReference}`,
    '',
    'CUSTOMER DETAILS:',
    `Name: ${c.name}`,
    `Phone: ${c.phone}`,
    `Address: ${c.address}, ${c.city}, ${c.state}`,
    `Pincode: ${c.pincode}`
  ];

  if (c.email) lines.push(`Email: ${c.email}`);
  if (c.notes) lines.push(`Notes: ${c.notes}`);

  lines.push('', 'ORDER ITEMS:', '');

  order.items.forEach((item, idx) => {
    lines.push(`${idx + 1}. ${item.name} (ID: ${item.id})${item.variant ? ` [${item.variant}]` : ''}`);
    lines.push(`Quantity: ${item.quantity}`);
    lines.push(`Price: ${sym}${item.price}`);
    lines.push(`Subtotal: ${sym}${item.subtotal}`);
    lines.push('');
  });

  lines.push(`TOTAL ITEMS: ${order.totalItems}`);
  lines.push(`GRAND TOTAL: ${sym}${order.grandTotal}`);
  lines.push('');
  lines.push('Please confirm this order.');

  return lines.join('\n');
}

document.addEventListener('DOMContentLoaded', () => {
  renderCheckoutSummary();

  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const items = getCheckoutItems();
    if (items.length === 0) {
      window.VoltBazaar.showToast('No items in checkout.');
      return;
    }
    const customer = validateForm();
    if (!customer) return;

    const btn = document.getElementById('place-whatsapp-btn');
    btn.disabled = true;
    btn.textContent = 'Saving Order to Firestore...';

    try {
      await window.VoltFirebaseReady;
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
      const totalItems = normalizedItems.reduce((s, i) => s + i.quantity, 0);
      const grandTotal = Math.round(normalizedItems.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;

      const order = await window.VoltFirebase.createOrder({
        mode: checkoutMode,
        customer,
        items: normalizedItems,
        totalItems,
        grandTotal
      });

      const message = buildWhatsAppMessage(order);
      const shopNumber = String(window.VoltBazaar.settings.whatsappNumber || '919876543210').replace(/\D/g, '');
      const waUrl = `https://wa.me/${shopNumber}?text=${encodeURIComponent(message)}`;

      document.getElementById('submitted-ref').textContent = order.orderReference;
      document.getElementById('wa-manual-link').href = waUrl;
      document.getElementById('order-submitted-box').style.display = 'block';

      if (checkoutMode === 'cart') {
        document.getElementById('clear-after-send-btn').style.display = 'inline-flex';
      }

      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error('Checkout error:', err);
      alert(err.message || 'Could not save order.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Place Order via WhatsApp';
    }
  });

  document.getElementById('clear-after-send-btn').addEventListener('click', () => {
    window.VoltBazaar.saveCart([]);
    renderCheckoutSummary();
    window.VoltBazaar.showToast('Cart cleared');
  });
});
