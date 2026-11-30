document.addEventListener('DOMContentLoaded', () => {
  const mapElement = document.getElementById('pembangunan-map');
  if (!mapElement || !window.L) return;

  const parts = String(mapElement.dataset.coordinates || '').split(/[\s,]+/).filter(Boolean).map(Number);
  if (parts.length < 2 || !parts.every(Number.isFinite)) return;

  const [latitude, longitude] = parts;
  const map = window.L.map(mapElement, { scrollWheelZoom: false }).setView([latitude, longitude], 16);
  window.L.control.zoom({ position: 'topright' }).addTo(map);
  window.L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 20,
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
  }).addTo(map);
  window.L.marker([latitude, longitude]).addTo(map);
  map.whenReady(() => window.setTimeout(() => map.invalidateSize(), 50));
});
