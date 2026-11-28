const initInfographicCharts = () => {
  const dusunCanvas = document.getElementById('dusun-chart');
  const dusunDataElement = document.getElementById('dusun-chart-data');
  if (dusunCanvas && dusunDataElement && typeof Chart !== 'undefined') {
    if (Chart.getChart(dusunCanvas)) Chart.getChart(dusunCanvas).destroy();
    let dusunData;
    try { dusunData = JSON.parse(dusunDataElement.textContent); } catch { dusunData = null; }
    if (dusunData) {
      const total = dusunData.values.reduce((sum, value) => sum + value, 0);
      new Chart(dusunCanvas, {
        type: 'pie',
        data: {
          labels: dusunData.labels,
          datasets: [{ data: dusunData.values, backgroundColor: ['#5d73d8', '#9ac68a', '#f1bd5b', '#ef6f73'], borderColor: '#ffffff', borderWidth: 2 }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { animateRotate: true, animateScale: true, duration: 1000, easing: 'easeOutCubic' },
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: context => `${context.label}: ${context.parsed} jiwa (${((context.parsed / total) * 100).toFixed(2)}%)` } }
          }
        },
        plugins: [{
          id: 'dusunLabels',
          afterDatasetsDraw(chart) {
            const { ctx } = chart;
            chart.getDatasetMeta(0).data.forEach((arc, index) => {
              const percentage = ((dusunData.values[index] / total) * 100).toFixed(2);
              const angle = (arc.startAngle + arc.endAngle) / 2;
              const radius = (arc.outerRadius + arc.innerRadius) / 2;
              const x = arc.x + Math.cos(angle) * (arc.outerRadius + 38);
              const y = arc.y + Math.sin(angle) * (arc.outerRadius + 38);
              ctx.save();
              ctx.strokeStyle = '#7c8790';
              ctx.fillStyle = '#334155';
              ctx.font = '600 12px Arimo, sans-serif';
              ctx.beginPath();
              ctx.moveTo(arc.x + Math.cos(angle) * radius, arc.y + Math.sin(angle) * radius);
              ctx.lineTo(x - Math.cos(angle) * 4, y - Math.sin(angle) * 4);
              ctx.stroke();
              ctx.textAlign = Math.cos(angle) >= 0 ? 'left' : 'right';
              ctx.textBaseline = 'middle';
              ctx.fillText(`${dusunData.labels[index]} : ${percentage}%`, x, y);
              ctx.restore();
            });
          }
        }]
      });
    }
  }

  const canvas = document.querySelector('[data-infographic-chart]');
  if (!canvas || typeof Chart === 'undefined') return;

  let data;
  try { data = JSON.parse(canvas.dataset.chart); } catch { return; }
  const colors = ['#073b2c', '#4b947d', '#a8c9bc', '#90a79c', '#c1d9cf', '#39745f'];

  if (data.type === 'pyramid') {
    if (Chart.getChart(canvas)) Chart.getChart(canvas).destroy();
    const valueLabels = {
      id: 'valueLabels',
      afterDatasetsDraw(chart) {
        const { ctx } = chart;
        chart.data.datasets.forEach((dataset, datasetIndex) => {
          const meta = chart.getDatasetMeta(datasetIndex);
          meta.data.forEach((bar, index) => {
            const value = Math.abs(dataset.data[index]);
            ctx.save();
            ctx.fillStyle = '#334155';
            ctx.font = '600 12px Arimo, sans-serif';
            ctx.textAlign = datasetIndex === 0 ? 'right' : 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(value), bar.x + (datasetIndex === 0 ? -6 : 6), bar.y);
            ctx.restore();
          });
        });
      }
    };

    new Chart(canvas, {
      type: 'bar',
      data: {
        labels: data.labels,
        datasets: [
          { label: 'Laki-Laki', data: data.values, backgroundColor: '#79bdaa', borderRadius: 5, borderSkipped: false, barThickness: 14, maxBarThickness: 16, categoryPercentage: 1, barPercentage: 0.92 },
          { label: 'Perempuan', data: data.secondary, backgroundColor: '#f7aaaa', borderRadius: 5, borderSkipped: false, barThickness: 14, maxBarThickness: 16, categoryPercentage: 1, barPercentage: 0.92 }
        ]
      },
      plugins: [valueLabels],
      options: {
        indexAxis: 'y',
        grouped: false,
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 1000, easing: 'easeOutCubic' },
        plugins: {
          legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8, color: '#334155', font: { family: 'Arimo', size: 12, weight: '700' } } },
          tooltip: { callbacks: { label: context => `${context.dataset.label}: ${Math.abs(context.parsed.x)} jiwa` } }
        },
        scales: {
          x: { stacked: false, min: -120, max: 120, border: { display: false }, grid: { color: '#dfe7e3' }, ticks: { callback: value => Math.abs(value), color: '#64748b', font: { family: 'Arimo' } } },
          y: { stacked: false, border: { display: false }, grid: { display: false }, ticks: { color: '#475569', align: 'center', font: { family: 'Arimo', size: 11 } } }
        }
      }
    });
    return;
  }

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
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initInfographicCharts, { once: true });
} else {
  initInfographicCharts();
}
window.addEventListener('load', () => {
  if (typeof Chart !== 'undefined') {
    const dusunCanvas = document.getElementById('dusun-chart');
    if (dusunCanvas && !Chart.getChart(dusunCanvas)) initInfographicCharts();
  }
}, { once: true });