require('dotenv').config();

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const express = require('express');
const session = require('express-session');
const { ConnectSessionKnexStore } = require('connect-session-knex');
const helmet = require('helmet');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const sanitizeHtml = require('sanitize-html');
const knexFactory = require('knex');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const storageDir = path.resolve(root, 'storage');
const uploadDir = path.resolve(root, 'public', 'uploads');
fs.mkdirSync(storageDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });

const client = process.env.DB_CLIENT || 'better-sqlite3';
const knexConfig = client === 'mysql2'
  ? {
      client,
      connection: {
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 3306),
        database: process.env.DB_NAME || 'panyingkiran',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || ''
      },
      pool: { min: 0, max: 10 }
    }
  : {
      client: 'better-sqlite3',
      connection: { filename: path.resolve(root, process.env.DB_FILE || './storage/barowa.sqlite') },
      useNullAsDefault: true
    };
const db = knexFactory(knexConfig);

const resources = {
  sambutan: { label: 'Sambutan Kades', singular: 'Sambutan', singleton: true, fields: [
    { key: 'title', label: 'Judul', required: true }, { key: 'nama', label: 'Nama Kepala Desa', required: true },
    { key: 'jabatan', label: 'Jabatan' }, { key: 'content', label: 'Teks sambutan', type: 'textarea', required: true },
    { key: 'image', label: 'Foto kepala desa', type: 'image' }
  ] },
  banners: { label: 'Spanduk Desa', singular: 'Spanduk', fields: [
    { key: 'title', label: 'Judul', required: true }, { key: 'subtitle', label: 'Subjudul', type: 'textarea' },
    { key: 'image', label: 'Gambar', type: 'image' }, { key: 'status', label: 'Status', type: 'select', options: ['active', 'inactive'] },
    { key: 'sort_order', label: 'Urutan', type: 'number' }
  ] },
  profil: { label: 'Profil Desa', singular: 'Bagian profil', fields: [
    { key: 'title', label: 'Judul', required: true }, { key: 'history', label: 'Sejarah desa', type: 'textarea' },
    { key: 'vision', label: 'Visi', type: 'textarea' }, { key: 'mission', label: 'Misi', type: 'textarea' },
    { key: 'borders', label: 'Batas wilayah', type: 'textarea' }, { key: 'geography', label: 'Geografis', type: 'textarea' },
    { key: 'administration', label: 'Administrasi & wilayah (satu baris: label|isi)', type: 'textarea' },
    { key: 'map_image', label: 'Peta wilayah desa', type: 'image' },
    { key: 'banner_images', label: 'Foto banner halaman (urutan: Wilayah, Sejarah, Visi-Misi, Galeri, Pemerintah)', type: 'image-multiple' },
    { key: 'banner_video', label: 'Link video banner (YouTube, Vimeo, atau file MP4)', placeholder: 'https://...' },
    { key: 'history_image', label: 'Gambar sejarah desa', type: 'image' },
    { key: 'district', label: 'Kecamatan', placeholder: 'Contoh: Ciamis' },
    { key: 'regency', label: 'Kabupaten', placeholder: 'Contoh: Ciamis' },
    { key: 'phone', label: 'Nomor telepon/WhatsApp' },
    { key: 'email', label: 'Email desa' },
    { key: 'instagram', label: 'Link Instagram' },
    { key: 'facebook', label: 'Link Facebook' },
    { key: 'twitter', label: 'Link X/Twitter' },
    { key: 'youtube', label: 'Link YouTube' },
    { key: 'tiktok', label: 'Link TikTok' }
  ] },
  pemerintah: { label: 'Pemerintah Desa / SOTK', singular: 'Aparatur', fields: [
    { key: 'title', label: 'Nama', required: true }, { key: 'position', label: 'Jabatan', required: true },
    { key: 'image', label: 'Foto', type: 'image' }, { key: 'sort_order', label: 'Urutan tampil', type: 'number' }
  ] },
  berita: { label: 'Berita Desa', singular: 'Berita', fields: [
    { key: 'title', label: 'Judul', required: true },
    { key: 'category', label: 'Kategori', type: 'category' }, { key: 'excerpt', label: 'Ringkasan', type: 'textarea' },
    { key: 'content', label: 'Isi berita', type: 'richtext', required: true }, { key: 'image', label: 'Gambar utama', type: 'image' },
    { key: 'author', label: 'Penulis / PPID' }, { key: 'published_at', label: 'Tanggal terbit', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', options: ['draft', 'published'] }
  ] },
  halaman: { label: 'Halaman & Navigasi', singular: 'Halaman', fields: [
    { key: 'title', label: 'Judul', required: true }, { key: 'slug', label: 'Slug URL' },
    { key: 'content', label: 'Konten halaman', type: 'richtext', required: true },
    { key: 'public_documents', label: 'Dokumen publik (judul|jenis|tahun|tanggal|tautan lihat|tautan unduh|nama file, satu per baris)', type: 'textarea' },
    { key: 'nav_visible', label: 'Tampilkan di menu', type: 'select', options: ['yes', 'no'] },
    { key: 'sort_order', label: 'Urutan menu', type: 'number' },
    { key: 'status', label: 'Status', type: 'select', options: ['draft', 'published'] }
  ] },
  potensi: { label: 'Potensi Desa', singular: 'Potensi', fields: [
    { key: 'title', label: 'Nama potensi', required: true }, { key: 'category', label: 'Kategori' },
    { key: 'excerpt', label: 'Ringkasan', type: 'textarea' }, { key: 'content', label: 'Deskripsi', type: 'textarea' },
    { key: 'image', label: 'Foto', type: 'image' }, { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] }
  ] },
  wisata: { label: 'Wisata Desa', singular: 'Destinasi', fields: [
    { key: 'title', label: 'Nama wisata', required: true }, { key: 'slug', label: 'Slug URL' }, { key: 'category', label: 'Kategori' },
    { key: 'content', label: 'Deskripsi', type: 'textarea' }, { key: 'location', label: 'Lokasi' },
    { key: 'coordinates', label: 'Koordinat' }, { key: 'facilities', label: 'Fasilitas', type: 'textarea' },
    { key: 'gallery', label: 'Galeri foto (URL, satu per baris)', type: 'textarea' },
    { key: 'image', label: 'Foto utama', type: 'image' }, { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] }
  ] },
  galeri: { label: 'Galeri Desa', singular: 'Foto', fields: [
    { key: 'title', label: 'Judul album / foto', required: true }, { key: 'category', label: 'Kategori' },
    { key: 'caption', label: 'Keterangan', type: 'textarea' }, { key: 'image', label: 'Foto', type: 'image' }
  ] },
  umkm: { label: 'Beli dari Desa / UMKM', singular: 'Produk', fields: [
    { key: 'title', label: 'Nama produk / usaha', required: true }, { key: 'slug', label: 'Slug URL' },
    { key: 'category', label: 'Kategori' }, { key: 'price', label: 'Harga (Rp)', type: 'number' },
    { key: 'content', label: 'Deskripsi', type: 'textarea' }, { key: 'image', label: 'Foto produk', type: 'image' },
    { key: 'gallery', label: 'Galeri foto produk (satu URL per baris)', type: 'textarea' },
    { key: 'rating', label: 'Rating produk (0-5)', type: 'number' },
    { key: 'reviews', label: 'Ulasan pembeli (nama|rating|teks|tanggal, satu per baris)', type: 'textarea' },
    { key: 'whatsapp', label: 'Nomor WhatsApp penjual' }, { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] }
  ] },
  apb: { label: 'APB Desa', singular: 'Pos anggaran', fields: [
    { key: 'title', label: 'Nama pos', required: true }, { key: 'year', label: 'Tahun anggaran', type: 'number', required: true },
    { key: 'category', label: 'Kelompok', type: 'select', options: ['Pendapatan', 'Belanja', 'Pembiayaan'] },
    { key: 'budget', label: 'Anggaran (Rp)', type: 'number' }, { key: 'realization', label: 'Realisasi (Rp)', type: 'number' },
    { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] }
  ] },
  listing: { label: 'Peta & Lokasi Penting', singular: 'Lokasi', fields: [
    { key: 'title', label: 'Nama lokasi', required: true },
    { key: 'category', label: 'Kategori', type: 'select', options: ['Pemerintahan', 'Pendidikan', 'Kesehatan', 'Tempat ibadah', 'Wisata', 'UMKM'] },
    { key: 'address', label: 'Alamat', type: 'textarea' }, { key: 'coordinates', label: 'Koordinat (lintang, bujur)' },
    { key: 'contact', label: 'Kontak' }, { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] }
  ] },
  infografis: { label: 'Infografis Desa', singular: 'Infografis', fields: [
    { key: 'title', label: 'Judul grafik', required: true }, { key: 'slug', label: 'Slug URL' },
    { key: 'category', label: 'Kategori', type: 'select', options: ['Penduduk', 'APBDes', 'Stunting', 'Bansos', 'Indeks Desa', 'SDGs'] },
    { key: 'year', label: 'Tahun data', type: 'number', required: true },
    { key: 'excerpt', label: 'Pengantar', type: 'textarea' },
    { key: 'summary', label: 'Kartu ringkasan (satu per baris: label|nilai)', type: 'textarea' },
    { key: 'chart_type', label: 'Jenis grafik', type: 'select', options: ['bar', 'line', 'doughnut'] },
    { key: 'chart_labels', label: 'Label sumbu (satu per baris)', type: 'textarea' },
    { key: 'chart_values', label: 'Nilai grafik utama (satu angka per baris)', type: 'textarea' },
    { key: 'chart_values_secondary', label: 'Nilai pembanding (opsional, satu angka per baris)', type: 'textarea' },
    { key: 'idm_score', label: 'Skor Indeks Desa (contoh: 81.73)', type: 'number' },
    { key: 'idm_status', label: 'Status Indeks Desa', placeholder: 'Contoh: Desa Mandiri' },
    { key: 'idm_level', label: 'Tingkat Kemitraan', placeholder: 'Contoh: Sangat Tinggi' },
    { key: 'idm_total_points', label: 'Total skor riil', type: 'number' },
    { key: 'idm_max_points', label: 'Skor maksimal', type: 'number' },
    { key: 'idm_previous', label: 'Skor/label perubahan tahun sebelumnya', placeholder: 'Contoh: 79.50 atau -' },
    { key: 'idm_dimensions', label: 'Enam dimensi (nama|skor|maksimal|bobot%; satu baris)', type: 'textarea' },
    { key: 'idm_subdimensions', label: 'Sub-dimensi (nama|dimensi utama|skor|maksimal; satu baris)', type: 'textarea' },
    { key: 'sdg_goals', label: 'Data tujuan SDGs (nomor|judul|nilai|warna hex|nama ikon, satu baris)', type: 'textarea' },
    { key: 'sdg_icons', label: 'Upload ikon SDGs (18 gambar, urutan nomor tujuan 1-18)', type: 'image-multiple' },
    { key: 'population_total', label: 'Total penduduk (Kependudukan)', type: 'number' },
    { key: 'population_male', label: 'Jumlah laki-laki', type: 'number' },
    { key: 'population_female', label: 'Jumlah perempuan', type: 'number' },
    { key: 'population_households', label: 'Jumlah kepala keluarga', type: 'number' },
    { key: 'population_source', label: 'Sumber data kependudukan', type: 'textarea' },
    { key: 'population_status', label: 'Status validasi data', type: 'select', options: ['Belum diverifikasi','Sudah diverifikasi'] },
    { key: 'population_ages', label: 'Data umur (kelompok|laki-laki|perempuan; satu baris)', type: 'textarea' },
    { key: 'population_regions', label: 'Data wilayah (nama|KK|laki-laki|perempuan)', type: 'textarea' },
    { key: 'population_education', label: 'Data pendidikan (kelompok|laki-laki|perempuan)', type: 'textarea' },
    { key: 'population_jobs', label: 'Data pekerjaan (jenis|laki-laki|perempuan)', type: 'textarea' },
    { key: 'population_marital', label: 'Data perkawinan (status|laki-laki|perempuan)', type: 'textarea' },
    { key: 'population_religion', label: 'Data agama (agama|laki-laki|perempuan)', type: 'textarea' },
    { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] },
    { key: 'sort_order', label: 'Urutan menu', type: 'number' }
  ] }
};

