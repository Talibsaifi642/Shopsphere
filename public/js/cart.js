// public/js/cart.js
(async function () {
  const wrap = document.getElementById('cart-wrap');
  let appliedCoupon = null;

  async function loadCartWithProducts() {
    const cartItems = Store.getCart();
    if (cartItems.length === 0) return [];

    const results = await Promise.all(
      cartItems.map(async (item) => {
        try {
          const { product } = await Store.api(`/products/${item.productId}`);
          return { ...item, product };
        } catch {
          return null; // product was removed/deleted server-side
        }
      })
    );

    const valid = results.filter(Boolean);
    if (valid.length !== cartItems.length) {
      // Drop any cart entries whose product no longer exists.
      Store.setCart(valid.map(({ productId, quantity }) => ({ productId, quantity })));
    }
    return valid;
  }

  function renderEmpty() {
    wrap.innerHTML = `
      <div class="empty-state">
        <span class="eyebrow">Nothing here yet</span>
        <h2>Your cart is empty.</h2>
        <p>Browse the catalog and add something you'll actually use.</p>
        <a class="btn btn-primary" href="/index.html">Browse products</a>
      </div>`;
  }

  function render(items) {
    if (items.length === 0) return renderEmpty();

    const prevName = document.getElementById('shipping-name')?.value || '';
    const prevAddress = document.getElementById('shipping-address')?.value || '';

    const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
    let discountAmount = 0;
    if (appliedCoupon) {
      if (appliedCoupon.discount_type === 'percent') {
        discountAmount = subtotal * (appliedCoupon.discount_value / 100);
      } else if (appliedCoupon.discount_type === 'flat') {
        discountAmount = Math.min(subtotal, appliedCoupon.discount_value);
      }
    }
    const finalTotal = Math.max(0, subtotal - discountAmount);

    wrap.innerHTML = `
      <div class="receipt">
        <div class="receipt-head"><h2>Order summary</h2><span class="eyebrow">${items.length} item${items.length > 1 ? 's' : ''}</span></div>
        ${items.map((i) => `
          <div class="receipt-line" data-line="${i.productId}">
            <div class="thumb"><img src="${i.product.image}" alt=""></div>
            <div class="info">
              <div class="name"><a href="/product.html?id=${i.productId}">${Store.escapeHtml(i.product.name)}</a></div>
              <div class="sub">${Store.formatPrice(i.product.price)} each</div>
              <div style="margin-top:8px; display:flex; align-items:center; gap:10px;">
                <div class="qty-stepper">
                  <button type="button" data-minus="${i.productId}" aria-label="Decrease quantity">&minus;</button>
                  <input type="number" min="1" max="${i.product.stock}" value="${i.quantity}" data-qty="${i.productId}" inputmode="numeric">
                  <button type="button" data-plus="${i.productId}" aria-label="Increase quantity">&plus;</button>
                </div>
                <button type="button" class="btn btn-danger-ghost btn-sm" data-remove="${i.productId}">Remove</button>
              </div>
            </div>
            <div class="line-total">${Store.formatPrice(i.product.price * i.quantity)}</div>
          </div>
        `).join('')}

        <div style="padding: 24px 24px 12px; border-bottom: 1px solid var(--line);">
          <h3 style="font-size: 15px; margin-bottom: 12px; font-family: var(--font-display);">Promo Code</h3>
          <div class="coupon-row">
            <input type="text" id="coupon-code-input" placeholder="e.g. SAVE10" value="${appliedCoupon ? appliedCoupon.code : ''}">
            <button type="button" class="btn btn-secondary btn-sm" id="apply-coupon-btn">Apply</button>
          </div>
          <div id="coupon-status-msg" class="coupon-status ${appliedCoupon ? 'success' : ''}">${appliedCoupon ? 'Coupon applied successfully!' : ''}</div>
        </div>

        <div class="receipt-totals">
          <div class="row"><span>Subtotal</span><span>${Store.formatPrice(subtotal)}</span></div>
          ${appliedCoupon ? `<div class="row"><span>Discount (${appliedCoupon.code})</span><span>-${Store.formatPrice(discountAmount)}</span></div>` : ''}
          <div class="row"><span>Shipping</span><span>Free</span></div>
          <div class="row grand"><span>Total</span><span>${Store.formatPrice(finalTotal)}</span></div>
        </div>
        <div class="checkout-panel">
          <h3>Shipping details</h3>
          <div id="checkout-error" class="form-error"></div>
          <form id="checkout-form">
            <div class="field">
              <label for="shipping-name">Full name</label>
              <input id="shipping-name" required value="${Store.escapeHtml(prevName)}">
            </div>
            <div class="field">
              <label for="shipping-address">Shipping address</label>
              <textarea id="shipping-address" required placeholder="Street, city, postal code">${Store.escapeHtml(prevAddress)}</textarea>
            </div>
            <button class="btn btn-primary btn-block" type="submit" id="place-order-btn">Place order — ${Store.formatPrice(finalTotal)}</button>
          </form>
        </div>
      </div>
    `;

    attachLineHandlers(items);
    attachCheckoutHandler(items);
    attachCouponHandler(items);
  }

  function attachLineHandlers(items) {
    wrap.querySelectorAll('[data-minus]').forEach((btn) => {
      btn.addEventListener('click', () => adjust(Number(btn.dataset.minus), -1, items));
    });
    wrap.querySelectorAll('[data-plus]').forEach((btn) => {
      btn.addEventListener('click', () => adjust(Number(btn.dataset.plus), 1, items));
    });
    wrap.querySelectorAll('[data-qty]').forEach((input) => {
      input.addEventListener('change', () => {
        const pid = Number(input.dataset.qty);
        const item = items.find((i) => i.productId === pid);
        let v = Math.max(1, Math.min(item.product.stock, Number(input.value) || 1));
        Store.updateCartQuantity(pid, v);
        refresh();
      });
    });
    wrap.querySelectorAll('[data-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.removeFromCart(Number(btn.dataset.remove));
        Store.toast('Removed from cart.');
        refresh();
      });
    });
  }

  function adjust(productId, delta, items) {
    const item = items.find((i) => i.productId === productId);
    const next = Math.max(1, Math.min(item.product.stock, item.quantity + delta));
    Store.updateCartQuantity(productId, next);
    refresh();
  }

  function attachCheckoutHandler(items) {
    const form = document.getElementById('checkout-form');
    const errorBox = document.getElementById('checkout-error');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!Store.isLoggedIn()) {
        Store.toast('Please log in to place an order.');
        location.href = `/login.html?next=${encodeURIComponent('/cart.html')}`;
        return;
      }

      const shippingName = document.getElementById('shipping-name').value.trim();
      const shippingAddress = document.getElementById('shipping-address').value.trim();
      const btn = document.getElementById('place-order-btn');

      errorBox.classList.remove('visible');
      btn.disabled = true;
      btn.textContent = 'Placing order…';

      const couponCode = appliedCoupon ? appliedCoupon.code : null;

      try {
        await Store.api('/orders', {
          method: 'POST',
          body: JSON.stringify({
            items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
            shippingName,
            shippingAddress,
            couponCode,
          }),
        });
        Store.clearCart();
        Store.toast('Order placed!');
        location.href = '/orders.html';
      } catch (err) {
        errorBox.textContent = err.message;
        errorBox.classList.add('visible');
        btn.disabled = false;
        btn.textContent = 'Place order';
      }
    });
  }

  function attachCouponHandler(items) {
    const btnApply = document.getElementById('apply-coupon-btn');
    const inputCoupon = document.getElementById('coupon-code-input');
    const statusMsg = document.getElementById('coupon-status-msg');

    if (btnApply) {
      btnApply.addEventListener('click', async () => {
        const code = inputCoupon.value.trim();
        if (!code) {
          statusMsg.textContent = 'Please enter a code.';
          statusMsg.className = 'coupon-status error';
          return;
        }
        btnApply.disabled = true;
        btnApply.textContent = 'Applying...';
        try {
          const res = await Store.api('/coupons/apply', {
            method: 'POST',
            body: JSON.stringify({ code })
          });
          appliedCoupon = res;
          Store.toast('Coupon applied!');
          render(items);
        } catch (err) {
          statusMsg.textContent = err.message;
          statusMsg.className = 'coupon-status error';
          btnApply.disabled = false;
          btnApply.textContent = 'Apply';
        }
      });
    }
  }

  async function refresh() {
    wrap.innerHTML = '<p class="loading-note">Updating your cart…</p>';
    const items = await loadCartWithProducts();
    render(items);
  }

  await refresh();
})();
