document.addEventListener('DOMContentLoaded', () => {
  const sidebar = document.getElementById('admin-sidebar');
  const backdrop = document.getElementById('admin-backdrop');
  const open = document.getElementById('admin-open');
  const close = document.getElementById('admin-close');
  if (!sidebar || !backdrop || !open || !close) return;
  const setOpen = value => {
    sidebar.classList.toggle('-translate-x-full', !value);
    backdrop.classList.toggle('hidden', !value);
  };
  open.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  backdrop.addEventListener('click', () => setOpen(false));

  const editor = document.querySelector('[data-rich-editor]');
  const value = document.querySelector('[data-rich-value]');
  if (!editor || !value) return;
  const syncEditor = () => { value.value = editor.innerHTML; };
  editor.addEventListener('input', syncEditor);
  document.querySelectorAll('[data-editor-command]').forEach(button => {
    button.addEventListener('click', () => {
      editor.focus();
      document.execCommand(button.dataset.editorCommand, false);
      syncEditor();
    });
  });
  editor.closest('form').addEventListener('submit', event => {
    syncEditor();
    if (editor.dataset.required === 'true' && !editor.innerText.trim()) {
      event.preventDefault();
      editor.focus();
    }
  });
});