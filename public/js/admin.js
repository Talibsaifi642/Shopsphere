// public/js/admin.js
(async function () {
  // Verify user is an admin
  const user = Store.getUser();
  if (!user || user.is_admin !== 1) {
    location.href = '/index.html';
    return;
  }

  // Element Cache
  const tabOrders = document.querySelector('[data-tab="orders"]');
  const tabProducts = document.querySelector('[data-tab="products"]');
  const secOrders = document.getElementById('sec-orders');
  const secProducts = document.getElementById('sec-products');

  const ordersTableBody = document.getElementById('orders-table-body');
  const productsTableBody = document.getElementById('products-table-body');

  const metricSales = document.getElementById('metric-sales');
  const metricOrders = document.getElementById('metric-orders');
  const metricUsers = document.getElementById('metric-users');
  const metricStock = document.getElementById('metric-stock');

  // Modal elements
  const modalOverlay = document.getElementById('product-modal-overlay');
  const modalForm = document.getElementById('product-form');
  const modalTitle = document.getElementById('modal-title');
  const modalError = document.getElementById('modal-error');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnAddProduct = document.getElementById('btn-add-product');

  // Modal form inputs
  const formProductId = document.getElementById('form-product-id');
  const formProductName = document.getElementById('form-product-name');
  const formProductDescription = document.getElementById('form-product-description');
  const formProductPrice = document.getElementById('form-product-price');
  const formProductStock = document.getElementById('form-product-stock');
  const formProductCategory = document.getElementById('form-product-category');
  const formProductImage = document.getElementById('form-product-image');

  let allProducts = [];
  let allOrders = [];

  // Tab switching
  const tabs = document.querySelectorAll('.dashboard-tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');

      const target = tab.dataset.tab;
      if (target === 'orders') {
        secOrders.classList.add('active');
        secProducts.classList.remove('active');
      } else {
        secProducts.classList.add('active');
        secOrders.classList.remove('active');
      }
    });
  });

  // Modal open/close actions
  function openModal(titleText = 'Add New Product', product = null) {
    modalTitle.textContent = titleText;
    modalError.textContent = '';
    modalError.classList.remove('visible');

    if (product) {
      formProductId.value = product.id;
      formProductName.value = product.name;
      formProductDescription.value = product.description || '';
      formProductPrice.value = product.price;
      formProductStock.value = product.stock;
      formProductCategory.value = product.category;
      formProductImage.value = product.image || '';
    } else {
      formProductId.value = '';
      modalForm.reset();
    }
    modalOverlay.classList.add('open');
  }

  function closeModal() {
    modalOverlay.classList.remove('open');
    modalForm.reset();
    modalError.textContent = '';
    modalError.classList.remove('visible');
  }

  btnAddProduct.addEventListener('click', () => openModal('Add New Product'));
  btnCloseModal.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  // Form submit (Add or Edit)
  modalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    modalError.textContent = '';
    modalError.classList.remove('visible');

    const productId = formProductId.value;
    const payload = {
      name: formProductName.value.trim(),
      description: formProductDescription.value.trim(),
      price: parseFloat(formProductPrice.value),
      stock: parseInt(formProductStock.value, 10),
      category: formProductCategory.value.trim(),
      image: formProductImage.value.trim() || undefined
    };

    try {
      if (productId) {
        // Edit product
        const res = await Store.api(`/admin/products/${productId}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        Store.toast(res.message || 'Product updated successfully.');
      } else {
        // Add product
        const res = await Store.api('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        Store.toast(res.message || 'Product added successfully.');
      }
      closeModal();
      await loadDashboard();
    } catch (err) {
      modalError.textContent = err.message || 'Failed to save product details.';
      modalError.classList.add('visible');
    }
  });

  // Format Helper
  function formatDate(dateStr) {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString(undefined, { dateStyle: 'medium' }) + ' ' + d.toLocaleTimeString(undefined, { timeStyle: 'short' });
    } catch {
      return dateStr;
    }
  }

  // Calculation and Render of Metrics
  function renderMetrics() {
    const revenue = allOrders.reduce((sum, o) => sum + o.total, 0);
    const uniqueUsers = new Set(allOrders.map((o) => o.user_id)).size;
    const lowStockCount = allProducts.filter((p) => p.stock <= 5).length;

    metricSales.textContent = Store.formatPrice(revenue);
    metricOrders.textContent = allOrders.length;
    metricUsers.textContent = uniqueUsers;
    metricStock.textContent = lowStockCount;

    // highlight low stock metric visually if > 0
    if (lowStockCount > 0) {
      metricStock.style.color = 'var(--danger)';
    } else {
      metricStock.style.color = 'var(--ink)';
    }
  }

  // Render Orders Log
  function renderOrders() {
    if (allOrders.length === 0) {
      ordersTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color: var(--ink-soft); padding: 40px 0;">No orders found in the system.</td></tr>`;
      return;
    }

    ordersTableBody.innerHTML = allOrders.map((order) => {
      const itemsText = order.items
        ? order.items.map((i) => `${Store.escapeHtml(i.product_name)} (${i.quantity})`).join(', ')
        : 'No items';

      return `
        <tr>
          <td><span style="font-family: var(--font-mono); font-weight: 500;">#${order.id}</span></td>
          <td>
            <div style="font-weight: 600;">${Store.escapeHtml(order.user_name)}</div>
            <div style="font-size: 13px; color: var(--ink-soft);">${Store.escapeHtml(order.user_email)}</div>
          </td>
          <td><span style="font-size: 14px;">${formatDate(order.created_at)}</span></td>
          <td>
            <div style="font-size: 14px;">${Store.escapeHtml(order.shipping_name)}</div>
            <div style="font-size: 13px; color: var(--ink-soft);">${Store.escapeHtml(order.shipping_address)}</div>
          </td>
          <td style="max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${Store.escapeHtml(itemsText)}">
            <span style="font-size: 14px;">${Store.escapeHtml(itemsText)}</span>
          </td>
          <td><span style="font-family: var(--font-mono); font-weight: 600; color: var(--accent);">${Store.formatPrice(order.total)}</span></td>
          <td>
            <select class="order-status-select" data-id="${order.id}" style="font-size:13px; font-weight:500;">
              <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pending</option>
              <option value="paid" ${order.status === 'paid' ? 'selected' : ''}>Paid</option>
              <option value="shipped" ${order.status === 'shipped' ? 'selected' : ''}>Shipped</option>
              <option value="delivered" ${order.status === 'delivered' ? 'selected' : ''}>Delivered</option>
            </select>
          </td>
        </tr>
      `;
    }).join('');

    // Attach status dropdown change listeners
    ordersTableBody.querySelectorAll('.order-status-select').forEach((select) => {
      select.addEventListener('change', async (e) => {
        const orderId = e.target.dataset.id;
        const newStatus = e.target.value;

        try {
          await Store.api(`/admin/orders/${orderId}`, {
            method: 'PUT',
            body: JSON.stringify({ status: newStatus })
          });
          Store.toast(`Order #${orderId} set to ${newStatus}.`);
          await loadDashboard();
        } catch (err) {
          Store.toast(err.message || 'Failed to update order status.');
          await loadDashboard(); // refresh to reset selection
        }
      });
    });
  }

  // Render Product Catalog
  function renderProducts() {
    if (allProducts.length === 0) {
      productsTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color: var(--ink-soft); padding: 40px 0;">No products in catalog.</td></tr>`;
      return;
    }

    productsTableBody.innerHTML = allProducts.map((p) => {
      const stockClass = p.stock === 0 ? 'color: var(--danger); font-weight: 700;' : p.stock <= 5 ? 'color: #FBBF24; font-weight: 600;' : 'color: var(--success);';
      const stockText = p.stock === 0 ? 'Sold out' : `${p.stock} left`;

      return `
        <tr>
          <td><span style="font-family: var(--font-mono); font-size:13px;">${p.id}</span></td>
          <td>
            <div style="width: 44px; height: 44px; border-radius: 8px; overflow: hidden; border: 1px solid var(--line);">
              <img src="${p.image}" alt="${Store.escapeHtml(p.name)}" style="width: 100%; height: 100%; object-fit: cover;">
            </div>
          </td>
          <td><strong>${Store.escapeHtml(p.name)}</strong></td>
          <td><span class="eyebrow" style="font-size: 11px;">${Store.escapeHtml(p.category)}</span></td>
          <td><span style="font-family: var(--font-mono); font-weight: 500;">${Store.formatPrice(p.price)}</span></td>
          <td><span style="${stockClass} font-size: 14px;">${stockText}</span></td>
          <td>
            <div class="action-buttons">
              <button class="btn btn-sm btn-ghost btn-edit" data-id="${p.id}">Edit</button>
              <button class="btn btn-sm btn-danger-ghost btn-delete" data-id="${p.id}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Attach edit actions
    productsTableBody.querySelectorAll('.btn-edit').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pId = Number(btn.dataset.id);
        const product = allProducts.find((p) => p.id === pId);
        if (product) {
          openModal('Edit Product Details', product);
        }
      });
    });

    // Attach delete actions
    productsTableBody.querySelectorAll('.btn-delete').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pId = Number(btn.dataset.id);
        const product = allProducts.find((p) => p.id === pId);
        if (!product) return;

        if (confirm(`Are you sure you want to delete "${product.name}"?`)) {
          try {
            const res = await Store.api(`/admin/products/${pId}`, {
              method: 'DELETE'
            });
            Store.toast(res.message || 'Product removed successfully.');
            await loadDashboard();
          } catch (err) {
            Store.toast(err.message || 'Could not delete product.');
          }
        }
      });
    });
  }

  // Dashboard Loader
  async function loadDashboard() {
    try {
      const [ordersRes, productsRes] = await Promise.all([
        Store.api('/admin/orders'),
        Store.api('/products')
      ]);

      allOrders = ordersRes.orders || [];
      allProducts = productsRes.products || [];

      renderMetrics();
      renderOrders();
      renderProducts();
    } catch (err) {
      console.error('Admin dashboard load error:', err);
      Store.toast('Failed to load administrative dashboard.');
    }
  }

  await loadDashboard();
})();
