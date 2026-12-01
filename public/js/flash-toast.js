document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.module-flash').forEach(notice => {
    notice.setAttribute('role', notice.getAttribute('role') || 'status');
    notice.setAttribute('aria-live', notice.getAttribute('aria-live') || 'polite');
    window.setTimeout(() => {
      notice.classList.add('is-leaving');
      window.setTimeout(() => notice.remove(), 250);
    }, 1750);
  });
});