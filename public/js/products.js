let currentProducts = [];

async function initProductsPage() {
  const searchInput = document.getElementById('search-input');
  const categorySelect = document.getElementById('category-filter');
  const brandSelect = document.getElementById('brand-filter');
  const sortSelect = document.getElementById('sort-select');
  const clearBtn = document.getElementById('clear-filters-btn');

  try {
    await window.VoltFirebaseReady;
    const [categories, brands] = await Promise.all([
      window.VoltFirebase.getCategories(),
      window.VoltFirebase.getBrands()
    ]);

    categories.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.name;
      opt.textContent = c.name;
      categorySelect.appendChild(opt);
    });
    brands.forEach((b) => {
      const opt = document.createElement('option');
      opt.value = b;
      opt.textContent = b;
      brandSelect.appendChild(opt);
    });
  } catch (err) {
    console.error('Error loading filters:', err);
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get('search')) searchInput.value = params.get('search');
  if (params.get('category')) categorySelect.value = params.get('category');
  if (params.get('brand')) brandSelect.value = params.get('brand');
  if (params.get('sort')) sortSelect.value = params.get('sort');

  let timer;
  searchInput.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(fetchAndRenderProducts, 180);
  });
  categorySelect.addEventListener('change', fetchAndRenderProducts);
  brandSelect.addEventListener('change', fetchAndRenderProducts);
  sortSelect.addEventListener('change', fetchAndRenderProducts);

  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    categorySelect.value = 'all';
    brandSelect.value = 'all';
    sortSelect.value = 'newest';
    fetchAndRenderProducts();
  });

  fetchAndRenderProducts();
}

async function fetchAndRenderProducts() {
  const search = document.getElementById('search-input').value.trim();
  const category = document.getElementById('category-filter').value;
  const brand = document.getElementById('brand-filter').value;
  const sort = document.getElementById('sort-select').value;
  const grid = document.getElementById('products-grid');
  const countEl = document.getElementById('results-count');

  try {
    await window.VoltFirebaseReady;
    currentProducts = await window.VoltFirebase.getProducts({ search, category, brand, sort });
    countEl.textContent = `Showing ${currentProducts.length} product${currentProducts.length === 1 ? '' : 's'}`;

    if (currentProducts.length === 0) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h3>No matching spare parts found</h3></div>`;
      return;
    }

    grid.innerHTML = currentProducts.map((p) => window.VoltBazaar.renderProductCard(p)).join('');
    window.VoltBazaar.bindCardActions(grid, currentProducts);
  } catch (err) {
    console.error('Error loading products:', err);
  }
}

document.addEventListener('DOMContentLoaded', initProductsPage);
