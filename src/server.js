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
  profil: { label: 'Profil Desa', singular: 'Profil desa', singleton: true, fields: [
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
  berita: { label: 'Berita dan Artikel', singular: 'Berita', fields: [
    { key: 'title', label: 'Judul', required: true },
    { key: 'category', label: 'Kategori', type: 'category' },
    { key: 'excerpt', label: 'Ringkasan / excerpt', type: 'textarea' },
    { key: 'seo_description', label: 'Deskripsi SEO', type: 'textarea' },
    { key: 'content', label: 'Isi berita', type: 'richtext', required: true }, { key: 'image', label: 'Gambar utama', type: 'image' },
    { key: 'author', label: 'Penulis / PPID' }, { key: 'published_at', label: 'Tanggal terbit', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', options: ['draft', 'published'] }
  ] },
  halaman: { label: 'Halaman & Navigasi', singular: 'Halaman', fields: [
    { key: 'title', label: 'Judul', required: true }, { key: 'slug', label: 'Slug URL' },
    { key: 'nav_label', label: 'Label menu (opsional)' },
    { key: 'nav_group', label: 'Kelompok / menu induk', placeholder: 'Profil Desa, Data Desa, Layanan, atau grup baru' },
    { key: 'nav_url', label: 'Tautan khusus (opsional, lokal atau HTTPS)', placeholder: '/halaman/contoh atau https://...' },
    { key: 'content', label: 'Konten halaman', type: 'richtext', required: true },
    { key: 'public_documents', label: 'Dokumen publik (judul|jenis|tahun|tanggal|tautan lihat|tautan unduh|nama file, satu per baris)', type: 'textarea' },
    { key: 'nav_visible', label: 'Tampilkan di menu', type: 'select', options: ['yes', 'no'] },
    { key: 'sort_order', label: 'Urutan menu', type: 'number' },
    { key: 'status', label: 'Status', type: 'select', options: ['draft', 'published'] }
  ] },
  potensi: { label: 'Potensi Desa', singular: 'Potensi', fields: [
    { key: 'title', label: 'Nama potensi', required: true }, { key: 'category', label: 'Kategori' },
    { key: 'excerpt', label: 'Ringkasan', type: 'textarea' }, { key: 'content', label: 'Deskripsi', type: 'textarea' },
    { key: 'image', label: 'Foto', type: 'image' }, { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] },
    { key: 'sort_order', label: 'Prioritas beranda (angka lebih kecil tampil lebih dahulu)', type: 'number' }
  ] },
  wisata: { label: 'Wisata Desa', singular: 'Destinasi', fields: [
    { key: 'title', label: 'Nama wisata', required: true }, { key: 'slug', label: 'Slug URL' }, { key: 'category', label: 'Kategori' },
    { key: 'content', label: 'Deskripsi', type: 'textarea' }, { key: 'location', label: 'Lokasi' },
    { key: 'coordinates', label: 'Koordinat' }, { key: 'facilities', label: 'Fasilitas', type: 'textarea' },
    { key: 'gallery', label: 'Galeri foto (URL, satu per baris)', type: 'textarea' },
    { key: 'image', label: 'Foto utama', type: 'image' }, { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] },
    { key: 'sort_order', label: 'Prioritas beranda (angka lebih kecil tampil lebih dahulu)', type: 'number' }
  ] },
  galeri: { label: 'Galeri Foto', singular: 'Album foto', fields: [
    { key: 'title', label: 'Judul album', required: true }, { key: 'category', label: 'Kategori' },
    { key: 'caption', label: 'Keterangan', type: 'textarea' },
    { key: 'upload_date', label: 'Tanggal upload', type: 'date' },
    { key: 'image', label: 'Foto (bisa pilih beberapa)', type: 'image-multiple' }
  ] },
  umkm: { label: 'Produk UMKM Desa', singular: 'Produk UMKM', fields: [
    { key: 'title', label: 'Nama produk / usaha', required: true },
    { key: 'category', label: 'Kategori' }, { key: 'price', label: 'Harga (Rp)', type: 'number' },
    { key: 'content', label: 'Deskripsi', type: 'textarea' }, { key: 'image', label: 'Foto produk (pilih beberapa foto)', type: 'image-multiple' },
    { key: 'whatsapp', label: 'Nomor WhatsApp penjual' }, { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] },
    { key: 'sort_order', label: 'Prioritas beranda (angka lebih kecil tampil lebih dahulu)', type: 'number' }
  ] },
  apb: { label: 'APB Desa', singular: 'Pos anggaran', fields: [
    { key: 'title', label: 'Nama pos', required: true }, { key: 'year', label: 'Tahun anggaran', type: 'number', required: true },
    { key: 'category', label: 'Kelompok', type: 'select', options: ['Pendapatan', 'Belanja', 'Pembiayaan'] },
    { key: 'budget', label: 'Anggaran (Rp)', type: 'number' }, { key: 'realization', label: 'Realisasi (Rp)', type: 'number' },
    { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] },
    { key: 'sort_order', label: 'Urutan tampil (angka lebih kecil tampil lebih dahulu)', type: 'number' }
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
const homepageSectionDefaults = [
  { section_key: 'hero', label: 'Hero / pencarian', enabled: true, sort_order: 10, item_limit: 0 },
  { section_key: 'ticker', label: 'Sekilas info', enabled: true, sort_order: 20, item_limit: 0 },
  { section_key: 'statistics', label: 'Statistik kependudukan', enabled: true, sort_order: 30, item_limit: 0 },
  { section_key: 'greeting', label: 'Sambutan kepala desa', enabled: true, sort_order: 40, item_limit: 0 },
  { section_key: 'officials', label: 'Aparatur desa', enabled: true, sort_order: 50, item_limit: 8 },
  { section_key: 'news', label: 'Berita dan artikel', enabled: true, sort_order: 60, item_limit: 4 },
  { section_key: 'destinations', label: 'Potensi dan wisata', enabled: true, sort_order: 70, item_limit: 3 },
  { section_key: 'budget', label: 'Anggaran desa', enabled: true, sort_order: 80, item_limit: 0 },
  { section_key: 'marketplace', label: 'Produk desa', enabled: true, sort_order: 90, item_limit: 4 }
];

function slugify(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);
}

function safeData(row) {
  try { return JSON.parse(row.payload || '{}'); } catch { return {}; }
}

