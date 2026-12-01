(function(){
  const closeAll = () => document.querySelectorAll('.tax-modal').forEach(modal => { modal.hidden = true; });
  const taxShell = document.querySelector('.tax-shell');
  const sidebarToggle = document.querySelector('[data-toggle-tax-sidebar]');
  const setSidebarCollapsed = collapsed => {
    taxShell?.classList.toggle('tax-sidebar-collapsed', collapsed);
    if (!sidebarToggle) return;
    sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
    sidebarToggle.setAttribute('aria-label', collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar');
    sidebarToggle.title = collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar';
    sidebarToggle.innerHTML = `<i class="fas ${collapsed ? 'fa-angle-double-right' : 'fa-angle-double-left'}" aria-hidden="true"></i>`;
  };
  if (taxShell && sidebarToggle) {
    let collapsed = false;
    try { collapsed = localStorage.getItem('tax-sidebar-collapsed') === 'true'; } catch (_) {}
    setSidebarCollapsed(collapsed);
    sidebarToggle.addEventListener('click', () => {
      collapsed = !taxShell.classList.contains('tax-sidebar-collapsed');
      setSidebarCollapsed(collapsed);
      try { localStorage.setItem('tax-sidebar-collapsed', String(collapsed)); } catch (_) {}
    });
  }

  const rupiahFields = ['faktor_pengurang', 'njop_bumi', 'njop_bangunan', 'njop_tidak_kena_pajak', 'dibayar_tanpa_denda', 'minimum_receipt'];
  const formatRupiah = value => {
    const digits = String(value || '').replace(/\D/g, '');
    return digits ? Number(digits).toLocaleString('id-ID') : '';
  };

  document.querySelectorAll('input[name="nomor_bidang"]').forEach(input => {
    input.inputMode = 'numeric';
    input.pattern = '[0-9]*';
    input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, ''); });
  });

  document.querySelectorAll('input[name="njkp_percent"]').forEach(input => {
    input.readOnly = true;
    input.setAttribute('aria-readonly', 'true');
  });

  document.querySelectorAll(rupiahFields.map(name => `input[name="${name}"]`).join(',')).forEach(input => {
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.value = formatRupiah(input.value);
    input.addEventListener('input', () => { input.value = formatRupiah(input.value); });
  });

  document.querySelectorAll('.tax-modal-form').forEach(form => form.addEventListener('submit', () => {
    form.querySelectorAll(rupiahFields.map(name => `input[name="${name}"]`).join(',')).forEach(input => {
      input.value = input.value.replace(/\./g, '');
    });
  }));

  document.querySelectorAll('[data-open-tax-modal]').forEach(button => {
    button.addEventListener('click', () => {
      closeAll();
      const modal = document.getElementById(button.dataset.openTaxModal === 'dhkp' ? 'tax-dhkp-modal' : 'tax-sppt-modal');
      if (modal) modal.hidden = false;
    });
  });

  document.querySelectorAll('[data-close-tax-modal]').forEach(button => button.addEventListener('click', closeAll));

  document.querySelectorAll('[data-tax-tab]').forEach(button => {
    button.addEventListener('click', () => {
      button.closest('.tax-modal').querySelectorAll('[data-tax-tab]').forEach(tab => tab.classList.toggle('active', tab === button));
      button.closest('.tax-modal').querySelectorAll('[data-tax-panel]').forEach(panel => {
        const active = panel.dataset.taxPanel === button.dataset.taxTab;
        panel.classList.toggle('active', active);
        panel.hidden = !active;
      });
    });
  });

  const dhkpModal = document.getElementById('tax-dhkp-modal');
  if (dhkpModal) {
    dhkpModal.querySelectorAll('[data-tax-tab]').forEach(tab => {
      if (tab.dataset.taxTab === 'dhkp-data') tab.classList.add('active');
    });
    const firstPanel = dhkpModal.querySelector('[data-tax-panel="dhkp-data"]');
    if (firstPanel) {
      firstPanel.classList.add('active');
      firstPanel.hidden = false;
    }
    dhkpModal.querySelectorAll('[data-tax-panel]:not([data-tax-panel="dhkp-data"])').forEach(panel => { panel.hidden = true; });

    const dhkpForm = document.getElementById('tax-dhkp-form');
    if (dhkpForm) {
      dhkpForm.noValidate = true;
      dhkpForm.addEventListener('submit', event => {
        const invalidField = [...dhkpForm.querySelectorAll('input, select, textarea')].find(field => !field.validity.valid);
        const polygonInput = document.getElementById('tax-coordinate-polygon');
        const missingLocation = !invalidField && !String(polygonInput?.value || '').trim();
        if (!invalidField && !missingLocation) return;

        event.preventDefault();
        const tabName = invalidField?.closest('[data-tax-panel]')?.dataset.taxPanel || 'dhkp-map';
        const tabButton = dhkpModal.querySelector(`[data-tax-tab="${tabName}"]`);
        tabButton?.click();

        const notice = document.createElement('p');
        notice.className = 'module-flash tax-notice';
        notice.setAttribute('role', 'alert');
        notice.setAttribute('aria-live', 'assertive');
        notice.textContent = invalidField
          ? 'Lengkapi field wajib pada tab ini sebelum menyimpan.'
          : 'Tentukan lokasi objek pajak pada peta sebelum menyimpan.';
        document.body.append(notice);
        window.setTimeout(() => {
          notice.classList.add('is-leaving');
          window.setTimeout(() => notice.remove(), 250);
        }, 1750);

        requestAnimationFrame(() => {
          const target = invalidField || document.getElementById('tax-field-map');
          target?.focus({ preventScroll: true });
          target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
      });
    }
  }

  document.querySelectorAll('[data-open-payment]').forEach(button => {
    button.addEventListener('click', () => {
      closeAll();
      const modal = document.getElementById('tax-payment-modal');
      if (!modal) return;
      const form = document.getElementById('tax-payment-form');
      form.action = '/admin/perpajakan/payment/' + button.dataset.openPayment;
      document.getElementById('tax-payment-nop').value = button.dataset.nop || '';
      const principal = Number(button.dataset.pokok || 0);
      const fine = Number(button.dataset.fine || 0);
      document.getElementById('tax-payment-pokok').value = 'Rp ' + principal.toLocaleString('id-ID');
      document.getElementById('tax-payment-fine').value = 'Rp ' + fine.toLocaleString('id-ID');
      document.getElementById('tax-payment-total').value = 'Rp ' + (principal + fine).toLocaleString('id-ID');
      modal.hidden = false;
    });
  });

  document.getElementById('tax-payment-form')?.addEventListener('submit', event => {
    const total = document.getElementById('tax-payment-total')?.value || '';
    if (!window.confirm(`Konfirmasi pelunasan seluruh tagihan sebesar ${total}?`)) event.preventDefault();
  });

  function initMap() {
    if (!window.L || !document.getElementById('tax-field-map')) return;
    const map = L.map('tax-field-map').setView([-6.911,108.152], 15);
    const peta = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 20, attribution: '&copy; OpenStreetMap' });
    const satelit = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, attribution: 'Esri' });
    peta.addTo(map);
    let polygon;
    const polygonInput = document.getElementById('tax-coordinate-polygon');
    const clearButton = document.getElementById('tax-map-clear');
    const undoButton = document.getElementById('tax-map-undo');
    const latitudeInput = document.getElementById('tax-latitude');
    const longitudeInput = document.getElementById('tax-longitude');
    const areaOutput = document.getElementById('tax-map-area');

    const getCoordinates = () => {
      if (!polygon) return [];
      return polygon.getLatLngs()[0].map(point => [point.lat, point.lng]);
    };

    map.on('click', event => {
      if (!polygon) {
        polygon = L.polygon([event.latlng], { color: '#087d78' }).addTo(map);
      } else {
        polygon.addLatLng(event.latlng);
      }
      if (latitudeInput) latitudeInput.value = event.latlng.lat;
      if (longitudeInput) longitudeInput.value = event.latlng.lng;
      if (polygonInput) polygonInput.value = JSON.stringify(getCoordinates());
      if (areaOutput) {
        const points = polygon.getLatLngs()[0];
        const radians = points.map(point => [point.lat * Math.PI / 180, point.lng * Math.PI / 180]);
        let area = 0;
        for (let i = 0; i < radians.length; i++) {
          const j = (i + 1) % radians.length;
          area += radians[i][1] * radians[j][0] - radians[j][1] * radians[i][0];
        }
        areaOutput.textContent = 'Area perkiraan: ' + Math.round(Math.abs(area) * 6378137 * 6378137 / 2).toLocaleString('id-ID') + ' m²';
      }
    });

    dhkpModal?.querySelectorAll('[data-map-mode]').forEach(button => button.addEventListener('click', () => {
      if (button.dataset.mapMode === 'satellite') {
        if (map.hasLayer(peta)) map.removeLayer(peta);
        if (!map.hasLayer(satelit)) satelit.addTo(map);
      } else {
        if (map.hasLayer(satelit)) map.removeLayer(satelit);
        if (!map.hasLayer(peta)) peta.addTo(map);
      }
    }));

    if (clearButton) clearButton.addEventListener('click', () => {
      if (polygon) map.removeLayer(polygon);
      polygon = null;
      if (polygonInput) polygonInput.value = '';
    });

    if (undoButton) undoButton.addEventListener('click', () => {
      if (!polygon) return;
      const points = polygon.getLatLngs()[0];
      points.pop();
      polygon.setLatLngs([points]);
      if (polygonInput) polygonInput.value = JSON.stringify(getCoordinates());
    });

    if (polygonInput && polygonInput.value) {
      try {
        const saved = JSON.parse(polygonInput.value);
        if (Array.isArray(saved) && saved.length) {
          polygon = L.polygon(saved.map(point => [point[0], point[1]]), { color: '#087d78' }).addTo(map);
          map.fitBounds(polygon.getBounds());
        }
      } catch (_) {}
    }

    dhkpModal?.querySelector('[data-tax-tab="dhkp-map"]')?.addEventListener('click', () => setTimeout(() => map.invalidateSize(), 80));
  }

  initMap();
})();
