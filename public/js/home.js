// public/js/home.js
(async function () {
  const gridWrap = document.getElementById('product-grid-wrap');
  const filterBar = document.getElementById('filter-bar');
  const searchInput = document.getElementById('search-input');

  let activeCategory = '';
  let searchTimer = null;

  async function loadCategories() {
    try {
      const { categories } = await Store.api('/products/categories');
      categories.forEach((cat) => {
        const btn = document.createElement('button');
        btn.className = 'chip';
        btn.dataset.category = cat;
        btn.textContent = cat;
        btn.addEventListener('click', () => selectCategory(cat));
        filterBar.insertBefore(btn, searchInput);
      });
    } catch (err) {
      // Non-critical: categories are a filter convenience, grid still works without them.
      console.error(err);
    }
  }

  function selectCategory(cat) {
    activeCategory = cat;
    filterBar.querySelectorAll('.chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.category === cat);
    });
    loadProducts();
  }

  function productCard(p) {
    const stockLabel = p.stock === 0 ? 'Sold out' : p.stock <= 5 ? `Only ${p.stock} left` : 'In stock';
    const stockClass = p.stock <= 5 ? 'low' : '';
    return `
      <article class="tag-card">
        <a class="card-link" href="/product.html?id=${p.id}" aria-label="${Store.escapeHtml(p.name)}"></a>
        <div class="thumb"><img src="${p.image}" alt="${Store.escapeHtml(p.name)}" loading="lazy"></div>
        <div class="body">
          <span class="eyebrow">${Store.escapeHtml(p.category)}</span>
          <h3 class="name">${Store.escapeHtml(p.name)}</h3>
          <div class="row">
            <span class="price">${Store.formatPrice(p.price)}</span>
            <span class="stock-note ${stockClass}">${stockLabel}</span>
          </div>
          <button class="btn btn-secondary btn-block btn-sm" data-add="${p.id}" ${p.stock === 0 ? 'disabled' : ''} style="margin-top:8px;">
            ${p.stock === 0 ? 'Sold out' : 'Add to cart'}
          </button>
        </div>
      </article>
    `;
  }

  async function loadProducts() {
    gridWrap.innerHTML = '<p class="loading-note">Stocking the shelves…</p>';
    const params = new URLSearchParams();
    if (activeCategory) params.set('category', activeCategory);
    if (searchInput.value.trim()) params.set('search', searchInput.value.trim());

    try {
      const { products } = await Store.api(`/products?${params.toString()}`);
      if (products.length === 0) {
        gridWrap.innerHTML = `
          <div class="empty-state">
            <span class="eyebrow">No matches</span>
            <h2>Nothing on the shelf for that search.</h2>
            <p>Try a different term or browse all products.</p>
          </div>`;
        return;
      }
      gridWrap.innerHTML = `<div class="product-grid">${products.map(productCard).join('')}</div>`;

      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.05, rootMargin: '0px 0px -50px 0px' });

      gridWrap.querySelectorAll('.tag-card').forEach((card, index) => {
        card.style.transitionDelay = `${(index % 4) * 0.08}s`;
        observer.observe(card);
      });

      gridWrap.querySelectorAll('[data-add]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          Store.addToCart(Number(btn.dataset.add), 1);
          Store.toast('Added to cart.');
        });
      });
    } catch (err) {
      gridWrap.innerHTML = `<div class="empty-state"><h2>Could not load products.</h2><p>${Store.escapeHtml(err.message)}</p></div>`;
    }
  }

  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadProducts, 300);
  });
  filterBar.querySelector('[data-category=""]').addEventListener('click', () => selectCategory(''));

  await loadCategories();
  await loadProducts();
})();