function slugify(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);
}

function safeData(row) {
  try { return JSON.parse(row.payload || '{}'); } catch { return {}; }
}

async function getItems(kind, { published = false, limit } = {}) {
  let query = db('content_items').where({ kind }).orderBy('sort_order', 'asc').orderBy('id', 'desc');
  if (published) query = query.whereIn('status', ['published', 'active', '']);
  if (limit) query = query.limit(limit);
  return (await query).map(row => ({ ...row, ...safeData(row) }));
}

async function initDb() {
  if (!await db.schema.hasTable('admins')) {
    await db.schema.createTable('admins', table => {
      table.increments('id').primary(); table.string('username', 80).notNullable().unique();
      table.string('password_hash', 255).notNullable(); table.timestamp('created_at').defaultTo(db.fn.now());
    });
  }
  if (!await db.schema.hasTable('content_items')) {
    await db.schema.createTable('content_items', table => {
      table.increments('id').primary(); table.string('kind', 40).notNullable().index();
      table.string('slug', 150).nullable().index(); table.string('title', 255).notNullable();
      table.text('payload').notNullable(); table.string('status', 30).defaultTo('published');
      table.integer('sort_order').defaultTo(0); table.timestamp('created_at').defaultTo(db.fn.now());
      table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  if (!await db.schema.hasTable('news_categories')) {
    await db.schema.createTable('news_categories', table => {
      table.increments('id').primary(); table.string('name', 100).notNullable().unique();
      table.timestamp('created_at').defaultTo(db.fn.now());
    });
  }
  const categoryCount = await db('news_categories').count({ total: '*' }).first();
  if (!Number(categoryCount.total)) {
    await db('news_categories').insert([
      { name: 'Pemerintahan' }, { name: 'Pembangunan' }, { name: 'Pendidikan' },
      { name: 'Kesehatan' }, { name: 'Musyawarah' }, { name: 'Kegiatan Desa' }, { name: 'UMKM' }
    ]);
  }
  if (!await db.schema.hasTable('complaints')) {
    await db.schema.createTable('complaints', table => {
      table.increments('id').primary(); table.string('reference', 20).notNullable().unique();
      table.string('name', 120).notNullable(); table.string('phone', 40).notNullable();
      table.string('subject', 180).notNullable(); table.text('message').notNullable();
      table.string('status', 30).notNullable().defaultTo('Menunggu'); table.text('reply').nullable();
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  if (!await db('admins').first()) {
    await db('admins').insert({ username: process.env.ADMIN_USERNAME || 'admin', password_hash: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'barowa123', 12) });
  }
  const { seed, migrateVillageName, migrateProfileData } = require('./seed');
  await seed(db);
  await migrateVillageName(db);
  await migrateProfileData(db);
}

const app = express();
app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(root, 'views'));
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com'], imgSrc: ["'self'", 'data:'], objectSrc: ["'none'"], upgradeInsecureRequests: null
  } }
}));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(root, 'public')));
app.use(async (req, res, next) => {
  if (req.path.startsWith('/admin')) return next();
  try {
    res.locals.profile = (await getItems('profil'))[0] || null;
  } catch (_error) {
    res.locals.profile = null;
  }
  const info = bannerVideoInfo(res.locals.profile && res.locals.profile.banner_video);
  res.locals.bannerVideoType = info.type;
  res.locals.bannerVideoEmbed = info.embed;
  next();
});
app.use('/theme', express.static(path.join(root, 'politaro', 'assets')));
app.use('/vendor/chart.js', express.static(path.join(root, 'node_modules', 'chart.js', 'dist')));
app.use(session({
  name: 'panyingkiran.sid', secret: process.env.SESSION_SECRET || 'development-secret-change-before-deploy',
  resave: false, saveUninitialized: false, store: new ConnectSessionKnexStore({ knex: db, tableName: 'sessions', createTable: true }),
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 1000 * 60 * 60 * 8 }
}));
app.use((req, res, next) => {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  res.locals.csrfToken = req.session.csrfToken;
  res.locals.admin = req.session.admin || null;
  res.locals.resourceType = '';
  res.locals.resources = resources;
  res.locals.notice = req.session.notice || null;
  res.locals.announcementItems = [];
  delete req.session.notice;
  next();
});
app.use(async (req, res, next) => {
  if (req.path.startsWith('/admin')) return next();
  try {
    res.locals.announcementItems = await getItems('berita', { published: true, limit: 4 });
    next();
  } catch (error) { next(error); }
});

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 18 },
  fileFilter: (_req, file, cb) => {
    const allowed = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed[ext] === file.mimetype) return cb(null, true);
    const error = new Error('Gunakan gambar JPG, PNG, atau WebP yang valid.');
    error.status = 400;
    cb(error);
  }
});

