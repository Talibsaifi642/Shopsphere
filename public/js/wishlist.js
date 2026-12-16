// public/js/wishlist.js
(async function () {
  const wrap = document.getElementById('wishlist-wrap');

  if (!Store.requireLogin('/wishlist.html')) return;

  function renderEmpty() {
    wrap.innerHTML = `
      <div class="empty-state">
        <span class="eyebrow">Your wishlist is empty</span>
        <h2>No saved items yet.</h2>
        <p>Save products from the catalog to keep track of them here.</p>
        <a class="btn btn-primary" href="/index.html">Browse products</a>
      </div>`;
  }

  function productCard(p) {
    const stockLabel = p.stock === 0 ? 'Sold out' : p.stock <= 5 ? `Only ${p.stock} left` : 'In stock';
    const stockClass = p.stock <= 5 ? 'low' : '';
    return `
      <article class="tag-card visible" style="position:relative;">
        <button class="wishlist-btn active" data-wishlist-toggle="${p.id}" aria-label="Remove from wishlist">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
        </button>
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

  function render(items) {
    if (items.length === 0) return renderEmpty();

    wrap.innerHTML = `
      <div class="product-grid">
        ${items.map(productCard).join('')}
      </div>
    `;

    wrap.querySelectorAll('[data-add]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        Store.addToCart(Number(btn.dataset.add), 1);
        Store.toast('Added to cart.');
      });
    });

    wrap.querySelectorAll('[data-wishlist-toggle]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        const pId = Number(btn.dataset.wishlistToggle);
        const res = await Store.toggleWishlist(pId);
        if (res === 'removed') {
          const card = btn.closest('.tag-card');
          card.style.transform = 'scale(0.9)';
          card.style.opacity = '0';
          card.style.transition = 'all 0.3s ease';
          setTimeout(refresh, 300);
        }
      });
    });
  }

  async function refresh() {
    try {
      const { wishlist } = await Store.api('/wishlist');
      render(wishlist || []);
    } catch (err) {
      wrap.innerHTML = `
        <div class="empty-state">
          <h2>Could not load your wishlist.</h2>
          <p>${Store.escapeHtml(err.message)}</p>
        </div>`;
    }
  }

  await refresh();
})();
