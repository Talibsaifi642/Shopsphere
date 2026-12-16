
// public/js/app.js
// Shared utilities for ShopSphere

const Store = (() => {
  const TOKEN_KEY = 'store_token';
  const USER_KEY = 'store_user';
  const CART_KEY = 'store_cart';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  function isLoggedIn() {
    return !!getToken();
  }

  function isAdmin() {
    const user = getUser();
    return !!user && (
      user.is_admin === true ||
      Number(user.is_admin) === 1
    );
  }

  function getCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function setCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadge();
  }

  function cartCount() {
    return getCart().reduce(
      (sum, item) => sum + Number(item.quantity || 0), 0
    );
  }

  function addToCart(productId, quantity = 1) {
    const cart = getCart();
    const existing = cart.find(
      item => item.productId === productId
    );

    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.push({ productId, quantity });
    }

    setCart(cart);
  }

  function updateCartQuantity(productId, quantity) {
    let cart = getCart();

    if (quantity <= 0) {
      cart = cart.filter(
        item => item.productId !== productId
      );
    } else {
      const item = cart.find(
        item => item.productId === productId
      );

      if (item) item.quantity = quantity;
    }

    setCart(cart);
  }

  function removeFromCart(productId) {
    setCart(
      getCart().filter(item => item.productId !== productId)
    );
  }

  function clearCart() {
    setCart([]);
  }

  async function api(path, options = {}) {
    const headers = Object.assign(
      { 'Content-Type': 'application/json' },
      options.headers || {}
    );

    const token = getToken();

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`/api${path}`, {
      ...options,
      headers
    });

    let data = null;

    try {
      data = await res.json();
    } catch (_) {}

    if (!res.ok) {
      throw new Error(
        (data && data.error) || `Request failed (${res.status})`
      );
    }

    return data;
  }

  function updateCartBadge() {
    document.querySelectorAll('[data-cart-count]').forEach(el => {
      el.textContent = cartCount();
      el.classList.remove('pop-anim');
      void el.offsetWidth;
      el.classList.add('pop-anim');
    });
  }

  function renderNav() {
    const user = getUser();
    const slot = document.getElementById('nav-auth-slot');

    if (!slot) return;

    if (user) {
      const adminLink = isAdmin()
        ? '<a href="/admin.html">Admin Panel</a>'
        : '';

      const firstName = escapeHtml(
        (user.name || 'User').split(' ')[0]
      );

      slot.innerHTML = `
        <span style="color: var(--ink-soft)">
          Hi, ${firstName}
        </span>
        ${adminLink}
        <a href="/wishlist.html">Wishlist</a>
        <a href="/orders.html">Orders</a>
        <a href="/about.html">About Us</a>
        <a href="#" id="logout-link">Log out</a>
      `;

      document.getElementById('logout-link')
        .addEventListener('click', event => {
          event.preventDefault();

          clearSession();
          toast('Logged out.');
          renderNav();

          if (
            location.pathname.includes('orders.html') ||
            location.pathname.includes('admin.html') ||
            location.pathname.includes('wishlist.html')
          ) {
            location.href = '/index.html';
          }
        });
    } else {
      slot.innerHTML = `
        <a href="/about.html">About Us</a>
        <a href="/login.html">Log in</a>
        <a href="/register.html">Sign up</a>
      `;
    }

    updateCartBadge();
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }

  function formatPrice(n) {
    return `$${Number(n).toFixed(2)}`;
  }

  let toastTimer = null;

  function toast(message) {
    let el = document.getElementById('toast');

    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      document.body.appendChild(el);
    }

    el.textContent = message;
    el.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 2400);
  }

  function requireLogin(returnTo) {
    if (!isLoggedIn()) {
      const next = encodeURIComponent(
        returnTo || location.pathname
      );

      location.href = `/login.html?next=${next}`;
      return false;
    }

    return true;
  }

  async function toggleWishlist(productId) {
    if (!isLoggedIn()) {
      toast('Please log in to add items to your wishlist.');
      return false;
    }

    try {
      const res = await api('/wishlist', {
        method: 'POST',
        body: JSON.stringify({ productId })
      });

      toast(res.message);
      return res.status;
    } catch (err) {
      toast(err.message);
      return null;
    }
  }

  return {
    getToken,
    getUser,
    setSession,
    clearSession,
    isLoggedIn,
    isAdmin,
    getCart,
    setCart,
    cartCount,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    api,
    renderNav,
    escapeHtml,
    formatPrice,
    toast,
    requireLogin,
    toggleWishlist
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  Store.renderNav();

  // Feedback Drawer
  const feedbackHtml = `
    <button class="floating-feedback-btn" id="open-feedback">
      Feedback
    </button>

    <div class="drawer-overlay" id="feedback-overlay"></div>

    <div class="feedback-drawer" id="feedback-drawer">
      <div class="feedback-drawer-head">
        <h2>Send Feedback</h2>
        <button class="feedback-drawer-close" id="close-feedback">
          &times;
        </button>
      </div>

      <div class="feedback-drawer-body">
        <form id="feedback-form" class="field">
          <label for="feedback-text">What's on your mind?</label>
          <textarea
            id="feedback-text"
            placeholder="Tell us how we can improve..."
            required
          ></textarea>
          <button type="submit" class="btn btn-primary btn-block">
            Submit
          </button>
        </form>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', feedbackHtml);

  const btnOpen = document.getElementById('open-feedback');
  const btnClose = document.getElementById('close-feedback');
  const overlay = document.getElementById('feedback-overlay');
  const drawer = document.getElementById('feedback-drawer');
  const feedbackForm = document.getElementById('feedback-form');

  function openDrawer() {
    overlay.classList.add('open');
    drawer.classList.add('open');
  }

  function closeDrawer() {
    overlay.classList.remove('open');
    drawer.classList.remove('open');
  }

  btnOpen.addEventListener('click', openDrawer);
  btnClose.addEventListener('click', closeDrawer);
  overlay.addEventListener('click', closeDrawer);

  feedbackForm.addEventListener('submit', event => {
    event.preventDefault();
    closeDrawer();
    Store.toast('Thanks for your feedback!');
    feedbackForm.reset();
  });

  // Chat Widget
  const chatHtml = `
    <button class="floating-chat-btn" id="open-chat">
      Chat with AI
    </button>

    <div class="chat-widget" id="chat-widget">
      <div class="chat-head">
        <h3>Store Assistant</h3>
        <button class="chat-close" id="close-chat">
          &times;
        </button>
      </div>

      <div class="chat-body" id="chat-body">
        <div class="chat-msg bot">
          Hi there! I'm the AI store assistant.
          How can I help you today?
        </div>
      </div>

      <div class="chat-foot">
        <form class="chat-form" id="chat-form-ui">
          <input
            type="text"
            id="chat-input"
            placeholder="Type a message..."
            required
            autocomplete="off"
          >
          <button type="submit">Send</button>
        </form>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', chatHtml);

  const btnOpenChat = document.getElementById('open-chat');
  const btnCloseChat = document.getElementById('close-chat');
  const chatWidget = document.getElementById('chat-widget');
  const chatForm = document.getElementById('chat-form-ui');
  const chatInput = document.getElementById('chat-input');
  const chatBody = document.getElementById('chat-body');

  btnOpenChat.addEventListener('click', () => {
    chatWidget.classList.add('open');
  });

  btnCloseChat.addEventListener('click', () => {
    chatWidget.classList.remove('open');
  });

  function addMsg(message, sender) {
    const div = document.createElement('div');
    div.className = `chat-msg ${sender}`;
    div.textContent = message;
    chatBody.appendChild(div);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  chatForm.addEventListener('submit', async event => {
    event.preventDefault();

    const message = chatInput.value.trim();
    if (!message) return;

    addMsg(message, 'user');
    chatInput.value = '';

    const typing = document.createElement('div');
    typing.className = 'chat-msg bot typing';
    typing.textContent = '...';

    chatBody.appendChild(typing);
    chatBody.scrollTop = chatBody.scrollHeight;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message })
      });

      const data = await res.json();

      typing.remove();

      addMsg(
        data.response || 'Sorry, I encountered an error.',
        'bot'
      );
    } catch (err) {
      typing.remove();
      addMsg('Network error. Please try again later.', 'bot');
    }
  });
});
