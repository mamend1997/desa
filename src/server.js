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
  banners_hidden: { label: 'Spanduk Desa', singular: 'Spanduk', fields: [
    { key: 'title', label: 'Judul', required: true }, { key: 'subtitle', label: 'Subjudul', type: 'textarea' },
    { key: 'image', label: 'Gambar', type: 'image' }, { key: 'status', label: 'Status', type: 'select', options: ['active', 'inactive'] },
    { key: 'sort_order', label: 'Urutan', type: 'number' }
  ] },
  'profil-wilayah': { label: 'Profil Wilayah Desa', singular: 'Profil wilayah desa', singleton: true, fields: [
    { key: 'banner_image', label: 'Banner besar Profil Wilayah Desa', type: 'image' },
    { key: 'district', label: 'Kecamatan', placeholder: 'Contoh: Ciamis' },
    { key: 'regency', label: 'Kabupaten', placeholder: 'Contoh: Ciamis' },
    { key: 'postal_code', label: 'Kode Pos', placeholder: 'Contoh: 46218' },
    { key: 'area_size', label: 'Luas Wilayah', placeholder: 'Contoh: 128.128.000' },
    { key: 'population', label: 'Populasi', placeholder: 'Contoh: 6.506 jiwa' },
    { key: 'territory_division', label: 'Pembagian Wilayah', type: 'textarea', placeholder: 'Contoh: 3 dusun, 9 RW, dan 36 RT' },
    { key: 'office_address', label: 'Kantor Desa', type: 'textarea' },
    { key: 'border_north', label: 'Batas Utara' }, { key: 'border_east', label: 'Batas Timur' },
    { key: 'border_south', label: 'Batas Selatan' }, { key: 'border_west', label: 'Batas Barat' },
    { key: 'coordinates', label: 'Titik Koordinat Lokasi Desa', placeholder: 'Contoh: -7.326, 108.356' },
    { key: 'map_embed', label: 'Peta Wilayah Desa (URL embed Google Maps)', placeholder: 'https://www.google.com/maps/embed?...' },
    { key: 'map_image', label: 'Peta wilayah desa (alternatif foto)', type: 'image' },
    { key: 'border_images', label: 'Foto batas wilayah desa (bisa pilih beberapa)', type: 'image-multiple' }
  ] },
  'profil-visimisi': { label: 'Visi dan Misi', singular: 'Visi dan Misi', singleton: true, fields: [
    { key: 'banner_image', label: 'Banner besar Visi dan Misi', type: 'image' },
    { key: 'vision', label: 'Visi', type: 'textarea' },
    { key: 'mission', label: 'Misi', type: 'mission-list' }
  ] },
  'profil-sejarah': { label: 'Sejarah Desa', singular: 'Sejarah desa', singleton: true, fields: [
    { key: 'history_banner', label: 'Banner besar Sejarah Desa', type: 'image' },
    { key: 'history', label: 'Deskripsi Sejarah', type: 'richtext' },
    { key: 'history_images', label: 'Foto Sejarah Desa (bisa pilih beberapa)', type: 'image-multiple' },
    { key: 'history_image', label: 'Foto Sejarah Utama', type: 'image' }
  ] },
  profil: { label: 'Profil Desa', singular: 'Profil desa', singleton: true, hidden: true, fields: [
    { key: 'title', label: 'Judul', required: true }, { key: 'history', label: 'Sejarah desa', type: 'textarea' },
    { key: 'vision', label: 'Visi', type: 'textarea' }, { key: 'mission', label: 'Misi', type: 'textarea' },
    { key: 'borders', label: 'Batas wilayah', type: 'textarea' }, { key: 'geography', label: 'Geografis', type: 'textarea' },
    { key: 'administration', label: 'Administrasi & wilayah (satu baris: label|isi)', type: 'textarea' },
    { key: 'map_embed', label: 'Peta Wilayah Desa (URL embed Google Maps)', placeholder: 'https://www.google.com/maps/embed?...' },
    { key: 'map_image', label: 'Peta wilayah desa (alternatif foto)', type: 'image' },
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
  pemerintah: { label: 'Aparatur Desa', singular: 'Aparatur', fields: [
    { key: 'title', label: 'Nama', required: true }, { key: 'position', label: 'Jabatan', required: true },
    { key: 'image', label: 'Foto', type: 'image' }, { key: 'sort_order', label: 'Urutan tampil', type: 'number' }
  ] },
  sotk: { label: 'SOTK', singular: 'SOTK', singleton: true, fields: [
    { key: 'sotk_image', label: 'Foto Struktur Organisasi dan Tata Kerja', type: 'image', required: true }
  ] },
  berita: { label: 'Berita dan Artikel', singular: 'Berita', fields: [
    { key: 'title', label: 'Judul', required: true },
    { key: 'category', label: 'Kategori', type: 'category' },
    { key: 'content', label: 'Isi berita', type: 'richtext', required: true }, { key: 'image', label: 'Gambar utama', type: 'image' },
    { key: 'author', label: 'Penulis / PPID' }, { key: 'published_at', label: 'Tanggal terbit', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', options: ['draft', 'published'] }
  ] },
  halaman_hidden: { label: 'Halaman & Navigasi', singular: 'Halaman', fields: [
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
    { key: 'excerpt', label: 'Ringkasan', type: 'textarea' }, { key: 'content', label: 'Deskripsi', type: 'richtext' },
    { key: 'coordinates', label: 'Titik koordinat Maps (lintang, bujur)', placeholder: '-7.326, 108.356' },
    { key: 'image', label: 'Foto (bisa pilih beberapa foto)', type: 'image-multiple' }
  ] },
  wisata: { label: 'Wisata Desa', singular: 'Destinasi', fields: [
    { key: 'title', label: 'Nama wisata', required: true }, { key: 'category', label: 'Kategori' },
    { key: 'banner_image', label: 'Foto banner wisata utama', type: 'image' },
    { key: 'content', label: 'Deskripsi', type: 'richtext' }, { key: 'location', label: 'Lokasi' },
    { key: 'coordinates', label: 'Koordinat' }, { key: 'facilities', label: 'Fasilitas', type: 'textarea', editor: 'facility-list' },
    { key: 'image', label: 'Foto pendukung wisata (pilih beberapa foto)', type: 'image-multiple' }
  ] },
  galeri: { label: 'Galeri Foto', singular: 'Album foto', fields: [
    { key: 'title', label: 'Judul album', required: true }, { key: 'category', label: 'Kategori' },
    { key: 'caption', label: 'Keterangan', type: 'textarea' },
    { key: 'upload_date', label: 'Tanggal upload', type: 'date' },
    { key: 'image', label: 'Foto (bisa pilih beberapa)', type: 'image-multiple' }
  ] },
  umkm: { label: 'Produk UMKM Desa', singular: 'Produk UMKM', fields: [
    { key: 'title', label: 'Nama produk / usaha', required: true },
    { key: 'category', label: 'Kategori', type: 'umkm-category' }, { key: 'price', label: 'Harga (Rp)', type: 'text' },
    { key: 'address', label: 'Alamat usaha', type: 'textarea' }, { key: 'coordinates', label: 'Titik koordinat Maps (lintang, bujur)', placeholder: '-7.326, 108.356' },
    { key: 'content', label: 'Deskripsi', type: 'richtext' }, { key: 'banner_image', label: 'Foto banner produk utama', type: 'image' },
    { key: 'image', label: 'Foto produk lainnya (pilih beberapa foto)', type: 'image-multiple' },
    { key: 'whatsapp', label: 'Nomor WhatsApp penjual' }
  ] },
  apb: { label: 'Pengelolaan APB Desa', singular: 'Pos anggaran', fields: [
    { key: 'title', label: 'Nama pos', required: true }, { key: 'year', label: 'Tahun anggaran', type: 'number', required: true },
    { key: 'category', label: 'Kelompok', type: 'select', options: ['Pendapatan', 'Belanja', 'Pembiayaan'] },
    { key: 'budget', label: 'Anggaran (Rp)', type: 'number' }, { key: 'realization', label: 'Realisasi (Rp)', type: 'number' },
    { key: 'status', label: 'Status', type: 'select', options: ['published', 'draft'] },
    { key: 'sort_order', label: 'Urutan tampil (angka lebih kecil tampil lebih dahulu)', type: 'number' }
  ] },
  pembangunan: { label: 'Pembangunan', singular: 'Pembangunan', fields: [
    { key: 'title', label: 'Nama kegiatan', required: true },
    { key: 'banner_image', label: 'Banner pembangunan', type: 'image' },
    { key: 'address', label: 'Alamat', type: 'textarea' },
    { key: 'fund_source', label: 'Sumber dana' },
    { key: 'budget', label: 'Anggaran (Rp)', type: 'number' },
    { key: 'volume', label: 'Volume' },
    { key: 'executor', label: 'Pelaksana' },
    { key: 'year', label: 'Tahun', type: 'number', required: true },
    { key: 'progress', label: 'Progres (%)', type: 'number' },
    { key: 'description', label: 'Keterangan', type: 'richtext' },
    { key: 'coordinates', label: 'Koordinat Maps (lintang, bujur)' },
    { key: 'image', label: 'Foto pendukung (bisa pilih beberapa)', type: 'image-multiple' }
  ] },
  listing: { label: 'Peta & Lokasi Penting', singular: 'Lokasi', fields: [
    { key: 'title', label: 'Nama lokasi', required: true },
    { key: 'category', label: 'Kategori', type: 'select', options: ['Pemerintahan', 'Pendidikan', 'Kesehatan', 'Tempat ibadah', 'Ekonomi / UMKM', 'Wisata', 'Fasilitas Umum'] },
    { key: 'address', label: 'Alamat', type: 'textarea' }, { key: 'coordinates', label: 'Koordinat (lintang, bujur)' },
    { key: 'description', label: 'Deskripsi', type: 'textarea' }, { key: 'contact', label: 'Kontak' },
    { key: 'image', label: 'Foto lokasi (maksimal 10)', type: 'image-multiple' }
  ] },
  infografis: { label: 'Infografis Desa', singular: 'Infografis', hidden: true, fields: [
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
const homepageWidgetDefaults = [
  { label: 'Peta Desa', href: '/listing', icon: 'fa-map-marked-alt', enabled: true, sort_order: 10 },
  { label: 'Profil Desa', href: '/profil', icon: 'fa-landmark', enabled: true, sort_order: 20 },
  { label: 'Informasi Publik', href: '/halaman/ppid', icon: 'fa-file-alt', enabled: true, sort_order: 30 },
  { label: 'Lapak Warga', href: '/belanja', icon: 'fa-store', enabled: true, sort_order: 40 },
  { label: 'Arsip Berita', href: '/berita', icon: 'fa-newspaper', enabled: true, sort_order: 50 },
  { label: 'Album Galeri', href: '/galeri', icon: 'fa-images', enabled: true, sort_order: 60 },
  { label: 'Pengaduan', href: '/pengaduan', icon: 'fa-bullhorn', enabled: true, sort_order: 70 },
  { label: 'APB Desa', href: '/infografis/apbdes', icon: 'fa-chart-bar', enabled: true, sort_order: 80 },
  { label: 'Status IDM', href: '/infografis/indeks-desa', icon: 'fa-chart-line', enabled: true, sort_order: 90 }
];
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
const headerMenuDefaults = [
  { key: 'home', label: 'Beranda', enabled: true, sort_order: 10, submenus: [] },
  { key: 'profile', label: 'Profil Desa', enabled: true, sort_order: 20, submenus: [
    { label: 'Profil Wilayah Desa', href: '/profil/wilayah' }, { label: 'Sejarah Desa', href: '/profil/sejarah' },
    { label: 'Galeri Foto', href: '/galeri' }, { label: 'Peta Desa', href: '/listing' }
  ] },
  { key: 'government', label: 'Pemerintahan Desa', enabled: true, sort_order: 30, submenus: [
    { label: 'Visi dan Misi', href: '/profil/visi-misi' }, { label: 'Aparatur Desa', href: '/pemerintah' }, { label: 'SOTK', href: '/sotk' }
  ] },
  { key: 'data', label: 'Data Desa', enabled: true, sort_order: 40, submenus: [
    { label: 'Kependudukan', href: '/infografis/penduduk' }, { label: 'Pengelolaan APB Desa', href: '/infografis/apbdes' },
    { label: 'Stunting', href: '/infografis/stunting' }, { label: 'Bansos', href: '/infografis/bansos' },
    { label: 'Indeks Desa', href: '/infografis/indeks-desa' }, { label: 'SDGs', href: '/infografis/sdgs' },
    { label: 'Pembangunan', href: '/pembangunan' }
  ] },
  { key: 'regulations', label: 'Regulasi', enabled: true, sort_order: 50, submenus: [
    { label: 'Produk Hukum', href: '/halaman/produk-hukum' }, { label: 'Informasi Publik', href: '/halaman/ppid' }
  ] },
  { key: 'services', label: 'Layanan', enabled: true, sort_order: 60, submenus: [
    { label: 'Berita dan Artikel', href: '/berita' }, { label: 'Wisata Desa', href: '/wisata' },
    { label: 'Lapak Warga', href: '/belanja' }, { label: 'Pengaduan', href: '/pengaduan' }
  ] }
];
const defaultUmkmCategories = ['Barang & Jasa', 'Elektronik & Gadget', 'Kelautan', 'Kendaraan', 'Keperluan Pribadi', 'Makanan & Minuman', 'Pertanian', 'Peternakan', 'Properti', 'Rumah Tangga', 'Sembako'];
const colorThemes = [
  { key: 'default', name: 'Default', color: '#267f69' }, { key: 'blue-gray', name: 'Blue gray', color: '#666b80' },
  { key: 'brown', name: 'Brown', color: '#704c40' }, { key: 'tomato', name: 'Tomato', color: '#f15c13' },
  { key: 'deep-orange', name: 'Deep orange', color: '#ff8a00' }, { key: 'bright-orange', name: 'Bright orange', color: '#ffad09' },
  { key: 'yellow', name: 'Yellow', color: '#d9d132' }, { key: 'bright-green', name: 'Bright green', color: '#63d42d' },
  { key: 'green', name: 'Green', color: '#16d66a' }, { key: 'light-blue', name: 'Light blue', color: '#00b3eb' },
  { key: 'sky-blue', name: 'Sky blue', color: '#1499f8' }, { key: 'pale-blue', name: 'Pale blue', color: '#5879bd' },
  { key: 'bright-blue', name: 'Bright blue', color: '#1266ff' }, { key: 'deep-blue', name: 'Deep blue', color: '#2533c6' },
  { key: 'pale-indigo', name: 'Pale indigo', color: '#515f99' }, { key: 'purple', name: 'Purple', color: '#5524be' },
  { key: 'pale-purple', name: 'Pale purple', color: '#524c9c' }, { key: 'violet', name: 'Violet', color: '#7c2ce0' },
  { key: 'pale-violet', name: 'Pale violet', color: '#6d32b4' }, { key: 'dark-pink', name: 'Dark pink', color: '#9232ac' },
  { key: 'bright-pink', name: 'Bright pink', color: '#c121e0' }, { key: 'pink', name: 'Pink', color: '#e716d1' },
  { key: 'magenta', name: 'Magenta', color: '#ec1473' }, { key: 'bright-red', name: 'Bright red', color: '#ed1157' },
  { key: 'pale-red', name: 'Pale red', color: '#ca1f52' }, { key: 'deep-red', name: 'Deep red', color: '#ca1b24' },
  { key: 'red', name: 'Red', color: '#ef1414' }
];

function slugify(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);
}

function safeData(row) {
  try { return JSON.parse(row.payload || '{}'); } catch { return {}; }
}

const richTextSanitizeOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'span', 'font'],
  allowedAttributes: { a: ['href', 'title', 'target', 'rel'], img: ['src', 'alt', 'title'], span: ['style'], font: ['face', 'style'] },
  allowedStyles: {
    span: {
      'font-family': [/^(Arimo|Arial|Georgia|Times New Roman|Merriweather)$/],
      'font-size': [/^(8|9|10|11|12|14|16|18|20|24|28|32|36)px$/]
    },
    font: {
      'font-family': [/^(Arimo|Arial|Georgia|Times New Roman|Merriweather)$/],
      'font-size': [/^(8|9|10|11|12|14|16|18|20|24|28|32|36)px$/]
    }
  }
};
const richTextFieldsByKind = { pembangunan: ['description'], wisata: ['content'], umkm: ['content'] };
function sanitizeResourceRichText(kind, item) {
  for (const key of richTextFieldsByKind[kind] || []) {
    item[key] = sanitizeHtml(String(item[key] || ''), richTextSanitizeOptions);
  }
  return item;
}

function profileAdministrationData(profile) {
  const legacyRows = new Map(String(profile.administration || '').split(/\r?\n/).filter(Boolean).map(line => {
    const [label, ...value] = line.split('|');
    return [String(label || '').trim(), value.join('|').trim()];
  }));
  const location = legacyRows.get('Kecamatan / Kabupaten') || '';
  const district = location.match(/Kecamatan\s+([^,|]+)/i)?.[1]?.trim() || location.split(',')[0]?.trim();
  const regency = location.match(/Kabupaten\s+([^,|]+)/i)?.[1]?.trim() || location.split(',')[1]?.trim();
  return {
    ...profile,
    district: profile.district || district || '',
    regency: profile.regency || regency || '',
    postal_code: profile.postal_code || legacyRows.get('Kode Pos') || '',
    area_size: profile.area_size || legacyRows.get('Luas Wilayah') || '',
    population: profile.population || legacyRows.get('Populasi') || '',
    territory_division: profile.territory_division || legacyRows.get('Pembagian Wilayah') || '',
    office_address: profile.office_address || legacyRows.get('Kantor Desa') || ''
  };
}

async function getSiteUiSettings() {
  const rows = await db('app_settings').whereIn('setting_key', ['theme_color', 'header_menu']).select('setting_key', 'setting_value');
  const settings = Object.fromEntries(rows.map(row => [row.setting_key, row.setting_value]));
  const themeColor = /^#[0-9a-f]{6}$/i.test(settings.theme_color || '') ? settings.theme_color : '#267f69';
  let savedMenus = [];
  try { savedMenus = JSON.parse(settings.header_menu || '[]'); } catch { savedMenus = []; }
  const headerMenus = headerMenuDefaults.map(defaultMenu => {
    const saved = Array.isArray(savedMenus) ? savedMenus.find(menu => menu.key === defaultMenu.key) : null;
    const parsedOrder = Number(saved?.sort_order);
    const savedSubmenus = Array.isArray(saved?.submenus)
      ? saved.submenus.map(item => ({ label: String(item?.label || '').trim().slice(0, 60), href: String(item?.href || '').trim().slice(0, 300) })).filter(item => item.label && item.href)
      : [];
    const submenus = savedSubmenus.length ? savedSubmenus : defaultMenu.submenus;
    return {
      ...defaultMenu,
      label: String(saved?.label || defaultMenu.label).trim().slice(0, 40) || defaultMenu.label,
      enabled: saved?.enabled === undefined ? defaultMenu.enabled : Boolean(saved.enabled),
      sort_order: Number.isFinite(parsedOrder) && parsedOrder >= 0 ? Math.min(999, parsedOrder) : defaultMenu.sort_order,
      submenus
    };
  }).sort((first, second) => first.sort_order - second.sort_order);
  return { themeColor, headerMenus };
}

async function saveSiteSetting(settingKey, settingValue) {
  await db('app_settings').insert({ setting_key: settingKey, setting_value: settingValue, updated_at: db.fn.now() })
    .onConflict('setting_key').merge({ setting_value: settingValue, updated_at: db.fn.now() });
}

async function getItems(kind, { published = false, limit } = {}) {
  let query = db('content_items').where({ kind }).whereNull('deleted_at').orderBy('sort_order', 'asc').orderBy('id', 'desc');
  if (published) query = query.whereIn('status', ['published', 'active', '']);
  if (limit) query = query.limit(limit);
  return (await query).map(row => {
    const item = { ...row, ...safeData(row) };
    return sanitizeResourceRichText(kind, kind === 'profil' ? profileAdministrationData(item) : item);
  });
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
  if (!await db.schema.hasTable('app_settings')) {
    await db.schema.createTable('app_settings', table => {
      table.string('setting_key', 80).primary(); table.text('setting_value').notNullable();
      table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  await db('app_settings').insert([
    { setting_key: 'theme_color', setting_value: '#267f69' },
    { setting_key: 'header_menu', setting_value: JSON.stringify(headerMenuDefaults) }
  ]).onConflict('setting_key').ignore();
  if (!await db.schema.hasColumn('content_items', 'deleted_at')) {
    await db.schema.alterTable('content_items', table => table.timestamp('deleted_at').nullable());
  }
  if (!await db.schema.hasTable('page_banners')) {
    await db.schema.createTable('page_banners', table => {
      table.string('category', 40).primary(); table.string('file_path', 255).nullable();
      table.string('video_url', 500).nullable(); table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  if (!await db.schema.hasColumn('page_banners', 'banner_images')) {
    await db.schema.alterTable('page_banners', table => table.text('banner_images').nullable());
  }
  if (!await db.schema.hasTable('homepage_widgets')) {
    await db.schema.createTable('homepage_widgets', table => {
      table.increments('id').primary(); table.string('label', 100).notNullable(); table.string('href', 255).notNullable();
      table.string('icon', 60).notNullable().defaultTo('fa-link'); table.boolean('enabled').notNullable().defaultTo(true);
      table.integer('sort_order').notNullable().defaultTo(0); table.timestamp('updated_at').defaultTo(db.fn.now());
    });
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
  if (!await db.schema.hasTable('umkm_categories')) {
    await db.schema.createTable('umkm_categories', table => {
      table.increments('id').primary(); table.string('name', 100).notNullable().unique();
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
    });
  }
  if (!await db.schema.hasTable('resource_categories')) {
    await db.schema.createTable('resource_categories', table => {
      table.increments('id').primary(); table.string('resource_type', 30).notNullable(); table.string('name', 100).notNullable();
      table.unique(['resource_type', 'name']); table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
    });
  }
  const existingUmkmRows = await db('content_items').where({ kind: 'umkm' }).whereNull('deleted_at').select('payload');
  const umkmCategoryNames = [...new Set([...defaultUmkmCategories, ...existingUmkmRows.map(row => safeData(row).category).filter(Boolean).map(name => String(name).trim())])];
  await db('umkm_categories').insert(umkmCategoryNames.map(name => ({ name }))).onConflict('name').ignore();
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
  const widgetCount = await db('homepage_widgets').count({ total: '*' }).first();
  if (!Number(widgetCount.total)) await db('homepage_widgets').insert(homepageWidgetDefaults);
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
  if (!await db.schema.hasTable('public_documents')) {
    await db.schema.createTable('public_documents', table => {
      table.increments('id').primary(); table.string('category', 30).notNullable().index();
      table.string('title', 255).notNullable(); table.string('type', 100).notNullable();
      table.string('year', 4).notNullable(); table.string('file_name', 255).notNullable();
      table.string('file_path', 255).notNullable(); table.string('mime_type', 120).notNullable();
      table.integer('file_size').notNullable().defaultTo(0); table.timestamp('created_at').defaultTo(db.fn.now());
      table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
    });
  }
  if (!await db('admins').first()) {
    await db('admins').insert({ username: process.env.ADMIN_USERNAME || 'admin', password_hash: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'barowa123', 12) });
  }
  const pembangunanRows = await db('content_items').where({ kind: 'pembangunan' }).whereNull('deleted_at');
  for (const row of pembangunanRows) {
    if (!row.slug) {
      const payload = safeData(row);
      const title = payload.title || row.title || 'Pembangunan';
      let slug = slugify(title) || 'pembangunan';
      let suffix = 2;
      while (await db('content_items').where({ kind: 'pembangunan', slug }).whereNot({ id: row.id }).whereNull('deleted_at').first()) slug = `${slugify(title)}-${suffix++}`;
      await db('content_items').where({ id: row.id }).update({ slug, updated_at: db.fn.now() });
    }
  }
  const { seed, migrateVillageName, migrateProfileData } = require('./seed');
  await seed(db);
  const managedCategoryRows = await db('content_items').whereIn('kind', ['potensi', 'wisata']).whereNull('deleted_at').select('kind', 'payload');
  const managedCategories = [...new Set(managedCategoryRows.map(row => ({ resource_type: row.kind, name: String(safeData(row).category || '').trim() })).filter(item => item.name))];
  if (managedCategories.length) await db('resource_categories').insert(managedCategories).onConflict(['resource_type', 'name']).ignore();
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
    fontSrc: ["'self'", 'https://fonts.gstatic.com'], frameSrc: ['https://www.youtube-nocookie.com', 'https://player.vimeo.com'], imgSrc: ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org', 'https://*.basemaps.cartocdn.com'], objectSrc: ["'none'"], upgradeInsecureRequests: null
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
  try {
    const uiSettings = await getSiteUiSettings();
    res.locals.themeColor = uiSettings.themeColor;
    res.locals.headerMenus = uiSettings.headerMenus;
  } catch (error) { return next(error); }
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
  upload.fields([{ name: 'image', maxCount: 18 }, { name: 'banner_image', maxCount: 1 }, { name: 'history_banner', maxCount: 1 }, { name: 'map_image', maxCount: 1 }, { name: 'sotk_image', maxCount: 1 }, { name: 'banner_images', maxCount: 5 }, { name: 'border_images', maxCount: 18 }, { name: 'history_images', maxCount: 18 }, { name: 'history_image', maxCount: 1 }, { name: 'sdg_icons', maxCount: 18 }]),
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
      const previewContent = sanitizeHtml(String(item.content || item.subtitle || item.history || item.description || item.caption || ''), richTextSanitizeOptions);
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
    page, pageTitle: 'Desa Panyingkiran', profile: res.locals.profile || null, navPages: res.locals.navPages || [], themeColor: res.locals.themeColor || '#267f69', headerMenus: res.locals.headerMenus || headerMenuDefaults, banners: [], greeting: null, news: [], potentials: [],
    tourism: [], products: [], budget: [], people: [], population: null, collection: null, items: [],
    selectedCategory: '', item: null, related: [], infographicTabs: [], infographicYearOptions: [], infographic: null, chartData: null,
    searchTerm: '', searchResults: [], homeSections: [], homeWidgets: [], homeBannerImages: [], submittedReference: null, formError: null,
    formValues: null, checkedReference: '', checkedComplaint: null, checkError: null, errorMessage: '', ...locals
  };
}
function renderPublic(res, page, locals = {}) {
  return res.render('public', publicPageLocals(res, page, locals));
}
function viewData(row) {
  if (!row) return null;
  const item = { ...row, ...safeData(row) };
  return sanitizeResourceRichText(row.kind, row.kind === 'profil' ? profileAdministrationData(item) : item);
}
async function getPageBanner(category) {
  return db('page_banners').where({ category }).first();
}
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
    const [banners, greeting, news, potentials, tourism, products, budget, people, infographics, homeSections, homeBanner] = await Promise.all([
      getItems('banners', { published: true }), getItems('sambutan', { limit: 1 }),
      getItems('berita', { published: true }), getItems('potensi', { published: true }),
      getItems('wisata', { published: true }), getItems('umkm', { published: true }),
      getItems('apb', { published: true }),
      getItems('pemerintah', { published: true }), getItems('infografis', { published: true }), getHomepageSections(), getPageBanner('home')
    ]);
    const currentYear = new Date().getFullYear();
    const sectionLimit = key => Number(homeSections.find(section => section.section_key === key)?.item_limit || 0);
    const limitItems = (items, key) => sectionLimit(key) > 0 ? items.slice(0, sectionLimit(key)) : items;
    const yearBudget = limitItems(budget.filter(item => Number(item.year) === currentYear), 'budget');
    renderPublic(res, 'home', { banners, greeting: greeting[0], news: limitItems(sortByPublishedAt(news), 'news'), potentials: limitItems(potentials, 'destinations'),
      tourism: limitItems(tourism, 'destinations'), products: limitItems(products, 'marketplace'), budget: yearBudget, people: limitItems(people, 'officials'),
      population: infographics.find(item => item.category === 'Penduduk') || null, homeSections, homeWidgets: await getHomepageWidgets(), homeBanner,
      homeBannerImages: (() => { try { return Array.isArray(homeBanner?.banner_images) ? homeBanner.banner_images : JSON.parse(homeBanner?.banner_images || '[]'); } catch (_error) { return []; } })(),
      homeBannerEmbed: bannerVideoInfo(homeBanner?.video_url).embed, homeBannerType: bannerVideoInfo(homeBanner?.video_url).type });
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
  try { renderPublic(res, 'profil', { profile: (await getItems('profil'))[0], profilSection: 'visi-misi', pageTitle: 'Visi dan Misi', pageBanner: await getPageBanner('visimisi') }); } catch (error) { next(error); }
});
app.get('/pemerintah', async (_req, res, next) => {
  try { renderPublic(res, 'pemerintah', { people: await getItems('pemerintah'), pageBanner: await getPageBanner('pemerintah') }); } catch (error) { next(error); }
});
app.get('/sotk', async (_req, res, next) => {
  try {
    const sotk = (await getItems('sotk'))[0] || null;
    const sotkBanner = await getPageBanner('sotk');
    const banner = sotkBanner?.file_path || '/theme/images/backgrounds/inner-banner-team-bg.jpg';
    renderPublic(res, 'sotk', { sotk, banner, pageTitle: 'SOTK Desa Panyingkiran' });
  } catch (error) { next(error); }
});

const publicCollections = {
  pembangunan: { kind: 'pembangunan', title: 'Pembangunan Desa', url: '/pembangunan' },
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
      const bannerCategoryMap = { umkm: 'umkm', belanja: 'umkm', pembangunan: 'pembangunan', berita: 'berita', wisata: 'wisata', galeri: 'galeri', potensi: 'potensi' };
      const pageBanner = await getPageBanner(bannerCategoryMap[route] || route);
      renderPublic(res, 'collection', { pageTitle: collection.title, collection, items: filtered, selectedCategory: req.query.kategori || '', pageBanner });
    } catch (error) { next(error); }
  });
}
const infographicIcons = { Penduduk: 'fa-users', APBDes: 'fa-money-bill-wave', Stunting: 'fa-chart-bar', Bansos: 'fa-box-open', 'Indeks Desa': 'fa-chart-line', SDGs: 'fa-list-ol' };
const infographicRouteByCategory = { Penduduk: 'penduduk', APBDes: 'apbdes', Stunting: 'stunting', Bansos: 'bansos', 'Indeks Desa': 'indeks-desa', SDGs: 'sdgs' };
const infographicCategoryByRoute = Object.fromEntries(Object.entries(infographicRouteByCategory).map(([category, route]) => [route, category]));
const infographicAdminSections = {
  kependudukan: { label: 'Kependudukan', category: 'Penduduk', metrics: ['Total penduduk', 'Kepala keluarga', 'Laki-laki', 'Perempuan'] },
  stunting: { label: 'Stunting', category: 'Stunting', metrics: ['Keluarga sasaran', 'Berisiko', 'Baduta', 'Balita', 'Pasangan usia subur', 'PUS hamil'] },
  bansos: { label: 'Bansos', category: 'Bansos', metrics: ['Bantuan pangan', 'PKH', 'BLT', 'BPNT'] },
  'indeks-desa': { label: 'Indeks Desa', category: 'Indeks Desa', metrics: ['Nilai indeks', 'Status'] },
  sdgs: { label: 'SDGs', category: 'SDGs', metrics: ['Skor SDGs', 'Tujuan SDGs', 'Desa'] }
};
function makeInfographicAdminItem(item, section) {
  const summary = new Map(String(item.summary || '').split(/\r?\n/).filter(Boolean).map(line => {
    const [label, ...value] = line.split('|');
    return [String(label || '').trim().toLowerCase(), value.join('|').trim()];
  }));
  const chart = new Map(String(item.chart_labels || '').split(/\r?\n/).map((label, index) => [label.trim().toLowerCase(), String(item.chart_values || '').split(/\r?\n/)[index] || '']));
  const aliases = {
    'total penduduk': item.population_total,
    'kepala keluarga': item.population_households,
    'laki-laki': item.population_male,
    perempuan: item.population_female,
    'nilai indeks': item.idm_score,
    status: item.idm_status,
    'skor sdgs': summary.get('skor sdgs'),
    'tujuan sdgs': summary.get('tujuan sdgs'),
    desa: summary.get('desa')
  };
  return { ...item, adminMetrics: section.metrics.map(label => {
    const key = label.toLowerCase();
    return aliases[key] !== undefined && aliases[key] !== '' ? aliases[key] : chart.get(key) || summary.get(key) || '-';
  }) };
}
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
async function showInfographic(slug, res, next, requestedYear = '') {
  try {
    const items = await getItems('infografis', { published: true });
    const requestedCategory = infographicCategoryByRoute[slug];
    const categoryItems = requestedCategory
      ? items.filter(item => item.category === requestedCategory).sort((first, second) => Number(second.year || 0) - Number(first.year || 0))
      : [];
    const yearSelectedItem = categoryItems.find(item => String(item.year) === String(requestedYear));
    const selectedItem = yearSelectedItem || categoryItems[0] || items.find(item => item.slug === slug) || items[0];
    if (!selectedItem) return res.status(404).render('public', { page: 'not-found', pageTitle: 'Infografis tidak tersedia', navPages: [] });
    const selected = { ...selectedItem, slug: infographicRouteByCategory[selectedItem.category] || selectedItem.slug };
    const latestByCategory = new Map();
    items.forEach(item => {
      const current = latestByCategory.get(item.category);
      if (!current || Number(item.year || 0) > Number(current.year || 0)) latestByCategory.set(item.category, item);
    });
    const infographicTabs = [...latestByCategory.values()].map(item => ({ ...item, slug: infographicRouteByCategory[item.category] || item.slug, icon: infographicIcons[item.category] || 'fa-chart-pie' }));
    const infographicYearOptions = ['Stunting', 'Bansos'].includes(selected.category) ? categoryItems.map(item => String(item.year)).filter(Boolean) : [];
    const apbItems = selected.category === 'APBDes'
      ? await getItems('apb', { published: true }).then(rows => rows.filter(item => Number(item.year) === Number(selected.year)))
      : [];
    renderPublic(res, 'infografis', { pageTitle: `${selected.category} Desa Panyingkiran`, infographic: selected, infographicTabs, infographicYearOptions, chartData: makeChartData(selected), populationData: makePopulationData(selected), budget: apbItems });
  } catch (error) { next(error); }
}
app.get('/infografis', (_req, res, next) => showInfographic(null, res, next));
app.get('/infografis/:slug', (req, res, next) => showInfographic(req.params.slug, res, next, req.query.tahun));

app.get('/admin/data/:section', requireAdmin, async (req, res, next) => {
  try {
    const section = infographicAdminSections[req.params.section];
    if (!section) return res.status(404).send('Menu Data Desa tidak ditemukan.');
    const items = (await getItems('infografis')).filter(item => item.category === section.category)
      .sort((first, second) => Number(second.year || 0) - Number(first.year || 0))
      .map(item => makeInfographicAdminItem(item, section));
    res.render('admin', { page: 'data-list', pageTitle: section.label, dataCategory: section.category, dataSection: req.params.section, dataMetrics: section.metrics, items });
  } catch (error) { next(error); }
});
const annualMetricLabels = {
  stunting: ['Keluarga sasaran', 'Berisiko', 'Baduta', 'Balita', 'Pasangan usia subur', 'PUS hamil'],
  bansos: ['Bantuan pangan', 'PKH', 'BLT', 'BPNT']
};
function renderAnnualDataEditor(res, sectionKey, item = null) {
  const section = infographicAdminSections[sectionKey];
  const year = String(item?.year || new Date().getFullYear());
  const metricValues = item ? makeInfographicAdminItem(item, section).adminMetrics : section.metrics.map(() => '0');
  const currentYear = new Date().getFullYear();
  const firstYear = currentYear - 16;
  const lastYear = Math.max(2040, currentYear + 2);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => String(lastYear - index));
  if (!years.includes(year)) years.unshift(year);
  return res.render('admin', {
    page: 'data-editor', pageTitle: `${item ? 'Edit' : 'Tambah'} ${section.label}`,
    resourceType: 'infografis', dataSection: sectionKey, dataCategory: section.category, dataMetrics: section.metrics,
    dataMetrics: annualMetricLabels[sectionKey], metricValues, year, years, item
  });
}
app.get('/admin/data/:section/new', requireAdmin, (req, res) => {
  if (!['stunting', 'bansos'].includes(req.params.section)) return res.status(404).send('Form tahunan tidak tersedia.');
  renderAnnualDataEditor(res, req.params.section);
});
app.get('/admin/data/:section/:id/edit', requireAdmin, async (req, res, next) => {
  try {
    if (!['stunting', 'bansos'].includes(req.params.section)) return res.status(404).send('Form tahunan tidak tersedia.');
    const row = await db('content_items').where({ id: req.params.id, kind: 'infografis' }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Data tahunan tidak ditemukan.');
    const item = viewData(row);
    if (item.category !== infographicAdminSections[req.params.section].category) return res.status(404).send('Data tahunan tidak ditemukan.');
    renderAnnualDataEditor(res, req.params.section, item);
  } catch (error) { next(error); }
});
async function saveAnnualData(req, res, next, editingId = null) {
  try {
    const section = infographicAdminSections[req.params.section];
    if (!section || !annualMetricLabels[req.params.section]) return res.status(404).send('Kategori tahunan tidak valid.');
    const year = String(req.body.year || '').trim();
    if (!/^\d{4}$/.test(year)) return res.status(422).send('Tahun data tidak valid.');
    const values = annualMetricLabels[req.params.section].map((_, index) => String(req.body[`metric_${index}`] || '').trim());
    if (values.some(value => !/^\d+$/.test(value))) return res.status(422).send('Nilai indikator harus berupa angka bulat.');
    const existing = editingId ? await db('content_items').where({ id: editingId, kind: 'infografis' }).whereNull('deleted_at').first() : null;
    if (editingId && !existing) return res.status(404).send('Data tahunan tidak ditemukan.');
    const conflictRows = await getItems('infografis');
    const duplicate = conflictRows.find(item => item.category === section.category && String(item.year) === year && Number(item.id) !== Number(editingId || 0));
    if (duplicate) {
      flash(req, `Data ${section.label} tahun ${year} sudah tersedia.`);
      return res.redirect(`/admin/data/${req.params.section}/${duplicate.id}/edit`);
    }
    const labels = annualMetricLabels[req.params.section];
    const unit = req.params.section === 'stunting' ? ['keluarga', 'keluarga', 'anak', 'anak', 'pasangan', 'orang'] : labels.map(() => 'keluarga');
    const summary = labels.map((label, index) => `${label}|${values[index]} ${unit[index]}`).join('\n');
    const title = req.params.section === 'stunting' ? `Data Stunting Desa Tahun ${year}` : `Data Bansos Desa Tahun ${year}`;
    const oldPayload = existing ? safeData(existing) : {};
    const payload = {
      ...oldPayload, title, slug: slugify(`${req.params.section}-${year}`), category: section.category, year, status: 'published',
      summary, chart_type: 'bar', chart_labels: labels.join('\n'), chart_values: values.join('\n'), chart_values_secondary: ''
    };
    if (existing) await db('content_items').where({ id: existing.id }).update({ title, slug: payload.slug, payload: JSON.stringify(payload), status: 'published', updated_at: db.fn.now() });
    else await db('content_items').insert({ kind: 'infografis', title, slug: payload.slug, payload: JSON.stringify(payload), status: 'published', sort_order: 0, updated_at: db.fn.now() });
    flash(req, `Data ${section.label} tahun ${year} berhasil disimpan.`);
    res.redirect(`/admin/data/${req.params.section}`);
  } catch (error) { next(error); }
}
app.post('/admin/data/:section/new', requireAdmin, verifyCsrf, (req, res, next) => saveAnnualData(req, res, next));
app.post('/admin/data/:section/:id/edit', requireAdmin, verifyCsrf, (req, res, next) => saveAnnualData(req, res, next, Number(req.params.id)));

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

for (const type of ['berita', 'wisata', 'pembangunan']) {
  app.get(`/${type}/:slug`, async (req, res, next) => {
    try {
      const items = await getItems(type, { published: true });
      const item = items.find(entry => entry.slug === req.params.slug);
      if (!item) return res.status(404).render('public', { page: 'not-found', pageTitle: 'Tidak ditemukan', navPages: [] });

      if (type === 'pembangunan') {
        const related = (await getItems('pembangunan', { published: true })).filter(entry => entry.id !== item.id).slice(0, 4);
        return renderPublic(res, 'pembangunan-detail', { item, related, pageTitle: item.title });
      }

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

      if (type === 'wisata') {
        const tourismItems = await getItems('wisata', { published: true });
        const relatedTourism = tourismItems.filter(entry => entry.id !== item.id).slice(0, 20);
        const tourismCategories = [...new Set(tourismItems.map(entry => String(entry.category || 'Wisata Desa').trim()).filter(Boolean))]
          .sort((first, second) => first.localeCompare(second, 'id'));
        const shareUrl = `${req.protocol}://${req.get('host')}/wisata/${encodeURIComponent(item.slug)}`;
        return renderPublic(res, 'detail', {
          item, relatedTourism, tourismCategories, archiveRecent: [], archivePopular: [], archiveRandom: [],
          newsCategories: tourismCategories, articleComments: [], articleViews: 0, commentNotice: '', commentError: '', shareUrl, pageTitle: item.title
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
    const publicDocuments = req.params.slug === 'produk-hukum'
      ? await db('public_documents').where({ category: 'produk-hukum' }).whereNull('deleted_at').orderBy('year', 'desc').orderBy('title', 'asc')
      : req.params.slug === 'ppid'
        ? await db('public_documents').where({ category: 'informasi-publik' }).whereNull('deleted_at').orderBy('year', 'desc').orderBy('title', 'asc')
        : [];
    const pageBannerCategory = req.params.slug === 'produk-hukum' ? 'produk-hukum' : req.params.slug === 'ppid' ? 'informasi-publik' : null;
    renderPublic(res, 'custom-page', { item, publicDocuments, pageTitle: item.title, pageBanner: pageBannerCategory ? await getPageBanner(pageBannerCategory) : null });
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

const pageBannerCategories = new Set(['umkm','galeri','visimisi','pemerintah','sotk','pembangunan','produk-hukum','informasi-publik','berita','wisata','potensi','home']);
app.post('/admin/:type/banner', requireAdmin, (req, res, next) => {
  if (req.params.type === 'beranda') return next('route');
  next();
}, upload.single('banner_image'), verifyCsrf, async (req, res, next) => {
  try {
    const categoryMap = { lapak: 'umkm', belanja: 'umkm', umkm: 'umkm', galeri: 'galeri', visimisi: 'visimisi', 'profil-visimisi': 'visimisi', pemerintah: 'pemerintah', sotk: 'sotk', pembangunan: 'pembangunan', 'produk-hukum': 'produk-hukum', 'informasi-publik': 'informasi-publik', berita: 'berita', wisata: 'wisata', potensi: 'potensi' };
    const categoryMapHome = { ...categoryMap, beranda: 'home' };
    const category = (categoryMapHome[req.params.type] || (req.params.type === 'beranda' ? 'home' : null));
    if (!category) return res.status(404).send('Banner untuk halaman ini tidak tersedia.');
    const existing = await getPageBanner(category);
    const submittedVideo = req.body.banner_video !== undefined ? String(req.body.banner_video || '').trim().slice(0, 500) : '';
    const values = { category, video_url: submittedVideo || existing?.video_url || null, updated_at: db.fn.now() };
    if (req.file) { await compressUploadedImages({ image: [req.file] }); values.file_path = `/uploads/${req.file.filename}`; }
    await db('page_banners').insert(values).onConflict('category').merge();
    flash(req, 'Banner halaman berhasil diperbarui.'); res.redirect(`/admin/${req.params.type}`);
  } catch (error) { next(error); }
});
app.post('/admin/beranda/banner', requireAdmin, upload.fields([{ name: 'banner_image', maxCount: 1 }, { name: 'banner_images', maxCount: 18 }]), verifyCsrf, async (req, res, next) => {
  try {
    const existing = await getPageBanner('home');
    const submittedVideo = String(req.body.banner_video || '').trim().slice(0, 500);
    const values = { category: 'home', video_url: submittedVideo || null, updated_at: db.fn.now() };
    const slideFiles = req.files?.banner_images || [];
    if (slideFiles.length) {
      await compressUploadedImages({ banner_images: slideFiles });
      const slidePaths = slideFiles.map(file => `/uploads/${file.filename}`);
      values.banner_images = JSON.stringify(slidePaths);
      values.file_path = slidePaths[0];
    } else if (req.files?.banner_image?.[0]) {
      await compressUploadedImages({ banner_image: req.files.banner_image });
      const file = req.files.banner_image[0];
      values.file_path = `/uploads/${file.filename}`;
      values.banner_images = JSON.stringify([values.file_path]);
    } else if (existing?.banner_images) {
      values.banner_images = existing.banner_images;
      values.file_path = existing.file_path;
    }
    await db('page_banners').insert(values).onConflict('category').merge();
    if (req.body.banner_video !== undefined) {
      const row = await db('content_items').where({ kind: 'profil' }).whereNull('deleted_at').first();
      if (row) {
        const payload = safeData(row); payload.banner_video = values.video_url || '';
        await db('content_items').where({ id: row.id }).update({ payload: JSON.stringify(payload), updated_at: db.fn.now() });
      }
    }
    flash(req, 'Banner beranda berhasil diperbarui.'); res.redirect('/admin/beranda');
  } catch (error) { next(error); }
});

app.post('/admin/pemerintah/banner', requireAdmin, upload.single('banner_image'), verifyCsrf, async (req, res, next) => {
  try {
    if (!req.file) return res.status(422).send('Pilih banner Aparatur Desa.');
    await compressUploadedImages({ image: [req.file] });
    const row = await db('content_items').where({ kind: 'profil' }).whereNull('deleted_at').first();
    const oldPayload = row ? safeData(row) : {};
    const banners = Array.isArray(oldPayload.banner_images) ? [...oldPayload.banner_images] : [];
    banners[4] = `/uploads/${req.file.filename}`;
    const merged = { ...oldPayload, banner_images: banners };
    if (row) await db('content_items').where({ id: row.id }).update({ payload: JSON.stringify(merged), updated_at: db.fn.now() });
    else await db('content_items').insert({ kind: 'profil', slug: 'profil-desa', title: 'Profil Desa Panyingkiran', payload: JSON.stringify(merged), status: 'published', updated_at: db.fn.now() });
    flash(req, 'Banner Aparatur Desa berhasil diperbarui.'); res.redirect('/admin/pemerintah');
  } catch (error) { next(error); }
});

const documentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.pdf', '.doc', '.docx'];
    if (!allowed.includes(ext)) {
      const error = new Error('File harus berupa PDF, DOC, atau DOCX.'); error.status = 400; return cb(error);
    }
    cb(null, true);
  }
});

function documentCategory(req) {
  return req.path.includes('produk-hukum') ? 'produk-hukum' : 'informasi-publik';
}
for (const menu of [
  { route: 'produk-hukum', page: 'produk-hukum', title: 'Produk Hukum' },
  { route: 'informasi-publik', page: 'informasi-publik', title: 'Informasi Publik' }
]) {
  app.get(`/admin/${menu.route}`, requireAdmin, async (req, res, next) => {
    try {
      const documents = await db('public_documents').where({ category: menu.route }).whereNull('deleted_at').orderBy('year', 'desc').orderBy('title', 'asc');
      res.render('admin', { page: menu.page, pageTitle: menu.title, documents, documentRoute: menu.route });
    } catch (error) { next(error); }
  });
  app.post(`/admin/${menu.route}`, requireAdmin, documentUpload.single('file'), verifyCsrf, async (req, res, next) => {
    try {
      const title = String(req.body.title || '').trim().slice(0, 255);
      const type = String(req.body.type || '').trim().slice(0, 100);
      const year = String(req.body.year || '').trim();
      if (!title || !/^\d{4}$/.test(year)) { if (req.file) await fs.promises.unlink(req.file.path).catch(() => {}); return res.status(422).send('Judul dan tahun empat digit wajib diisi.'); }
      if (!req.file) return res.status(422).send('File PDF, DOC, atau DOCX wajib dipilih.');
      await db('public_documents').insert({ category: menu.route, title, type: type || '-', year, file_name: req.file.originalname, file_path: `/uploads/${req.file.filename}`, mime_type: req.file.mimetype, file_size: req.file.size });
      flash(req, `${menu.title} berhasil ditambahkan.`); res.redirect(`/admin/${menu.route}`);
    } catch (error) { next(error); }
  });
  app.post(`/admin/${menu.route}/:id`, requireAdmin, documentUpload.single('file'), verifyCsrf, async (req, res, next) => {
    try {
      const row = await db('public_documents').where({ id: req.params.id, category: menu.route }).whereNull('deleted_at').first();
      if (!row) return res.status(404).send('Dokumen tidak ditemukan.');
      const title = String(req.body.title || '').trim().slice(0, 255);
      const type = String(req.body.type || '').trim().slice(0, 100);
      const year = String(req.body.year || '').trim();
      if (!title || !/^\d{4}$/.test(year)) { if (req.file) await fs.promises.unlink(req.file.path).catch(() => {}); return res.status(422).send('Judul dan tahun empat digit wajib diisi.'); }
      const values = { title, type: type || '-', year, updated_at: db.fn.now() };
      if (req.file) {
        values.file_name = req.file.originalname; values.file_path = `/uploads/${req.file.filename}`; values.mime_type = req.file.mimetype; values.file_size = req.file.size;
        const oldPath = path.resolve(root, 'public', String(row.file_path).replace(/^\//, '').replace(/[^a-zA-Z0-9_.\/-]/g, ''));
        await fs.promises.unlink(oldPath).catch(() => {});
      }
      await db('public_documents').where({ id: row.id }).update(values);
      flash(req, `${menu.title} berhasil diperbarui.`); res.redirect(`/admin/${menu.route}`);
    } catch (error) { next(error); }
  });
  app.post(`/admin/${menu.route}/:id/delete`, requireAdmin, verifyCsrf, async (req, res, next) => {
    try {
      const row = await db('public_documents').where({ id: req.params.id, category: menu.route }).whereNull('deleted_at').first();
      if (!row) return res.status(404).send('Dokumen tidak ditemukan.');
      await db('public_documents').where({ id: row.id }).update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
      const filePath = path.resolve(root, 'public', String(row.file_path).replace(/^\//, '').replace(/[^a-zA-Z0-9_.\/-]/g, ''));
      await fs.promises.unlink(filePath).catch(() => {});
      flash(req, `${menu.title} berhasil dihapus.`); res.redirect(`/admin/${menu.route}`);
    } catch (error) { next(error); }
  });
}

app.get('/admin/pengaturan/tema-warna', requireAdmin, async (req, res, next) => {
  try {
    const uiSettings = await getSiteUiSettings();
    res.render('admin', { page: 'theme-settings', pageTitle: 'Tema Warna', themeColor: uiSettings.themeColor, colorThemes, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.post('/admin/pengaturan/tema-warna', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const themeColor = String(req.body.theme_color || '').trim();
    if (!/^#[0-9a-f]{6}$/i.test(themeColor)) return res.status(422).send('Kode warna tema tidak valid.');
    await saveSiteSetting('theme_color', themeColor.toLowerCase());
    flash(req, 'Tema warna berhasil disimpan.');
    res.redirect('/admin/pengaturan/tema-warna');
  } catch (error) { next(error); }
});
app.get('/admin/pengaturan/manajemen-menu', requireAdmin, async (req, res, next) => {
  try {
    const uiSettings = await getSiteUiSettings();
    res.render('admin', { page: 'menu-settings', pageTitle: 'Manajemen Menu', headerMenus: uiSettings.headerMenus, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.post('/admin/pengaturan/manajemen-menu', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const values = value => Array.isArray(value) ? value : value ? [value] : [];
    const validKeys = new Set(headerMenuDefaults.map(menu => menu.key));
    const submittedKeys = [...new Set(values(req.body.keys).filter(key => validKeys.has(key)))];
    const orderedKeys = [...submittedKeys, ...headerMenuDefaults.map(menu => menu.key).filter(key => !submittedKeys.includes(key))];
    const enabledKeys = new Set(values(req.body.enabled));
    const menus = orderedKeys.map((key, index) => {
      const defaultMenu = headerMenuDefaults.find(menu => menu.key === key);
      const submenuLabels = values(req.body[`submenu_label_${key}`]);
      const submenuHrefs = values(req.body[`submenu_href_${key}`]);
      const submenus = key === 'home' ? [] : submenuLabels.map((label, submenuIndex) => ({
        label: String(label || '').trim().slice(0, 60),
        href: String(submenuHrefs[submenuIndex] || '').trim().slice(0, 300)
      })).filter(item => item.label && item.href);
      return {
        key, label: String(req.body[`label_${key}`] || defaultMenu.label).trim().slice(0, 40) || defaultMenu.label,
        enabled: enabledKeys.has(key), sort_order: (index + 1) * 10, submenus
      };
    });
    await saveSiteSetting('header_menu', JSON.stringify(menus));
    flash(req, 'Manajemen menu berhasil disimpan.');
    res.redirect('/admin/pengaturan/manajemen-menu');
  } catch (error) { next(error); }
});

app.get('/admin/beranda', requireAdmin, async (req, res, next) => {
  try {
    res.render('admin', { page: 'home-sections', pageTitle: 'Tampilan Beranda', homeSections: await getHomepageSections(), homeWidgets: await getHomepageWidgets(), homeBanner: await getPageBanner('home') });
  } catch (error) { next(error); }
});
app.post('/admin/beranda', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const values = value => Array.isArray(value) ? value : value ? [value] : [];
    const validKeys = new Set(homepageSectionDefaults.map(section => section.section_key));
    const submittedKeys = [...new Set(values(req.body.keys).filter(key => validKeys.has(key)))];
    const enabledKeys = new Set(values(req.body.enabled));
    await Promise.all(submittedKeys.map((sectionKey, index) => {
      const defaultSection = homepageSectionDefaults.find(section => section.section_key === sectionKey);
      const sortOrder = (index + 1) * 10;
      const parsedLimit = Number(req.body[`limit_${sectionKey}`]);
      const itemLimit = defaultSection.item_limit && Number.isFinite(parsedLimit)
        ? Math.min(50, Math.max(1, Math.round(parsedLimit))) : defaultSection.item_limit;
      return db('homepage_sections').insert({
        section_key: sectionKey, label: defaultSection.label, enabled: enabledKeys.has(sectionKey),
        sort_order: sortOrder, item_limit: itemLimit, updated_at: db.fn.now()
      }).onConflict('section_key').merge({
        enabled: enabledKeys.has(sectionKey), sort_order: sortOrder, item_limit: itemLimit, updated_at: db.fn.now()
      });
    }));
    const widgetIds = values(req.body.widget_id).map(Number).filter(id => Number.isSafeInteger(id) && id > 0);
    await Promise.all(widgetIds.map((id, index) => db('homepage_widgets').where({ id }).update({
      label: String(req.body[`widget_label_${id}`] || '').trim().slice(0, 100),
      enabled: values(req.body.widget_enabled).includes(String(id)),
      sort_order: (index + 1) * 10,
      updated_at: db.fn.now()
    })));
    flash(req, 'Pengaturan bagian beranda disimpan.');
    res.redirect('/admin/beranda');
  } catch (error) { next(error); }
});
app.get('/admin/api/dashboard-readiness', requireAdmin, async (req, res, next) => {
  try { res.json(await getDashboardReadiness()); } catch (error) { next(error); }
});

const apbCategoryLabels = { pendapatan: 'Pendapatan', belanja: 'Belanja', pembiayaan: 'Pembiayaan' };
const apbSections = {
  pendapatan: [
    { slug: 'pendapatan-asli-desa', label: 'Pendapatan Asli Desa' },
    { slug: 'pendapatan-transfer', label: 'Pendapatan Transfer' },
    { slug: 'pendapatan-lain-lain', label: 'Pendapatan Lain-lain' }
  ],
  belanja: [
    { slug: 'penyelenggaraan-pemerintahan-desa', label: 'Penyelenggaraan Pemerintahan Desa' },
    { slug: 'pelaksanaan-pembangunan-desa', label: 'Pelaksanaan Pembangunan Desa' },
    { slug: 'pembinaan-kemasyarakatan-desa', label: 'Pembinaan Kemasyarakatan Desa' },
    { slug: 'pemberdayaan-masyarakat-desa', label: 'Pemberdayaan Masyarakat Desa' },
    { slug: 'penanggulangan-bencana-darurat-mendesak', label: 'Penanggulangan Bencana, Keadaan Darurat, dan Keadaan Mendesak Desa' }
  ],
  pembiayaan: [
    { slug: 'penerimaan', label: 'Penerimaan' },
    { slug: 'pengeluaran', label: 'Pengeluaran' }
  ]
};
function getApbSectionSlug(categorySlug, item) {
  const sections = apbSections[categorySlug] || [];
  const savedSlug = String(item.section_slug || '');
  if (sections.some(section => section.slug === savedSlug)) return savedSlug;
  const title = String(item.title || '').toLowerCase();
  if (categorySlug === 'pendapatan') {
    if (/\b(asli|pad|pajak|retribusi)\b/.test(title)) return 'pendapatan-asli-desa';
    if (/transfer|dana desa|alokasi|bagi hasil/.test(title)) return 'pendapatan-transfer';
    return 'pendapatan-lain-lain';
  }
  if (categorySlug === 'belanja') {
    if (/bencana|darurat|mendesak/.test(title)) return 'penanggulangan-bencana-darurat-mendesak';
    if (/pemberdayaan/.test(title)) return 'pemberdayaan-masyarakat-desa';
    if (/pembinaan|kemasyarakatan/.test(title)) return 'pembinaan-kemasyarakatan-desa';
    if (/pembangunan/.test(title)) return 'pelaksanaan-pembangunan-desa';
    return 'penyelenggaraan-pemerintahan-desa';
  }
  return /pengeluaran|penyertaan/.test(title) ? 'pengeluaran' : 'penerimaan';
}
function apbYearOptions(year = new Date().getFullYear()) {
  const currentYear = new Date().getFullYear();
  const firstYear = currentYear - 16;
  const lastYear = Math.max(2040, currentYear + 2);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => String(lastYear - index));
  if (!years.includes(String(year))) years.push(String(year));
  return years.sort((first, second) => Number(second) - Number(first));
}
app.get('/admin/apb', requireAdmin, async (req, res, next) => {
  try {
    const items = await getItems('apb');
    const currentYear = String(new Date().getFullYear());
    const years = [...new Set([...apbYearOptions(), ...items.map(item => String(item.year || '')).filter(year => /^\d{4}$/.test(year))])].sort((first, second) => Number(second) - Number(first));
    const selectedYear = years.includes(String(req.query.tahun)) ? String(req.query.tahun) : currentYear;
    const categories = Object.entries(apbCategoryLabels).map(([slug, label]) => {
      const rows = items.filter(item => String(item.year) === selectedYear && item.category === label);
      return {
        slug, label, count: rows.length,
        budget: rows.reduce((total, item) => total + Number(item.budget || 0), 0),
        realization: rows.reduce((total, item) => total + Number(item.realization || 0), 0)
      };
    });
    res.render('admin', { page: 'apb-management', pageTitle: 'Pengelolaan APB Desa', resourceType: 'apb', selectedYear, years, categories });
  } catch (error) { next(error); }
});
app.get('/admin/apb/:category/:year', requireAdmin, async (req, res, next) => {
  try {
    const categorySlug = req.params.category;
    const category = apbCategoryLabels[categorySlug];
    if (!category || !/^\d{4}$/.test(req.params.year)) return res.status(404).send('Kategori atau tahun APB tidak valid.');
    const items = (await getItems('apb')).filter(item => item.category === category && String(item.year) === req.params.year);
    const sections = apbSections[categorySlug].map(section => {
      const rows = items.filter(item => getApbSectionSlug(categorySlug, item) === section.slug);
      return {
        ...section,
        count: rows.length,
        budget: rows.reduce((total, item) => total + Number(item.budget || 0), 0),
        realization: rows.reduce((total, item) => total + Number(item.realization || 0), 0)
      };
    });
    res.render('admin', { page: 'apb-editor', pageTitle: `APB Desa - ${category}`, resourceType: 'apb', category, categorySlug, year: req.params.year, rows: sections });
  } catch (error) { next(error); }
});
app.get('/admin/apb/:category/:year/:sectionSlug', requireAdmin, async (req, res, next) => {
  try {
    const { category: categorySlug, year, sectionSlug } = req.params;
    const category = apbCategoryLabels[categorySlug];
    const section = apbSections[categorySlug]?.find(entry => entry.slug === sectionSlug);
    if (!category || !section || !/^\d{4}$/.test(year)) return res.status(404).send('Kategori, subkategori, atau tahun APB tidak valid.');
    const rows = (await getItems('apb')).filter(item => item.category === category && String(item.year) === year && getApbSectionSlug(categorySlug, item) === sectionSlug);
    res.render('admin', { page: 'apb-editor', pageTitle: `APB Desa - ${section.label}`, resourceType: 'apb', category, categorySlug, section, sectionSlug, year, years: apbYearOptions(year), rows });
  } catch (error) { next(error); }
});
app.post('/admin/apb/:category/:year/:sectionSlug', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const { category: categorySlug, sectionSlug } = req.params;
    const category = apbCategoryLabels[categorySlug];
    const section = apbSections[categorySlug]?.find(entry => entry.slug === sectionSlug);
    const year = String(req.params.year);
    if (!category || !section || !/^\d{4}$/.test(year)) return res.status(422).send('Kategori, subkategori, atau tahun APB tidak valid.');
    const values = value => Array.isArray(value) ? value : value === undefined ? [] : [value];
    const ids = values(req.body.ids);
    const titles = values(req.body.titles);
    const budgets = values(req.body.budgets);
    const realizations = values(req.body.realizations);
    const oldRows = (await db('content_items').where({ kind: 'apb', status: 'published' }).whereNull('deleted_at'))
      .filter(row => { const payload = safeData(row); return payload.category === category && String(payload.year) === year && getApbSectionSlug(categorySlug, { ...row, ...payload }) === sectionSlug; });
    const oldRowsById = new Map(oldRows.map(row => [Number(row.id), row]));
    const retainedIds = new Set();
    for (let index = 0; index < titles.length; index += 1) {
      const title = String(titles[index] || '').trim().slice(0, 255);
      if (!title) continue;
      const budget = String(budgets[index] || '').replace(/[^0-9]/g, '').slice(0, 15);
      const realization = String(realizations[index] || '').replace(/[^0-9]/g, '').slice(0, 15);
      const payload = { title, year, category, section: section.label, section_slug: sectionSlug, budget, realization, status: 'published' };
      const id = Number(ids[index]);
      const existing = oldRowsById.get(id);
      if (existing) {
        retainedIds.add(id);
        await db('content_items').where({ id, kind: 'apb' }).update({ title, payload: JSON.stringify(payload), sort_order: index * 10, updated_at: db.fn.now() });
      } else {
        await db('content_items').insert({ kind: 'apb', title, slug: null, status: 'published', sort_order: index * 10, payload: JSON.stringify(payload), updated_at: db.fn.now() });
      }
    }
    const removedIds = oldRows.map(row => Number(row.id)).filter(id => !retainedIds.has(id));
    if (removedIds.length) await db('content_items').where({ kind: 'apb' }).whereIn('id', removedIds).update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    flash(req, `Data APB Desa ${category} tahun ${year} berhasil disimpan.`);
    res.redirect(`/admin/apb/${categorySlug}/${year}`);
  } catch (error) { next(error); }
});

app.get('/admin', requireAdmin, async (req, res, next) => {
  try {
    const counts = {};
    for (const [key, config] of Object.entries(resources)) {
      counts[key] = (await db('content_items').where({ kind: key }).whereNull('deleted_at').count({ total: '*' }).first()) || { total: 0 };
    }
    counts.halaman = counts.halaman || { total: 0 };
    const complaintCounts = await db('complaints').whereNull('deleted_at').select('status').count({ total: '*' }).groupBy('status');
    const recentComplaints = await db('complaints').whereNull('deleted_at').orderBy('created_at', 'desc').limit(5);
    const articles = Number(counts.berita.total || 0), pages = Number(counts.halaman.total || 0);
    res.render('admin', { page: 'dashboard', pageTitle: 'Dashboard', resources, counts, complaintCounts, recentComplaints,
      completeness: Math.min(100, Math.round(([counts.sambutan, counts.profil, counts.pemerintah, counts.berita, counts.halaman].filter(row => Number(row.total) > 0).length / 5) * 100)),
      articleCount: articles, pageCount: pages, ppidTotal: await db('content_items').whereIn('kind', ['halaman', 'berita']).whereNull('deleted_at').count({ total: '*' }).first().then(row => Number(row?.total || 0)), csrfToken: res.locals.csrfToken });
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
app.post('/admin/sampah/bulk-delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : (req.body.ids ? [req.body.ids] : []);
    let deleted = 0;
    for (const value of ids) {
      const [type, rawId] = String(value).split(':');
      const id = Number(rawId);
      if (!type || !Number.isInteger(id)) continue;
      const tables = { content: 'content_items', complaint: 'complaints', comment: 'news_comments', category: 'news_categories' };
      const table = tables[type];
      if (table) deleted += await db(table).where({ id }).whereNotNull('deleted_at').del();
    }
    flash(req, `${deleted} item Sampah berhasil dihapus permanen.`);
    res.redirect('/admin/sampah');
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
        if (kind === 'umkm' && field.key === 'image') payload.image = payload[field.key];
        if (kind === 'pembangunan' && field.key === 'image') payload.image = payload[field.key];
      } else {
        payload[field.key] = Array.isArray(old[field.key]) ? old[field.key] : old[field.key] ? [old[field.key]] : [];
      }
      continue;
    }
    if (field.type === 'image') {
      const file = req.files?.[field.key]?.[0] || req.files?.image?.[0] || req.file;
      payload[field.key] = file ? `/uploads/${file.filename}` : (old[field.key] || '');
      continue;
    }
    if (field.type === 'mission-list') {
      const submittedMissions = Array.isArray(req.body[field.key]) ? req.body[field.key] : (req.body[field.key] ? [req.body[field.key]] : []);
      payload[field.key] = submittedMissions.map(item => String(item || '').trim().slice(0, 1000)).filter(Boolean).join('\n');
      continue;
    }
    if (field.editor === 'facility-list') {
      const submittedFacilities = Array.isArray(req.body[field.key]) ? req.body[field.key] : String(req.body[field.key] || '').split(/\r?\n/);
      payload[field.key] = submittedFacilities.map(item => String(item || '').trim().slice(0, 500)).filter(Boolean).join('\n');
      continue;
    }
    let value = String(req.body[field.key] || '').trim().slice(0, ['textarea', 'richtext'].includes(field.type) ? 20000 : 1000);
    if (['price', 'budget', 'realization'].includes(field.key)) value = value.replace(/[^0-9.]/g, '').replace(/\./g, '');
    payload[field.key] = field.type === 'richtext'
      ? sanitizeHtml(value, richTextSanitizeOptions)
      : value;
  }
  if (kind === 'berita' || kind === 'umkm' || kind === 'wisata') payload.slug = slugify(payload.title);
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
async function uniqueSlug(kind, baseTitle, excludeId = null) {
  const base = slugify(baseTitle) || 'item';
  let candidate = base;
  let suffix = 2;
  while (true) {
    let query = db('content_items').where({ kind, slug: candidate }).whereNull('deleted_at');
    if (excludeId) query = query.whereNot({ id: excludeId });
    if (!await query.first()) return candidate;
    candidate = `${base}-${suffix++}`;
  }
}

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
app.post('/admin/umkm/categories', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim().slice(0, 100);
    if (!name) return res.status(422).send('Nama kategori wajib diisi.');
    const existing = await db('umkm_categories').where({ name }).first();
    if (existing) await db('umkm_categories').where({ id: existing.id }).update({ deleted_at: null });
    else await db('umkm_categories').insert({ name });
    flash(req, 'Kategori produk UMKM ditambahkan.');
    res.redirect('/admin/umkm');
  } catch (error) { next(error); }
});
app.post('/admin/umkm/categories/:id', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim().slice(0, 100);
    if (!name) return res.status(422).send('Nama kategori wajib diisi.');
    const row = await db('umkm_categories').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Kategori tidak ditemukan.');
    const duplicate = await db('umkm_categories').where({ name }).whereNull('deleted_at').whereNot({ id: row.id }).first();
    if (duplicate) return res.status(409).send('Kategori dengan nama tersebut sudah ada.');
    await db('umkm_categories').where({ id: row.id }).update({ name });
    const products = await db('content_items').where({ kind: 'umkm' }).whereNull('deleted_at');
    for (const product of products) {
      const payload = safeData(product);
      if (payload.category === row.name) {
        payload.category = name;
        await db('content_items').where({ id: product.id }).update({ payload: JSON.stringify(payload), updated_at: db.fn.now() });
      }
    }
    flash(req, 'Kategori produk UMKM diperbarui.');
    res.redirect('/admin/umkm');
  } catch (error) { next(error); }
});
app.post('/admin/umkm/categories/:id/delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const deleted = await db('umkm_categories').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now() });
    flash(req, deleted ? 'Kategori produk UMKM dipindahkan ke Sampah.' : 'Kategori tidak ditemukan.');
    res.redirect('/admin/umkm');
  } catch (error) { next(error); }
});
const managedCategoryTypes = new Set(['potensi', 'wisata']);
app.post('/admin/:type/categories', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const resourceType = req.params.type;
    if (!managedCategoryTypes.has(resourceType)) return res.status(404).send('Pengelolaan kategori tidak tersedia.');
    const name = String(req.body.name || '').trim().slice(0, 100);
    if (!name) return res.status(422).send('Nama kategori wajib diisi.');
    const existing = await db('resource_categories').where({ resource_type: resourceType, name }).first();
    if (existing) await db('resource_categories').where({ id: existing.id }).update({ deleted_at: null });
    else await db('resource_categories').insert({ resource_type: resourceType, name });
    flash(req, `Kategori ${resourceType} ditambahkan.`);
    res.redirect(`/admin/${resourceType}`);
  } catch (error) { next(error); }
});
app.post('/admin/:type/categories/:id', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const resourceType = req.params.type;
    if (!managedCategoryTypes.has(resourceType)) return res.status(404).send('Pengelolaan kategori tidak tersedia.');
    const name = String(req.body.name || '').trim().slice(0, 100);
    if (!name) return res.status(422).send('Nama kategori wajib diisi.');
    const row = await db('resource_categories').where({ id: req.params.id, resource_type: resourceType }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Kategori tidak ditemukan.');
    const duplicate = await db('resource_categories').where({ resource_type: resourceType, name }).whereNot({ id: row.id }).first();
    if (duplicate) return res.status(409).send('Kategori dengan nama tersebut sudah ada.');
    await db('resource_categories').where({ id: row.id }).update({ name });
    const items = await db('content_items').where({ kind: resourceType }).whereNull('deleted_at');
    for (const item of items) {
      const payload = safeData(item);
      if (payload.category === row.name) {
        payload.category = name;
        await db('content_items').where({ id: item.id }).update({ payload: JSON.stringify(payload), updated_at: db.fn.now() });
      }
    }
    flash(req, `Kategori ${resourceType} diperbarui.`);
    res.redirect(`/admin/${resourceType}`);
  } catch (error) { next(error); }
});
app.post('/admin/:type/categories/:id/delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const resourceType = req.params.type;
    if (!managedCategoryTypes.has(resourceType)) return res.status(404).send('Pengelolaan kategori tidak tersedia.');
    const deleted = await db('resource_categories').where({ id: req.params.id, resource_type: resourceType }).whereNull('deleted_at').update({ deleted_at: db.fn.now() });
    flash(req, deleted ? `Kategori ${resourceType} dipindahkan ke Sampah.` : 'Kategori tidak ditemukan.');
    res.redirect(`/admin/${resourceType}`);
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
async function getUmkmCategories() {
  return db('umkm_categories').whereNull('deleted_at').orderBy('name', 'asc');
}
async function getResourceCategories(resourceType) {
  return db('resource_categories').where({ resource_type: resourceType }).whereNull('deleted_at').orderBy('name', 'asc');
}
async function getHomepageWidgets() {
  const rows = await db('homepage_widgets').orderBy('sort_order', 'asc').orderBy('id', 'asc');
  return rows.map(row => ({ ...row, enabled: Boolean(row.enabled) }));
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
    const categories = req.params.type === 'umkm'
      ? await getUmkmCategories()
      : managedCategoryTypes.has(req.params.type) ? await getResourceCategories(req.params.type) : [];
    res.json({ categories: categories.map(category => ({ id: Number(category.id), name: category.name })), items: items.map(item => ({
      id: Number(item.id), title: item.title || '', slug: item.slug || '', nav_url: item.nav_url || '', category: item.category || '', status: item.status || 'published',
      created_at: item.created_at || '', upload_date: item.upload_date || '', sort_order: Number(item.sort_order || 0),
      image: item.banner_image || (Array.isArray(item.image) ? item.image[0] : item.image) || '', fund_source: item.fund_source || '',
      budget: item.budget ?? '', year: item.year ?? '', progress: item.progress ?? '', price: item.price ?? ''
    })) });
  } catch (error) { next(error); }
});
const mapBoundaryLevels = new Set(['desa', 'dusun', 'rw', 'rt']);
function validateMapBoundaries(value) {
  if (!value || value.type !== 'FeatureCollection' || !Array.isArray(value.features) || value.features.length > 500) return null;
  let coordinateCount = 0;
  const isValidCoordinates = (coordinates, depth = 0) => {
    if (!Array.isArray(coordinates) || depth > 8) return false;
    if (coordinates.length >= 2 && typeof coordinates[0] === 'number') {
      coordinateCount += 1;
      return coordinateCount <= 50000 && Number.isFinite(coordinates[0]) && Number.isFinite(coordinates[1])
        && coordinates[0] >= -180 && coordinates[0] <= 180 && coordinates[1] >= -90 && coordinates[1] <= 90;
    }
    return coordinates.length > 0 && coordinates.every(entry => isValidCoordinates(entry, depth + 1));
  };
  const features = [];
  for (const feature of value.features) {
    const geometry = feature?.geometry;
    if (!geometry || !['Polygon', 'MultiPolygon'].includes(geometry.type) || !isValidCoordinates(geometry.coordinates)) return null;
    const properties = feature.properties && typeof feature.properties === 'object' ? feature.properties : {};
    const level = mapBoundaryLevels.has(String(properties.level || '').toLowerCase()) ? String(properties.level).toLowerCase() : 'desa';
    const name = String(properties.name || '').trim().slice(0, 120);
    if (!name) return null;
    features.push({ type: 'Feature', properties: { name, level }, geometry: { type: geometry.type, coordinates: geometry.coordinates } });
  }
  return { type: 'FeatureCollection', features };
}
function validMapCoordinates(value) {
  const parts = String(value || '').split(/[\s,]+/).filter(Boolean).map(Number);
  if (parts.length !== 2 || !parts.every(Number.isFinite)) return '';
  const [latitude, longitude] = parts;
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180 ? `${latitude}, ${longitude}` : '';
}
app.get('/admin/api/map-manager', requireAdmin, async (req, res, next) => {
  try {
    const [items, boundarySetting] = await Promise.all([
      getItems('listing'),
      db('app_settings').where({ setting_key: 'map_boundaries' }).first()
    ]);
    let boundaries = { type: 'FeatureCollection', features: [] };
    try { if (boundarySetting) boundaries = validateMapBoundaries(JSON.parse(boundarySetting.setting_value)) || boundaries; } catch {}
    res.json({
      csrfToken: req.session.csrfToken,
      boundaries,
      items: items.map(item => ({
        id: Number(item.id), title: String(item.title || ''), category: String(item.category || 'Fasilitas Umum'),
        address: String(item.address || ''), coordinates: validMapCoordinates(item.coordinates),
        description: String(item.description || ''), contact: String(item.contact || ''), status: item.status || 'published'
      }))
    });
  } catch (error) { next(error); }
});
app.post('/admin/api/map-manager/boundaries', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const boundaries = validateMapBoundaries(req.body.boundaries);
    if (!boundaries) return res.status(422).json({ error: 'GeoJSON batas tidak valid atau terlalu besar.' });
    await saveSiteSetting('map_boundaries', JSON.stringify(boundaries));
    res.json({ success: true, boundaries });
  } catch (error) { next(error); }
});
app.post('/admin/api/map-manager/locations', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim().slice(0, 255);
    const categoryOptions = resources.listing.fields.find(field => field.key === 'category').options;
    const category = categoryOptions.includes(String(req.body.category || '')) ? String(req.body.category) : '';
    const coordinates = validMapCoordinates(req.body.coordinates);
    const status = ['published', 'draft'].includes(req.body.status) ? req.body.status : 'published';
    if (!title || !category || !coordinates) return res.status(422).json({ error: 'Nama, kategori, dan koordinat lokasi wajib diisi dengan benar.' });
    const payload = {
      title, category, coordinates, status,
      address: String(req.body.address || '').trim().slice(0, 1000),
      description: String(req.body.description || '').trim().slice(0, 4000),
      contact: String(req.body.contact || '').trim().slice(0, 100)
    };
    const orderRow = await db('content_items').where({ kind: 'listing' }).whereNull('deleted_at').max({ maxOrder: 'sort_order' }).first();
    const [id] = await db('content_items').insert({ kind: 'listing', slug: null, title, payload: JSON.stringify(payload), status, sort_order: Number(orderRow?.maxOrder || 0) + 10, updated_at: db.fn.now() });
    res.status(201).json({ success: true, item: { id: Number(id), ...payload } });
  } catch (error) { next(error); }
});
app.post('/admin/api/map-manager/locations/:id', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const row = Number.isInteger(id) && id > 0 ? await db('content_items').where({ id, kind: 'listing' }).whereNull('deleted_at').first() : null;
    const coordinates = validMapCoordinates(req.body.coordinates);
    if (!row) return res.status(404).json({ error: 'Lokasi tidak ditemukan.' });
    if (!coordinates) return res.status(422).json({ error: 'Koordinat lokasi tidak valid.' });
    const payload = { ...safeData(row), coordinates };
    await db('content_items').where({ id }).update({ payload: JSON.stringify(payload), updated_at: db.fn.now() });
    res.json({ success: true, coordinates });
  } catch (error) { next(error); }
});
app.post('/admin/api/map-manager/locations/:id/delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const deleted = Number.isInteger(id) && id > 0
      ? await db('content_items').where({ id, kind: 'listing' }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() })
      : 0;
    if (!deleted) return res.status(404).json({ error: 'Lokasi tidak ditemukan.' });
    res.json({ success: true });
  } catch (error) { next(error); }
});
for (const profileMenu of [
  { route: 'profil-wilayah', pageTitle: 'Profil Wilayah Desa', fields: resources['profil-wilayah'].fields },
  { route: 'profil-visimisi', pageTitle: 'Visi dan Misi', fields: resources['profil-visimisi'].fields },
  { route: 'profil-sejarah', pageTitle: 'Sejarah Desa', fields: resources['profil-sejarah'].fields }
]) {
  app.get(`/admin/${profileMenu.route}`, requireAdmin, async (req, res, next) => {
    try {
      const row = await db('content_items').where({ kind: 'profil' }).whereNull('deleted_at').first();
      if (!row) return res.redirect(`/admin/${profileMenu.route}/new`);
      res.render('admin', { page: 'resource-form', pageTitle: `Edit ${profileMenu.pageTitle}`, resourceType: profileMenu.route, resource: { ...profileMenu, singular: profileMenu.pageTitle, fields: profileMenu.fields }, item: viewData(row), formError: null, newsCategories: [] });
    } catch (error) { next(error); }
  });
  app.get(`/admin/${profileMenu.route}/new`, requireAdmin, async (req, res, next) => {
    try {
      const row = await db('content_items').where({ kind: 'profil' }).whereNull('deleted_at').first();
      res.render('admin', { page: 'resource-form', pageTitle: `Tambah ${profileMenu.pageTitle}`, resourceType: profileMenu.route, resource: { ...profileMenu, singular: profileMenu.pageTitle, fields: profileMenu.fields }, item: row ? viewData(row) : null, formError: null, newsCategories: [] });
    } catch (error) { next(error); }
  });
  const saveProfileMenu = async (req, res, next) => {
    try {
      const row = await db('content_items').where({ kind: 'profil' }).whereNull('deleted_at').first();
      const oldPayload = row ? safeData(row) : {};
      await compressUploadedImages(req.files);
      const payload = collectPayload(req, profileMenu.fields, oldPayload, 'profil');
      const merged = { ...oldPayload, ...payload };
      if (row) await db('content_items').where({ id: row.id }).update({ title: mainTitle(merged), payload: JSON.stringify(merged), status: 'published', updated_at: db.fn.now() });
      else await db('content_items').insert({ kind: 'profil', slug: 'profil-desa', title: 'Profil Desa Panyingkiran', payload: JSON.stringify(merged), status: 'published', updated_at: db.fn.now() });
      flash(req, `${profileMenu.pageTitle} berhasil disimpan.`); res.redirect(`/admin/${profileMenu.route}`);
    } catch (error) { next(error); }
  };
  app.post(`/admin/${profileMenu.route}`, requireAdmin, upload.fields([{ name: 'image', maxCount: 18 }, { name: 'banner_image', maxCount: 1 }, { name: 'history_banner', maxCount: 1 }, { name: 'map_image', maxCount: 1 }, { name: 'banner_images', maxCount: 5 }, { name: 'border_images', maxCount: 18 }, { name: 'history_images', maxCount: 18 }, { name: 'history_image', maxCount: 1 }]), verifyCsrf, saveProfileMenu);
  app.post(`/admin/${profileMenu.route}/:id`, requireAdmin, upload.fields([{ name: 'image', maxCount: 18 }, { name: 'banner_image', maxCount: 1 }, { name: 'history_banner', maxCount: 1 }, { name: 'map_image', maxCount: 1 }, { name: 'banner_images', maxCount: 5 }, { name: 'border_images', maxCount: 18 }, { name: 'history_images', maxCount: 18 }, { name: 'history_image', maxCount: 1 }]), verifyCsrf, saveProfileMenu);
}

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
    const productCategories = req.params.type === 'umkm' ? await getUmkmCategories() : [];
    res.render('admin', { page: 'resource-list', pageTitle: req.resource.label, resourceType: req.params.type, resource: req.resource, items, newsCategories, productCategories });
  } catch (error) { next(error); }
});
app.get('/admin/:type/new', requireAdmin, resourceOr404, async (req, res, next) => {
  if (req.resource.singleton) {
    const existing = await db('content_items').where({ kind: req.params.type }).whereNull('deleted_at').first();
    if (existing) return res.redirect(`/admin/${req.params.type}/${existing.id}/edit`);
  }
  const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
  const productCategories = req.params.type === 'umkm' ? await getUmkmCategories() : [];
  const requestedCategory = String(req.query.category || '');
  const validInfographicCategory = req.params.type === 'infografis' && ['Penduduk', 'Stunting', 'Bansos', 'Indeks Desa', 'SDGs'].includes(requestedCategory);
  const currentYear = String(new Date().getFullYear());
  const initialInfographic = validInfographicCategory ? {
    title: `Data ${requestedCategory} ${currentYear}`, category: requestedCategory, year: currentYear, status: 'published', chart_type: 'bar',
    ...(requestedCategory === 'Stunting' ? { summary: 'Keluarga sasaran|0\nBalita berisiko|0\nPosyandu aktif|0', chart_labels: 'Keluarga sasaran\nBerisiko\nBaduta\nBalita\nPasangan usia subur\nPUS hamil', chart_values: '0\n0\n0\n0\n0\n0' } : {}),
    ...(requestedCategory === 'Bansos' ? { summary: 'Bantuan pangan|0\nPKH|0\nBLT|0\nBPNT|0', chart_labels: 'Bantuan pangan\nPKH\nBLT\nBPNT', chart_values: '0\n0\n0\n0' } : {})
  } : null;
  res.render('admin', { page: 'resource-form', pageTitle: `Tambah ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: initialInfographic, formError: null, newsCategories, productCategories });
});
app.post('/admin/:type', requireAdmin, resourceOr404, upload.fields([{ name: 'image', maxCount: 18 }, { name: 'banner_image', maxCount: 1 }, { name: 'history_banner', maxCount: 1 }, { name: 'map_image', maxCount: 1 }, { name: 'sotk_image', maxCount: 1 }, { name: 'sdg_icons', maxCount: 18 }, { name: 'banner_images', maxCount: 5 }, { name: 'border_images', maxCount: 18 }, { name: 'history_images', maxCount: 18 }, { name: 'history_image', maxCount: 1 }]), verifyCsrf, async (req, res, next) => {
  try {
    await compressUploadedImages(req.files);
    const payload = collectPayload(req, req.resource.fields, {}, req.params.type);
    if (['berita', 'umkm', 'potensi', 'wisata', 'listing', 'pembangunan'].includes(req.params.type)) {
      const requestedStatus = req.body.submit_status || (Array.isArray(req.body.status) ? req.body.status[req.body.status.length - 1] : (req.body.status || ''));
      if (['published', 'draft'].includes(requestedStatus)) payload.status = requestedStatus;
      else if (!payload.status) payload.status = 'published';
    }
    if (req.params.type === 'berita') await saveNewsCategory(payload.category);
    const error = validatePayload(payload, req.resource.fields);
    if (error) {
      const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
      const productCategories = req.params.type === 'umkm' ? await getUmkmCategories() : [];
      return res.status(422).render('admin', { page: 'resource-form', pageTitle: `Tambah ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: payload, formError: error, newsCategories, productCategories });
    }
    if (req.params.type === 'wisata') payload.slug = await uniqueSlug('wisata', payload.title);
    if (req.params.type === 'pembangunan') payload.slug = await uniqueSlug('pembangunan', payload.title);
    await db('content_items').insert({ kind: req.params.type, slug: payload.slug || null, title: req.resource.singleton ? req.resource.label : mainTitle(payload), payload: JSON.stringify(payload),
      status: payload.status || 'published', sort_order: sortValue(payload), updated_at: db.fn.now() });
    flash(req, `${req.resource.singular} berhasil ditambahkan.`); res.redirect(`/admin/${req.params.type}`);
  } catch (error) { next(error); }
});
app.get('/admin/:type/:id/edit', requireAdmin, resourceOr404, async (req, res, next) => {
  try {
    const row = await db('content_items').where({ id: req.params.id, kind: req.params.type }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Konten tidak ditemukan.');
    const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
    const productCategories = req.params.type === 'umkm' ? await getUmkmCategories() : [];
    res.render('admin', { page: 'resource-form', pageTitle: `Edit ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: viewData(row), formError: null, newsCategories, productCategories });
  } catch (error) { next(error); }
});
app.post('/admin/:type/:id', requireAdmin, resourceOr404, upload.fields([{ name: 'image', maxCount: 18 }, { name: 'banner_image', maxCount: 1 }, { name: 'history_banner', maxCount: 1 }, { name: 'map_image', maxCount: 1 }, { name: 'sotk_image', maxCount: 1 }, { name: 'sdg_icons', maxCount: 18 }, { name: 'banner_images', maxCount: 5 }, { name: 'border_images', maxCount: 18 }, { name: 'history_images', maxCount: 18 }, { name: 'history_image', maxCount: 1 }]), verifyCsrf, async (req, res, next) => {
  try {
    const row = await db('content_items').where({ id: req.params.id, kind: req.params.type }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Konten tidak ditemukan.');
    await compressUploadedImages(req.files);
    const payload = collectPayload(req, req.resource.fields, safeData(row), req.params.type);
    if (['berita', 'umkm', 'potensi', 'wisata', 'listing', 'pembangunan'].includes(req.params.type)) {
      const requestedStatus = req.body.submit_status || (Array.isArray(req.body.status) ? req.body.status[req.body.status.length - 1] : (req.body.status || ''));
      if (['published', 'draft'].includes(requestedStatus)) payload.status = requestedStatus;
      else if (!payload.status) payload.status = 'published';
    }
    if (req.params.type === 'berita') await saveNewsCategory(payload.category);
    const error = validatePayload(payload, req.resource.fields);
    if (error) {
      const newsCategories = req.params.type === 'berita' ? await getNewsCategories() : [];
      const productCategories = req.params.type === 'umkm' ? await getUmkmCategories() : [];
      return res.status(422).render('admin', { page: 'resource-form', pageTitle: `Edit ${req.resource.singular}`, resourceType: req.params.type, resource: req.resource, item: payload, formError: error, newsCategories, productCategories });
    }
    if (req.params.type === 'wisata') payload.slug = await uniqueSlug('wisata', payload.title, row.id);
    if (req.params.type === 'pembangunan') payload.slug = await uniqueSlug('pembangunan', payload.title, row.id);
    await db('content_items').where({ id: row.id }).update({ slug: payload.slug || null, title: req.resource.singleton ? req.resource.label : mainTitle(payload), payload: JSON.stringify(payload), status: payload.status || 'published', sort_order: sortValue(payload), updated_at: db.fn.now() });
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