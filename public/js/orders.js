
(async function () {
  const wrap = document.getElementById('orders-wrap');

  if (!Store.requireLogin('/orders.html')) return;

  function canCancelOrder(order) {
    return (
      order.status === 'pending' ||
      (
        order.status === 'paid' &&
        (order.payment_status || 'pending') === 'pending'
      )
    );
  }

  function orderCard(order) {
    const canCancel = canCancelOrder(order);
    const displayStatus = canCancel ? 'pending' : order.status;

    return `
      <div class="receipt order-card">
        <div class="receipt-head">
          <div>
            <h2>Order #${order.id}</h2>
            <div class="order-id">
              ${new Date(order.created_at + ' UTC').toLocaleString()}
            </div>
          </div>
          <span class="status-badge">
            ${Store.escapeHtml(
              displayStatus.charAt(0).toUpperCase() +
              displayStatus.slice(1)
            )}
          </span>
        </div>

        ${order.items.map(item => `
          <div class="receipt-line">
            <div class="info">
              <div class="name">${Store.escapeHtml(item.product_name)}</div>
              <div class="sub">
                ${Store.formatPrice(item.price)} &times; ${item.quantity}
              </div>
            </div>
            <div class="line-total">
              ${Store.formatPrice(item.price * item.quantity)}
            </div>
          </div>
        `).join('')}

        <div class="receipt-totals">
          <div class="row grand">
            <span>Total</span>
            <span>${Store.formatPrice(order.total)}</span>
          </div>
          <div class="row">
            <span>Payment</span>
            <span>Cash on Delivery</span>
          </div>
          <div class="row">
            <span>Payment Status</span>
            <span>${Store.escapeHtml(order.payment_status || 'pending')}</span>
          </div>
        </div>

        ${canCancel ? `
          <div style="padding:16px 0 4px;">
            <button type="button"
              class="btn btn-primary cancel-order-btn"
              data-order-id="${order.id}"
              style="background:#b42318;border-color:#b42318;">
              Cancel Order
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }

  async function loadOrders() {
    wrap.innerHTML = '<p class="loading-note">Loading orders...</p>';

    try {
      const response = await Store.api('/orders');
      const orders = response.orders || [];

      if (!orders.length) {
        wrap.innerHTML = `
          <div class="empty-state">
            <h2>You haven't placed an order.</h2>
            <a class="btn btn-primary" href="/index.html">Browse products</a>
          </div>`;
        return;
      }

      wrap.innerHTML = orders.map(orderCard).join('');
    } catch (err) {
      wrap.innerHTML = `
        <div class="empty-state">
          <h2>Could not load orders.</h2>
          <p>${Store.escapeHtml(err.message)}</p>
        </div>`;
    }
  }

  wrap.addEventListener('click', async event => {
    const button = event.target.closest('.cancel-order-btn');
    if (!button) return;

    const orderId = button.dataset.orderId;

    if (!confirm(`Are you sure you want to cancel Order #${orderId}?`)) {
      return;
    }

    button.disabled = true;
    button.textContent = 'Cancelling...';

    try {
      const result = await Store.api(`/orders/${orderId}/cancel`, {
        method: 'POST'
      });

      alert(result.message || 'Order cancelled successfully.');
      await loadOrders();
    } catch (err) {
      alert(err.message || 'Could not cancel order.');
      button.disabled = false;
      button.textContent = 'Cancel Order';
    }
  });

  await loadOrders();
})();
