const assert = require('node:assert/strict');

const base = process.env.SMOKE_URL || 'http://localhost:3000';

function sessionCookie(response) {
  const cookie = response.headers.getSetCookie().find(value => value.startsWith('panyingkiran.sid='));
  return cookie ? cookie.split(';')[0] : null;
}

function csrfToken(html) {
  const match = html.match(/name="_csrf" value="([^"]+)/);
  return match[1];
}

async function run() {
  let response = await fetch(`${base}/`);
  let html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /SISTEM INFORMASI DESA|Desa Panyingkiran/);
  assert.match(html, /class="portal-home/);
  assert.doesNotMatch(html, /<nav[^>]*digital-portal-grid/);
  console.log('PASS public village homepage at /');

  response = await fetch(`${base}/web-profil`, { redirect: 'manual' });
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/');
  console.log('PASS /web-profil redirects permanently to /');

  response = await fetch(`${base}/web-profil`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Desa Panyingkiran/);
  assert.doesNotMatch(html, /Barowa|Kecamatan Bua|Kabupaten Luwu/);
  assert.match(html, /Wisata Alam Wai Tiddo/);
  assert.match(html, /SISTEM INFORMASI DESA/);
  assert.match(html, /Anggaran Desa/);
  assert.match(html, /data-progress=/);
  assert.match(html, /class="apb-category-panel/);
  assert.match(html, /class="site-header site-header-home/);
  assert.match(html, /Sekilas Info/);
  assert.match(html, /announcement-track/);
  assert.match(html, /rel="icon" type="image\/png" href="\/panyingkiran-logo.png"/);
  assert.match(html, /src="\/panyingkiran-logo.png"/);
  assert.match(html, /class="aparatur-carousel owl-carousel owl-theme"/);
  assert.match(html, /aparatur-carousel\.js/);
  assert.match(html, /data-carousel-item/);
  assert.doesNotMatch(html, /Masuk Admin|href="\/admin\/login"/);
  assert.match(html, /Profil Desa/);
  assert.match(html, /Data Desa/);
  assert.match(html, /name="q"/);
  assert.equal((html.match(/portal-action-card/g) || []).length, 9);
  assert.match(html, /class="site-footer/);
  assert.match(html, /fa-phone-alt/);
  assert.ok(html.indexOf('class="portal-home') < html.indexOf('class="announcement-bar'));
  assert.ok(html.indexOf('class="announcement-bar') < html.indexOf('Data Statistik Kependudukan'));
  response = await fetch(`${base}/panyingkiran-logo.png`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /image\/png/);
  console.log('PASS Web Profil homepage and seeded content');

  response = await fetch(`${base}/api/population-summary`);
  assert.equal(response.status, 200);
  const populationSummary = await response.json();
  assert.deepEqual(Object.keys(populationSummary).sort(), ['kepala_keluarga', 'laki_laki', 'meninggal', 'pendidikan', 'perempuan', 'pindah', 'status_perkawinan', 'total'].sort());
  assert.ok(Array.isArray(populationSummary.pendidikan));
  assert.ok(Array.isArray(populationSummary.status_perkawinan));
  console.log('PASS aggregate population summary API');

  response = await fetch(`${base}/profil`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /href="\/">Beranda/);
  assert.doesNotMatch(html, /Sekilas Info|announcement-bar/);
  assert.doesNotMatch(html, /Kehidupan masyarakat tumbuh dari tradisi gotong royong/);
  assert.doesNotMatch(html, /Batas administratif terperinci dapat diperbarui/);
  console.log('PASS profile migration text normalized');

  response = await fetch(`${base}/cari?q=penduduk`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Hasil pencarian|penduduk/i);
  console.log('PASS homepage search returns a search results page');

  response = await fetch(`${base}/berita`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Gotong Royong/);
  console.log('PASS public news collection');

  response = await fetch(`${base}/web-profil`);
  html = await response.text();
  if (html.includes('/umkm/kopi-robusta-panyingkiran')) {
    response = await fetch(`${base}/umkm/kopi-robusta-panyingkiran`);
    assert.equal(response.status, 200);
    console.log('PASS homepage product link opens product detail');
  } else {
    console.log('SKIP seeded product link check: no matching product in local database');
  }

  for (const route of ['/web-profil', '/pelayanan', '/perpajakan', '/bansos', '/resepsionis', '/profil', '/pemerintah', '/infografis', '/infografis/penduduk', '/infografis/apbdes', '/infografis/stunting', '/infografis/bansos', '/infografis/indeks-desa', '/infografis/sdgs', '/wisata', '/wisata/wisata-alam-wai-tiddo', '/belanja', '/umkm', '/listing', '/potensi', '/galeri', '/halaman/ppid', '/pengaduan']) {
    response = await fetch(`${base}${route}`);
    assert.equal(response.status, 200, `public route ${route} should render`);
  }
  console.log('PASS public profile, six infographic views, tourism, marketplace, and directory');

  response = await fetch(`${base}/listing`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Jelajahi Desa Panyingkiran/);
  assert.match(html, /Kantor layanan, sekolah, fasilitas kesehatan/);
  assert.match(html, /village-map-search/);
  assert.match(html, /village-map-canvas/);
  assert.match(html, /village-map\.js/);
  response = await fetch(`${base}/vendor/leaflet/leaflet.js`);
  assert.equal(response.status, 200);
  console.log('PASS interactive village map page and Leaflet assets');

  response = await fetch(`${base}/admin`, { redirect: 'manual' });
  assert.equal(response.status, 200);
  assert.match(html = await response.text(), /Selamat Datang|nama@siniades\.go\.id|Kata Sandi/);
  assert.match(html, /admin-login\.css/);
  response = await fetch(`${base}/login-assets/login-banner.png`);
  assert.equal(response.status, 200);
  response = await fetch(`${base}/gate/menu`, { redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.match(response.headers.get('location'), /\/admin\?returnTo=/);
  response = await fetch(`${base}/administrasi`, { redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.match(response.headers.get('location'), /\/admin\?returnTo=/);
  response = await fetch(`${base}/admin/pelayanan`, { redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.match(response.headers.get('location'), /\/admin\?returnTo=/);
  response = await fetch(`${base}/admin/login`, { redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.match(response.headers.get('location'), /\/admin\?returnTo=/);
  response = await fetch(`${base}/admin?returnTo=%2Fgate%2Fmenu`);
  html = await response.text();
  let cookie = sessionCookie(response);
  assert.equal(response.status, 200);
  assert.match(html, /rel="icon" type="image\/png" href="\/panyingkiran-logo.png"/);
  response = await fetch(`${base}/login`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrfToken(html), username: 'admin', password: 'barowa123' })
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/login/success?returnTo=%2Fgate%2Fmenu');
  cookie = sessionCookie(response);
  assert.ok(cookie, 'login should issue an authenticated session cookie');
  response = await fetch(`${base}/login/success?returnTo=%2Fgate%2Fmenu`, { headers: { cookie, redirect: 'manual' } });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Login berhasil/);
  assert.match(html, /data-redirect-delay="2000"/);
  assert.match(html, /data-redirect-to="\/gate\/menu"/);
  assert.doesNotMatch(html, /Akses terverifikasi|data-login-countdown|Melanjutkan dalam beberapa detik/);
  response = await fetch(`${base}/login/success?returnTo=https%3A%2F%2Fexample.com`, { headers: { cookie } });
  html = await response.text();
  assert.match(html, /data-redirect-to="\/gate\/menu"/);
  console.log('PASS admin login and session cookie');

  response = await fetch(`${base}/gate/menu`, { headers: { cookie } });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.equal((html.match(/<a class="gate-menu-card"/g) || []).length, 6);
  assert.match(html, /gate-profile-square/);
  assert.match(html, /gate-profile-menu/);
  assert.match(html, /gate-profile-modal/);
  assert.match(html, /gate-logout-modal/);
  assert.match(html, /href="\/admin\/dashboard"[^>]*>[\s\S]*?<strong>Web Desa<\/strong>/);
  response = await fetch(`${base}/gate/profile`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrfToken(html), display_name: 'Administrator Desa', username: 'admin', email: 'admin@simades.go.id' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/gate/menu`, { headers: { cookie } });
  html = await response.text();
  assert.match(html, /Administrator Desa/);
  assert.match(html, /admin@simades\.go\.id/);
  response = await fetch(`${base}/gate/profile`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrfToken(html), display_name: 'admin', username: 'admin', email: '' })
  });
  assert.equal(response.status, 302);
  console.log('PASS profile square, dropdown, edit modal, logout modal, and profile update');

  response = await fetch(`${base}/admin`, { headers: { cookie }, redirect: 'manual' });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/gate/menu');
  response = await fetch(`${base}/admin/dashboard`, { headers: { cookie } });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Akses cepat/);
  assert.match(html, /Dashboard/);
  response = await fetch(`${base}/gate/menu`, { headers: { cookie } });
  html = await response.text();
  const token = csrfToken(html);
  const administrationBooks = ['peraturan-desa', 'keputusan-kades', 'inventaris-desa', 'aparat-desa', 'tanah-kas-desa', 'tanah-desa', 'agenda', 'ekspedisi', 'lembaran-desa', 'mutasi-penduduk', 'rekap-penduduk', 'penduduk-sementara', 'ktp-kk', 'apb-desa', 'rab-desa', 'kas-kegiatan', 'kas-umum', 'kas-pembantu', 'bank-desa', 'rkp-desa', 'kegiatan-pembangunan', 'hasil-pembangunan', 'kpm-desa', 'lembaga-desa', 'anggota-pkk', 'anggota-bpd', 'keputusan-bpd', 'kegiatan-bpd', 'agenda-bpd'];
  const adminRoutes = ['/gate/menu', '/admin/pengaturan', '/admin/pengaturan?tab=roles', '/administrasi', '/administrasi/penduduk', '/administrasi/klasifikasi', '/administrasi/klasifikasi?by=umur', '/administrasi/prodeskel', ...administrationBooks.map(key => `/administrasi/buku/${key}`), '/admin/pelayanan', '/admin/beranda', '/admin/pengaduan', '/admin/sampah', '/admin/pengaturan/manajemen-halaman', '/admin/pengaturan/manajemen-halaman/editor/bawaan/ppid', ...['sambutan', 'profil', 'pemerintah', 'berita', 'potensi', 'wisata', 'galeri', 'umkm', 'apb', 'listing', 'infografis'].flatMap(type => [`/admin/${type}`, `/admin/${type}/new`])];
  for (const route of adminRoutes) {
    response = await fetch(`${base}${route}`, { headers: { cookie } });
    assert.equal(response.status, 200, `admin route ${route} should render`);
  }
  for (const route of ['/administrasi', '/admin/dashboard', '/admin/pelayanan', '/admin/perpajakan', '/admin/bansos', '/admin/resepsionis', '/admin/pengaturan']) {
    response = await fetch(`${base}${route}`, { headers: { cookie } });
    html = await response.text();
    assert.match(html, /class="admin-module-header"/, `${route} should use the shared module header`);
    assert.match(html, /DESA PANYINGKIRAN/);
    assert.match(html, /href="\/gate\/menu"[^>]*aria-label="Portal Modul"/, `${route} should show the module portal control`);
    assert.match(html, /class="gate-profile-square"[^>]*aria-label="Buka menu profil"/, `${route} should show the profile control`);
    assert.match(html, /id="gate-profile-menu"/);
    assert.match(html, /data-open-profile/);
    assert.match(html, /id="gate-profile-modal"/);
    assert.match(html, /action="\/admin\/logout"/);
    assert.match(html, /class="admin-module-portal"/);
    assert.doesNotMatch(html, /class="admin-module-brand" href="\//, `${route} brand should not navigate to the public homepage`);
    assert.match(html, /fa-th-large/);
    assert.match(html, /data-gate-avatar/);
    assert.doesNotMatch(html, /aria-label="Navigasi sistem"/, `${route} should not show the old global module-link row`);
  }
  response = await fetch(`${base}/admin/perpajakan?tab=settings`, { headers: { cookie } });
  html = await response.text();
  for (const field of ['bapenda_address', 'nop_prefix', 'active_year', 'njkp_percent', 'minimum_receipt', 'deadline', 'monthly_fine_percent', 'max_fine_months']) {
    assert.match(html, new RegExp(`name="${field}"`), `tax settings should include ${field}`);
  }
  assert.doesNotMatch(html, /Desain Kop Cetak|data-add-header-line|name="print_header_design"/);
  const currentTaxSetting = field => {
    const inputValue = html.match(new RegExp(`<input[^>]*name="${field}"[^>]*value="([^"]*)"`))?.[1];
    if (inputValue !== undefined) return inputValue;
    return html.match(new RegExp(`<select[^>]*name="${field}"[\\s\\S]*?<option value="([^"]+)"[^>]*selected`))?.[1] || '';
  };
  const taxSettingsValues = Object.fromEntries(['bapenda_address', 'nop_prefix', 'active_year', 'njkp_percent', 'minimum_receipt', 'deadline', 'monthly_fine_percent', 'max_fine_months'].map(field => [field, currentTaxSetting(field)]));
  const originalMinimumReceipt = taxSettingsValues.minimum_receipt;
  taxSettingsValues.minimum_receipt = '3000000';
  response = await fetch(`${base}/admin/perpajakan/settings`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, ...taxSettingsValues })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/admin/perpajakan?tab=settings`, { headers: { cookie } });
  html = await response.text();
  assert.match(html, /class="module-flash tax-notice"/);
  assert.match(html, new RegExp(`name="nop_prefix" value="${taxSettingsValues.nop_prefix}"`));
  const savedMinimumReceipt = html.match(/name="minimum_receipt"[^>]*value="([^"]*)"/)?.[1] || '';
  assert.equal(savedMinimumReceipt, '3000000', `minimum receipt should save the formatted browser value as digits; got ${savedMinimumReceipt}`);
  taxSettingsValues.minimum_receipt = originalMinimumReceipt;
  response = await fetch(`${base}/admin/perpajakan/settings`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, ...taxSettingsValues })
  });
  assert.equal(response.status, 302);
  assert.doesNotMatch(html, /Desain Kop Cetak|data-add-header-line|name="print_header_design"/);
  response = await fetch(`${base}/admin/pengaturan?tab=print-header`, { headers: { cookie } });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Desain Kop Cetak/);
  assert.match(html, /data-add-header-line/);
  assert.equal((html.match(/data-header-line/g) || []).length, 5);
  assert.match(html, /Dua garis: satu tebal, satu normal/);
  const savedHeaderLines = [...html.matchAll(/<fieldset class="tax-header-line" data-header-line>([\s\S]*?)<\/fieldset>/g)].map(([, line]) => ({
    text: line.match(/data-line-text maxlength="255" value="([^"]*)"/)?.[1] || '',
    fontSize: Number(line.match(/data-line-size min="8" max="72" step="1" value="([^"]*)"/)?.[1] || 12),
    bold: /data-line-bold[^>]*\bchecked\b/.test(line),
    italic: /data-line-italic[^>]*\bchecked\b/.test(line)
  }));
  const savedHeaderLogo = html.match(/id="tax-header-logo-path" value="([^"]*)"/)?.[1] || '/panyingkiran-logo.png';
  const savedHeaderBorder = html.match(/data-header-border-style[\s\S]*?<option value="([^"]+)"[^>]*selected/)?.[1] || 'double-heavy';
  const headerDesign = JSON.stringify({ logoPath: savedHeaderLogo, borderStyle: savedHeaderBorder, lines: savedHeaderLines });
  response = await fetch(`${base}/admin/pengaturan/print-header`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, print_header_design: headerDesign })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/admin/pengaturan?tab=print-header`, { headers: { cookie } });
  html = await response.text();
  assert.match(html, /value="Pemerintah Desa Panyingkiran"/);
  response = await fetch(`${base}/admin/perpajakan/print/dhkp?year=2026`, { headers: { cookie } });
  html = await response.text();
  assert.match(html, /print-header-lines/);
  response = await fetch(`${base}/admin/perpajakan`, { headers: { cookie } });
  html = await response.text();
  assert.doesNotMatch(html, /title="Refresh"/);
  response = await fetch(`${base}/admin/perpajakan?tab=dhkp`, { headers: { cookie } });
  html = await response.text();
  assert.equal((html.match(/Daftar Himpunan Ketetapan Pajak dan Pembayaran \(DHKP\)/g) || []).length, 1);
  assert.match(html, /data-toggle-tax-sidebar/);
  assert.match(html, /name="luas_bangunan"[^>]*required/);
  assert.match(html, /id="tax-field-map"[^>]*tabindex="0"/);
  assert.match(html, /<i class="fas fa-save"><\/i>Simpan/);
  const staleTaxIds = (html.match(/<tr\b[\s\S]*?<\/tr>/g) || [])
    .filter(row => row.includes('Smoke Tax Dashboard'))
    .map(row => row.match(/action="\/admin\/perpajakan\/(\d+)\/archive/)?.[1])
    .filter(Boolean);
  for (const staleTaxId of staleTaxIds) {
    response = await fetch(`${base}/admin/perpajakan/${staleTaxId}/archive`, {
      method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: token })
    });
    assert.equal(response.status, 302);
  }
  response = await fetch(`${base}/admin/perpajakan?tab=sppt`, { headers: { cookie } });
  html = await response.text();
  assert.equal((html.match(/Surat Pemberitahuan Pajak Terutang \(SPPT\)/g) || []).length, 1);
  assert.match(html, /export\.xlsx\?type=sppt/);
  response = await fetch(`${base}/admin/perpajakan?tab=weekly`, { headers: { cookie } });
  html = await response.text();
  assert.match(html, /export\.xlsx\?type=weekly/);
  response = await fetch(`${base}/admin/perpajakan?tab=beranda&year=2099`, { headers: { cookie } });
  html = await response.text();
  assert.match(html, /tax-empty-state/);
  const taxTestNop = `9${String(Date.now()).slice(-15)}`;
  const taxTestYear = String(new Date().getFullYear());
  response = await fetch(`${base}/admin/perpajakan/dhkp/save`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, nop: taxTestNop, nama_wajib_pajak: 'Smoke Tax Dashboard', buku: 'Buku 1', dusun: 'Dusun Smoke', nomor_blok: 'SMOKE', tahun: taxTestYear, luas_bumi: '100', luas_bangunan: '0', njop_bumi: '100000', njop_bangunan: '0', njop_tidak_kena_pajak: '0', njkp_percent: '20', faktor_pengurang: '0', dibayar_tanpa_denda: '25' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/admin/perpajakan?tab=beranda&year=${taxTestYear}`, { headers: { cookie } });
  html = await response.text();
  assert.match(html, /tax-progress-track/);
  assert.match(html, /tax-total-row/);
  assert.match(html, /Dusun Smoke/);
  response = await fetch(`${base}/admin/perpajakan?tab=dhkp&year=${taxTestYear}`, { headers: { cookie } });
  html = await response.text();
  const taxRecordId = html.match(new RegExp(`${taxTestNop}[\\s\\S]*?action="/admin/perpajakan/(\\d+)/archive`))?.[1];
  assert.ok(taxRecordId, 'temporary DHKP record should be listed for cleanup');
  for (const exportType of ['dhkp', 'sppt', 'weekly']) {
    response = await fetch(`${base}/admin/perpajakan/export.xlsx?type=${exportType}&year=${taxTestYear}`, { headers: { cookie } });
    assert.equal(response.status, 200, `${exportType} Excel export should succeed`);
    assert.match(response.headers.get('content-type'), /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/);
    assert.match(response.headers.get('content-disposition'), new RegExp(`${exportType === 'weekly' ? 'laporan-mingguan' : exportType}-${taxTestYear}\\.xlsx`));
    const workbookBytes = Buffer.from(await response.arrayBuffer());
    assert.equal(workbookBytes.subarray(0, 2).toString(), 'PK', `${exportType} export should be an XLSX workbook`);
  }
  response = await fetch(`${base}/admin/perpajakan/${taxRecordId}/archive`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/administrasi`, { headers: { cookie } });
  html = await response.text();
  assert.doesNotMatch(html, /Ringkasan buku dan data kependudukan terkini\./);
  assert.match(html, /Administrasi Umum/);
  response = await fetch(`${base}/admin/pengaturan?tab=roles`, { headers: { cookie } });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Manajemen Role/);
  assert.match(html, /Simpan Hak Akses/);
  assert.match(html, /Administrasi Desa/);
  console.log('PASS admin modules and create forms render');

  const uniqueSuffix = String(Date.now()).slice(-8);
  const familyNo = `90000000${uniqueSuffix}`;
  const residentNik = `80000000${uniqueSuffix}`;
  const beforeResidentsResponse = await fetch(`${base}/api/population-summary`);
  const beforeResidents = await beforeResidentsResponse.json();
  response = await fetch(`${base}/administrasi/keluarga`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, no_kk: familyNo, kepala_keluarga: 'Smoke Data Keluarga', alamat: 'Alamat uji', rt: '001', rw: '002', dusun: 'Dusun Uji', desa: 'Panyingkiran', kecamatan: 'Ciamis' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/administrasi/penduduk`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, nik: residentNik, no_kk: familyNo, nama_lengkap: 'Smoke Penduduk', tempat_lahir: 'Ciamis', tanggal_lahir: '2000-01-02', jenis_kelamin: 'L', agama: 'Islam', pendidikan: 'SMA', pekerjaan: 'Pelajar', status_perkawinan: 'Belum Kawin', hubungan_keluarga: 'Kepala Keluarga', status_kependudukan: 'aktif', status_hidup: 'hidup' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/api/population-summary`);
  const afterResident = await response.json();
  assert.equal(afterResident.total, beforeResidents.total + 1);
  assert.equal(afterResident.laki_laki, beforeResidents.laki_laki + 1);
  assert.ok(afterResident.pendidikan.some(row => row.label === 'SMA'));
  response = await fetch(`${base}/infografis/penduduk`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Penduduk aktif menurut jenis kelamin/);
  const populationChartJson = html.match(/id="population-summary-data">([^<]+)<\/script>/)?.[1];
  assert.ok(populationChartJson);
  assert.equal(JSON.parse(populationChartJson).laki_laki, afterResident.laki_laki);
  response = await fetch(`${base}/administrasi/export.csv?type=penduduk`, { headers: { cookie } });
  assert.equal(response.status, 200);
  assert.match(await response.text(), new RegExp(residentNik));
  console.log('PASS family/resident CRUD, CSV export, and live population statistics');

  response = await fetch(`${base}/administrasi/buku/peraturan-desa`, { headers: { cookie } });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Buku Peraturan di Desa/);
  response = await fetch(`${base}/administrasi/buku/peraturan-desa`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, nomor: 'SMOKE-PERATURAN', tanggal: '2026-12-01', tentang: 'Smoke Buku Administrasi', status: 'Berlaku' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/administrasi/buku/peraturan-desa`, { headers: { cookie } });
  html = await response.text();
  const bookRecordId = html.match(/Smoke Buku Administrasi[\s\S]*?action="\/administrasi\/buku\/peraturan-desa\/(\d+)\/archive/)?.[1];
  assert.ok(bookRecordId, 'generic administration book should list the new entry');
  response = await fetch(`${base}/administrasi/buku/peraturan-desa?edit=${bookRecordId}`, { headers: { cookie } });
  html = await response.text();
  assert.match(html, /value="SMOKE-PERATURAN"/);
  response = await fetch(`${base}/administrasi/buku/peraturan-desa/${bookRecordId}`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, nomor: 'SMOKE-PERATURAN', tanggal: '2026-12-01', tentang: 'Smoke Buku Diperbarui', status: 'Berlaku' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/administrasi/buku/peraturan-desa/export.csv`, { headers: { cookie } });
  assert.match(await response.text(), /SMOKE-PERATURAN/);
  response = await fetch(`${base}/administrasi/buku/peraturan-desa/${bookRecordId}/archive`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/administrasi/buku/peraturan-desa`, { headers: { cookie } });
  assert.doesNotMatch(await response.text(), /SMOKE-PERATURAN/);
  console.log('PASS administration book create, edit, CSV export, and delete');

  const beforeMutationResponse = await fetch(`${base}/api/population-summary`);
  const beforeMutation = await beforeMutationResponse.json();
  response = await fetch(`${base}/administrasi/buku/mutasi-penduduk`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, nik: residentNik, nama: 'Smoke Penduduk', jenis: 'Pindah', tanggal: '2026-12-01', alamat: 'Alamat pindah uji', keterangan: 'Uji sinkronisasi' })
  });
  assert.equal(response.status, 302);
  const afterMutation = await (await fetch(`${base}/api/population-summary`)).json();
  assert.equal(afterMutation.pindah, beforeMutation.pindah + 1);
  assert.equal(afterMutation.total, beforeMutation.total - 1);
  const mutationPage = await (await fetch(`${base}/administrasi/buku/mutasi-penduduk`, { headers: { cookie } })).text();
  const mutationId = mutationPage.match(/Uji sinkronisasi[\s\S]*?action="\/administrasi\/buku\/mutasi-penduduk\/(\d+)\/archive/)?.[1];
  assert.ok(mutationId, 'mutation record should be listed');
  response = await fetch(`${base}/administrasi/buku/mutasi-penduduk/${mutationId}/archive`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  const afterMutationArchive = await (await fetch(`${base}/api/population-summary`)).json();
  assert.equal(afterMutationArchive.total, beforeMutation.total);
  assert.equal(afterMutationArchive.pindah, beforeMutation.pindah);
  console.log('PASS population mutation synchronization and rollback');

  const importedFamilyNo = `70000000${uniqueSuffix}`;
  const importForm = new FormData();
  importForm.set('_csrf', token);
  importForm.set('type', 'keluarga');
  importForm.set('csv', new Blob([`no_kk,kepala_keluarga,alamat,rt,rw,dusun,desa,kecamatan\n${importedFamilyNo},Smoke CSV,Alamat CSV,003,004,Dusun CSV,Panyingkiran,Ciamis`], { type: 'text/csv' }), 'smoke.csv');
  response = await fetch(`${base}/administrasi/import.csv`, { method: 'POST', redirect: 'manual', headers: { cookie }, body: importForm });
  const importError = response.status === 302 ? '' : await response.text();
  assert.equal(response.status, 302, importError);

  response = await fetch(`${base}/administrasi/agenda`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, arah: 'masuk', nomor_surat: 'SMOKE/001', tanggal_surat: '2026-12-01', tanggal_terima: '2026-12-01', asal: 'Kantor uji', perihal: 'Smoke Agenda Uji', keterangan: 'Agenda untuk pengujian' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/administrasi`, { headers: { cookie } });
  html = await response.text();
  const agendaId = html.match(/Smoke Agenda Uji[\s\S]*?action="\/administrasi\/agenda\/(\d+)\/archive/)?.[1];
  assert.ok(agendaId, 'agenda entry should be recorded and listed');
  response = await fetch(`${base}/administrasi/agenda/${agendaId}/archive`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  console.log('PASS incoming and outgoing letter register');

  response = await fetch(`${base}/pelayanan`, { headers: { cookie } });
  html = await response.text();
  response = await fetch(`${base}/pelayanan/permohonan`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrfToken(html), pemohon_nik: residentNik, pemohon_nama: 'Smoke Penduduk', pemohon_kontak: '08123456789', jenis_layanan: 'Surat Keterangan Domisili', keperluan: 'Uji alur pelayanan surat warga.', data_pendukung: 'Alamat uji' })
  });
  html = await response.text();
  assert.equal(response.status, 200);
  const serviceReference = html.match(/SL-\d{4}-[A-F0-9]{8}/)?.[0];
  assert.ok(serviceReference, 'public application should return a service reference');
  response = await fetch(`${base}/pelayanan/status`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrfToken(html), nomor_referensi: serviceReference, pemohon_nik: residentNik })
  });
  html = await response.text();
  assert.match(html, /Menunggu Verifikasi/);
  response = await fetch(`${base}/admin/pelayanan`, { headers: { cookie } });
  let queueHtml = await response.text();
  const requestId = queueHtml.match(new RegExp(`${serviceReference}[\\s\\S]*?action="/admin/pelayanan/(\\d+)/status`))?.[1];
  assert.ok(requestId, 'operator queue should list the new service request');
  response = await fetch(`${base}/admin/pelayanan/${requestId}/status`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, status: 'Diproses', catatan_verifikasi: 'Data telah diverifikasi.' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/admin/pelayanan/${requestId}/cetak`, { headers: { cookie } });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Nomor: 470\//);
  assert.match(html, /Smoke Penduduk/);
  console.log('PASS public service request, operator processing, automatic numbering, and print view');

  response = await fetch(`${base}/admin/pelayanan/${requestId}/archive`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/administrasi/penduduk`, { headers: { cookie } });
  html = await response.text();
  const htmlRows = html.match(/<tr\b[\s\S]*?<\/tr>/g) || [];
  const cleanupTargets = [
    ...htmlRows.filter(row => row.includes('Smoke Penduduk')).map(row => ['penduduk', row.match(/href="\/administrasi\/penduduk\/(\d+)\/edit/)?.[1]]),
    ...htmlRows.filter(row => row.includes('Smoke Data Keluarga') || row.includes('Smoke CSV') || row.includes('Smoke Penduduk')).map(row => ['keluarga', row.match(/href="\/administrasi\/keluarga\/(\d+)\/edit/)?.[1]])
  ].filter(([, id]) => id);
  for (const [type, id] of cleanupTargets) {
    response = await fetch(`${base}/administrasi/${type}/${id}/archive`, {
      method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: token })
    });
    assert.equal(response.status, 302);
  }
  response = await fetch(`${base}/administrasi/penduduk`, { headers: { cookie } });
  html = await response.text();
  const staleAgendaIds = (html.match(/<tr\b[\s\S]*?<\/tr>/g) || [])
    .filter(row => row.includes('Smoke Agenda Uji'))
    .map(row => row.match(/action="\/administrasi\/agenda\/(\d+)\/archive/)?.[1])
    .filter(Boolean);
  for (const staleAgendaId of staleAgendaIds) {
    response = await fetch(`${base}/administrasi/agenda/${staleAgendaId}/archive`, {
      method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: token })
    });
    assert.equal(response.status, 302);
  }
  response = await fetch(`${base}/administrasi/penduduk`, { headers: { cookie } });
  html = await response.text();
  assert.doesNotMatch(html, /Smoke Data Keluarga|Smoke Penduduk|Smoke CSV|Smoke Agenda Uji/);

  const galleryImage = await (await fetch(`${base}/panyingkiran-logo.png`)).blob();
  const saveGalleryAlbum = async (title, uploadDate, photoCount) => {
    const galleryForm = new FormData();
    galleryForm.set('_csrf', token);
    galleryForm.set('title', title);
    galleryForm.set('upload_date', uploadDate);
    for (let index = 0; index < photoCount; index += 1) {
      galleryForm.append('image', galleryImage, `photo-${index + 1}.png`);
    }
    const result = await fetch(`${base}/admin/galeri`, { method: 'POST', redirect: 'manual', headers: { cookie }, body: galleryForm });
    const errorBody = result.status === 302 ? '' : await result.text();
    assert.equal(result.status, 302, errorBody);
  };
  await saveGalleryAlbum('Smoke Galeri Terbaru', '2026-11-29', 2);
  await saveGalleryAlbum('Smoke Galeri Lama', '2020-01-01', 1);
  response = await fetch(`${base}/galeri`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.equal((html.match(/data-gallery-caption="Smoke Galeri Terbaru"/g) || []).length, 2);
  assert.ok(html.indexOf('data-gallery-caption="Smoke Galeri Terbaru"') < html.indexOf('data-gallery-caption="Smoke Galeri Lama"'));
  response = await fetch(`${base}/admin/api/resources/galeri`, { headers: { cookie } });
  const galleryApi = await response.json();
  const testAlbums = galleryApi.items.filter(item => item.title.startsWith('Smoke Galeri '));
  assert.equal(testAlbums.length, 2);
  assert.ok(testAlbums.every(item => item.upload_date));
  for (const album of testAlbums) {
    response = await fetch(`${base}/admin/galeri/${album.id}/delete`, {
      method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ _csrf: token })
    });
    assert.equal(response.status, 302);
  }
  console.log('PASS gallery album multi-upload, upload dates, and newest-first ordering');

  response = await fetch(`${base}/admin/infografis`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, title: 'Smoke Infografis', slug: 'smoke-infografis', category: 'Penduduk', year: '2026', excerpt: 'Pemeriksaan visualisasi', summary: 'Jumlah|12 jiwa', chart_type: 'bar', chart_labels: 'Usia muda\nUsia dewasa', chart_values: '7\n5', chart_values_secondary: '', status: 'published', sort_order: '99' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/infografis/smoke-infografis`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Smoke Infografis/);
  assert.match(html, /data-infographic-chart/);
  assert.match(html, /chart\.umd\.js/);
  response = await fetch(`${base}/admin/infografis`, { headers: { cookie } });
  html = await response.text();
  const infographicLink = html.match(new RegExp(`/admin/infografis/(\\d+)/edit" aria-label="Edit Smoke Infografis`));
  assert.ok(infographicLink, 'infographic records should be editable');
  response = await fetch(`${base}/admin/infografis/${infographicLink[1]}/delete`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  console.log('PASS infographic admin create, public chart, and delete');

  const smokeTitle = `Smoke test ${Date.now()}`;
  const smokeSlug = smokeTitle.toLowerCase().replace(/\s+/g, '-');
  response = await fetch(`${base}/admin/berita`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, title: smokeTitle, content: '<p>Konten uji validasi</p><img src=x onerror=alert(1)>' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/admin/berita`, { headers: { cookie } });
  html = await response.text();
  assert.ok(html.includes(smokeTitle));
  const editPath = html.match(new RegExp(`/admin/berita/(\\d+)/edit\\" aria-label=\\"Edit ${smokeTitle}`));
  assert.ok(editPath, 'created article should have an edit link');
  const articleId = editPath[1];
  response = await fetch(`${base}/berita/${smokeSlug}`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Konten uji validasi/);
  assert.doesNotMatch(html, /onerror=/);
  response = await fetch(`${base}/admin/berita/${articleId}`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, title: `${smokeTitle} updated`, slug: smokeSlug, content: '<p>Berita diperbarui</p>', category: 'Uji', excerpt: 'Ringkasan uji', author: 'PPID', published_at: '2026-11-28', status: 'published' })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/admin/berita/${articleId}/delete`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/admin/berita`, { headers: { cookie } });
  assert.doesNotMatch(await response.text(), new RegExp(smokeTitle));
  response = await fetch(`${base}/admin/sampah`, { headers: { cookie } });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, new RegExp(smokeTitle));
  assert.match(html, new RegExp(`/admin/sampah/content/${articleId}/restore`));
  response = await fetch(`${base}/admin/sampah/content/${articleId}/restore`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/berita/${smokeSlug}-updated`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Berita diperbarui/);
  response = await fetch(`${base}/admin/berita/${articleId}/delete`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  console.log('PASS admin news create, update, trash, restore, and rich-text sanitization');

  const form = new FormData();
  form.set('_csrf', token);
  form.set('title', 'Unggahan tidak valid');
  form.set('content', '<p>Konten pemeriksaan</p>');
  form.set('image', new Blob(['<svg></svg>'], { type: 'image/svg+xml' }), 'unsafe.svg');
  response = await fetch(`${base}/admin/berita`, { method: 'POST', headers: { cookie }, body: form });
  assert.equal(response.status, 400);
  console.log('PASS unsupported image upload rejected');

  response = await fetch(`${base}/pengaduan`, { headers: { cookie } });
  html = await response.text();
  response = await fetch(`${base}/pengaduan`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrfToken(html), name: 'Warga Uji', phone: '08123456789', subject: 'Umum', message: 'Ini laporan uji untuk memeriksa layanan warga.' })
  });
  html = await response.text();
  const reference = html.match(/BW-[A-F0-9]{8}/)?.[0];
  assert.ok(reference, 'complaint submission should return a tracking number');
  response = await fetch(`${base}/pengaduan/cek`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrfToken(html), reference })
  });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Menunggu/);
  response = await fetch(`${base}/admin/pengaduan`, { headers: { cookie } });
  html = await response.text();
  const complaintMatch = html.match(new RegExp(`class="complaint-checkbox[^\"]*" type="checkbox" value="(\\d+)" aria-label="Pilih pengaduan ${reference}"`));
  assert.ok(complaintMatch, 'submitted complaint should appear in admin');
  const complaintId = complaintMatch[1];
  response = await fetch(`${base}/admin/pengaduan/bulk-delete`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, ids: complaintId })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/pengaduan/cek`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, reference })
  });
  html = await response.text();
  assert.match(html, /Nomor tiket belum ditemukan/);
  response = await fetch(`${base}/admin/sampah/complaint/${complaintId}/restore`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  response = await fetch(`${base}/pengaduan/cek`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token, reference })
  });
  html = await response.text();
  assert.match(html, /Menunggu/);
  console.log('PASS complaint intake, trash, restore, and ticket tracking');

  response = await fetch(`${base}/admin/logout`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: token })
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/admin');
  assert.match(response.headers.get('set-cookie') || '', /panyingkiran\.sid=.*(?:Expires=|Max-Age=0)/i);
  response = await fetch(`${base}/admin`, { headers: { cookie }, redirect: 'manual' });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Selamat Datang|nama@siniades\.go\.id|Kata Sandi/);
  console.log('PASS centralized logout clears the session cookie');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