async function getItems(kind, { published = false, limit } = {}) {
  let query = db('content_items').where({ kind }).whereNull('deleted_at').orderBy('sort_order', 'asc').orderBy('id', 'desc');
  if (published) query = query.whereIn('status', ['published', 'active', '']);
  if (limit) query = query.limit(limit);
  return (await query).map(row => ({ ...row, ...safeData(row) }));
}
function sortByPublishedAt(items) {
  return [...items].sort((first, second) => {
    const firstDate = Date.parse(first.published_at || first.created_at) || 0;
    const secondDate = Date.parse(second.published_at || second.created_at) || 0;
    return secondDate - firstDate;
  });
}
async function buildNewsArchive(items) {
  const articleIds = items.map(item => Number(item.id));
  const statsRows = articleIds.length
    ? await db('news_article_stats').whereIn('article_id', articleIds).select('article_id', 'view_count')
    : [];
  const viewCounts = new Map(statsRows.map(row => [Number(row.article_id), Number(row.view_count || 0)]));
  const archiveItems = items.map(item => ({ ...item, view_count: viewCounts.get(Number(item.id)) || 0 }));
  const byRecent = (first, second) => (Date.parse(second.published_at) || 0) - (Date.parse(first.published_at) || 0);
  return {
    archiveRecent: [...archiveItems].sort(byRecent).slice(0, 20),
    archivePopular: [...archiveItems].sort((first, second) => second.view_count - first.view_count || byRecent(first, second)).slice(0, 20),
    archiveRandom: [...archiveItems].sort(() => Math.random() - 0.5).slice(0, 20),
    newsCategories: [...new Set(archiveItems.map(item => String(item.category || 'Berita Desa').trim()).filter(Boolean))].sort((first, second) => first.localeCompare(second, 'id')),
    viewCounts
  };
}
async function getArticleComments(articleId, visitorKey) {
  const comments = await db('news_comments').where({ article_id: articleId, status: 'approved' }).whereNull('deleted_at').orderBy('created_at', 'desc').limit(100);
  comments.reverse();
  const commentIds = comments.map(comment => Number(comment.id));
  const [likeCounts, likedIds] = commentIds.length ? await Promise.all([
    db('news_comment_likes').whereIn('comment_id', commentIds).select('comment_id').count({ total: '*' }).groupBy('comment_id'),
    db('news_comment_likes').whereIn('comment_id', commentIds).where({ visitor_key: visitorKey }).pluck('comment_id')
  ]) : [[], []];
  const likeCountById = new Map(likeCounts.map(row => [Number(row.comment_id), Number(row.total || 0)]));
  const likedCommentIds = new Set(likedIds.map(Number));
  const commentById = new Map(comments.map(comment => [Number(comment.id), {
    ...comment, likes: likeCountById.get(Number(comment.id)) || 0,
    liked: likedCommentIds.has(Number(comment.id)), replies: []
  }]));
  const rootComments = [];
  commentById.forEach(comment => {
    const parent = comment.parent_id ? commentById.get(Number(comment.parent_id)) : null;
    if (parent) parent.replies.push(comment);
    else rootComments.push(comment);
  });
  return rootComments;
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
      table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
    });
  }
  if (!await db.schema.hasColumn('content_items', 'deleted_at')) {
    await db.schema.alterTable('content_items', table => table.timestamp('deleted_at').nullable());
  }
  if (!await db.schema.hasTable('news_categories')) {
    await db.schema.createTable('news_categories', table => {
      table.increments('id').primary(); table.string('name', 100).notNullable().unique();
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
    });
  }
  if (!await db.schema.hasColumn('news_categories', 'deleted_at')) {
    await db.schema.alterTable('news_categories', table => table.timestamp('deleted_at').nullable());
  }
  if (!await db.schema.hasTable('homepage_sections')) {
    await db.schema.createTable('homepage_sections', table => {
      table.string('section_key', 40).primary(); table.string('label', 100).notNullable();
      table.boolean('enabled').notNullable().defaultTo(true); table.integer('sort_order').notNullable().defaultTo(0);
      table.integer('item_limit').notNullable().defaultTo(0);
      table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  if (!await db.schema.hasColumn('homepage_sections', 'item_limit')) {
    await db.schema.alterTable('homepage_sections', table => table.integer('item_limit').notNullable().defaultTo(0));
  }
  await db('homepage_sections').insert(homepageSectionDefaults).onConflict('section_key').ignore();
  if (!await db.schema.hasTable('news_article_stats')) {
    await db.schema.createTable('news_article_stats', table => {
      table.integer('article_id').primary(); table.integer('view_count').notNullable().defaultTo(0);
      table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  if (!await db.schema.hasTable('news_comments')) {
    await db.schema.createTable('news_comments', table => {
      table.increments('id').primary(); table.integer('article_id').notNullable().index();
      table.integer('parent_id').nullable().index(); table.boolean('is_admin').notNullable().defaultTo(false);
      table.string('name', 120).notNullable(); table.string('email', 254).nullable();
      table.string('phone', 40).notNullable(); table.text('message').notNullable();
      table.string('status', 20).notNullable().defaultTo('pending');
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
    });
  }
  if (!await db.schema.hasColumn('news_comments', 'deleted_at')) {
    await db.schema.alterTable('news_comments', table => table.timestamp('deleted_at').nullable());
  }
  if (!await db.schema.hasColumn('news_comments', 'parent_id')) {
    await db.schema.alterTable('news_comments', table => table.integer('parent_id').nullable().index());
  }
  if (!await db.schema.hasColumn('news_comments', 'is_admin')) {
    await db.schema.alterTable('news_comments', table => table.boolean('is_admin').notNullable().defaultTo(false));
  }
  if (!await db.schema.hasColumn('news_comments', 'status')) {
    await db.schema.alterTable('news_comments', table => table.string('status', 20).notNullable().defaultTo('approved'));
  }
  if (!await db.schema.hasTable('news_comment_likes')) {
    await db.schema.createTable('news_comment_likes', table => {
      table.increments('id').primary(); table.integer('comment_id').notNullable().index();
      table.string('visitor_key', 64).notNullable(); table.unique(['comment_id', 'visitor_key']);
      table.timestamp('created_at').defaultTo(db.fn.now());
    });
  }
  const categoryCount = await db('news_categories').whereNull('deleted_at').count({ total: '*' }).first();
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
      table.timestamp('deleted_at').nullable();
    });
  }
  if (!await db.schema.hasColumn('complaints', 'deleted_at')) {
    await db.schema.alterTable('complaints', table => table.timestamp('deleted_at').nullable());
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
    fontSrc: ["'self'", 'https://fonts.gstatic.com'], imgSrc: ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org'], objectSrc: ["'none'"], upgradeInsecureRequests: null
  } }
}));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(root, 'public')));
function buildPublicNav(pages) {
  return pages.filter(item => item.nav_visible === 'yes')
    .sort((first, second) => Number(first.sort_order || 0) - Number(second.sort_order || 0))
    .map(item => {
      const configuredUrl = String(item.nav_url || '').trim();
      const external = /^https?:\/\//i.test(configuredUrl);
      const local = /^\/(?!\/)/.test(configuredUrl);
      const inferredGroup = ['ppid', 'produk-hukum'].includes(item.slug) ? 'Regulasi' : 'Layanan';
      return {
        ...item,
        nav_label: String(item.nav_label || item.title || '').trim(),
        nav_group: String(item.nav_group || '').trim().slice(0, 100) || inferredGroup,
        nav_href: external || local ? configuredUrl : `/halaman/${encodeURIComponent(item.slug || '')}`,
        nav_external: external
      };
    });
}
app.use(async (req, res, next) => {
  if (req.path.startsWith('/admin')) return next();
  try {
    const [profiles, pages] = await Promise.all([getItems('profil'), getItems('halaman', { published: true })]);
    res.locals.profile = profiles[0] || null;
    res.locals.navPages = buildPublicNav(pages);
  } catch (_error) {
    res.locals.profile = null;
    res.locals.navPages = [];
  }
  const info = bannerVideoInfo(res.locals.profile && res.locals.profile.banner_video);
  res.locals.bannerVideoType = info.type;
  res.locals.bannerVideoEmbed = info.embed;
  next();
});
app.use('/theme', express.static(path.join(root, 'politaro', 'assets')));
app.use('/vendor/chart.js', express.static(path.join(root, 'node_modules', 'chart.js', 'dist')));
app.use('/vendor/leaflet', express.static(path.join(root, 'node_modules', 'leaflet', 'dist')));
app.use(session({
  name: 'panyingkiran.sid', secret: process.env.SESSION_SECRET || 'development-secret-change-before-deploy',
  resave: false, saveUninitialized: false, store: new ConnectSessionKnexStore({ knex: db, tableName: 'sessions', createTable: true }),
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 1000 * 60 * 60 * 8 }
}));
app.use(async (req, res, next) => {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  res.locals.csrfToken = req.session.csrfToken;
  res.locals.admin = req.session.admin || null;
  res.locals.resourceType = '';
  res.locals.resources = resources;
  res.locals.notice = req.session.notice || null;
  res.locals.announcementItems = [];
  delete req.session.notice;
  res.locals.adminMenuCounts = { draftNews: 0, pendingComplaints: 0, pendingComments: 0 };
  if (req.path.startsWith('/admin') && req.session.admin) {
    try {
      const [draftNews, pendingComplaints] = await Promise.all([
        db('content_items').where({ kind: 'berita', status: 'draft' }).whereNull('deleted_at').count({ total: '*' }).first(),
        db('complaints').where({ status: 'Menunggu' }).whereNull('deleted_at').count({ total: '*' }).first()
      ]);
      const pendingComments = await db('news_comments').where({ status: 'pending' }).whereNull('deleted_at').count({ total: '*' }).first();
      res.locals.adminMenuCounts.draftNews = Number(draftNews.total || 0);
      res.locals.adminMenuCounts.pendingComplaints = Number(pendingComplaints.total || 0);
      res.locals.adminMenuCounts.pendingComments = Number(pendingComments.total || 0);
    } catch (error) { return next(error); }
  }
  next();
});
app.use(async (req, res, next) => {
  if (req.path.startsWith('/admin')) return next();
  try {
    res.locals.announcementItems = sortByPublishedAt(await getItems('berita', { published: true })).slice(0, 4);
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

app.post('/admin/resource-preview/:type/render', requireAdmin, resourceOr404,
  upload.fields([{ name: 'image', maxCount: 18 }, { name: 'banner_images', maxCount: 5 }, { name: 'sdg_icons', maxCount: 18 }]),
  verifyCsrf, async (req, res, next) => {
    const tempFiles = Object.values(req.files || {}).flat().filter(file => file?.path);
    const cleanupTempFiles = async () => Promise.all(tempFiles.map(file => fs.promises.unlink(file.path).catch(() => {})));
    try {
      const itemId = Number(req.body.item_id || 0);
      const oldRow = Number.isInteger(itemId) && itemId > 0
        ? await db('content_items').where({ id: itemId, kind: req.params.type }).whereNull('deleted_at').first()
        : null;
      const payload = collectPayload(req, req.resource.fields, oldRow ? safeData(oldRow) : {}, req.params.type);
      const uploadedByKey = new Map();
      for (const file of tempFiles) {
        const source = await fs.promises.readFile(file.path);
        const previewImage = await sharp(source).rotate().resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
        const imageData = `data:image/webp;base64,${previewImage.toString('base64')}`;
        uploadedByKey.set(file.fieldname, [...(uploadedByKey.get(file.fieldname) || []), imageData]);
      }
      for (const field of req.resource.fields.filter(entry => ['image', 'image-multiple'].includes(entry.type))) {
        const uploaded = uploadedByKey.get(field.key) || [];
        if (uploaded.length) payload[field.key] = field.type === 'image-multiple' ? uploaded : uploaded[0];
      }

      const title = String(payload.title || payload.nama || req.resource.singular).trim();
      const item = { ...payload, kind: req.params.type, title, slug: payload.slug || slugify(title) };
      const previewImages = req.resource.fields
        .filter(field => ['image', 'image-multiple'].includes(field.type))
        .flatMap(field => Array.isArray(item[field.key]) ? item[field.key] : [item[field.key]])
        .filter(value => typeof value === 'string' && (value.startsWith('/') && !value.startsWith('//') || /^data:image\/(?:webp|png|jpeg);base64,/i.test(value)));
      const hiddenFields = new Set(['title', 'slug', 'content', 'excerpt', 'status', 'sort_order', 'nav_visible', 'nav_label', 'nav_group', 'nav_url', 'image', 'image-multiple', 'sdg_icons']);
      const previewFields = req.resource.fields
        .filter(field => !hiddenFields.has(field.key) && !['image', 'image-multiple'].includes(field.type) && item[field.key])
        .map(field => ({ label: field.label, value: Array.isArray(item[field.key]) ? item[field.key].join(', ') : String(item[field.key]) }));
      const previewContent = sanitizeHtml(String(item.content || item.subtitle || item.history || item.description || item.caption || ''), {
        allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a', 'img'],
        allowedAttributes: { a: ['href', 'title', 'target', 'rel'], img: ['src', 'alt', 'title'] }
      });
      const page = req.params.type === 'halaman' ? 'custom-page'
        : ['wisata', 'umkm'].includes(req.params.type) ? 'detail' : 'content-preview';
      if (page === 'detail') item.kind = req.params.type;
      const [profiles, pages] = await Promise.all([getItems('profil'), getItems('halaman', { published: true })]);
      const locals = publicPageLocals(res, page, {
        item, pageTitle: title, profile: profiles[0] || null, navPages: buildPublicNav(pages),
        related: [], previewResourceLabel: req.resource.label, previewImages, previewFields, previewContent,
        csrfToken: res.locals.csrfToken
      });
      res.render('public', locals, async (renderError, html) => {
        await cleanupTempFiles();
        if (renderError) return next(renderError);
        res.type('html').send(html);
      });
    } catch (error) {
      await cleanupTempFiles();
      next(error);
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
function publicPageLocals(res, page, locals = {}) {
  return {
    page, pageTitle: 'Desa Panyingkiran', profile: res.locals.profile || null, navPages: res.locals.navPages || [], banners: [], greeting: null, news: [], potentials: [],
    tourism: [], products: [], budget: [], people: [], population: null, collection: null, items: [],
    selectedCategory: '', item: null, related: [], infographicTabs: [], infographic: null, chartData: null,
    searchTerm: '', searchResults: [], homeSections: [], submittedReference: null, formError: null,
    formValues: null, checkedReference: '', checkedComplaint: null, checkError: null, errorMessage: '', ...locals
  };
}
function renderPublic(res, page, locals = {}) {
  return res.render('public', publicPageLocals(res, page, locals));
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
    const [banners, greeting, news, potentials, tourism, products, budget, people, infographics, homeSections] = await Promise.all([
      getItems('banners', { published: true }), getItems('sambutan', { limit: 1 }),
      getItems('berita', { published: true }), getItems('potensi', { published: true }),
      getItems('wisata', { published: true }), getItems('umkm', { published: true }),
      getItems('apb', { published: true }),
      getItems('pemerintah', { published: true }), getItems('infografis', { published: true }), getHomepageSections()
    ]);
    const currentYear = new Date().getFullYear();
    const sectionLimit = key => Number(homeSections.find(section => section.section_key === key)?.item_limit || 0);
    const limitItems = (items, key) => sectionLimit(key) > 0 ? items.slice(0, sectionLimit(key)) : items;
    const yearBudget = limitItems(budget.filter(item => Number(item.year) === currentYear), 'budget');
    renderPublic(res, 'home', { banners, greeting: greeting[0], news: limitItems(sortByPublishedAt(news), 'news'), potentials: limitItems(potentials, 'destinations'),
      tourism: limitItems(tourism, 'destinations'), products: limitItems(products, 'marketplace'), budget: yearBudget, people: limitItems(people, 'officials'),
      population: infographics.find(item => item.category === 'Penduduk') || null, homeSections });
  } catch (error) { next(error); }
});
app.get('/api/homepage-sections', async (_req, res, next) => {
  try { res.json(await getHomepageSections()); } catch (error) { next(error); }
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
    const searchResults = (await query.orderBy('updated_at', 'desc').limit(30)).map(row => {
      const item = viewData(row);
      if (!item.excerpt && item.seo_description) item.excerpt = item.seo_description;
      return item;
    });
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
  galeri: { kind: 'galeri', title: 'Galeri Foto', url: '/galeri' }
};
for (const [route, collection] of Object.entries(publicCollections)) {
  app.get(`/${route}`, async (req, res, next) => {
    try {
      const records = await getItems(collection.kind, { published: true });
      const orderedRecords = collection.kind === 'berita' ? sortByPublishedAt(records) : records;
      const items = collection.kind === 'galeri'
        ? orderedRecords.flatMap(album => {
          const photos = Array.isArray(album.image) ? album.image : album.image ? [album.image] : [];
          return photos.filter(Boolean).map((image, photoIndex) => ({ ...album, image, photoIndex }));
        }).sort((first, second) => {
          const firstDate = first.upload_date ? `${first.upload_date}T00:00:00` : first.created_at;
          const secondDate = second.upload_date ? `${second.upload_date}T00:00:00` : second.created_at;
          return (Date.parse(secondDate) || 0) - (Date.parse(firstDate) || 0);
        })
        : records;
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

const newsCommentLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const newsCommentLikeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false });
app.post('/berita/:slug/komentar', newsCommentLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const item = (await getItems('berita', { published: true })).find(entry => entry.slug === req.params.slug);
    if (!item) return res.status(404).send('Berita tidak ditemukan.');

    const parentIdRaw = String(req.body.parent_id || '').trim();
    const parentId = parentIdRaw ? Number(parentIdRaw) : null;
    const name = String(req.body.name || '').trim().slice(0, 120);
    const email = String(req.body.email || '').trim().slice(0, 254);
    const phone = String(req.body.phone || '').trim().slice(0, 40);
    const rawMessage = String(req.body.message || '').trim().slice(0, 5000);
    const message = sanitizeHtml(rawMessage, { allowedTags: [], allowedAttributes: {} }).trim().slice(0, 2000);
    const invalidEmail = email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const target = `/berita/${encodeURIComponent(item.slug)}#komentar${parentId ? `-${parentId}` : ''}`;

    if (String(req.body.website || '').trim()) {
      req.session.newsCommentNotice = 'Komentar berhasil dikirim.';
      return res.redirect(target);
    }
    const parent = parentId ? await db('news_comments').where({ id: parentId, article_id: item.id }).whereNull('deleted_at').first() : null;
    if ((parentIdRaw && (!Number.isInteger(parentId) || parentId < 1 || !parent)) || !name || message.length < 5
      || (!parentId && phone.replace(/\D/g, '').length < 8) || invalidEmail) {
      req.session.newsCommentError = parentIdRaw
        ? 'Mohon isi nama dan balasan komentar dengan benar.'
        : 'Mohon isi komentar, nama, dan nomor HP dengan benar.';
      return res.redirect(target);
    }

    await db('news_comments').insert({ article_id: item.id, parent_id: parentId, is_admin: false, name, email: email || null, phone, message, status: 'pending' });
    req.session.newsCommentNotice = 'Komentar dikirim dan menunggu persetujuan admin.';
    res.redirect(target);
  } catch (error) { next(error); }
});
app.post('/berita/:slug/komentar/:id/like', newsCommentLikeLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const item = (await getItems('berita', { published: true })).find(entry => entry.slug === req.params.slug);
    const commentId = Number(req.params.id);
    if (!item || !Number.isInteger(commentId) || commentId < 1) return res.status(404).send('Komentar tidak ditemukan.');
    const comment = await db('news_comments').where({ id: commentId, article_id: item.id }).whereNull('deleted_at').first();
    if (!comment) return res.status(404).send('Komentar tidak ditemukan.');
    const visitorKey = crypto.createHash('sha256').update(req.sessionID).digest('hex');
    const existingLike = await db('news_comment_likes').where({ comment_id: commentId, visitor_key: visitorKey }).first();
    if (existingLike) await db('news_comment_likes').where({ id: existingLike.id }).del();
    else await db('news_comment_likes').insert({ comment_id: commentId, visitor_key: visitorKey }).onConflict(['comment_id', 'visitor_key']).ignore();
    res.redirect(`/berita/${encodeURIComponent(item.slug)}#komentar-${commentId}`);
  } catch (error) { next(error); }
});

for (const type of ['berita', 'wisata']) {
  app.get(`/${type}/:slug`, async (req, res, next) => {
    try {
      const items = await getItems(type, { published: true });
      const item = items.find(entry => entry.slug === req.params.slug);
      if (!item) return res.status(404).render('public', { page: 'not-found', pageTitle: 'Tidak ditemukan', navPages: [] });

      if (type === 'berita') {
        await db('news_article_stats').insert({ article_id: item.id, view_count: 1 })
          .onConflict('article_id').merge({ view_count: db.raw('?? + 1', ['view_count']), updated_at: db.fn.now() });
        const visitorKey = crypto.createHash('sha256').update(req.sessionID).digest('hex');
        const { archiveRecent, archivePopular, archiveRandom, newsCategories, viewCounts } = await buildNewsArchive(items);
        const articleComments = await getArticleComments(item.id, visitorKey);
        const commentNotice = req.session.newsCommentNotice || '';
        const commentError = req.session.newsCommentError || '';
        delete req.session.newsCommentNotice;
        delete req.session.newsCommentError;
        const shareUrl = `${req.protocol}://${req.get('host')}/berita/${encodeURIComponent(item.slug)}`;
        return renderPublic(res, 'detail', {
          item, archiveRecent, archivePopular, archiveRandom, newsCategories, articleComments,
          articleViews: viewCounts.get(Number(item.id)) || 0, commentNotice, commentError, shareUrl, pageTitle: item.title
        });
      }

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
    const complaint = await db('complaints').where({ reference }).whereNull('deleted_at').first();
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

app.get('/admin/beranda', requireAdmin, async (req, res, next) => {
  try {
    res.render('admin', { page: 'home-sections', pageTitle: 'Bagian Beranda', homeSections: await getHomepageSections() });
  } catch (error) { next(error); }
});
app.post('/admin/beranda', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const values = value => Array.isArray(value) ? value : value ? [value] : [];
    const validKeys = new Set(homepageSectionDefaults.map(section => section.section_key));
    const submittedKeys = [...new Set(values(req.body.keys).filter(key => validKeys.has(key)))];
    const enabledKeys = new Set(values(req.body.enabled));
    await Promise.all(submittedKeys.map(sectionKey => {
      const defaultSection = homepageSectionDefaults.find(section => section.section_key === sectionKey);
      const parsedOrder = Number(req.body[`order_${sectionKey}`]);
      const sortOrder = Number.isFinite(parsedOrder) ? Math.min(999, Math.max(1, Math.round(parsedOrder))) : defaultSection.sort_order;
      const parsedLimit = Number(req.body[`limit_${sectionKey}`]);
      const itemLimit = defaultSection.item_limit && Number.isFinite(parsedLimit)
        ? Math.min(50, Math.max(1, Math.round(parsedLimit))) : defaultSection.item_limit;
      return db('homepage_sections').where({ section_key: sectionKey }).update({
        enabled: enabledKeys.has(sectionKey), sort_order: sortOrder, item_limit: itemLimit, updated_at: db.fn.now()
      });
    }));
    flash(req, 'Pengaturan bagian beranda disimpan.');
    res.redirect('/admin/beranda');
  } catch (error) { next(error); }
});
app.get('/admin/api/dashboard-readiness', requireAdmin, async (req, res, next) => {
  try { res.json(await getDashboardReadiness()); } catch (error) { next(error); }
});

app.get('/admin', requireAdmin, async (req, res, next) => {
  try {
    const counts = {};
    for (const [key, config] of Object.entries(resources)) counts[key] = await db('content_items').where({ kind: key }).whereNull('deleted_at').count({ total: '*' }).first();
    const complaintCounts = await db('complaints').whereNull('deleted_at').select('status').count({ total: '*' }).groupBy('status');
    const recentComplaints = await db('complaints').whereNull('deleted_at').orderBy('created_at', 'desc').limit(5);
    const articles = Number(counts.berita.total || 0), pages = Number(counts.halaman.total || 0);
    res.render('admin', { page: 'dashboard', pageTitle: 'Dashboard', resources, counts, complaintCounts, recentComplaints,
      completeness: Math.min(100, Math.round(([counts.sambutan, counts.profil, counts.pemerintah, counts.berita, counts.halaman].filter(row => Number(row.total) > 0).length / 5) * 100)),
      articleCount: articles, pageCount: pages, ppidTotal: await db('content_items').whereIn('kind', ['halaman', 'berita']).whereNull('deleted_at').count({ total: '*' }).first().then(row => row.total), csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});

app.get('/admin/sampah', requireAdmin, async (req, res, next) => {
  try {
    const [contents, complaints, comments, categories] = await Promise.all([
      db('content_items').whereNotNull('deleted_at').orderBy('deleted_at', 'desc'),
      db('complaints').whereNotNull('deleted_at').orderBy('deleted_at', 'desc'),
      db('news_comments').leftJoin('content_items', 'news_comments.article_id', 'content_items.id')
        .whereNotNull('news_comments.deleted_at').select('news_comments.*', 'content_items.title as article_title').orderBy('news_comments.deleted_at', 'desc'),
      db('news_categories').whereNotNull('deleted_at').orderBy('deleted_at', 'desc')
    ]);
    const trashItems = [
      ...contents.map(item => ({ type: 'content', id: item.id, title: item.title, detail: resources[item.kind]?.label || item.kind, deleted_at: item.deleted_at })),
      ...complaints.map(item => ({ type: 'complaint', id: item.id, title: item.subject, detail: `${item.reference} · ${item.name}`, deleted_at: item.deleted_at })),
      ...comments.map(item => ({ type: 'comment', id: item.id, title: `Komentar dari ${item.name}`, detail: `${item.article_title || 'Artikel'} · ${item.message}`, deleted_at: item.deleted_at })),
      ...categories.map(item => ({ type: 'category', id: item.id, title: item.name, detail: 'Kategori berita', deleted_at: item.deleted_at }))
    ].sort((first, second) => (Date.parse(second.deleted_at) || 0) - (Date.parse(first.deleted_at) || 0));
    res.render('admin', { page: 'trash', pageTitle: 'Sampah', trashItems, resources });
  } catch (error) { next(error); }
});
app.post('/admin/sampah/:type/:id/restore', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).send('ID item tidak valid.');
    if (req.params.type === 'comment') {
      const comment = await db('news_comments').where({ id }).whereNotNull('deleted_at').first();
      if (!comment) return res.status(404).send('Komentar tidak ditemukan di Sampah.');
      const restored = await restoreNewsCommentThreads([id]);
      flash(req, `${restored} komentar dipulihkan.`);
    } else {
      const tables = { content: 'content_items', complaint: 'complaints', category: 'news_categories' };
      const table = tables[req.params.type];
      if (!table) return res.status(404).send('Jenis item Sampah tidak dikenal.');
      const values = { deleted_at: null };
      if (['content_items', 'complaints'].includes(table)) values.updated_at = db.fn.now();
      const restored = await db(table).where({ id }).whereNotNull('deleted_at').update(values);
      if (!restored) return res.status(404).send('Item tidak ditemukan di Sampah.');
      flash(req, 'Item berhasil dipulihkan.');
    }
    res.redirect('/admin/sampah');
  } catch (error) { next(error); }
});
app.get('/admin/pengaduan', requireAdmin, async (req, res, next) => {
  try {
    const complaints = await db('complaints').whereNull('deleted_at').orderBy('created_at', 'desc');
    res.render('admin', { page: 'complaints', pageTitle: 'Pengaduan Warga', complaints, resources });
  } catch (error) { next(error); }
});
app.post('/admin/pengaduan/bulk-delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : (req.body.ids ? [req.body.ids] : []);
    const numericIds = ids.map(Number).filter(Number.isInteger);
    if (!numericIds.length) return res.status(400).send('Pilih minimal satu pengaduan.');
    const deleted = await db('complaints').whereIn('id', numericIds).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    flash(req, `${deleted} pengaduan dipindahkan ke Sampah.`);
    res.redirect('/admin/pengaduan');
  } catch (error) { next(error); }
});
app.get('/admin/komentar', requireAdmin, async (req, res, next) => {
  try {
    const comments = await db('news_comments')
      .leftJoin('content_items', 'news_comments.article_id', 'content_items.id')
      .whereNull('news_comments.deleted_at')
      .select('news_comments.*', 'content_items.title as article_title')
      .orderBy('news_comments.created_at', 'desc');
    res.render('admin', { page: 'news-comments', pageTitle: 'Komentar Berita', comments, resources });
  } catch (error) { next(error); }
});
app.post('/admin/komentar/:id/reply', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const parentId = Number(req.params.id);
    const parent = Number.isInteger(parentId) && parentId > 0 ? await db('news_comments').where({ id: parentId }).whereNull('deleted_at').first() : null;
    if (!parent) return res.status(404).send('Komentar tidak ditemukan.');
    const message = sanitizeHtml(String(req.body.message || '').trim().slice(0, 5000), { allowedTags: [], allowedAttributes: {} }).trim().slice(0, 2000);
    if (message.length < 5) {
      flash(req, 'Balasan admin minimal 5 karakter.');
      return res.redirect('/admin/komentar');
    }
    await db('news_comments').insert({
      article_id: parent.article_id, parent_id: parent.id, is_admin: true,
      name: 'Admin Desa Panyingkiran', email: null, phone: '', message, status: 'approved'
    });
    flash(req, 'Balasan admin berhasil dikirim.');
    res.redirect('/admin/komentar');
  } catch (error) { next(error); }
});
app.post('/admin/komentar/:id/status', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body.status || '');
    if (!Number.isInteger(id) || id < 1 || !['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).send('Status atau ID komentar tidak valid.');
    }
    const updated = await db('news_comments').where({ id }).whereNull('deleted_at').update({ status });
    flash(req, updated ? 'Status komentar berhasil diperbarui.' : 'Komentar tidak ditemukan.');
    res.redirect('/admin/komentar');
  } catch (error) { next(error); }
});
async function deleteNewsCommentThreads(rootIds) {
  const allIds = new Set(rootIds);
  let frontier = [...allIds];
  while (frontier.length) {
    const children = await db('news_comments').whereIn('parent_id', frontier).whereNull('deleted_at').pluck('id');
    frontier = children.map(Number).filter(id => !allIds.has(id));
    frontier.forEach(id => allIds.add(id));
  }
  const commentIds = [...allIds];
  return db('news_comments').whereIn('id', commentIds).whereNull('deleted_at').update({ deleted_at: db.fn.now() });
}
async function restoreNewsCommentThreads(rootIds) {
  const allIds = new Set(rootIds);
  let frontier = [...allIds];
  while (frontier.length) {
    const children = await db('news_comments').whereIn('parent_id', frontier).whereNotNull('deleted_at').pluck('id');
    frontier = children.map(Number).filter(id => !allIds.has(id));
    frontier.forEach(id => allIds.add(id));
  }
  return db('news_comments').whereIn('id', [...allIds]).whereNotNull('deleted_at').update({ deleted_at: null });
}
app.post('/admin/komentar/bulk-delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : (req.body.ids ? [req.body.ids] : []);
    const numericIds = [...new Set(ids.map(Number).filter(id => Number.isInteger(id) && id > 0))];
    if (!numericIds.length) return res.status(400).send('Pilih minimal satu komentar.');
    const deleted = await deleteNewsCommentThreads(numericIds);
    flash(req, `${deleted} komentar berhasil dihapus.`);
    res.redirect('/admin/komentar');
  } catch (error) { next(error); }
});
app.post('/admin/komentar/:id/delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).send('ID komentar tidak valid.');
    const deleted = await deleteNewsCommentThreads([id]);
    flash(req, deleted ? 'Komentar dan seluruh balasannya berhasil dihapus.' : 'Komentar tidak ditemukan.');
    res.redirect('/admin/komentar');
  } catch (error) { next(error); }
});
app.post('/admin/pengaduan/:id', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const status = ['Menunggu', 'Diproses', 'Selesai'].includes(req.body.status) ? req.body.status : 'Menunggu';
    await db('complaints').where({ id: req.params.id }).whereNull('deleted_at').update({ status, reply: String(req.body.reply || '').trim().slice(0, 5000), updated_at: db.fn.now() });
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
        payload[field.key] = Array.isArray(old[field.key]) ? old[field.key] : old[field.key] ? [old[field.key]] : [];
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
  if (kind === 'berita' || kind === 'umkm') payload.slug = slugify(payload.title);
  if (kind === 'umkm') {
    payload.gallery = old.gallery || '';
    payload.rating = old.rating || '';
    payload.reviews = old.reviews || '';
  }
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
    const commentIds = await db('news_comments').whereIn('article_id', numericIds).whereNull('deleted_at').pluck('id');
    if (commentIds.length) await deleteNewsCommentThreads(commentIds.map(Number));
    const deleted = await db('content_items').where({ kind: 'berita' }).whereIn('id', numericIds).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    flash(req, `${deleted} berita dipindahkan ke Sampah.`);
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
    const row = await db('news_categories').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Kategori tidak ditemukan.');
    await db('news_categories').where({ id: row.id }).update({ name });
    const oldPayloadRows = await db('content_items').where({ kind: 'berita' }).whereNull('deleted_at');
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
    const deleted = await db('news_categories').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now() });
    flash(req, deleted ? 'Kategori berita dipindahkan ke Sampah.' : 'Kategori berita tidak ditemukan.');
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
  const style = String(req.body.style || 'Informatif').trim();
  const topic = String(req.body.topic || '').trim();
  const details = req.body.details && typeof req.body.details === 'object' ? req.body.details : {};
  const notes = [
    String(req.body.notes || '').trim(),
    topic ? `Topik: ${topic}` : '',
    ...Object.entries(details).filter(([, value]) => String(value || '').trim()).map(([key, value]) => `${key}: ${String(value).trim()}`)
  ].filter(Boolean).join('\n').slice(0, 4000);
  if (!title && !notes) return res.status(422).json({ error: 'Isi Judul atau catatan poin penting terlebih dahulu.' });
  const apiKey = process.env.AI_API_KEY;
  const apiUrl = process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions';
  const model = process.env.AI_MODEL || 'gpt-4o-mini';
  if (!apiKey) return res.status(503).json({ error: 'Fitur AI belum dikonfigurasi. Set AI_API_KEY pada environment server.' });
  const systemPrompt = `Anda adalah penulis berita desa berbahasa Indonesia. Gunakan gaya ${style}. Susun hanya dari fakta yang diberikan operator. Jangan menambah lokasi, waktu, angka, kutipan, pihak, atau hasil yang tidak disebutkan. Jika detail penting hilang, gunakan placeholder seperti [isi lokasi], [isi waktu], atau [isi nama narasumber]. Hindari claim sensasional. Gunakan HTML dengan tag p, h2, strong, ul, dan li. Kembalikan JSON valid dengan satu properti: content.`;
  const userPrompt = JSON.stringify({ title, category, published_at: publishedAt, topik: topic, gaya_bahasa: style, catatan_poin_penting: notes });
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
    res.json({ content });
  } catch (_error) {
    res.status(502).json({ error: 'Tidak dapat terhubung ke API AI. Periksa koneksi dan konfigurasi server.' });
  }
});

