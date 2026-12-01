document.addEventListener('DOMContentLoaded', () => {
  if (window.__adminJsInitialized) return;
  window.__adminJsInitialized = true;
  document.querySelectorAll('select[name="status"] option[value="published"]').forEach(option => { option.textContent = 'Terbit'; });
  document.querySelectorAll('main table span.rounded-full').forEach(badge => {
    const labels = { published: 'Terbit', draft: 'Draf', active: 'Aktif', inactive: 'Nonaktif' };
    if (labels[badge.textContent.trim()]) badge.textContent = labels[badge.textContent.trim()];
  });
  const areaSizeInput = document.querySelector('input[name="area_size"]');
  const areaSizeLabel = areaSizeInput?.closest('label');
  if (areaSizeInput && areaSizeLabel && !areaSizeLabel.querySelector('[data-area-size-addon]')) {
    const areaValue = areaSizeInput.value.trim();
    const formatAreaValue = value => {
      const cleanValue = value.replace(/\s*(?:m²|m2|m)$/i, '').trim();
      const normalizedValue = cleanValue.includes(',')
        ? cleanValue.replace(/\./g, '').replace(',', '.')
        : cleanValue.replace(/\.(?=\d{3}(?:\.|$))/g, '');
      const numberValue = Number(normalizedValue);
      return Number.isFinite(numberValue) ? Math.round(numberValue).toLocaleString('id-ID') : cleanValue;
    };
    const squareKilometerValue = areaValue.match(/^([\d.,]+)\s*km(?:²|2)?$/i);
    if (squareKilometerValue) {
      const localizedNumber = squareKilometerValue[1].includes(',')
        ? squareKilometerValue[1].replace(/\./g, '').replace(',', '.')
        : squareKilometerValue[1].replace(/\.(?=\d{3}(?:\.|$))/g, '');
      const squareKilometers = Number(localizedNumber);
      if (Number.isFinite(squareKilometers)) areaSizeInput.value = Math.round(squareKilometers * 1000000).toLocaleString('id-ID');
    } else {
      areaSizeInput.value = formatAreaValue(areaValue);
    }
    const group = document.createElement('span');
    group.dataset.areaSizeAddon = '';
    group.className = 'mt-1 flex w-full overflow-hidden rounded border border-slate-300 bg-white font-normal';
    const prefix = document.createElement('span');
    prefix.className = 'inline-flex shrink-0 items-center border-r border-slate-200 bg-slate-50 px-3 text-xs text-slate-600';
    prefix.textContent = 'Luas Desa:';
    const suffix = document.createElement('span');
    suffix.className = 'inline-flex shrink-0 items-center border-l border-slate-200 bg-slate-50 px-3 text-sm text-slate-600';
    suffix.textContent = 'm²';
    areaSizeInput.classList.remove('form-control', 'mt-1', 'font-normal');
    areaSizeInput.classList.add('min-w-0', 'flex-1', 'border-0', 'rounded-none', 'px-3', 'py-2.5', 'text-sm', 'font-normal', 'focus:outline-none', 'focus:ring-0');
    areaSizeInput.parentElement.insertBefore(group, areaSizeInput);
    group.append(prefix, areaSizeInput, suffix);
  }
  const richTextInput = document.querySelector('[data-rich-editor]');
  const richTextLabel = richTextInput?.closest('label');
  if (richTextLabel) {
    const richTextGroup = document.createElement('div');
    richTextGroup.className = richTextLabel.className;
    while (richTextLabel.firstChild) richTextGroup.appendChild(richTextLabel.firstChild);
    richTextLabel.replaceWith(richTextGroup);
  }
  document.querySelectorAll('textarea[name="facilities"]').forEach(textarea => {
    const values = textarea.value.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    const fieldWrapper = document.createElement('div');
    fieldWrapper.className = textarea.closest('label')?.className || 'block text-sm font-bold sm:col-span-2';
    const label = document.createElement('span');
    label.className = 'block';
    label.textContent = 'Fasilitas';
    const list = document.createElement('div');
    list.className = 'mt-1 grid gap-2 sm:grid-cols-2';
    const addFacility = value => {
      const input = document.createElement('input');
      const index = list.querySelectorAll('input').length + 1;
      input.className = 'form-control font-normal';
      input.type = 'text';
      input.name = 'facilities';
      input.maxLength = 500;
      input.value = value || '';
      input.placeholder = `Fasilitas ${index}`;
      input.setAttribute('aria-label', `Fasilitas ${index}`);
      list.appendChild(input);
    };
    for (let index = 0; index < Math.max(4, values.length); index += 1) addFacility(values[index]);
    const button = document.createElement('button');
    button.className = 'mt-3 rounded border border-desa-blue px-4 py-2 text-sm font-bold text-desa-blue hover:bg-blue-50';
    button.type = 'button';
    button.innerHTML = '<i class="fas fa-plus mr-2" aria-hidden="true"></i>Tambah fasilitas';
    button.addEventListener('click', () => {
      addFacility('');
      list.lastElementChild?.focus();
    });
    textarea.closest('label')?.replaceWith(fieldWrapper);
    fieldWrapper.append(label, list, button);
  });
  const deleteConfirmation = document.createElement('div');
  deleteConfirmation.className = 'delete-confirmation';
  deleteConfirmation.hidden = true;
  deleteConfirmation.innerHTML = '<section class="delete-confirmation-panel" role="alertdialog" aria-modal="true" aria-labelledby="delete-confirmation-title" aria-describedby="delete-confirmation-message"><span class="delete-confirmation-icon"><i class="fas fa-trash" aria-hidden="true"></i></span><h2 id="delete-confirmation-title">Konfirmasi penghapusan</h2><p id="delete-confirmation-message"></p><div class="delete-confirmation-actions"><button type="button" class="delete-confirmation-cancel" data-delete-cancel>Batalkan</button><button type="button" class="delete-confirmation-submit" data-delete-confirm>Ya, hapus</button></div></section>';
  document.body.appendChild(deleteConfirmation);
  const deleteConfirmationMessage = deleteConfirmation.querySelector('#delete-confirmation-message');
  const deleteConfirmationCancel = deleteConfirmation.querySelector('[data-delete-cancel]');
  let resolveDeleteConfirmation = null;
  let deleteConfirmationTrigger = null;
  const finishDeleteConfirmation = confirmed => {
    if (!resolveDeleteConfirmation) return;
    const resolve = resolveDeleteConfirmation;
    resolveDeleteConfirmation = null;
    deleteConfirmation.hidden = true;
    document.body.classList.remove('overflow-hidden');
    if (deleteConfirmationTrigger?.isConnected) deleteConfirmationTrigger.focus();
    resolve(confirmed);
  };
  const requestDeleteConfirmation = message => new Promise(resolve => {
    deleteConfirmationTrigger = document.activeElement;
    deleteConfirmationMessage.textContent = message;
    resolveDeleteConfirmation = resolve;
    deleteConfirmation.hidden = false;
    document.body.classList.add('overflow-hidden');
    deleteConfirmationCancel.focus();
  });
  window.requestDeleteConfirmation = requestDeleteConfirmation;
  deleteConfirmationCancel.addEventListener('click', () => finishDeleteConfirmation(false));
  deleteConfirmation.querySelector('[data-delete-confirm]').addEventListener('click', () => finishDeleteConfirmation(true));
  deleteConfirmation.addEventListener('click', event => {
    if (event.target === deleteConfirmation) finishDeleteConfirmation(false);
  });
  document.addEventListener('keydown', event => {
    if (deleteConfirmation.hidden || event.key !== 'Escape') return;
    finishDeleteConfirmation(false);
  });
  document.querySelectorAll('form[method="post"]').forEach(form => {
    const actionPath = new URL(form.action, window.location.origin).pathname;
    if (!/\/(?:delete|bulk-delete)$/.test(actionPath)) return;
    form.removeAttribute('onsubmit');
  });
  document.addEventListener('submit', event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const actionPath = new URL(form.action, window.location.origin).pathname;
    if (!/\/(?:delete|bulk-delete)$/.test(actionPath)) return;
    event.preventDefault();
    requestDeleteConfirmation(form.dataset.confirmMessage || 'Yakin ingin menghapus data ini? Item akan dipindahkan ke Sampah dan masih bisa dipulihkan.')
      .then(confirmed => { if (confirmed) HTMLFormElement.prototype.submit.call(form); });
  });
  const refreshMoveButtons = list => {
    const items = [...list.querySelectorAll(':scope > [data-sortable-item]')];
    items.forEach((item, index) => {
      const upButton = item.querySelector('[data-move="up"]');
      const downButton = item.querySelector('[data-move="down"]');
      if (upButton) upButton.disabled = index === 0;
      if (downButton) downButton.disabled = index === items.length - 1;
    });
  };
  document.querySelectorAll('[data-edit-submenu]').forEach(button => {
    button.addEventListener('click', () => {
      const editor = document.getElementById(`submenu-editor-${button.dataset.editSubmenu}`);
      if (!editor) return;
      editor.classList.toggle('hidden');
      button.setAttribute('aria-expanded', String(!editor.classList.contains('hidden')));
    });
  });
  document.querySelectorAll('[data-add-submenu]').forEach(button => {
    button.addEventListener('click', () => {
      const list = document.querySelector(`[data-submenu-list="${button.dataset.addSubmenu}"]`);
      if (!list) return;
      const row = document.createElement('div');
      row.dataset.submenuRow = '';
      row.className = 'grid gap-2 sm:grid-cols-[1fr_1fr_auto]';
      const pageOptions = [...document.querySelectorAll('[data-page-submenu-select] option')]
        .map(option => ({ label: option.textContent, value: option.value }))
        .filter((option, index, all) => option.value && all.findIndex(entry => entry.value === option.value) === index);
      const optionsHtml = pageOptions.map(option => `<option value="${String(option.value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">${String(option.label).replace(/</g, '&lt;').replace(/>/g, '&gt;')}</option>`).join('');
      row.innerHTML = `<input class="form-control text-sm" name="submenu_label_${button.dataset.addSubmenu}" maxlength="60" placeholder="Nama submenu"><select class="form-control text-sm" name="submenu_href_${button.dataset.addSubmenu}" data-page-submenu-select><option value="">Pilih halaman</option>${optionsHtml}</select><div class="flex items-center gap-1"><button type="button" data-submenu-move="up" class="grid h-10 w-10 place-items-center rounded border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-40" aria-label="Pindahkan submenu ke atas" title="Pindahkan ke atas"><i class="fas fa-arrow-up" aria-hidden="true"></i></button><button type="button" data-submenu-move="down" class="grid h-10 w-10 place-items-center rounded border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-40" aria-label="Pindahkan submenu ke bawah" title="Pindahkan ke bawah"><i class="fas fa-arrow-down" aria-hidden="true"></i></button><button type="button" data-remove-submenu class="grid h-10 w-10 place-items-center rounded border border-red-200 text-red-600 hover:bg-red-50" aria-label="Hapus submenu"><i class="fas fa-trash" aria-hidden="true"></i></button></div>`;
      list.appendChild(row);
      const select = row.querySelector('[data-page-submenu-select]');
      select?.addEventListener('change', () => {
        const labelInput = row.querySelector('input[name^="submenu_label_"]');
        if (labelInput && !labelInput.value.trim()) labelInput.value = select.selectedOptions[0]?.textContent?.trim() || '';
      });
      refreshSubmenuMoveButtons(list);
    });
  });
  const refreshSubmenuMoveButtons = list => {
    const rows = [...list.querySelectorAll(':scope > [data-submenu-row]')];
    rows.forEach((row, index) => {
      const upButton = row.querySelector('[data-submenu-move="up"]');
      const downButton = row.querySelector('[data-submenu-move="down"]');
      if (upButton) upButton.disabled = index === 0;
      if (downButton) downButton.disabled = index === rows.length - 1;
    });
  };
  document.querySelectorAll('[data-submenu-list]').forEach(list => {
    refreshSubmenuMoveButtons(list);
    list.addEventListener('click', async event => {
      const moveButton = event.target.closest('[data-submenu-move]');
      if (moveButton && list.contains(moveButton)) {
        const row = moveButton.closest('[data-submenu-row]');
        const sibling = moveButton.dataset.submenuMove === 'up' ? row?.previousElementSibling : row?.nextElementSibling;
        if (row && sibling) {
          if (moveButton.dataset.submenuMove === 'up') list.insertBefore(row, sibling);
          else list.insertBefore(sibling, row);
          refreshSubmenuMoveButtons(list);
        }
        return;
      }
      const removeButton = event.target.closest('[data-remove-submenu]');
      if (removeButton) {
        const row = removeButton.closest('[data-submenu-row]');
        const label = row?.querySelector('input[name^="submenu_label_"]')?.value.trim() || 'submenu ini';
        if (!await requestDeleteConfirmation(`Hapus ${label} dari submenu?`)) return;
        row?.remove();
        refreshSubmenuMoveButtons(list);
      }
    });
  });
  document.querySelectorAll('[data-page-submenu-select]').forEach(select => {
    select.addEventListener('change', () => {
      if (!select.value) return;
      const row = select.closest('[data-submenu-row]');
      const labelInput = row?.querySelector('input[name^="submenu_label_"]');
      if (labelInput && !labelInput.value.trim()) labelInput.value = select.selectedOptions[0]?.textContent?.trim() || '';
    });
  });
  const togglePageForm = document.getElementById('toggle-page-form');
  const pageEditor = document.getElementById('page-editor');
  togglePageForm?.addEventListener('click', () => {
    pageEditor?.classList.toggle('hidden');
  });
  const pageCanvas = document.getElementById('page-builder-canvas');
  const pageContentInput = document.getElementById('page-builder-content');
  const pageTitleInput = document.getElementById('page-title-input');
  const syncPageBuilder = () => {
    if (pageCanvas && pageContentInput) pageContentInput.value = pageCanvas.innerHTML;
  };
  pageCanvas?.addEventListener('input', syncPageBuilder);
  document.getElementById('page-builder-form')?.addEventListener('submit', syncPageBuilder);

  const makePageBlock = (kind) => {
    const blockTemplates = {
      text: '<h3>Judul paragraf</h3><p>Tulis isi informasi desa di sini.</p>',
      heading: '<h2>Judul bagian baru</h2>',
      image: '<figure><img src="/theme/images/backgrounds/inner-banner-team-bg.jpg" alt="Gambar halaman" style="width:100%;border-radius:6px"><figcaption>Keterangan gambar</figcaption></figure>',
      columns: '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px"><div><h3>Kolom pertama</h3><p>Isi kolom pertama.</p></div><div><h3>Kolom kedua</h3><p>Isi kolom kedua.</p></div></div>',
      card: '<div style="border:1px solid #e2e8f0;border-radius:6px;padding:24px"><h3>Kartu informasi</h3><p>Tambahkan detail singkat pada kartu ini.</p></div>',
      cta: '<p><a href="#" style="display:inline-block;background:#267f69;color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none">Tombol aksi</a></p>',
      divider: '<hr style="border:0;border-top:1px solid #cbd5e1;margin:24px 0">',
      table: '<table style="width:100%;border-collapse:collapse"><tbody><tr><th style="border:1px solid #cbd5e1;padding:10px">Judul</th><th style="border:1px solid #cbd5e1;padding:10px">Keterangan</th></tr><tr><td style="border:1px solid #cbd5e1;padding:10px">Data 1</td><td style="border:1px solid #cbd5e1;padding:10px">Isi data</td></tr></tbody></table>',
      quote: '<blockquote style="border-left:4px solid #267f69;padding-left:16px;font-style:italic">Masukkan kutipan atau pesan penting di sini.</blockquote>'
    };
    const wrapper = document.createElement('section');
    wrapper.className = 'page-builder-block relative my-3 border border-transparent p-2 outline-none hover:border-dashed hover:border-slate-300';
    wrapper.draggable = true;
    wrapper.dataset.pageBuilderBlock = kind;
    wrapper.innerHTML = `<div class="page-block-actions absolute right-1 top-1 z-10 hidden gap-1 rounded border border-slate-200 bg-white p-1 shadow-sm group-hover:flex">${['up','down','delete'].map(action => `<button type="button" data-page-block-action="${action}" class="grid h-7 w-7 place-items-center rounded text-slate-500 hover:bg-slate-100" title="${action}"><i class="fas fa-${action === 'up' ? 'arrow-up' : action === 'down' ? 'arrow-down' : 'trash'} text-xs"></i></button>`).join('')}</div>${blockTemplates[kind] || blockTemplates.text}`;
    pageCanvas?.appendChild(wrapper);
    syncPageBuilder();
  };

  document.querySelectorAll('[data-page-block]').forEach(button => {
    button.addEventListener('click', () => makePageBlock(button.dataset.pageBlock));
  });
  document.querySelectorAll('[data-page-command]').forEach(button => {
    button.addEventListener('click', () => {
      pageCanvas?.focus();
      const command = button.dataset.pageCommand;
      if (command === 'createLink') {
        const url = window.prompt('Masukkan URL tautan:');
        if (url) document.execCommand(command, false, url);
      } else document.execCommand(command, false);
      syncPageBuilder();
    });
  });

  pageCanvas?.addEventListener('mouseover', event => {
    const block = event.target.closest('.page-builder-block');
    block?.querySelector('.page-block-actions')?.classList.remove('hidden');
  });
  pageCanvas?.addEventListener('mouseout', event => {
    const block = event.target.closest('.page-builder-block');
    if (block && !block.contains(event.relatedTarget)) block.querySelector('.page-block-actions')?.classList.add('hidden');
  });
  pageCanvas?.addEventListener('click', async event => {
    const actionButton = event.target.closest('[data-page-block-action]');
    if (!actionButton) return;
    const block = actionButton.closest('.page-builder-block');
    if (!block) return;
    const action = actionButton.dataset.pageBlockAction;
    if (action === 'delete') {
      if (await requestDeleteConfirmation('Hapus blok ini dari halaman?')) block.remove();
    } else if (action === 'up' && block.previousElementSibling) {
      pageCanvas.insertBefore(block, block.previousElementSibling);
    } else if (action === 'down' && block.nextElementSibling) {
      pageCanvas.insertBefore(block.nextElementSibling, block);
    }
    syncPageBuilder();
  });
  let draggedPageBlock = null;
  pageCanvas?.addEventListener('dragstart', event => {
    draggedPageBlock = event.target.closest('.page-builder-block');
  });
  pageCanvas?.addEventListener('dragover', event => event.preventDefault());
  pageCanvas?.addEventListener('drop', event => {
    event.preventDefault();
    const target = event.target.closest('.page-builder-block');
    if (draggedPageBlock && target && draggedPageBlock !== target) {
      const rect = target.getBoundingClientRect();
      if (event.clientY > rect.top + rect.height / 2) pageCanvas.insertBefore(draggedPageBlock, target.nextSibling);
      else pageCanvas.insertBefore(draggedPageBlock, target);
      syncPageBuilder();
    }
  });

  const pageTemplates = {
    profile: '<h1>Judul Profil</h1><p>Ringkasan singkat profil desa.</p><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px"><section><h2>Visi</h2><p>Tuliskan visi desa.</p></section><section><h2>Misi</h2><p>Tuliskan misi desa.</p></section></div>',
    'two-column': '<h1>Judul halaman</h1><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:32px"><section><h2>Kolom pertama</h2><p>Tambahkan konten.</p></section><section><h2>Kolom kedua</h2><p>Tambahkan konten.</p></section></div>',
    cards: '<h1>Informasi Desa</h1><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px"><section style="border:1px solid #e2e8f0;padding:20px;border-radius:6px"><h3>Kartu 1</h3><p>Deskripsi.</p></section><section style="border:1px solid #e2e8f0;padding:20px;border-radius:6px"><h3>Kartu 2</h3><p>Deskripsi.</p></section><section style="border:1px solid #e2e8f0;padding:20px;border-radius:6px"><h3>Kartu 3</h3><p>Deskripsi.</p></section></div>',
    government: '<h1>Struktur dan Pelayanan</h1><p>Informasi organisasi dan layanan desa.</p><table style="width:100%;border-collapse:collapse"><tbody><tr><th style="border:1px solid #cbd5e1;padding:10px">Layanan</th><th style="border:1px solid #cbd5e1;padding:10px">Keterangan</th></tr><tr><td style="border:1px solid #cbd5e1;padding:10px">Pelayanan administrasi</td><td style="border:1px solid #cbd5e1;padding:10px">Tambahkan keterangan</td></tr></tbody></table>'
  };
  document.querySelectorAll('[data-page-template]').forEach(button => {
    button.addEventListener('click', () => {
      if (pageCanvas) {
        pageCanvas.innerHTML = pageTemplates[button.dataset.pageTemplate] || '';
        syncPageBuilder();
      }
    });
  });

  document.getElementById('page-preview-toggle')?.addEventListener('click', () => {
    syncPageBuilder();
    let preview = document.getElementById('page-live-preview');
    if (!preview) {
      preview = document.createElement('div');
      preview.id = 'page-live-preview';
      preview.className = 'fixed inset-0 z-[80] grid place-items-center bg-slate-950/70 p-4';
      preview.innerHTML = '<div class="h-[90vh] w-full max-w-5xl overflow-auto rounded-md bg-white shadow-2xl"><header class="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3"><strong>Pratinjau halaman</strong><button type="button" data-close-page-preview class="grid h-9 w-9 place-items-center rounded text-slate-500 hover:bg-slate-100"><i class="fas fa-times"></i></button></header><main class="mx-auto max-w-4xl px-8 py-10"><h1 id="page-preview-title" class="public-title text-4xl font-bold"></h1><div id="page-preview-content" class="prose-content mt-8"></div></main></div>';
      document.body.appendChild(preview);
      preview.querySelector('[data-close-page-preview]')?.addEventListener('click', () => preview.remove());
    }
    preview.querySelector('#page-preview-title').textContent = pageTitleInput?.value || 'Judul halaman';
    preview.querySelector('#page-preview-content').innerHTML = pageCanvas?.innerHTML || '';
  });
  const odooCanvas = document.getElementById('odoo-canvas');
  const odooStateInput = document.getElementById('odoo-state-json');
  const odooContentInput = document.getElementById('page-builder-content');
  if (odooCanvas) {
    const odooKey = `odoo-page-builder:${window.location.pathname}`;
    let odooBlocks = [];
    let odooHistory = [];
    let odooFuture = [];
    let odooSelected = null;
    let odooDragged = null;

    const odooTemplate = type => {
      const templates = {
        intro: { title: 'Judul utama', text: 'Ringkasan singkat informasi desa yang dapat diedit langsung.' },
        columns: { title: 'Judul kolom', text: 'Tambahkan dua atau lebih kolom konten.' },
        content: { title: 'Konten halaman', text: 'Tuliskan isi konten di sini.' },
        text: { title: 'Judul teks', text: 'Paragraf dapat diedit langsung pada kanvas.' },
        image: { title: 'Gambar', text: '', src: '/theme/images/backgrounds/inner-banner-team-bg.jpg' },
        people: { title: 'Tim desa', text: 'Tambahkan informasi orang atau aparatur.' },
        form: { title: 'Hubungi kami', text: 'Nama\nEmail\nPesan' },
        social: { title: 'Ikuti kami', text: 'Facebook  Instagram  YouTube' },
        commerce: { title: 'Produk desa', text: 'Produk unggulan dan layanan warga.' },
        blog: { title: 'Berita terbaru', text: 'Tambahkan informasi atau artikel.' },
        event: { title: 'Agenda desa', text: 'Tanggal\nLokasi\nKeterangan acara' },
        appointment: { title: 'Janji layanan', text: 'Pilih tanggal dan layanan.' },
        button: { title: 'Pelajari lebih lanjut', text: '' },
        divider: { title: '', text: '' },
        video: { title: 'Video', text: '' },
        icon: { title: 'Ikon layanan', text: '' },
        accordion: { title: 'Pertanyaan umum', text: 'Tambahkan jawaban.' },
        alert: { title: 'Informasi penting', text: 'Pesan pemberitahuan.' },
        list: { title: 'Daftar layanan', text: 'Layanan pertama\nLayanan kedua\nLayanan ketiga' },
        rating: { title: 'Penilaian', text: '★★★★★' },
        card: { title: 'Kartu informasi', text: 'Deskripsi singkat pada kartu.' },
        search: { title: 'Cari informasi', text: '' },
        quote: { title: '', text: 'Masukkan kutipan atau pesan penting.' },
        number: { title: 'Statistik', text: '1250' },
        countdown: { title: 'Hitung mundur', text: '00 Hari 00 Jam' },
        map: { title: 'Lokasi desa', text: 'Desa Panyingkiran' },
        share: { title: 'Bagikan', text: '' }
      };
      return templates[type] || { title: 'Blok baru', text: 'Edit teks langsung di kanvas.' };
    };

    const makeBlock = type => ({ id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, type, props: odooTemplate(type), style: { background: '#ffffff', paddingY: 32, paddingX: 32, border: 0, radius: 6, shadow: 0, width: 960, visible: true }, children: [] });

    const initialRaw = localStorage.getItem(odooKey) || odooStateInput?.value || ''; 
    try { odooBlocks = initialRaw ? JSON.parse(initialRaw) : []; } catch { odooBlocks = []; }
    if (!odooBlocks.length) odooBlocks = [];

    const snapshot = () => JSON.stringify(odooBlocks);
    const pushHistory = () => { odooHistory.push(snapshot()); if (odooHistory.length > 40) odooHistory.shift(); odooFuture = []; };

    const blockHtml = block => {
      const props = block.props || {};
      const style = block.style || {};
      const styleText = `background:${style.background || '#fff'};padding:${style.paddingY || 32}px ${style.paddingX || 32}px;border-radius:${style.radius || 6}px;box-shadow:${style.shadow ? '0 8px 24px rgba(15,23,42,.12)' : 'none'};${style.visible === false ? 'display:none;' : ''}`;
      const title = props.title || '';
      const text = props.text || '';
      const inner = ['columns','content','text','intro','people','blog','event','appointment','commerce','form','social','alert','list','rating','card','accordion','countdown','number','map'].includes(block.type)
        ? `<h2 contenteditable="true" data-odoo-field="title">${title}</h2>${text ? `<div contenteditable="true" data-odoo-field="text">${text.replace(/\n/g,'<br>')}</div>` : ''}`
        : block.type === 'image' ? `<figure><img src="${props.src || '/theme/images/backgrounds/inner-banner-team-bg.jpg'}" alt="${title}" style="width:100%;border-radius:6px"><figcaption contenteditable="true" data-odoo-field="title">${title}</figcaption></figure>`
        : block.type === 'button' ? `<p><a href="#" contenteditable="true" data-odoo-field="title" style="display:inline-block;padding:10px 18px;border-radius:4px;background:#267f69;color:#fff;text-decoration:none">${title}</a></p>`
        : block.type === 'divider' ? '<hr>'
        : block.type === 'video' ? '<div style="aspect-ratio:16/9;background:#dde6e2;display:grid;place-items:center"><i class="fas fa-play-circle" style="font-size:42px;color:#64748b"></i></div>'
        : block.type === 'quote' ? `<blockquote contenteditable="true" data-odoo-field="text">${text}</blockquote>`
        : `<div contenteditable="true" data-odoo-field="title">${title || 'Widget baru'}</div>`;
      return `<section class="odoo-block ${odooSelected === block.id ? 'is-selected' : ''}" data-odoo-id="${block.id}" draggable="true" style="${styleText}"><div class="odoo-block-toolbar"><button type="button" data-odoo-action="up" title="Naik"><i class="fas fa-arrow-up"></i></button><button type="button" data-odoo-action="down" title="Turun"><i class="fas fa-arrow-down"></i></button><button type="button" data-odoo-action="duplicate" title="Duplikat"><i class="fas fa-copy"></i></button><button type="button" data-odoo-action="delete" title="Hapus"><i class="fas fa-trash"></i></button></div>${inner}</section>`;
    };

    const renderOdoo = () => {
      odooCanvas.innerHTML = odooBlocks.length ? '' : '<div id="odoo-empty-dropzone" class="odoo-empty-dropzone"><i class="fas fa-plus-circle"></i><strong>Seret blok ke sini</strong><span>atau pilih blok dari panel kiri</span></div>';
      odooBlocks.forEach(block => odooCanvas.insertAdjacentHTML('beforeend', blockHtml(block)));
      odooStateInput.value = JSON.stringify(odooBlocks);
      odooContentInput.value = odooCanvas.innerHTML;
      localStorage.setItem(odooKey, JSON.stringify(odooBlocks));
    };

    document.querySelectorAll('[data-odoo-tab]').forEach(tab => tab.addEventListener('click', () => {
      document.querySelectorAll('[data-odoo-tab]').forEach(item => item.classList.toggle('is-active', item === tab));
      document.querySelectorAll('[data-odoo-panel]').forEach(panel => panel.classList.toggle('is-active', panel.dataset.odooPanel === tab.dataset.odooTab));
    }));

    let odooPaletteDragged = '';
    document.querySelectorAll('[data-odoo-block]').forEach(button => {
      button.draggable = true;
      button.addEventListener('dragstart', () => { odooPaletteDragged = button.dataset.odooBlock; });
      button.addEventListener('click', () => {
      pushHistory();
      const block = makeBlock(button.dataset.odooBlock);
      odooBlocks.push(block); odooSelected = block.id; renderOdoo();
      });
    });

    document.getElementById('odoo-block-search')?.addEventListener('input', event => {
      const query = event.target.value.trim().toLocaleLowerCase('id');
      document.querySelectorAll('[data-odoo-panel="blocks"] button[data-odoo-block]').forEach(button => { button.hidden = !button.textContent.toLocaleLowerCase('id').includes(query); });
    });

    odooCanvas.addEventListener('click', async event => {
      const action = event.target.closest('[data-odoo-action]')?.dataset.odooAction;
      const blockElement = event.target.closest('[data-odoo-id]');
      if (!blockElement) return;
      const id = blockElement.dataset.odooId;
      odooSelected = id;
      if (action) {
        const index = odooBlocks.findIndex(block => block.id === id); if (index < 0) return;
        pushHistory();
        if (action === 'delete') { if (await requestDeleteConfirmation('Hapus blok ini dari halaman?')) odooBlocks.splice(index, 1); }
        if (action === 'duplicate') odooBlocks.splice(index + 1, 0, { ...odooBlocks[index], id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}` });
        if (action === 'up' && index > 0) [odooBlocks[index - 1], odooBlocks[index]] = [odooBlocks[index], odooBlocks[index - 1]];
        if (action === 'down' && index < odooBlocks.length - 1) [odooBlocks[index + 1], odooBlocks[index]] = [odooBlocks[index], odooBlocks[index + 1]];
      }
      renderOdoo();
    });

    odooCanvas.addEventListener('input', event => {
      const blockElement = event.target.closest('[data-odoo-id]');
      if (!blockElement) return;
      const block = odooBlocks.find(entry => entry.id === blockElement.dataset.odooId);
      if (!block) return;
      const field = event.target.dataset.odooField;
      if (field) block.props[field] = event.target.innerHTML;
      odooStateInput.value = JSON.stringify(odooBlocks); odooContentInput.value = odooCanvas.innerHTML;
      localStorage.setItem(odooKey, JSON.stringify(odooBlocks));
    });

    odooCanvas.addEventListener('dragstart', event => { const element = event.target.closest('[data-odoo-id]'); if (element) odooDragged = element.dataset.odooId; });
    odooCanvas.addEventListener('dragover', event => event.preventDefault());
    odooCanvas.addEventListener('drop', event => { event.preventDefault(); const target = event.target.closest('[data-odoo-id]'); if (odooPaletteDragged) { pushHistory(); const block = makeBlock(odooPaletteDragged); if (target) { const index = odooBlocks.findIndex(entry => entry.id === target.dataset.odooId); odooBlocks.splice(index >= 0 ? index : odooBlocks.length, 0, block); } else odooBlocks.push(block); odooSelected = block.id; odooPaletteDragged = ''; renderOdoo(); return; } if (!target || target.dataset.odooId === odooDragged) return; pushHistory(); const from = odooBlocks.findIndex(block => block.id === odooDragged); const to = odooBlocks.findIndex(block => block.id === target.dataset.odooId); if (from >= 0 && to >= 0) { const [block] = odooBlocks.splice(from, 1); odooBlocks.splice(to, 0, block); renderOdoo(); } });

    document.getElementById('odoo-undo')?.addEventListener('click', () => { const previous = odooHistory.pop(); if (!previous) return; odooFuture.push(snapshot()); odooBlocks = JSON.parse(previous); renderOdoo(); });
    document.getElementById('odoo-redo')?.addEventListener('click', () => { const next = odooFuture.pop(); if (!next) return; odooHistory.push(snapshot()); odooBlocks = JSON.parse(next); renderOdoo(); });
    document.getElementById('odoo-discard')?.addEventListener('click', () => { if (!window.confirm('Buang perubahan dan muat ulang kanvas tersimpan terakhir?')) return; odooBlocks = initialRaw ? JSON.parse(initialRaw) : []; renderOdoo(); });

    document.querySelectorAll('[data-odoo-device]').forEach(button => button.addEventListener('click', () => { document.querySelectorAll('[data-odoo-device]').forEach(item => item.classList.toggle('is-active', item === button)); document.getElementById('odoo-canvas-frame')?.classList.toggle('is-mobile', button.dataset.odooDevice === 'mobile'); }));

    const applyStyle = () => {
      const selected = odooBlocks.find(block => block.id === odooSelected); if (!selected) return;
      selected.style.background = document.getElementById('odoo-background')?.value || '#ffffff'; selected.style.paddingY = Number(document.getElementById('odoo-padding-y')?.value || 32); selected.style.paddingX = Number(document.getElementById('odoo-padding-x')?.value || 32); selected.style.width = Number(document.getElementById('odoo-width')?.value || 960); selected.style.visible = document.getElementById('odoo-visible')?.checked !== false; pushHistory(); renderOdoo();
    };
    ['odoo-background','odoo-padding-y','odoo-padding-x','odoo-width','odoo-visible','odoo-layout','odoo-height'].forEach(id => document.getElementById(id)?.addEventListener('change', applyStyle));

    const applyTheme = () => {
      const primary = document.getElementById('odoo-theme-primary')?.value || '#267f69'; const secondary = document.getElementById('odoo-theme-secondary')?.value || '#ef5b2a'; const font = document.getElementById('odoo-theme-font')?.value || 'Arimo'; const gap = document.getElementById('odoo-theme-gap')?.value || 48;
      odooCanvas.style.setProperty('--odoo-primary', primary); odooCanvas.style.setProperty('--odoo-secondary', secondary); odooCanvas.style.fontFamily = font; odooCanvas.style.setProperty('--odoo-gap', `${gap}px`);
    };
    ['odoo-theme-primary','odoo-theme-secondary','odoo-theme-font','odoo-theme-gap'].forEach(id => document.getElementById(id)?.addEventListener('input', applyTheme));

    document.getElementById('odoo-ai')?.addEventListener('click', () => window.alert('AI Page Builder siap dihubungkan ke provider AI.'));
    document.getElementById('page-builder-form')?.addEventListener('submit', () => { odooStateInput.value = JSON.stringify(odooBlocks); odooContentInput.value = odooCanvas.innerHTML; localStorage.setItem(odooKey, JSON.stringify(odooBlocks)); });
    renderOdoo(); applyTheme();
  }
  document.querySelectorAll('form[data-confirm-delete]').forEach(form => {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!await requestDeleteConfirmation(form.dataset.confirmDelete || 'Hapus item ini?')) return;
      form.submit();
    });
  });
  document.querySelectorAll('[data-sortable-list]').forEach(list => {
    refreshMoveButtons(list);
    list.addEventListener('click', event => {
      const button = event.target.closest('button[data-move]');
      if (!button || !list.contains(button)) return;
      const item = button.closest('[data-sortable-item]');
      const sibling = button.dataset.move === 'up' ? item?.previousElementSibling : item?.nextElementSibling;
      if (!item || !sibling) return;
      const previousPositions = new Map([...list.children].map(element => [element, element.getBoundingClientRect().top]));
      if (button.dataset.move === 'up') list.insertBefore(item, sibling);
      else list.insertBefore(sibling, item);
      refreshMoveButtons(list);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      [...list.children].forEach(element => {
        const offset = previousPositions.get(element) - element.getBoundingClientRect().top;
        if (offset) element.animate([{ transform: `translateY(${offset}px)` }, { transform: 'translateY(0)' }], { duration: 240, easing: 'ease-out' });
      });
    });
  });

  const themeColorInput = document.getElementById('theme-color-value');
  const themeShades = document.getElementById('theme-color-shades');
  const themePresets = [...document.querySelectorAll('.theme-preset')];
  const mixHex = (first, second, amount) => {
    const channel = (hex, index) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
    const values = [0, 1, 2].map(index => Math.round(channel(first, index) * (1 - amount) + channel(second, index) * amount));
    return `#${values.map(value => value.toString(16).padStart(2, '0')).join('')}`;
  };
  const renderThemeShades = color => {
    if (!themeShades) return;
    themeShades.replaceChildren();
    for (let index = 0; index < 10; index += 1) {
      const shade = document.createElement('div');
      const shadeColor = index < 5 ? mixHex(color, '#ffffff', (5 - index) * 0.16) : mixHex(color, '#000000', (index - 4) * 0.13);
      shade.className = 'grid h-28 min-w-[72px] flex-1 place-items-center border border-slate-200 text-center';
      shade.style.backgroundColor = shadeColor;
      shade.style.color = index < 5 ? '#111827' : '#ffffff';
      shade.innerHTML = `<span class="text-3xl">${index}</span><code class="text-[10px]">${shadeColor}</code>`;
      themeShades.appendChild(shade);
    }
  };
  if (themeColorInput && themePresets.length) {
    const selectTheme = button => {
      themeColorInput.value = button.dataset.themeColor;
      themePresets.forEach(preset => {
        const selected = preset === button;
        preset.setAttribute('aria-pressed', String(selected));
        preset.classList.toggle('ring-2', selected);
        preset.classList.toggle('ring-offset-2', selected);
        preset.classList.toggle('border-slate-900', selected);
      });
      renderThemeShades(themeColorInput.value);
    };
    themePresets.forEach(button => button.addEventListener('click', () => selectTheme(button)));
    const activePreset = themePresets.find(button => button.dataset.themeColor.toLowerCase() === themeColorInput.value.toLowerCase()) || themePresets[0];
    selectTheme(activePreset);
  }

  const bumdesUnitForm = document.getElementById('bumdes-unit-form');
  document.getElementById('add-bumdes-unit')?.addEventListener('click', () => {
    bumdesUnitForm?.classList.remove('hidden');
    bumdesUnitForm?.querySelector('input[name="name"]')?.focus();
  });
  document.getElementById('cancel-bumdes-unit')?.addEventListener('click', () => bumdesUnitForm?.classList.add('hidden'));
  const applyBumdesFilters = () => {
    const query = (document.getElementById('search-bumdes-units')?.value || '').trim().toLocaleLowerCase('id');
    const category = document.getElementById('category-bumdes-units')?.value || '';
    document.querySelectorAll('[data-bumdes-unit-row]').forEach(row => {
      const nameMatch = String(row.dataset.search || '').toLocaleLowerCase('id').includes(query);
      const categoryMatch = !category || row.dataset.category === category;
      row.hidden = !(nameMatch && categoryMatch);
    });
  };
  document.getElementById('search-bumdes-units')?.addEventListener('input', applyBumdesFilters);
  document.getElementById('category-bumdes-units')?.addEventListener('change', applyBumdesFilters);

  const bumdesUnitCheckboxes = [...document.querySelectorAll('.bumdes-unit-checkbox')];
  const selectAllBumdesUnits = document.getElementById('select-all-bumdes-units');
  selectAllBumdesUnits?.addEventListener('change', () => {
    document.querySelectorAll('[data-bumdes-unit-row]:not([hidden]) .bumdes-unit-checkbox').forEach(checkbox => { checkbox.checked = selectAllBumdesUnits.checked; });
  });
  document.getElementById('delete-selected-bumdes-units')?.addEventListener('click', async () => {
    const selected = bumdesUnitCheckboxes.filter(checkbox => checkbox.checked);
    if (!selected.length) return window.alert('Pilih minimal satu unit usaha.');
    if (!await requestDeleteConfirmation(`Hapus ${selected.length} unit usaha terpilih?`)) return;
    const form = document.getElementById('bumdes-bulk-delete-form');
    selected.forEach(checkbox => {
      const input = document.createElement('input'); input.type = 'hidden'; input.name = 'ids'; input.value = checkbox.value; form?.appendChild(input);
    });
    form?.submit();
  });

  const bumdesTransactions = document.getElementById('bumdes-transactions');
  const bumdesTransactionTemplate = document.getElementById('bumdes-transaction-template');
  document.getElementById('add-bumdes-transaction')?.addEventListener('click', () => {
    const row = bumdesTransactionTemplate?.content.firstElementChild.cloneNode(true);
    if (row) {
      bumdesTransactions?.appendChild(row);
      document.getElementById('bumdes-no-transactions')?.remove();
      row.querySelector('input')?.focus();
    }
  });
  bumdesTransactions?.addEventListener('click', event => {
    const removeButton = event.target.closest('[data-remove-bumdes-transaction]');
    if (!removeButton) return;
    removeButton.closest('[data-bumdes-transaction]')?.remove();
  });

  const apbItemList = document.getElementById('apb-item-list');
  const apbItemTemplate = document.getElementById('apb-item-template');
  document.querySelector('[data-apb-year-select]')?.addEventListener('change', event => {
    const select = event.currentTarget;
    window.location.href = `/admin/apb/${select.dataset.category}/${select.value}/${select.dataset.section}`;
  });
  document.getElementById('add-apb-item')?.addEventListener('click', () => {
    const item = apbItemTemplate?.content.firstElementChild.cloneNode(true);
    if (!item || !apbItemList) return;
    apbItemList.appendChild(item);
    item.querySelector('input[name="titles"]')?.focus();
  });
  apbItemList?.addEventListener('click', event => {
    const removeButton = event.target.closest('[data-remove-apb-item]');
    if (!removeButton) return;
    const item = removeButton.closest('[data-apb-item]');
    if (apbItemList.querySelectorAll('[data-apb-item]').length > 1) item?.remove();
    else item?.querySelectorAll('input').forEach(input => { input.value = ''; });
  });

  const bannerUploadList = document.getElementById('home-banner-upload-list');
  const addBannerImageButton = document.getElementById('add-home-banner-image');
  addBannerImageButton?.addEventListener('click', () => {
    if (!bannerUploadList) return;
    const nextNumber = bannerUploadList.querySelectorAll('input[type="file"]').length + 1;
    if (nextNumber > 18) return;
    const label = document.createElement('label');
    label.className = 'block text-sm font-bold text-slate-600';
    label.innerHTML = `Foto ${nextNumber}<input class="form-control mt-1 font-normal" type="file" name="banner_images" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp">`;
    bannerUploadList.appendChild(label);
    if (nextNumber === 18) addBannerImageButton.disabled = true;
  });

  const successToast = document.querySelector('#admin-notice.admin-toast');
  if (successToast) {
    window.setTimeout(() => {
      successToast.classList.add('is-leaving');
      window.setTimeout(() => successToast.remove(), 250);
    }, 3000);
  }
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
  if (adminNav && !adminNav.querySelector('a[href="/admin/beranda"]')) {
    const homeSectionsLink = document.createElement('a');
    homeSectionsLink.href = '/admin/beranda';
    homeSectionsLink.className = 'flex items-center gap-3 rounded px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50';
    homeSectionsLink.innerHTML = '<i class="fas fa-home w-4" aria-hidden="true"></i>Tampilan Beranda';
    if (window.location.pathname === '/admin/beranda') homeSectionsLink.classList.add('active');
    adminNav.appendChild(homeSectionsLink);
  }
  if (adminNav && !adminNav.querySelector('a[href="/admin/sampah"]')) {
    const trashLink = document.createElement('a');
    trashLink.href = '/admin/sampah';
    trashLink.dataset.trashNav = '';
    trashLink.className = 'flex items-center gap-3 rounded px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50';
    trashLink.innerHTML = '<i class="fas fa-trash w-4" aria-hidden="true"></i>Sampah';
    if (window.location.pathname === '/admin/sampah') trashLink.classList.add('active');
    adminNav.appendChild(trashLink);
  }
  if (adminNav) {
    [
      ['/admin/bumdes/unit-usaha', 'Unit Usaha', 'fa-store'],
      ['/admin/bumdes/keuangan', 'Keuangan BUMDes', 'fa-coins'],
      ['/admin/pengaturan/tema-warna', 'Tema Warna', 'fa-palette'],
      ['/admin/pengaturan/manajemen-menu', 'Manajemen Menu', 'fa-list-ol'],
      ['/admin/pengaturan/manajemen-halaman', 'Manajemen Halaman', 'fa-file-alt']
    ].forEach(([href, label, icon]) => {
      if (adminNav.querySelector(`a[href="${href}"]`)) return;
      const link = document.createElement('a');
      link.href = href;
      link.className = 'flex items-center gap-3 rounded px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50';
      link.innerHTML = `<i class="fas ${icon} w-4" aria-hidden="true"></i>${label}`;
      if (window.location.pathname === href) link.classList.add('active');
      adminNav.appendChild(link);
    });
    adminNav.querySelector('a[href="/admin/infografis"]')?.remove();
    [
      ['/admin/data/kependudukan', 'Kependudukan', 'fa-users'],
      ['/admin/data/stunting', 'Stunting', 'fa-chart-bar'],
      ['/admin/data/bansos', 'Bansos', 'fa-box-open'],
      ['/admin/data/indeks-desa', 'Indeks Desa', 'fa-chart-line'],
      ['/admin/data/sdgs', 'SDGs', 'fa-list-ol'],
      ['/admin/potensi', 'Potensi Desa', 'fa-seedling']
    ].forEach(([href, label, icon]) => {
      if (adminNav.querySelector(`a[href="${href}"]`)) return;
      const link = document.createElement('a');
      link.href = href;
      link.dataset.dataSectionNav = '';
      link.className = 'flex items-center gap-3 rounded px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50';
      link.innerHTML = `<i class="fas ${icon} w-4" aria-hidden="true"></i>${label}`;
      if (window.location.pathname === href) link.classList.add('active');
      adminNav.appendChild(link);
    });
  }
  if (adminNav && !adminNav.dataset.grouped) {
    const dashboardLink = adminNav.querySelector('a[href="/admin"]');
    const remainingLinks = [...adminNav.querySelectorAll('a')].filter(link => link !== dashboardLink);
    const groups = [
      ['Konten & informasi', ['/admin/berita', '/admin/produk-hukum', '/admin/informasi-publik']],
      ['Profil & pemerintahan', ['/admin/profil-wilayah', '/admin/profil-visimisi', '/admin/profil-sejarah', '/admin/sambutan', '/admin/pemerintah', '/admin/sotk']],
      ['Tampilan publik', ['/admin/beranda', '/admin/banners', '/admin/galeri']],
      ['Data Desa', ['/admin/data/kependudukan', '/admin/data/stunting', '/admin/data/bansos', '/admin/data/indeks-desa', '/admin/data/sdgs', '/admin/apb', '/admin/listing', '/admin/pembangunan', '/admin/wisata', '/admin/potensi']],
      ['BUMDes', ['/admin/bumdes/unit-usaha', '/admin/bumdes/keuangan']],
      ['Layanan warga', ['/admin/pengaduan', '/admin/komentar', '/admin/umkm']],
      ['Pengaturan', ['/admin/pengaturan/tema-warna', '/admin/pengaturan/manajemen-menu', '/admin/pengaturan/manajemen-halaman']],
      ['Pemulihan', ['/admin/sampah']]
    ];
    adminNav.replaceChildren();
    if (dashboardLink) adminNav.appendChild(dashboardLink);
    groups.forEach(([label, paths]) => {
      const links = paths.map(path => remainingLinks.find(link => new URL(link.href).pathname === path)).filter(Boolean);
      if (!links.length) return;
      const key = `admin-group-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const collapsed = localStorage.getItem(key) === 'collapsed';
      const heading = document.createElement('button');
      heading.type = 'button';
      heading.className = 'admin-nav-group mt-3 flex w-full items-center justify-between rounded px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-emerald-100/75 hover:bg-white/5 hover:text-white';
      heading.setAttribute('aria-expanded', String(!collapsed));
      heading.innerHTML = `<span>${label}</span><i class="fas fa-chevron-down text-[9px] transition-transform ${collapsed ? '-rotate-90' : ''}" aria-hidden="true"></i>`;
      const linkGroup = document.createElement('div');
      linkGroup.className = `admin-nav-group-links ${collapsed ? 'is-collapsed' : ''}`;
      const linkGroupInner = document.createElement('div');
      linkGroupInner.className = 'admin-nav-group-inner space-y-1';
      linkGroup.appendChild(linkGroupInner);
      heading.addEventListener('click', () => {
        const isOpen = heading.getAttribute('aria-expanded') === 'true';
        heading.setAttribute('aria-expanded', String(!isOpen));
        linkGroup.classList.toggle('is-collapsed', isOpen);
        heading.querySelector('i')?.classList.toggle('-rotate-90', isOpen);
        localStorage.setItem(key, isOpen ? 'collapsed' : 'expanded');
      });
      adminNav.appendChild(heading);
      adminNav.appendChild(linkGroup);
      links.forEach(link => {
        linkGroupInner.appendChild(link);
        remainingLinks.splice(remainingLinks.indexOf(link), 1);
      });
    });
    remainingLinks.forEach(link => adminNav.appendChild(link));
    adminNav.dataset.grouped = 'true';
  }
  const menuCountsElement = document.getElementById('admin-menu-counts');
  if (adminNav && menuCountsElement) {
    const menuCounts = JSON.parse(menuCountsElement.textContent || '{}');
    [['/admin/berita', menuCounts.draftNews, 'berita draf'], ['/admin/pengaduan', menuCounts.pendingComplaints, 'pengaduan menunggu'], ['/admin/komentar', menuCounts.pendingComments, 'komentar menunggu moderasi']]
      .forEach(([href, count, label]) => {
        const link = adminNav.querySelector(`a[href="${href}"]`);
        const value = Number(count || 0);
        if (!link || value < 1) return;
        const badge = document.createElement('span');
        badge.className = 'ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800';
        badge.textContent = String(value);
        badge.setAttribute('aria-label', `${value} ${label}`);
        link.appendChild(badge);
      });
  }
  const dashboardMain = document.querySelector('main');
  const dashboardSummary = dashboardMain?.querySelector('div.grid.gap-4');
  if (dashboardMain && dashboardSummary && document.querySelector('header h1')?.textContent.trim() === 'Dashboard') {
    fetch('/admin/api/dashboard-readiness').then(response => response.ok ? response.json() : null).then(data => {
      if (!data) return;
      const readinessPanel = document.createElement('div');
      readinessPanel.className = 'mt-6 grid gap-5 xl:grid-cols-[1fr_320px]';
      const checksSection = document.createElement('section');
      checksSection.className = 'border border-slate-200 bg-white p-5';
      const checksHeader = document.createElement('div');
      checksHeader.className = 'flex flex-wrap items-start justify-between gap-3';
      const checksTitle = document.createElement('div');
      const heading = document.createElement('h2');
      heading.className = 'text-lg font-bold';
      heading.textContent = 'Kesiapan publikasi';
      const description = document.createElement('p');
      description.className = 'mt-1 text-sm text-slate-500';
      description.textContent = 'Lengkapi pemeriksaan penting sebelum informasi ditayangkan.';
      checksTitle.append(heading, description);
      const progress = document.createElement('span');
      progress.className = 'rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800';
      progress.textContent = `${data.readyCount} dari ${data.totalChecks} siap`;
      checksHeader.append(checksTitle, progress);
      const checksList = document.createElement('div');
      checksList.className = 'mt-4 divide-y divide-slate-100';
      data.checks.forEach(check => {
        const link = document.createElement('a');
        link.href = check.href;
        link.className = 'flex items-start gap-3 py-3 hover:bg-slate-50';
        const icon = document.createElement('i');
        icon.className = `fas ${check.ready ? 'fa-check-circle text-emerald-600' : 'fa-exclamation-circle text-amber-600'} mt-0.5`;
        icon.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.className = 'min-w-0';
        const label = document.createElement('strong');
        label.className = 'block text-sm text-desa-ink';
        label.textContent = check.label;
        const detail = document.createElement('span');
        detail.className = 'mt-1 block text-xs text-slate-500';
        detail.textContent = check.detail;
        text.append(label, detail);
        link.append(icon, text);
        checksList.appendChild(link);
      });
      const sampleNotice = document.createElement('p');
      sampleNotice.className = 'mt-4 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900';
      sampleNotice.textContent = data.sampleNotice;
      checksSection.append(checksHeader, checksList, sampleNotice);

      const workflowSection = document.createElement('aside');
      workflowSection.className = 'border border-slate-200 bg-white p-5';
      const workflowHeading = document.createElement('h2');
      workflowHeading.className = 'text-lg font-bold';
      workflowHeading.textContent = 'Perlu ditindaklanjuti';
      const workflowList = document.createElement('div');
      workflowList.className = 'mt-4 divide-y divide-slate-100';
      [['/admin/berita', 'Berita draf', data.draftNews], ['/admin/komentar', 'Komentar menunggu', data.pendingComments]].forEach(([href, label, count]) => {
        const link = document.createElement('a');
        link.href = href;
        link.className = 'flex items-center justify-between gap-3 py-3 text-sm hover:text-desa-green';
        const name = document.createElement('span');
        name.textContent = label;
        const value = document.createElement('strong');
        value.className = 'rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-800';
        value.textContent = String(count || 0);
        link.append(name, value);
        workflowList.appendChild(link);
      });
      workflowSection.append(workflowHeading, workflowList);
      readinessPanel.append(checksSection, workflowSection);
      dashboardSummary.insertAdjacentElement('afterend', readinessPanel);
    }).catch(() => {});
  }

  const moneyInputSelector = 'input[name="price"], input[name="budget"], input[name="realization"], input[name="budgets"], input[name="realizations"]';
  const formatMoneyInput = (input, restoreCaret = false) => {
    const raw = String(input.value || '');
    const cursor = input.selectionStart ?? raw.length;
    const digitsBeforeCursor = raw.slice(0, cursor).replace(/\D/g, '').length;
    const digits = raw.replace(/\D/g, '');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.value = digits ? Number(digits).toLocaleString('id-ID').replace(/,/g, '.') : '';
    if (restoreCaret && document.activeElement === input) {
      let nextCursor = 0;
      let digitCount = 0;
      while (nextCursor < input.value.length && digitCount < digitsBeforeCursor) {
        if (/\d/.test(input.value[nextCursor])) digitCount += 1;
        nextCursor += 1;
      }
      input.setSelectionRange(nextCursor, nextCursor);
    }
  };
  document.querySelectorAll(moneyInputSelector).forEach(input => formatMoneyInput(input));
  document.addEventListener('input', event => {
    if (event.target instanceof HTMLInputElement && event.target.matches(moneyInputSelector)) formatMoneyInput(event.target, true);
  });
  document.addEventListener('focusout', event => {
    if (event.target instanceof HTMLInputElement && event.target.matches(moneyInputSelector)) formatMoneyInput(event.target);
  });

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
      const size = String(event.target.value);
      document.execCommand('styleWithCSS', false, true);
      document.execCommand('fontSize', false, '7');
      const fonts = editor.queryElements || editor.querySelectorAll('font[size="7"]');
      editor.querySelectorAll('font[size="7"]').forEach(font => {
        font.removeAttribute('size');
        font.style.fontSize = `${size}px`;
      });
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
  document.getElementById('delete-selected-news')?.addEventListener('click', async () => {
    const selected = newsCheckboxes.filter(box => box.checked);
    if (!selected.length) return window.alert('Pilih minimal satu berita.');
    if (!await requestDeleteConfirmation(`Hapus ${selected.length} berita terpilih? Item bisa dipulihkan dari Sampah.`)) return;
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
  document.getElementById('delete-selected-complaints')?.addEventListener('click', async () => {
    const selected = complaintCheckboxes.filter(box => box.checked);
    if (!selected.length) return window.alert('Pilih minimal satu pengaduan.');
    if (!await requestDeleteConfirmation(`Hapus ${selected.length} pengaduan terpilih? Item bisa dipulihkan dari Sampah.`)) return;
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
  document.getElementById('delete-selected-news-comments')?.addEventListener('click', async () => {
    const selected = newsCommentCheckboxes.filter(box => box.checked);
    if (!selected.length) return window.alert('Pilih minimal satu komentar.');
    if (!await requestDeleteConfirmation(`Hapus ${selected.length} komentar terpilih? Item bisa dipulihkan dari Sampah.`)) return;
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

  const imagePreview = document.createElement('div');
  imagePreview.className = 'fixed inset-0 z-[260] hidden items-center justify-center bg-slate-950/80 p-5';
  imagePreview.innerHTML = '<button type="button" class="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full border border-white/40 bg-slate-900/60 text-white" aria-label="Tutup preview"><i class="fas fa-times"></i></button><img class="max-h-[85vh] max-w-[92vw] rounded-md object-contain shadow-2xl" src="" alt="Preview gambar"><p class="absolute bottom-5 max-w-[90vw] rounded bg-slate-950/70 px-4 py-2 text-center text-sm text-white"></p>';
  document.body.appendChild(imagePreview);
  const closeImagePreview = () => { imagePreview.classList.add('hidden'); imagePreview.classList.remove('flex'); document.body.classList.remove('overflow-hidden'); };
  imagePreview.querySelector('button')?.addEventListener('click', closeImagePreview);
  imagePreview.addEventListener('click', event => { if (event.target === imagePreview) closeImagePreview(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !imagePreview.classList.contains('hidden')) closeImagePreview(); });

  const aparaturBannerModal = document.getElementById('aparatur-banner-modal');
  const openAparaturBannerModal = () => {
    if (!aparaturBannerModal) return;
    aparaturBannerModal.classList.remove('hidden');
    aparaturBannerModal.classList.add('flex');
    document.body.classList.add('overflow-hidden');
  };
  const closeAparaturBannerModal = () => {
    if (!aparaturBannerModal) return;
    aparaturBannerModal.classList.add('hidden');
    aparaturBannerModal.classList.remove('flex');
    document.body.classList.remove('overflow-hidden');
  };
  document.getElementById('open-aparatur-banner-modal')?.addEventListener('click', openAparaturBannerModal);
  document.getElementById('close-aparatur-banner-modal')?.addEventListener('click', closeAparaturBannerModal);
  document.getElementById('cancel-aparatur-banner-modal')?.addEventListener('click', closeAparaturBannerModal);
  aparaturBannerModal?.addEventListener('click', event => { if (event.target === aparaturBannerModal) closeAparaturBannerModal(); });

  const activeResourceLink = document.querySelector('.admin-nav a.active[href^="/admin/"]');
  const resourcePath = activeResourceLink ? new URL(activeResourceLink.href).pathname.split('/')[2] : '';
  if (window.location.pathname === '/admin/pengaduan') {
    const main = document.querySelector('main');
    [...(main?.children || [])].filter(child => child.id !== 'admin-notice').forEach(child => child.remove());
    const complaintRoot = document.createElement('section');
    complaintRoot.id = 'admin-complaints-table';
    complaintRoot.innerHTML = '<div class="complaints-loading">Memuat daftar pengaduan...</div>';
    main?.appendChild(complaintRoot);
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet'; stylesheet.href = '/css/admin-complaints.css'; document.head.appendChild(stylesheet);
    const script = document.createElement('script');
    script.src = '/js/admin-complaints.js';
    script.onerror = () => { complaintRoot.innerHTML = '<p class="complaints-error">Daftar pengaduan gagal dimuat. Muat ulang halaman.</p>'; };
    document.body.appendChild(script);
    return;
  }
  if (['potensi', 'wisata', 'umkm'].includes(resourcePath)) {
    if (['potensi', 'wisata'].includes(resourcePath)) {
      const categoryInput = document.querySelector('main form input[name="category"]');
      const categoryOptions = categoryInput?.list;
      if (categoryOptions) categoryOptions.replaceChildren();
      fetch(`/admin/api/resources/${resourcePath}`).then(response => response.ok ? response.json() : null).then(result => {
        if (!categoryInput || !result) return;
        const categorySelect = document.createElement('select');
        categorySelect.className = categoryInput.className;
        categorySelect.name = categoryInput.name;
        const placeholder = document.createElement('option');
        placeholder.value = ''; placeholder.textContent = 'Pilih kategori';
        categorySelect.appendChild(placeholder);
        const availableCategories = (result.categories || []).map(category => category.name);
        const savedCategory = categoryInput.value.trim();
        if (savedCategory && !availableCategories.includes(savedCategory)) availableCategories.unshift(savedCategory);
        availableCategories.forEach(categoryName => {
          const option = document.createElement('option');
          option.value = categoryName; option.textContent = categoryName;
          categorySelect.appendChild(option);
        });
        categorySelect.value = savedCategory || '';
        categoryInput.replaceWith(categorySelect);
        categoryOptions?.remove();
      }).catch(() => {});
    }
    const coordinateInput = document.querySelector('main form input[name="coordinates"]');
    if (coordinateInput) {
      const coordinateLabel = coordinateInput.closest('label');
      const loadScript = src => new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src; script.onload = resolve; script.onerror = reject;
        document.body.appendChild(script);
      });
      const addStyle = href => {
        if (document.querySelector(`link[href="${href}"]`)) return;
        const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = href; document.head.appendChild(link);
      };
      const initializeCoordinatePicker = async () => {
        try {
          addStyle('/vendor/leaflet/leaflet.css');
          addStyle('/css/admin-map-manager.css');
          if (!window.L) await loadScript('/vendor/leaflet/leaflet.js');
          const group = document.createElement('section');
          group.className = 'admin-location-picker sm:col-span-2';
          group.innerHTML = '<label class="admin-location-picker-toggle"><input type="checkbox" checked data-location-enabled><span>Tentukan Lokasi di Peta</span></label><p class="admin-location-picker-note"><strong>Catatan:</strong> Klik atau geser penanda di peta untuk menentukan lokasi.</p><div class="admin-location-picker-map" data-location-map></div><div class="admin-location-picker-coordinates"><label>lat:<input type="number" step="any" data-location-lat aria-label="Lintang"></label><label>lng:<input type="number" step="any" data-location-lng aria-label="Bujur"></label><label>zoom:<input type="number" min="1" max="20" data-location-zoom aria-label="Zoom peta"></label></div>';
          coordinateInput.type = 'hidden';
          coordinateLabel?.classList.add('hidden');
          coordinateLabel?.parentElement?.insertBefore(group, coordinateLabel);
          const parseCoordinate = value => {
            const parts = String(value || '').split(/[\s,]+/).filter(Boolean).map(Number);
            if (parts.length !== 2 || !parts.every(Number.isFinite) || Math.abs(parts[0]) > 90 || Math.abs(parts[1]) > 180) return null;
            return parts;
          };
          const savedCoordinate = parseCoordinate(coordinateInput.value);
          const current = savedCoordinate || [-7.327, 108.353];
          const latInput = group.querySelector('[data-location-lat]');
          const lngInput = group.querySelector('[data-location-lng]');
          const zoomInput = group.querySelector('[data-location-zoom]');
          const enabledInput = group.querySelector('[data-location-enabled]');
          const map = window.L.map(group.querySelector('[data-location-map]'), { zoomControl: true }).setView(current, 15);
          window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 20, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
          const marker = window.L.marker(current, { draggable: true }).addTo(map);
          const syncInputs = latLng => {
            const latitude = Number(latLng.lat.toFixed(7));
            const longitude = Number(latLng.lng.toFixed(7));
            latInput.value = String(latitude); lngInput.value = String(longitude);
            coordinateInput.value = `${latitude}, ${longitude}`;
          };
          const syncFromInputs = () => {
            const latitude = Number(latInput.value); const longitude = Number(lngInput.value);
            if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return;
            marker.setLatLng([latitude, longitude]); map.panTo([latitude, longitude]);
            coordinateInput.value = `${latitude}, ${longitude}`;
          };
          if (savedCoordinate) syncInputs(marker.getLatLng());
          else { latInput.value = String(current[0]); lngInput.value = String(current[1]); }
          zoomInput.value = String(map.getZoom());
          map.on('click', event => { if (enabledInput.checked) { marker.setLatLng(event.latlng); syncInputs(event.latlng); } });
          marker.on('dragend', () => syncInputs(marker.getLatLng()));
          latInput.addEventListener('change', syncFromInputs);
          lngInput.addEventListener('change', syncFromInputs);
          zoomInput.addEventListener('change', () => {
            const zoom = Math.max(1, Math.min(20, Number(zoomInput.value) || map.getZoom()));
            zoomInput.value = String(zoom); map.setZoom(zoom);
          });
          map.on('zoomend', () => { zoomInput.value = String(map.getZoom()); });
          enabledInput.addEventListener('change', () => marker.dragging[enabledInput.checked ? 'enable' : 'disable']());
          window.setTimeout(() => map.invalidateSize(), 100);
        } catch (_error) {
          coordinateInput.type = 'text';
          coordinateLabel?.classList.remove('hidden');
        }
      };
      initializeCoordinatePicker();
    }
  }
  if (resourcePath === 'potensi') {
    const resourceHeader = document.querySelector('main > div.mb-5.flex');
    const actionGroup = resourceHeader?.querySelector(':scope > div');
    if (resourceHeader && actionGroup && !actionGroup.querySelector('.ubah-page-banner')) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ubah-page-banner shrink-0 rounded border border-desa-green px-4 py-2.5 text-sm font-bold text-desa-green hover:bg-desa-green hover:text-white';
      button.dataset.bannerRoute = 'potensi';
      button.innerHTML = '<i class="fas fa-image mr-2" aria-hidden="true"></i>Ubah Banner';
      actionGroup.insertBefore(button, actionGroup.querySelector('a[href="/admin/potensi/new"]'));
    }
  }
  if (resourcePath === 'sotk') {
    const sotkForm = document.querySelector('main form[action^="/admin/sotk/"]');
    if (sotkForm) {
      const toolbar = document.createElement('div');
      toolbar.className = 'mb-5 flex justify-start';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ubah-page-banner shrink-0 rounded border border-desa-green px-4 py-2.5 text-sm font-bold text-desa-green hover:bg-desa-green hover:text-white';
      button.dataset.bannerRoute = 'sotk';
      button.innerHTML = '<i class="fas fa-image mr-2" aria-hidden="true"></i>Ubah Banner';
      toolbar.appendChild(button);
      sotkForm.before(toolbar);
    }
  }
  document.querySelectorAll('.ubah-page-banner').forEach(button => {
    button.addEventListener('click', () => {
      const route = button.dataset.bannerRoute || resourcePath;
      let modal = document.getElementById('page-banner-modal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'page-banner-modal';
        modal.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-slate-950/50 p-4';
        modal.innerHTML = `<div class="w-full max-w-lg rounded-md bg-white p-5 shadow-xl"><div class="flex items-center justify-between"><h2 class="text-lg font-bold">Ubah Banner Halaman</h2><button type="button" id="close-page-banner-modal" class="grid h-9 w-9 place-items-center rounded text-slate-500 hover:bg-slate-100" aria-label="Tutup"><i class="fas fa-times"></i></button></div><form class="mt-5 space-y-4" method="post" enctype="multipart/form-data"><input type="hidden" name="_csrf" value="${document.querySelector('input[name="_csrf"]')?.value || ''}"><label class="block text-sm font-bold">Foto banner besar<input class="form-control mt-1 font-normal" type="file" name="banner_image" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" required></label><div class="flex justify-end"><button type="submit" class="rounded bg-desa-red px-4 py-2.5 text-sm font-bold text-white">Simpan Banner</button></div></form></div>`;
        document.body.appendChild(modal);
      }
      const form = modal.querySelector('form');
      if (form) form.action = `/admin/${route}/banner`;
      modal.classList.remove('hidden'); modal.classList.add('flex'); document.body.classList.add('overflow-hidden');
      modal.querySelector('#close-page-banner-modal')?.addEventListener('click', () => { modal.classList.add('hidden'); modal.classList.remove('flex'); document.body.classList.remove('overflow-hidden'); });
    });
  });
  const documentModal = document.getElementById('document-modal');
  const documentForm = document.getElementById('document-form');
  const openDocumentModal = () => {
    if (!documentModal) return;
    documentModal.classList.remove('hidden');
    documentModal.classList.add('flex');
    document.body.classList.add('overflow-hidden');
  };
  const closeDocumentModal = () => {
    if (!documentModal) return;
    documentModal.classList.add('hidden');
    documentModal.classList.remove('flex');
    document.body.classList.remove('overflow-hidden');
  };
  document.getElementById('open-document-modal')?.addEventListener('click', () => {
    if (documentForm) {
      documentForm.reset();
      documentForm.action = documentForm.dataset.baseAction || documentForm.action;
      document.getElementById('document-modal-title').textContent = 'Tambah ' + (document.querySelector('header h1')?.textContent || 'Dokumen');
      document.getElementById('document-file').required = true;
    }
    openDocumentModal();
  });
  document.querySelectorAll('.document-edit').forEach(button => {
    button.addEventListener('click', () => {
      if (!documentForm) return;
      const baseAction = documentForm.dataset.baseAction || documentForm.action.replace(/\/\d+$/, '');
      documentForm.action = `${baseAction}/${button.dataset.id}`;
      documentForm.elements.title.value = button.dataset.title || '';
      documentForm.elements.type.value = button.dataset.type || '';
      documentForm.elements.year.value = button.dataset.year || '';
      document.getElementById('document-modal-title').textContent = 'Edit Dokumen';
      document.getElementById('document-file').required = false;
      openDocumentModal();
    });
  });
  document.getElementById('close-document-modal')?.addEventListener('click', closeDocumentModal);
  document.getElementById('cancel-document-modal')?.addEventListener('click', closeDocumentModal);
  documentModal?.addEventListener('click', event => { if (event.target === documentModal) closeDocumentModal(); });

  const selectAllTrash = document.getElementById('select-all-trash');
  const trashCheckboxes = [...document.querySelectorAll('.trash-checkbox')];
  selectAllTrash?.addEventListener('change', () => trashCheckboxes.forEach(box => { box.checked = selectAllTrash.checked; }));
  document.getElementById('delete-selected-trash')?.addEventListener('click', async () => {
    const selected = trashCheckboxes.filter(box => box.checked);
    if (!selected.length) return window.alert('Pilih minimal satu item Sampah.');
    if (!await requestDeleteConfirmation(`Hapus permanen ${selected.length} item terpilih? Tindakan ini tidak dapat dipulihkan.`)) return;
    const form = document.getElementById('trash-bulk-delete-form');
    selected.forEach(box => {
      const input = document.createElement('input'); input.type = 'hidden'; input.name = 'ids'; input.value = box.value; form.appendChild(input);
    });
    HTMLFormElement.prototype.submit.call(form);
  });

  if (window.location.pathname === '/admin/pengaturan/manajemen-halaman' || window.location.pathname.startsWith('/admin/pengaturan/manajemen-halaman/') || window.location.pathname.startsWith('/admin/bumdes')) {
    return;
  }
  const resourceTable = document.querySelector('main table');
  const resourceListActiveLink = document.querySelector('.admin-nav a.active[href^="/admin/"]');
  if (resourceTable && resourceListActiveLink) {
    const resourceType = new URL(resourceListActiveLink.href).pathname.split('/')[2];
    if (['produk-hukum', 'informasi-publik'].includes(resourceType)) {
      return;
    }
    const tableBody = resourceTable.tBodies[0];
    const resourceRows = [...(tableBody?.rows || [])].filter(row => row.querySelector('a[href*="/edit"]'));
    if (resourceType === 'listing') {
      const main = document.querySelector('main');
      [...(main?.children || [])].filter(child => child.id !== 'admin-notice').forEach(child => child.remove());
      const mapRoot = document.createElement('section');
      mapRoot.id = 'admin-map-manager';
      mapRoot.innerHTML = '<div class="admin-map-loading">Memuat editor peta...</div>';
      main?.appendChild(mapRoot);
      const leafletStylesheet = document.createElement('link');
      leafletStylesheet.rel = 'stylesheet';
      leafletStylesheet.href = '/vendor/leaflet/leaflet.css';
      document.head.appendChild(leafletStylesheet);
      const stylesheet = document.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = '/css/admin-map-manager.css';
      document.head.appendChild(stylesheet);
      const loadScript = src => new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.body.appendChild(script);
      });
      loadScript('/vendor/leaflet/leaflet.js')
        .then(() => loadScript('/js/admin-map-manager.js'))
        .catch(() => { mapRoot.innerHTML = '<p class="admin-map-error">Editor peta gagal dimuat. Muat ulang halaman untuk mencoba kembali.</p>'; });
      return;
    }
    resourceRows.forEach(row => {
      row.querySelectorAll('img').forEach(image => {
        image.classList.add('cursor-zoom-in');
        image.setAttribute('role', 'button');
        image.setAttribute('tabindex', '0');
        const openPreview = () => {
          const previewImage = imagePreview.querySelector('img');
          const previewCaption = imagePreview.querySelector('p');
          if (previewImage) { previewImage.src = image.currentSrc || image.src; previewImage.alt = image.alt || 'Preview gambar'; }
          if (previewCaption) previewCaption.textContent = image.alt || '';
          imagePreview.classList.remove('hidden');
          imagePreview.classList.add('flex');
          document.body.classList.add('overflow-hidden');
        };
        image.addEventListener('click', openPreview);
        image.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') openPreview(); });
      });
    });
    if (resourceType && tableBody) {
      let renderResourceCategoryPanel = () => {};
      if (['umkm', 'potensi', 'wisata'].includes(resourceType)) {
        const resourceHeader = document.querySelector('main > div.mb-5.flex');
        const actionGroup = resourceHeader?.querySelector(':scope > div');
        if (resourceHeader && actionGroup) {
          const categoryButton = document.createElement('button');
          categoryButton.type = 'button';
          categoryButton.className = 'shrink-0 rounded border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50';
          categoryButton.innerHTML = '<i class="fas fa-tags mr-2" aria-hidden="true"></i>Kategori';
          categoryButton.setAttribute('aria-expanded', 'false');
          const addResourceLink = actionGroup.querySelector(`a[href="/admin/${resourceType}/new"]`);
          actionGroup.insertBefore(categoryButton, addResourceLink || null);
          const categoryPanel = document.createElement('section');
          categoryPanel.id = `${resourceType}-category-panel`;
          categoryPanel.hidden = true;
          categoryPanel.className = 'mb-5 border border-slate-200 bg-white p-4';
          const heading = document.createElement('h2');
          heading.className = 'text-sm font-bold';
          heading.textContent = `Kategori ${resourceType === 'umkm' ? 'produk UMKM' : resourceType === 'potensi' ? 'Potensi Desa' : 'Wisata Desa'}`;
          const categoryList = document.createElement('div');
          categoryList.className = 'mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3';
          const csrfToken = document.querySelector('input[name="_csrf"]')?.value || '';
          const addCsrf = form => {
            const token = document.createElement('input');
            token.type = 'hidden'; token.name = '_csrf'; token.value = csrfToken;
            form.appendChild(token);
          };
          renderResourceCategoryPanel = categories => {
            categoryList.replaceChildren();
            categories.forEach(category => {
              const row = document.createElement('div');
              row.className = 'flex min-w-0 items-center gap-1 rounded border border-slate-200 p-1';
              const editForm = document.createElement('form');
              editForm.method = 'post'; editForm.action = `/admin/${resourceType}/categories/${category.id}`;
              editForm.className = 'flex min-w-0 flex-1 items-center gap-1';
              addCsrf(editForm);
              const input = document.createElement('input');
              input.className = 'form-control min-w-0 py-2 text-sm'; input.name = 'name'; input.value = category.name; input.required = true;
              const save = document.createElement('button');
              save.type = 'submit'; save.className = 'rounded border border-slate-300 px-2 py-2 text-xs font-bold'; save.textContent = 'Simpan';
              editForm.append(input, save);
              const deleteForm = document.createElement('form');
              deleteForm.method = 'post'; deleteForm.action = `/admin/${resourceType}/categories/${category.id}/delete`;
              addCsrf(deleteForm);
              const remove = document.createElement('button');
              remove.type = 'submit'; remove.className = 'grid h-9 w-9 shrink-0 place-items-center rounded text-red-700 hover:bg-red-50';
              remove.setAttribute('aria-label', `Hapus kategori ${category.name}`); remove.innerHTML = '<i class="fas fa-trash" aria-hidden="true"></i>';
              deleteForm.appendChild(remove);
              row.append(editForm, deleteForm);
              categoryList.appendChild(row);
            });
            const addForm = document.createElement('form');
            addForm.method = 'post'; addForm.action = `/admin/${resourceType}/categories`; addForm.className = 'mt-3 flex max-w-xl gap-2';
            addCsrf(addForm);
            const newCategory = document.createElement('input');
            newCategory.className = 'form-control'; newCategory.name = 'name'; newCategory.placeholder = 'Kategori baru'; newCategory.required = true;
            const addButton = document.createElement('button');
            addButton.type = 'submit'; addButton.className = 'shrink-0 rounded bg-desa-blue px-4 py-2 text-sm font-bold text-white'; addButton.textContent = 'Tambah kategori';
            addForm.append(newCategory, addButton);
            categoryPanel.replaceChildren(heading, categoryList, addForm);
          };
          categoryButton.addEventListener('click', () => {
            categoryPanel.hidden = !categoryPanel.hidden;
            categoryButton.setAttribute('aria-expanded', String(!categoryPanel.hidden));
          });
          resourceHeader.insertAdjacentElement('afterend', categoryPanel);
        }
      }
      if (resourceType === 'galeri') {
        const orderHeader = [...(resourceTable.tHead?.rows[0]?.cells || [])].find(cell => cell.textContent.trim() === 'Urutan');
        if (orderHeader) orderHeader.textContent = 'Tanggal upload';
      }
      if (['umkm', 'potensi', 'wisata', 'listing', 'pembangunan'].includes(resourceType)) {
        const orderHeaderIndex = [...(resourceTable.tHead?.rows[0]?.cells || [])].findIndex(cell => cell.textContent.trim() === 'Urutan');
        if (orderHeaderIndex >= 0) {
          resourceTable.tHead.rows[0].cells[orderHeaderIndex].remove();
          resourceRows.forEach(row => row.cells[orderHeaderIndex]?.remove());
        }
      }
      if (resourceType === 'potensi') {
        [...tableBody.rows].filter(row => !resourceRows.includes(row)).forEach(row => row.remove());
        const headerRow = resourceTable.tHead?.rows[0];
        if (headerRow) {
          headerRow.replaceChildren();
          const selectAllHeader = document.createElement('th');
          selectAllHeader.className = 'w-12 px-4 py-3';
          selectAllHeader.innerHTML = '<input id="select-all-potensi" type="checkbox" aria-label="Pilih semua potensi">';
          headerRow.appendChild(selectAllHeader);
          ['Foto', 'Nama Potensi', 'Kategori', 'Status', 'Aksi'].forEach(label => {
            const header = document.createElement('th');
            header.className = label === 'Foto' ? 'w-24 px-4 py-3' : label === 'Aksi' ? 'px-4 py-3 text-right' : 'px-4 py-3';
            header.textContent = label;
            headerRow.appendChild(header);
          });
        }
        resourceRows.forEach((row, index) => {
          const titleCell = row.cells[0];
          const title = titleCell?.querySelector('p.font-bold')?.textContent.trim() || titleCell?.innerText.trim() || '-';
          const category = titleCell?.querySelector('p.text-slate-500')?.textContent.trim() || '';
          const status = row.cells[1]?.innerText.trim() || 'published';
          const photoNode = row.querySelector('td img') || row.querySelector('td span.grid');
          row.dataset.potensiCategory = category;
          row.dataset.potensiStatus = /^draft$/i.test(status) ? 'draft' : 'published';
          row.dataset.potensiTitle = title;
          const editLink = row.querySelector('a[href*="/edit"]');
          const deleteForm = row.querySelector('form[action*="/delete"]');
          row.replaceChildren();
          const checkboxCell = document.createElement('td'); checkboxCell.className = 'px-4 py-4'; checkboxCell.innerHTML = `<input class="resource-list-checkbox h-4 w-4" type="checkbox" value="${editLink?.href.match(/\/(\d+)\/edit$/)?.[1] || ''}" aria-label="Pilih ${title}">`;
          const photoCell = document.createElement('td'); photoCell.className = 'px-4 py-3';
          if (photoNode) {
            photoNode.classList.add('h-12', 'w-16', 'rounded', 'object-cover');
            photoCell.appendChild(photoNode);
          } else {
            const placeholder = document.createElement('span');
            placeholder.className = 'grid h-12 w-16 place-items-center rounded bg-slate-100 text-slate-400';
            placeholder.innerHTML = '<i class="fas fa-image" aria-hidden="true"></i>';
            photoCell.appendChild(placeholder);
          }
          const nameCell = document.createElement('td'); nameCell.className = 'px-4 py-4 font-bold text-desa-ink'; nameCell.textContent = title;
          const categoryCell = document.createElement('td'); categoryCell.className = 'px-4 py-4'; categoryCell.textContent = category || '-';
          const statusCell = document.createElement('td'); statusCell.className = 'px-4 py-4'; statusCell.innerHTML = `<span class="rounded-full ${status === 'Draft' || status === 'draft' ? 'bg-slate-100 text-slate-700' : 'bg-cyan-100 text-cyan-700'} px-2.5 py-1 text-xs">${status === 'Draft' || status === 'draft' ? 'Draf' : 'Terbit'}</span>`;
          const actionCell = document.createElement('td'); actionCell.className = 'px-4 py-4 text-right';
          if (editLink) actionCell.appendChild(editLink);
          if (deleteForm) actionCell.appendChild(deleteForm);
          row.append(checkboxCell, photoCell, nameCell, categoryCell, statusCell, actionCell);
        });
        const filterBar = document.createElement('div');
        filterBar.className = 'mb-4 flex flex-wrap items-end gap-3 border border-slate-200 bg-white p-4';
        filterBar.innerHTML = '<label class="min-w-48 flex-1 text-xs font-bold text-slate-600">Cari nama potensi<input class="form-control mt-1 text-sm font-normal" type="search" data-potensi-search placeholder="Nama potensi"></label><label class="min-w-36 text-xs font-bold text-slate-600">Kategori<select class="form-control mt-1 text-sm font-normal" data-potensi-category><option value="">Semua kategori</option></select></label><button class="rounded border border-slate-300 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50" type="button" data-potensi-reset>Reset filter</button><button class="rounded border border-red-200 px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-50" type="button" data-potensi-delete><i class="fas fa-trash mr-2" aria-hidden="true"></i>Hapus terpilih</button>';
        const categorySelect = filterBar.querySelector('[data-potensi-category]');
        const appendPotensiCategory = category => {
          if (!category || [...categorySelect.options].some(option => option.value === category)) return;
          const option = document.createElement('option');
          option.value = category;
          option.textContent = category;
          categorySelect.appendChild(option);
        };
        [...new Set(resourceRows.map(row => row.dataset.potensiCategory).filter(Boolean))].sort((first, second) => first.localeCompare(second, 'id')).forEach(appendPotensiCategory);
        const tableShell = resourceTable.parentElement;
        tableShell.parentElement.insertBefore(filterBar, tableShell);
        let emptyPotensiRow = null;
        const filterPotensi = () => {
          const query = filterBar.querySelector('[data-potensi-search]').value.trim().toLocaleLowerCase('id');
          const categoryFilter = categorySelect.value;
          let visibleCount = 0;
          resourceRows.forEach(row => {
            const matches = (!query || `${row.dataset.potensiTitle} ${row.dataset.potensiCategory}`.toLocaleLowerCase('id').includes(query))
              && (!categoryFilter || row.dataset.potensiCategory === categoryFilter);
            row.hidden = !matches;
            if (matches) visibleCount += 1;
          });
          if (emptyPotensiRow) emptyPotensiRow.remove();
          if (!visibleCount) {
            emptyPotensiRow = document.createElement('tr');
            emptyPotensiRow.innerHTML = '<td class="px-4 py-10 text-center text-slate-500" colspan="6">Tidak ada potensi yang cocok dengan filter.</td>';
            tableBody.appendChild(emptyPotensiRow);
          }
        };
        filterBar.addEventListener('input', filterPotensi);
        filterBar.addEventListener('change', filterPotensi);
        const selectAll = document.getElementById('select-all-potensi');
        selectAll?.addEventListener('change', () => resourceRows.filter(row => !row.hidden).forEach(row => { const checkbox = row.querySelector('.resource-list-checkbox'); if (checkbox) checkbox.checked = selectAll.checked; }));
        filterBar.querySelector('[data-potensi-reset]').addEventListener('click', () => {
          filterBar.querySelector('[data-potensi-search]').value = '';
          categorySelect.value = '';
          filterPotensi();
        });
        filterBar.querySelector('[data-potensi-delete]').addEventListener('click', async () => {
          const selected = resourceRows.map(row => row.querySelector('.resource-list-checkbox')).filter(box => box?.checked);
          if (!selected.length) return window.alert('Pilih minimal satu potensi.');
          if (!await requestDeleteConfirmation(`Hapus ${selected.length} potensi terpilih? Item bisa dipulihkan dari Sampah.`)) return;
          const form = document.createElement('form');
          form.method = 'post'; form.action = '/admin/potensi/bulk-delete';
          const csrf = document.querySelector('input[name="_csrf"]')?.value || '';
          form.innerHTML = `<input type="hidden" name="_csrf" value="${csrf}">`;
          selected.forEach(box => {
            const input = document.createElement('input'); input.type = 'hidden'; input.name = 'ids'; input.value = box.value; form.appendChild(input);
          });
          document.body.appendChild(form);
          HTMLFormElement.prototype.submit.call(form);
        });
        fetch('/admin/api/resources/potensi').then(response => response.ok ? response.json() : null).then(result => {
          (result?.categories || []).forEach(category => appendPotensiCategory(category.name));
          renderResourceCategoryPanel(result?.categories || []);
        }).catch(() => {});
      }
      if (['pemerintah', 'listing', 'potensi', 'apb', 'data'].includes(resourceType)
        || window.location.pathname.startsWith('/admin/data/')) {
        return;
      }
      const filterBar = document.createElement('div');
      filterBar.className = 'mb-4 flex flex-wrap items-end gap-3 border border-slate-200 bg-white p-4';
      const simplifiedFilters = ['umkm', 'potensi', 'wisata'].includes(resourceType);
      if (resourceType === 'galeri') {
        filterBar.className = 'mb-4 flex justify-end';
      } else if (resourceType === 'pembangunan') {
        filterBar.innerHTML = '<label class="min-w-48 flex-1 text-xs font-bold text-slate-600">Cari nama kegiatan<input class="form-control mt-1 text-sm font-normal" type="search" data-list-search placeholder="Nama kegiatan"></label><label class="min-w-36 text-xs font-bold text-slate-600">Urutkan<select class="form-control mt-1 text-sm font-normal" data-list-sort><option value="newest">Terbaru</option><option value="oldest">Terlama</option><option value="title">Nama A-Z</option></select></label><button class="rounded border border-slate-300 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50" type="button" data-list-reset>Reset filter</button>';
      } else if (['wisata', 'umkm'].includes(resourceType)) {
        const searchLabel = resourceType === 'wisata' ? 'Cari nama wisata' : 'Cari nama produk';
        const searchPlaceholder = resourceType === 'wisata' ? 'Nama wisata' : 'Nama produk';
        filterBar.innerHTML = `<label class="min-w-48 flex-1 text-xs font-bold text-slate-600">${searchLabel}<input class="form-control mt-1 text-sm font-normal" type="search" data-list-search placeholder="${searchPlaceholder}"></label><label class="min-w-36 text-xs font-bold text-slate-600">Kategori<select class="form-control mt-1 text-sm font-normal" data-list-category><option value="">Semua kategori</option></select></label><button class="rounded border border-slate-300 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50" type="button" data-list-reset>Reset filter</button>`;
      } else {
        filterBar.innerHTML = simplifiedFilters
          ? '<label class="min-w-48 flex-1 text-xs font-bold text-slate-600">Cari konten<input class="form-control mt-1 text-sm font-normal" type="search" data-list-search placeholder="Judul atau isi baris"></label><label class="min-w-36 text-xs font-bold text-slate-600">Status<select class="form-control mt-1 text-sm font-normal" data-list-status><option value="">Semua status</option></select></label><label class="min-w-36 text-xs font-bold text-slate-600">Kategori<select class="form-control mt-1 text-sm font-normal" data-list-category><option value="">Semua kategori</option></select></label><button class="rounded border border-slate-300 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50" type="button" data-list-reset>Reset filter</button>'
          : '<label class="min-w-48 flex-1 text-xs font-bold text-slate-600">Cari konten<input class="form-control mt-1 text-sm font-normal" type="search" data-list-search placeholder="Judul atau isi baris"></label><label class="min-w-36 text-xs font-bold text-slate-600">Status<select class="form-control mt-1 text-sm font-normal" data-list-status><option value="">Semua status</option></select></label><label class="min-w-36 text-xs font-bold text-slate-600">Kategori<select class="form-control mt-1 text-sm font-normal" data-list-category><option value="">Semua kategori</option></select></label><label class="text-xs font-bold text-slate-600">Dari tanggal<input class="form-control mt-1 text-sm font-normal" type="date" data-list-from></label><label class="text-xs font-bold text-slate-600">Sampai tanggal<input class="form-control mt-1 text-sm font-normal" type="date" data-list-to></label><label class="min-w-36 text-xs font-bold text-slate-600">Urutkan<select class="form-control mt-1 text-sm font-normal" data-list-sort><option value="newest">Terbaru</option><option value="oldest">Terlama</option><option value="title">Judul A-Z</option><option value="display">Urutan tampil</option></select></label><button class="rounded border border-slate-300 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50" type="button" data-list-reset>Reset filter</button>';
      }
      const bulkButton = document.createElement('button');
      bulkButton.type = 'button';
      bulkButton.className = 'rounded border border-red-200 px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-50';
      bulkButton.innerHTML = '<i class="fas fa-trash mr-2" aria-hidden="true"></i>Hapus terpilih';
      if (resourceType !== 'berita') filterBar.appendChild(bulkButton);
      const tableShell = resourceTable.parentElement;
      tableShell.parentElement.insertBefore(filterBar, tableShell);

      const selectAllBox = resourceTable.querySelector('#select-all-news') || (() => {
        const header = resourceTable.tHead?.rows[0];
        if (!header) return null;
        const cell = document.createElement('th');
        cell.className = 'w-12 px-4 py-3';
        cell.innerHTML = '<input type="checkbox" aria-label="Pilih semua konten">';
        header.prepend(cell);
        return cell.querySelector('input');
      })();
      resourceRows.forEach(row => {
        row.dataset.listRow = 'true';
        let checkbox = row.querySelector('.news-checkbox');
        if (!checkbox) {
          const cell = document.createElement('td');
          cell.className = 'px-4 py-4';
          checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.className = 'resource-list-checkbox h-4 w-4';
          checkbox.setAttribute('aria-label', `Pilih ${row.cells[0]?.innerText.trim() || 'konten'}`);
          cell.appendChild(checkbox);
          row.prepend(cell);
        }
        checkbox.classList.add('resource-list-checkbox');
        const editLink = row.querySelector('a[href*="/edit"]');
        checkbox.value = editLink?.href.match(/\/(\d+)\/edit$/)?.[1] || checkbox.value;
      });

      let emptyRow = null;
      const applyFilters = () => {
        const searchTerm = (filterBar.querySelector('[data-list-search]')?.value || '').trim().toLocaleLowerCase('id');
        const statusElement = filterBar.querySelector('[data-list-status]');
        const categoryElement = filterBar.querySelector('[data-list-category]');
        const selectedStatus = statusElement?.value || '';
        const selectedCategory = categoryElement?.value || '';
        const fromElement = filterBar.querySelector('[data-list-from]');
        const toElement = filterBar.querySelector('[data-list-to]');
        const from = fromElement?.value ? Date.parse(`${fromElement.value}T00:00:00`) : 0;
        const to = toElement?.value ? Date.parse(`${toElement.value}T23:59:59`) : Number.MAX_SAFE_INTEGER;
        let visibleCount = 0;
        resourceRows.forEach(row => {
          const date = Number(row.dataset.listDate || 0);
          const searchText = ['pembangunan', 'wisata', 'umkm'].includes(resourceType) ? row.dataset.listTitle || '' : row.innerText;
          const matches = (!searchTerm || searchText.toLocaleLowerCase('id').includes(searchTerm))
            && (!selectedStatus || row.dataset.listStatus === selectedStatus)
            && (!selectedCategory || row.dataset.listCategory === selectedCategory)
            && (!from || !date || date >= from)
            && (to === Number.MAX_SAFE_INTEGER || !date || date <= to);
          row.hidden = !matches;
          if (matches) visibleCount += 1;
        });
        const sortElement = filterBar.querySelector('[data-list-sort]');
        const sort = sortElement?.value || (['pembangunan', 'galeri'].includes(resourceType) ? 'newest' : 'title');
        const sortedRows = [...resourceRows].sort((first, second) => {
          if (sort === 'title') return (first.dataset.listTitle || '').localeCompare(second.dataset.listTitle || '', 'id');
          if (sort === 'display') return Number(first.dataset.listOrder || 0) - Number(second.dataset.listOrder || 0);
          const delta = Number(first.dataset.listDate || 0) - Number(second.dataset.listDate || 0);
          return sort === 'oldest' ? delta : -delta;
        });
        if (emptyRow) emptyRow.remove();
        sortedRows.forEach(row => tableBody.appendChild(row));
        if (!visibleCount) {
          emptyRow = document.createElement('tr');
          emptyRow.innerHTML = `<td class="px-4 py-10 text-center text-slate-500" colspan="${resourceTable.tHead?.rows[0]?.cells.length || 4}">Tidak ada konten yang cocok dengan filter.</td>`;
          tableBody.appendChild(emptyRow);
        }
      };
      ['input', 'change'].forEach(eventName => filterBar.addEventListener(eventName, event => {
        if (event.target.matches('[data-list-search], [data-list-status], [data-list-category], [data-list-from], [data-list-to], [data-list-sort]')) applyFilters();
      }));
      filterBar.querySelector('[data-list-reset]')?.addEventListener('click', () => {
        filterBar.querySelectorAll('input').forEach(input => { input.value = ''; });
        filterBar.querySelectorAll('select').forEach(select => { select.value = select === filterBar.querySelector('[data-list-sort]') ? 'newest' : ''; });
        applyFilters();
      });
      selectAllBox?.addEventListener('change', () => {
        resourceRows.filter(row => !row.hidden).forEach(row => {
          const checkbox = row.querySelector('.resource-list-checkbox');
          if (checkbox) checkbox.checked = selectAllBox.checked;
        });
      });
      if (resourceType !== 'berita') bulkButton.addEventListener('click', async () => {
        const selected = resourceRows.map(row => row.querySelector('.resource-list-checkbox')).filter(box => box?.checked);
        if (!selected.length) return window.alert('Pilih minimal satu konten.');
        if (!await requestDeleteConfirmation(`Hapus ${selected.length} konten terpilih? Item bisa dipulihkan dari Sampah.`)) return;
        const deleteForm = document.createElement('form');
        deleteForm.method = 'post';
        deleteForm.action = `/admin/${resourceType}/bulk-delete`;
        const csrf = document.querySelector('input[name="_csrf"]')?.value || '';
        deleteForm.innerHTML = `<input type="hidden" name="_csrf" value="${csrf}">`;
        selected.forEach(box => {
          const input = document.createElement('input');
          input.type = 'hidden'; input.name = 'ids'; input.value = box.value;
          deleteForm.appendChild(input);
        });
        document.body.appendChild(deleteForm);
        deleteForm.submit();
      });

      fetch(`/admin/api/resources/${encodeURIComponent(resourceType)}`).then(response => response.ok ? response.json() : null).then(result => {
        const itemsById = new Map((result?.items || []).map(item => [String(item.id), item]));
        if (['pembangunan', 'wisata', 'umkm'].includes(resourceType)) {
          const headerRow = resourceTable.tHead?.rows[0];
          const selectAllCell = selectAllBox?.closest('th');
          const headers = resourceType === 'pembangunan'
            ? ['Foto', 'Nama kegiatan', 'Sumber dana', 'Anggaran', 'Tahun', 'Progres', 'Status', 'Aksi']
            : resourceType === 'wisata'
              ? ['Foto', 'Nama wisata', 'Kategori', 'Status', 'Aksi']
              : ['Foto', 'Nama produk', 'Kategori', 'Harga', 'Status', 'Aksi'];
          if (headerRow) {
            headerRow.replaceChildren();
            if (selectAllCell) headerRow.appendChild(selectAllCell);
            headers.forEach((label, index) => {
              const cell = document.createElement('th');
              cell.className = `px-4 py-3${label === 'Aksi' ? ' text-right' : ''}`;
              cell.textContent = label;
              headerRow.appendChild(cell);
            });
          }
          if (resourceType === 'pembangunan') resourceTable.style.minWidth = '1080px';
          resourceRows.forEach(row => {
            const checkboxCell = row.querySelector('.resource-list-checkbox')?.closest('td');
            const oldCells = [...row.cells];
            const photoNode = row.querySelector('td img') || row.querySelector('td span.grid');
            const photoCell = document.createElement('td');
            photoCell.className = 'px-4 py-4';
            if (photoNode) photoCell.appendChild(photoNode);
            const itemId = row.querySelector('.resource-list-checkbox')?.value;
            const item = itemsById.get(String(itemId)) || {};
            const titleCell = document.createElement('td');
            titleCell.className = 'px-4 py-4 font-bold';
            titleCell.textContent = item.title || '';
            const statusCell = document.createElement('td');
            statusCell.className = 'px-4 py-4';
            const statusBadge = document.createElement('span');
            statusBadge.className = 'rounded-full bg-slate-100 px-2.5 py-1 text-xs';
            statusBadge.textContent = { published: 'Terbit', draft: 'Draf' }[item.status] || item.status || 'Terbit';
            statusCell.appendChild(statusBadge);
            const actionCell = oldCells[oldCells.length - 1];
            const cells = [checkboxCell, photoCell, titleCell];
            const appendCell = (value, className = 'px-4 py-4') => {
              const cell = document.createElement('td');
              cell.className = className;
              cell.textContent = value || '-';
              cells.push(cell);
            };
            if (resourceType === 'pembangunan') {
              appendCell(item.fund_source);
              appendCell(item.budget !== '' && item.budget !== null ? `Rp ${Number(item.budget).toLocaleString('id-ID')}` : '-');
              appendCell(item.year);
              appendCell(item.progress === '' || item.progress === null ? '-' : `${item.progress}%`);
              cells.push(statusCell);
            } else {
              appendCell(item.category);
              if (resourceType === 'umkm') appendCell(item.price !== '' && item.price !== null ? `Rp ${Number(item.price).toLocaleString('id-ID')}` : '-');
              cells.push(statusCell);
            }
            if (actionCell) cells.push(actionCell);
            row.replaceChildren(...cells.filter(Boolean));
          });
        }
        resourceRows.forEach(row => {
          const id = row.querySelector('.resource-list-checkbox')?.value;
          const item = itemsById.get(String(id));
          if (!item) return;
          row.dataset.listTitle = item.title;
          row.dataset.listCategory = item.category;
          row.dataset.listStatus = item.status;
          const itemDate = item.upload_date ? `${item.upload_date}T00:00:00` : item.created_at;
          row.dataset.listDate = itemDate ? String(Date.parse(itemDate) || 0) : '';
          row.dataset.listOrder = String(item.sort_order || 0);
          if (resourceType === 'galeri' && row.cells[3]) {
            const uploadDate = item.upload_date ? new Date(`${item.upload_date}T00:00:00`) : item.created_at ? new Date(item.created_at) : null;
            row.cells[3].textContent = uploadDate && !Number.isNaN(uploadDate.getTime())
              ? uploadDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
          }
          const statusCell = ['pembangunan', 'wisata', 'umkm'].includes(resourceType) ? null : row.cells[2];
          if (statusCell) {
            const isPublic = ['published', 'active', ''].includes(item.status || 'published');
            const statusLabel = { published: 'Terbit', draft: 'Draf', active: 'Aktif', inactive: 'Nonaktif' }[item.status] || item.status || 'Terbit';
            const statusBadge = statusCell.querySelector('span');
            if (statusBadge) statusBadge.textContent = statusLabel;
            const visibility = document.createElement('span');
            visibility.className = `mt-2 block text-xs ${isPublic ? 'font-semibold text-emerald-700' : 'text-slate-500'}`;
            visibility.textContent = isPublic ? 'Terlihat di publik' : 'Belum tampil di publik';
            statusCell.appendChild(visibility);
            if (isPublic) {
              const publicPath = resourceType === 'halaman'
                ? (/^https?:\/\//i.test(item.nav_url || '') || /^\/(?!\/)/.test(item.nav_url || '') ? item.nav_url : `/halaman/${item.slug}`)
                : ({ berita: `/berita/${item.slug}`, wisata: `/wisata/${item.slug}`, umkm: `/umkm/${item.slug}`, infografis: `/infografis/${item.slug}`, profil: '/profil', pemerintah: '/pemerintah', apb: '/infografis/apbdes', sambutan: '/', banners: '/' }[resourceType] || `/${resourceType}`);
              const publicLink = document.createElement('a');
              publicLink.className = 'mt-1 inline-block text-xs font-bold text-desa-blue hover:underline';
              publicLink.href = publicPath;
              publicLink.target = '_blank';
              publicLink.rel = 'noopener noreferrer';
              publicLink.textContent = 'Buka halaman publik';
              statusCell.appendChild(publicLink);
            }
          }
        });
        const fillFilter = (selector, values, labelMap = value => value) => {
          const select = filterBar.querySelector(selector);
          if (!select) return;
          [...new Set(values.filter(Boolean))].sort((first, second) => first.localeCompare(second, 'id')).forEach(value => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = labelMap(value);
            select.appendChild(option);
          });
        };
        fillFilter('[data-list-status]', (result?.items || []).map(item => item.status), value => ({ published: 'Terbit', draft: 'Draf', active: 'Aktif', inactive: 'Nonaktif' }[value] || value));
        const managedCategories = ['umkm', 'potensi', 'wisata'].includes(resourceType) ? (result?.categories || []) : [];
        const filterCategories = managedCategories.length
          ? managedCategories.map(category => category.name) : (result?.items || []).map(item => item.category);
        fillFilter('[data-list-category]', filterCategories);
        if (['umkm', 'potensi', 'wisata'].includes(resourceType)) renderResourceCategoryPanel(result?.categories || []);
        applyFilters();
      }).catch(() => applyFilters());
    }
  }

  if (['pembangunan', 'wisata', 'umkm'].includes(resourcePath)) {
    const publishForm = [...document.querySelectorAll('main form')].find(form => {
      const actionPath = new URL(form.action, window.location.origin).pathname;
      return actionPath === `/admin/${resourcePath}` || new RegExp(`^/admin/${resourcePath}/\\d+$`).test(actionPath);
    });
    const statusSelect = publishForm?.querySelector('[name="status"]');
    statusSelect?.closest('label')?.classList.add('hidden');
    const saveButton = publishForm?.querySelector('button:not([type]), button[type="submit"]');
    if (saveButton) {
      const makeStatusButton = (status, label, icon, className) => {
        const button = document.createElement('button');
        button.type = 'submit';
        button.name = 'submit_status';
        button.value = status;
        button.className = className;
        button.innerHTML = `<i class="fas ${icon} mr-2" aria-hidden="true"></i>${label}`;
        return button;
      };
      saveButton.replaceWith(
        makeStatusButton('published', 'Terbitkan', 'fa-globe', 'rounded bg-cyan-600 px-5 py-2.5 font-bold text-white hover:bg-cyan-700'),
        makeStatusButton('draft', 'Simpan sebagai Draf', 'fa-save', 'rounded bg-amber-500 px-5 py-2.5 font-bold text-white hover:bg-amber-600')
      );
    }
  }

  if (resourcePath === 'umkm') {
    const categoryInput = document.querySelector('main form input[name="category"]');
    if (categoryInput) {
      fetch('/admin/api/resources/umkm').then(response => response.ok ? response.json() : null).then(result => {
        if (!result) return;
        const select = document.createElement('select');
        select.className = categoryInput.className;
        select.name = 'category';
        select.setAttribute('aria-label', 'Kategori produk UMKM');
        const categories = [...new Set([...(result.categories || []).map(category => category.name), categoryInput.value].filter(Boolean))];
        const emptyOption = document.createElement('option');
        emptyOption.value = ''; emptyOption.textContent = 'Pilih kategori';
        select.appendChild(emptyOption);
        categories.forEach(category => {
          const option = document.createElement('option');
          option.value = category; option.textContent = category;
          select.appendChild(option);
        });
        select.value = categoryInput.value;
        categoryInput.replaceWith(select);
      }).catch(() => {});
    }
  }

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
      /* Public resource preview is intentionally hidden. */
      previewButton.remove();
      const publicPreviewButton = null;
      publicPreviewButton?.addEventListener('click', async () => {
        const previewData = new FormData();
        previewData.append('_csrf', form.querySelector('[name="_csrf"]')?.value || '');
        previewData.append('title', form.querySelector('[name="title"]')?.value || '');
        previewData.append('category', form.querySelector('[name="category"]')?.value || '');
        previewData.append('author', form.querySelector('[name="author"]')?.value || '');
        previewData.append('published_at', form.querySelector('[name="published_at"]')?.value || '');
        previewData.append('excerpt', form.querySelector('[name="excerpt"]')?.value || '');
        previewData.append('seo_description', form.querySelector('[name="seo_description"]')?.value || '');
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

  const genericResourceForm = document.querySelector('main form[enctype="multipart/form-data"]');
  if (false && genericResourceForm && !genericResourceForm.action.includes('/admin/berita')) {
    const formPath = new URL(genericResourceForm.action).pathname;
    const resourceType = formPath.split('/')[2];
    const actionRow = genericResourceForm.querySelector('button[type="submit"], button:not([type])')?.parentElement;
    if (resourceType && actionRow) {
      const previewButton = document.createElement('button');
      previewButton.type = 'button';
      previewButton.className = 'mt-4 inline-flex w-full items-center justify-center gap-2 rounded border border-desa-blue px-4 py-2.5 text-sm font-bold text-desa-blue transition hover:bg-emerald-50';
      previewButton.innerHTML = '<i class="far fa-eye" aria-hidden="true"></i>Pratinjau Publik';
      actionRow.insertAdjacentElement('afterend', previewButton);

      const previewModal = document.createElement('div');
      previewModal.id = 'generic-preview-modal';
      previewModal.className = 'fixed inset-0 z-[120] hidden items-center justify-center bg-slate-950/70 p-3 sm:p-6';
      previewModal.innerHTML = '<section class="flex w-full max-w-6xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl"><header class="flex items-center justify-between border-b border-slate-200 px-4 py-3"><h2 class="text-base font-bold text-desa-ink">Pratinjau Publik</h2><button type="button" class="grid h-9 w-9 place-items-center rounded text-slate-500 hover:bg-slate-100" data-close-generic-preview aria-label="Tutup pratinjau"><i class="fas fa-times" aria-hidden="true"></i></button></header><iframe title="Pratinjau konten publik" sandbox="allow-same-origin" class="min-h-0 w-full flex-1 border-0 bg-white"></iframe></section>';
      const previewPanel = previewModal.querySelector('section');
      previewPanel.style.height = '92vh';
      previewPanel.style.maxHeight = '92vh';
      previewPanel.style.width = 'min(100%, 1200px)';
      const previewFrame = previewModal.querySelector('iframe');
      previewFrame.style.flex = '1';
      previewFrame.style.minHeight = '0';
      document.body.appendChild(previewModal);

      const closePreview = () => {
        previewModal.classList.add('hidden');
        previewModal.classList.remove('flex');
        document.body.classList.remove('overflow-hidden');
      };
      previewModal.querySelector('[data-close-generic-preview]').addEventListener('click', closePreview);
      previewModal.addEventListener('click', event => { if (event.target === previewModal) closePreview(); });
      previewButton.addEventListener('click', async () => {
        const previewData = new FormData(genericResourceForm);
        const itemId = formPath.match(/^\/admin\/[^/]+\/(\d+)$/)?.[1];
        if (itemId) previewData.append('item_id', itemId);
        previewFrame.srcdoc = '<!doctype html><html lang="id"><body style="font:14px sans-serif;padding:24px;color:#475569">Memuat pratinjau...</body></html>';
        previewModal.classList.remove('hidden');
        previewModal.classList.add('flex');
        document.body.classList.add('overflow-hidden');
        try {
          const response = await fetch(`/admin/resource-preview/${encodeURIComponent(resourceType)}/render`, { method: 'POST', body: previewData });
          const html = await response.text();
          if (!response.ok) throw new Error(`Pratinjau gagal dimuat (${response.status}).`);
          previewFrame.srcdoc = html;
        } catch (_error) {
          previewFrame.srcdoc = '<!doctype html><html lang="id"><body style="font:14px sans-serif;padding:24px;color:#991b1b">Pratinjau gagal dimuat. Periksa isian form dan coba lagi.</body></html>';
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

  const mainImageInput = form?.querySelector('input[name="image"]:not([multiple])');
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

  document.querySelectorAll('[data-mission-list]').forEach(container => {
    const renumber = () => {
      container.querySelectorAll('[data-mission-item]').forEach((item, index) => {
        const number = item.querySelector('span');
        if (number) number.textContent = `${index + 1}.`;
      });
    };

    container.addEventListener('click', event => {
      const removeButton = event.target.closest('.mission-remove');
      if (removeButton) {
        const item = removeButton.closest('[data-mission-item]');
        const items = container.querySelectorAll('[data-mission-item]');
        if (items.length > 1) item?.remove();
        else if (item) item.querySelector('input').value = '';
        renumber();
        return;
      }

      const addButton = event.target.closest('.mission-add');
      if (addButton) {
        const item = document.createElement('div');
        item.className = 'mission-field mb-3 flex w-full items-center gap-3';
        item.dataset.missionItem = '';
        item.innerHTML = '<span class="grid h-9 w-9 shrink-0 place-items-center rounded bg-blue-50 text-sm font-bold text-desa-blue"></span><input class="form-control min-w-0 flex-1 font-normal" type="text" name="mission" maxlength="1000"><button type="button" class="mission-remove shrink-0 rounded bg-red-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-600" title="Hapus misi" aria-label="Hapus misi"><span>Hapus</span></button>';
        addButton.before(item);
        renumber();
        item.querySelector('input')?.focus();
      }
    });
  });
});