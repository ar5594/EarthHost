const form = document.getElementById('loginForm');
const password = document.getElementById('password');
const error = document.getElementById('loginError');
const button = document.getElementById('loginBtn');
const buttonLabel = button.querySelector('span');
const t = (key, params) => window.HostI18n.t(key, params);

function showError(message, key) {
  error.textContent = message;
  error.dataset.i18nKey = key || '';
  error.hidden = false;
}

function loginError(key) {
  const failure = new Error(t(key));
  failure.i18nKey = key;
  return failure;
}

window.HostI18n.onChange(() => {
  if (!error.hidden && error.dataset.i18nKey) {
    error.textContent = t(error.dataset.i18nKey);
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  error.hidden = true;
  button.disabled = true;
  buttonLabel.textContent = t('login.submitting');

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: password.value })
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401) throw loginError('login.wrongPassword');
      if (response.status === 429) throw loginError('login.tooMany');
      throw loginError('error.loginFailed');
    }

    window.location.replace(data.redirect || '/');
  } catch (err) {
    showError(err.message || t('error.unexpected'), err.i18nKey);
    password.select();
  } finally {
    button.disabled = false;
    buttonLabel.textContent = t('login.submit');
  }
});
