// public/js/product.js
(async function () {
  const wrap = document.getElementById('product-wrap');
  const id = new URLSearchParams(location.search).get('id');

  if (!id) {
    wrap.innerHTML = `<div class="empty-state"><h2>No product specified.</h2></div>`;
    return;
  }

  let product;
  let reviews = [];
  let isFavorite = false;

  try {
    const data = await Store.api(`/products/${id}`);
    product = data.product;

    const rData = await Store.api(`/products/${id}/reviews`);
    reviews = rData.reviews || [];

    if (Store.isLoggedIn()) {
      const { wishlist } = await Store.api('/wishlist');
      isFavorite = wishlist.some(item => item.id === product.id);
    }
  } catch (err) {
    wrap.innerHTML = `<div class="empty-state"><span class="eyebrow">Not found</span><h2>${Store.escapeHtml(err.message)}</h2><p><a href="/index.html">Back to the catalog</a></p></div>`;
    return;
  }

  document.title = `${product.name} — The General Co.`;

  const avgRating = reviews.length > 0 ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) : 0;

  const starsHtml = (rating) => {
    let str = '<div class="rating-stars">';
    for (let i = 1; i <= 5; i++) {
      str += `<span>${i <= Math.round(rating) ? '★' : '☆'}</span>`;
    }
    str += '</div>';
    return str;
  };

  const outOfStock = product.stock === 0;

  let reviewFormHtml = '';
  if (Store.isLoggedIn()) {
    reviewFormHtml = `
      <form id="review-form" style="margin-top: 24px;">
        <h3 style="font-size:16px; margin-bottom: 12px; font-family:var(--font-display);">Write a review</h3>
        <div id="review-error" class="form-error"></div>
        <div class="field">
          <label>Rating</label>
          <div class="rating-stars interactive" id="interactive-stars" style="font-size:24px;">
            <span data-star="1">☆</span>
            <span data-star="2">☆</span>
            <span data-star="3">☆</span>
            <span data-star="4">☆</span>
            <span data-star="5">☆</span>
          </div>
          <input type="hidden" id="rating-value" value="0">
        </div>
        <div class="field">
          <label for="review-comment">Comments</label>
          <textarea id="review-comment" placeholder="What did you think of this product?" required></textarea>
        </div>
        <button type="submit" class="btn btn-primary" id="submit-review-btn">Submit review</button>
      </form>
    `;
  } else {
    reviewFormHtml = `
      <div style="margin-top: 24px; padding: 16px; background:rgba(0,0,0,0.1); border-radius:12px; text-align:center;">
        <p style="color:var(--ink-soft)">Please <a href="/login.html?next=${encodeURIComponent(location.pathname + location.search)}" style="font-weight:600;">log in</a> to write a product review.</p>
      </div>
    `;
  }

  wrap.innerHTML = `
    <div class="product-detail animate-in">
      <div class="photo" style="position:relative;">
        <button class="wishlist-btn ${isFavorite ? 'active' : ''}" id="details-wishlist-toggle" aria-label="Toggle Wishlist">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="${isFavorite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
        </button>
        <img src="${product.image}" alt="${Store.escapeHtml(product.name)}">
      </div>
      <div>
        <span class="eyebrow">${Store.escapeHtml(product.category)}</span>
        <h1 class="name">${Store.escapeHtml(product.name)}</h1>
        
        <div style="display:flex; align-items:center; gap:8px; margin: 8px 0 16px;">
          ${starsHtml(avgRating)}
          <span style="font-size:14px; color:var(--ink-soft); font-family:var(--font-mono)">
            ${avgRating > 0 ? `${avgRating.toFixed(1)} / 5.0` : 'No ratings'} (${reviews.length} review${reviews.length !== 1 ? 's' : ''})
          </span>
        </div>

        <p class="desc">${Store.escapeHtml(product.description || '')}</p>
        <div class="price-row">
          <span class="price">${Store.formatPrice(product.price)}</span>
          <span class="stock-note ${product.stock <= 5 ? 'low' : ''}">
            ${outOfStock ? 'Out of stock' : `${product.stock} in stock`}
          </span>
        </div>

        <div class="purchase-row">
          <div class="qty-stepper">
            <button type="button" id="qty-minus" aria-label="Decrease quantity" ${outOfStock ? 'disabled' : ''}>&minus;</button>
            <input id="qty-input" type="number" min="1" max="${product.stock}" value="1" inputmode="numeric" ${outOfStock ? 'disabled' : ''}>
            <button type="button" id="qty-plus" aria-label="Increase quantity" ${outOfStock ? 'disabled' : ''}>&plus;</button>
          </div>
          <button class="btn btn-primary" id="add-to-cart-btn" ${outOfStock ? 'disabled' : ''}>
            ${outOfStock ? 'Sold out' : 'Add to cart'}
          </button>
        </div>
      </div>
    </div>

    <div class="reviews-section animate-in" style="margin-top: 48px;">
      <h2 style="font-size:20px; font-family:var(--font-display); border-bottom:1px solid var(--line); padding-bottom:12px;">Customer Reviews</h2>
      
      <div style="margin-top:20px;">
        ${reviews.length === 0 ? '<p style="color:var(--ink-soft)">No reviews yet. Be the first to share your thoughts!</p>' : reviews.map(r => `
          <div class="review-item">
            <div class="review-meta">
              <span class="review-user">${Store.escapeHtml(r.user_name)}</span>
              <span class="review-date">${new Date(r.created_at + ' UTC').toLocaleDateString()}</span>
            </div>
            <div style="margin-bottom:8px;">${starsHtml(r.rating)}</div>
            <p class="review-comment">${Store.escapeHtml(r.comment || '')}</p>
          </div>
        `).join('')}
      </div>

      ${reviewFormHtml}
    </div>
  `;

  const wishBtn = document.getElementById('details-wishlist-toggle');
  wishBtn.addEventListener('click', async () => {
    const res = await Store.toggleWishlist(product.id);
    if (res === 'added') {
      wishBtn.classList.add('active');
      wishBtn.querySelector('svg').setAttribute('fill', 'currentColor');
    } else if (res === 'removed') {
      wishBtn.classList.remove('active');
      wishBtn.querySelector('svg').setAttribute('fill', 'none');
    }
  });

  if (outOfStock) return;

  const qtyInput = document.getElementById('qty-input');
  document.getElementById('qty-minus').addEventListener('click', () => {
    qtyInput.value = Math.max(1, Number(qtyInput.value) - 1);
  });
  document.getElementById('qty-plus').addEventListener('click', () => {
    qtyInput.value = Math.min(product.stock, Number(qtyInput.value) + 1);
  });
  qtyInput.addEventListener('change', () => {
    let v = Number(qtyInput.value) || 1;
    v = Math.max(1, Math.min(product.stock, v));
    qtyInput.value = v;
  });

  document.getElementById('add-to-cart-btn').addEventListener('click', () => {
    Store.addToCart(product.id, Number(qtyInput.value));
    Store.toast(`Added ${qtyInput.value} to cart.`);
  });

  if (Store.isLoggedIn()) {
    const starsDiv = document.getElementById('interactive-stars');
    const starInput = document.getElementById('rating-value');
    const stars = Array.from(starsDiv.querySelectorAll('[data-star]'));

    stars.forEach((star, idx) => {
      star.addEventListener('click', () => {
        const rating = idx + 1;
        starInput.value = rating;
        stars.forEach((s, i) => {
          s.textContent = i < rating ? '★' : '☆';
        });
      });
    });

    const reviewForm = document.getElementById('review-form');
    const reviewError = document.getElementById('review-error');
    reviewForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const ratingVal = Number(starInput.value);
      const commentVal = document.getElementById('review-comment').value.trim();

      if (ratingVal === 0) {
        reviewError.textContent = 'Please select a rating star.';
        reviewError.classList.add('visible');
        return;
      }

      const submitBtn = document.getElementById('submit-review-btn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';

      try {
        await Store.api(`/products/${product.id}/reviews`, {
          method: 'POST',
          body: JSON.stringify({ rating: ratingVal, comment: commentVal })
        });
        Store.toast('Review submitted successfully!');
        location.reload();
      } catch (err) {
        reviewError.textContent = err.message;
        reviewError.classList.add('visible');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit review';
      }
    });
  }
})();
