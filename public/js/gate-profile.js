const profileButton = document.querySelector('.gate-profile-square');
const profileMenu = document.getElementById('gate-profile-menu');
const profileModal = document.getElementById('gate-profile-modal');
const logoutModal = document.getElementById('gate-logout-modal');
const gateAvatar = document.querySelector('[data-gate-avatar]');
const gateAvatarFallback = document.querySelector('[data-gate-avatar-fallback]');

const showGateAvatarFallback = () => {
  if (gateAvatar) gateAvatar.hidden = true;
  gateAvatarFallback?.classList.add('is-visible');
};

gateAvatar?.addEventListener('error', showGateAvatarFallback, { once: true });
if (gateAvatar?.complete && gateAvatar.naturalWidth === 0) showGateAvatarFallback();

function setModal(modal, open) {
  if (!modal) return;
  modal.hidden = !open;
  document.body.style.overflow = open ? 'hidden' : '';
}

if (new URLSearchParams(window.location.search).get('profile') === 'edit') {
  setModal(profileModal, true);
  window.history.replaceState({}, '', window.location.pathname);
}

profileButton?.addEventListener('click', event => {
  event.stopPropagation();
  const open = profileMenu?.hidden;
  if (profileMenu) profileMenu.hidden = !open;
  profileButton.setAttribute('aria-expanded', open ? 'true' : 'false');
});

document.querySelector('[data-open-profile]')?.addEventListener('click', () => {
  if (profileMenu) profileMenu.hidden = true;
  profileButton?.setAttribute('aria-expanded', 'false');
  setModal(profileModal, true);
});

document.querySelector('[data-open-logout]')?.addEventListener('click', () => {
  if (profileMenu) profileMenu.hidden = true;
  profileButton?.setAttribute('aria-expanded', 'false');
  setModal(logoutModal, true);
});

document.querySelectorAll('#gate-profile-modal [data-close-profile]:not(.gate-modal-backdrop)').forEach(button => {
  button.addEventListener('click', () => setModal(profileModal, false));
});
document.querySelectorAll('#gate-logout-modal [data-close-logout]:not(.gate-modal-backdrop)').forEach(button => {
  button.addEventListener('click', () => setModal(logoutModal, false));
});

document.querySelectorAll('.gate-modal-backdrop').forEach(backdrop => {
  backdrop.addEventListener('click', () => {
    setModal(profileModal, false);
    setModal(logoutModal, false);
  });
});

document.addEventListener('click', event => {
  if (!profileMenu || profileMenu.hidden) return;
  if (!event.target.closest('.gate-profile-wrap')) {
    profileMenu.hidden = true;
    profileButton?.setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  setModal(profileModal, false);
  setModal(logoutModal, false);
  if (profileMenu) profileMenu.hidden = true;
  profileButton?.setAttribute('aria-expanded', 'false');
});

const profileNotice = document.querySelector('.gate-profile-notice');
if (profileNotice) {
  profileNotice.classList.add('gate-profile-toast');
  if (/tidak|gagal|valid|sesuai|minimal|digunakan/i.test(profileNotice.textContent || '')) profileNotice.classList.add('is-error');
  setTimeout(() => profileNotice.remove(), 3000);
}

const avatarInput = document.getElementById('gate-avatar-input');
const avatarPreview = document.getElementById('gate-avatar-preview');
avatarInput?.addEventListener('change', () => {
  const file = avatarInput.files?.[0];
  if (!file || !avatarPreview) return;
  const reader = new FileReader();
  reader.onload = event => { avatarPreview.src = String(event.target?.result || avatarPreview.src); };
  reader.readAsDataURL(file);
});
