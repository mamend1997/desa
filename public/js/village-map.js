document.addEventListener('DOMContentLoaded', () => {
  const mapElement = document.getElementById('village-map-canvas');
  if (!mapElement || !window.L) return;

  const placeButtons = [...document.querySelectorAll('[data-map-place]')];
  const categoryButtons = [...document.querySelectorAll('[data-map-category]')];
  const searchInput = document.getElementById('village-map-search');
  const clearSearch = document.getElementById('village-map-clear');
  const countLabel = document.getElementById('village-map-count');
  const selectionPanel = document.getElementById('village-map-selection');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = window.L.map(mapElement, { scrollWheelZoom: false, zoomControl: false }).setView([-7.327, 108.353], 13);
  window.L.control.zoom({ position: 'topright' }).addTo(map);
  window.L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 20,
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
  }).addTo(map);

  const markerLayer = window.L.featureGroup().addTo(map);
  const markerByButton = new Map();
  let activeCategory = 'all';
  let activePlace = null;

  const parseCoordinates = value => {
    const parts = String(value || '').split(/[\s,]+/).filter(Boolean).map(Number);
    if (parts.length < 2) return null;
    const [latitude, longitude] = parts;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
      || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
    return [latitude, longitude];
  };

  const popupContent = button => {
    const wrapper = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = button.dataset.mapTitle || 'Tempat';
    wrapper.appendChild(title);
    if (button.dataset.mapAddress) {
      const address = document.createElement('p');
      address.className = 'village-map-popup-address';
      address.textContent = button.dataset.mapAddress;
      wrapper.appendChild(address);
    }
    return wrapper;
  };

  const createMarker = button => {
    const coordinates = parseCoordinates(button.dataset.mapCoordinates);
    if (!coordinates) return null;
    const marker = window.L.circleMarker(coordinates, {
      radius: 8,
      color: '#ffffff',
      weight: 2,
      fillColor: '#087c5a',
      fillOpacity: 0.96
    });
    marker.bindPopup(popupContent(button));
    marker.on('click', () => selectPlace(button, false));
    markerByButton.set(button, marker);
    return marker;
  };

  placeButtons.forEach(button => createMarker(button));

  if (markerByButton.size === 1) {
    map.setView([...markerByButton.values()][0].getLatLng(), 15);
  } else if (markerByButton.size > 1) {
    map.fitBounds(window.L.featureGroup([...markerByButton.values()]).getBounds().pad(0.18), { maxZoom: 15 });
  }

  const showSelection = button => {
    selectionPanel.replaceChildren();
    const coordinates = parseCoordinates(button.dataset.mapCoordinates);
    const title = document.createElement('strong');
    title.textContent = button.dataset.mapTitle || 'Tempat';
    const detail = document.createElement('span');
    detail.textContent = coordinates
      ? [button.dataset.mapCategory, button.dataset.mapAddress].filter(Boolean).join(' · ')
      : 'Koordinat belum diatur. Lengkapi lintang dan bujur pada menu Peta & Lokasi Penting.';
    selectionPanel.append(title, detail);
    selectionPanel.classList.toggle('has-no-coordinates', !coordinates);
  };

  function selectPlace(button, moveMap = true) {
    activePlace = button;
    placeButtons.forEach(place => place.classList.toggle('is-selected', place === button));
    showSelection(button);
    const marker = markerByButton.get(button);
    if (marker && moveMap) {
      map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), 16), { duration: reduceMotion ? 0 : 0.7 });
      marker.openPopup();
    }
  }

  const applyFilters = () => {
    const query = String(searchInput?.value || '').trim().toLocaleLowerCase('id');
    const visiblePlaces = [];
    placeButtons.forEach(button => {
      const categoryMatches = activeCategory === 'all' || button.dataset.mapCategory === activeCategory;
      const searchText = [button.dataset.mapTitle, button.dataset.mapCategory, button.dataset.mapAddress, button.dataset.mapContact]
        .join(' ').toLocaleLowerCase('id');
      const matches = categoryMatches && (!query || searchText.includes(query));
      button.hidden = !matches;
      if (matches) visiblePlaces.push(button);
    });
    markerLayer.clearLayers();
    visiblePlaces.forEach(button => {
      const marker = markerByButton.get(button);
      if (marker) markerLayer.addLayer(marker);
    });
    if (countLabel) countLabel.textContent = `${visiblePlaces.length} tempat`;
    categoryButtons.forEach(button => button.classList.toggle('is-active', button.dataset.mapCategory === activeCategory));
    if (activePlace && !visiblePlaces.includes(activePlace)) {
      activePlace = null;
      placeButtons.forEach(button => button.classList.remove('is-selected'));
      selectionPanel.replaceChildren();
      const hint = document.createElement('span');
      hint.textContent = 'Pilih tempat dari daftar untuk melihat lokasinya di peta.';
      selectionPanel.appendChild(hint);
      selectionPanel.classList.remove('has-no-coordinates');
    }
  };

  placeButtons.forEach(button => button.addEventListener('click', () => selectPlace(button)));
  categoryButtons.forEach(button => button.addEventListener('click', () => {
    activeCategory = button.dataset.mapCategory || 'all';
    applyFilters();
  }));
  searchInput?.addEventListener('input', applyFilters);
  clearSearch?.addEventListener('click', () => {
    if (!searchInput) return;
    searchInput.value = '';
    searchInput.focus();
    applyFilters();
  });
  map.whenReady(() => window.setTimeout(() => map.invalidateSize(), 50));
  applyFilters();
});