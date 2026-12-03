const CATEGORY_ICONS = {
  toggle: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="5" width="22" height="14" rx="7"/><circle cx="16" cy="12" r="3"/></svg>',
  grid: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>',
  sliders: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/></svg>',
  plug: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/></svg>',
  cable: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 17l6-6-6-6"/><path d="M12 19h8"/></svg>',
  bulb: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>',
  shield: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  outlet: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="9" y1="9" x2="9" y2="13"/><line x1="15" y1="9" x2="15" y2="13"/></svg>',
  wrench: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
  cpu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/></svg>'
};

let bannerIdx = 0;
let activeBanners = [];

function renderBanner() {
  const container = document.getElementById('promo-banner-container');
  if (!container || activeBanners.length === 0) return;
  const b = activeBanners[bannerIdx % activeBanners.length];
  const esc = window.VoltBazaar.escapeHtml;

  container.innerHTML = `
    <div class="promo-banner" style="background-image: linear-gradient(95deg, rgba(6, 15, 31, 0.94) 0%, rgba(10, 22, 40, 0.78) 55%, rgba(10, 22, 40, 0.45) 100%), url('${esc(b.image || '/images/hero-electrical.jpg')}');">
      <span class="promo-badge">${esc(b.badge || 'ELECTRICAL STORE')}</span>
      <h1>${esc(b.title)}</h1>
      <p>${esc(b.subtitle)}</p>
      <a href="${esc(b.ctaLink || '/products')}" class="btn btn-primary">${esc(b.ctaText || 'Shop Now')}</a>
      ${
        activeBanners.length > 1
          ? `<div class="banner-dots">
              ${activeBanners
                .map((_, idx) => `<button type="button" class="banner-dot ${idx === bannerIdx ? 'active' : ''}" data-banner-dot="${idx}" aria-label="Banner ${idx + 1}"></button>`)
                .join('')}
            </div>`
          : ''
      }
    </div>
  `;

  container.querySelectorAll('[data-banner-dot]').forEach((dot) => {
    dot.addEventListener('click', () => {
      bannerIdx = parseInt(dot.dataset.bannerDot, 10) || 0;
      renderBanner();
    });
  });
}

async function initHomePage() {
  try {
    const [catRes, brandRes, bannerRes, prodRes] = await Promise.all([
      fetch('/api/categories'),
      fetch('/api/brands'),
      fetch('/api/banners'),
      fetch('/api/products?sort=newest')
    ]);

    const categories = await catRes.json();
    const brands = await brandRes.json();
    activeBanners = await bannerRes.json();
    const allProducts = await prodRes.json();

    renderBanner();
    if (activeBanners.length > 1) {
      setInterval(() => {
        bannerIdx = (bannerIdx + 1) % activeBanners.length;
        renderBanner();
      }, 6000);
    }

    const esc = window.VoltBazaar.escapeHtml;

    // Category Ribbon & Grid
    const ribbon = document.getElementById('category-ribbon-list');
    const catGrid = document.getElementById('categories-grid');
    if (ribbon) {
      ribbon.innerHTML =
        `<a href="/products" class="ribbon-pill">All Spares</a>` +
        categories
          .map((c) => `<a href="/products?category=${encodeURIComponent(c.name)}" class="ribbon-pill">${esc(c.name)}</a>`)
          .join('');
    }
    if (catGrid) {
      catGrid.innerHTML = categories
        .map((c) => {
          const icon = CATEGORY_ICONS[c.icon] || CATEGORY_ICONS.cpu;
          return `
            <a href="/products?category=${encodeURIComponent(c.name)}" class="category-card">
              <div class="category-icon">${icon}</div>
              <h3>${esc(c.name)}</h3>
            </a>
          `;
        })
        .join('');
    }

    // Trending, Featured, Recent
    const trendingList = allProducts.filter((p) => p.trending).slice(0, 4);
    const featuredList = allProducts.filter((p) => p.featured).slice(0, 8);
    const recentList = allProducts.slice(0, 4);

    const renderSection = (elId, list) => {
      const el = document.getElementById(elId);
      if (!el) return;
      if (list.length === 0) {
        el.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">No products available yet.</div>';
        return;
      }
      el.innerHTML = list.map((p) => window.VoltBazaar.renderProductCard(p)).join('');
      window.VoltBazaar.bindCardActions(el, list);
    };

    renderSection('trending-grid', trendingList);
    renderSection('featured-grid', featuredList);
    renderSection('recent-grid', recentList);

    // Brands
    const brandsGrid = document.getElementById('brands-grid');
    if (brandsGrid) {
      brandsGrid.innerHTML = brands
        .map((b) => `<a href="/products?brand=${encodeURIComponent(b)}" class="brand-chip">${esc(b)}</a>`)
        .join('');
    }
  } catch (err) {
    console.error('Error loading homepage:', err);
  }
}

document.addEventListener('DOMContentLoaded', initHomePage);
