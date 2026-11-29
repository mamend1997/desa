const assert = require('node:assert/strict');

const base = process.env.SMOKE_URL || 'http://localhost:3000';

function sessionCookie(response) {
  const cookie = response.headers.getSetCookie().find(value => value.startsWith('panyingkiran.sid='));
  return cookie ? cookie.split(';')[0] : null;
}

function csrfToken(html) {
  const match = html.match(/name="_csrf" value="([^"]+)/);
  assert.ok(match, 'CSRF token should be present in rendered form');
  return match[1];
}

async function run() {
  let response = await fetch(`${base}/`);
  let html = await response.text();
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
  console.log('PASS public homepage and seeded content');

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
  assert.match(html, /Jumlah Penduduk dan Kepala Keluarga/);
  console.log('PASS homepage search returns published infographic content');

  response = await fetch(`${base}/berita`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Gotong Royong/);
  console.log('PASS public news collection');

  response = await fetch(`${base}/`);
  html = await response.text();
  assert.match(html, /<a[^>]+href="\/umkm\/kopi-robusta-panyingkiran"[^>]*><img/);
  response = await fetch(`${base}/umkm/kopi-robusta-panyingkiran`);
  assert.equal(response.status, 200);
  console.log('PASS homepage product photo opens product detail');

  for (const route of ['/profil', '/pemerintah', '/infografis', '/infografis/penduduk', '/infografis/apbdes', '/infografis/stunting', '/infografis/bansos', '/infografis/indeks-desa', '/infografis/sdgs', '/wisata', '/wisata/wisata-alam-wai-tiddo', '/belanja', '/umkm', '/listing', '/potensi', '/galeri', '/halaman/ppid', '/pengaduan']) {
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

  response = await fetch(`${base}/admin/login`);
  html = await response.text();
  let cookie = sessionCookie(response);
  assert.equal(response.status, 200);
  assert.match(html, /rel="icon" type="image\/png" href="\/panyingkiran-logo.png"/);
  response = await fetch(`${base}/admin/login`, {
    method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ _csrf: csrfToken(html), username: 'admin', password: 'barowa123' })
  });
  assert.equal(response.status, 302);
  cookie = sessionCookie(response);
  assert.ok(cookie, 'login should issue an authenticated session cookie');
  console.log('PASS admin login and session cookie');

  response = await fetch(`${base}/admin`, { headers: { cookie } });
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Akses cepat/);
  assert.match(html, /Informasi publik \/ PPID/);
  const token = csrfToken(html);
  const adminRoutes = ['/admin/pengaduan', '/admin/sampah', ...['sambutan', 'banners', 'profil', 'pemerintah', 'berita', 'halaman', 'potensi', 'wisata', 'galeri', 'umkm', 'apb', 'listing', 'infografis'].flatMap(type => [`/admin/${type}`, `/admin/${type}/new`])];
  for (const route of adminRoutes) {
    response = await fetch(`${base}${route}`, { headers: { cookie } });
    assert.equal(response.status, 200, `admin route ${route} should render`);
  }
  console.log('PASS admin modules and create forms render');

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
    body: new URLSearchParams({ _csrf: csrfToken(html), name: 'Warga Uji', phone: '08123456789', subject: 'Uji layanan', message: 'Ini laporan uji untuk memeriksa layanan warga.' })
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
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
