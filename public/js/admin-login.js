const passwordInput = document.getElementById('login-password');
const passwordToggle = document.querySelector('.sinades-password-toggle');
const passwordIcon = document.querySelector('.sinades-password-icon');
const openEyeIcon = document.querySelector('.sinades-password-eye-open');

passwordToggle?.addEventListener('click', () => {
  if (!passwordInput) return;
  const showPassword = passwordInput.type === 'password';
  passwordInput.type = showPassword ? 'text' : 'password';
  passwordToggle.setAttribute('aria-pressed', showPassword ? 'true' : 'false');
  passwordToggle.setAttribute('aria-label', showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  if (passwordIcon) {
    passwordIcon.hidden = !showPassword;
    passwordIcon.style.display = showPassword ? 'block' : 'none';
  }
  if (openEyeIcon) {
    openEyeIcon.hidden = showPassword;
    openEyeIcon.style.display = showPassword ? 'none' : 'block';
  }
});