async function compressUploadedImages(files) {
  for (const fileList of Object.values(files || {})) {
    for (const file of fileList) {
      if (!file?.path) continue;
      const outputPath = file.path.replace(/\.[^.]+$/, '.compressed.webp');
      const sourceImage = await fs.promises.readFile(file.path);
      const compressedImage = await sharp(sourceImage).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      await fs.promises.writeFile(outputPath, compressedImage);
      await fs.promises.unlink(file.path);
      file.filename = path.basename(outputPath);
      file.path = outputPath;
    }
  }
}
async function getNewsCategories() {
  return db('news_categories').whereNull('deleted_at').orderBy('name', 'asc');
}
async function getHomepageSections() {
  const rows = await db('homepage_sections').orderBy('sort_order', 'asc');
  return homepageSectionDefaults.map(defaultSection => {
    const saved = rows.find(row => row.section_key === defaultSection.section_key);
    return {
      ...defaultSection, ...(saved || {}),
      enabled: saved ? Boolean(saved.enabled) : defaultSection.enabled,
      item_limit: Number(saved?.item_limit) > 0 ? Number(saved.item_limit) : defaultSection.item_limit
    };
  }).sort((first, second) => Number(first.sort_order) - Number(second.sort_order));
}
async function getDashboardReadiness() {
  const [profiles, greetings, publishedNews, pages, draftNews, pendingComments] = await Promise.all([
    getItems('profil'), getItems('sambutan', { limit: 1 }), getItems('berita', { published: true }),
    getItems('halaman', { published: true }),
    db('content_items').where({ kind: 'berita', status: 'draft' }).whereNull('deleted_at').count({ total: '*' }).first(),
    db('news_comments').where({ status: 'pending' }).whereNull('deleted_at').count({ total: '*' }).first()
  ]);
  const profile = profiles[0] || {};
  const greeting = greetings[0] || {};
  const missingNewsAssets = publishedNews.filter(item => !item.image || !item.category).length;
  const visiblePages = pages.filter(item => item.nav_visible === 'yes').length;
  const checks = [
    { label: 'Kontak publik desa', ready: Boolean(profile.phone && profile.email), detail: profile.phone && profile.email ? 'Telepon dan email tersedia.' : 'Lengkapi telepon dan email pada Profil Desa.', href: '/admin/profil' },
    { label: 'Sambutan kepala desa', ready: Boolean(greeting.title && greeting.content), detail: greeting.title && greeting.content ? 'Judul dan sambutan tersedia.' : 'Tambahkan atau lengkapi sambutan kepala desa.', href: '/admin/sambutan' },
    { label: 'Berita terbit', ready: publishedNews.length > 0 && missingNewsAssets === 0, detail: publishedNews.length ? `${missingNewsAssets} dari ${publishedNews.length} berita terbit tanpa foto atau kategori.` : 'Belum ada berita terbit.', href: '/admin/berita' },
    { label: 'Menu halaman publik', ready: visiblePages > 0, detail: visiblePages ? `${visiblePages} halaman tampil pada menu publik.` : 'Belum ada halaman CMS yang diaktifkan pada menu.', href: '/admin/halaman' }
  ];
  return {
    checks,
    readyCount: checks.filter(check => check.ready).length,
    totalChecks: checks.length,
    draftNews: Number(draftNews.total || 0),
    pendingComments: Number(pendingComments.total || 0),
    sampleNotice: 'Konten awal seperti berita, wisata, aparatur, dan angka APB dapat berupa data contoh. Verifikasi setiap fakta dan kontak dengan sumber resmi sebelum dipublikasikan.'
  };
}
async function saveNewsCategory(category) {
  if (!category) return;
  const name = String(category).trim().slice(0, 100);
  if (!name) return;
  await db('news_categories').insert({ name }).onConflict('name').ignore();
}

