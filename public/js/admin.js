document.addEventListener('DOMContentLoaded', () => {
  if (window.__adminJsInitialized) return;
  window.__adminJsInitialized = true;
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
  const adminNav = document.querySelector('.admin-nav');
  if (adminNav && !adminNav.querySelector('[data-news-comment-nav]')) {
    const commentsLink = document.createElement('a');
    commentsLink.href = '/admin/komentar';
    commentsLink.dataset.newsCommentNav = '';
    commentsLink.className = 'flex items-center gap-3 rounded px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50';
    commentsLink.innerHTML = '<i class="far fa-comments w-4" aria-hidden="true"></i>Komentar Berita';
    if (window.location.pathname === '/admin/komentar') commentsLink.classList.add('active');
    const complaintsLink = adminNav.querySelector('a[href="/admin/pengaduan"]');
    if (complaintsLink) complaintsLink.insertAdjacentElement('afterend', commentsLink);
    else adminNav.appendChild(commentsLink);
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
  document.querySelector('[data-editor-fullscreen]')?.remove();
  if (editor && value) {
    const syncEditor = () => { value.value = editor.innerHTML; };
    editor.addEventListener('input', syncEditor);

    document.getElementById('editor-font-family')?.addEventListener('change', event => {
      editor.focus();
      document.execCommand('fontName', false, event.target.value);
      syncEditor();
    });
    document.getElementById('editor-font-size')?.addEventListener('change', event => {
      editor.focus();
      document.execCommand('fontSize', false, event.target.value);
      syncEditor();
    });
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

  document.getElementById('toggle-news-categories')?.addEventListener('click', () => {
    const panel = document.getElementById('news-category-panel');
    if (panel) panel.classList.toggle('hidden');
  });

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

  const selectAllComplaints = document.getElementById('select-all-complaints');
  const complaintCheckboxes = [...document.querySelectorAll('.complaint-checkbox')];
  if (selectAllComplaints) {
    selectAllComplaints.addEventListener('change', () => {
      complaintCheckboxes.forEach(box => { box.checked = selectAllComplaints.checked; });
    });
  }
  document.getElementById('delete-selected-complaints')?.addEventListener('click', () => {
    const selected = complaintCheckboxes.filter(box => box.checked);
    if (!selected.length) return window.alert('Pilih minimal satu pengaduan.');
    if (!window.confirm(`Hapus ${selected.length} pengaduan terpilih?`)) return;
    const form = document.createElement('form');
    form.method = 'post';
    form.action = '/admin/pengaduan/bulk-delete';
    const csrf = document.querySelector('input[name="_csrf"]')?.value || '';
    form.innerHTML = `<input type="hidden" name="_csrf" value="${csrf}">`;
    selected.forEach(box => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = 'ids';
      input.value = box.value;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
  });

  const selectAllNewsComments = document.getElementById('select-all-news-comments');
  const newsCommentCheckboxes = [...document.querySelectorAll('.news-comment-checkbox')];
  selectAllNewsComments?.addEventListener('change', () => {
    newsCommentCheckboxes.forEach(box => { box.checked = selectAllNewsComments.checked; });
  });
  document.getElementById('delete-selected-news-comments')?.addEventListener('click', () => {
    const selected = newsCommentCheckboxes.filter(box => box.checked);
    if (!selected.length) return window.alert('Pilih minimal satu komentar.');
    if (!window.confirm(`Hapus ${selected.length} komentar terpilih?`)) return;
    const form = document.createElement('form');
    form.method = 'post';
    form.action = '/admin/komentar/bulk-delete';
    const csrf = document.querySelector('input[name="_csrf"]')?.value || '';
    form.innerHTML = `<input type="hidden" name="_csrf" value="${csrf}">`;
    selected.forEach(box => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = 'ids';
      input.value = box.value;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
  });

  const form = document.querySelector('form[action*="/admin/berita"]');
  if (form) {
    const grid = form.querySelector('div.grid.gap-5');
    const imageLabel = [...(grid?.querySelectorAll('label') || [])].find(label => label.textContent.includes('Gambar utama'));
    if (grid && imageLabel) grid.prepend(imageLabel);

    const statusSelect = form.querySelector('[name="status"]');
    if (statusSelect) statusSelect.closest('label')?.classList.add('hidden');
    form.querySelectorAll('button[type="submit"][name="status"]').forEach(button => { button.name = 'submit_status'; });

    const articleEditor = form.querySelector('[data-rich-editor]');
    const actionRow = form.querySelector('button[type="submit"]')?.parentElement;
    if (articleEditor && actionRow) {
      const previewButton = document.createElement('button');
      previewButton.type = 'button';
      previewButton.className = 'mt-4 inline-flex w-full items-center justify-center gap-2 rounded border border-desa-blue px-4 py-2.5 text-sm font-bold text-desa-blue transition hover:bg-emerald-50';
      previewButton.innerHTML = '<i class="far fa-eye" aria-hidden="true"></i>Pratinjau Berita';
      actionRow.insertAdjacentElement('afterend', previewButton);

      const previewModal = document.createElement('div');
      previewModal.id = 'news-preview-modal';
      previewModal.className = 'fixed inset-0 z-[120] hidden items-center justify-center bg-slate-950/70 p-3 sm:p-6';
      previewModal.innerHTML = '<section class="flex w-full max-w-6xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl"><header class="flex items-center justify-between border-b border-slate-200 px-4 py-3"><h2 class="text-base font-bold text-desa-ink">Pratinjau Berita</h2><button type="button" class="grid h-9 w-9 place-items-center rounded text-slate-500 hover:bg-slate-100" data-close-news-preview aria-label="Tutup pratinjau"><i class="fas fa-times" aria-hidden="true"></i></button></header><iframe title="Pratinjau tampilan publik berita" sandbox="allow-same-origin" class="min-h-0 w-full flex-1 border-0 bg-white"></iframe></section>';
      const previewPanel = previewModal.querySelector('section');
      previewPanel.style.height = '92vh';
      previewPanel.style.maxHeight = '92vh';
      previewPanel.style.width = 'min(100%, 1200px)';
      previewPanel.style.display = 'flex';
      previewPanel.style.flexDirection = 'column';
      previewPanel.style.overflow = 'hidden';
      previewModal.style.zIndex = '120';
      const previewFrame = previewModal.querySelector('iframe');
      previewFrame.style.flex = '1';
      previewFrame.style.minHeight = '0';
      previewFrame.style.width = '100%';
      previewFrame.style.border = '0';
      document.body.appendChild(previewModal);

      const closePreview = () => {
        previewModal.classList.add('hidden');
        previewModal.classList.remove('flex');
        document.body.classList.remove('overflow-hidden');
      };
      previewModal.querySelector('[data-close-news-preview]').addEventListener('click', closePreview);
      previewModal.addEventListener('click', event => {
        if (event.target === previewModal) closePreview();
      });
      previewButton.addEventListener('click', () => {
        const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
        const title = form.querySelector('[name="title"]')?.value.trim() || 'Judul berita';
        const category = form.querySelector('[name="category"]')?.value.trim() || form.querySelector('[name="author"]')?.value.trim() || '';
        const dateValue = form.querySelector('[name="published_at"]')?.value || '';
        const publishedDate = dateValue ? new Date(`${dateValue}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
        const metadata = [category, publishedDate].filter(Boolean).map(escapeHtml).join(' · ');
        const imageSource = form.querySelector('#main-image-preview')?.src || '';
        const image = imageSource ? `<img class="mt-8 max-h-[520px] w-full object-cover" src="${escapeHtml(imageSource)}" alt="${escapeHtml(title)}">` : '';
        const content = articleEditor.innerHTML || '<p>Isi berita belum ditulis.</p>';
        previewFrame.srcdoc = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Arimo:wght@400;500;600;700&display=swap" rel="stylesheet"><link rel="stylesheet" href="${window.location.origin}/css/app.css"><link rel="stylesheet" href="${window.location.origin}/theme/css/fontawesome-all.min.css"><style>body{margin:0;background:#fff}.preview-nav{display:none}@media(min-width:768px){.preview-nav{display:flex}}</style></head><body class="bg-white antialiased"><header class="site-header site-header-home z-50 px-3 sm:px-5"><div class="site-header-inner mx-auto flex max-w-[1480px] items-center justify-between gap-3 rounded-md border border-white/10 px-4 text-white shadow-lg sm:px-5"><a href="/" class="flex min-w-0 items-center gap-2.5 text-white no-underline"><span class="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-md border border-white/30 bg-white"><img class="h-full w-full object-contain p-0.5" src="/panyingkiran-logo.png" alt=""></span><span class="min-w-0"><strong class="block text-sm leading-tight sm:text-base">SISTEM INFORMASI DESA PANYINGKIRAN</strong><span class="block text-[10px] font-bold uppercase tracking-wider text-emerald-100">Kec. Ciamis Kab. Ciamis</span></span></a><nav class="preview-nav items-center gap-1"><a class="nav-trigger" href="/">Beranda</a><a class="nav-trigger" href="/profil">Profil Desa</a><a class="nav-trigger" href="/pemerintah">Pemerintahan Desa</a><a class="nav-trigger" href="/berita">Layanan</a></nav></div></header><main class="mx-auto max-w-5xl px-5 py-12 sm:px-8"><a class="text-sm font-bold text-desa-blue" href="/berita"><i class="fas fa-arrow-left mr-2" aria-hidden="true"></i>Kembali</a><article class="mt-6"><p class="text-xs font-bold uppercase text-desa-red">${metadata}</p><h1 class="public-title mt-3 max-w-4xl text-3xl font-bold leading-tight sm:text-5xl">${escapeHtml(title)}</h1>${image}<div class="prose-content mt-8 text-lg text-slate-700">${content}</div></article></main><footer class="site-footer mt-12 px-5 py-8 text-center text-sm text-white">Desa Panyingkiran</footer></body></html>`;
        previewModal.classList.remove('hidden');
        previewModal.classList.add('flex');
        document.body.classList.add('overflow-hidden');
      });
      const publicPreviewButton = previewButton.cloneNode(true);
      previewButton.replaceWith(publicPreviewButton);
      publicPreviewButton.addEventListener('click', async () => {
        const previewData = new FormData();
        previewData.append('_csrf', form.querySelector('[name="_csrf"]')?.value || '');
        previewData.append('title', form.querySelector('[name="title"]')?.value || '');
        previewData.append('category', form.querySelector('[name="category"]')?.value || '');
        previewData.append('author', form.querySelector('[name="author"]')?.value || '');
        previewData.append('published_at', form.querySelector('[name="published_at"]')?.value || '');
        previewData.append('content', articleEditor.innerHTML || '');
        const itemId = form.action.match(/\/admin\/berita\/(\d+)$/)?.[1];
        if (itemId) previewData.append('item_id', itemId);
        const imageInput = form.querySelector('input[name="image"]');
        const selectedImage = imageInput?.files?.[0];
        if (selectedImage) previewData.append('image', selectedImage, selectedImage.name);
        else previewData.append('image_url', form.querySelector('#main-image-preview')?.getAttribute('src') || '');

        previewFrame.srcdoc = '<!doctype html><html lang="id"><body style="font:14px sans-serif;padding:24px;color:#475569">Memuat pratinjau...</body></html>';
        previewModal.classList.remove('hidden');
        previewModal.classList.add('flex');
        document.body.classList.add('overflow-hidden');
        try {
          const response = await fetch('/admin/berita/preview', { method: 'POST', body: previewData });
          const html = await response.text();
          if (!response.ok) throw new Error(`Pratinjau gagal dimuat (${response.status}).`);
          previewFrame.srcdoc = html;
        } catch (error) {
          previewFrame.srcdoc = `<!doctype html><html lang="id"><body style="font:14px sans-serif;padding:24px;color:#991b1b">${error.message}</body></html>`;
        }
      });
    }
  }

  const cropModal = document.createElement('div');
  cropModal.id = 'image-crop-modal';
  cropModal.className = 'fixed inset-0 z-[80] hidden items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm';
  cropModal.innerHTML = `<div class="w-full max-w-md rounded-lg bg-white p-5 shadow-2xl"><div class="flex items-center justify-between"><h2 class="text-lg font-bold">Crop Gambar 9:16</h2><button type="button" id="close-crop-modal" class="grid h-9 w-9 place-items-center rounded text-slate-500 hover:bg-slate-100" aria-label="Tutup"><i class="fas fa-times"></i></button></div><div class="mx-auto mt-4 aspect-[9/16] max-h-[60vh] w-[270px] max-w-full overflow-hidden rounded border border-slate-200 bg-slate-100"><canvas id="crop-canvas" width="900" height="1600" class="h-full w-full object-cover"></canvas></div><div class="mt-4 flex items-center gap-3"><i class="fas fa-search-minus text-slate-400"></i><input id="crop-zoom" type="range" min="1" max="3" step="0.01" value="1" class="flex-1"><i class="fas fa-search-plus text-slate-400"></i></div><div class="mt-5 flex justify-end gap-2"><button type="button" id="cancel-crop" class="rounded border border-slate-300 px-4 py-2 text-sm font-bold">Batal</button><button type="button" id="apply-crop" class="rounded bg-desa-blue px-4 py-2 text-sm font-bold text-white">Selesai Crop</button></div></div>`;
  cropModal.querySelector('h2').textContent = 'Crop Gambar 16:9';
  const cropFrame = cropModal.querySelector('#crop-canvas').parentElement;
  cropFrame.className = 'mx-auto mt-4 overflow-hidden rounded border border-slate-200 bg-slate-100';
  cropFrame.style.width = 'min(100%, 408px, 106.6667vh)';
  cropFrame.style.maxWidth = '100%';
  cropFrame.style.maxHeight = '60vh';
  cropFrame.style.aspectRatio = '16 / 9';
  document.body.appendChild(cropModal);
  cropModal.style.backdropFilter = 'blur(6px)';

  let cropFile = null;
  let cropImage = null;
  const cropCanvas = cropModal.querySelector('#crop-canvas');
  cropCanvas.width = 1600;
  cropCanvas.height = 900;
  const cropContext = cropCanvas.getContext('2d');
  const drawCrop = () => {
    if (!cropImage) return;
    const zoom = Number(cropModal.querySelector('#crop-zoom').value);
    const targetRatio = 16 / 9;
    let sourceWidth = cropImage.naturalWidth;
    let sourceHeight = sourceWidth / targetRatio;
    if (sourceHeight > cropImage.naturalHeight) {
      sourceHeight = cropImage.naturalHeight;
      sourceWidth = sourceHeight * targetRatio;
    }
    const sizeScale = 1 / zoom;
    sourceWidth *= sizeScale;
    sourceHeight *= sizeScale;
    const sx = (cropImage.naturalWidth - sourceWidth) / 2;
    const sy = (cropImage.naturalHeight - sourceHeight) / 2;
    cropContext.fillStyle = '#fff';
    cropContext.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
    cropContext.drawImage(cropImage, sx, sy, sourceWidth, sourceHeight, 0, 0, cropCanvas.width, cropCanvas.height);
  };
  const closeCrop = () => {
    cropModal.classList.add('hidden'); cropModal.classList.remove('flex');
    document.body.classList.remove('overflow-hidden');
    cropFile = null;
  };
  cropModal.querySelector('#close-crop-modal').addEventListener('click', closeCrop);
  cropModal.querySelector('#cancel-crop').addEventListener('click', closeCrop);
  cropModal.querySelector('#crop-zoom').addEventListener('input', drawCrop);

  const mainImageInput = form?.querySelector('input[name="image"]');
  const ensureMainImagePreview = () => {
    if (!mainImageInput) return null;
    const label = mainImageInput.closest('label');
    let preview = label?.querySelector('#main-image-preview') || label?.querySelector('img');
    if (preview) {
      preview.id = 'main-image-preview';
      preview.className = 'mt-3 w-full rounded border border-slate-200 bg-slate-100 object-cover';
      preview.style.aspectRatio = '16 / 9';
      preview.style.maxWidth = '320px';
      preview.alt = 'Preview gambar utama';
    } else if (label) {
      preview = document.createElement('img');
      preview.id = 'main-image-preview';
      preview.className = 'mt-3 w-full rounded border border-slate-200 bg-slate-100 object-cover';
      preview.style.aspectRatio = '16 / 9';
      preview.style.maxWidth = '320px';
      preview.alt = 'Preview gambar utama';
      label.appendChild(preview);
    }
    return preview;
  };
  if (mainImageInput?.closest('label')?.querySelector('img')) ensureMainImagePreview();
  mainImageInput?.addEventListener('change', () => {
    const file = mainImageInput.files?.[0];
    if (!file) return;
    const preview = ensureMainImagePreview();
    if (preview) {
      if (preview._previewUrl) URL.revokeObjectURL(preview._previewUrl);
      preview._previewUrl = URL.createObjectURL(file);
      preview.src = preview._previewUrl;
    }
    cropFile = file;
    const url = URL.createObjectURL(file);
    cropImage = new Image();
    cropImage.onload = () => { URL.revokeObjectURL(url); drawCrop(); };
    cropImage.src = url;
    cropModal.classList.remove('hidden'); cropModal.classList.add('flex');
    document.body.classList.add('overflow-hidden');
  });
  cropModal.querySelector('#apply-crop').addEventListener('click', () => {
    if (!cropFile) return closeCrop();
    cropCanvas.toBlob(blob => {
      if (!blob) return closeCrop();
      const cropped = new File([blob], cropFile.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' });
      const transfer = new DataTransfer();
      transfer.items.add(cropped);
      mainImageInput.files = transfer.files;
      const preview = ensureMainImagePreview();
      if (preview) {
        if (preview._previewUrl) URL.revokeObjectURL(preview._previewUrl);
        preview._previewUrl = URL.createObjectURL(cropped);
        preview.src = preview._previewUrl;
      }
      closeCrop();
    }, 'image/webp', 0.82);
  });

  const aiModal = document.createElement('div');
  aiModal.id = 'news-ai-modal';
  aiModal.className = 'fixed inset-0 z-[80] hidden items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm';
  aiModal.innerHTML = `<div class="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-lg bg-white p-5 shadow-2xl sm:p-7"><div class="flex items-start justify-between gap-4"><div><h2 class="text-xl font-bold">Artikel Otomatis</h2><p class="mt-1 text-sm text-slate-500">Pilih gaya tulisan dan isi fakta yang diketahui.</p></div><button type="button" id="close-ai-modal" class="grid h-9 w-9 place-items-center rounded text-slate-500 hover:bg-slate-100" aria-label="Tutup"><i class="fas fa-times"></i></button></div><p class="mt-6 text-sm font-bold">Gaya Penulisan Artikel</p><p class="text-xs text-slate-500">Silakan pilih format penulisan artikel.</p><div id="ai-style-options" class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4"><button type="button" data-style="Formal" class="ai-style rounded border border-slate-200 p-4 text-center hover:border-desa-blue"><i class="fas fa-user-tie block text-2xl text-desa-blue"></i><strong class="mt-3 block text-sm">Formal</strong></button><button type="button" data-style="Informal" class="ai-style rounded border border-slate-200 p-4 text-center hover:border-desa-blue"><i class="fas fa-comments block text-2xl text-desa-blue"></i><strong class="mt-3 block text-sm">Informal</strong></button><button type="button" data-style="Persuasif" class="ai-style rounded border border-slate-200 p-4 text-center hover:border-desa-blue"><i class="fas fa-bullhorn block text-2xl text-desa-blue"></i><strong class="mt-3 block text-sm">Persuasif</strong></button><button type="button" data-style="Informatif" class="ai-style rounded border border-slate-200 p-4 text-center hover:border-desa-blue"><i class="fas fa-info-circle block text-2xl text-desa-blue"></i><strong class="mt-3 block text-sm">Informatif</strong></button></div><p id="ai-style-description" class="mt-3 hidden rounded border-l-4 border-desa-blue bg-slate-50 px-3 py-2 text-sm text-slate-600"></p><div class="mt-5 grid gap-4 sm:grid-cols-2"><label class="text-sm font-bold">Penulis Artikel<input id="ai-author" class="form-control mt-1 font-normal" placeholder="Nama penulis"></label><label class="text-sm font-bold">Topik<select id="ai-topic" class="form-control mt-1 font-normal"><option value="">-- Pilih Topik Artikel --</option><option>Kegiatan Desa</option><option>Berita Umum Desa</option><option>Promosi Desa</option><option>Santasi Desa</option><option>Wisata Desa</option><option>Pembangunan &amp; Infrastruktur Desa</option><option>Ekonomi Desa</option><option>Pemerintahan Desa</option><option>Pendidikan dan Pelatihan</option><option>Acara Desa</option><option>Pemeliharaan Fasilitas Desa</option><option>Lainnya</option></select></label></div><div id="ai-topic-fields" class="mt-4 grid gap-4"></div><p id="ai-generate-status" class="mt-4 text-sm text-slate-600" aria-live="polite"></p><div class="mt-5 flex justify-end gap-2"><button type="button" id="close-ai-modal-footer" class="rounded border border-slate-300 px-4 py-2 text-sm font-bold">Tutup</button><button type="button" id="generate-news-ai" class="rounded bg-cyan-600 px-4 py-2 text-sm font-bold text-white"><i class="fas fa-magic mr-2"></i>Buatkan Artikel</button></div></div>`;
    const aiModalContent = aiModal.firstElementChild;
    aiModalContent.style.maxHeight = '92vh';
    aiModalContent.style.overflowY = 'auto';
    aiModalContent.style.overscrollBehavior = 'contain';
  document.body.appendChild(aiModal);
  aiModal.style.backdropFilter = 'blur(6px)';

  const openAi = document.getElementById('open-news-ai');
  const closeAi = () => {
    aiModal.classList.add('hidden'); aiModal.classList.remove('flex');
    document.body.classList.remove('overflow-hidden');
  };
  openAi?.addEventListener('click', () => {
    aiModal.classList.remove('hidden'); aiModal.classList.add('flex');
    document.body.classList.add('overflow-hidden');
    const author = form?.querySelector('[name="author"]');
    aiModal.querySelector('#ai-author').value = author?.value || 'PPID Desa Panyingkiran';
  });
  aiModal.querySelector('#close-ai-modal').addEventListener('click', closeAi);
  aiModal.querySelector('#close-ai-modal-footer').addEventListener('click', closeAi);

  const styleDescriptions = {
    Formal: 'Bahasa baku, tertata, dan sesuai untuk pengumuman resmi desa.',
    Informal: 'Bahasa hangat dan mudah dipahami masyarakat sehari-hari.',
    Persuasif: 'Mengajak pembaca berpartisipasi dan mendukung kegiatan desa.',
    Informatif: 'Berfokus pada fakta, kronologi, dan informasi yang jelas.'
  };
  aiModal.querySelectorAll('.ai-style').forEach(button => {
    button.addEventListener('click', () => {
      aiModal.querySelectorAll('.ai-style').forEach(item => item.classList.remove('border-desa-blue', 'bg-blue-50', 'ring-2', 'ring-desa-blue/20'));
      button.classList.add('border-desa-blue', 'bg-blue-50', 'ring-2', 'ring-desa-blue/20');
      aiModal.querySelector('#ai-style-description').textContent = styleDescriptions[button.dataset.style];
      aiModal.querySelector('#ai-style-description').classList.remove('hidden');
    });
  });

  aiModal.querySelector('#ai-topic').addEventListener('change', event => {
    const topic = event.target.value;
    const fields = aiModal.querySelector('#ai-topic-fields');
    const base = `<label class="text-sm font-bold sm:col-span-2">Waktu Berita<input name="detail-waktu" class="form-control mt-1 font-normal" placeholder="Contoh: 29 November 2026, pukul 08.00 WIB"></label><label class="text-sm font-bold sm:col-span-2">Lokasi Berita<input name="detail-lokasi" class="form-control mt-1 font-normal" placeholder="Contoh: Balai Desa Panyingkiran"></label><label class="text-sm font-bold sm:col-span-2">Detail Berita<textarea name="detail-isi" class="form-control mt-1 font-normal" rows="4" placeholder="Contoh: ringkasan kegiatan, peserta, tujuan, dan hasil yang diketahui"></textarea></label>`;
    const extra = topic === 'Lainnya'
      ? '<label class="text-sm font-bold sm:col-span-2">Topik Lainnya<input name="detail-topik-lainnya" class="form-control mt-1 font-normal" placeholder="Ketik topik artikel secara manual"></label>'
      : topic === 'Pembangunan & Infrastruktur Desa'
      ? '<label class="text-sm font-bold sm:col-span-2">Jenis Pembangunan<input name="detail-jenis" class="form-control mt-1 font-normal" placeholder="Contoh: perbaikan jalan, irigasi, jembatan"></label>'
      : topic === 'Wisata Desa'
        ? '<label class="text-sm font-bold sm:col-span-2">Jenis Kegiatan Desa<input name="detail-jenis" class="form-control mt-1 font-normal" placeholder="Contoh: kunjungan wisata, festival, bakti lingkungan"></label>'
        : topic === 'Promosi Desa' || topic === 'Ekonomi Desa'
          ? '<label class="text-sm font-bold sm:col-span-2">Produk atau Layanan<input name="detail-jenis" class="form-control mt-1 font-normal" placeholder="Contoh: UMKM, lapak warga, paket wisata"></label>'
          : '';
    fields.innerHTML = topic ? `<div class="grid gap-4 sm:grid-cols-2"><label class="text-sm font-bold sm:col-span-2">Jenis Berita<select name="detail-jenis-berita" class="form-control mt-1 font-normal"><option>Berita Umum</option><option>Kegiatan Desa</option><option>Pelayanan Desa</option><option>Pengumuman</option></select></label>${extra}${base}</div>` : '';
  });

  aiModal.querySelector('#generate-news-ai').addEventListener('click', async () => {
    const title = form.querySelector('[name="title"]')?.value.trim() || '';
    const category = form.querySelector('[name="category"]')?.value.trim() || '';
    const publishedAt = form.querySelector('[name="published_at"]')?.value.trim() || '';
    const author = aiModal.querySelector('#ai-author').value.trim();
    let topic = aiModal.querySelector('#ai-topic').value;
    if (topic === 'Lainnya') {
      const customTopic = aiModal.querySelector('[name="detail-topik-lainnya"]')?.value.trim();
      if (customTopic) topic = customTopic;
    }
    const styleButton = aiModal.querySelector('.ai-style.border-desa-blue');
    const style = styleButton?.dataset.style || 'Informatif';
    const details = {};
    aiModal.querySelectorAll('#ai-topic-fields [name]').forEach(field => {
      if (field.value.trim()) details[field.previousElementSibling?.textContent.trim() || field.name] = field.value.trim();
    });
    const status = aiModal.querySelector('#ai-generate-status');
    if (!title && !topic) {
      status.textContent = 'Isi Judul atau pilih Topik terlebih dahulu.';
      status.className = 'mt-4 text-sm text-red-700';
      return;
    }
    const button = aiModal.querySelector('#generate-news-ai');
    button.disabled = true;
    button.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Membuat Artikel...';
    status.textContent = 'Menghasilkan isi artikel...';
    status.className = 'mt-4 text-sm text-slate-600';
    try {
      const response = await fetch('/admin/ai/generate-news', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, category, published_at: publishedAt, topic, style, details, notes: '', _csrf: form.querySelector('[name="_csrf"]')?.value })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Gagal menghasilkan artikel.');
      const authorInput = form.querySelector('[name="author"]');
      if (authorInput && author) authorInput.value = author;
      const richEditor = form.querySelector('[data-rich-editor]');
      const richValue = form.querySelector('[data-rich-value]');
      if (richEditor && richValue) { richEditor.innerHTML = result.content; richValue.value = result.content; }
      closeAi();
    } catch (error) {
      status.textContent = error.message;
      status.className = 'mt-4 text-sm text-red-700';
    } finally {
      button.disabled = false;
      button.innerHTML = '<i class="fas fa-magic mr-2"></i>Buatkan Artikel';
    }
  });
});