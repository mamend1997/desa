const accountModal = document.getElementById('settings-account-modal');
const roleModal = document.getElementById('settings-role-modal');

function setModal(modal, open) {
  if (!modal) return;
  modal.hidden = !open;
  document.body.style.overflow = open ? 'hidden' : '';
}

document.getElementById('settings-new-account')?.addEventListener('click', () => {
  document.getElementById('settings-account-modal-title').textContent = 'Tambah Akun';
  document.getElementById('settings-account-id').value = '0';
  document.getElementById('settings-display-name').value = '';
  document.getElementById('settings-username').value = '';
  document.getElementById('settings-email').value = '';
  document.getElementById('settings-password').value = '';
  document.getElementById('settings-password-help').textContent = '(wajib untuk akun baru)';
  document.getElementById('settings-avatar-preview').src = '/panyingkiran-logo.png';
  setModal(accountModal, true);
});

document.querySelectorAll('.settings-edit-account').forEach(button => {
  button.addEventListener('click', () => {
    document.getElementById('settings-account-modal-title').textContent = 'Edit Akun';
    document.getElementById('settings-account-id').value = button.dataset.accountId || '0';
    document.getElementById('settings-display-name').value = button.dataset.displayName || '';
    document.getElementById('settings-username').value = button.dataset.username || '';
    document.getElementById('settings-email').value = button.dataset.email || '';
    document.getElementById('settings-role-key').value = button.dataset.roleKey || 'operator';
    document.getElementById('settings-is-active').value = button.dataset.isActive || 'on';
    document.getElementById('settings-password').value = '';
    document.getElementById('settings-password-help').textContent = '(kosongkan jika tidak diganti)';
    setModal(accountModal, true);
  });
});

document.querySelectorAll('[data-close-account]').forEach(button => {
  button.addEventListener('click', () => setModal(accountModal, false));
});
document.querySelectorAll('[data-close-role]').forEach(button => {
  button.addEventListener('click', () => setModal(roleModal, false));
});

document.getElementById('settings-new-role')?.addEventListener('click', () => setModal(roleModal, true));

const accountAvatarInput = document.querySelector('#settings-account-modal input[name="avatar"]');
const accountAvatarPreview = document.getElementById('settings-avatar-preview');
accountAvatarInput?.addEventListener('change', () => {
  const file = accountAvatarInput.files?.[0];
  if (!file || !accountAvatarPreview) return;
  const reader = new FileReader();
  reader.onload = event => { accountAvatarPreview.src = String(event.target?.result || accountAvatarPreview.src); };
  reader.readAsDataURL(file);
});

const settingsLogoutModal = document.getElementById('settings-logout-modal');
function setSettingsLogout(open) {
  if (!settingsLogoutModal) return;
  settingsLogoutModal.hidden = !open;
  document.body.style.overflow = open ? 'hidden' : '';
}
document.getElementById('settings-open-logout')?.addEventListener('click', () => setSettingsLogout(true));
document.querySelectorAll('#settings-logout-modal [data-close-settings-logout]:not(.settings-modal-backdrop)').forEach(button => {
  button.addEventListener('click', () => setSettingsLogout(false));
});
document.querySelector('#settings-logout-modal .settings-modal-backdrop')?.addEventListener('click', () => setSettingsLogout(false));

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  setModal(accountModal, false);
  setModal(roleModal, false);
  setSettingsLogout(false);
});
