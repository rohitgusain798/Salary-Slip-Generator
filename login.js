const form = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const corporationSelect = document.getElementById('corporation');
const loginButton = document.getElementById('loginButton');
const statusBox = document.getElementById('formStatus');

function clearErrors() {
  document.querySelectorAll('.error-message').forEach((item) => {
    item.textContent = '';
  });
}

function showStatus(message, type = 'success') {
  statusBox.textContent = message;
  statusBox.classList.remove('error');
  if (type === 'error') {
    statusBox.classList.add('error');
  }
}

function validateForm() {
  clearErrors();
  let isValid = true;

  if (!usernameInput.value.trim()) {
    document.getElementById('usernameError').textContent = 'Employee ID or username is required.';
    isValid = false;
  }

  if (!passwordInput.value.trim()) {
    document.getElementById('passwordError').textContent = 'Password is required.';
    isValid = false;
  }

  if (!corporationSelect.value) {
    document.getElementById('corporationError').textContent = 'Please select your corporation.';
    isValid = false;
  }

  if (passwordInput.value.trim().length < 6) {
    document.getElementById('passwordError').textContent = 'Password must be at least 6 characters.';
    isValid = false;
  }

  return isValid;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  if (!validateForm()) {
    showStatus('Please complete all required fields.', 'error');
    return;
  }

  loginButton.classList.add('is-loading');
  loginButton.disabled = true;
  showStatus('Signing you in...');

  setTimeout(() => {
    loginButton.classList.remove('is-loading');
    loginButton.disabled = false;
    showStatus(`Welcome, ${usernameInput.value.trim()}! Redirecting to your dashboard...`);
  }, 1500);
});
