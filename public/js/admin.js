document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-password-toggle]').forEach(button => {
    button.addEventListener('click', event => {
      event.preventDefault();
      const input = document.querySelector('input[name="password"]');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
      button.setAttribute('title', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    });
  });

  const sidebar = document.getElementById('admin-sidebar');
  const backdrop = document.getElementById('admin-backdrop');
  const open = document.getElementById('admin-open');
  const close = document.getElementById('admin-close');
  if (sidebar && backdrop && open && close) {
    const setOpen = value => {
      sidebar.classList.toggle('-translate-x-full', !value);
      backdrop.classList.toggle('hidden', !value);
    };
    open.addEventListener('click', () => setOpen(true));
    close.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', () => setOpen(false));
  }

  const compressImage = async file => {
    if (!file.type.startsWith('image/') || file.size <= 2 * 1024 * 1024) return file;
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) return file;
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    bitmap.close();
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' }) : file;
  };

  document.querySelectorAll('input[type="file"][accept*="image"]').forEach(input => {
    input.addEventListener('change', async () => {
      if (!input.files?.length) return;
      const compressed = [];
      for (const file of input.files) {
        compressed.push(await compressImage(file));
      }
      const transfer = new DataTransfer();
      compressed.forEach(file => transfer.items.add(file));
      input.files = transfer.files;
    });
  });

  const editor = document.querySelector('[data-rich-editor]');
  const value = document.querySelector('[data-rich-value]');
  if (editor && value) {
    const syncEditor = () => { value.value = editor.innerHTML; };
    editor.addEventListener('input', syncEditor);
    document.querySelectorAll('[data-editor-command]').forEach(button => {
      button.addEventListener('click', async () => {
        editor.focus();
        const command = button.dataset.editorCommand;
        if (command === 'formatBlock:h2') {
          document.execCommand('formatBlock', false, 'h2');
        } else if (command === 'createLink') {
          const url = window.prompt('Masukkan tautan URL:');
          if (url) document.execCommand('createLink', false, url);
        } else if (command === 'insertImage') {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = 'image/jpeg,image/png,image/webp';
          input.onchange = async () => {
            const selected = input.files?.[0];
            if (!selected) return;
            let file = await compressImage(selected);
            if (file.size > 2 * 1024 * 1024) {
              window.alert('Gambar terlalu besar meski sudah dikompresi.');
              return;
            }
            const token = document.querySelector('input[name="_csrf"]')?.value;
            const formData = new FormData();
            formData.append('image', file);
            formData.append('_csrf', token || '');
            const response = await fetch('/admin/upload-image', { method: 'POST', body: formData });
            const result = await response.json();
            if (!response.ok) {
              window.alert(result.error || 'Gambar gagal diunggah.');
              return;
            }
            document.execCommand('insertImage', false, result.url);
            syncEditor();
          };
          input.click();
        } else {
          document.execCommand(command, false);
        }
        syncEditor();
      });
    });
    editor.closest('form')?.addEventListener('submit', event => {
      syncEditor();
      if (editor.dataset.required === 'true' && !editor.innerText.trim()) {
        event.preventDefault();
        editor.focus();
      }
    });
  }

  const selectAll = document.getElementById('select-all-news');
  const newsCheckboxes = [...document.querySelectorAll('.news-checkbox')];
  if (selectAll) {
    selectAll.addEventListener('change', () => newsCheckboxes.forEach(box => { box.checked = selectAll.checked; }));
  }
  document.getElementById('delete-selected-news')?.addEventListener('click', () => {
    const selected = newsCheckboxes.filter(box => box.checked);
    if (!selected.length) return window.alert('Pilih minimal satu berita.');
    if (!window.confirm(`Hapus ${selected.length} berita terpilih?`)) return;
    const form = document.createElement('form');
    form.method = 'post';
    form.action = '/admin/berita/bulk-delete';
    const csrf = document.querySelector('input[name="_csrf"]')?.value || '';
    form.innerHTML = `<input type="hidden" name="_csrf" value="${csrf}">`;
    selected.forEach(box => {
      const input = document.createElement('input');
      input.type = 'hidden'; input.name = 'ids'; input.value = box.value;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
  });

  const generateButton = document.getElementById('generate-news-ai');
  if (generateButton) {
    generateButton.addEventListener('click', async () => {
      const status = document.getElementById('ai-news-status');
      const form = generateButton.closest('form');
      const title = form.querySelector('[name="title"]')?.value.trim() || '';
      const category = form.querySelector('[name="category"]')?.value.trim() || '';
      const publishedAt = form.querySelector('[name="published_at"]')?.value.trim() || '';
      const notes = document.getElementById('ai-news-notes')?.value.trim() || '';
      if (!title && !notes) {
        status.textContent = 'Isi judul atau catatan poin penting terlebih dahulu.';
        status.className = 'mt-2 text-sm text-red-700';
        return;
      }
      generateButton.disabled = true;
      generateButton.innerHTML = '<i class="fas fa-spinner fa-spin mr-2" aria-hidden="true"></i>Membuat...';
      status.textContent = 'Menghasilkan isi dan ringkasan...';
      status.className = 'mt-2 text-sm text-slate-600';
      try {
        const response = await fetch('/admin/ai/generate-news', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, category, published_at: publishedAt, notes, _csrf: form.querySelector('[name="_csrf"]')?.value })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Gagal menghasilkan berita.');
        const richEditor = form.querySelector('[data-rich-editor]');
        const richValue = form.querySelector('[data-rich-value]');
        if (richEditor && richValue) {
          richEditor.innerHTML = result.content;
          richValue.value = result.content;
        }
        const excerpt = form.querySelector('[name="excerpt"]');
        if (excerpt) excerpt.value = result.excerpt;
        status.textContent = 'Isi dan ringkasan berhasil dibuat. Silakan tinjau sebelum disimpan.';
        status.className = 'mt-2 text-sm text-emerald-700';
      } catch (error) {
        status.textContent = error.message;
        status.className = 'mt-2 text-sm text-red-700';
      } finally {
        generateButton.disabled = false;
        generateButton.innerHTML = '<i class="fas fa-magic mr-2" aria-hidden="true"></i>Generate Isi & Ringkasan';
      }
    });
  }
});