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
              const value = dusunData.values[index];
              if (!value) return;

              const percentage = ((value / total) * 100).toFixed(2);
              const label = `${dusunData.labels[index]} : ${percentage}%`;
              const angle = (arc.startAngle + arc.endAngle) / 2;
              const cos = Math.cos(angle);
              const sin = Math.sin(angle);
              const onRight = cos >= 0;
              const outerPointX = arc.x + cos * (arc.outerRadius + 20);
              const outerPointY = arc.y + sin * (arc.outerRadius + 20);
              const labelX = Math.max(8, Math.min(chart.width - 8, outerPointX));
              const labelY = Math.max(16, Math.min(chart.height - 16, outerPointY));

              ctx.save();
              ctx.strokeStyle = '#7c8790';
              ctx.lineWidth = 1;
              ctx.fillStyle = '#334155';
              ctx.font = '600 12px Arimo, sans-serif';
              ctx.beginPath();
              ctx.moveTo(arc.x + cos * arc.outerRadius, arc.y + sin * arc.outerRadius);
              ctx.lineTo(outerPointX, outerPointY);
              ctx.stroke();
              ctx.textAlign = onRight ? 'left' : 'right';
              ctx.textBaseline = 'middle';
              ctx.fillText(label, labelX, labelY);
              ctx.restore();
            });
          }
        }]
      });
    }
  }

  const pendidikanCanvas = document.getElementById('pendidikan-chart');
  if (pendidikanCanvas && typeof Chart !== 'undefined') {
    if (Chart.getChart(pendidikanCanvas)) Chart.getChart(pendidikanCanvas).destroy();
    new Chart(pendidikanCanvas, {
      type: 'bar',
      data: {
        labels: ['Tidak/Belum Sekolah','Belum Tamat SD/Sederajat','Tamat SD/Sederajat','SLTP/Sederajat','SLTA/Sederajat','Diploma I/II','Diploma III/Sarjana Muda','Diploma IV/Strata I','Strata II','Strata III'],
        datasets: [{ label: 'Jumlah', data: [347,233,339,425,771,6,10,88,5,0], backgroundColor: '#075b45', borderRadius: 3, borderSkipped: false }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 1200, easing: 'easeOutCubic' },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: context => `${context.parsed.y} jiwa` } }
        },
        scales: {
          y: { beginAtZero: true, grid: { color: '#e8eeeb' }, ticks: { color: '#64748b', font: { family: 'Arimo' } } },
          x: { grid: { display: false }, ticks: { color: '#64748b', font: { family: 'Arimo', size: 10 }, maxRotation: 45, minRotation: 45 } }
        }
      },
      plugins: [{
        id: 'pendidikanValueLabels',
        afterDatasetsDraw(chart) {
          const { ctx } = chart;
          chart.getDatasetMeta(0).data.forEach((bar, index) => {
            ctx.save();
            ctx.fillStyle = '#334155';
            ctx.font = '600 11px Arimo, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(String(chart.data.datasets[0].data[index]), bar.x, bar.y - 6);
            ctx.restore();
          });
        }
      }]
    });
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
            ctx.font = '600 11px Arimo, sans-serif';
            ctx.textAlign = datasetIndex === 0 ? 'right' : 'left';
            ctx.textBaseline = 'middle';

            const labelOffset = value < 20 ? 9 : 7;
            let labelX = bar.x + (datasetIndex === 0 ? -labelOffset : labelOffset);
            labelX = Math.max(22, Math.min(chart.width - 22, labelX));
            const labelY = Math.max(8, Math.min(chart.height - 8, bar.y));
            ctx.fillText(String(value), labelX, labelY);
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
          { label: 'Laki-Laki', data: data.values, backgroundColor: '#79bdaa', borderRadius: 5, borderSkipped: false, barThickness: 12, maxBarThickness: 14, categoryPercentage: 0.72, barPercentage: 0.72 },
          { label: 'Perempuan', data: data.secondary, backgroundColor: '#f7aaaa', borderRadius: 5, borderSkipped: false, barThickness: 12, maxBarThickness: 14, categoryPercentage: 0.72, barPercentage: 0.72 }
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
          y: { stacked: false, border: { display: false }, grid: { display: false }, ticks: { color: '#475569', align: 'center', padding: 8, font: { family: 'Arimo', size: 10 } } }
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

  if (Chart.getChart(canvas)) Chart.getChart(canvas).destroy();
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