function verifyCsrf(req, res, next) {
  const sent = String(req.body._csrf || '');
  const expected = String(req.session.csrfToken || '');
  if (!sent || sent.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(expected))) {
    return res.status(403).send('Sesi formulir tidak valid. Muat ulang halaman dan coba kembali.');
  }
  next();
}
function requireAdmin(req, res, next) {
  if (!req.session.admin) return res.redirect('/admin/login');
  next();
}
function flash(req, message) { req.session.notice = message; }
function renderPublic(res, page, locals = {}) {
  return res.render('public', {
    page, pageTitle: 'Desa Panyingkiran', navPages: [], banners: [], greeting: null, news: [], potentials: [],
    tourism: [], products: [], budget: [], people: [], population: null, collection: null, items: [],
    selectedCategory: '', item: null, related: [], infographicTabs: [], infographic: null, chartData: null,
    searchTerm: '', searchResults: [],
    submittedReference: null, formError: null,
    formValues: null, checkedReference: '', checkedComplaint: null, checkError: null, errorMessage: '', ...locals
  });
}
function viewData(row) { return row ? { ...row, ...safeData(row) } : null; }
function bannerVideoInfo(value) {
  const url = String(value || '').trim();
  if (!url) return { type: '', embed: '' };
  const youtubeMatch = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/))([^?&/#]+)/i);
  if (youtubeMatch) return { type: 'youtube', embed: `https://www.youtube-nocookie.com/embed/${youtubeMatch[1]}?autoplay=1&mute=1&controls=0&rel=0&playsinline=1&loop=1&playlist=${youtubeMatch[1]}` };
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch) return { type: 'vimeo', embed: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&muted=1&loop=1&controls=0` };
  if (/\.(mp4|webm|ogg)(?:$|[?])/i.test(url)) return { type: 'direct', embed: url };
  return { type: '', embed: '' };
}

app.get('/', async (_req, res, next) => {
  try {
    const [banners, greeting, news, potentials, tourism, products, budget, pages, people, infographics] = await Promise.all([
      getItems('banners', { published: true }), getItems('sambutan', { limit: 1 }),
      getItems('berita', { published: true, limit: 4 }), getItems('potensi', { published: true, limit: 3 }),
      getItems('wisata', { published: true, limit: 2 }), getItems('umkm', { published: true, limit: 4 }),
      getItems('apb', { published: true }), getItems('halaman', { published: true }),
      getItems('pemerintah', { published: true }), getItems('infografis', { published: true })
    ]);
    const currentYear = new Date().getFullYear();
    const yearBudget = budget.filter(item => Number(item.year) === currentYear);
    renderPublic(res, 'home', { banners, greeting: greeting[0], news, potentials, tourism, products, budget: yearBudget, people,
      population: infographics.find(item => item.category === 'Penduduk') || null,
      navPages: pages.filter(item => item.nav_visible === 'yes').sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0)) });
  } catch (error) { next(error); }
});
app.get('/api/search', async (req, res, next) => {
  try {
    const searchTerm = String(req.query.q || '').trim().slice(0, 100);
    if (!searchTerm) return res.json({ results: [] });

    const publicKinds = ['berita', 'wisata', 'umkm', 'galeri', 'potensi', 'halaman', 'infografis', 'listing'];
    const pattern = `%${searchTerm}%`;
    const rows = await db('content_items')
      .whereIn('status', ['published', 'active', ''])
      .whereIn('kind', publicKinds)
      .andWhere(builder => builder.where('title', 'like', pattern).orWhere('payload', 'like', pattern))
      .orderBy('updated_at', 'desc')
      .limit(8);

    const results = rows.map(row => {
      const item = viewData(row);
      let href = `/${item.kind === 'umkm' ? 'belanja' : item.kind}`;
      if (item.kind === 'halaman') href = `/halaman/${item.slug}`;
      if (item.kind === 'berita' || item.kind === 'wisata') href = `/${item.kind}/${item.slug}`;
      if (item.kind === 'infografis') href = `/infografis/${item.slug}`;
      return { title: item.title, kind: item.kind, href };
    });

    res.json({ results });
  } catch (error) { next(error); }
});

app.get('/cari', async (req, res, next) => {
  try {
    const searchTerm = String(req.query.q || '').trim().slice(0, 100);
    const publicKinds = ['berita', 'wisata', 'umkm', 'galeri', 'potensi', 'halaman', 'infografis', 'listing'];
    let query = db('content_items').whereIn('status', ['published', 'active', '']).whereIn('kind', publicKinds);
    if (searchTerm) {
      const pattern = `%${searchTerm}%`;
      query = query.andWhere(builder => builder.where('title', 'like', pattern).orWhere('payload', 'like', pattern));
    } else {
      query = query.whereRaw('1 = 0');
    }
    const searchResults = (await query.orderBy('updated_at', 'desc').limit(30)).map(viewData);
    renderPublic(res, 'search-results', { pageTitle: 'Hasil Pencarian', searchTerm, searchResults });
  } catch (error) { next(error); }
});

app.get('/profil', async (_req, res, next) => {
  try { renderPublic(res, 'profil', { profile: (await getItems('profil'))[0], profilSection: 'wilayah' }); } catch (error) { next(error); }
});
app.get('/profil/wilayah', async (_req, res, next) => {
  try { renderPublic(res, 'profil', { profile: (await getItems('profil'))[0], profilSection: 'wilayah', pageTitle: 'Profil Wilayah Desa' }); } catch (error) { next(error); }
});
app.get('/profil/sejarah', async (_req, res, next) => {
  try { renderPublic(res, 'profil', { profile: (await getItems('profil'))[0], profilSection: 'sejarah', pageTitle: 'Sejarah Desa' }); } catch (error) { next(error); }
});
app.get('/profil/visi-misi', async (_req, res, next) => {
  try { renderPublic(res, 'profil', { profile: (await getItems('profil'))[0], profilSection: 'visi-misi', pageTitle: 'Visi dan Misi Desa Panyingkiran' }); } catch (error) { next(error); }
});
app.get('/pemerintah', async (_req, res, next) => {
  try { renderPublic(res, 'pemerintah', { people: await getItems('pemerintah') }); } catch (error) { next(error); }
});

const publicCollections = {
  berita: { kind: 'berita', title: 'Berita dan Artikel', url: '/berita' },
  wisata: { kind: 'wisata', title: 'Wisata Desa', url: '/wisata' },
  belanja: { kind: 'umkm', title: 'Lapak Warga', url: '/belanja' },
  umkm: { kind: 'umkm', title: 'Beli dari Desa', url: '/umkm' },
  listing: { kind: 'listing', title: 'Panduan Lokasi', url: '/listing' },
  potensi: { kind: 'potensi', title: 'Potensi Desa', url: '/potensi' },
  galeri: { kind: 'galeri', title: 'Galeri Desa', url: '/galeri' }
};
for (const [route, collection] of Object.entries(publicCollections)) {
  app.get(`/${route}`, async (req, res, next) => {
    try {
      const items = await getItems(collection.kind, { published: true });
      const filtered = req.query.kategori ? items.filter(item => item.category === req.query.kategori) : items;
      renderPublic(res, 'collection', { pageTitle: collection.title, collection, items: filtered, selectedCategory: req.query.kategori || '' });
    } catch (error) { next(error); }
  });
}
const infographicIcons = { Penduduk: 'fa-users', APBDes: 'fa-money-bill-wave', Stunting: 'fa-chart-bar', Bansos: 'fa-box-open', 'Indeks Desa': 'fa-chart-line', SDGs: 'fa-list-ol' };
function parseNumbers(value) {
  return String(value || '').split(/\r?\n/).map(entry => Number(entry.trim())).filter(Number.isFinite);
}
function parsePopulationRows(value) {
  return String(value || '').split(/\r?\n/).map(line => line.split('|').map(part => part.trim())).filter(row => row[0]);
}
function makePopulationData(item) {
  if (item.category !== 'Penduduk') return null;
  const male = Number(item.population_male || 816);
  const female = Number(item.population_female || 786);
  const total = Number(item.population_total || male + female);
  const household = Number(item.population_households || 0);
  const ages = parsePopulationRows(item.population_ages);
  const regions = parsePopulationRows(item.population_regions);
  const education = parsePopulationRows(item.population_education);
  const jobs = parsePopulationRows(item.population_jobs);
  const marital = parsePopulationRows(item.population_marital);
  const religion = parsePopulationRows(item.population_religion);
  const categories = { ages, regions, education, jobs, marital, religion };
  const issues = [];
  if (male + female !== total) issues.push(`Ringkasan laki-laki dan perempuan tidak sama dengan total penduduk (${male + female} dari ${total}).`);
  for (const [name, rows] of Object.entries(categories)) {
    const totalCategory = rows.reduce((sum, row) => sum + Number(row[1] || 0) + Number(row[2] || 0), 0);
    if (rows.length && totalCategory !== total) issues.push(`Kategori ${name} berjumlah ${totalCategory}, bukan ${total}.`);
  }
  return {
    total, male, female, household,
    source: String(item.population_source || 'Administrasi Kependudukan Desa'),
    status: String(item.population_status || 'Sudah diverifikasi'),
    year: String(item.year || new Date().getFullYear()),
    issues,
    categories,
    valid: issues.length === 0
  };
}
function makeChartData(item) {
  if (item.category === 'Penduduk') {
    return {
      labels: ['85+', '80-84', '75-79', '70-74', '65-69', '60-64', '55-59', '50-54', '45-49', '40-44', '35-39', '30-34', '25-29', '20-24', '15-19', '10-14', '5-9', '0-4'],
      values: [-9, -10, -23, -33, -54, -65, -35, -57, -75, -76, -60, -34, -34, -82, -77, -82, -7, -3],
      secondary: [31, 17, 32, 32, 30, 32, 32, 51, 63, 79, 81, 53, 53, 59, 69, 65, 6, 1],
      type: 'pyramid'
    };
  }
  return {
    labels: String(item.chart_labels || '').split(/\r?\n/).map(value => value.trim()).filter(Boolean),
    values: parseNumbers(item.chart_values),
    secondary: parseNumbers(item.chart_values_secondary),
    type: ['bar', 'line', 'doughnut'].includes(item.chart_type) ? item.chart_type : 'bar'
  };
}
async function showInfographic(slug, res, next) {
  try {
    const items = await getItems('infografis', { published: true });
    const selected = items.find(item => item.slug === slug) || items[0];
    if (!selected) return res.status(404).render('public', { page: 'not-found', pageTitle: 'Infografis tidak tersedia', navPages: [] });
    const infographicTabs = items.map(item => ({ ...item, icon: infographicIcons[item.category] || 'fa-chart-pie' }));
    const apbItems = selected.category === 'APBDes'
      ? await getItems('apb', { published: true }).then(rows => rows.filter(item => Number(item.year) === Number(selected.year)))
      : [];
    renderPublic(res, 'infografis', { pageTitle: `${selected.category} Desa Panyingkiran`, infographic: selected, infographicTabs, chartData: makeChartData(selected), populationData: makePopulationData(selected), budget: apbItems });
  } catch (error) { next(error); }
}
app.get('/infografis', (_req, res, next) => showInfographic(null, res, next));
app.get('/infografis/:slug', (req, res, next) => showInfographic(req.params.slug, res, next));

app.get('/umkm/:slug', async (req, res, next) => {
  try {
    const item = (await getItems('umkm', { published: true })).find(entry => entry.slug === req.params.slug);
    if (!item) return res.status(404).render('public', { page: 'not-found', pageTitle: 'Produk tidak ditemukan', navPages: [] });
    renderPublic(res, 'detail', { item, related: (await getItems('umkm', { published: true })).filter(entry => entry.id !== item.id).slice(0, 3), pageTitle: item.title });
  } catch (error) { next(error); }
});

for (const type of ['berita', 'wisata']) {
  app.get(`/${type}/:slug`, async (req, res, next) => {
    try {
      const item = (await getItems(type, { published: true })).find(entry => entry.slug === req.params.slug);
      if (!item) return res.status(404).render('public', { page: 'not-found', pageTitle: 'Tidak ditemukan', navPages: [] });
      renderPublic(res, 'detail', { item, related: (await getItems(type, { published: true })).filter(entry => entry.id !== item.id).slice(0, 3), pageTitle: item.title });
    } catch (error) { next(error); }
  });
}
app.get('/halaman/:slug', async (req, res, next) => {
  try {
    const item = (await getItems('halaman', { published: true })).find(entry => entry.slug === req.params.slug);
    if (!item) return res.status(404).render('public', { page: 'not-found', pageTitle: 'Tidak ditemukan', navPages: [] });
    renderPublic(res, 'custom-page', { item, pageTitle: item.title });
  } catch (error) { next(error); }
});

app.get('/pengaduan', async (_req, res, next) => {
  try { renderPublic(res, 'complaint', {}); } catch (error) { next(error); }
});
app.post('/pengaduan', verifyCsrf, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim().slice(0, 120);
    const phone = String(req.body.phone || '').trim().slice(0, 40);
    const subject = String(req.body.subject || '').trim().slice(0, 180);
    const message = String(req.body.message || '').trim().slice(0, 5000);
    if (!name || !phone || !subject || message.length < 10) {
      return renderPublic(res.status(422), 'complaint', { formError: 'Lengkapi semua kolom. Isi pengaduan minimal 10 karakter.', formValues: req.body });
    }
    const reference = `BW-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    await db('complaints').insert({ reference, name, phone, subject, message, status: 'Menunggu' });
    renderPublic(res, 'complaint', { submittedReference: reference });
  } catch (error) { next(error); }
});
app.post('/pengaduan/cek', verifyCsrf, async (req, res, next) => {
  try {
    const reference = String(req.body.reference || '').trim().toUpperCase().slice(0, 20);
    const complaint = await db('complaints').where({ reference }).first();
    renderPublic(res, 'complaint', { checkedReference: reference, checkedComplaint: complaint || null,
      checkError: complaint ? null : 'Nomor tiket belum ditemukan. Periksa kembali nomor yang dimasukkan.' });
  } catch (error) { next(error); }
});

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
app.get('/admin/login', (req, res) => {
  if (req.session.admin) return res.redirect('/admin');
  res.render('admin', { page: 'login', pageTitle: 'Masuk Admin', error: null });
});
app.post('/admin/login', loginLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const admin = await db('admins').where({ username }).first();
    if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
      return res.status(401).render('admin', { page: 'login', pageTitle: 'Masuk Admin', error: 'Username atau kata sandi tidak sesuai.' });
    }
    req.session.regenerate(error => {
      if (error) return next(error);
      req.session.admin = { id: admin.id, username: admin.username };
      req.session.csrfToken = crypto.randomBytes(32).toString('hex');
      res.redirect('/admin');
    });
  } catch (error) { next(error); }
});
app.post('/admin/logout', requireAdmin, verifyCsrf, (req, res, next) => req.session.destroy(error => error ? next(error) : res.redirect('/')));

