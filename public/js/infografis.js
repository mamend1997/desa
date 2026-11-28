document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.querySelector('[data-infographic-chart]');
  if (!canvas || typeof Chart === 'undefined') return;

  let data;
  try { data = JSON.parse(canvas.dataset.chart); } catch { return; }
  const colors = ['#073b2c', '#4b947d', '#a8c9bc', '#90a79c', '#c1d9cf', '#39745f'];
  const datasets = [{
    label: canvas.dataset.label || 'Jumlah',
    data: data.values,
    backgroundColor: data.type === 'doughnut' ? colors : colors[1],
    borderColor: colors[0],
    borderWidth: 1,
    borderRadius: data.type === 'bar' ? 5 : 0,
    tension: 0.35,
    fill: data.type === 'line' ? false : undefined
  }];
  if (data.secondary.length) datasets.push({
    label: canvas.dataset.secondaryLabel || 'Perbandingan', data: data.secondary,
    backgroundColor: colors[0], borderColor: colors[0], borderWidth: 1, borderRadius: 5, tension: 0.35
  });

  new Chart(canvas, {
    type: data.type,
    data: { labels: data.labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 1250, easing: 'easeOutCubic' },
      animations: data.type === 'doughnut'
        ? { circumference: { from: 0, duration: 1250, easing: 'easeOutCubic' } }
        : { y: { from: context => context.chart.scales.y.getPixelForValue(0), duration: 1250, easing: 'easeOutCubic' } },
      plugins: { legend: { display: data.type === 'doughnut' || datasets.length > 1, position: 'bottom' } },
      scales: data.type === 'doughnut' ? {} : { y: { beginAtZero: true, grid: { color: '#e8eeeb' }, ticks: { color: '#68756f' } }, x: { grid: { display: false }, ticks: { color: '#68756f' } } }
    }
  });
});