const syncAgeTableWithPyramid = () => {
  const canvas = document.querySelector('[data-penduduk-panel="umur"] [data-infographic-chart]');
  const table = document.querySelector('[data-penduduk-panel="umur"] table');
  if (!canvas || !table) return;

  let chartData;
  try { chartData = JSON.parse(canvas.dataset.chart); } catch { return; }
  if (chartData.type !== 'pyramid') return;

  const rows = Array.from(table.querySelectorAll('tbody tr'));
  const male = chartData.values.map(value => Math.abs(Number(value) || 0));
  const female = chartData.secondary.map(value => Math.abs(Number(value) || 0));
  const maleTotal = male.reduce((sum, value) => sum + value, 0);
  const femaleTotal = female.reduce((sum, value) => sum + value, 0);
  const total = maleTotal + femaleTotal;

  const sortedRows = [...rows].sort((a, b) => {
    const getStart = row => {
      const text = row.cells[1]?.textContent.trim() || '';
      if (text.startsWith('85')) return 85;
      const match = text.match(/^(\d+)/);
      return match ? Number(match[1]) : -1;
    };
    return getStart(a) - getStart(b);
  });
  const tbody = table.querySelector('tbody');
  sortedRows.forEach((row, index) => {
    tbody.appendChild(row);
    if (row.cells[0]) row.cells[0].textContent = String(index + 1);
  });

  const summaryCards = document.querySelectorAll('article.infographic-card');
  summaryCards.forEach(card => {
    const label = card.querySelector('span.text-xs')?.textContent.trim().toLowerCase();
    const value = card.querySelector('strong');
    if (!value) return;
    if (label === 'total penduduk') value.textContent = `${total.toLocaleString('id-ID')} jiwa`;
    if (label === 'laki-laki') value.textContent = `${maleTotal.toLocaleString('id-ID')} jiwa`;
    if (label === 'perempuan') value.textContent = `${femaleTotal.toLocaleString('id-ID')} jiwa`;
  });

  rows.forEach(row => {
    const groupCell = row.cells[1];
    if (!groupCell) return;
    let label = groupCell.textContent.trim().replace(/\s*Tahun\s*$/, '').replace(/^(\d+)-(\d+)$/, '$1-$2');
    if (label === '85+') label = '85+';
    const chartIndex = chartData.labels.findIndex(value => value === label);
    if (chartIndex < 0) return;

    const maleValue = male[chartIndex];
    const femaleValue = female[chartIndex];
    const combined = maleValue + femaleValue;
    row.cells[2].textContent = String(combined);
    row.cells[3].textContent = `${total ? (combined / total * 100).toFixed(2) : '0.00'}%`;
    row.cells[4].textContent = String(maleValue);
    row.cells[5].textContent = `${maleTotal ? (maleValue / maleTotal * 100).toFixed(2) : '0.00'}%`;
    row.cells[6].textContent = String(femaleValue);
    row.cells[7].textContent = `${femaleTotal ? (femaleValue / femaleTotal * 100).toFixed(2) : '0.00'}%`;
  });

  rows.forEach(row => {
    const text = row.textContent;
    if (text.includes('JUMLAH')) {
      row.cells[1].textContent = String(total);
      row.cells[2].textContent = '100.00%';
      row.cells[3].textContent = String(maleTotal);
      row.cells[4].textContent = `${total ? (maleTotal / total * 100).toFixed(2) : '0.00'}%`;
      row.cells[5].textContent = String(femaleTotal);
      row.cells[6].textContent = `${total ? (femaleTotal / total * 100).toFixed(2) : '0.00'}%`;
    } else if (text.includes('BELUM MENGISI')) {
      row.cells[1].textContent = '0';
    } else if (text.includes('TOTAL')) {
      row.cells[1].textContent = String(total);
    }
  });
};

const initPendudukSubtabs = () => {
  syncAgeTableWithPyramid();
  const tabs = Array.from(document.querySelectorAll('[data-penduduk-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-penduduk-panel]'));
  if (!tabs.length || !panels.length) return;

  const printButton = document.getElementById('print-umur-table');
  printButton?.addEventListener('click', () => window.print());

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.pendudukTab;
      tabs.forEach(item => {
        const active = item === tab;
        item.classList.toggle('active', active);
        item.setAttribute('aria-selected', String(active));
      });
      panels.forEach(panel => {
        panel.hidden = panel.dataset.pendudukPanel !== target;
      });

      window.requestAnimationFrame(() => {
        document.querySelectorAll('canvas').forEach(canvas => {
          const chart = typeof Chart !== 'undefined' ? Chart.getChart(canvas) : null;
          if (chart) chart.resize();
        });
        const activePanel = document.querySelector(`[data-penduduk-panel="${target}"]`);
        activePanel?.querySelector('h2')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });
  });
};

syncAgeTableWithPyramid();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    initInfographicCharts();
    initPendudukSubtabs();
  }, { once: true });
} else {
  initInfographicCharts();
  initPendudukSubtabs();
}
window.addEventListener('load', () => {
  if (typeof Chart !== 'undefined') {
    document.querySelectorAll('canvas[data-infographic-chart], #dusun-chart').forEach(canvas => {
      if (!canvas.dataset.initialized && !Chart.getChart(canvas)) {
        canvas.dataset.initialized = 'true';
      }
    });
  }
}, { once: true });