app.post('/admin/berita/preview', requireAdmin, upload.single('image'), verifyCsrf, async (req, res, next) => {
  const tempImagePath = req.file?.path;
  const removeTempImage = async () => {
    if (tempImagePath) await fs.promises.unlink(tempImagePath).catch(() => {});
  };
  try {
    const title = String(req.body.title || '').trim().slice(0, 255) || 'Pratinjau Berita';
    const category = String(req.body.category || '').trim().slice(0, 100) || 'Berita Desa';
    const author = String(req.body.author || '').trim().slice(0, 120);
    const publishedAt = String(req.body.published_at || '').trim().slice(0, 20);
    const excerpt = String(req.body.excerpt || '').trim().slice(0, 500);
    const seoDescription = String(req.body.seo_description || '').trim().slice(0, 320);
    const content = sanitizeHtml(String(req.body.content || '').slice(0, 20000), {
      allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a', 'img'],
      allowedAttributes: { a: ['href', 'title', 'target', 'rel'], img: ['src', 'alt', 'title'] }
    });
    const itemId = Number(req.body.item_id || 0);
    const existingRow = Number.isInteger(itemId) && itemId > 0
      ? await db('content_items').where({ id: itemId, kind: 'berita' }).whereNull('deleted_at').first()
      : null;
    const existingItem = viewData(existingRow);
    let image = String(req.body.image_url || '').trim();
    if (!/^\/(uploads|theme)\//.test(image)) image = '';
    if (req.file) {
      const sourceImage = await fs.promises.readFile(req.file.path);
      const previewImage = await sharp(sourceImage).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      image = `data:image/webp;base64,${previewImage.toString('base64')}`;
    }
    const item = {
      ...(existingItem || {}), id: existingItem?.id || -1, kind: 'berita',
      slug: slugify(title) || 'pratinjau', title, category, author, published_at: publishedAt, excerpt, seo_description: seoDescription, image, content
    };
    const articles = await getItems('berita', { published: true });
    const archiveArticles = existingItem && articles.some(entry => Number(entry.id) === Number(existingItem.id))
      ? articles.map(entry => Number(entry.id) === Number(existingItem.id) ? item : entry)
      : [item, ...articles];
    const archive = await buildNewsArchive(archiveArticles);
    const visitorKey = crypto.createHash('sha256').update(req.sessionID).digest('hex');
    const articleComments = existingItem ? await getArticleComments(existingItem.id, visitorKey) : [];
    const articleViews = existingItem ? archive.viewCounts.get(Number(existingItem.id)) || 0 : 0;
    const profile = (await getItems('profil'))[0] || null;
    const shareUrl = `${req.protocol}://${req.get('host')}/berita/${encodeURIComponent(item.slug)}`;
    const locals = publicPageLocals(res, 'detail', {
      item, related: [], ...archive, articleComments, articleViews, commentNotice: '', commentError: '', shareUrl, profile,
      pageTitle: title, csrfToken: res.locals.csrfToken
    });
    res.render('public', locals, async (renderError, html) => {
      await removeTempImage();
      if (renderError) return next(renderError);
      res.type('html').send(html);
    });
  } catch (error) {
    await removeTempImage();
    next(error);
  }
});

app.get('/admin/api/resources/:type', requireAdmin, resourceOr404, async (req, res, next) => {
  try {
    const items = req.params.type === 'berita'
      ? (await db('content_items').where({ kind: 'berita' }).whereNull('deleted_at').orderBy('created_at', 'desc')).map(viewData)
      : await getItems(req.params.type);
    res.json({ items: items.map(item => ({
      id: Number(item.id), title: item.title || '', slug: item.slug || '', nav_url: item.nav_url || '', category: item.category || '', status: item.status || 'published',
      created_at: item.created_at || '', upload_date: item.upload_date || '', sort_order: Number(item.sort_order || 0)
    })) });
  } catch (error) { next(error); }
});
app.post('/admin/:type/bulk-delete', requireAdmin, resourceOr404, verifyCsrf, async (req, res, next) => {
  try {
    if (req.resource.singleton) return res.status(400).send('Konten tunggal tidak dapat dihapus massal.');
    const ids = Array.isArray(req.body.ids) ? req.body.ids : (req.body.ids ? [req.body.ids] : []);
    const numericIds = [...new Set(ids.map(Number).filter(id => Number.isInteger(id) && id > 0))];
    if (!numericIds.length) return res.status(400).send('Pilih minimal satu konten.');
    if (req.params.type === 'berita') {
      const comments = await db('news_comments').whereIn('article_id', numericIds).whereNull('deleted_at').pluck('id');
      if (comments.length) await deleteNewsCommentThreads(comments.map(Number));
    }
    const deleted = await db('content_items').where({ kind: req.params.type }).whereIn('id', numericIds).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    flash(req, `${deleted} konten dipindahkan ke Sampah.`);
    res.redirect(`/admin/${req.params.type}`);
  } catch (error) { next(error); }
});

app.get('/admin/:type', requireAdmin, resourceOr404, async (req, res, next) => {
  try {
    if (req.resource.singleton) {
      const item = await db('content_items').where({ kind: req.params.type }).whereNull('deleted_at').first();
      if (item) return res.redirect(`/admin/${req.params.type}/${item.id}/edit`);
      return res.redirect(`/admin/${req.params.type}/new`);
    }
    let items = req.params.type === 'berita'
      ? (await db('content_items').where({ kind: 'berita' }).whereNull('deleted_at').orderBy('created_at', 'desc').orderBy('id', 'desc')).map(viewData)
      : await getItems(req.params.type);
    if (req.params.type === 'galeri') {
      items = items.map(item => ({ ...item, image: Array.isArray(item.image) ? item.image[0] || '' : item.image || '' }));
    }
    const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
    res.render('admin', { page: 'resource-list', pageTitle: req.resource.label, resourceType: req.params.type, resource: req.resource, items, newsCategories });
  } catch (error) { next(error); }
});
app.get('/admin/:type/new', requireAdmin, resourceOr404, async (req, res, next) => {
  if (req.resource.singleton) {
    const existing = await db('content_items').where({ kind: req.params.type }).whereNull('deleted_at').first();
    if (existing) return res.redirect(`/admin/${req.params.type}/${existing.id}/edit`);
    flash(req, `Konten ${req.resource.singular} hanya dapat dikelola melalui data tunggal.`);
    return res.redirect(`/admin/${req.params.type}`);
  }
  const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
  res.render('admin', { page: 'resource-form', pageTitle: `Tambah ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: null, formError: null, newsCategories });
});
app.post('/admin/:type', requireAdmin, resourceOr404, upload.fields([{ name: 'image', maxCount: 18 }, { name: 'sdg_icons', maxCount: 18 }, { name: 'banner_images', maxCount: 5 }]), verifyCsrf, async (req, res, next) => {
  try {
    if (req.resource.singleton) {
      flash(req, `Konten ${req.resource.singular} hanya boleh satu dan tidak dapat ditambahkan lagi.`);
      return res.redirect(`/admin/${req.params.type}`);
    }
    await compressUploadedImages(req.files);
    const payload = collectPayload(req, req.resource.fields, {}, req.params.type);
    if (req.params.type === 'berita') {
      const requestedStatus = req.body.submit_status || (Array.isArray(req.body.status) ? req.body.status[req.body.status.length - 1] : '');
      if (['published', 'draft'].includes(requestedStatus)) payload.status = requestedStatus;
    }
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
    const row = await db('content_items').where({ id: req.params.id, kind: req.params.type }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Konten tidak ditemukan.');
    const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
    res.render('admin', { page: 'resource-form', pageTitle: `Edit ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: viewData(row), formError: null, newsCategories });
  } catch (error) { next(error); }
});
app.post('/admin/:type/:id', requireAdmin, resourceOr404, upload.fields([{ name: 'image', maxCount: 18 }, { name: 'sdg_icons', maxCount: 18 }, { name: 'banner_images', maxCount: 5 }]), verifyCsrf, async (req, res, next) => {
  try {
    const row = await db('content_items').where({ id: req.params.id, kind: req.params.type }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Konten tidak ditemukan.');
    await compressUploadedImages(req.files);
    const payload = collectPayload(req, req.resource.fields, safeData(row), req.params.type);
    if (req.params.type === 'berita') {
      const requestedStatus = req.body.submit_status || (Array.isArray(req.body.status) ? req.body.status[req.body.status.length - 1] : '');
      if (['published', 'draft'].includes(requestedStatus)) payload.status = requestedStatus;
    }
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
    if (req.params.type === 'berita') {
      const commentIds = await db('news_comments').where({ article_id: req.params.id }).whereNull('deleted_at').pluck('id');
      if (commentIds.length) await deleteNewsCommentThreads(commentIds.map(Number));
    }
    const deleted = await db('content_items').where({ id: req.params.id, kind: req.params.type }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    flash(req, deleted ? `${req.resource.singular} dipindahkan ke Sampah.` : 'Konten tidak ditemukan.'); res.redirect(`/admin/${req.params.type}`);
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  const tooLarge = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE';
  const message = tooLarge ? 'Ukuran gambar maksimal 2 MB.' : (error.message || 'Terjadi kesalahan pada server.');
  res.status(tooLarge ? 413 : (error.status || 500)).render('public', { page: 'error', pageTitle: 'Terjadi kesalahan', errorMessage: message, navPages: [], profile: null });
});

const port = Number(process.env.PORT || 3000);
initDb().then(() => app.listen(port, () => console.log(`Website Desa Panyingkiran berjalan di http://localhost:${port}`)))
  .catch(error => { console.error('Gagal menyiapkan database:', error); process.exit(1); });