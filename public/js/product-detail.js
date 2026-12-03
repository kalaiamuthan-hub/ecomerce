async function initProductDetail() {
  const container = document.getElementById('product-detail-container');
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  if (!id) {
    container.innerHTML = `<div class="empty-state"><h2>Product not specified</h2><a href="/products" class="btn btn-primary" style="margin-top:0.75rem;">Browse Catalog</a></div>`;
    return;
  }

  try {
    await window.VoltFirebaseReady;
    const product = await window.VoltFirebase.getProductById(id);
    if (!product) throw new Error('Not found');

    document.title = `${product.name} — VoltBazaar Electricals`;

    const esc = window.VoltBazaar.escapeHtml;
    const rawImages = product.images && product.images.length ? product.images : ['/images/products/placeholder.svg'];
    const images = rawImages.map((img) => window.VoltBazaar.getImageUrl(img));
    const badgeClass = window.VoltBazaar.availabilityBadgeClass(product.availability);
    const hasDiscount = product.mrpPrice && Number(product.mrpPrice) > Number(product.price);
    const pctOff = hasDiscount ? Math.round(((product.mrpPrice - product.price) / product.mrpPrice) * 100) : 0;
    const variants = Array.isArray(product.variants) ? product.variants : [];
    let selectedVariant = variants[0] || '';
    const specsEntries = product.specs ? Object.entries(product.specs) : [];

    container.innerHTML = `
      <div class="detail-layout">
        <div>
          <div class="detail-main-img">
            <img id="main-product-img" src="${esc(images[0])}" alt="${esc(product.name)}" />
          </div>
          ${
            images.length > 1
              ? `<div class="detail-thumbs">
                  ${images
                    .map(
                      (src, idx) => `
                        <button type="button" class="detail-thumb-btn ${idx === 0 ? 'active' : ''}" data-thumb-src="${esc(src)}">
                          <img src="${esc(src)}" alt="View ${idx + 1}" />
                        </button>
                      `
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>

        <div>
          <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.45rem;">
            <span class="product-brand">${esc(product.brand)}</span>
            <span style="color:var(--slate-500); font-size:0.84rem;">&bull; ${esc(product.category)}</span>
            <span style="color:var(--slate-500); font-size:0.8rem;">&bull; ID: ${esc(product.id)}</span>
          </div>

          <h1 style="font-size:clamp(1.35rem, 2.5vw, 1.9rem); font-weight:800; color:var(--navy-900); line-height:1.22; margin-bottom:0.65rem;">
            ${esc(product.name)}
          </h1>

          <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.85rem;">
            <span style="font-size:1.75rem; font-weight:800; color:var(--navy-900);">${window.VoltBazaar.formatPrice(product.price)}</span>
            ${hasDiscount ? `<span class="product-mrp" style="font-size:1rem;">${window.VoltBazaar.formatPrice(product.mrpPrice)}</span>` : ''}
            ${pctOff > 0 ? `<span style="color:var(--success); font-weight:800; font-size:0.9rem;">${pctOff}% OFF</span>` : ''}
            ${product.availability ? `<span class="availability-badge ${badgeClass}" style="position:static;">${esc(product.availability)}</span>` : ''}
          </div>

          <p style="color:var(--slate-600); font-size:0.94rem; line-height:1.6; margin-bottom:1rem;">
            ${esc(product.description)}
          </p>

          ${
            variants.length > 0
              ? `<div style="margin-bottom:1rem;">
                  <strong style="font-size:0.84rem; color:var(--navy-900);">Select Variant:</strong>
                  <div class="variant-pills">
                    ${variants
                      .map((v, idx) => `<button type="button" class="variant-pill ${idx === 0 ? 'active' : ''}" data-variant="${esc(v)}">${esc(v)}</button>`)
                      .join('')}
                  </div>
                </div>`
              : ''
          }

          <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:1.25rem;">
            <div class="qty-stepper">
              <button type="button" id="qty-minus" aria-label="Decrease">&minus;</button>
              <input type="number" id="detail-qty" value="1" min="1" max="999" aria-label="Quantity" />
              <button type="button" id="qty-plus" aria-label="Increase">+</button>
            </div>
            <button type="button" id="detail-add-btn" class="btn btn-outline btn-lg">Add to Cart</button>
            <button type="button" id="detail-buy-btn" class="btn btn-primary btn-lg">Buy Now</button>
          </div>

          ${
            specsEntries.length > 0
              ? `<h3 style="font-size:0.88rem; font-weight:800; color:var(--navy-900); text-transform:uppercase;">Technical Specifications</h3>
                 <table class="specs-table"><tbody>
                   ${specsEntries.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}
                 </tbody></table>`
              : ''
          }
        </div>
      </div>
    `;

    container.querySelectorAll('[data-thumb-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('main-product-img').src = btn.dataset.thumbSrc;
        container.querySelectorAll('.detail-thumb-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    container.querySelectorAll('[data-variant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedVariant = btn.dataset.variant;
        container.querySelectorAll('.variant-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    const qtyInput = document.getElementById('detail-qty');
    document.getElementById('qty-minus').addEventListener('click', () => {
      qtyInput.value = Math.max(1, (parseInt(qtyInput.value, 10) || 1) - 1);
    });
    document.getElementById('qty-plus').addEventListener('click', () => {
      qtyInput.value = Math.min(999, (parseInt(qtyInput.value, 10) || 1) + 1);
    });
    document.getElementById('detail-add-btn').addEventListener('click', () => {
      const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
      window.VoltBazaar.addToCart(product, qty, selectedVariant);
    });
    document.getElementById('detail-buy-btn').addEventListener('click', () => {
      const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
      window.VoltBazaar.startBuyNow(product, qty, selectedVariant);
    });
  } catch {
    container.innerHTML = `<div class="empty-state"><h2>Product not found</h2><a href="/products" class="btn btn-primary" style="margin-top:0.75rem;">Browse Products</a></div>`;
  }
}

document.addEventListener('DOMContentLoaded', initProductDetail);