app.get('/admin', requireAdmin, async (req, res, next) => {
  try {
    const counts = {};
    for (const [key, config] of Object.entries(resources)) counts[key] = await db('content_items').where({ kind: key }).count({ total: '*' }).first();
    const complaintCounts = await db('complaints').select('status').count({ total: '*' }).groupBy('status');
    const recentComplaints = await db('complaints').orderBy('created_at', 'desc').limit(5);
    const articles = Number(counts.berita.total || 0), pages = Number(counts.halaman.total || 0);
    res.render('admin', { page: 'dashboard', pageTitle: 'Dashboard', resources, counts, complaintCounts, recentComplaints,
      completeness: Math.min(100, Math.round(([counts.sambutan, counts.profil, counts.pemerintah, counts.berita, counts.halaman].filter(row => Number(row.total) > 0).length / 5) * 100)),
      articleCount: articles, pageCount: pages, ppidTotal: await db('content_items').whereIn('kind', ['halaman', 'berita']).count({ total: '*' }).first().then(row => row.total), csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});

app.get('/admin/pengaduan', requireAdmin, async (req, res, next) => {
  try {
    const complaints = await db('complaints').orderBy('created_at', 'desc');
    res.render('admin', { page: 'complaints', pageTitle: 'Pengaduan Warga', complaints, resources });
  } catch (error) { next(error); }
});
app.post('/admin/pengaduan/:id', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const status = ['Menunggu', 'Diproses', 'Selesai'].includes(req.body.status) ? req.body.status : 'Menunggu';
    await db('complaints').where({ id: req.params.id }).update({ status, reply: String(req.body.reply || '').trim().slice(0, 5000), updated_at: db.fn.now() });
    flash(req, 'Tindak lanjut pengaduan disimpan.'); res.redirect('/admin/pengaduan');
  } catch (error) { next(error); }
});

function resourceOr404(req, res, next) {
  req.resource = resources[req.params.type];
  if (!req.resource) return res.status(404).render('public', { page: 'not-found', pageTitle: 'Tidak ditemukan', navPages: [] });
  next();
}
function collectPayload(req, fields, old = {}, kind = '') {
  const payload = {};
  for (const field of fields) {
    if (field.type === 'image-multiple') {
      const files = req.files?.[field.key] || [];
      if (files.length) {
        payload[field.key] = files.map(file => `/uploads/${file.filename}`);
      } else {
        payload[field.key] = Array.isArray(old[field.key]) ? old[field.key] : [];
      }
      continue;
    }
    if (field.type === 'image') {
      const file = req.files?.image?.[0] || req.file;
      payload[field.key] = file ? `/uploads/${file.filename}` : (old[field.key] || '');
      continue;
    }
    const value = String(req.body[field.key] || '').trim().slice(0, ['textarea', 'richtext'].includes(field.type) ? 20000 : 1000);
    payload[field.key] = field.type === 'richtext'
      ? sanitizeHtml(value, { allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a', 'img'], allowedAttributes: { a: ['href', 'title', 'target', 'rel'], img: ['src', 'alt', 'title'] } })
      : value;
  }
  if (kind === 'berita') payload.slug = slugify(payload.title);
  const slugField = fields.some(field => field.key === 'slug');
  if (slugField && !payload.slug) payload.slug = slugify(payload.title);
  return payload;
}
function validatePayload(payload, fields) {
  for (const field of fields) {
    if (field.required && !String(payload[field.key] || '').trim()) return `${field.label} wajib diisi.`;
    if (field.type === 'number' && payload[field.key] && !/^\d+(\.\d{1,2})?$/.test(payload[field.key])) return `${field.label} harus berupa angka yang valid.`;
  }
  return null;
}
function mainTitle(payload) { return payload.title || payload.nama || 'Tanpa judul'; }
function sortValue(payload) { return Number(payload.sort_order || 0); }

app.post('/admin/berita/bulk-delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : (req.body.ids ? [req.body.ids] : []);
    const numericIds = ids.map(Number).filter(Number.isInteger);
    if (!numericIds.length) return res.status(400).send('Pilih minimal satu berita.');
    await db('content_items').where({ kind: 'berita' }).whereIn('id', numericIds).del();
    flash(req, `${numericIds.length} berita berhasil dihapus.`);
    res.redirect('/admin/berita');
  } catch (error) { next(error); }
});
app.post('/admin/berita/categories', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    await saveNewsCategory(req.body.name);
    flash(req, 'Kategori berita disimpan.');
    res.redirect('/admin/berita');
  } catch (error) { next(error); }
});
app.post('/admin/berita/categories/:id', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim().slice(0, 100);
    if (!name) return res.status(422).send('Nama kategori wajib diisi.');
    const row = await db('news_categories').where({ id: req.params.id }).first();
    if (!row) return res.status(404).send('Kategori tidak ditemukan.');
    await db('news_categories').where({ id: row.id }).update({ name });
    const oldPayloadRows = await db('content_items').where({ kind: 'berita' });
    for (const dbRow of oldPayloadRows) {
      const payload = safeData(dbRow);
      if (payload.category === row.name) {
        payload.category = name;
        await db('content_items').where({ id: dbRow.id }).update({ payload: JSON.stringify(payload) });
      }
    }
    flash(req, 'Kategori berita diperbarui.');
    res.redirect('/admin/berita');
  } catch (error) { next(error); }
});
app.post('/admin/berita/categories/:id/delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    await db('news_categories').where({ id: req.params.id }).del();
    flash(req, 'Kategori berita dihapus. Berita yang sudah memakai kategori tetap tidak diubah.');
    res.redirect('/admin/berita');
  } catch (error) { next(error); }
});
app.post('/admin/upload-image', requireAdmin, upload.single('image'), verifyCsrf, async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Pilih gambar terlebih dahulu.' });
    await compressUploadedImages({ image: [req.file] });
    res.json({ url: `/uploads/${req.file.filename}` });
  } catch (error) { next(error); }
});
app.post('/admin/ai/generate-news', requireAdmin, verifyCsrf, async (req, res) => {
  const title = String(req.body.title || '').trim();
  const category = String(req.body.category || '').trim();
  const publishedAt = String(req.body.published_at || '').trim();
  const notes = String(req.body.notes || '').trim().slice(0, 4000);
  if (!title && !notes) return res.status(422).json({ error: 'Isi Judul atau catatan poin penting terlebih dahulu.' });
  const apiKey = process.env.AI_API_KEY;
  const apiUrl = process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions';
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  if (!apiKey) return res.status(503).json({ error: 'Fitur AI belum dikonfigurasi. Set AI_API_KEY pada environment server.' });
  const systemPrompt = 'Anda adalah penulis berita desa berbahasa Indonesia yang informatif dan sopan. Susun hanya dari fakta yang diberikan operator. Jangan menambah lokasi, waktu, angka, kutipan, pihak, atau hasil yang tidak disebutkan. Jika detail penting hilang, gunakan placeholder seperti [isi lokasi], [isi waktu], atau [isi nama narasumber]. Kembalikan JSON valid dengan dua properti: content berisi HTML dengan tag p, h2, strong, ul, li, dan excerpt berisi ringkasan teks polos maksimal 160 karakter.';
  const userPrompt = JSON.stringify({ title, category, published_at: publishedAt, catatan_poin_penting: notes });
  try {
    const response = await fetch(apiUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, temperature: 0.3, response_format: { type: 'json_object' }, messages: [
        { role: 'system', content: systemPrompt }, { role: 'user', content: `Data berita operator: ${userPrompt}` }
      ] })
    });
    if (!response.ok) {
      const detail = await response.text();
      return res.status(502).json({ error: `API AI gagal (${response.status}).${detail ? ' Periksa konfigurasi AI_API_URL atau AI_API_KEY.' : ''}` });
    }
    const data = await response.json();
    const raw = data.choices?.[0]?.message?.content || '';
    let generated;
    try { generated = JSON.parse(raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')); }
    catch (_error) { return res.status(502).json({ error: 'Respons AI tidak valid. Coba lagi.' }); }
    const content = sanitizeHtml(String(generated.content || ''), { allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a', 'img'], allowedAttributes: { a: ['href', 'title', 'target', 'rel'], img: ['src', 'alt', 'title'] } });
    const excerpt = String(generated.excerpt || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
    res.json({ content, excerpt });
  } catch (_error) {
    res.status(502).json({ error: 'Tidak dapat terhubung ke API AI. Periksa koneksi dan konfigurasi server.' });
  }
});

async function compressUploadedImages(files) {
  for (const fileList of Object.values(files || {})) {
    for (const file of fileList) {
      if (!file?.path) continue;
      const outputPath = file.path.replace(/\.[^.]+$/, '.webp');
      await sharp(file.path).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(outputPath);
      if (outputPath !== file.path) fs.unlinkSync(file.path);
      file.filename = path.basename(outputPath);
      file.path = outputPath;
    }
  }
}
async function getNewsCategories() {
  return db('news_categories').orderBy('name', 'asc');
}
async function saveNewsCategory(category) {
  if (!category) return;
  const name = String(category).trim().slice(0, 100);
  if (!name) return;
  await db('news_categories').insert({ name }).onConflict('name').ignore();
}

app.get('/admin/:type', requireAdmin, resourceOr404, async (req, res, next) => {
  try {
    if (req.resource.singleton) {
      const item = await db('content_items').where({ kind: req.params.type }).first();
      if (item) return res.redirect(`/admin/${req.params.type}/${item.id}/edit`);
      return res.redirect(`/admin/${req.params.type}/new`);
    }
    const items = await getItems(req.params.type);
    const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
    res.render('admin', { page: 'resource-list', pageTitle: req.resource.label, resourceType: req.params.type, resource: req.resource, items, newsCategories });
  } catch (error) { next(error); }
});
app.get('/admin/:type/new', requireAdmin, resourceOr404, async (req, res, next) => {
  if (req.resource.singleton) {
    const existing = await db('content_items').where({ kind: req.params.type }).first();
    if (existing) return res.redirect(`/admin/${req.params.type}/${existing.id}/edit`);
    flash(req, `Konten ${req.resource.singular} hanya dapat dikelola melalui data tunggal.`);
    return res.redirect(`/admin/${req.params.type}`);
  }
  const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
  res.render('admin', { page: 'resource-form', pageTitle: `Tambah ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: null, formError: null, newsCategories });
});
app.post('/admin/:type', requireAdmin, resourceOr404, upload.fields([{ name: 'image', maxCount: 1 }, { name: 'sdg_icons', maxCount: 18 }, { name: 'banner_images', maxCount: 5 }]), verifyCsrf, async (req, res, next) => {
  try {
    if (req.resource.singleton) {
      flash(req, `Konten ${req.resource.singular} hanya boleh satu dan tidak dapat ditambahkan lagi.`);
      return res.redirect(`/admin/${req.params.type}`);
    }
    await compressUploadedImages(req.files);
    const payload = collectPayload(req, req.resource.fields, {}, req.params.type);
    if (req.params.type === 'berita') await saveNewsCategory(payload.category);
    const error = validatePayload(payload, req.resource.fields);
    if (error) {
      const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
      return res.status(422).render('admin', { page: 'resource-form', pageTitle: `Tambah ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: payload, formError: error, newsCategories });
    }
    await db('content_items').insert({ kind: req.params.type, slug: payload.slug || null, title: mainTitle(payload), payload: JSON.stringify(payload),
      status: payload.status || 'published', sort_order: sortValue(payload), updated_at: db.fn.now() });
    flash(req, `${req.resource.singular} berhasil ditambahkan.`); res.redirect(`/admin/${req.params.type}`);
  } catch (error) { next(error); }
});
app.get('/admin/:type/:id/edit', requireAdmin, resourceOr404, async (req, res, next) => {
  try {
    const row = await db('content_items').where({ id: req.params.id, kind: req.params.type }).first();
    if (!row) return res.status(404).send('Konten tidak ditemukan.');
    const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
    res.render('admin', { page: 'resource-form', pageTitle: `Edit ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: viewData(row), formError: null, newsCategories });
  } catch (error) { next(error); }
});
app.post('/admin/:type/:id', requireAdmin, resourceOr404, upload.fields([{ name: 'image', maxCount: 1 }, { name: 'sdg_icons', maxCount: 18 }, { name: 'banner_images', maxCount: 5 }]), verifyCsrf, async (req, res, next) => {
  try {
    const row = await db('content_items').where({ id: req.params.id, kind: req.params.type }).first();
    if (!row) return res.status(404).send('Konten tidak ditemukan.');
    await compressUploadedImages(req.files);
    const payload = collectPayload(req, req.resource.fields, safeData(row), req.params.type);
    if (req.params.type === 'berita') await saveNewsCategory(payload.category);
    const error = validatePayload(payload, req.resource.fields);
    if (error) {
      const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
      return res.status(422).render('admin', { page: 'resource-form', pageTitle: `Edit ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: payload, formError: error, newsCategories });
    }
    await db('content_items').where({ id: row.id }).update({ slug: payload.slug || null, title: mainTitle(payload), payload: JSON.stringify(payload), status: payload.status || 'published', sort_order: sortValue(payload), updated_at: db.fn.now() });
    flash(req, `${req.resource.singular} berhasil diperbarui.`); res.redirect(`/admin/${req.params.type}`);
  } catch (error) { next(error); }
});
app.post('/admin/:type/:id/delete', requireAdmin, resourceOr404, verifyCsrf, async (req, res, next) => {
  try {
    if (req.resource.singleton) {
      flash(req, `${req.resource.singular} tidak dapat dihapus.`);
      return res.redirect(`/admin/${req.params.type}`);
    }
    await db('content_items').where({ id: req.params.id, kind: req.params.type }).del();
    flash(req, `${req.resource.singular} dihapus.`); res.redirect(`/admin/${req.params.type}`);
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  const tooLarge = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE';
  const message = tooLarge ? 'Ukuran gambar maksimal 2 MB.' : (error.message || 'Terjadi kesalahan pada server.');
  res.status(tooLarge ? 413 : (error.status || 500)).render('public', { page: 'error', pageTitle: 'Terjadi kesalahan', errorMessage: message, navPages: [] });
});

const port = Number(process.env.PORT || 3000);
initDb().then(() => app.listen(port, () => console.log(`Website Desa Panyingkiran berjalan di http://localhost:${port}`)))
  .catch(error => { console.error('Gagal menyiapkan database:', error); process.exit(1); });