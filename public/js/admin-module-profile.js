document.querySelectorAll('[data-account-avatar]').forEach(image => {
  const fallback = image.parentElement?.querySelector('[data-avatar-fallback]');
  const showFallback = () => {
    image.hidden = true;
    fallback?.classList.remove('hidden');
    fallback?.classList.add('flex');
  };

  image.addEventListener('error', showFallback, { once: true });
  if (image.complete && image.naturalWidth === 0) showFallback();
});