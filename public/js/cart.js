function renderCart() {
  const cart = window.VoltBazaar.getCart();
  const emptyEl = document.getElementById('cart-empty-state');
  const contentEl = document.getElementById('cart-content');
  const listEl = document.getElementById('cart-items-list');

  if (cart.length === 0) {
    emptyEl.style.display = 'block';
    contentEl.style.display = 'none';
    return;
  }

  emptyEl.style.display = 'none';
  contentEl.style.display = 'grid';

  const esc = window.VoltBazaar.escapeHtml;
  const { totalQuantity, totalAmount } = window.VoltBazaar.getCartTotals();
  document.getElementById('cart-total-qty').textContent = totalQuantity;
  document.getElementById('summary-qty').textContent = `${totalQuantity} item${totalQuantity === 1 ? '' : 's'}`;
  document.getElementById('summary-total').textContent = window.VoltBazaar.formatPrice(totalAmount);

  listEl.innerHTML = cart
    .map((item, idx) => {
      const subtotal = (Number(item.price) || 0) * (Number(item.quantity) || 0);
      return `
        <div class="cart-item-row">
          <img src="${esc(item.image || '/images/products/placeholder.svg')}" alt="${esc(item.name)}" class="cart-item-img" />
          <div>
            <a href="/product?id=${encodeURIComponent(item.id)}" style="font-weight:700; color:var(--navy-900); display:block;">${esc(item.name)}</a>
            ${item.variant ? `<span style="font-size:0.78rem; color:var(--slate-500);">Variant: ${esc(item.variant)}</span>` : ''}
            <div style="font-size:0.84rem; color:var(--slate-600); margin:0.25rem 0 0.45rem;">
              Price: <strong>${window.VoltBazaar.formatPrice(item.price)}</strong> &bull; Subtotal: <strong>${window.VoltBazaar.formatPrice(subtotal)}</strong>
            </div>
            <div style="display:flex; align-items:center; gap:0.5rem;">
              <div class="qty-stepper">
                <button type="button" data-dec-idx="${idx}">&minus;</button>
                <span>${item.quantity}</span>
                <button type="button" data-inc-idx="${idx}">+</button>
              </div>
              <button type="button" class="btn btn-outline btn-sm" data-rem-idx="${idx}" style="color:var(--danger);">Remove</button>
            </div>
          </div>
          <div style="font-weight:800; color:var(--navy-900);">${window.VoltBazaar.formatPrice(subtotal)}</div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('[data-inc-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.incIdx, 10);
      window.VoltBazaar.updateCartQty(idx, cart[idx].quantity + 1);
      renderCart();
    });
  });
  listEl.querySelectorAll('[data-dec-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.decIdx, 10);
      window.VoltBazaar.updateCartQty(idx, cart[idx].quantity - 1);
      renderCart();
    });
  });
  listEl.querySelectorAll('[data-rem-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.VoltBazaar.removeFromCart(parseInt(btn.dataset.remIdx, 10));
      renderCart();
    });
  });
}

document.addEventListener('DOMContentLoaded', renderCart);
