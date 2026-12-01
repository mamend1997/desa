(() => {
  const root = document.getElementById('admin-complaints-table');
  if (!root) return;

  const categories = ['Umum', 'Sosial', 'Keamanan', 'Kesehatan', 'Kebersihan', 'Pembangunan', 'Permintaan', 'Lainnya'];
  const csrfToken = document.querySelector('input[name="_csrf"]')?.value || '';
  root.innerHTML = `
    <section class="complaints-panel">
      <header class="complaints-header"><h2><i class="fas fa-clipboard-list" aria-hidden="true"></i>Daftar Pengaduan</h2><div class="complaints-actions"><button type="button" class="complaints-delete-selected" data-delete-selected><i class="fas fa-trash-alt" aria-hidden="true"></i>Hapus Terpilih (0)</button><button type="button" class="complaints-print" data-print><i class="fas fa-print" aria-hidden="true"></i>Cetak</button></div></header>
      <div class="complaints-filters"><label class="complaints-search">Cari nama, nomor, atau isi pengaduan<input type="search" placeholder="Cari di sini..." data-search></label><label class="complaints-category-filter">Kategori<select data-category><option value="">Semua</option></select></label></div>
      <div class="complaints-table-scroll"><table class="complaints-table"><thead><tr><th class="complaints-check"><input type="checkbox" aria-label="Pilih semua pengaduan" data-select-all></th><th>#</th><th>Tanggal</th><th>Nama &amp; Kontak</th><th>Pengaduan</th><th>File</th><th>Status</th><th>Aksi</th></tr></thead><tbody data-rows><tr><td colspan="8" class="complaints-empty">Memuat pengaduan...</td></tr></tbody></table></div>
    </section>`;

  const rowsRoot = root.querySelector('[data-rows]');
  const searchInput = root.querySelector('[data-search]');
  const categorySelect = root.querySelector('[data-category]');
  const selectAll = root.querySelector('[data-select-all]');
  const deleteSelected = root.querySelector('[data-delete-selected]');
  let complaints = [];
  let visibleComplaints = [];

  const updateSelectionCount = () => {
    const selectedCount = rowsRoot.querySelectorAll('[data-complaint-check]:checked').length;
    deleteSelected.innerHTML = `<i class="fas fa-trash-alt" aria-hidden="true"></i>Hapus Terpilih (${selectedCount})`;
    selectAll.checked = complaints.length > 0 && selectedCount === complaints.length;
    selectAll.indeterminate = selectedCount > 0 && selectedCount < complaints.length;
  };
  const formatDate = value => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
  };
  const makeCell = (row, value, className = '') => {
    const cell = document.createElement('td');
    if (className) cell.className = className;
    cell.textContent = value || '-';
    row.appendChild(cell);
    return cell;
  };
  const render = () => {
    const query = searchInput.value.trim().toLocaleLowerCase('id');
    const selectedCategory = categorySelect.value;
    const visible = complaints.filter(item => (!selectedCategory || item.category === selectedCategory)
      && (!query || `${item.name} ${item.phone} ${item.category} ${item.message} ${item.reference}`.toLocaleLowerCase('id').includes(query)));
    visibleComplaints = visible;
    rowsRoot.replaceChildren();
    visible.forEach((item, index) => {
      const row = document.createElement('tr');
      row.dataset.category = item.category;
      const checkCell = document.createElement('td'); checkCell.className = 'complaints-check';
      const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.value = String(item.id); checkbox.dataset.complaintCheck = ''; checkbox.setAttribute('aria-label', `Pilih pengaduan ${item.reference}`);
      checkbox.addEventListener('change', updateSelectionCount); checkCell.appendChild(checkbox); row.appendChild(checkCell);
      makeCell(row, String(index + 1), 'complaints-number');
      makeCell(row, formatDate(item.created_at), 'complaints-date');

      const contactCell = document.createElement('td'); contactCell.className = 'complaints-contact';
      const contactName = document.createElement('strong'); contactName.textContent = item.name;
      const contactPhone = document.createElement('span'); contactPhone.textContent = item.phone;
      contactCell.append(contactName, contactPhone); row.appendChild(contactCell);

      const issueCell = document.createElement('td'); issueCell.className = 'complaints-issue';
      const category = document.createElement('strong'); category.textContent = `[${item.category}]`;
      const message = document.createElement('span'); message.textContent = item.message;
      issueCell.append(category, message); row.appendChild(issueCell);

      const fileCell = document.createElement('td'); fileCell.className = 'complaints-file';
      if (item.attachment && /^\/uploads\/[a-zA-Z0-9._-]+$/.test(item.attachment)) {
        const fileLink = document.createElement('a'); fileLink.href = item.attachment; fileLink.target = '_blank'; fileLink.rel = 'noopener noreferrer';
        fileLink.title = 'Lihat lampiran'; fileLink.setAttribute('aria-label', `Lihat lampiran pengaduan ${item.reference}`);
        fileLink.innerHTML = `<i class="fas ${/\.pdf$/i.test(item.attachment) ? 'fa-file-pdf' : 'fa-eye'}" aria-hidden="true"></i>`;
        fileCell.appendChild(fileLink);
      } else fileCell.textContent = '-';
      row.appendChild(fileCell);

      const statusCell = document.createElement('td'); statusCell.className = 'complaints-status';
      const statusForm = document.createElement('form'); statusForm.method = 'post'; statusForm.action = `/admin/pengaduan/${item.id}`;
      const csrf = document.createElement('input'); csrf.type = 'hidden'; csrf.name = '_csrf'; csrf.value = csrfToken;
      const reply = document.createElement('input'); reply.type = 'hidden'; reply.name = 'reply'; reply.value = item.reply || '';
      const status = document.createElement('select'); status.name = 'status'; status.setAttribute('aria-label', `Status pengaduan ${item.reference}`);
      [['Menunggu', 'Belum Diproses'], ['Diproses', 'Diproses'], ['Selesai', 'Selesai']].forEach(([value, label]) => {
        const option = document.createElement('option'); option.value = value; option.textContent = label; option.selected = item.status === value; status.appendChild(option);
      });
      status.addEventListener('change', () => statusForm.requestSubmit());
      statusForm.append(csrf, reply, status); statusCell.appendChild(statusForm); row.appendChild(statusCell);

      const actionCell = document.createElement('td'); actionCell.className = 'complaints-row-actions';
      const whatsapp = document.createElement('a');
      const phoneDigits = String(item.phone || '').replace(/\D/g, '');
      whatsapp.href = `https://wa.me/${phoneDigits}`; whatsapp.target = '_blank'; whatsapp.rel = 'noopener noreferrer';
      whatsapp.className = 'complaints-whatsapp'; whatsapp.title = 'Hubungi melalui WhatsApp'; whatsapp.setAttribute('aria-label', `WhatsApp ${item.name}`);
      whatsapp.innerHTML = '<i class="fab fa-whatsapp" aria-hidden="true"></i>';
      const deleteForm = document.createElement('form'); deleteForm.method = 'post'; deleteForm.action = `/admin/pengaduan/${item.id}/delete`;
      deleteForm.dataset.confirmMessage = `Hapus pengaduan ${item.reference}? Pengaduan dapat dipulihkan dari Sampah.`;
      const deleteToken = document.createElement('input'); deleteToken.type = 'hidden'; deleteToken.name = '_csrf'; deleteToken.value = csrfToken;
      const deleteButton = document.createElement('button'); deleteButton.type = 'submit'; deleteButton.className = 'complaints-delete-one'; deleteButton.title = 'Hapus pengaduan'; deleteButton.setAttribute('aria-label', `Hapus pengaduan ${item.reference}`);
      deleteButton.innerHTML = '<i class="fas fa-trash-alt" aria-hidden="true"></i>';
      deleteForm.append(deleteToken, deleteButton);
      actionCell.append(whatsapp, deleteForm); row.appendChild(actionCell);
      rowsRoot.appendChild(row);
    });
    if (!visible.length) {
      const empty = document.createElement('tr'); empty.innerHTML = `<td colspan="8" class="complaints-empty">${complaints.length ? 'Tidak ada pengaduan yang cocok dengan filter.' : 'Belum ada pengaduan warga.'}</td>`; rowsRoot.appendChild(empty);
    }
    updateSelectionCount();
  };

  root.querySelector('[data-print]').addEventListener('click', () => {
    const printSheet = document.createElement('section');
    printSheet.className = 'complaints-print-sheet';
    const heading = document.createElement('h1');
    heading.textContent = 'DAFTAR PENGADUAN DESA PANYINGKIRAN';
    const subheading = document.createElement('p');
    subheading.textContent = 'KECAMATAN CIAMIS KABUPATEN CIAMIS PROVINSI JAWA BARAT';
    const formatPrintDate = value => {
      const date = value ? new Date(value) : null;
      if (!date || Number.isNaN(date.getTime())) return '-';
      const datePart = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      const timePart = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      return `${datePart}, ${timePart}`;
    };
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    ['NO', 'WAKTU PENGADUAN', 'KATEGORI', 'PENGADUAN', 'PENGIRIM', 'NO. HP PENGIRIM', 'KETERANGAN'].forEach(label => {
      const cell = document.createElement('th'); cell.textContent = label; headerRow.appendChild(cell);
    });
    thead.appendChild(headerRow);
    const tbody = document.createElement('tbody');
    visibleComplaints.forEach((item, index) => {
      const row = document.createElement('tr');
      const status = { Menunggu: 'Belum Diproses', Diproses: 'Sedang Diproses', Selesai: 'Selesai' }[item.status] || item.status || '-';
      [String(index + 1), formatPrintDate(item.created_at), item.category, item.message, item.name, item.phone, status].forEach(value => {
        const cell = document.createElement('td'); cell.textContent = value || '-'; row.appendChild(cell);
      });
      tbody.appendChild(row);
    });
    if (!visibleComplaints.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td'); cell.colSpan = 7; cell.textContent = 'Belum ada data pengaduan.';
      row.appendChild(cell); tbody.appendChild(row);
    }
    table.append(thead, tbody);
    printSheet.append(heading, subheading, table);
    document.body.appendChild(printSheet);
    const removePrintSheet = () => printSheet.remove();
    window.addEventListener('afterprint', removePrintSheet, { once: true });
    window.print();
    window.setTimeout(removePrintSheet, 60000);
  });
  searchInput.addEventListener('input', render);
  categorySelect.addEventListener('change', render);
  selectAll.addEventListener('change', () => {
    rowsRoot.querySelectorAll('[data-complaint-check]').forEach(checkbox => { checkbox.checked = selectAll.checked; });
    updateSelectionCount();
  });
  deleteSelected.addEventListener('click', async () => {
    const selected = [...rowsRoot.querySelectorAll('[data-complaint-check]:checked')];
    if (!selected.length) return window.alert('Pilih minimal satu pengaduan.');
    if (!await window.requestDeleteConfirmation(`Hapus ${selected.length} pengaduan terpilih? Item dapat dipulihkan dari Sampah.`)) return;
    const form = document.createElement('form'); form.method = 'post'; form.action = '/admin/pengaduan/bulk-delete';
    const token = document.createElement('input'); token.type = 'hidden'; token.name = '_csrf'; token.value = csrfToken; form.appendChild(token);
    selected.forEach(checkbox => { const input = document.createElement('input'); input.type = 'hidden'; input.name = 'ids'; input.value = checkbox.value; form.appendChild(input); });
    document.body.appendChild(form); HTMLFormElement.prototype.submit.call(form);
  });

  fetch('/admin/api/complaints', { credentials: 'same-origin' }).then(response => {
    if (!response.ok) throw new Error('Daftar pengaduan gagal dimuat.');
    return response.json();
  }).then(data => {
    complaints = Array.isArray(data.complaints) ? data.complaints : [];
    [...new Set([...categories, ...complaints.map(item => item.category).filter(Boolean)])].forEach(categoryName => {
      const option = document.createElement('option'); option.value = categoryName; option.textContent = categoryName; categorySelect.appendChild(option);
    });
    render();
  }).catch(error => {
    const row = document.createElement('tr'); row.innerHTML = `<td colspan="8" class="complaints-empty">${error.message}</td>`; rowsRoot.replaceChildren(row);
  });
})();