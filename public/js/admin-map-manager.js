(async () => {
  const root = document.getElementById('admin-map-manager');
  if (!root || !window.L) return;

  const categoryColors = {
    Pemerintahan: '#2563eb', Pendidikan: '#7c3aed', Kesehatan: '#dc2626',
    'Tempat ibadah': '#0f9f92', 'Ekonomi / UMKM': '#ea580c', Wisata: '#16a34a',
    'Fasilitas Umum': '#64748b'
  };
  const categoryIcons = {
    Pemerintahan: 'fa-landmark', Pendidikan: 'fa-school', Kesehatan: 'fa-house-medical',
    'Tempat ibadah': 'fa-place-of-worship', 'Ekonomi / UMKM': 'fa-store', Wisata: 'fa-camera',
    'Fasilitas Umum': 'fa-location-dot'
  };
  const boundaryLabels = { desa: 'Batas desa', dusun: 'Dusun', rw: 'RW', rt: 'RT' };
  const categoryOptions = Object.keys(categoryColors);
  const colors = { desa: '#f59e0b', dusun: '#0f766e', rw: '#2563eb', rt: '#7c3aed' };

  root.innerHTML = `
    <div class="admin-map-layout">
      <aside class="admin-map-sidebar">
        <header class="admin-map-sidebar-head">
          <div><h2>POI</h2><p><span data-place-count>0</span> titik lokasi</p></div>
          <button type="button" class="admin-map-primary" data-add-place><i class="fas fa-plus" aria-hidden="true"></i>Tambah POI</button>
        </header>
        <section class="admin-map-place-tools">
          <label class="admin-map-search"><i class="fas fa-search" aria-hidden="true"></i><input type="search" placeholder="Cari nama atau deskripsi..." data-place-search></label>
          <div class="admin-map-category-list" data-category-list></div>
        </section>
        <div class="admin-map-place-list" data-place-list></div>
        <section class="admin-map-boundaries">
          <div class="admin-map-section-title"><div><h3>Wilayah</h3><p>Kelola batas administrasi</p></div><i class="fas fa-draw-polygon" aria-hidden="true"></i></div>
          <div class="admin-map-boundary-list" data-boundary-list></div>
          <form class="admin-map-draw-form" data-draw-form>
            <label>Jenis batas<select data-boundary-level><option value="desa">Desa</option><option value="dusun">Dusun</option><option value="rw">RW</option><option value="rt">RT</option></select></label>
            <label>Nama wilayah<input data-boundary-name maxlength="120" placeholder="Contoh: Dusun 1"></label>
            <div class="admin-map-inline-actions"><button type="button" class="admin-map-secondary" data-start-draw><i class="fas fa-pencil-alt" aria-hidden="true"></i>Gambar batas</button><button type="button" class="admin-map-primary" data-save-drawn hidden>Simpan</button><button type="button" class="admin-map-secondary" data-cancel-draw hidden>Batal</button></div>
            <p class="admin-map-help" data-draw-help>Pilih jenis dan nama, lalu klik titik-titik batas pada peta.</p>
          </form>
          <div class="admin-map-import-actions"><label class="admin-map-secondary admin-map-file-button"><i class="fas fa-file-import" aria-hidden="true"></i>Impor GeoJSON<input type="file" accept=".json,.geojson,application/geo+json,application/json" data-import-file></label><button type="button" class="admin-map-secondary" data-export><i class="fas fa-file-export" aria-hidden="true"></i>Ekspor GeoJSON</button></div>
        </section>
        <form class="admin-map-place-form" data-place-form hidden>
          <div class="admin-map-form-head"><h3 data-place-form-title>Tambah titik lokasi</h3><button type="button" data-close-place-form aria-label="Tutup"><i class="fas fa-times" aria-hidden="true"></i></button></div>
          <label>Nama tempat<input name="title" required maxlength="255" placeholder="Nama lokasi"></label>
          <label>Kategori<select name="category" required></select></label>
          <label>Alamat<input name="address" maxlength="1000" placeholder="Alamat atau keterangan lokasi"></label>
          <label>Kontak<input name="contact" maxlength="100" placeholder="Nomor telepon (opsional)"></label>
          <label>Koordinat<input name="coordinates" data-place-coordinates required readonly placeholder="Klik Pilih titik, lalu klik peta"></label>
          <button type="button" class="admin-map-secondary" data-pick-coordinate><i class="fas fa-crosshairs" aria-hidden="true"></i>Pilih titik di peta</button>
          <button type="submit" class="admin-map-primary"><i class="fas fa-save" aria-hidden="true"></i>Simpan lokasi</button>
        </form>
      </aside>
      <section class="admin-map-stage">
        <div id="admin-map-canvas" aria-label="Peta interaktif untuk mengelola lokasi dan batas wilayah"></div>
        <div class="admin-map-toolbar">
          <div class="admin-map-segmented"><button type="button" data-map-style="streets">Peta</button><button type="button" data-map-style="satellite" class="is-active">Satelit</button></div>
          <label class="admin-map-toggle"><input type="checkbox" data-toggle-boundaries checked><span>Batas wilayah</span></label>
          <button type="button" class="admin-map-secondary" data-export-top><i class="fas fa-download" aria-hidden="true"></i>Unduh peta</button>
        </div>
        <div class="admin-map-status" data-map-status role="status" aria-live="polite"></div>
      </section>
    </div>`;

  const placeList = root.querySelector('[data-place-list]');
  const boundaryList = root.querySelector('[data-boundary-list]');
  const placeForm = root.querySelector('[data-place-form]');
  const coordinateInput = root.querySelector('[data-place-coordinates]');
  const statusBox = root.querySelector('[data-map-status]');
  const map = window.L.map(root.querySelector('#admin-map-canvas'), { zoomControl: false, doubleClickZoom: false }).setView([-7.327, 108.353], 13);
  window.L.control.zoom({ position: 'topright' }).addTo(map);
  const streetLayer = window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 20,
    attribution: '&copy; OpenStreetMap contributors'
  });
  const satelliteLayer = window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics'
  });
  satelliteLayer.addTo(map);
  const placeLayer = window.L.featureGroup().addTo(map);
  const boundaryLayer = window.L.featureGroup().addTo(map);
  const draftLayer = window.L.featureGroup().addTo(map);

  let state = { csrfToken: '', items: [], boundaries: { type: 'FeatureCollection', features: [] } };
  let activeCategory = '';
  let drawing = false;
  let drawingPoints = [];
  let pickingCoordinate = false;
  let movingItem = null;
  let editingBoundary = null;
  let editHandles = [];
  let boundaryVisible = true;

  const tell = message => {
    statusBox.textContent = message;
    statusBox.classList.add('is-visible');
    window.clearTimeout(tell.timer);
    tell.timer = window.setTimeout(() => statusBox.classList.remove('is-visible'), 3500);
  };
  const request = async (url, body) => {
    const response = await fetch(url, {
      method: body ? 'POST' : 'GET',
      credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify({ _csrf: state.csrfToken, ...body }) : undefined
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Permintaan gagal. Coba muat ulang halaman.');
    return result;
  };
  const normalizedCategory = value => categoryOptions.includes(value) ? value : 'Fasilitas Umum';
  const formatCoordinate = latLng => `${latLng.lat.toFixed(6)}, ${latLng.lng.toFixed(6)}`;
  const markerIcon = category => {
    const color = categoryColors[category] || categoryColors['Fasilitas Umum'];
    const icon = categoryIcons[category] || categoryIcons['Fasilitas Umum'];
    return window.L.divIcon({
      className: 'admin-map-marker-wrap',
      html: `<span class="admin-map-marker" style="--marker-color:${color}"><i class="fas ${icon}" aria-hidden="true"></i></span>`,
      iconSize: [34, 42], iconAnchor: [17, 38], popupAnchor: [0, -36]
    });
  };
  const boundaryStyle = feature => {
    const level = feature.properties?.level || 'desa';
    return { color: colors[level] || colors.desa, weight: level === 'desa' ? 4 : 2, opacity: 0.95, fillColor: colors[level] || colors.desa, fillOpacity: 0.08, dashArray: level === 'desa' ? null : '7 5' };
  };
  const popup = item => {
    const content = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.title;
    content.appendChild(title);
    const detail = document.createElement('p');
    detail.textContent = [item.category, item.address].filter(Boolean).join(' · ');
    content.appendChild(detail);
    return content;
  };

  categoryOptions.forEach(category => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    placeForm.querySelector('[name="category"]').appendChild(option);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'admin-map-category-chip';
    chip.dataset.category = category;
    chip.innerHTML = `<span style="--category-color:${categoryColors[category]}"></span>${category}`;
    root.querySelector('[data-category-list]').appendChild(chip);
  });

  const drawBoundaries = () => {
    boundaryLayer.clearLayers();
    if (!boundaryVisible) return;
    window.L.geoJSON(state.boundaries, {
      style: boundaryStyle,
      onEachFeature(feature, layer) {
        layer.bindTooltip(`${boundaryLabels[feature.properties?.level] || 'Batas'}: ${feature.properties?.name || ''}`);
        layer.on('click', () => {
          if (drawing || editingBoundary) return;
          const bounds = layer.getBounds?.();
          if (bounds?.isValid()) map.fitBounds(bounds.pad(0.12), { maxZoom: 16 });
        });
      }
    }).eachLayer(layer => boundaryLayer.addLayer(layer));
  };
  const filteredItems = () => {
    const query = root.querySelector('[data-place-search]').value.trim().toLocaleLowerCase('id');
    return state.items.filter(item => (!activeCategory || item.category === activeCategory)
      && (!query || `${item.title} ${item.category} ${item.address} ${item.description}`.toLocaleLowerCase('id').includes(query)));
  };
  const renderPlaces = () => {
    placeLayer.clearLayers();
    placeList.replaceChildren();
    const visibleItems = filteredItems();
    root.querySelector('[data-place-count]').textContent = String(state.items.length);
    visibleItems.forEach(item => {
      const row = document.createElement('article');
      row.className = 'admin-map-place-row';
      const select = document.createElement('button');
      select.type = 'button';
      select.className = 'admin-map-place-select';
      const icon = document.createElement('span');
      icon.className = 'admin-map-place-icon';
      icon.style.setProperty('--marker-color', categoryColors[item.category] || categoryColors['Fasilitas Umum']);
      icon.innerHTML = `<i class="fas ${categoryIcons[item.category] || categoryIcons['Fasilitas Umum']}" aria-hidden="true"></i>`;
      const copy = document.createElement('span');
      copy.className = 'admin-map-place-copy';
      const title = document.createElement('strong');
      title.textContent = item.title;
      const category = document.createElement('small');
      category.textContent = item.category;
      const address = document.createElement('span');
      address.textContent = item.address || (item.coordinates ? item.coordinates : 'Koordinat belum diatur');
      copy.append(title, category, address);
      select.append(icon, copy);
      select.addEventListener('click', () => {
        const latLng = parsePoint(item.coordinates);
        if (latLng) map.flyTo(latLng, Math.max(map.getZoom(), 16));
      });
      const actions = document.createElement('div');
      actions.className = 'admin-map-place-actions';
      const move = document.createElement('button');
      move.type = 'button'; move.title = 'Pindahkan titik'; move.setAttribute('aria-label', `Pindahkan titik ${item.title}`);
      move.innerHTML = '<i class="fas fa-crosshairs" aria-hidden="true"></i>';
      move.addEventListener('click', () => {
        movingItem = item;
        tell(`Klik peta untuk memindahkan titik ${item.title}.`);
      });
      const edit = document.createElement('a');
      edit.href = `/admin/listing/${item.id}/edit`; edit.title = 'Edit data'; edit.setAttribute('aria-label', `Edit ${item.title}`);
      edit.innerHTML = '<i class="fas fa-edit" aria-hidden="true"></i>';
      const remove = document.createElement('button');
      remove.type = 'button'; remove.title = 'Hapus lokasi'; remove.setAttribute('aria-label', `Hapus ${item.title}`);
      remove.innerHTML = '<i class="fas fa-trash" aria-hidden="true"></i>';
      remove.addEventListener('click', async () => {
        if (!await window.requestDeleteConfirmation(`Hapus lokasi "${item.title}"? Item dapat dipulihkan dari Sampah.`)) return;
        try {
          await request(`/admin/api/map-manager/locations/${item.id}/delete`, {});
          state.items = state.items.filter(entry => entry.id !== item.id);
          renderPlaces();
          tell('Lokasi berhasil dihapus.');
        } catch (error) { tell(error.message); }
      });
      actions.append(move, edit, remove);
      row.append(select, actions);
      placeList.appendChild(row);
      const latLng = parsePoint(item.coordinates);
      if (latLng) window.L.marker(latLng, { icon: markerIcon(item.category) }).bindPopup(popup(item)).addTo(placeLayer);
    });
    root.querySelectorAll('[data-category]').forEach(chip => chip.classList.toggle('is-active', chip.dataset.category === activeCategory));
    if (!visibleItems.length) {
      const empty = document.createElement('p');
      empty.className = 'admin-map-empty';
      empty.textContent = state.items.length ? 'Tidak ada lokasi yang cocok dengan pencarian.' : 'Belum ada titik lokasi. Tambahkan lokasi atau lengkapi koordinatnya.';
      placeList.appendChild(empty);
    }
  };
  function parsePoint(value) {
    const parts = String(value || '').split(/[\s,]+/).filter(Boolean).map(Number);
    if (parts.length !== 2 || !parts.every(Number.isFinite) || Math.abs(parts[0]) > 90 || Math.abs(parts[1]) > 180) return null;
    return [parts[0], parts[1]];
  }
  const renderBoundaryList = () => {
    boundaryList.replaceChildren();
    if (!state.boundaries.features.length) {
      const empty = document.createElement('p');
      empty.className = 'admin-map-help';
      empty.textContent = 'Belum ada batas. Gambar poligon pada peta atau impor GeoJSON resmi.';
      boundaryList.appendChild(empty);
      return;
    }
    state.boundaries.features.forEach((feature, index) => {
      const row = document.createElement('div');
      row.className = 'admin-map-boundary-row';
      const select = document.createElement('button');
      select.type = 'button'; select.className = 'admin-map-boundary-select';
      const swatch = document.createElement('span'); swatch.style.setProperty('--boundary-color', colors[feature.properties.level] || colors.desa);
      const copy = document.createElement('span');
      const title = document.createElement('strong'); title.textContent = feature.properties.name;
      const level = document.createElement('small'); level.textContent = boundaryLabels[feature.properties.level] || 'Batas desa';
      copy.append(title, level); select.append(swatch, copy);
      select.addEventListener('click', () => {
        const layer = window.L.geoJSON(feature);
        if (layer.getBounds().isValid()) map.fitBounds(layer.getBounds().pad(0.12), { maxZoom: 16 });
      });
      const edit = document.createElement('button'); edit.type = 'button'; edit.title = 'Edit batas'; edit.setAttribute('aria-label', `Edit batas ${feature.properties.name}`);
      edit.innerHTML = '<i class="fas fa-edit" aria-hidden="true"></i>';
      edit.addEventListener('click', () => beginBoundaryEdit(index));
      const remove = document.createElement('button'); remove.type = 'button'; remove.title = 'Hapus batas'; remove.setAttribute('aria-label', `Hapus batas ${feature.properties.name}`);
      remove.innerHTML = '<i class="fas fa-trash" aria-hidden="true"></i>';
      remove.addEventListener('click', async () => {
        if (!await window.requestDeleteConfirmation(`Hapus batas ${feature.properties.name}?`)) return;
        const next = state.boundaries.features.filter((_entry, featureIndex) => featureIndex !== index);
        try { await saveBoundaries(next); tell('Batas berhasil dihapus.'); } catch (error) { tell(error.message); }
      });
      row.append(select, edit, remove); boundaryList.appendChild(row);
    });
  };
  const saveBoundaries = async features => {
    const result = await request('/admin/api/map-manager/boundaries', { boundaries: { type: 'FeatureCollection', features } });
    state.boundaries = result.boundaries;
    drawBoundaries();
    renderBoundaryList();
  };
  const clearDraft = () => {
    drawing = false;
    drawingPoints = [];
    draftLayer.clearLayers();
    map.doubleClickZoom.enable();
    root.querySelector('[data-save-drawn]').hidden = true;
    root.querySelector('[data-cancel-draw]').hidden = true;
    root.querySelector('[data-start-draw]').hidden = false;
    root.querySelector('[data-draw-help]').textContent = 'Pilih jenis dan nama, lalu klik titik-titik batas pada peta.';
  };
  const clearEditHandles = () => {
    editHandles.forEach(handle => draftLayer.removeLayer(handle));
    editHandles = [];
    editingBoundary = null;
  };
  const beginBoundaryEdit = index => {
    const feature = state.boundaries.features[index];
    if (!feature || feature.geometry.type !== 'Polygon') return tell('Edit langsung hanya tersedia untuk poligon tunggal. Impor ulang sebagai Polygon untuk mengeditnya.');
    clearEditHandles();
    drawing = false; clearDraft();
    editingBoundary = index;
    const ring = feature.geometry.coordinates[0];
    const points = ring.slice(0, -1).map(([longitude, latitude]) => [latitude, longitude]);
    const preview = window.L.polygon(points, { color: colors[feature.properties.level] || colors.desa, weight: 3, fillOpacity: 0.1 }).addTo(draftLayer);
    const save = root.querySelector('[data-save-drawn]');
    save.hidden = false; save.textContent = 'Simpan batas';
    root.querySelector('[data-start-draw]').hidden = true;
    root.querySelector('[data-cancel-draw]').hidden = false;
    root.querySelector('[data-draw-help]').textContent = `Geser titik untuk mengubah batas ${feature.properties.name}.`;
    points.forEach((_point, pointIndex) => {
      const handle = window.L.marker(points[pointIndex], { draggable: true, icon: window.L.divIcon({ className: 'admin-map-vertex-wrap', html: '<span class="admin-map-vertex"></span>', iconSize: [16, 16], iconAnchor: [8, 8] }) }).addTo(draftLayer);
      handle.on('drag', () => {
        points[pointIndex] = [handle.getLatLng().lat, handle.getLatLng().lng];
        preview.setLatLngs(points);
      });
      editHandles.push(handle);
    });
    save.onclick = async () => {
      const updated = state.boundaries.features.map((entry, entryIndex) => {
        if (entryIndex !== index) return entry;
        const updatedRing = points.map(([latitude, longitude]) => [longitude, latitude]);
        updatedRing.push([...updatedRing[0]]);
        return { ...entry, geometry: { ...entry.geometry, coordinates: [updatedRing, ...entry.geometry.coordinates.slice(1)] } };
      });
      try { await saveBoundaries(updated); clearEditHandles(); clearDraft(); tell('Batas berhasil diperbarui.'); }
      catch (error) { tell(error.message); }
    };
  };
  const startDrawing = () => {
    const name = root.querySelector('[data-boundary-name]').value.trim();
    if (!name) return tell('Isi nama wilayah sebelum menggambar batas.');
    clearEditHandles();
    drawing = true; drawingPoints = []; draftLayer.clearLayers(); map.doubleClickZoom.disable();
    root.querySelector('[data-start-draw]').hidden = true;
    root.querySelector('[data-save-drawn]').hidden = false;
    root.querySelector('[data-save-drawn]').textContent = 'Simpan batas';
    root.querySelector('[data-cancel-draw]').hidden = false;
    root.querySelector('[data-draw-help]').textContent = 'Klik peta untuk menambah titik. Minimal tiga titik diperlukan.';
  };
  const saveDrawing = async () => {
    if (editingBoundary !== null) return;
    if (drawingPoints.length < 3) return tell('Tambahkan minimal tiga titik untuk membentuk batas.');
    const ring = drawingPoints.map(({ lat, lng }) => [lng, lat]);
    ring.push([...ring[0]]);
    const feature = {
      type: 'Feature',
      properties: { name: root.querySelector('[data-boundary-name]').value.trim(), level: root.querySelector('[data-boundary-level]').value },
      geometry: { type: 'Polygon', coordinates: [ring] }
    };
    try {
      await saveBoundaries([...state.boundaries.features, feature]);
      root.querySelector('[data-boundary-name]').value = '';
      clearDraft(); tell('Batas wilayah berhasil disimpan.');
    } catch (error) { tell(error.message); }
  };
  const exportGeoJson = () => {
    const points = state.items.filter(item => parsePoint(item.coordinates)).map(item => {
      const [latitude, longitude] = parsePoint(item.coordinates);
      return { type: 'Feature', properties: { name: item.title, category: item.category, address: item.address, id: item.id, layer: 'poi' }, geometry: { type: 'Point', coordinates: [longitude, latitude] } };
    });
    const collection = { type: 'FeatureCollection', features: [...state.boundaries.features, ...points] };
    const url = URL.createObjectURL(new Blob([JSON.stringify(collection, null, 2)], { type: 'application/geo+json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'peta-desa.geojson'; link.click(); URL.revokeObjectURL(url);
  };
  const importGeoJson = async file => {
    try {
      const parsed = JSON.parse(await file.text());
      const features = parsed.type === 'FeatureCollection' ? parsed.features : parsed.type === 'Feature' ? [parsed] : [];
      const polygons = features.filter(feature => ['Polygon', 'MultiPolygon'].includes(feature?.geometry?.type)).map((feature, index) => ({
        type: 'Feature',
        properties: {
          name: String(feature.properties?.name || feature.properties?.NAMOBJ || `Batas ${index + 1}`).slice(0, 120),
          level: Object.hasOwn(boundaryLabels, String(feature.properties?.level || '').toLowerCase()) ? String(feature.properties.level).toLowerCase() : 'desa'
        },
        geometry: feature.geometry
      }));
      if (!polygons.length) throw new Error('GeoJSON tidak berisi Polygon atau MultiPolygon.');
      if (!window.confirm(`Ganti ${state.boundaries.features.length} batas tersimpan dengan ${polygons.length} batas dari file?`)) return;
      await saveBoundaries(polygons);
      tell(`${polygons.length} batas berhasil diimpor.`);
    } catch (error) { tell(error.message || 'File GeoJSON tidak dapat dibaca.'); }
  };

  root.querySelector('[data-add-place]').addEventListener('click', () => {
    placeForm.hidden = false;
    placeForm.querySelector('[name="title"]').focus();
    placeForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  root.querySelector('[data-close-place-form]').addEventListener('click', () => { placeForm.reset(); placeForm.hidden = true; pickingCoordinate = false; });
  root.querySelector('[data-pick-coordinate]').addEventListener('click', () => {
    pickingCoordinate = true;
    tell('Klik peta untuk menempatkan titik lokasi.');
  });
  placeForm.addEventListener('submit', async event => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(placeForm).entries());
    try {
      const result = await request('/admin/api/map-manager/locations', body);
      state.items.unshift(result.item);
      placeForm.reset(); placeForm.hidden = true;
      renderPlaces();
      const point = parsePoint(result.item.coordinates);
      if (point) map.flyTo(point, 16);
      tell('Titik lokasi berhasil ditambahkan.');
    } catch (error) { tell(error.message); }
  });
  root.querySelector('[data-place-search]').addEventListener('input', renderPlaces);
  root.querySelector('[data-category-list]').addEventListener('click', event => {
    const chip = event.target.closest('[data-category]');
    if (!chip) return;
    activeCategory = activeCategory === chip.dataset.category ? '' : chip.dataset.category;
    renderPlaces();
  });
  root.querySelector('[data-start-draw]').addEventListener('click', startDrawing);
  root.querySelector('[data-save-drawn]').addEventListener('click', saveDrawing);
  root.querySelector('[data-cancel-draw]').addEventListener('click', () => { clearEditHandles(); clearDraft(); });
  root.querySelector('[data-import-file]').addEventListener('change', event => {
    const file = event.target.files?.[0];
    if (file) importGeoJson(file);
    event.target.value = '';
  });
  root.querySelector('[data-export]').addEventListener('click', exportGeoJson);
  root.querySelector('[data-export-top]').addEventListener('click', exportGeoJson);
  root.querySelector('[data-toggle-boundaries]').addEventListener('change', event => {
    boundaryVisible = event.target.checked;
    drawBoundaries();
  });
  root.querySelectorAll('[data-map-style]').forEach(button => button.addEventListener('click', () => {
    const layer = button.dataset.mapStyle === 'satellite' ? satelliteLayer : streetLayer;
    const other = layer === satelliteLayer ? streetLayer : satelliteLayer;
    map.removeLayer(other); map.addLayer(layer);
    root.querySelectorAll('[data-map-style]').forEach(option => option.classList.toggle('is-active', option === button));
  }));
  map.on('click', async event => {
    if (drawing) {
      drawingPoints.push(event.latlng);
      window.L.circleMarker(event.latlng, { radius: 5, color: '#ffffff', weight: 2, fillColor: '#f59e0b', fillOpacity: 1 }).addTo(draftLayer);
      if (drawingPoints.length > 1) window.L.polyline(drawingPoints, { color: '#f59e0b', weight: 3, dashArray: '5 5' }).addTo(draftLayer);
      return;
    }
    if (pickingCoordinate) {
      coordinateInput.value = formatCoordinate(event.latlng);
      pickingCoordinate = false;
      tell('Koordinat titik telah dipilih.');
      return;
    }
    if (movingItem) {
      const item = movingItem;
      movingItem = null;
      try {
        const coordinates = formatCoordinate(event.latlng);
        await request(`/admin/api/map-manager/locations/${item.id}`, { coordinates });
        item.coordinates = coordinates;
        renderPlaces();
        tell(`Titik ${item.title} berhasil dipindahkan.`);
      } catch (error) { tell(error.message); }
    }
  });

  try {
    const response = await fetch('/admin/api/map-manager', { credentials: 'same-origin' });
    if (!response.ok) throw new Error('Data peta gagal dimuat.');
    state = await response.json();
    state.items = Array.isArray(state.items) ? state.items : [];
    state.boundaries = state.boundaries?.type === 'FeatureCollection' ? state.boundaries : { type: 'FeatureCollection', features: [] };
    renderPlaces(); drawBoundaries(); renderBoundaryList();
    const validPoints = state.items.map(item => parsePoint(item.coordinates)).filter(Boolean);
    if (validPoints.length === 1) map.setView(validPoints[0], 15);
    else if (validPoints.length > 1) map.fitBounds(window.L.latLngBounds(validPoints).pad(0.15), { maxZoom: 15 });
    else if (state.boundaries.features.length) {
      const layers = window.L.geoJSON(state.boundaries);
      if (layers.getBounds().isValid()) map.fitBounds(layers.getBounds().pad(0.12), { maxZoom: 15 });
    }
    window.setTimeout(() => map.invalidateSize(), 100);
  } catch (error) {
    root.querySelector('.admin-map-layout').innerHTML = `<p class="admin-map-error">${error.message}</p>`;
  }
})();