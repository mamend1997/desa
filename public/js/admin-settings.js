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

const headerForm = document.querySelector('.print-header-designer-form');
const headerLines = document.getElementById('tax-header-lines');
if (headerForm && headerLines) {
  const previewLines = document.getElementById('tax-header-preview-lines');
  const previewLogo = document.getElementById('tax-header-preview-logo');
  const logoPathInput = document.getElementById('tax-header-logo-path');
  const logoFileInput = document.getElementById('tax-header-logo-input');
  const borderSelect = headerForm.querySelector('[data-header-border-style]');
  const borderPreview = document.getElementById('tax-header-preview-border');
  const designInput = document.getElementById('tax-print-header-design');
  const addLineButton = headerForm.querySelector('[data-add-header-line]');
  let previewLogoUrl = '';

  const getDesignLines = () => [...headerLines.querySelectorAll('[data-header-line]')].map(line => ({
    text: line.querySelector('[data-line-text]').value.trim(),
    fontSize: Math.min(72, Math.max(8, Number(line.querySelector('[data-line-size]').value) || 12)),
    bold: line.querySelector('[data-line-bold]').checked,
    italic: line.querySelector('[data-line-italic]').checked
  }));

  const refreshHeaderPreview = () => {
    const lines = [...headerLines.querySelectorAll('[data-header-line]')];
    lines.forEach((line, index) => {
      line.querySelector('[data-line-number]').textContent = String(index + 1);
      line.querySelector('[data-remove-header-line]').disabled = lines.length <= 1;
    });
    addLineButton.disabled = lines.length >= 20;
    previewLines.replaceChildren();
    getDesignLines().forEach(line => {
      if (!line.text) return;
      const text = document.createElement('p');
      text.textContent = line.text;
      text.style.fontSize = `${line.fontSize}pt`;
      text.style.fontWeight = line.bold ? '700' : '400';
      text.style.fontStyle = line.italic ? 'italic' : 'normal';
      previewLines.append(text);
    });
    borderPreview.className = `tax-header-preview-border tax-header-border--${borderSelect.value}`;
  };

  headerLines.addEventListener('input', refreshHeaderPreview);
  headerLines.addEventListener('change', refreshHeaderPreview);
  borderSelect.addEventListener('change', refreshHeaderPreview);
  addLineButton.addEventListener('click', () => {
    if (headerLines.querySelectorAll('[data-header-line]').length >= 20) return;
    const line = document.createElement('fieldset');
    line.className = 'tax-header-line';
    line.dataset.headerLine = '';
    line.innerHTML = '<legend>Baris <span data-line-number></span></legend><label class="tax-header-line-text">Teks<input type="text" data-line-text maxlength="255" placeholder="Teks kop"></label><label class="tax-header-line-size">Ukuran (pt)<input type="number" data-line-size min="8" max="72" step="1" value="12"></label><label class="tax-header-line-toggle"><input type="checkbox" data-line-bold>Tebal</label><label class="tax-header-line-toggle"><input type="checkbox" data-line-italic>Miring</label><button class="tax-icon-button danger" type="button" data-remove-header-line aria-label="Hapus baris" title="Hapus baris"><i class="fas fa-trash" aria-hidden="true"></i></button>';
    headerLines.append(line);
    refreshHeaderPreview();
    line.querySelector('[data-line-text]').focus();
  });
  headerLines.addEventListener('click', event => {
    if (!event.target.closest('[data-remove-header-line]')) return;
    const line = event.target.closest('[data-header-line]');
    if (line && headerLines.querySelectorAll('[data-header-line]').length > 1) {
      line.remove();
      refreshHeaderPreview();
    }
  });
  logoFileInput.addEventListener('change', () => {
    const file = logoFileInput.files?.[0];
    if (!file) return;
    if (previewLogoUrl) URL.revokeObjectURL(previewLogoUrl);
    previewLogoUrl = URL.createObjectURL(file);
    previewLogo.src = previewLogoUrl;
  });
  headerForm.addEventListener('submit', () => {
    designInput.value = JSON.stringify({
      logoPath: logoPathInput.value,
      borderStyle: borderSelect.value,
      lines: getDesignLines()
    });
  });
  refreshHeaderPreview();
}

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  setModal(accountModal, false);
  setModal(roleModal, false);
  setSettingsLogout(false);
});
