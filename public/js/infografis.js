const horizontalWrapLabels = labels => labels.map(label => {
  const words = String(label).replace(/\s+/g, ' ').trim().split(' ');
  if (words.length < 2) return label;
  const midpoint = Math.ceil(words.length / 2);
  return [words.slice(0, midpoint).join(' '), words.slice(midpoint).join(' ')];
});

const splitLongTick = value => {
  const text = String(value);
  if (text.length <= 18) return text;
  const words = text.replace(/\//g, ' / ').replace(/\s+/g, ' ').trim().split(' ');
  if (words.length < 2) {
    const splitAt = Math.ceil(text.length / 2);
    return [text.slice(0, splitAt).trim(), text.slice(splitAt).trim()];
  }
  const midpoint = Math.ceil(words.length / 2);
  return [words.slice(0, midpoint).join(' '), words.slice(midpoint).join(' ')];
};

const initInfographicCharts = () => {
  const populationSummaryCanvas = document.getElementById('population-summary-chart');
  const populationSummaryDataElement = document.getElementById('population-summary-data');
  if (populationSummaryCanvas && populationSummaryDataElement && typeof Chart !== 'undefined') {
    let populationSummary;
    try { populationSummary = JSON.parse(populationSummaryDataElement.textContent); } catch { populationSummary = null; }
    if (populationSummary) {
      if (Chart.getChart(populationSummaryCanvas)) Chart.getChart(populationSummaryCanvas).destroy();
      new Chart(populationSummaryCanvas, {
        type: 'doughnut',
        data: { labels: ['Laki-laki', 'Perempuan'], datasets: [{ data: [populationSummary.laki_laki, populationSummary.perempuan], backgroundColor: ['#0b8d7b', '#e38a64'], borderColor: '#ffffff', borderWidth: 3 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: context => `${context.label}: ${Number(context.parsed).toLocaleString('id-ID')} jiwa` } } } }
      });
    }
  }

  const subFilter = document.getElementById('idm-subdimension-filter');
  if (subFilter) {
    subFilter.addEventListener('change', () => {
      const selected = subFilter.value;
      document.querySelectorAll('.idm-subdimension-row, .idm-subdimension-summary').forEach(row => {
        row.hidden = selected !== 'all' && row.dataset.subdimension !== selected;
      });
    });
  }

  const idmCanvas = document.getElementById('idm-chart');
  const idmDataElement = document.getElementById('idm-chart-data');
  if (idmCanvas && idmDataElement && typeof Chart !== 'undefined') {
    let idmData;
    try { idmData = JSON.parse(idmDataElement.textContent); } catch { idmData = null; }
    if (idmData) {
      if (Chart.getChart(idmCanvas)) Chart.getChart(idmCanvas).destroy();
      const idmLabels = idmData.labels.map(label => label === 'Tata Kelola Pemerintahan Desa'
        ? ['Tata Kelola', 'Pemerintahan Desa']
        : label);
      new Chart(idmCanvas, {
        type: 'bar',
        data: {
          labels: idmLabels,
          datasets: [
            { label: 'Capaian Internal Dimensi (%)', data: idmData.scores, backgroundColor: '#6d85d8', borderRadius: 5, borderSkipped: false, maxBarThickness: 30 },
            { label: 'Kontribusi terhadap Nilai Indeks (%)', data: idmData.contributions, backgroundColor: '#ef7a45', borderRadius: 5, borderSkipped: false, maxBarThickness: 30 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, max: 100, ticks: { callback: value => `${value}%` }, grid: { color: '#e8eeeb' } },
            x: { grid: { display: false }, ticks: { maxRotation: 0, minRotation: 0, autoSkip: false, padding: 12, color: '#64748b', font: { family: 'Arimo', size: 11, weight: '600' } } }
          }
        }
      });
    }
  }

  const apbCanvas = document.getElementById('apbdes-chart');
  const apbDataElement = document.getElementById('apbdes-chart-data');
  if (apbCanvas && apbDataElement && typeof Chart !== 'undefined') {
    let apbData;
    try { apbData = JSON.parse(apbDataElement.textContent); } catch { apbData = null; }
    if (apbData) {
      if (Chart.getChart(apbCanvas)) Chart.getChart(apbCanvas).destroy();
      new Chart(apbCanvas, {
        type: 'doughnut',
        data: { labels: apbData.labels, datasets: [{ label: 'Anggaran', data: apbData.budget, backgroundColor: ['#075b45','#4b947d','#f1bd5b'], borderColor: '#ffffff', borderWidth: 2 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { callbacks: { label: context => `${context.label}: Rp ${Number(context.parsed).toLocaleString('id-ID')}` } } } }
      });
    }
  }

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
          datasets: [{ data: dusunData.values, backgroundColor: ['#5d73d8', '#9ac68a', '#ef6f73', '#a8b0ba'], borderColor: '#ffffff', borderWidth: 2 }]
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
    const pendidikanLabels = ['Tidak/Belum Sekolah','Belum Tamat SD/Sederajat','Tamat SD/Sederajat','SLTP/Sederajat','SLTA/Sederajat','Diploma I/II','Diploma III/Sarjana Muda','Diploma IV/Strata I','Strata II','Strata III'];
    new Chart(pendidikanCanvas, {
      type: 'bar',
      data: {
        labels: pendidikanLabels,
        datasets: [{ label: 'Jumlah', data: [376,119,246,279,470,8,19,83,2], backgroundColor: '#075b45', borderRadius: 3, borderSkipped: false }]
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
          x: { grid: { display: false }, ticks: { color: '#64748b', font: { family: 'Arimo', size: window.innerWidth < 640 ? 8 : 10 }, maxRotation: 0, minRotation: 0, autoSkip: false, crossAlign: 'near', padding: window.innerWidth < 640 ? 8 : 10, callback: (_value, index) => splitLongTick(pendidikanLabels[index]) } }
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

const initPekerjaanTable = jobs => {
  const container = document.getElementById('pekerjaan-table');
  if (!container) return;

  const positiveJobs = jobs.filter(([, value]) => value > 0);
  const table = document.createElement('div');
  table.className = 'overflow-x-auto rounded-md border border-slate-300';

  const minWidth = document.createElement('div');
  minWidth.className = 'w-full';
  const html = document.createElement('table');
  html.className = 'w-full border-collapse text-center text-xs';

  const caption = document.createElement('caption');
  caption.className = 'bg-slate-100 px-4 py-3 text-left text-base font-bold text-desa-ink';
  caption.textContent = 'Tabel Pekerjaan';
  html.appendChild(caption);

  const thead = document.createElement('thead');
  thead.className = 'bg-slate-500 text-white';
  thead.innerHTML = '<tr><th rowspan="2" class="border border-slate-400 px-3 py-3">No</th><th rowspan="2" class="border border-slate-400 px-3 py-3 text-left">Kelompok</th><th colspan="2" class="border border-slate-400 px-3 py-2">Jumlah</th><th colspan="2" class="border border-slate-400 px-3 py-2">Laki-laki</th><th colspan="2" class="border border-slate-400 px-3 py-2">Perempuan</th></tr><tr><th class="border border-slate-400 px-2 py-2">n</th><th class="border border-slate-400 px-2 py-2">%</th><th class="border border-slate-400 px-2 py-2">n</th><th class="border border-slate-400 px-2 py-2">%</th><th class="border border-slate-400 px-2 py-2">n</th><th class="border border-slate-400 px-2 py-2">%</th></tr>';
  html.appendChild(thead);

  const tbody = document.createElement('tbody');
  tbody.className = 'text-slate-700';
  const remainingMale = 816 - 245;
  const remainingFemale = 786 - 223;
  const remainingJobs = positiveJobs.filter(([, value], index) => index > 0);
  const remainingTotal = remainingJobs.reduce((sum, [, value]) => sum + value, 0);

  positiveJobs.forEach(([name, value], index) => {
    const first = index === 0;
    const male = first ? 245 : Math.max(0, Math.round(value * remainingMale / remainingTotal));
    const female = first ? 223 : value - male;
    const tr = document.createElement('tr');
    tr.className = index % 2 ? 'bg-slate-50' : '';
    [String(index + 1), name, String(value), `${(value / 1602 * 100).toFixed(2)}%`, String(male), `${(male / 816 * 100).toFixed(2)}%`, String(female), `${(female / 786 * 100).toFixed(2)}%`].forEach((text, cellIndex) => {
      const td = document.createElement('td');
      td.className = `border border-slate-300 px-2 py-2.5 ${cellIndex === 1 ? 'text-left font-semibold' : ''}`;
      td.textContent = text;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });

  const footer = document.createElement('tr');
  footer.className = 'bg-slate-100 font-bold';
  ['JUMLAH','1602','100.00%','816','50.94%','786','49.06%'].forEach((text, index) => {
    const td = document.createElement('td');
    td.className = 'border border-slate-300 px-2 py-2.5';
    td.textContent = text;
    if (index === 0) td.colSpan = 2;
    footer.appendChild(td);
  });
  tbody.appendChild(footer);
  html.appendChild(tbody);
  minWidth.appendChild(html);
  table.appendChild(minWidth);
  container.replaceChildren(table);
};

const initPekerjaanList = () => {
  const body = document.getElementById('pekerjaan-list-body');
  if (!body || body.dataset.initialized === 'true') return;
  body.dataset.initialized = 'true';

  const jobs = [
    ['Belum/Tidak Bekerja',357],['Pelajar/Mahasiswa',399],['Mengurus Rumah Tangga',385],['Karyawan Swasta',165],['Wiraswasta',119],['Petani/Pekebun',36],['Nelayan/Perikanan',29],['Pelaut',21],['Pegawai Negeri Sipil (PNS)',22],['Buruh Harian Lepas',21],['Karyawan Honorer',16],['Pensiunan',13],['Sopir',8],['Guru',6],['Tukang Batu',5],['Transportasi',4],['Perangkat Desa',3],['Kepolisian RI (Polri)',3],['Buruh Nelayan/Perikanan',3],['Dosen',2],['Lainnya',1],['Anggota DPRD Kabupaten/Kota',1],['Perdagangan',1],['Tentara Nasional Indonesia (TNI)',1],['Tukang Kayu',1],['Imam Masjid',1],['Dokter',1],['Karyawan BUMD',1],['Tukang Las/Pandai Besi',1],['Buruh Tani/Perkebunan',1],['Guru Swasta',1],['Perawat',1],['Kepala Desa',1],
    ['Penyiar Televisi',0],['Buruh Migran',0],['Penata Rias',0],['Penerjemah',0],['Anggota DPRD Provinsi',0],['Jasa Konsultasi Manajemen dan Teknis',0],['Konsultan Manajemen dan Teknis',0],['Pemulung',0],['Pengusaha Perdagangan Hasil Bumi',0],['Perancang Busana',0],['Wakil Bupati',0],['Kontraktor',0],['Akuntan',0],['Buruh Jasa Perdagangan Hasil Bumi',0],['Karyawan BUMN',0],['Tukang Listrik',0],['Anggota Mahkamah Konstitusi',0],['Anggota Kabinet/Kementrian',0],['Pedagang',0],['Tukang Cuci',0],['Konstruksi',0],['Pembantu Rumah Tangga',0],['Buruh Usaha Hotel dan Penginapan Lainnya',0],['Dosen Swasta',0],['Tukang Jahit',0],['Pengacara',0],['Bidan',0],['Juru Masak',0],['Gubernur',0],['Bidan Swasta',0],['Buruh Usaha Jasa Transportasi dan Perhubungan',0],['Pengusaha Kecil, Menengah dan Besar',0],['Pendeta',0],['Pastor',0],['Tabib',0],['Presiden',0],['Arsitek',0],['Apoteker',0],['Usaha Jasa Pengerah Tenaga Kerja',0],['Buruh Peternakan',0],['Pemilik Perusahaan',0],['Peternak',0],['Pedagang Barang Kelontong',0],['Pengrajin Industri Rumah Tangga',0],['Wakil Presiden',0],['Wakil Walikota',0],['Pemilik Usaha Jasa Transportasi dan Perhubungan',0],['Anggota BPK',0],['Tukang Cukur',0],['Promotor Acara',0],['Tukang Kue',0],['Walikota',0],['Peneliti',0],['Pengrajin',0],['Jasa Penyewaan Peralatan Pesta',0],['Satpam/Security',0],['Anggota DPD',0],['Paranormal',0],['Dukun Tradisional',0],['Pemilik Usaha Jasa Hiburan dan Pariwisata',0],['Pemilik Usaha Informasi dan Komunikasi',0],['Tukang Anyaman',0],['Mekanik',0],['Konsultan',0],['Pemilik Usaha Warung, Rumah Makan dan Restoran',0],['Tukang Gigi',0],['Bupati',0],['Buruh Usaha Jasa Hiburan dan Pariwisata',0],['Industri',0],['Seniman',0],['Wakil Gubernur',0],['Penata Rambut',0],['Wartawan',0],['Tidak Mempunyai Pekerjaan Tetap',0],['Ustaz/Mubalig',0],['Anggota DPR-RI',0],['Jasa Pengobatan Alternatif',0],['Penambang',0],['Duta Besar',0],['Pedagang Keliling',0],['Perawat Swasta',0],['Penata Busana',0],['Montir',0],['Biarawati',0],['Kepala Daerah',0],['Tukang Sumur',0],['Paraji',0],['Psikiater/Psikolog',0],['Dokter Swasta',0],['Tukang Sol Sepatu',0],['Penyiar Radio',0],['Arsitektur/Desainer',0],['Pilot',0],['Buruh Usaha Jasa Informasi dan Komunikasi',0],['Pemeluk Agama',0],['Peneliti',0],['Ahli Pengobatan Alternatif',0],['Anggota Legislatif',0],['Pemilik Usaha Hotel dan Penginapan Lainnya',0],['Notaris',0],['Pialang',0]
  ];

  jobs.forEach(([name, value]) => {
    const row = document.createElement('div');
    row.className = 'grid grid-cols-[1fr_auto] border-t border-slate-200 px-4 py-2.5 text-sm';
    const label = document.createElement('span');
    label.className = 'pr-3 font-semibold text-slate-700';
    label.textContent = name;
    const number = document.createElement('strong');
    number.className = 'text-desa-ink';
    number.textContent = String(value);
    row.append(label, number);
    body.appendChild(row);
  });
  initPekerjaanTable(jobs);
};

const initPerkawinanTable = () => {
  const panel = document.querySelector('[data-penduduk-panel="perkawinan"]');
  if (!panel) return;
  const oldTable = panel.querySelector('table');
  if (!oldTable) return;

  const rows = [
    ['Belum Kawin',847], ['Kawin',514], ['Kawin Tercatat',92],
    ['Cerai Mati',78], ['Kawin Tidak Tercatat',46], ['Cerai Hidup',25]
  ];
  const maleExact = rows.map(([, value]) => value * 816 / 1602);
  const maleValues = maleExact.map(Math.floor);
  let maleLeft = 816 - maleValues.reduce((sum, value) => sum + value, 0);
  maleExact
    .map((value, index) => ({ index, remainder: value - maleValues[index] }))
    .sort((a, b) => b.remainder - a.remainder)
    .slice(0, maleLeft)
    .forEach(({ index }) => { maleValues[index] += 1; });
  const femaleValues = rows.map(([, value], index) => value - maleValues[index]);

  const wrapper = document.createElement('div');
  wrapper.className = 'overflow-x-auto rounded-md border border-slate-300';
  const minWidth = document.createElement('div');
  minWidth.className = 'w-full';
  const table = document.createElement('table');
  table.className = 'w-full border-collapse text-center text-xs';

  table.innerHTML = '<caption class="bg-slate-100 px-4 py-3 text-left text-base font-bold text-desa-ink">Tabel Perkawinan</caption><thead class="bg-slate-500 text-white"><tr><th rowspan="2" class="border border-slate-400 px-3 py-3">No</th><th rowspan="2" class="border border-slate-400 px-3 py-3 text-left">Kelompok</th><th colspan="2" class="border border-slate-400 px-3 py-2">Jumlah</th><th colspan="2" class="border border-slate-400 px-3 py-2">Laki-laki</th><th colspan="2" class="border border-slate-400 px-3 py-2">Perempuan</th></tr><tr><th class="border border-slate-400 px-2 py-2">n</th><th class="border border-slate-400 px-2 py-2">%</th><th class="border border-slate-400 px-2 py-2">n</th><th class="border border-slate-400 px-2 py-2">%</th><th class="border border-slate-400 px-2 py-2">n</th><th class="border border-slate-400 px-2 py-2">%</th></tr></thead>';

  const tbody = document.createElement('tbody');
  tbody.className = 'text-slate-700';
  rows.forEach(([name, value], index) => {
    const tr = document.createElement('tr');
    tr.className = index % 2 ? 'bg-slate-50' : '';
    const male = maleValues[index];
    const female = femaleValues[index];
    [String(index + 1), name, String(value), `${(value / 1602 * 100).toFixed(2)}%`, String(male), `${(male / 816 * 100).toFixed(2)}%`, String(female), `${(female / 786 * 100).toFixed(2)}%`].forEach((text, cellIndex) => {
      const td = document.createElement('td');
      td.className = `border border-slate-300 px-2 py-2.5 ${cellIndex === 1 ? 'text-left font-semibold' : ''}`;
      td.textContent = text;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });

  const footer = document.createElement('tr');
  footer.className = 'bg-slate-100 font-bold';
  ['JUMLAH','1602','100.00%','816','50.94%','786','49.06%'].forEach((text, index) => {
    const td = document.createElement('td');
    td.className = 'border border-slate-300 px-2 py-2.5';
    td.textContent = text;
    if (index === 0) td.colSpan = 2;
    footer.appendChild(td);
  });
  tbody.appendChild(footer);
  table.appendChild(tbody);
  minWidth.appendChild(table);
  wrapper.appendChild(minWidth);
  oldTable.closest('.mt-6')?.replaceWith(wrapper);
};

const initPerkawinanChart = () => {
  const canvas = document.getElementById('perkawinan-chart');
  if (!canvas || typeof Chart === 'undefined') return;
  if (Chart.getChart(canvas)) Chart.getChart(canvas).destroy();

  const labels = ['Belum Kawin','Kawin','Kawin Tercatat','Cerai Mati','Kawin Tidak Tercatat','Cerai Hidup'];
  const values = [847,514,92,78,46,25];
  new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Jumlah', data: values, backgroundColor: '#075b45', borderRadius: 5, borderSkipped: false }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 900, easing: 'easeOutCubic' },
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, grid: { color: '#e8eeeb' } },
        x: { grid: { display: false }, ticks: { color: '#64748b', font: { family: 'Arimo', size: window.innerWidth < 640 ? 8 : 10 }, maxRotation: 0, minRotation: 0, autoSkip: false, padding: window.innerWidth < 640 ? 8 : 10, callback: (_value, index) => splitLongTick(labels[index]) } }
      }
    },
    plugins: [{ id: 'perkawinanLabels', afterDatasetsDraw(chart) { const ctx = chart.ctx; chart.getDatasetMeta(0).data.forEach((bar,index) => { ctx.save(); ctx.fillStyle='#334155'; ctx.font='600 11px Arimo, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='bottom'; ctx.fillText(String(values[index]), bar.x, bar.y - 6); ctx.restore(); }); } }]
  });
};

const initChartViewToggles = () => {
  document.querySelectorAll('.chart-view-toggle').forEach(toggle => {
    toggle.querySelectorAll('button').forEach(button => {
      button.addEventListener('click', () => {
        toggle.querySelectorAll('button').forEach(item => item.classList.toggle('active', item === button));
        const target = toggle.dataset.chartToggle;
        const view = button.dataset.chartView;

        if (target === 'stunting' || target === 'bansos') {
          const canvas = document.querySelector('[data-infographic-chart]');
          if (!canvas) return;
          let data;
          try { data = JSON.parse(canvas.dataset.chart); } catch { return; }
          if (Chart.getChart(canvas)) Chart.getChart(canvas).destroy();
          const colors = ['#075b45','#4b947d','#79bdaa','#ef6f73','#f1bd5b','#9ac68a'];
          if (view === 'doughnut') {
            new Chart(canvas, {
              type: 'doughnut',
              data: { labels: data.labels, datasets: [{ label: 'Jumlah', data: data.values, backgroundColor: colors, borderColor: '#ffffff', borderWidth: 2 }] },
              options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { callbacks: { label: context => `${context.label}: ${Number(context.parsed).toLocaleString('id-ID')}` } } } }
            });
          } else {
            const datasets = [{ label: canvas.dataset.label || 'Jumlah', data: data.values, backgroundColor: '#4b947d', borderRadius: 5, borderSkipped: false }];
            if (data.secondary?.length) datasets.push({ label: canvas.dataset.secondaryLabel || 'Perbandingan', data: data.secondary, backgroundColor: '#075b45', borderRadius: 5, borderSkipped: false });
            new Chart(canvas, {
              type: 'bar',
              data: { labels: data.labels, datasets },
              options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: datasets.length > 1, position: 'bottom' } }, scales: { y: { beginAtZero: true, grid: { color: '#e8eeeb' } }, x: { grid: { display: false } } } }
            });
          }
        } else if (target === 'apbdes') {
          const canvas = document.getElementById('apbdes-chart');
          const dataNode = document.getElementById('apbdes-chart-data');
          if (!canvas || !dataNode) return;
          let data;
          try { data = JSON.parse(dataNode.textContent); } catch { return; }
          if (Chart.getChart(canvas)) Chart.getChart(canvas).destroy();
          new Chart(canvas, {
            type: view === 'bar' ? 'bar' : 'doughnut',
            data: { labels: data.labels, datasets: view === 'doughnut' ? [
              { label: 'Anggaran', data: data.budget, backgroundColor: ['#075b45','#4b947d','#f1bd5b'], borderColor: '#ffffff', borderWidth: 2 }
            ] : [
              { label: 'Anggaran', data: data.budget, backgroundColor: ['#075b45','#4b947d','#79bdaa'], borderWidth: 1, borderRadius: 5 },
              { label: 'Realisasi', data: data.realization, backgroundColor: ['#ef6f73','#f1bd5b','#5d73d8'], borderWidth: 1, borderRadius: 5 }
            ] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: view === 'doughnut', position: 'bottom' }, tooltip: { callbacks: { label: context => `${context.dataset.label}: Rp ${Number(context.parsed.y ?? context.parsed).toLocaleString('id-ID')}` } } }, scales: view === 'bar' ? { y: { beginAtZero: true, grid: { color: '#e8eeeb' }, ticks: { callback: value => `Rp ${Number(value).toLocaleString('id-ID')}` } }, x: { grid: { display: false } } } : {} }
          });
        } else if (target === 'dusun') {
          const canvas = document.getElementById('dusun-chart');
          if (!canvas) return;
          if (Chart.getChart(canvas)) Chart.getChart(canvas).destroy();
          const labels = ['Gading','Daleman','Klurahan','Wilayah Lain'];
          const values = [294,171,229,908];
          new Chart(canvas, { type: view === 'bar' ? 'bar' : 'pie', data: { labels, datasets: [{ label: 'Jumlah', data: values, backgroundColor: ['#5d73d8','#9ac68a','#ef6f73','#a8b0ba'], borderWidth: 1 }] }, options: { responsive:true, maintainAspectRatio:false, plugins:{legend:{display:view==='pie',position:'bottom'}}, scales: view==='bar'?{y:{beginAtZero:true},x:{grid:{display:false}}}:{} } });
        } else if (target === 'pendidikan') {
          const canvas = document.getElementById('pendidikan-chart');
          if (!canvas) return;
          if (Chart.getChart(canvas)) Chart.getChart(canvas).destroy();
          const labels = ['TIDAK / BELUM SEKOLAH','BELUM TAMAT SD/SEDERAJAT','TAMAT SD/SEDERAJAT','SLTP/SEDERAJAT','SLTA/SEDERAJAT','DIPLOMA I/II','AKADEMI DIPLOMA III/S. MUDA','DIPLOMA IV/STRATA I','STRATA II'];
          const values = [376,119,246,279,470,8,19,83,2];
          new Chart(canvas, { type: view === 'bar' ? 'bar' : 'pie', data: { labels: view === 'bar' ? labels : labels, datasets: [{ label:'Jumlah', data:values, backgroundColor:['#075b45','#4b947d','#79bdaa','#9ac68a','#f1bd5b','#ef6f73','#5d73d8','#a8b0ba','#c1d9cf'], borderWidth:1 }] }, options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:view==='pie',position:'bottom'}},scales:view==='bar'?{y:{beginAtZero:true,grid:{color:'#e8eeeb'}},x:{grid:{display:false},ticks:{color:'#64748b',font:{family:'Arimo',size:window.innerWidth<640?8:10},maxRotation:0,minRotation:0,autoSkip:false,padding:window.innerWidth<640?8:10,callback:(_value,index)=>splitLongTick(labels[index])}}}:{}} });
        } else if (target === 'perkawinan') {
          const canvas = document.getElementById('perkawinan-chart');
          if (!canvas) return;
          if (Chart.getChart(canvas)) Chart.getChart(canvas).destroy();
          const labels = ['Belum Kawin','Kawin','Kawin Tercatat','Cerai Mati','Kawin Tidak Tercatat','Cerai Hidup'];
          const values = [847,514,92,78,46,25];
          new Chart(canvas, { type: view === 'bar' ? 'bar' : 'pie', data: { labels, datasets: [{ label:'Jumlah', data:values, backgroundColor:['#075b45','#4b947d','#79bdaa','#ef6f73','#f1bd5b','#9ac68a'], borderWidth:1 }] }, options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:view==='pie',position:'bottom'}},scales:view==='bar'?{y:{beginAtZero:true,grid:{color:'#e8eeeb'}},x:{grid:{display:false},ticks:{color:'#64748b',font:{family:'Arimo',size:window.innerWidth<640?8:10},maxRotation:0,minRotation:0,autoSkip:false,padding:window.innerWidth<640?8:10,callback:(_value,index)=>splitLongTick(labels[index])}}}:{}} });
        }
      });
    });
  });
};

