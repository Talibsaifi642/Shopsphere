// public/js/auth.js
(function () {
  const mode = document.currentScript.dataset.mode; // 'login' | 'register'
  const errorBox = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');

  function nextUrl() {
    const next = new URLSearchParams(location.search).get('next');
    return next ? decodeURIComponent(next) : '/index.html';
  }

  // If already logged in, just bounce forward.
  if (Store.isLoggedIn()) {
    location.href = nextUrl();
    return;
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add('visible');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    errorBox.classList.remove('visible');
    submitBtn.disabled = true;
    submitBtn.textContent = mode === 'login' ? 'Logging in…' : 'Creating account…';

    try {
      let payload;
      if (mode === 'register') {
        payload = {
          name: document.getElementById('name').value.trim(),
          email: document.getElementById('email').value.trim(),
          password: document.getElementById('password').value,
        };
      } else {
        payload = {
          email: document.getElementById('email').value.trim(),
          password: document.getElementById('password').value,
        };
      }

      const { token, user } = await Store.api(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      Store.setSession(token, user);
      Store.toast(mode === 'login' ? `Welcome back, ${user.name.split(' ')[0]}.` : `Welcome, ${user.name.split(' ')[0]}.`);
      location.href = nextUrl();
    } catch (err) {
      showError(err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = mode === 'login' ? 'Log in' : 'Sign up';
    }
  }

  const form = document.getElementById(mode === 'login' ? 'login-form' : 'register-form');
  form.addEventListener('submit', handleSubmit);
})();
