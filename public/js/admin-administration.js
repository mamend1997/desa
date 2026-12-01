document.addEventListener('click', event => {
  const printButton = event.target.closest('[data-print-page]');
  if (printButton) window.print();

  const deleteButton = event.target.closest('[data-confirm-delete]');
  if (deleteButton && !window.confirm('Hapus data buku ini?')) event.preventDefault();
});