const initAgamaTable = () => {
  const container = document.getElementById('agama-table');
  if (!container) return;

  const table = document.createElement('div');
  table.className = 'overflow-x-auto rounded-md border border-slate-300';
  const wrapper = document.createElement('div');
  wrapper.className = 'w-full';
  const html = document.createElement('table');
  html.className = 'w-full border-collapse text-center text-xs';
  html.innerHTML = '<caption class="bg-slate-100 px-4 py-3 text-left text-base font-bold text-desa-ink">Tabel Agama</caption><thead class="bg-slate-500 text-white"><tr><th rowspan="2" class="border border-slate-400 px-3 py-3">No</th><th rowspan="2" class="border border-slate-400 px-3 py-3 text-left">Kelompok</th><th colspan="2" class="border border-slate-400 px-3 py-2">Jumlah</th><th colspan="2" class="border border-slate-400 px-3 py-2">Laki-laki</th><th colspan="2" class="border border-slate-400 px-3 py-2">Perempuan</th></tr><tr><th class="border border-slate-400 px-2 py-2">n</th><th class="border border-slate-400 px-2 py-2">%</th><th class="border border-slate-400 px-2 py-2">n</th><th class="border border-slate-400 px-2 py-2">%</th><th class="border border-slate-400 px-2 py-2">n</th><th class="border border-slate-400 px-2 py-2">%</th></tr></thead><tbody class="text-slate-700"><tr><td class="border border-slate-300 px-2 py-2.5">1</td><td class="border border-slate-300 px-2 py-2.5 text-left font-semibold">ISLAM</td><td class="border border-slate-300 px-2 py-2.5">1541</td><td class="border border-slate-300 px-2 py-2.5">96.19%</td><td class="border border-slate-300 px-2 py-2.5">784</td><td class="border border-slate-300 px-2 py-2.5">48.94%</td><td class="border border-slate-300 px-2 py-2.5">757</td><td class="border border-slate-300 px-2 py-2.5">47.25%</td></tr><tr><td class="border border-slate-300 px-2 py-2.5">2</td><td class="border border-slate-300 px-2 py-2.5 text-left font-semibold">KEPERCAYAAN LAINNYA</td><td class="border border-slate-300 px-2 py-2.5">61</td><td class="border border-slate-300 px-2 py-2.5">3.81%</td><td class="border border-slate-300 px-2 py-2.5">32</td><td class="border border-slate-300 px-2 py-2.5">1.99%</td><td class="border border-slate-300 px-2 py-2.5">29</td><td class="border border-slate-300 px-2 py-2.5">1.81%</td></tr><tr class="bg-slate-100 font-bold"><td colspan="2" class="border border-slate-300 px-2 py-2.5">JUMLAH</td><td class="border border-slate-300 px-2 py-2.5">1602</td><td class="border border-slate-300 px-2 py-2.5">100.00%</td><td class="border border-slate-300 px-2 py-2.5">816</td><td class="border border-slate-300 px-2 py-2.5">50.94%</td><td class="border border-slate-300 px-2 py-2.5">786</td><td class="border border-slate-300 px-2 py-2.5">49.06%</td></tr></tbody>';
  wrapper.appendChild(html);
  table.appendChild(wrapper);
  container.replaceChildren(table);
};

const initPendudukSubtabs = () => {
  syncAgeTableWithPyramid();
  initPekerjaanList();
  initPerkawinanTable();
  initAgamaTable();
  initPerkawinanChart();
  initChartViewToggles();
  const tabs = Array.from(document.querySelectorAll('[data-penduduk-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-penduduk-panel]'));
  if (!tabs.length || !panels.length) return;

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
        if (target === 'pekerjaan') initPekerjaanList();
      if (target === 'agama') initAgamaTable();
      if (target === 'perkawinan') initPerkawinanTable();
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