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
const ExcelJS = require('exceljs');

const root = path.resolve(__dirname, '..');
const storageDir = path.resolve(root, 'storage');
const uploadDir = path.resolve(root, 'public', 'uploads');
const privateUploadDir = path.resolve(storageDir, 'private-uploads');
fs.mkdirSync(storageDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(privateUploadDir, { recursive: true });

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

const administrationBooks = [
  { category: 'Umum', books: [
    { key: 'peraturan-desa', label: 'Buku Peraturan di Desa', fields: [['nomor', 'Nomor peraturan'], ['tanggal', 'Tanggal', 'date'], ['tentang', 'Tentang', 'textarea'], ['status', 'Status']] },
    { key: 'keputusan-kades', label: 'Buku Keputusan Kepala Desa', fields: [['nomor', 'Nomor keputusan'], ['tanggal', 'Tanggal', 'date'], ['tentang', 'Tentang', 'textarea'], ['status', 'Status']] },
    { key: 'inventaris-desa', label: 'Buku Inventaris dan Kekayaan Desa', fields: [['kode', 'Kode barang'], ['nama', 'Nama barang'], ['asal', 'Asal barang'], ['tanggal', 'Tanggal perolehan', 'date'], ['nilai', 'Nilai aset', 'number'], ['keterangan', 'Keterangan', 'textarea']] },
    { key: 'aparat-desa', label: 'Buku Aparat Pemerintah Desa', fields: [['nama', 'Nama aparat'], ['jabatan', 'Jabatan'], ['nip', 'NIP'], ['tanggal-mulai', 'Tanggal mulai', 'date'], ['status', 'Status']] },
    { key: 'tanah-kas-desa', label: 'Buku Tanah Kas Desa', fields: [['nomor', 'Nomor bidang'], ['lokasi', 'Lokasi'], ['luas_m2', 'Luas (m²)', 'number'], ['peruntukan', 'Peruntukan'], ['status', 'Status']] },
    { key: 'tanah-desa', label: 'Buku Tanah di Desa', fields: [['nomor', 'Nomor bidang'], ['nama', 'Nama pemilik'], ['lokasi', 'Lokasi'], ['luas_m2', 'Luas (m²)', 'number'], ['jenis', 'Jenis hak']] },
    { key: 'agenda', label: 'Buku Agenda', fields: [['nomor', 'Nomor agenda'], ['tanggal', 'Tanggal', 'date'], ['jenis', 'Jenis agenda'], ['uraian', 'Uraian', 'textarea'], ['keterangan', 'Keterangan']] },
    { key: 'ekspedisi', label: 'Buku Ekspedisi', fields: [['nomor', 'Nomor surat'], ['tanggal', 'Tanggal kirim', 'date'], ['tujuan', 'Tujuan'], ['perihal', 'Perihal'], ['penerima', 'Penerima']] },
    { key: 'lembaran-desa', label: 'Buku Lembaran Desa dan Berita Desa', fields: [['nomor', 'Nomor'], ['tanggal', 'Tanggal', 'date'], ['judul', 'Judul'], ['jenis', 'Jenis dokumen'], ['keterangan', 'Keterangan', 'textarea']] }
  ] },
  { category: 'Penduduk', books: [
    { key: 'induk-penduduk', label: 'Buku Induk Penduduk', href: '/administrasi/penduduk', fields: [] },
    { key: 'mutasi-penduduk', label: 'Buku Mutasi Penduduk Desa', fields: [['nik', 'NIK'], ['nama', 'Nama penduduk'], ['jenis', 'Jenis mutasi', 'select', ['Datang', 'Pindah', 'Lahir', 'Meninggal']], ['tanggal', 'Tanggal mutasi', 'date'], ['alamat', 'Alamat tujuan / asal'], ['keterangan', 'Keterangan', 'textarea']] },
    { key: 'rekap-penduduk', label: 'Buku Rekapitulasi Jumlah Penduduk', fields: [['periode', 'Periode'], ['laki_laki', 'Laki-laki', 'number'], ['perempuan', 'Perempuan', 'number'], ['jumlah_kk', 'Jumlah KK', 'number'], ['keterangan', 'Keterangan', 'textarea']] },
    { key: 'penduduk-sementara', label: 'Buku Penduduk Sementara', fields: [['nik', 'NIK / identitas'], ['nama', 'Nama'], ['tanggal-masuk', 'Tanggal masuk', 'date'], ['tanggal-keluar', 'Tanggal keluar', 'date'], ['alamat-asal', 'Alamat asal'], ['tujuan', 'Tujuan kedatangan']] },
    { key: 'ktp-kk', label: 'Buku KTP dan Buku KK', fields: [['nik', 'NIK'], ['no_kk', 'Nomor KK'], ['nama', 'Nama kepala keluarga'], ['jenis', 'Jenis dokumen', 'select', ['KTP', 'KK']], ['tanggal', 'Tanggal pengajuan', 'date'], ['status', 'Status']] }
  ] },
  { category: 'Keuangan', books: [
    { key: 'apb-desa', label: 'Buku APB Desa', fields: [['tahun', 'Tahun', 'number'], ['kode', 'Kode rekening'], ['uraian', 'Uraian'], ['jenis', 'Jenis', 'select', ['Pendapatan', 'Belanja', 'Pembiayaan']], ['nilai', 'Nilai (Rp)', 'number']] },
    { key: 'rab-desa', label: 'Buku Rencana Anggaran Biaya', fields: [['nomor', 'Nomor RAB'], ['kegiatan', 'Kegiatan'], ['tahun', 'Tahun', 'number'], ['volume', 'Volume'], ['nilai', 'Nilai (Rp)', 'number'], ['keterangan', 'Keterangan', 'textarea']] },
    { key: 'kas-kegiatan', label: 'Buku Kas Pembantu Kegiatan', fields: [['tanggal', 'Tanggal', 'date'], ['kegiatan', 'Kegiatan'], ['uraian', 'Uraian'], ['penerimaan', 'Penerimaan (Rp)', 'number'], ['pengeluaran', 'Pengeluaran (Rp)', 'number']] },
    { key: 'kas-umum', label: 'Buku Kas Umum', fields: [['tanggal', 'Tanggal', 'date'], ['nomor', 'Nomor bukti'], ['uraian', 'Uraian'], ['penerimaan', 'Penerimaan (Rp)', 'number'], ['pengeluaran', 'Pengeluaran (Rp)', 'number']] },
    { key: 'kas-pembantu', label: 'Buku Kas Pembantu', fields: [['tanggal', 'Tanggal', 'date'], ['jenis', 'Jenis kas'], ['uraian', 'Uraian'], ['penerimaan', 'Penerimaan (Rp)', 'number'], ['pengeluaran', 'Pengeluaran (Rp)', 'number']] },
    { key: 'bank-desa', label: 'Buku Bank Desa', fields: [['tanggal', 'Tanggal', 'date'], ['bank', 'Nama bank'], ['nomor_rekening', 'Nomor rekening'], ['uraian', 'Uraian'], ['debit', 'Debit (Rp)', 'number'], ['kredit', 'Kredit (Rp)', 'number']] }
  ] },
  { category: 'Pembangunan', books: [
    { key: 'rkp-desa', label: 'Buku Rencana Kerja Pembangunan', fields: [['tahun', 'Tahun', 'number'], ['nama', 'Nama kegiatan'], ['lokasi', 'Lokasi'], ['volume', 'Volume'], ['nilai', 'Anggaran (Rp)', 'number'], ['status', 'Status']] },
    { key: 'kegiatan-pembangunan', label: 'Buku Kegiatan Pembangunan', fields: [['tanggal', 'Tanggal', 'date'], ['nama', 'Nama kegiatan'], ['lokasi', 'Lokasi'], ['pelaksana', 'Pelaksana'], ['nilai', 'Anggaran (Rp)', 'number'], ['status', 'Status']] },
    { key: 'hasil-pembangunan', label: 'Buku Inventaris Hasil-Hasil Pembangunan', fields: [['nama', 'Nama hasil pembangunan'], ['tahun', 'Tahun', 'number'], ['lokasi', 'Lokasi'], ['nilai', 'Nilai aset (Rp)', 'number'], ['kondisi', 'Kondisi']] },
    { key: 'kpm-desa', label: 'Buku Kader Pemberdayaan Masyarakat', fields: [['nama', 'Nama kader'], ['nik', 'NIK'], ['dusun', 'Dusun'], ['bidang', 'Bidang pemberdayaan'], ['kontak', 'Kontak'], ['status', 'Status']] }
  ] },
  { category: 'Kelembagaan', books: [
    { key: 'lembaga-desa', label: 'Lembaga Desa', fields: [['nama', 'Nama lembaga'], ['ketua', 'Ketua'], ['alamat', 'Alamat'], ['jumlah_anggota', 'Jumlah anggota', 'number'], ['status', 'Status']] },
    { key: 'anggota-pkk', label: 'Anggota PKK', fields: [['nama', 'Nama anggota'], ['jabatan', 'Jabatan'], ['pokja', 'Kelompok kerja'], ['dusun', 'Dusun'], ['kontak', 'Kontak']] },
    { key: 'anggota-bpd', label: 'Anggota BPD', fields: [['nama', 'Nama anggota'], ['jabatan', 'Jabatan'], ['periode', 'Periode'], ['dusun', 'Dusun'], ['kontak', 'Kontak']] },
    { key: 'keputusan-bpd', label: 'Keputusan BPD', fields: [['nomor', 'Nomor keputusan'], ['tanggal', 'Tanggal', 'date'], ['tentang', 'Tentang', 'textarea'], ['status', 'Status']] },
    { key: 'kegiatan-bpd', label: 'Kegiatan BPD', fields: [['tanggal', 'Tanggal', 'date'], ['nama', 'Nama kegiatan'], ['tempat', 'Tempat'], ['peserta', 'Jumlah peserta', 'number'], ['keterangan', 'Keterangan', 'textarea']] },
    { key: 'agenda-bpd', label: 'Agenda BPD', fields: [['tanggal', 'Tanggal', 'date'], ['agenda', 'Agenda'], ['tempat', 'Tempat'], ['peserta', 'Peserta'], ['status', 'Status']] }
  ] }
];
const administrationBookMap = new Map(administrationBooks.flatMap(group => group.books.map(book => [book.key, { ...book, category: group.category }])));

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
    { key: 'title', label: 'Nama potensi', required: true }, { key: 'category', label: 'Kategori', type: 'managed-category' },
    { key: 'excerpt', label: 'Ringkasan', type: 'textarea' }, { key: 'content', label: 'Deskripsi', type: 'richtext' },
    { key: 'coordinates', label: 'Titik koordinat Maps (lintang, bujur)', placeholder: '-7.326, 108.356' },
    { key: 'image', label: 'Foto (bisa pilih beberapa foto)', type: 'image-multiple' }
  ] },
  wisata: { label: 'Wisata Desa', singular: 'Destinasi', fields: [
    { key: 'title', label: 'Nama wisata', required: true }, { key: 'category', label: 'Kategori', type: 'managed-category' },
    { key: 'banner_image', label: 'Foto banner wisata utama', type: 'image' },
    { key: 'content', label: 'Deskripsi', type: 'richtext' }, { key: 'location', label: 'Lokasi' },
    { key: 'coordinates', label: 'Koordinat' }, { key: 'facilities', label: 'Fasilitas', type: 'textarea', editor: 'facility-list' },
    { key: 'image', label: 'Foto pendukung wisata (pilih beberapa foto)', type: 'image-multiple' }
  ] },
  galeri: { label: 'Galeri Foto', singular: 'Album foto', fields: [
    { key: 'title', label: 'Judul album', required: true },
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
const pageBuilderSanitizeOptions = {
  ...richTextSanitizeOptions,
  allowedTags: [...richTextSanitizeOptions.allowedTags, 'section', 'article', 'header', 'aside', 'figure', 'figcaption', 'details', 'summary', 'div', 'label', 'small', 'button'],
  allowedAttributes: {
    '*': ['class', 'style'],
    a: ['href', 'title', 'target', 'rel', 'class'],
    img: ['src', 'alt', 'title', 'class', 'style'],
    button: ['class', 'aria-label', 'data-pb-action', 'data-pb-drag-handle', 'data-pb-free-handle'],
    section: ['class', 'style']
  },
  allowedStyles: {
    '*': {
      'position': [/^(absolute|relative)$/],
      'left': [/^-?\d{1,4}px$/],
      'top': [/^-?\d{1,4}px$/],
      'width': [/^(100%|24[0-9]px|[3-9][0-9]{2}px|1[0-3][0-9]{2}px|1400px)$/],
      'max-width': [/^(100%|24[0-9]px|[3-9][0-9]{2}px|1[0-3][0-9]{2}px|1400px)$/],
      'box-sizing': [/^border-box$/],
      'margin-left': [/^auto$/],
      'margin-right': [/^auto$/]
    },
    section: {
      'background-color': [/^#[0-9a-f]{6}$/i],
      'padding': [/^(0|[0-9]{1,3})px (0|[0-9]{1,3})px$/],
      'border-radius': [/^(0|[0-9]{1,2})px$/],
      'max-width': [/^(320|[3-9][0-9]{2}|1[0-3][0-9]{2}|1400)px$/],
      'width': [/^(24[0-9]|[3-9][0-9]{2}|1[0-3][0-9]{2}|1400)px$/],
      'min-height': [/^(75vh|100vh)$/],
      'transform': [/^translate\(-?\d{1,4}px, -?\d{1,4}px\)$/]
    }
  },
  transformTags: {
    '*': (tagName, attributes) => {
      const classes = String(attributes.class || '').split(/\s+/).filter(Boolean);
      attributes.class = classes.filter(className => ['pb-block-toolbar','pb-free-position-handle','pb-element-free-handle'].includes(className) || !/^(?:pb-block|pb-drag-handle|is-selected|is-drop-|is-dragging|is-free-selected|is-free-pointer-dragging)/.test(className)).join(' ');
      if (!attributes.class) delete attributes.class;
      return { tagName, attribs: attributes };
    }
  },
  exclusiveFilter: frame => String(frame.attribs?.class || '').split(/\s+/).some(className => ['pb-block-toolbar','pb-free-position-handle','pb-element-free-handle'].includes(className)) || frame.attribs?.['data-pb-action'] !== undefined || frame.attribs?.['data-pb-drag-handle'] !== undefined || frame.attribs?.['data-pb-free-handle'] !== undefined
};
const sanitizePageBuilderContent = value => sanitizeHtml(String(value || ''), pageBuilderSanitizeOptions);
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

async function getBuiltInPageOverrides() {
  const row = await db('app_settings').where({ setting_key: 'built_in_page_overrides' }).first();
  try { return JSON.parse(row?.setting_value || '{}'); } catch { return {}; }
}

const builtInPageSpecs = [
  ['beranda', 'Beranda', '/'], ['profil-wilayah', 'Profil Wilayah Desa', '/profil/wilayah'],
  ['profil-sejarah', 'Sejarah Desa', '/profil/sejarah'], ['visi-misi', 'Visi dan Misi', '/profil/visi-misi'],
  ['pemerintah', 'Aparatur Desa', '/pemerintah'], ['sotk', 'SOTK', '/sotk'],
  ['listing', 'Peta Desa', '/listing'], ['galeri', 'Galeri Foto', '/galeri'],
  ['penduduk', 'Kependudukan', '/infografis/penduduk'], ['apbdes', 'APB Desa', '/infografis/apbdes'],
  ['stunting', 'Stunting', '/infografis/stunting'], ['bansos', 'Bansos', '/infografis/bansos'],
  ['indeks-desa', 'Indeks Desa', '/infografis/indeks-desa'], ['sdgs', 'SDGs', '/infografis/sdgs'],
  ['pembangunan', 'Pembangunan', '/pembangunan'], ['berita', 'Berita dan Artikel', '/berita'],
  ['wisata', 'Wisata Desa', '/wisata'], ['belanja', 'Lapak Warga', '/belanja'],
  ['pengaduan', 'Pengaduan', '/pengaduan'], ['produk-hukum', 'Produk Hukum', '/halaman/produk-hukum'],
  ['ppid', 'Informasi Publik', '/halaman/ppid']
];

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
      table.string('password_hash', 255).notNullable(); table.string('role_key', 40).notNullable().defaultTo('superadmin');
      table.timestamp('created_at').defaultTo(db.fn.now());
    });
  }
  if (!await db.schema.hasColumn('admins', 'role_key')) {
    await db.schema.alterTable('admins', table => table.string('role_key', 40).notNullable().defaultTo('superadmin'));
  }
  if (!await db.schema.hasColumn('admins', 'updated_at')) {
    await db.schema.alterTable('admins', table => table.timestamp('updated_at').nullable());
  }
  if (!await db.schema.hasColumn('admins', 'is_active')) {
    await db.schema.alterTable('admins', table => table.boolean('is_active').notNullable().defaultTo(true));
  }
  if (!await db.schema.hasColumn('admins', 'deleted_at')) {
    await db.schema.alterTable('admins', table => table.timestamp('deleted_at').nullable());
  }
  for (const [column, length] of [['display_name', 160], ['email', 254], ['avatar_path', 255]]) {
    if (!await db.schema.hasColumn('admins', column)) {
      await db.schema.alterTable('admins', table => table.string(column, length).nullable());
    }
  }
  if (!await db.schema.hasTable('admin_roles')) {
    await db.schema.createTable('admin_roles', table => {
      table.string('role_key', 40).primary(); table.string('label', 100).notNullable();
      table.text('permissions').notNullable(); table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  if (!await db.schema.hasTable('role_permissions')) {
    await db.schema.createTable('role_permissions', table => {
      table.increments('id').primary(); table.string('role_key', 40).notNullable().index();
      table.string('module_key', 60).notNullable(); table.boolean('enabled').notNullable().defaultTo(false);
      table.boolean('can_view').notNullable().defaultTo(false); table.boolean('can_edit').notNullable().defaultTo(false);
      table.boolean('can_delete').notNullable().defaultTo(false); table.timestamp('updated_at').defaultTo(db.fn.now());
      table.unique(['role_key', 'module_key']);
    });
  }
  await db('admin_roles').insert([
    { role_key: 'superadmin', label: 'Super Admin', permissions: JSON.stringify(['*']) },
    { role_key: 'operator', label: 'Operator', permissions: JSON.stringify(['administrasi.read', 'administrasi.write', 'pelayanan.read', 'pelayanan.write', 'perpajakan.read', 'perpajakan.write', 'bansos.read', 'bansos.write', 'resepsionis.read', 'resepsionis.write']) }
  ]).onConflict('role_key').ignore();
  if (!await db.schema.hasTable('activity_logs')) {
    await db.schema.createTable('activity_logs', table => {
      table.increments('id').primary(); table.integer('admin_id').unsigned().nullable().index();
      table.string('username', 80).nullable().index(); table.string('module', 60).notNullable().index();
      table.string('action', 40).notNullable().index(); table.string('summary', 500).nullable();
      table.string('ip_address', 80).nullable(); table.text('metadata').nullable();
      table.timestamp('created_at').defaultTo(db.fn.now()).index();
    });
  }
  const operatorRole = await db('admin_roles').where({ role_key: 'operator' }).first();
  try {
    const operatorPermissions = JSON.parse(operatorRole?.permissions || '[]');
    const stageThreePermissions = ['perpajakan.write', 'bansos.write'];
    if (Array.isArray(operatorPermissions) && stageThreePermissions.some(permission => !operatorPermissions.includes(permission))) {
      await db('admin_roles').where({ role_key: 'operator' }).update({ permissions: JSON.stringify([...new Set([...operatorPermissions, ...stageThreePermissions])]), updated_at: db.fn.now() });
    }
  } catch (_error) { }
  if (!await db.schema.hasTable('keluarga')) {
    await db.schema.createTable('keluarga', table => {
      table.increments('id').primary(); table.string('no_kk', 16).notNullable().unique();
      table.string('kepala_keluarga', 160).nullable();
      table.string('alamat', 255).nullable(); table.string('rt', 3).nullable(); table.string('rw', 3).nullable();
      table.string('desa', 100).nullable(); table.string('kecamatan', 100).nullable();
      table.string('dusun', 100).nullable(); table.string('status_kependudukan', 20).notNullable().defaultTo('aktif');
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
    });
  }
  for (const column of ['kepala_keluarga', 'desa', 'kecamatan', 'deleted_at']) {
    if (!await db.schema.hasColumn('keluarga', column)) {
      await db.schema.alterTable('keluarga', table => column === 'deleted_at' ? table.timestamp(column).nullable() : table.string(column, column === 'kepala_keluarga' ? 160 : 100).nullable());
    }
  }
  if (!await db.schema.hasTable('penduduk')) {
    await db.schema.createTable('penduduk', table => {
      table.increments('id').primary(); table.integer('keluarga_id').unsigned().nullable().index();
      table.string('nik', 16).notNullable().unique(); table.string('no_kk', 16).nullable().index();
      table.string('nama_lengkap', 160).notNullable(); table.string('tempat_lahir', 100).nullable();
      table.date('tanggal_lahir').nullable(); table.string('jenis_kelamin', 1).nullable();
      table.string('alamat', 255).nullable(); table.string('rt', 3).nullable(); table.string('rw', 3).nullable();
      table.string('dusun', 100).nullable(); table.string('agama', 40).nullable(); table.string('pendidikan', 100).nullable();
      table.string('pekerjaan', 120).nullable(); table.string('status_perkawinan', 40).nullable(); table.string('hubungan_keluarga', 50).nullable();
      table.string('status_kependudukan', 20).notNullable().defaultTo('aktif');
      table.string('status_hidup', 20).notNullable().defaultTo('hidup');
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
      table.foreign('keluarga_id').references('id').inTable('keluarga').onDelete('SET NULL');
    });
  }
  for (const column of ['agama', 'hubungan_keluarga', 'deleted_at']) {
    if (!await db.schema.hasColumn('penduduk', column)) {
      await db.schema.alterTable('penduduk', table => column === 'deleted_at' ? table.timestamp(column).nullable() : table.string(column, column === 'agama' ? 40 : 50).nullable());
    }
  }
  if (!await db.schema.hasTable('surat_layanan')) {
    await db.schema.createTable('surat_layanan', table => {
      table.increments('id').primary(); table.integer('penduduk_id').unsigned().nullable().index();
      table.integer('keluarga_id').unsigned().nullable().index(); table.string('nomor_referensi', 80).nullable().unique();
      table.string('pemohon_nik', 16).nullable().index(); table.string('pemohon_nama', 160).nullable(); table.string('pemohon_kontak', 40).nullable();
      table.string('jenis_layanan', 120).notNullable(); table.text('keperluan').nullable(); table.text('data_pendukung').nullable();
      table.string('nomor_surat', 100).nullable().unique(); table.string('status', 30).notNullable().defaultTo('Menunggu Verifikasi');
      table.text('catatan').nullable(); table.text('catatan_verifikasi').nullable(); table.string('lampiran_path', 255).nullable();
      table.integer('diproses_oleh').unsigned().nullable(); table.timestamp('diajukan_pada').defaultTo(db.fn.now());
      table.timestamp('selesai_pada').nullable(); table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
      table.foreign('penduduk_id').references('id').inTable('penduduk').onDelete('SET NULL');
      table.foreign('keluarga_id').references('id').inTable('keluarga').onDelete('SET NULL');
    });
  }
  for (const [column, type] of [['pemohon_nik', 'string'], ['pemohon_nama', 'string'], ['pemohon_kontak', 'string'], ['keperluan', 'text'], ['data_pendukung', 'text'], ['nomor_surat', 'string'], ['catatan_verifikasi', 'text'], ['lampiran_path', 'string'], ['diproses_oleh', 'integer'], ['updated_at', 'timestamp'], ['deleted_at', 'timestamp']]) {
    if (!await db.schema.hasColumn('surat_layanan', column)) {
      await db.schema.alterTable('surat_layanan', table => {
        if (type === 'string') table.string(column, column === 'pemohon_nik' ? 16 : column === 'nomor_surat' ? 100 : column === 'lampiran_path' ? 255 : 160).nullable();
        else table[type](column).nullable();
      });
    }
  }
  if (!await db.schema.hasTable('agenda_surat')) {
    await db.schema.createTable('agenda_surat', table => {
      table.increments('id').primary(); table.string('arah', 10).notNullable().index(); table.integer('nomor_agenda').notNullable();
      table.string('nomor_surat', 100).nullable(); table.date('tanggal_surat').nullable(); table.date('tanggal_terima').nullable();
      table.string('asal', 180).nullable(); table.string('tujuan', 180).nullable(); table.string('perihal', 255).notNullable();
      table.text('keterangan').nullable(); table.string('lampiran_path', 255).nullable(); table.integer('dicatat_oleh').unsigned().nullable();
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
      table.unique(['arah', 'nomor_agenda']);
    });
  }
  if (!await db.schema.hasTable('administration_records')) {
    await db.schema.createTable('administration_records', table => {
      table.increments('id').primary(); table.string('book_key', 80).notNullable().index();
      table.text('record_data').notNullable(); table.integer('created_by').unsigned().nullable();
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
    });
  }
  if (!await db.schema.hasTable('pbb_sppt')) {
    await db.schema.createTable('pbb_sppt', table => {
      table.increments('id').primary(); table.integer('penduduk_id').unsigned().nullable().index();
      table.integer('keluarga_id').unsigned().nullable().index(); table.string('nop', 40).notNullable();
      table.string('nama_wajib_pajak', 160).nullable(); table.string('alamat_objek_pajak', 255).nullable();
      table.string('dusun', 100).nullable(); table.string('rt', 3).nullable(); table.string('rw', 3).nullable();
      table.decimal('luas_bumi', 14, 2).nullable(); table.decimal('luas_bangunan', 14, 2).nullable();
      table.integer('tahun_pajak').notNullable(); table.decimal('jumlah_pajak', 14, 2).notNullable().defaultTo(0);
      table.decimal('jumlah_bayar', 14, 2).notNullable().defaultTo(0); table.date('jatuh_tempo').nullable(); table.date('tanggal_bayar').nullable();
      table.string('status', 30).notNullable().defaultTo('Belum Bayar'); table.text('catatan').nullable();
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
      table.unique(['nop', 'tahun_pajak']);
      table.foreign('penduduk_id').references('id').inTable('penduduk').onDelete('SET NULL');
      table.foreign('keluarga_id').references('id').inTable('keluarga').onDelete('SET NULL');
    });
  }
  try { await db.schema.alterTable('pbb_sppt', table => table.index(['tahun_pajak', 'status', 'dusun'], 'pbb_sppt_filter_index')); } catch (_error) { }
  for (const [column, type, length] of [['nama_wajib_pajak', 'string', 160], ['alamat_objek_pajak', 'string', 255], ['dusun', 'string', 100], ['rt', 'string', 3], ['rw', 'string', 3], ['luas_bumi', 'decimal'], ['luas_bangunan', 'decimal'], ['tanggal_bayar', 'date'], ['catatan', 'text'], ['deleted_at', 'timestamp'], ['nomor_bidang', 'string', 40], ['nomor_blok', 'string', 40], ['buku', 'string', 20], ['batas_utara', 'string', 255], ['batas_timur', 'string', 255], ['batas_selatan', 'string', 255], ['batas_barat', 'string', 255], ['njop_bumi', 'decimal'], ['njop_bangunan', 'decimal'], ['njop_tidak_kena_pajak', 'decimal'], ['njkp_percent', 'decimal'], ['faktor_pengurang', 'decimal'], ['latitude', 'decimal'], ['longitude', 'decimal'], ['coordinate_polygon', 'text'], ['dibayar_tanpa_denda', 'decimal']]) {
    if (!await db.schema.hasColumn('pbb_sppt', column)) {
      await db.schema.alterTable('pbb_sppt', table => {
        if (type === 'string') table.string(column, length).nullable();
        else if (type === 'decimal') table.decimal(column, 14, 2).nullable();
        else table[type](column).nullable();
      });
    }
  }
  if (!await db.schema.hasTable('pbb_payments')) {
    await db.schema.createTable('pbb_payments', table => {
      table.increments('id').primary(); table.integer('sppt_id').unsigned().notNullable().index();
      table.string('reference', 40).notNullable().unique(); table.date('payment_date').notNullable();
      table.decimal('pokok', 14, 2).notNullable().defaultTo(0); table.decimal('denda', 14, 2).notNullable().defaultTo(0);
      table.decimal('total', 14, 2).notNullable().defaultTo(0); table.text('note').nullable();
      table.integer('received_by').unsigned().nullable(); table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
      table.foreign('sppt_id').references('id').inTable('pbb_sppt').onDelete('CASCADE');
    });
  }
  if (!await db.schema.hasTable('pbb_settings')) {
    await db.schema.createTable('pbb_settings', table => {
      table.string('setting_key', 80).primary(); table.text('setting_value').notNullable(); table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  await db('pbb_settings').insert([
    { setting_key: 'active_year', setting_value: String(new Date().getFullYear()) },
    { setting_key: 'deadline', setting_value: `${new Date().getFullYear()}-08-31` },
    { setting_key: 'monthly_fine_percent', setting_value: '2' },
    { setting_key: 'njkp_percent', setting_value: '20' },
    { setting_key: 'bapenda_address', setting_value: 'Jalan Suka Bumi' },
    { setting_key: 'nop_prefix', setting_value: '35-24-040-009' },
    { setting_key: 'minimum_receipt', setting_value: '3000' },
    { setting_key: 'max_fine_months', setting_value: '24' }
  ]).onConflict('setting_key').ignore();

  if (!await db.schema.hasTable('bansos_penerima')) {
    await db.schema.createTable('bansos_penerima', table => {
      table.increments('id').primary(); table.integer('penduduk_id').unsigned().nullable().index();
      table.integer('keluarga_id').unsigned().nullable().index(); table.string('nik', 16).nullable().index();
      table.string('no_kk', 16).nullable().index(); table.string('nama_penerima', 160).nullable();
      table.string('dusun', 100).nullable(); table.string('rt', 3).nullable(); table.string('rw', 3).nullable();
      table.string('nama_program', 160).notNullable(); table.integer('tahun').notNullable();
      table.string('status', 40).notNullable().defaultTo('Aktif'); table.text('catatan').nullable();
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
      table.foreign('penduduk_id').references('id').inTable('penduduk').onDelete('SET NULL');
      table.foreign('keluarga_id').references('id').inTable('keluarga').onDelete('SET NULL');
    });
  }
  try { await db.schema.alterTable('bansos_penerima', table => table.index(['nama_program', 'status', 'dusun'], 'bansos_filter_index')); } catch (_error) { }
  for (const [column, type, length] of [['nik', 'string', 16], ['no_kk', 'string', 16], ['nama_penerima', 'string', 160], ['dusun', 'string', 100], ['rt', 'string', 3], ['rw', 'string', 3], ['updated_at', 'timestamp'], ['deleted_at', 'timestamp']]) {
    if (!await db.schema.hasColumn('bansos_penerima', column)) {
      await db.schema.alterTable('bansos_penerima', table => type === 'string' ? table.string(column, length).nullable() : table.timestamp(column).nullable());
    }
  }
  if (!await db.schema.hasTable('bansos_penyaluran')) {
    await db.schema.createTable('bansos_penyaluran', table => {
      table.increments('id').primary(); table.integer('penerima_id').unsigned().notNullable().index();
      table.string('periode', 80).notNullable(); table.date('tanggal_salur').nullable();
      table.decimal('nominal', 14, 2).nullable(); table.string('bentuk_barang', 180).nullable();
      table.string('status', 30).notNullable().defaultTo('Tersalurkan'); table.text('catatan').nullable();
      table.string('bukti_path', 255).nullable(); table.integer('disalurkan_oleh').unsigned().nullable();
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
      table.foreign('penerima_id').references('id').inTable('bansos_penerima').onDelete('CASCADE');
    });
  }
  if (!await db.schema.hasTable('buku_tamu')) {
    await db.schema.createTable('buku_tamu', table => {
      table.increments('id').primary(); table.integer('penduduk_id').unsigned().nullable().index();
      table.string('nama_tamu', 160).notNullable(); table.string('instansi', 160).nullable(); table.string('asal', 180).nullable();
      table.string('alamat_tamu', 255).nullable(); table.string('telepon', 40).nullable();
      table.string('tujuan', 255).notNullable(); table.string('unit_tujuan', 120).nullable(); table.string('pejabat_tujuan', 120).nullable();
      table.string('status', 40).notNullable().defaultTo('Sedang Berkunjung');
      table.string('foto_path', 255).nullable(); table.string('tanda_tangan_path', 255).nullable();
      table.timestamp('waktu_masuk').defaultTo(db.fn.now()); table.timestamp('waktu_keluar').nullable();
      table.timestamp('updated_at').defaultTo(db.fn.now()); table.timestamp('deleted_at').nullable();
      table.foreign('penduduk_id').references('id').inTable('penduduk').onDelete('SET NULL');
    });
  }
  try { await db.schema.alterTable('buku_tamu', table => table.index(['waktu_masuk', 'status'], 'buku_tamu_filter_index')); } catch (_error) { }
  for (const [column, length] of [['instansi', 160], ['asal', 180], ['alamat_tamu', 255], ['pejabat_tujuan', 120], ['status', 40], ['foto_path', 255], ['tanda_tangan_path', 255]]) {
    if (!await db.schema.hasColumn('buku_tamu', column)) await db.schema.alterTable('buku_tamu', table => table.string(column, length).nullable());
  }
  for (const column of ['updated_at', 'deleted_at']) {
    if (!await db.schema.hasColumn('buku_tamu', column)) await db.schema.alterTable('buku_tamu', table => table.timestamp(column).nullable());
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
      table.string('attachment', 255).nullable();
      table.string('status', 30).notNullable().defaultTo('Menunggu'); table.text('reply').nullable();
      table.timestamp('created_at').defaultTo(db.fn.now()); table.timestamp('updated_at').defaultTo(db.fn.now());
      table.timestamp('deleted_at').nullable();
    });
  }
  if (!await db.schema.hasColumn('complaints', 'deleted_at')) {
    await db.schema.alterTable('complaints', table => table.timestamp('deleted_at').nullable());
  }
  if (!await db.schema.hasColumn('complaints', 'attachment')) {
    await db.schema.alterTable('complaints', table => table.string('attachment', 255).nullable());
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
    await db('admins').insert({ username: process.env.ADMIN_USERNAME || 'admin', password_hash: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'barowa123', 12), role_key: 'superadmin' });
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

async function getPopulationSummary() {
  const active = query => query.where({ status_kependudukan: 'aktif', status_hidup: 'hidup' }).whereNull('deleted_at');
  const [total, male, female, households, moved, deceased, education, marital] = await Promise.all([
    active(db('penduduk')).count({ total: '*' }).first(),
    active(db('penduduk')).where({ jenis_kelamin: 'L' }).count({ total: '*' }).first(),
    active(db('penduduk')).where({ jenis_kelamin: 'P' }).count({ total: '*' }).first(),
    db('keluarga').where({ status_kependudukan: 'aktif' }).whereNull('deleted_at').count({ total: '*' }).first(),
    db('penduduk').where({ status_kependudukan: 'pindah' }).whereNull('deleted_at').count({ total: '*' }).first(),
    db('penduduk').where({ status_hidup: 'meninggal' }).whereNull('deleted_at').count({ total: '*' }).first(),
    active(db('penduduk')).whereNotNull('pendidikan').whereNot('pendidikan', '').select('pendidikan as label').count({ total: '*' }).groupBy('pendidikan').orderBy('pendidikan'),
    active(db('penduduk')).whereNotNull('status_perkawinan').whereNot('status_perkawinan', '').select('status_perkawinan as label').count({ total: '*' }).groupBy('status_perkawinan').orderBy('status_perkawinan')
  ]);
  return {
    total: Number(total.total || 0), laki_laki: Number(male.total || 0), perempuan: Number(female.total || 0),
    kepala_keluarga: Number(households.total || 0), pindah: Number(moved.total || 0), meninggal: Number(deceased.total || 0),
    pendidikan: education.map(row => ({ label: row.label, total: Number(row.total || 0) })),
    status_perkawinan: marital.map(row => ({ label: row.label, total: Number(row.total || 0) }))
  };
}

function parseAdministrationRecord(record) {
  try { return JSON.parse(record.record_data || '{}'); } catch (_error) { return {}; }
}

async function getAdministrationDashboard(summary) {
  const [records, temporary, agendaCount, residents] = await Promise.all([
    db('administration_records').whereNull('deleted_at').select('book_key', 'record_data'),
    db('penduduk').where({ status_kependudukan: 'sementara' }).whereNull('deleted_at').count({ total: '*' }).first(),
    db('agenda_surat').whereNull('deleted_at').count({ total: '*' }).first(),
    db('penduduk').where({ status_kependudukan: 'aktif', status_hidup: 'hidup' }).whereNull('deleted_at').whereNotNull('tanggal_lahir').select('jenis_kelamin', 'tanggal_lahir')
  ]);
  const counts = new Map();
  const totals = new Map();
  records.forEach(record => {
    counts.set(record.book_key, (counts.get(record.book_key) || 0) + 1);
    const data = parseAdministrationRecord(record);
    for (const field of ['luas_m2', 'nilai']) {
      const amount = Number(data[field]);
      if (Number.isFinite(amount)) totals.set(`${record.book_key}:${field}`, (totals.get(`${record.book_key}:${field}`) || 0) + amount);
    }
  });
  const value = key => counts.get(key) || 0;
  const amount = (key, field) => totals.get(`${key}:${field}`) || 0;
  const general = [
    ['Peraturan Desa', value('peraturan-desa')], ['Keputusan Kepala Desa', value('keputusan-kades')], ['Inventaris Desa', value('inventaris-desa')],
    ['Aparat Pemerintah Desa', value('aparat-desa')], ['Buku Agenda', value('agenda')], ['Surat Tercatat', Number(agendaCount.total || 0)],
    ['Lembaran & Berita Desa', value('lembaran-desa')], ['Tanah Kas Desa', amount('tanah-kas-desa', 'luas_m2'), 'm²'], ['Luas Tanah Desa', amount('tanah-desa', 'luas_m2'), 'm²']
  ];
  const population = [
    ['Jumlah Total Penduduk', summary.total], ['Laki-Laki', summary.laki_laki], ['Perempuan', summary.perempuan],
    ['Kepala Keluarga', summary.kepala_keluarga], ['Penduduk Sementara', Number(temporary.total || 0) + value('penduduk-sementara')], ['Mutasi Penduduk', summary.pindah]
  ];
  const finance = [['APB Desa', value('apb-desa')], ['RAB Desa', value('rab-desa')], ['Kas Kegiatan', value('kas-kegiatan')], ['Kas Umum', value('kas-umum')], ['Kas Pembantu', value('kas-pembantu')], ['Buku Bank Desa', value('bank-desa')]];
  const development = [['RKP Desa', value('rkp-desa')], ['Kegiatan Desa', value('kegiatan-pembangunan')], ['KPM Desa', value('kpm-desa')]];
  const institutions = [['Lembaga Desa', value('lembaga-desa')], ['Anggota PKK', value('anggota-pkk')], ['Anggota BPD', value('anggota-bpd')], ['Keputusan BPD', value('keputusan-bpd')], ['Kegiatan BPD', value('kegiatan-bpd')], ['Agenda BPD', value('agenda-bpd')]];
  const ageLabels = ['0-4', '5-9', '10-14', '15-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '75+'];
  const pyramid = ageLabels.map(label => ({ label, laki_laki: 0, perempuan: 0 }));
  const today = new Date();
  residents.forEach(resident => {
    const birth = new Date(`${String(resident.tanggal_lahir).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(birth.getTime())) return;
    let age = today.getFullYear() - birth.getFullYear();
    if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age -= 1;
    if (age < 0) return;
    const band = pyramid[Math.min(Math.floor(age / 5), pyramid.length - 1)];
    if (resident.jenis_kelamin === 'L') band.laki_laki += 1;
    if (resident.jenis_kelamin === 'P') band.perempuan += 1;
  });
  const malePercent = summary.total ? Math.round((summary.laki_laki / summary.total) * 100) : 50;
  const maxAgeCount = Math.max(1, ...pyramid.flatMap(row => [row.laki_laki, row.perempuan]));
  return { general, population, finance, development, institutions, pyramid, malePercent, femalePercent: 100 - malePercent, maxAgeCount, records: counts };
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
builtInPageSpecs.forEach(([key, defaultTitle, publicHref]) => {
  app.get(publicHref, async (req, res, next) => {
    try {
      const overrides = await getBuiltInPageOverrides();
      const override = overrides[key];
      if (!override) return next();
      if (override.status === 'deleted') return res.status(404).render('public', { page: 'not-found', pageTitle: 'Halaman tidak tersedia', navPages: [] });
      if (override.status === 'draft') return next();
      if (override.content) {
        return renderPublic(res, 'custom-page', {
          item: { kind: 'halaman', title: override.title || defaultTitle, slug: override.slug || slugify(defaultTitle), content: sanitizePageBuilderContent(override.content) },
          publicDocuments: [], pageTitle: override.title || defaultTitle, pageBanner: null
        });
      }
      return next();
    } catch (error) { next(error); }
  });
});
app.use('/theme', express.static(path.join(root, 'politaro', 'assets')));
app.use('/vendor/chart.js', express.static(path.join(root, 'node_modules', 'chart.js', 'dist')));
app.use('/vendor/leaflet', express.static(path.join(root, 'node_modules', 'leaflet', 'dist')));
const sessionMaxAge = Math.max(1000 * 60 * 15, Number(process.env.SESSION_MAX_AGE_MS || 1000 * 60 * 60 * 12));
const sessionCookieSecure = process.env.SESSION_COOKIE_SECURE
  ? process.env.SESSION_COOKIE_SECURE === 'true'
  : process.env.NODE_ENV === 'production';
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(session({
  name: 'panyingkiran.sid', secret: process.env.SESSION_SECRET || 'development-secret-change-before-deploy',
  resave: false, rolling: true, saveUninitialized: false,
  store: new ConnectSessionKnexStore({ knex: db, tableName: 'sessions', createTable: true }),
  cookie: { httpOnly: true, sameSite: 'lax', secure: sessionCookieSecure, path: '/', maxAge: sessionMaxAge }
}));
app.use(async (req, res, next) => {
  if (req.path.startsWith('/admin') || req.path.startsWith('/api/')) {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');
  }
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  res.locals.csrfToken = req.session.csrfToken;
  res.locals.admin = req.session.admin || null;
  res.locals.adminCan = permission => adminHasPermission(res.locals.admin, permission);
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
const complaintAttachmentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf' };
    const extension = path.extname(file.originalname).toLowerCase();
    if (allowed[extension] === file.mimetype) return cb(null, true);
    const error = new Error('Lampiran harus berupa foto JPG, PNG, WebP, atau dokumen PDF.');
    error.status = 400;
    cb(error);
  }
});
const privateAttachmentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, privateUploadDir),
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, cb) => {
    const allowed = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
    if (allowed[path.extname(file.originalname).toLowerCase()] === file.mimetype) return cb(null, true);
    const error = new Error('Lampiran harus berupa JPG, PNG, WebP, atau PDF.');
    error.status = 400;
    cb(error);
  }
});
const csvFileUpload = multer({
  storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => path.extname(file.originalname).toLowerCase() === '.csv'
    ? cb(null, true)
    : cb(Object.assign(new Error('Pilih file CSV.'), { status: 400 }))
});
function parseCsv(input) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  const text = String(input || '').replace(/^\uFEFF/, '');
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted && character === '"' && text[index + 1] === '"') { value += '"'; index += 1; }
    else if (character === '"') quoted = !quoted;
    else if (!quoted && character === ',') { row.push(value); value = ''; }
    else if (!quoted && (character === '\n' || character === '\r')) {
      row.push(value); value = '';
      if (row.some(cell => cell.trim())) rows.push(row);
      row = [];
      if (character === '\r' && text[index + 1] === '\n') index += 1;
    } else value += character;
  }
  if (quoted) throw new Error('Tanda kutip CSV tidak berpasangan.');
  row.push(value);
  if (row.some(cell => cell.trim())) rows.push(row);
  return rows;
}
function csvEscape(value) {
  let text = String(value ?? '');
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
function verifyPrivateUploadCsrf(req, res, next) {
  const sent = String(req.body._csrf || '');
  const expected = String(req.session.csrfToken || '');
  if (!sent || sent.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(expected))) {
    if (req.file?.path) fs.promises.unlink(req.file.path).catch(() => {});
    for (const file of Object.values(req.files || {}).flat()) if (file?.path) fs.promises.unlink(file.path).catch(() => {});
    return res.status(403).send('Sesi formulir tidak valid. Muat ulang halaman dan coba kembali.');
  }
  next();
}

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
function wantsJson(req) {
  return req.xhr || req.get('accept')?.includes('application/json') || req.path.startsWith('/api/');
}
function requireAdmin(req, res, next) {
  if (!req.session.admin) {
    if (wantsJson(req)) return res.status(401).json({ authenticated: false, error: 'Sesi login tidak aktif.' });
    return res.redirect(`/admin?returnTo=${encodeURIComponent(safeReturnTo(req.originalUrl, '/gate/menu'))}`);
  }
  next();
}
function requirePermission(permission) {
  return async (req, res, next) => {
    if (!req.session.admin) {
      if (wantsJson(req)) return res.status(401).json({ authenticated: false, error: 'Sesi login tidak aktif.' });
      return res.redirect(`/admin?returnTo=${encodeURIComponent(safeReturnTo(req.originalUrl, '/gate/menu'))}`);
    }
    if (req.session.admin.role_key === 'superadmin') return next();
    const [moduleKey, action = 'view'] = String(permission).split('.');
    const rolePermission = await db('role_permissions').where({ role_key: req.session.admin.role_key, module_key: moduleKey }).first();
    if (rolePermission) {
      const allowed = rolePermission.enabled && (action === 'view' ? rolePermission.can_view : action === 'edit' || action === 'write' ? rolePermission.can_edit : action === 'delete' ? rolePermission.can_delete : false);
      if (allowed) return next();
      return res.status(403).send('Akses tidak diizinkan.');
    }
    if (!adminHasPermission(req.session.admin, permission)) return res.status(403).send('Akses tidak diizinkan.');
    next();
  };
}
function safeReturnTo(value, fallback = '/gate/menu') {
  const target = String(value || '').trim();
  if (!target.startsWith('/') || target.startsWith('//') || target.includes('\\')) return fallback;
  const pathname = target.split(/[?#]/, 1)[0];
  if (pathname === '/login' || pathname === '/admin/login') return fallback;
  return target.slice(0, 2000);
}
function adminHasPermission(admin, permission) {
  const permissions = admin && Array.isArray(admin.permissions) ? admin.permissions : ['*'];
  return permissions.includes('*') || permissions.includes(permission);
}
function flash(req, message) { req.session.notice = message; }
async function recordActivity(req, module, action, summary, metadata = {}) {
  try {
    await db('activity_logs').insert({
      admin_id: req.session?.admin?.id || null,
      username: req.session?.admin?.username || null,
      module: String(module).slice(0, 60),
      action: String(action).slice(0, 40),
      summary: String(summary || '').slice(0, 500),
      ip_address: String(req.ip || '').slice(0, 80),
      metadata: JSON.stringify(metadata).slice(0, 4000),
      created_at: db.fn.now()
    });
  } catch (error) { console.error('Gagal mencatat audit log:', error.message); }
}
function publicPageLocals(res, page, locals = {}) {
  return {
    page, pageTitle: 'Desa Panyingkiran', profile: res.locals.profile || null, navPages: res.locals.navPages || [], themeColor: res.locals.themeColor || '#267f69', headerMenus: res.locals.headerMenus || headerMenuDefaults, banners: [], greeting: null, news: [], potentials: [],
    tourism: [], products: [], budget: [], people: [], population: null, collection: null, items: [],
    selectedCategory: '', item: null, related: [], infographicTabs: [], infographicYearOptions: [], infographic: null, chartData: null,
    searchTerm: '', searchResults: [], homeSections: [], homeWidgets: [], homeBannerImages: [], populationSummary: null, submittedReference: null, formError: null,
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


app.get('/gate/menu', requireAdmin, async (req, res, next) => {
  try {
    const account = await db('admins').where({ id: req.session.admin.id }).first();
    const profile = {
      username: account?.username || req.session.admin.username,
      display_name: account?.display_name || account?.username || req.session.admin.username,
      email: account?.email || '',
      avatar_path: account?.avatar_path || ''
    };
    req.session.admin = { ...req.session.admin, ...profile };
    res.render('gate-menu', { pageTitle: 'Menu Modul Desa', profile, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.post('/gate/profile', requireAdmin, upload.single('avatar'), verifyCsrf, async (req, res, next) => {
  try {
    const adminId = req.session.admin.id;
    const current = await db('admins').where({ id: adminId }).first();
    if (!current) return res.status(404).send('Akun tidak ditemukan.');

    const displayName = String(req.body.display_name || '').trim().slice(0, 160);
    const email = String(req.body.email || '').trim().slice(0, 254);
    const username = String(req.body.username || '').trim().slice(0, 80);
    if (!displayName || !username) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Nama akun dan nama pengguna wajib diisi.');
      return res.redirect('/gate/menu');
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Format email akun tidak valid.');
      return res.redirect('/gate/menu');
    }
    const duplicate = await db('admins').where({ username }).whereNot({ id: adminId }).first();
    if (duplicate) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Nama pengguna sudah digunakan akun lain.');
      return res.redirect('/gate/menu');
    }

    const passwordOld = String(req.body.password_old || '');
    const passwordNew = String(req.body.password_new || '');
    const passwordConfirm = String(req.body.password_confirm || '');
    if (passwordNew || passwordConfirm || passwordOld) {
      if (!passwordOld || !passwordNew || passwordNew !== passwordConfirm) {
        if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
        flash(req, 'Password lama wajib diisi dan password baru harus sama dengan konfirmasi.');
        return res.redirect('/gate/menu');
      }
      if (!bcrypt.compareSync(passwordOld, current.password_hash)) {
        if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
        flash(req, 'Password lama tidak sesuai.');
        return res.redirect('/gate/menu');
      }
      if (passwordNew.length < 8) {
        if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
        flash(req, 'Password baru minimal 8 karakter.');
        return res.redirect('/gate/menu');
      }
    }

    const values = { username, display_name: displayName, email: email || null, updated_at: db.fn.now() };
    if (req.file?.path) values.avatar_path = `/uploads/${path.basename(req.file.filename)}`;
    if (passwordNew) values.password_hash = bcrypt.hashSync(passwordNew, 12);
    await db('admins').where({ id: adminId }).update(values);

    req.session.admin = { ...req.session.admin, username, display_name: displayName, email: email || '', avatar_path: values.avatar_path || req.session.admin.avatar_path || '' };
    flash(req, 'Profil akun berhasil diperbarui.');
    res.redirect('/gate/menu');
  } catch (error) { next(error); }
});

app.get('/administrasi', requirePermission('administrasi.read'), async (req, res, next) => {
  try {
    const searchTerm = String(req.query.q || '').trim().slice(0, 100);
    const statusFilter = String(req.query.status || '').trim().slice(0, 20);
    const areaFilter = String(req.query.area || '').trim().slice(0, 100);
    const residentQuery = db('penduduk as p').leftJoin('keluarga as k', 'p.keluarga_id', 'k.id')
      .select('p.*', 'k.kepala_keluarga as kepala_keluarga').whereNull('p.deleted_at');
    if (searchTerm) {
      const pattern = `%${searchTerm}%`;
      residentQuery.andWhere(query => query.where('p.nik', 'like', pattern).orWhere('p.nama_lengkap', 'like', pattern).orWhere('p.no_kk', 'like', pattern));
    }
    if (statusFilter) residentQuery.andWhere('p.status_kependudukan', statusFilter);
    if (areaFilter) residentQuery.andWhere(query => query.where('p.dusun', 'like', `%${areaFilter}%`).orWhere('p.rt', 'like', `%${areaFilter}%`).orWhere('p.rw', 'like', `%${areaFilter}%`));
    const [families, residents, summary, agendas] = await Promise.all([
      db('keluarga').whereNull('deleted_at').orderBy('id', 'desc').limit(1000),
      residentQuery.orderBy('p.id', 'desc').limit(500),
      getPopulationSummary(),
      db('agenda_surat').whereNull('deleted_at').orderBy('created_at', 'desc').limit(200)
    ]);
    const dashboard = await getAdministrationDashboard(summary);
    res.render('admin-administration', {
      page: 'digital-administration', pageTitle: 'Administrasi Desa', resourceType: '', mode: 'dashboard', dashboard,
      books: administrationBooks,
      families, residents, summary, agendas, searchTerm, statusFilter, areaFilter,
      editableFamily: null, editableResident: null, csrfToken: res.locals.csrfToken
    });
  } catch (error) { next(error); }
});

app.get('/administrasi/penduduk', requirePermission('administrasi.read'), async (req, res, next) => {
  try {
    const searchTerm = String(req.query.q || '').trim().slice(0, 100);
    const statusFilter = String(req.query.status || '').trim().slice(0, 20);
    const areaFilter = String(req.query.area || '').trim().slice(0, 100);
    const residentQuery = db('penduduk as p').leftJoin('keluarga as k', 'p.keluarga_id', 'k.id').select('p.*', 'k.kepala_keluarga as kepala_keluarga').whereNull('p.deleted_at');
    if (searchTerm) {
      const pattern = `%${searchTerm}%`;
      residentQuery.andWhere(query => query.where('p.nik', 'like', pattern).orWhere('p.nama_lengkap', 'like', pattern).orWhere('p.no_kk', 'like', pattern));
    }
    if (statusFilter) residentQuery.andWhere('p.status_kependudukan', statusFilter);
    if (areaFilter) residentQuery.andWhere(query => query.where('p.dusun', 'like', `%${areaFilter}%`).orWhere('p.rt', 'like', `%${areaFilter}%`).orWhere('p.rw', 'like', `%${areaFilter}%`));
    const [families, residents, summary, agendas] = await Promise.all([
      db('keluarga').whereNull('deleted_at').orderBy('no_kk').limit(1000), residentQuery.orderBy('p.nama_lengkap').limit(500),
      getPopulationSummary(), db('agenda_surat').whereNull('deleted_at').orderBy('created_at', 'desc').limit(200)
    ]);
    res.render('admin-administration', {
      pageTitle: 'Buku Induk Penduduk', mode: 'residents', books: administrationBooks,
      families, residents, summary, agendas, searchTerm, statusFilter, areaFilter,
      editableFamily: null, editableResident: null, csrfToken: res.locals.csrfToken
    });
  } catch (error) { next(error); }
});

app.get('/administrasi/klasifikasi', requirePermission('administrasi.read'), async (req, res, next) => {
  try {
    const dimension = ['agama', 'pendidikan', 'pekerjaan', 'status_perkawinan', 'jenis_kelamin', 'dusun', 'rt', 'rw', 'umur'].includes(String(req.query.by || '')) ? String(req.query.by) : 'agama';
    const filter = String(req.query.q || '').trim().slice(0, 100);
    let rows;
    if (dimension === 'umur') {
      const residents = await db('penduduk').where({ status_kependudukan: 'aktif', status_hidup: 'hidup' }).whereNull('deleted_at').whereNotNull('tanggal_lahir').select('tanggal_lahir');
      const ageCounts = new Map();
      const today = new Date();
      residents.forEach(resident => {
        const birth = new Date(`${String(resident.tanggal_lahir).slice(0, 10)}T00:00:00`);
        if (Number.isNaN(birth.getTime())) return;
        let age = today.getFullYear() - birth.getFullYear();
        if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age -= 1;
        if (age < 0) return;
        const label = age >= 75 ? '75+' : `${Math.floor(age / 5) * 5}-${Math.floor(age / 5) * 5 + 4}`;
        ageCounts.set(label, (ageCounts.get(label) || 0) + 1);
      });
      rows = [...ageCounts].map(([label, total]) => ({ label, total })).filter(row => !filter || row.label.includes(filter)).sort((a, b) => Number.parseInt(a.label, 10) - Number.parseInt(b.label, 10));
    } else {
      const query = db('penduduk').where({ status_kependudukan: 'aktif', status_hidup: 'hidup' }).whereNull('deleted_at').whereNotNull(dimension).whereNot(dimension, '');
      if (filter) query.andWhere(dimension, 'like', `%${filter}%`);
      rows = await query.select(`${dimension} as label`).count({ total: '*' }).groupBy(dimension).orderBy(dimension);
    }
    const summary = await getPopulationSummary();
    res.render('admin-administration', { pageTitle: 'Klasifikasi Data Penduduk', mode: 'classification', books: administrationBooks, summary, classification: rows, dimension, filter, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});

app.get('/administrasi/prodeskel', requirePermission('administrasi.read'), async (req, res) => {
  const summary = await getPopulationSummary();
  res.render('admin-administration', { pageTitle: 'Sinkronisasi PRODESKEL', mode: 'prodeskel', books: administrationBooks, summary, csrfToken: res.locals.csrfToken });
});

app.get('/administrasi/buku/:key/export.csv', requirePermission('administrasi.read'), async (req, res, next) => {
  try {
    const book = administrationBookMap.get(req.params.key);
    if (!book || !book.fields.length) return res.status(404).send('Buku administrasi tidak ditemukan.');
    const records = await db('administration_records').where({ book_key: book.key }).whereNull('deleted_at').orderBy('id');
    const escape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const lines = [book.fields.map(([, label]) => escape(label)).join(','), ...records.map(record => {
      const data = parseAdministrationRecord(record);
      return book.fields.map(([key]) => escape(data[key])).join(',');
    })];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${book.key}.csv"`);
    res.send(`\uFEFF${lines.join('\r\n')}`);
  } catch (error) { next(error); }
});

app.get('/administrasi/buku/:key', requirePermission('administrasi.read'), async (req, res, next) => {
  try {
    const book = administrationBookMap.get(req.params.key);
    if (!book) return res.status(404).send('Buku administrasi tidak ditemukan.');
    if (book.href) return res.redirect(book.href);
    const searchTerm = String(req.query.q || '').trim().slice(0, 100).toLocaleLowerCase('id-ID');
    const statusFilter = String(req.query.status || '').trim().slice(0, 80);
    const stored = await db('administration_records').where({ book_key: book.key }).whereNull('deleted_at').orderBy('id', 'desc').limit(1000);
    const records = stored.map(record => ({ ...record, data: parseAdministrationRecord(record) })).filter(record => {
      const matchesSearch = !searchTerm || Object.values(record.data).some(value => String(value ?? '').toLocaleLowerCase('id-ID').includes(searchTerm));
      return matchesSearch && (!statusFilter || String(record.data.status || '') === statusFilter);
    });
    const editableRecord = req.query.edit ? records.find(record => Number(record.id) === Number(req.query.edit)) || null : null;
    res.render('admin-administration', { pageTitle: book.label, mode: 'book', books: administrationBooks, book, records, editableRecord, searchTerm: req.query.q || '', statusFilter, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});

app.get('/administrasi/keluarga/:id/edit', requirePermission('administrasi.read'), async (req, res, next) => {
  try {
    const editableFamily = await db('keluarga').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!editableFamily) return res.status(404).send('Data keluarga tidak ditemukan.');
    const [families, residents, summary, agendas] = await Promise.all([
      db('keluarga').whereNull('deleted_at').orderBy('no_kk').limit(1000),
      db('penduduk as p').leftJoin('keluarga as k', 'p.keluarga_id', 'k.id').select('p.*', 'k.kepala_keluarga as kepala_keluarga').whereNull('p.deleted_at').orderBy('p.nama_lengkap').limit(500),
      getPopulationSummary(),
      db('agenda_surat').whereNull('deleted_at').orderBy('created_at', 'desc').limit(200)
    ]);
    res.render('admin-administration', { pageTitle: 'Edit Data Keluarga', mode: 'residents', books: administrationBooks, families, residents, summary, agendas, editableFamily, editableResident: null, searchTerm: '', statusFilter: '', areaFilter: '', csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});

app.get('/administrasi/penduduk/:id/edit', requirePermission('administrasi.read'), async (req, res, next) => {
  try {
    const editableResident = await db('penduduk').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!editableResident) return res.status(404).send('Data penduduk tidak ditemukan.');
    const [families, residents, summary, agendas] = await Promise.all([
      db('keluarga').whereNull('deleted_at').orderBy('no_kk').limit(1000),
      db('penduduk as p').leftJoin('keluarga as k', 'p.keluarga_id', 'k.id').select('p.*', 'k.kepala_keluarga as kepala_keluarga').whereNull('p.deleted_at').orderBy('p.nama_lengkap').limit(500),
      getPopulationSummary(),
      db('agenda_surat').whereNull('deleted_at').orderBy('created_at', 'desc').limit(200)
    ]);
    res.render('admin-administration', { pageTitle: 'Edit Data Penduduk', mode: 'residents', books: administrationBooks, families, residents, summary, agendas, editableFamily: null, editableResident, searchTerm: '', statusFilter: '', areaFilter: '', csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});

async function saveFamily(req, res, next, id = null) {
  try {
    const noKk = String(req.body.no_kk || '').replace(/\D/g, '');
    const kepalaKeluarga = String(req.body.kepala_keluarga || '').trim().slice(0, 160);
    if (!/^\d{16}$/.test(noKk) || !kepalaKeluarga) {
      flash(req, 'Nomor KK harus 16 digit dan nama kepala keluarga wajib diisi.');
      return res.redirect('/administrasi');
    }
    const duplicate = await db('keluarga').where({ no_kk: noKk }).whereNull('deleted_at').modify(query => id && query.whereNot({ id })).first();
    if (duplicate) {
      flash(req, 'Nomor KK sudah terdaftar.');
      return res.redirect('/administrasi');
    }
    const values = {
      no_kk: noKk, kepala_keluarga: kepalaKeluarga,
      alamat: String(req.body.alamat || '').trim().slice(0, 255),
      rt: String(req.body.rt || '').replace(/\D/g, '').slice(0, 3) || null,
      rw: String(req.body.rw || '').replace(/\D/g, '').slice(0, 3) || null,
      dusun: String(req.body.dusun || '').trim().slice(0, 100),
      desa: String(req.body.desa || 'Panyingkiran').trim().slice(0, 100),
      kecamatan: String(req.body.kecamatan || 'Ciamis').trim().slice(0, 100),
      updated_at: db.fn.now()
    };
    if (id) await db('keluarga').where({ id }).whereNull('deleted_at').update(values);
    else await db('keluarga').insert({ ...values, status_kependudukan: 'aktif' });
    await recordActivity(req, 'Administrasi', id ? 'ubah' : 'tambah', `${id ? 'Memperbarui' : 'Menambahkan'} keluarga ${values.no_kk}`, { no_kk: values.no_kk });
    flash(req, id ? 'Data keluarga berhasil diperbarui.' : 'Data keluarga berhasil ditambahkan.');
    res.redirect('/administrasi');
  } catch (error) { next(error); }
}

async function saveResident(req, res, next, id = null) {
  try {
    const nik = String(req.body.nik || '').replace(/\D/g, '');
    const noKk = String(req.body.no_kk || '').replace(/\D/g, '');
    const namaLengkap = String(req.body.nama_lengkap || '').trim().slice(0, 160);
    const jenisKelamin = String(req.body.jenis_kelamin || '');
    const statusKependudukan = String(req.body.status_kependudukan || 'aktif');
    const statusHidup = String(req.body.status_hidup || 'hidup');
    const tanggalLahir = String(req.body.tanggal_lahir || '').trim();
    if (!/^\d{16}$/.test(nik) || !/^\d{16}$/.test(noKk) || !namaLengkap || !['L', 'P'].includes(jenisKelamin)
      || !['aktif', 'pindah'].includes(statusKependudukan) || !['hidup', 'meninggal'].includes(statusHidup)
      || (tanggalLahir && (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalLahir) || Number.isNaN(Date.parse(tanggalLahir))))) {
      flash(req, 'Periksa kembali NIK/No. KK 16 digit, nama, jenis kelamin, tanggal lahir, dan status.');
      return res.redirect('/administrasi');
    }
    const duplicate = await db('penduduk').where({ nik }).whereNull('deleted_at').modify(query => id && query.whereNot({ id })).first();
    if (duplicate) {
      flash(req, 'NIK sudah terdaftar.');
      return res.redirect('/administrasi');
    }
    const family = await db('keluarga').where({ no_kk: noKk }).whereNull('deleted_at').first();
    if (!family) {
      flash(req, 'No. KK belum terdaftar. Tambahkan data keluarga terlebih dahulu.');
      return res.redirect('/administrasi');
    }
    const values = {
      keluarga_id: family.id, nik, no_kk: noKk, nama_lengkap: namaLengkap,
      tempat_lahir: String(req.body.tempat_lahir || '').trim().slice(0, 100), tanggal_lahir: tanggalLahir || null,
      jenis_kelamin: jenisKelamin, alamat: String(req.body.alamat || family.alamat || '').trim().slice(0, 255),
      rt: String(req.body.rt || family.rt || '').replace(/\D/g, '').slice(0, 3) || null,
      rw: String(req.body.rw || family.rw || '').replace(/\D/g, '').slice(0, 3) || null,
      dusun: String(req.body.dusun || family.dusun || '').trim().slice(0, 100),
      agama: String(req.body.agama || '').trim().slice(0, 40), pendidikan: String(req.body.pendidikan || '').trim().slice(0, 100),
      pekerjaan: String(req.body.pekerjaan || '').trim().slice(0, 120),
      status_perkawinan: String(req.body.status_perkawinan || '').trim().slice(0, 40),
      hubungan_keluarga: String(req.body.hubungan_keluarga || '').trim().slice(0, 50),
      status_kependudukan: statusKependudukan, status_hidup: statusHidup, updated_at: db.fn.now()
    };
    if (id) await db('penduduk').where({ id }).whereNull('deleted_at').update(values);
    else await db('penduduk').insert(values);
    if (values.hubungan_keluarga.toLowerCase() === 'kepala keluarga' && family.kepala_keluarga !== namaLengkap) {
      await db('keluarga').where({ id: family.id }).update({ kepala_keluarga: namaLengkap, updated_at: db.fn.now() });
    }
    await recordActivity(req, 'Administrasi', id ? 'ubah' : 'tambah', `${id ? 'Memperbarui' : 'Menambahkan'} penduduk ${namaLengkap}`, { nik: nik, no_kk: noKk });
    flash(req, id ? 'Data penduduk berhasil diperbarui.' : 'Data penduduk berhasil ditambahkan.');
    res.redirect('/administrasi');
  } catch (error) { next(error); }
}

async function syncMutationResident(nik) {
  if (!/^\d{16}$/.test(String(nik || ''))) return;
  const rows = await db('administration_records').where({ book_key: 'mutasi-penduduk' }).whereNull('deleted_at').orderBy('id', 'desc').limit(1000);
  const latest = rows.map(parseAdministrationRecord).find(record => record.nik === nik);
  const resident = await db('penduduk').where({ nik }).whereNull('deleted_at').first();
  if (!resident) return;
  await db('penduduk').where({ id: resident.id }).update({
    status_kependudukan: latest?.jenis === 'Pindah' ? 'pindah' : 'aktif',
    status_hidup: latest?.jenis === 'Meninggal' ? 'meninggal' : 'hidup', updated_at: db.fn.now()
  });
}

async function saveAdministrationRecord(req, res, next, id = null) {
  try {
    const book = administrationBookMap.get(req.params.key);
    if (!book || !book.fields.length) return res.status(404).send('Buku administrasi tidak ditemukan.');
    const previous = id ? await db('administration_records').where({ id, book_key: book.key }).whereNull('deleted_at').first() : null;
    if (id && !previous) return res.status(404).send('Data buku tidak ditemukan.');
    const data = {};
    for (const [key, , type, options] of book.fields) {
      const raw = String(req.body[key] || '').trim().slice(0, 2000);
      if (type === 'number' && raw && !Number.isFinite(Number(raw))) {
        flash(req, 'Nilai angka tidak valid.');
        return res.redirect(`/administrasi/buku/${book.key}`);
      }
      if (type === 'select' && raw && !options.includes(raw)) {
        flash(req, 'Pilihan data tidak valid.');
        return res.redirect(`/administrasi/buku/${book.key}`);
      }
      if (type === 'date' && raw && (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw)))) {
        flash(req, 'Tanggal tidak valid.');
        return res.redirect(`/administrasi/buku/${book.key}`);
      }
      data[key] = type === 'number' && raw ? Number(raw) : raw;
    }
    if (!Object.values(data).some(value => value !== '' && value !== null)) {
      flash(req, 'Isi setidaknya satu kolom sebelum menyimpan.');
      return res.redirect(`/administrasi/buku/${book.key}`);
    }
    const values = { record_data: JSON.stringify(data), updated_at: db.fn.now() };
    if (id) await db('administration_records').where({ id }).update(values);
    else await db('administration_records').insert({ book_key: book.key, ...values, created_by: req.session.admin?.id || null });
    if (book.key === 'mutasi-penduduk') {
      const oldNik = previous ? parseAdministrationRecord(previous).nik : '';
      await syncMutationResident(oldNik);
      await syncMutationResident(data.nik);
    }
    await recordActivity(req, 'Administrasi', id ? 'ubah' : 'tambah', `${id ? 'Memperbarui' : 'Menambahkan'} data: ${book.label}`);
    flash(req, id ? 'Data buku berhasil diperbarui.' : 'Data buku berhasil ditambahkan.');
    res.redirect(`/administrasi/buku/${book.key}`);
  } catch (error) { next(error); }
}

app.post('/administrasi/buku/:key', requirePermission('administrasi.write'), verifyCsrf, (req, res, next) => saveAdministrationRecord(req, res, next));
app.post('/administrasi/buku/:key/:id', requirePermission('administrasi.write'), verifyCsrf, (req, res, next) => saveAdministrationRecord(req, res, next, Number(req.params.id)));
app.post('/administrasi/buku/:key/:id/archive', requirePermission('administrasi.write'), verifyCsrf, async (req, res, next) => {
  try {
    const book = administrationBookMap.get(req.params.key);
    if (!book) return res.status(404).send('Buku administrasi tidak ditemukan.');
    const record = await db('administration_records').where({ id: req.params.id, book_key: book.key }).whereNull('deleted_at').first();
    if (!record) return res.status(404).send('Data buku tidak ditemukan.');
    await db('administration_records').where({ id: record.id }).update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    if (book.key === 'mutasi-penduduk') await syncMutationResident(parseAdministrationRecord(record).nik);
    await recordActivity(req, 'Administrasi', 'hapus', `Menghapus data: ${book.label}`);
    flash(req, 'Data buku berhasil dihapus.');
    res.redirect(`/administrasi/buku/${book.key}`);
  } catch (error) { next(error); }
});

app.post('/administrasi/keluarga', requirePermission('administrasi.write'), verifyCsrf, (req, res, next) => saveFamily(req, res, next));
app.post('/administrasi/keluarga/:id', requirePermission('administrasi.write'), verifyCsrf, (req, res, next) => saveFamily(req, res, next, Number(req.params.id)));
app.post('/administrasi/keluarga/:id/archive', requirePermission('administrasi.write'), verifyCsrf, async (req, res, next) => {
  try { await db('keluarga').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() }); flash(req, 'Data keluarga diarsipkan.'); res.redirect('/administrasi'); }
  catch (error) { next(error); }
});
app.post('/administrasi/penduduk', requirePermission('administrasi.write'), verifyCsrf, (req, res, next) => saveResident(req, res, next));
app.post('/administrasi/penduduk/:id', requirePermission('administrasi.write'), verifyCsrf, (req, res, next) => saveResident(req, res, next, Number(req.params.id)));
app.post('/administrasi/penduduk/:id/archive', requirePermission('administrasi.write'), verifyCsrf, async (req, res, next) => {
  try { await db('penduduk').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() }); flash(req, 'Data penduduk diarsipkan.'); res.redirect('/administrasi'); }
  catch (error) { next(error); }
});
app.post('/administrasi/agenda', requirePermission('administrasi.write'), privateAttachmentUpload.single('lampiran'), verifyPrivateUploadCsrf, async (req, res, next) => {
  try {
    const arah = String(req.body.arah || '');
    const perihal = String(req.body.perihal || '').trim().slice(0, 255);
    const tanggalSurat = String(req.body.tanggal_surat || '').trim();
    const tanggalTerima = String(req.body.tanggal_terima || '').trim();
    if (!['masuk', 'keluar'].includes(arah) || !perihal || [tanggalSurat, tanggalTerima].some(value => value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))))) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(422).send('Arah surat, perihal, atau tanggal tidak valid.');
    }
    await db.transaction(async trx => {
      const current = await trx('agenda_surat').where({ arah }).max({ nomor: 'nomor_agenda' }).first();
      await trx('agenda_surat').insert({
        arah, nomor_agenda: Number(current.nomor || 0) + 1,
        nomor_surat: String(req.body.nomor_surat || '').trim().slice(0, 100) || null,
        tanggal_surat: tanggalSurat || null, tanggal_terima: tanggalTerima || null,
        asal: String(req.body.asal || '').trim().slice(0, 180) || null,
        tujuan: String(req.body.tujuan || '').trim().slice(0, 180) || null,
        perihal, keterangan: String(req.body.keterangan || '').trim().slice(0, 3000) || null,
        lampiran_path: req.file ? path.basename(req.file.filename) : null,
        dicatat_oleh: req.session.admin.id, created_at: db.fn.now(), updated_at: db.fn.now()
      });
    });
    flash(req, 'Agenda surat berhasil dicatat.');
    res.redirect('/administrasi');
  } catch (error) {
    if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
    next(error);
  }
});
app.post('/administrasi/agenda/:id/archive', requirePermission('administrasi.write'), verifyCsrf, async (req, res, next) => {
  try { await db('agenda_surat').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() }); flash(req, 'Agenda surat diarsipkan.'); res.redirect('/administrasi'); }
  catch (error) { next(error); }
});
app.get('/administrasi/agenda/:id/lampiran', requirePermission('administrasi.read'), async (req, res, next) => {
  try {
    const row = await db('agenda_surat').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!row?.lampiran_path) return res.status(404).send('Lampiran agenda tidak ditemukan.');
    res.sendFile(path.join(privateUploadDir, path.basename(row.lampiran_path)));
  } catch (error) { next(error); }
});
app.get('/administrasi/export.csv', requirePermission('administrasi.read'), async (req, res, next) => {
  try {
    const type = String(req.query.type || 'penduduk');
    const fields = type === 'keluarga'
      ? ['no_kk', 'kepala_keluarga', 'alamat', 'rt', 'rw', 'dusun', 'desa', 'kecamatan']
      : ['nik', 'no_kk', 'nama_lengkap', 'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'agama', 'pendidikan', 'pekerjaan', 'status_perkawinan', 'hubungan_keluarga', 'status_kependudukan', 'status_hidup', 'alamat', 'rt', 'rw', 'dusun'];
    const table = type === 'keluarga' ? 'keluarga' : type === 'penduduk' ? 'penduduk' : null;
    if (!table) return res.status(400).send('Jenis ekspor tidak valid.');
    const rows = await db(table).select(fields).whereNull('deleted_at').orderBy(fields[0]);
    const csv = [fields.join(','), ...rows.map(row => fields.map(field => csvEscape(row[field])).join(','))].join('\r\n');
    res.type('text/csv; charset=utf-8').attachment(`${type}.csv`).send(`\uFEFF${csv}`);
  } catch (error) { next(error); }
});
app.post('/administrasi/import.csv', requirePermission('administrasi.write'), csvFileUpload.single('csv'), verifyPrivateUploadCsrf, async (req, res, next) => {
  try {
    if (!req.file) return res.status(422).send('File CSV wajib dipilih.');
    const type = String(req.body.type || '');
    if (!['keluarga', 'penduduk'].includes(type)) return res.status(400).send('Jenis impor tidak valid.');
    const parsedRows = parseCsv(req.file.buffer.toString('utf8'));
    if (parsedRows.length < 2) return res.status(422).send('CSV harus berisi header dan minimal satu baris data.');
    const headers = parsedRows[0].map(header => header.trim().toLowerCase());
    const rows = parsedRows.slice(1).map((cells, index) => {
      if (cells.length !== headers.length) throw new Error(`Jumlah kolom tidak cocok pada baris ${index + 2}.`);
      return Object.fromEntries(headers.map((header, cellIndex) => [header, String(cells[cellIndex] || '').trim()]));
    });
    const normalizedRows = [];
    if (type === 'keluarga') {
      for (const [index, row] of rows.entries()) {
        const noKk = String(row.no_kk || '').replace(/\D/g, '');
        if (!/^\d{16}$/.test(noKk) || !row.kepala_keluarga) throw new Error(`No. KK atau kepala keluarga tidak valid pada baris ${index + 2}.`);
        normalizedRows.push({ no_kk: noKk, kepala_keluarga: row.kepala_keluarga.slice(0, 160), alamat: (row.alamat || '').slice(0, 255), rt: (row.rt || '').replace(/\D/g, '').slice(0, 3) || null, rw: (row.rw || '').replace(/\D/g, '').slice(0, 3) || null, dusun: (row.dusun || '').slice(0, 100), desa: (row.desa || 'Panyingkiran').slice(0, 100), kecamatan: (row.kecamatan || 'Ciamis').slice(0, 100), status_kependudukan: 'aktif', updated_at: db.fn.now() });
      }
    } else {
      for (const [index, row] of rows.entries()) {
        const nik = String(row.nik || '').replace(/\D/g, '');
        const noKk = String(row.no_kk || '').replace(/\D/g, '');
        if (!/^\d{16}$/.test(nik) || !/^\d{16}$/.test(noKk) || !row.nama_lengkap || !['L', 'P'].includes(row.jenis_kelamin)) throw new Error(`NIK, No. KK, nama, atau jenis kelamin tidak valid pada baris ${index + 2}.`);
        const family = await db('keluarga').where({ no_kk: noKk }).whereNull('deleted_at').first();
        if (!family) throw new Error(`No. KK tidak ditemukan pada baris ${index + 2}.`);
        normalizedRows.push({ keluarga_id: family.id, nik, no_kk: noKk, nama_lengkap: row.nama_lengkap.slice(0, 160), tempat_lahir: (row.tempat_lahir || '').slice(0, 100), tanggal_lahir: row.tanggal_lahir || null, jenis_kelamin: row.jenis_kelamin, agama: (row.agama || '').slice(0, 40), pendidikan: (row.pendidikan || '').slice(0, 100), pekerjaan: (row.pekerjaan || '').slice(0, 120), status_perkawinan: (row.status_perkawinan || '').slice(0, 40), hubungan_keluarga: (row.hubungan_keluarga || '').slice(0, 50), status_kependudukan: ['aktif', 'pindah'].includes(row.status_kependudukan) ? row.status_kependudukan : 'aktif', status_hidup: ['hidup', 'meninggal'].includes(row.status_hidup) ? row.status_hidup : 'hidup', alamat: (row.alamat || family.alamat || '').slice(0, 255), rt: (row.rt || family.rt || '').replace(/\D/g, '').slice(0, 3) || null, rw: (row.rw || family.rw || '').replace(/\D/g, '').slice(0, 3) || null, dusun: (row.dusun || family.dusun || '').slice(0, 100), updated_at: db.fn.now() });
      }
    }
    await db.transaction(async trx => {
      for (const row of normalizedRows) {
        const key = type === 'keluarga' ? 'no_kk' : 'nik';
        await trx(type).insert(row).onConflict(key).merge(row);
      }
    });
    flash(req, `${normalizedRows.length} baris ${type === 'keluarga' ? 'keluarga' : 'penduduk'} berhasil diimpor.`);
    res.redirect('/administrasi');
  } catch (error) {
    if (error.status) return res.status(error.status).send(error.message);
    if (error.message && /CSV|baris|No\. KK|NIK|kepala keluarga|jenis kelamin/i.test(error.message)) return res.status(422).send(error.message);
    next(error);
  }
});

const serviceLetterTypes = ['Surat Keterangan Domisili', 'Surat Keterangan Usaha (SKU)', 'Surat Keterangan Tidak Mampu (SKTM)', 'Surat Pengantar SKCK', 'Surat Keterangan Kelahiran', 'Surat Keterangan Kematian', 'Surat Keterangan Pindah'];
const serviceRequestLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
function renderServicePortal(res, locals = {}) {
  return res.render('service-portal', { letterTypes: serviceLetterTypes, submittedReference: null, formError: null, statusLookup: null, statusError: null, ...locals });
}
function makeServiceLetterNumber(id) {
  const month = new Date().getMonth() + 1;
  const romanMonths = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  return `470/${String(id).padStart(5, '0')}/${romanMonths[month]}/${new Date().getFullYear()}`;
}

app.get('/pelayanan', (_req, res) => renderServicePortal(res));
app.post('/pelayanan/permohonan', serviceRequestLimiter, privateAttachmentUpload.single('lampiran'), verifyPrivateUploadCsrf, async (req, res, next) => {
  try {
    const pemohonNik = String(req.body.pemohon_nik || '').replace(/\D/g, '');
    const pemohonNama = String(req.body.pemohon_nama || '').trim().slice(0, 160);
    const pemohonKontak = String(req.body.pemohon_kontak || '').replace(/\D/g, '').slice(0, 15);
    const jenisLayanan = String(req.body.jenis_layanan || '').trim();
    const keperluan = String(req.body.keperluan || '').trim().slice(0, 2000);
    const dataPendukung = String(req.body.data_pendukung || '').trim().slice(0, 3000);
    if (!/^\d{16}$/.test(pemohonNik) || !pemohonNama || !/^\d{8,15}$/.test(pemohonKontak) || !serviceLetterTypes.includes(jenisLayanan) || keperluan.length < 5) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      return res.status(422).render('service-portal', { letterTypes: serviceLetterTypes, formError: 'Periksa kembali NIK 16 digit, nama, nomor kontak, jenis surat, dan keperluan.' });
    }
    const resident = await db('penduduk').where({ nik: pemohonNik }).whereNull('deleted_at').first();
    const reference = `SL-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    await db('surat_layanan').insert({
      nomor_referensi: reference, penduduk_id: resident?.id || null, keluarga_id: resident?.keluarga_id || null,
      pemohon_nik: pemohonNik, pemohon_nama: pemohonNama, pemohon_kontak: pemohonKontak,
      jenis_layanan: jenisLayanan, keperluan, data_pendukung: dataPendukung || null,
      status: 'Menunggu Verifikasi', lampiran_path: req.file ? path.basename(req.file.filename) : null,
      diajukan_pada: db.fn.now(), created_at: db.fn.now(), updated_at: db.fn.now()
    });
    renderServicePortal(res, { submittedReference: reference });
  } catch (error) {
    if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
    next(error);
  }
});
app.post('/pelayanan/status', verifyCsrf, async (req, res, next) => {
  try {
    const reference = String(req.body.nomor_referensi || '').trim().toUpperCase().slice(0, 80);
    const nik = String(req.body.pemohon_nik || '').replace(/\D/g, '');
    if (!reference || !/^\d{16}$/.test(nik)) return renderServicePortal(res, { statusError: 'Nomor referensi atau NIK tidak valid.' });
    const statusLookup = await db('surat_layanan').select('nomor_referensi', 'jenis_layanan', 'status', 'catatan_verifikasi', 'nomor_surat', 'diajukan_pada')
      .where({ nomor_referensi: reference, pemohon_nik: nik }).whereNull('deleted_at').first();
    renderServicePortal(res, { statusLookup: statusLookup || null, statusError: statusLookup ? null : 'Data tidak ditemukan. Periksa kembali nomor referensi dan NIK pemohon.' });
  } catch (error) { next(error); }
});
app.get('/admin/pelayanan', requirePermission('pelayanan.read'), async (_req, res, next) => {
  try {
    const requests = await db('surat_layanan').leftJoin('penduduk', 'surat_layanan.penduduk_id', 'penduduk.id')
      .select('surat_layanan.*', 'penduduk.tempat_lahir', 'penduduk.tanggal_lahir', 'penduduk.alamat', 'penduduk.rt', 'penduduk.rw', 'penduduk.dusun')
      .whereNull('surat_layanan.deleted_at').orderBy('surat_layanan.diajukan_pada', 'desc').limit(500);
    res.render('admin-service-queue', { pageTitle: 'Pelayanan Surat', requests, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.post('/admin/pelayanan/:id/status', requirePermission('pelayanan.write'), verifyCsrf, async (req, res, next) => {
  try {
    const row = await db('surat_layanan').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Permohonan tidak ditemukan.');
    const status = String(req.body.status || '');
    if (!['Menunggu Verifikasi', 'Diproses', 'Selesai', 'Ditolak'].includes(status)) return res.status(422).send('Status permohonan tidak valid.');
    const customNumber = String(req.body.nomor_surat || '').trim().slice(0, 100);
    if (customNumber && await db('surat_layanan').where({ nomor_surat: customNumber }).whereNot({ id: row.id }).whereNull('deleted_at').first()) {
      flash(req, 'Nomor surat tersebut sudah digunakan.');
      return res.redirect('/admin/pelayanan');
    }
    const nomorSurat = customNumber || (['Diproses', 'Selesai'].includes(status) ? row.nomor_surat || makeServiceLetterNumber(row.id) : row.nomor_surat);
    await db('surat_layanan').where({ id: row.id }).whereNull('deleted_at').update({
      status, nomor_surat: nomorSurat || null,
      catatan_verifikasi: String(req.body.catatan_verifikasi || '').trim().slice(0, 3000) || null,
      diproses_oleh: req.session.admin.id,
      selesai_pada: status === 'Selesai' ? db.fn.now() : status === 'Diproses' ? null : row.selesai_pada,
      updated_at: db.fn.now()
    });
    flash(req, 'Status permohonan diperbarui.');
    res.redirect('/admin/pelayanan');
  } catch (error) { next(error); }
});
app.post('/admin/pelayanan/:id/archive', requirePermission('pelayanan.write'), verifyCsrf, async (req, res, next) => {
  try {
    await db('surat_layanan').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    flash(req, 'Permohonan surat diarsipkan.');
    res.redirect('/admin/pelayanan');
  } catch (error) { next(error); }
});
app.get('/admin/pelayanan/:id/lampiran', requirePermission('pelayanan.read'), async (req, res, next) => {
  try {
    const row = await db('surat_layanan').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!row?.lampiran_path) return res.status(404).send('Lampiran tidak ditemukan.');
    res.sendFile(path.join(privateUploadDir, path.basename(row.lampiran_path)));
  } catch (error) { next(error); }
});
app.get('/admin/pelayanan/:id/cetak', requirePermission('pelayanan.read'), async (req, res, next) => {
  try {
    const request = await db('surat_layanan').leftJoin('penduduk', 'surat_layanan.penduduk_id', 'penduduk.id')
      .select('surat_layanan.*', 'penduduk.tempat_lahir', 'penduduk.tanggal_lahir', 'penduduk.alamat', 'penduduk.rt', 'penduduk.rw', 'penduduk.dusun')
      .where('surat_layanan.id', req.params.id).whereNull('surat_layanan.deleted_at').first();
    if (!request) return res.status(404).send('Permohonan tidak ditemukan.');
    if (!['Diproses', 'Selesai'].includes(request.status)) return res.status(409).send('Surat belum siap dicetak.');
    res.render('service-letter-print', { request, today: new Date().toLocaleDateString('id-ID', { dateStyle: 'long' }) });
  } catch (error) { next(error); }
});

function normalizedNop(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, '');
}
function validNop(value) {
  return /^[0-9][0-9.\-]{9,39}$/.test(value) && (value.match(/\d/g) || []).length >= 10;
}
function maskNop(value) {
  const text = String(value || '');
  return `${'*'.repeat(Math.max(0, text.length - 4))}${text.slice(-4)}`;
}
function maskPersonName(value) {
  return String(value || '').trim().split(/\s+/).map(part => part.length < 2 ? '*' : `${part[0]}${'*'.repeat(Math.min(5, part.length - 1))}`).join(' ');
}
function renderTaxPortal(res, locals = {}) {
  return res.render('tax-portal', { taxResults: [], taxError: null, ...locals });
}
function taxDashboardSummary(rows) {
  const summary = { ketetapan: 0, terbayar: 0, tunggakan: 0, realisasi: 0, dusun: [] };
  const regions = new Map();
  for (const row of rows) {
    const tax = Number(row.jumlah_pajak || 0);
    const paid = Number(row.jumlah_bayar || 0);
    summary.ketetapan += tax;
    summary.terbayar += paid;
    const key = [row.dusun || 'Belum diisi', row.rt || ''].join('|');
    const region = regions.get(key) || { dusun: row.dusun || 'Belum diisi', rt: row.rt || '-', ketetapan: 0, terbayar: 0 };
    region.ketetapan += tax;
    region.terbayar += paid;
    regions.set(key, region);
  }
  summary.tunggakan = Math.max(0, summary.ketetapan - summary.terbayar);
  summary.realisasi = summary.ketetapan ? Math.min(100, summary.terbayar / summary.ketetapan * 100) : 0;
  summary.dusun = [...regions.values()].sort((first, second) => first.dusun.localeCompare(second.dusun, 'id'));
  return summary;
}
async function loadTaxAdminData(query = {}) {
  const year = String(query.year || new Date().getFullYear());
  const status = String(query.status || '').trim();
  const dusun = String(query.dusun || '').trim().slice(0, 100);
  const rt = String(query.rt || '').replace(/\D/g, '').slice(0, 3);
  const rw = String(query.rw || '').replace(/\D/g, '').slice(0, 3);
  const search = String(query.q || '').trim().slice(0, 100);
  const builder = db('pbb_sppt').whereNull('deleted_at').where({ tahun_pajak: Number(year) });
  if (status) builder.andWhere('status', status);
  if (dusun) builder.andWhere('dusun', 'like', `%${dusun}%`);
  if (rt) builder.andWhere('rt', rt);
  if (rw) builder.andWhere('rw', rw);
  if (search) builder.andWhere(queryBuilder => queryBuilder.where('nop', 'like', `%${search}%`).orWhere('nama_wajib_pajak', 'like', `%${search}%`));
  const rows = await builder.orderBy('dusun').orderBy('rt').orderBy('nop').limit(2000);
  const people = await db('penduduk').whereNull('deleted_at').where({ status_kependudukan: 'aktif', status_hidup: 'hidup' }).orderBy('nama_lengkap').limit(2000);
  return { rows, people, summary: taxDashboardSummary(rows), year, statusFilter: status, dusunFilter: dusun, rtFilter: rt, rwFilter: rw, searchTerm: search };
}
async function getPbbSettings() {
  const rows = await db('pbb_settings').select('setting_key', 'setting_value');
  const values = Object.fromEntries(rows.map(row => [row.setting_key, row.setting_value]));
  return {
    activeYear: String(values.active_year || new Date().getFullYear()), deadline: String(values.deadline || `${new Date().getFullYear()}-08-31`),
    finePercent: Number(values.monthly_fine_percent || 2), njkpPercent: Number(values.njkp_percent || 20),
    bapendaAddress: values.bapenda_address || 'Jalan Suka Bumi', nopPrefix: values.nop_prefix || '35-24-040-009',
    minimumReceipt: Number(values.minimum_receipt || 3000), maxFineMonths: Number(values.max_fine_months || 24)
  };
}
function normalizePrintHeaderDesign(value, legacyValues = {}) {
  const defaultLines = [
    { text: legacyValues.print_village || 'Pemerintah Desa Panyingkiran', fontSize: 18, bold: true, italic: false },
    { text: legacyValues.print_subdistrict || 'Kecamatan Ciamis', fontSize: 12, bold: false, italic: false },
    { text: legacyValues.print_regency || 'Kabupaten Ciamis', fontSize: 12, bold: false, italic: false },
    { text: '', fontSize: 11, bold: false, italic: false },
    { text: '', fontSize: 11, bold: false, italic: false }
  ];
  const design = value && typeof value === 'object' ? value : {};
  const logoCandidate = String(design.logoPath || '/panyingkiran-logo.png');
  return {
    logoPath: /^\/uploads\/[A-Za-z0-9._-]+$/.test(logoCandidate) || logoCandidate === '/panyingkiran-logo.png' ? logoCandidate : '/panyingkiran-logo.png',
    borderStyle: ['single', 'double', 'double-heavy', 'triple'].includes(design.borderStyle) ? design.borderStyle : 'double-heavy',
    lines: Array.isArray(design.lines) && design.lines.length
      ? design.lines.slice(0, 20).map(line => ({
        text: String(line?.text || '').slice(0, 255),
        fontSize: Math.min(72, Math.max(8, Number(line?.fontSize) || 12)),
        bold: line?.bold === true,
        italic: line?.italic === true
      }))
      : defaultLines
  };
}
async function getPrintHeaderDesign() {
  const saved = await db('app_settings').where({ setting_key: 'print_header_design' }).first();
  const legacyKeys = ['print_header_design', 'print_village', 'print_subdistrict', 'print_regency'];
  if (saved?.setting_value) {
    await db('pbb_settings').whereIn('setting_key', legacyKeys).delete();
    try { return normalizePrintHeaderDesign(JSON.parse(saved.setting_value)); } catch (_) {}
  }
  const legacyRows = await db('pbb_settings').whereIn('setting_key', legacyKeys);
  const legacyValues = Object.fromEntries(legacyRows.map(row => [row.setting_key, row.setting_value]));
  let legacyDesign = null;
  try { legacyDesign = JSON.parse(legacyValues.print_header_design || 'null'); } catch (_) {}
  const design = normalizePrintHeaderDesign(legacyDesign, legacyValues);
  await saveSiteSetting('print_header_design', JSON.stringify(design));
  await db('pbb_settings').whereIn('setting_key', legacyKeys).delete();
  return design;
}
function calculatePbb(row, settings, today = new Date()) {
  const landArea = Number(row.luas_bumi || 0); const buildingArea = Number(row.luas_bangunan || 0);
  const landNjop = Number(row.njop_bumi || 0); const buildingNjop = Number(row.njop_bangunan || 0);
  const njopBase = landArea * landNjop + buildingArea * buildingNjop;
  const njopTkp = Number(row.njop_tidak_kena_pajak || 0);
  const njkpPercent = row.njkp_percent === null || row.njkp_percent === undefined ? Number(settings.njkpPercent) : Number(row.njkp_percent);
  const taxableBase = Math.max(0, njopBase - njopTkp);
  const njkp = taxableBase * (njkpPercent / 100);
  const factor = Number(row.faktor_pengurang || 0);
  const pokok = Math.max(0, njkp * 0.005 - factor);
  const paidOutsideFine = row.dibayar_tanpa_denda === null || row.dibayar_tanpa_denda === undefined ? Number(row.jumlah_bayar || row.jumlah_pajak || 0) : Number(row.dibayar_tanpa_denda || 0);
  const paid = Math.max(0, Number(row.jumlah_bayar || 0));
  const isPaid = String(row.status || '').toLowerCase() === 'lunas' || paid >= pokok;
  let fine = 0; let lateMonths = 0;
  if (!isPaid) {
    const deadlineYear = String(row.tahun_pajak || settings.activeYear);
    const deadline = settings.deadline && /^\d{4}-/.test(settings.deadline) ? new Date(`${deadlineYear}-${settings.deadline.slice(5)}`) : new Date(`${deadlineYear}-08-31`);
    if (today > deadline) {
      const elapsedMonths = Math.max(0, (today.getFullYear() - deadline.getFullYear()) * 12 + today.getMonth() - deadline.getMonth() + (today.getDate() > deadline.getDate() ? 1 : 0));
      lateMonths = Math.min(elapsedMonths, Math.max(1, Number(settings.maxFineMonths || 24)));
      fine = Math.max(0, pokok * (settings.finePercent / 100) * lateMonths);
    }
  }
  const tunggakan = Math.max(0, pokok - paid) + fine;
  return { njopBase, taxableBase, njkp, pokok, paidOutsideFine, paid, fine, lateMonths, tunggakan, isPaid };
}

function parsePbbCurrency(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return 0;
  if (!/^\d+(?:\.\d{3})*$/.test(raw)) return Number.NaN;
  return Number(raw.replace(/\./g, ''));
}

async function savePbbSppt(req, res, next, id = null) {
  try {
    const nop = normalizedNop(req.body.nop);
    const year = Number(req.body.tahun_pajak);
    const tax = Number(String(req.body.jumlah_pajak || '0').replace(',', '.'));
    const status = String(req.body.status || 'Belum Bayar');
    const nik = String(req.body.nik || '').replace(/\D/g, '');
    if (!validNop(nop) || !Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isFinite(tax) || tax < 0 || !['Lunas', 'Belum Bayar'].includes(status)) {
      flash(req, 'Periksa format NOP, tahun pajak, nominal, dan status pembayaran.');
      return res.redirect('/admin/perpajakan');
    }
    if (id) {
      const current = await db('pbb_sppt').where({ id }).whereNull('deleted_at').first();
      if (current && calculatePbb(current, await getPbbSettings()).isPaid) {
        flash(req, 'Data yang sudah lunas tidak dapat diubah.');
        return res.redirect('/admin/perpajakan?tab=sppt');
      }
    }
    const duplicate = await db('pbb_sppt').where({ nop, tahun_pajak: year }).whereNull('deleted_at').modify(query => id && query.whereNot({ id })).first();
    if (duplicate) {
      flash(req, 'NOP tersebut sudah terdaftar untuk tahun pajak ini.');
      return res.redirect('/admin/perpajakan');
    }
    const resident = nik ? await db('penduduk').where({ nik }).whereNull('deleted_at').first() : null;
    if (nik && !resident) {
      flash(req, 'NIK wajib pajak tidak ditemukan pada data penduduk.');
      return res.redirect('/admin/perpajakan');
    }
    const paidInput = Number(String(req.body.jumlah_bayar || '0').replace(',', '.'));
    if (!Number.isFinite(paidInput) || paidInput < 0) {
      flash(req, 'Nominal pembayaran tidak valid.');
      return res.redirect('/admin/perpajakan');
    }
    const paid = status === 'Lunas' ? tax : Math.min(tax, paidInput);
    const values = {
      nop, tahun_pajak: year, penduduk_id: resident?.id || null, keluarga_id: resident?.keluarga_id || null,
      nama_wajib_pajak: String(req.body.nama_wajib_pajak || resident?.nama_lengkap || '').trim().slice(0, 160),
      alamat_objek_pajak: String(req.body.alamat_objek_pajak || resident?.alamat || '').trim().slice(0, 255),
      dusun: String(req.body.dusun || resident?.dusun || '').trim().slice(0, 100),
      rt: String(req.body.rt || resident?.rt || '').replace(/\D/g, '').slice(0, 3) || null,
      rw: String(req.body.rw || resident?.rw || '').replace(/\D/g, '').slice(0, 3) || null,
      luas_bumi: req.body.luas_bumi ? Number(req.body.luas_bumi) : null,
      luas_bangunan: req.body.luas_bangunan ? Number(req.body.luas_bangunan) : null,
      jumlah_pajak: tax, jumlah_bayar: paid, jatuh_tempo: String(req.body.jatuh_tempo || '').trim() || null,
      tanggal_bayar: status === 'Lunas' ? String(req.body.tanggal_bayar || new Date().toISOString().slice(0, 10)) : String(req.body.tanggal_bayar || '').trim() || null,
      status, catatan: String(req.body.catatan || '').trim().slice(0, 2000) || null, updated_at: db.fn.now()
    };
    if (!values.nama_wajib_pajak) {
      flash(req, 'Nama wajib pajak wajib diisi.');
      return res.redirect('/admin/perpajakan');
    }
    for (const field of ['luas_bumi', 'luas_bangunan']) if (values[field] !== null && (!Number.isFinite(values[field]) || values[field] < 0)) {
      flash(req, 'Luas objek pajak harus berupa angka positif.');
      return res.redirect('/admin/perpajakan');
    }
    if (id) await db('pbb_sppt').where({ id }).whereNull('deleted_at').update(values);
    else await db('pbb_sppt').insert({ ...values, created_at: db.fn.now() });
    await recordActivity(req, 'Perpajakan', id ? 'ubah' : 'tambah', `${id ? 'Memperbarui' : 'Menambahkan'} SPPT ${nop} tahun ${year}`, { nop, tahun_pajak: year });
    flash(req, id ? 'Data SPPT berhasil diperbarui.' : 'Data SPPT berhasil ditambahkan.');
    res.redirect('/admin/perpajakan');
  } catch (error) { next(error); }
}
app.get('/perpajakan', (req, res) => {
  if (!req.session.admin) {
    return res.redirect(`/admin?returnTo=${encodeURIComponent('/admin/perpajakan')}`);
  }
  res.redirect('/admin/perpajakan');
});
app.post('/perpajakan/cek', verifyCsrf, async (req, res, next) => {
  try {
    const search = String(req.body.q || '').trim().slice(0, 100);
    const year = String(req.body.tahun_pajak || '').trim();
    if (!search) return renderTaxPortal(res, { taxError: 'Masukkan NOP atau nama wajib pajak.' });
    const builder = db('pbb_sppt').select('nop', 'nama_wajib_pajak', 'tahun_pajak', 'dusun', 'rt', 'rw', 'jumlah_pajak', 'jumlah_bayar', 'jatuh_tempo', 'tanggal_bayar', 'status')
      .whereNull('deleted_at');
    const nop = normalizedNop(search);
    if (validNop(nop)) builder.andWhere('nop', nop);
    else builder.andWhereRaw('LOWER(nama_wajib_pajak) = LOWER(?)', [search]);
    if (/^\d{4}$/.test(year)) builder.andWhere('tahun_pajak', Number(year));
    const rows = await builder.orderBy('tahun_pajak', 'desc').limit(12);
    if (!rows.length) return renderTaxPortal(res, { taxError: 'Tagihan tidak ditemukan. Periksa kembali NOP/nama dan tahun pajak.' });
    renderTaxPortal(res, { taxResults: rows.map(row => ({ ...row, nop_masked: maskNop(row.nop), nama_masked: maskPersonName(row.nama_wajib_pajak) })) });
  } catch (error) { next(error); }
});
app.get('/admin/perpajakan', requirePermission('perpajakan.read'), async (req, res, next) => {
  try {
    const tab = ['beranda', 'dhkp', 'sppt', 'weekly', 'settings'].includes(req.query.tab) ? req.query.tab : 'beranda';
    const settings = await getPbbSettings();
    const year = String(req.query.year || settings.activeYear);
    const status = String(req.query.status || '');
    const dusun = String(req.query.dusun || '').trim().slice(0, 100);
    const blok = String(req.query.blok || '').trim().slice(0, 40);
    const search = String(req.query.q || '').trim().slice(0, 100);
    const base = db('pbb_sppt').whereNull('deleted_at').where({ tahun_pajak: Number(year) });
    if (status) base.andWhere('status', status);
    if (dusun) base.andWhere('dusun', 'like', `%${dusun}%`);
    if (blok) base.andWhere(builder => builder.where('nomor_blok', 'like', `%${blok}%`).orWhere('nop', 'like', `%${blok}%`));
    if (search) base.andWhere(builder => builder.where('nop', 'like', `%${search}%`).orWhere('nama_wajib_pajak', 'like', `%${search}%`));
    const rows = await base.orderBy('dusun').orderBy('nomor_blok').orderBy('nop').limit(3000);
    const payments = await db('pbb_payments').whereNull('deleted_at').orderBy('payment_date', 'desc').limit(3000);
    const summaryRows = rows.map(row => ({ ...row, calculation: calculatePbb(row, settings) }));
    const summary = taxDashboardSummary(rows.map(row => ({ ...row, jumlah_pajak: calculatePbb(row, settings).pokok, jumlah_bayar: calculatePbb(row, settings).paid })));
    const dusunOptions = [...new Set(summaryRows.map(row => row.dusun).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'id'));
    const blokOptions = [...new Set(summaryRows.map(row => row.nomor_blok).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'id'));
    const yearlyOptions = [...new Set([settings.activeYear, ...rows.map(row => String(row.tahun_pajak))])].filter(Boolean).sort().reverse();
    const editId = Number(req.query.edit || 0);
    const editable = editId ? await db('pbb_sppt').where({ id: editId }).whereNull('deleted_at').first() : null;
    res.render('tax-workspace', { pageTitle: 'Perpajakan PBB-P2', tab, activeTab: tab, settings, year, yearOptions: yearlyOptions, statusFilter: status, dusunFilter: dusun, blokFilter: blok, searchTerm: search, rows: summaryRows, payments, dusunOptions, blokOptions, summary, editable, csrfToken: res.locals.csrfToken, today: new Date().toLocaleDateString('id-ID', { dateStyle:'long' }) });
  } catch (error) { next(error); }
});
app.post('/admin/perpajakan/dhkp/save', requirePermission('perpajakan.write'), verifyCsrf, async (req, res, next) => {
  try {
    const settings = await getPbbSettings();
    req.body.nomor_bidang = String(req.body.nomor_bidang || '').replace(/\D/g, '').slice(0, 40);
    const id = Number(req.body.id || 0); const nop = normalizedNop(req.body.nop); const year = Number(req.body.tahun || settings.activeYear);
    if (!validNop(nop) || !Number.isInteger(year) || !String(req.body.nama_wajib_pajak || '').trim()) { flash(req, 'Periksa NOP, nama wajib pajak, dan tahun.'); return res.redirect('/admin/perpajakan?tab=dhkp'); }
    if (id > 0) {
      const current = await db('pbb_sppt').where({ id }).whereNull('deleted_at').first();
      if (!current) { flash(req, 'Data DHKP tidak ditemukan.'); return res.redirect('/admin/perpajakan?tab=dhkp'); }
      if (calculatePbb(current, settings).isPaid) { flash(req, 'Data yang sudah lunas tidak dapat diubah.'); return res.redirect('/admin/perpajakan?tab=dhkp'); }
    }
    const duplicate = await db('pbb_sppt').where({ nop, tahun_pajak: year }).whereNull('deleted_at').modify(query => id > 0 && query.whereNot({ id })).first();
    if (duplicate) { flash(req, 'NOP dan tahun ini sudah terdaftar.'); return res.redirect('/admin/perpajakan?tab=dhkp'); }
    const landArea = Number(req.body.luas_bumi || 0), buildingArea = Number(req.body.luas_bangunan || 0); const landNjop = parsePbbCurrency(req.body.njop_bumi), buildingNjop = parsePbbCurrency(req.body.njop_bangunan);
    const njopTkp = parsePbbCurrency(req.body.njop_tidak_kena_pajak), njkpPercent = Number(settings.njkpPercent), factor = parsePbbCurrency(req.body.faktor_pengurang);
    const taxable = Math.max(0, landArea * landNjop + buildingArea * buildingNjop - njopTkp);
    const pokok = Math.max(0, taxable * (njkpPercent / 100) * 0.005 - factor);
    const paidOutsideFine = parsePbbCurrency(req.body.dibayar_tanpa_denda);
    if (![landArea, buildingArea, landNjop, buildingNjop, njopTkp, njkpPercent, factor, paidOutsideFine].every(Number.isFinite)
      || [landArea, buildingArea, landNjop, buildingNjop, njopTkp, factor, paidOutsideFine].some(value => value < 0)) {
      flash(req, 'Nilai luas dan nominal pajak harus berupa angka nol atau lebih.');
      return res.redirect('/admin/perpajakan?tab=dhkp');
    }
    const values = { nop, nama_wajib_pajak:String(req.body.nama_wajib_pajak).trim().slice(0,160), buku:String(req.body.buku || '').trim().slice(0,20), dusun:String(req.body.dusun || '').trim().slice(0,100), nomor_bidang:String(req.body.nomor_bidang || '').trim().slice(0,40), nomor_blok:String(req.body.nomor_blok || '').trim().slice(0,40), batas_utara:String(req.body.batas_utara || '').trim().slice(0,255), batas_timur:String(req.body.batas_timur || '').trim().slice(0,255), batas_selatan:String(req.body.batas_selatan || '').trim().slice(0,255), batas_barat:String(req.body.batas_barat || '').trim().slice(0,255), tahun_pajak:year, luas_bumi:landArea, luas_bangunan:buildingArea, njop_bumi:landNjop, njop_bangunan:buildingNjop, njop_tidak_kena_pajak:njopTkp, njkp_percent:njkpPercent, faktor_pengurang:factor, dibayar_tanpa_denda:paidOutsideFine, jumlah_pajak:pokok, jumlah_bayar:paidOutsideFine, latitude:req.body.latitude ? Number(req.body.latitude) : null, longitude:req.body.longitude ? Number(req.body.longitude) : null, coordinate_polygon:String(req.body.coordinate_polygon || '').trim() || null, jatuh_tempo:settings.deadline, status:paidOutsideFine >= pokok ? 'Lunas' : 'Belum Bayar', updated_at:db.fn.now() };
    if (id) await db('pbb_sppt').where({ id }).whereNull('deleted_at').update(values); else await db('pbb_sppt').insert({ ...values, created_at:db.fn.now() });
    await recordActivity(req, 'Perpajakan', id ? 'ubah' : 'tambah', `${id ? 'Memperbarui' : 'Menambahkan'} DHKP ${nop}`, { nop, tahun_pajak:year }); flash(req, id ? 'Data DHKP diperbarui.' : 'Data DHKP ditambahkan.'); res.redirect('/admin/perpajakan?tab=dhkp');
  } catch (error) { next(error); }
});

app.post('/admin/perpajakan/sppt/save', requirePermission('perpajakan.write'), verifyCsrf, async (req, res, next) => {
  try {
    const settings = await getPbbSettings(); const dhkpId = Number(req.body.dhkp_id || 0); const master = dhkpId ? await db('pbb_sppt').where({ id:dhkpId }).whereNull('deleted_at').first() : null;
    if (!master) { flash(req, 'Pilih data DHKP terlebih dahulu.'); return res.redirect('/admin/perpajakan?tab=sppt'); }
    if (calculatePbb(master, settings).isPaid) { flash(req, 'SPPT yang sudah lunas tidak dapat diubah.'); return res.redirect('/admin/perpajakan?tab=sppt'); }
    const year = Number(req.body.tahun || settings.activeYear); const duplicate = await db('pbb_sppt').where({ nop:master.nop, tahun_pajak:year }).whereNull('deleted_at').modify(query => query.whereNot({ id:master.id })).first();
    if (duplicate) { flash(req, 'SPPT tahun ini sudah tersedia. Edit dari daftar SPPT.'); return res.redirect('/admin/perpajakan?tab=sppt'); }
    const landArea = Number(req.body.luas_bumi ?? master.luas_bumi ?? 0), buildingArea = Number(req.body.luas_bangunan ?? master.luas_bangunan ?? 0), landNjop = parsePbbCurrency(req.body.njop_bumi ?? master.njop_bumi), buildingNjop = parsePbbCurrency(req.body.njop_bangunan ?? master.njop_bangunan), njopTkp = parsePbbCurrency(req.body.njop_tidak_kena_pajak ?? master.njop_tidak_kena_pajak), njkpPercent = Number(settings.njkpPercent), factor = parsePbbCurrency(req.body.faktor_pengurang ?? master.faktor_pengurang);
    const paidOutsideFine = parsePbbCurrency(req.body.dibayar_tanpa_denda);
    if (![landArea, buildingArea, landNjop, buildingNjop, njopTkp, njkpPercent, factor, paidOutsideFine].every(Number.isFinite)
      || [landArea, buildingArea, landNjop, buildingNjop, njopTkp, factor, paidOutsideFine].some(value => value < 0)) {
      flash(req, 'Nilai luas dan nominal pajak harus berupa angka nol atau lebih.');
      return res.redirect('/admin/perpajakan?tab=sppt');
    }
    const payable = Math.max(0, (Math.max(0, landArea*landNjop+buildingArea*buildingNjop-njopTkp)*(njkpPercent/100)*0.005)-factor);
    await db('pbb_sppt').where({ id:master.id }).update({ tahun_pajak:year, luas_bumi:landArea, luas_bangunan:buildingArea, njop_bumi:landNjop, njop_bangunan:buildingNjop, njop_tidak_kena_pajak:njopTkp, njkp_percent:njkpPercent, faktor_pengurang:factor, dibayar_tanpa_denda:paidOutsideFine, jumlah_pajak:payable, jumlah_bayar:paidOutsideFine, status:paidOutsideFine>=payable?'Lunas':'Belum Bayar', jatuh_tempo:settings.deadline, updated_at:db.fn.now() });
    flash(req,'SPPT PBB-P2 diperbarui.'); res.redirect('/admin/perpajakan?tab=sppt');
  } catch(error) { next(error); }
});

app.post('/admin/perpajakan/payment/:id', requirePermission('perpajakan.write'), verifyCsrf, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const settings = await getPbbSettings();
    const paymentDate = String(req.body.payment_date || new Date().toISOString().slice(0, 10));
    let paidAmount = 0;
    let nop = '';
    await db.transaction(async trx => {
      const row = await trx('pbb_sppt').where({ id }).whereNull('deleted_at').forUpdate().first();
      if (!row) {
        const error = new Error('SPPT tidak ditemukan');
        error.status = 404;
        throw error;
      }
      const calc = calculatePbb(row, settings);
      if (calc.isPaid) {
        const error = new Error('SPPT ini sudah lunas.');
        error.status = 409;
        throw error;
      }
      const principal = Math.max(0, calc.pokok - calc.paid);
      const fine = calc.fine;
      paidAmount = principal + fine;
      nop = row.nop;
      await trx('pbb_payments').insert({
        sppt_id: id,
        reference: `STTS-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        payment_date: paymentDate,
        pokok: principal,
        denda: fine,
        total: paidAmount,
        note: String(req.body.note || '').slice(0, 1000) || null,
        received_by: req.session.admin.id,
        created_at: db.fn.now()
      });
      await trx('pbb_sppt').where({ id }).update({
        jumlah_pajak: calc.pokok,
        jumlah_bayar: calc.pokok,
        status: 'Lunas',
        tanggal_bayar: paymentDate,
        updated_at: db.fn.now()
      });
    });
    await recordActivity(req, 'Perpajakan', 'tambah', `Penerimaan PBB ${nop}`, { amount: paidAmount });
    flash(req, 'Pelunasan PBB berhasil dicatat.');
    res.redirect('/admin/perpajakan?tab=sppt');
  } catch (error) {
    if (error.status === 404 || error.status === 409) return res.status(error.status).send(error.message);
    next(error);
  }
});

app.post('/admin/perpajakan/settings', requirePermission('perpajakan.write'), verifyCsrf, async (req, res, next) => {
  try {
    const activeYear = String(req.body.active_year || '').trim();
    const deadline = String(req.body.deadline || '').trim();
    const finePercent = Number(String(req.body.monthly_fine_percent || '').replace(',', '.'));
    const njkpPercent = Number(String(req.body.njkp_percent || '').replace(',', '.'));
    const minimumReceipt = parsePbbCurrency(req.body.minimum_receipt);
    const maxFineMonths = Number(req.body.max_fine_months);
    const bapendaAddress = String(req.body.bapenda_address || '').trim().slice(0, 255);
    const nopPrefix = String(req.body.nop_prefix || '').trim().slice(0, 40);
    const deadlineDate = new Date(`${deadline}T00:00:00Z`);
    if (!/^\d{4}$/.test(activeYear) || Number(activeYear) < 2000 || Number(activeYear) > 2100
      || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) || Number.isNaN(deadlineDate.getTime())
      || deadlineDate.toISOString().slice(0, 10) !== deadline
      || !Number.isFinite(finePercent) || finePercent < 0 || finePercent > 100
      || !Number.isFinite(njkpPercent) || njkpPercent <= 0 || njkpPercent > 100
      || !Number.isFinite(minimumReceipt) || minimumReceipt < 0
      || !Number.isInteger(maxFineMonths) || maxFineMonths < 1 || maxFineMonths > 1200
      || !bapendaAddress || !/^[0-9][0-9.-]{2,39}$/.test(nopPrefix)) {
      flash(req, 'Periksa kembali tahun pajak, alamat, kode NOP, tanggal, dan nilai pengaturan.');
      return res.redirect('/admin/perpajakan?tab=settings');
    }
    const entries = {
      active_year: activeYear,
      deadline,
      monthly_fine_percent: String(finePercent),
      njkp_percent: String(njkpPercent),
      bapenda_address: bapendaAddress,
      nop_prefix: nopPrefix,
      minimum_receipt: String(minimumReceipt),
      max_fine_months: String(maxFineMonths)
    };
    for (const [key, value] of Object.entries(entries)) {
      await db('pbb_settings').insert({ setting_key: key, setting_value: value, updated_at: db.fn.now() })
        .onConflict('setting_key').merge({ setting_value: value, updated_at: db.fn.now() });
    }
    flash(req, 'Pengaturan pajak diperbarui.');
    res.redirect('/admin/perpajakan?tab=settings');
  } catch (error) { next(error); }
});

app.get('/admin/perpajakan/:id/edit', requirePermission('perpajakan.read'), async (req, res, next) => {
  try {
    const editable = await db('pbb_sppt').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!editable) return res.status(404).send('Data SPPT tidak ditemukan.');
    res.redirect(`/admin/perpajakan?tab=dhkp&edit=${editable.id}&year=${editable.tahun_pajak}`);
  } catch (error) { next(error); }
});

app.get('/admin/perpajakan/print/dhkp', requirePermission('perpajakan.read'), async (req, res, next) => {
  try {
    const settings=await getPbbSettings(); const year=String(req.query.year||settings.activeYear);
    const builder = db('pbb_sppt').whereNull('deleted_at').where({ tahun_pajak: Number(year) });
    const dusun = String(req.query.dusun || '').trim().slice(0, 100);
    const blok = String(req.query.blok || '').trim().slice(0, 40);
    const search = String(req.query.q || '').trim().slice(0, 100);
    if (dusun) builder.andWhere('dusun', 'like', `%${dusun}%`);
    if (blok) builder.andWhere(query => query.where('nomor_blok', 'like', `%${blok}%`).orWhere('nop', 'like', `%${blok}%`));
    if (search) builder.andWhere(query => query.where('nop', 'like', `%${search}%`).orWhere('nama_wajib_pajak', 'like', `%${search}%`));
    const rows=await builder.orderBy('dusun').orderBy('nomor_blok').orderBy('nop').limit(3000);
    settings.printHeaderDesign = await getPrintHeaderDesign();
    res.render('tax-print', { printType:'dhkp', settings, year, rows:rows.map(row=>({...row,calculation:calculatePbb(row,settings)})), payments:[], weeklyRows:[] });
  } catch(error){next(error);} 
});
app.get('/admin/perpajakan/print/harian', requirePermission('perpajakan.read'), async (req, res, next) => {
  try {
    const settings = await getPbbSettings();
    const date = String(req.query.date || new Date().toISOString().slice(0, 10));
    const payments = await db('pbb_payments').whereNull('deleted_at').where({ payment_date: date }).orderBy('id');
    const sppts = await db('pbb_sppt').whereIn('id', payments.map(row => row.sppt_id)).whereNull('deleted_at');
    const byId = new Map(sppts.map(row => [row.id, row]));
    settings.printHeaderDesign = await getPrintHeaderDesign();
    res.render('tax-print', { printType: 'harian', settings, year: date.slice(0, 4), rows: payments.map(row => ({ ...row, sppt: byId.get(row.sppt_id) || null })), payments, weeklyRows: [] });
  } catch (error) { next(error); }
});
app.get('/admin/perpajakan/print/stts/:paymentId', requirePermission('perpajakan.read'), async (req, res, next) => {
  try {
    const payment = await db('pbb_payments').where({ id: req.params.paymentId }).whereNull('deleted_at').first();
    if (!payment) return res.status(404).send('Pembayaran tidak ditemukan');
    const sppt = await db('pbb_sppt').where({ id: payment.sppt_id }).whereNull('deleted_at').first();
    const settings = await getPbbSettings();
    settings.printHeaderDesign = await getPrintHeaderDesign();
    res.render('tax-print', { printType: 'stts', settings, year: String(sppt?.tahun_pajak || settings.activeYear), rows: sppt ? [{ ...sppt, calculation: calculatePbb(sppt, settings), payment }] : [], payments: [payment], weeklyRows: [] });
  } catch (error) { next(error); }
});
app.get('/admin/perpajakan/print/weekly', requirePermission('perpajakan.read'), async (req, res, next) => {
  try {
    const settings = await getPbbSettings();
    const year = String(req.query.year || settings.activeYear);
    const rows = await db('pbb_sppt').whereNull('deleted_at').where({ tahun_pajak: Number(year) }).orderBy('dusun');
    settings.printHeaderDesign = await getPrintHeaderDesign();
    res.render('tax-print', { printType: 'weekly', settings, year, rows: rows.map(row => ({ ...row, calculation: calculatePbb(row, settings) })), payments: [], weeklyRows: [] });
  } catch (error) { next(error); }
});
app.post('/admin/perpajakan', requirePermission('perpajakan.write'), verifyCsrf, (req, res, next) => savePbbSppt(req, res, next));
app.post('/admin/perpajakan/:id', requirePermission('perpajakan.write'), verifyCsrf, (req, res, next) => savePbbSppt(req, res, next, Number(req.params.id)));
app.post('/admin/perpajakan/:id/archive', requirePermission('perpajakan.write'), verifyCsrf, async (req, res, next) => {
  try {
    const row = await db('pbb_sppt').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Data SPPT tidak ditemukan.');
    if (calculatePbb(row, await getPbbSettings()).isPaid) { flash(req, 'Data yang sudah lunas tidak dapat dihapus.'); return res.redirect('/admin/perpajakan?tab=sppt'); }
    await db('pbb_sppt').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() }); await recordActivity(req, 'Perpajakan', 'hapus', `Mengarsipkan SPPT ID ${req.params.id}`); flash(req, 'Data SPPT diarsipkan.'); res.redirect('/admin/perpajakan');
  }
  catch (error) { next(error); }
});
const pbbCsvFields = ['nop', 'tahun_pajak', 'nama_wajib_pajak', 'alamat_objek_pajak', 'dusun', 'rt', 'rw', 'luas_bumi', 'luas_bangunan', 'jumlah_pajak', 'jumlah_bayar', 'jatuh_tempo', 'tanggal_bayar', 'status', 'catatan'];
app.get('/admin/perpajakan/export.xlsx', requirePermission('perpajakan.read'), async (req, res, next) => {
  try {
    const settings = await getPbbSettings();
    const year = String(req.query.year || settings.activeYear);
    const type = ['sppt', 'weekly'].includes(String(req.query.type)) ? String(req.query.type) : 'dhkp';
    const builder = db('pbb_sppt').whereNull('deleted_at').where({ tahun_pajak: Number(year) });
    const dusun = String(req.query.dusun || '').trim().slice(0, 100);
    const blok = String(req.query.blok || '').trim().slice(0, 40);
    const search = String(req.query.q || '').trim().slice(0, 100);
    if (dusun) builder.andWhere('dusun', 'like', `%${dusun}%`);
    if (blok) builder.andWhere(query => query.where('nomor_blok', 'like', `%${blok}%`).orWhere('nop', 'like', `%${blok}%`));
    if (search) builder.andWhere(query => query.where('nop', 'like', `%${search}%`).orWhere('nama_wajib_pajak', 'like', `%${search}%`));
    const rows = await builder.orderBy('dusun').orderBy('nomor_blok').orderBy('nop').limit(3000);
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Desa Panyingkiran';
    const sheetName = type === 'sppt' ? `SPPT ${year}` : type === 'weekly' ? `Mingguan ${year}` : `DHKP ${year}`;
    const sheet = workbook.addWorksheet(sheetName, { views: [{ state: 'frozen', ySplit: 1 }] });
    if (type === 'weekly') {
      sheet.columns = [
        { header: 'No', key: 'no', width: 8 }, { header: 'Dusun', key: 'dusun', width: 24 },
        { header: 'Tahun Pajak', key: 'year', width: 14 }, { header: 'Jumlah SPPT', key: 'count', width: 14 },
        { header: 'PBB Terutang (Rp)', key: 'principal', width: 20 }, { header: 'Penerimaan (Rp)', key: 'paid', width: 20 },
        { header: 'Sisa Pokok (Rp)', key: 'remaining', width: 20 }, { header: 'Realisasi (%)', key: 'realization', width: 16 }
      ];
      const byDusun = new Map();
      rows.forEach(row => {
        const name = row.dusun || 'Belum diisi';
        const summary = byDusun.get(name) || { count: 0, principal: 0, paid: 0 };
        const calculation = calculatePbb(row, settings);
        summary.count += 1;
        summary.principal += calculation.pokok;
        summary.paid += calculation.paid;
        byDusun.set(name, summary);
      });
      let index = 1;
      for (const [dusun, summary] of byDusun) {
        sheet.addRow({
          no: index++, dusun, year, count: summary.count, principal: summary.principal,
          paid: summary.paid, remaining: Math.max(0, summary.principal - summary.paid),
          realization: summary.principal ? summary.paid / summary.principal * 100 : 0
        });
      }
      const total = [...byDusun.values()].reduce((sum, summary) => ({
        count: sum.count + summary.count, principal: sum.principal + summary.principal, paid: sum.paid + summary.paid
      }), { count: 0, principal: 0, paid: 0 });
      sheet.addRow({
        dusun: 'JUMLAH', year, count: total.count, principal: total.principal, paid: total.paid,
        remaining: Math.max(0, total.principal - total.paid), realization: total.principal ? total.paid / total.principal * 100 : 0
      });
      sheet.getColumn('realization').numFmt = '0.0';
    } else if (type === 'sppt') {
      sheet.columns = [
        { header: 'No', key: 'no', width: 8 }, { header: 'NOP', key: 'nop', width: 25 },
        { header: 'Nama Wajib Pajak', key: 'name', width: 30 }, { header: 'Buku DHKP', key: 'book', width: 14 },
        { header: 'Nomor Bidang', key: 'field', width: 18 }, { header: 'Blok', key: 'block', width: 18 },
        { header: 'Dusun', key: 'dusun', width: 20 }, { header: 'Tahun Pajak', key: 'year', width: 14 },
        { header: 'PBB Terutang (Rp)', key: 'principal', width: 20 }, { header: 'Denda (Rp)', key: 'fine', width: 18 },
        { header: 'Dibayar (Rp)', key: 'paid', width: 18 }, { header: 'Sisa Tagihan (Rp)', key: 'remaining', width: 20 },
        { header: 'Tanggal Bayar', key: 'paymentDate', width: 18 }, { header: 'Status', key: 'status', width: 18 }
      ];
      rows.forEach((row, index) => {
        const calculation = calculatePbb(row, settings);
        sheet.addRow({
          no: index + 1, nop: row.nop, name: row.nama_wajib_pajak, book: row.buku,
          field: row.nomor_bidang, block: row.nomor_blok, dusun: row.dusun, year: row.tahun_pajak,
          principal: calculation.pokok, fine: calculation.fine, paid: calculation.paid,
          remaining: calculation.tunggakan, paymentDate: row.tanggal_bayar, status: calculation.isPaid ? 'Lunas' : 'Belum Bayar'
        });
      });
    } else {
      sheet.columns = [
        { header: 'No', key: 'no', width: 7 }, { header: 'NOP', key: 'nop', width: 25 },
        { header: 'Nama Wajib Pajak', key: 'nama', width: 30 }, { header: 'Nomor Bidang', key: 'bidang', width: 18 },
        { header: 'Nomor Blok', key: 'blok', width: 18 }, { header: 'Buku', key: 'buku', width: 14 },
        { header: 'Dusun', key: 'dusun', width: 20 }, { header: 'Tahun Pajak', key: 'tahun', width: 12 },
        { header: 'Luas Bumi (m2)', key: 'luasBumi', width: 16 }, { header: 'Luas Bangunan (m2)', key: 'luasBangunan', width: 20 },
        { header: 'NJOP Bumi (Rp)', key: 'njopBumi', width: 18 }, { header: 'NJOP Bangunan (Rp)', key: 'njopBangunan', width: 20 },
        { header: 'NJOP Tidak Kena Pajak (Rp)', key: 'njopTkp', width: 26 }, { header: 'Faktor Pengurang (Rp)', key: 'faktor', width: 21 }, { header: 'NJKP (%)', key: 'njkp', width: 12 },
        { header: 'PBB Terutang (Rp)', key: 'pokok', width: 19 }, { header: 'Dibayar (Rp)', key: 'paid', width: 17 },
        { header: 'Status', key: 'status', width: 16 }
      ];
      rows.forEach((row, index) => {
        const calculation = calculatePbb(row, settings);
        sheet.addRow({
          no: index + 1, nop: row.nop, nama: row.nama_wajib_pajak, bidang: row.nomor_bidang,
          blok: row.nomor_blok, buku: row.buku, dusun: row.dusun, tahun: row.tahun_pajak,
          luasBumi: Number(row.luas_bumi || 0), luasBangunan: Number(row.luas_bangunan || 0),
          njopBumi: Number(row.njop_bumi || 0), njopBangunan: Number(row.njop_bangunan || 0),
          njopTkp: Number(row.njop_tidak_kena_pajak || 0), faktor: Number(row.faktor_pengurang || 0), njkp: Number(row.njkp_percent ?? settings.njkpPercent),
          pokok: calculation.pokok, paid: calculation.paid, status: calculation.isPaid ? 'Lunas' : 'Belum Bayar'
        });
      });
    }
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF087D78' } };
    sheet.autoFilter = { from: 'A1', to: `${String.fromCharCode(64 + sheet.columns.length)}1` };
    const buffer = await workbook.xlsx.writeBuffer();
    res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .attachment(`${type === 'weekly' ? 'laporan-mingguan' : type}-${year}.xlsx`).send(Buffer.from(buffer));
  } catch (error) { next(error); }
});
app.get('/admin/perpajakan/export.csv', requirePermission('perpajakan.read'), async (req, res, next) => {
  try {
    const rows = await db('pbb_sppt').select(pbbCsvFields).whereNull('deleted_at').orderBy('tahun_pajak').orderBy('nop');
    const csv = [pbbCsvFields.join(','), ...rows.map(row => pbbCsvFields.map(field => csvEscape(row[field])).join(','))].join('\r\n');
    res.type('text/csv; charset=utf-8').attachment('data-pbb-sppt.csv').send(`\uFEFF${csv}`);
  } catch (error) { next(error); }
});
app.post('/admin/perpajakan/import.csv', requirePermission('perpajakan.write'), csvFileUpload.single('csv'), verifyPrivateUploadCsrf, async (req, res, next) => {
  try {
    if (!req.file) return res.status(422).send('File CSV wajib dipilih.');
    const rows = parseCsv(req.file.buffer.toString('utf8'));
    if (rows.length < 2) return res.status(422).send('CSV harus memuat header dan setidaknya satu baris.');
    const headers = rows[0].map(value => value.trim().toLowerCase());
    const items = rows.slice(1).map((cells, index) => {
      if (cells.length !== headers.length) throw new Error(`Jumlah kolom tidak cocok pada baris ${index + 2}.`);
      return Object.fromEntries(headers.map((header, cellIndex) => [header, String(cells[cellIndex] || '').trim()]));
    }).map((row, index) => {
      const nop = normalizedNop(row.nop);
      const year = Number(row.tahun_pajak);
      const tax = Number(String(row.jumlah_pajak || '0').replace(',', '.'));
      const status = ['Lunas', 'Belum Bayar'].includes(row.status) ? row.status : 'Belum Bayar';
      if (!validNop(nop) || !Number.isInteger(year) || year < 2000 || year > 2100 || !row.nama_wajib_pajak || !Number.isFinite(tax) || tax < 0) throw new Error(`Data NOP, tahun, nama, atau nominal tidak valid pada baris ${index + 2}.`);
      const amountPaid = status === 'Lunas' ? tax : Math.min(tax, Number(String(row.jumlah_bayar || '0').replace(',', '.')) || 0);
      return { nop, tahun_pajak: year, nama_wajib_pajak: row.nama_wajib_pajak.slice(0, 160), alamat_objek_pajak: (row.alamat_objek_pajak || '').slice(0, 255), dusun: (row.dusun || '').slice(0, 100), rt: (row.rt || '').replace(/\D/g, '').slice(0, 3) || null, rw: (row.rw || '').replace(/\D/g, '').slice(0, 3) || null, luas_bumi: row.luas_bumi ? Number(row.luas_bumi) : null, luas_bangunan: row.luas_bangunan ? Number(row.luas_bangunan) : null, jumlah_pajak: tax, jumlah_bayar: amountPaid, jatuh_tempo: row.jatuh_tempo || null, tanggal_bayar: row.tanggal_bayar || null, status, catatan: (row.catatan || '').slice(0, 2000) || null, updated_at: db.fn.now(), deleted_at: null };
    });
    await db.transaction(async trx => {
      for (const item of items) await trx('pbb_sppt').insert(item).onConflict(['nop', 'tahun_pajak']).merge(item);
    });
    flash(req, `${items.length} baris SPPT berhasil diimpor.`);
    res.redirect('/admin/perpajakan');
  } catch (error) {
    if (error.status) return res.status(error.status).send(error.message);
    if (error.message && /CSV|baris|Data NOP/i.test(error.message)) return res.status(422).send(error.message);
    next(error);
  }
});

const defaultAidPrograms = ['BLT-DD', 'PKH', 'BPNT', 'Bantuan Pangan/Rastra'];
function renderAidPortal(res, locals = {}) {
  return res.render('aid-portal', { aidResults: [], aidError: null, ...locals });
}
async function loadAidAdminData(query = {}) {
  const search = String(query.q || '').trim().slice(0, 100);
  const programFilter = String(query.program || '').trim().slice(0, 160);
  const statusFilter = String(query.status || '').trim().slice(0, 40);
  const dusunFilter = String(query.dusun || '').trim().slice(0, 100);
  const builder = db('bansos_penerima as b').leftJoin('penduduk as p', 'b.penduduk_id', 'p.id').leftJoin('keluarga as k', 'b.keluarga_id', 'k.id')
    .select('b.*', 'p.nama_lengkap as current_name', 'p.nik as current_nik', 'p.alamat as current_address', 'k.no_kk as current_no_kk')
    .whereNull('b.deleted_at');
  if (search) builder.andWhere(queryBuilder => queryBuilder.where('b.nik', 'like', `%${search}%`).orWhere('p.nik', 'like', `%${search}%`).orWhere('b.nama_penerima', 'like', `%${search}%`).orWhere('p.nama_lengkap', 'like', `%${search}%`));
  if (programFilter) builder.andWhere('b.nama_program', programFilter);
  if (statusFilter) builder.andWhere('b.status', statusFilter);
  if (dusunFilter) builder.andWhere('b.dusun', 'like', `%${dusunFilter}%`);
  const recipients = await builder.orderBy('b.nama_program').orderBy('b.nama_penerima').limit(1000);
  const history = recipients.length
    ? await db('bansos_penyaluran').whereIn('penerima_id', recipients.map(item => item.id)).whereNull('deleted_at').orderBy('tanggal_salur', 'desc').orderBy('id', 'desc')
    : [];
  const historyByRecipient = new Map();
  for (const row of history) historyByRecipient.set(row.penerima_id, [...(historyByRecipient.get(row.penerima_id) || []), row]);
  recipients.forEach(item => { item.disbursements = historyByRecipient.get(item.id) || []; });
  const people = await db('penduduk').whereNull('deleted_at').where({ status_kependudukan: 'aktif', status_hidup: 'hidup' }).orderBy('nama_lengkap').limit(2000);
  const programs = [...new Set([...defaultAidPrograms, ...recipients.map(item => item.nama_program).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'id'));
  const summary = {
    total: recipients.length,
    active: recipients.filter(item => item.status === 'Aktif').length,
    verified: recipients.filter(item => item.status === 'Diverifikasi').length,
    closed: recipients.filter(item => item.status === 'Tidak Layak/Selesai').length
  };
  return { recipients, people, programs, summary, searchTerm: search, programFilter, statusFilter, dusunFilter };
}
async function saveAidRecipient(req, res, next, id = null) {
  try {
    const nik = String(req.body.nik || '').replace(/\D/g, '');
    const program = String(req.body.nama_program || '').trim().slice(0, 160);
    const year = Number(req.body.tahun);
    const status = String(req.body.status || 'Aktif');
    if (!/^\d{16}$/.test(nik) || !program || !Number.isInteger(year) || year < 2000 || year > 2100 || !['Aktif', 'Diverifikasi', 'Tidak Layak/Selesai'].includes(status)) {
      flash(req, 'Periksa NIK, program, tahun, dan status penerima.');
      return res.redirect('/admin/bansos');
    }
    const person = await db('penduduk').where({ nik, status_kependudukan: 'aktif', status_hidup: 'hidup' }).whereNull('deleted_at').first();
    if (!person) {
      flash(req, 'NIK tidak ditemukan pada penduduk aktif.');
      return res.redirect('/admin/bansos');
    }
    const duplicate = await db('bansos_penerima').where({ penduduk_id: person.id, nama_program: program, tahun: year }).whereNull('deleted_at').modify(query => id && query.whereNot({ id })).first();
    if (duplicate) {
      flash(req, 'KPM untuk program dan tahun tersebut sudah terdaftar.');
      return res.redirect('/admin/bansos');
    }
    const values = {
      penduduk_id: person.id, keluarga_id: person.keluarga_id || null, nik: person.nik, no_kk: person.no_kk,
      nama_penerima: person.nama_lengkap, dusun: person.dusun || null, rt: person.rt || null, rw: person.rw || null,
      nama_program: program, tahun: year, status, catatan: String(req.body.catatan || '').trim().slice(0, 2000) || null, updated_at: db.fn.now()
    };
    if (id) await db('bansos_penerima').where({ id }).whereNull('deleted_at').update(values);
    else await db('bansos_penerima').insert({ ...values, created_at: db.fn.now() });
    await recordActivity(req, 'Bansos', id ? 'ubah' : 'tambah', `${id ? 'Memperbarui' : 'Menambahkan'} KPM ${nik} program ${program}`);
    flash(req, id ? 'Data KPM diperbarui.' : 'KPM berhasil ditambahkan.');
    res.redirect('/admin/bansos');
  } catch (error) { next(error); }
}
app.get('/bansos', (_req, res) => renderAidPortal(res));
app.post('/bansos/cek', verifyCsrf, async (req, res, next) => {
  try {
    const nik = String(req.body.nik || '').replace(/\D/g, '');
    if (!/^\d{16}$/.test(nik)) return renderAidPortal(res, { aidError: 'NIK harus terdiri dari 16 digit.' });
    const recipients = await db('bansos_penerima as b').leftJoin('penduduk as p', 'b.penduduk_id', 'p.id')
      .select('b.id', 'b.nama_program', 'b.tahun', 'b.status', 'b.nama_penerima', 'p.nama_lengkap as current_name')
      .where(builder => builder.where('b.nik', nik).orWhere('p.nik', nik)).whereNull('b.deleted_at').orderBy('b.tahun', 'desc').limit(30);
    if (!recipients.length) return renderAidPortal(res, { aidError: 'Data kepesertaan tidak ditemukan.' });
    const history = await db('bansos_penyaluran').whereIn('penerima_id', recipients.map(item => item.id)).whereNull('deleted_at').orderBy('tanggal_salur', 'desc');
    const byRecipient = new Map();
    history.forEach(row => byRecipient.set(row.penerima_id, [...(byRecipient.get(row.penerima_id) || []), row]));
    renderAidPortal(res, { aidResults: recipients.map(item => ({ ...item, nama_masked: maskPersonName(item.nama_penerima || item.current_name), disbursements: byRecipient.get(item.id) || [] })) });
  } catch (error) { next(error); }
});
app.get('/admin/bansos', requirePermission('bansos.read'), async (req, res, next) => {
  try { res.render('admin-aid', { pageTitle: 'Bansos Desa', ...(await loadAidAdminData(req.query)), editable: null, csrfToken: res.locals.csrfToken }); }
  catch (error) { next(error); }
});
app.get('/admin/bansos/export.csv', requirePermission('bansos.read'), async (_req, res, next) => {
  try {
    const fields = ['nik', 'no_kk', 'nama_penerima', 'nama_program', 'tahun', 'status', 'catatan'];
    const rows = await db('bansos_penerima').select(fields).whereNull('deleted_at').orderBy('tahun').orderBy('nama_program');
    const csv = [fields.join(','), ...rows.map(row => fields.map(field => csvEscape(row[field])).join(','))].join('\r\n');
    res.type('text/csv; charset=utf-8').attachment('data-kpm.csv').send(`\uFEFF${csv}`);
  } catch (error) { next(error); }
});
app.post('/admin/bansos/import.csv', requirePermission('bansos.write'), csvFileUpload.single('csv'), verifyPrivateUploadCsrf, async (req, res, next) => {
  try {
    if (!req.file) return res.status(422).send('File CSV wajib dipilih.');
    const parsed = parseCsv(req.file.buffer.toString('utf8'));
    if (parsed.length < 2) return res.status(422).send('CSV harus memuat header dan setidaknya satu baris.');
    const headers = parsed[0].map(value => value.trim().toLowerCase());
    const rows = parsed.slice(1).map((cells, index) => {
      if (cells.length !== headers.length) throw new Error(`Jumlah kolom tidak cocok pada baris ${index + 2}.`);
      return Object.fromEntries(headers.map((header, cellIndex) => [header, String(cells[cellIndex] || '').trim()]));
    });
    const items = [];
    for (const [index, row] of rows.entries()) {
      const nik = String(row.nik || '').replace(/\D/g, '');
      const year = Number(row.tahun);
      const program = String(row.nama_program || '').trim().slice(0, 160);
      const status = ['Aktif', 'Diverifikasi', 'Tidak Layak/Selesai'].includes(row.status) ? row.status : 'Aktif';
      if (!/^\d{16}$/.test(nik) || !program || !Number.isInteger(year) || year < 2000 || year > 2100) throw new Error(`NIK, program, atau tahun tidak valid pada baris ${index + 2}.`);
      const person = await db('penduduk').where({ nik, status_kependudukan: 'aktif', status_hidup: 'hidup' }).whereNull('deleted_at').first();
      if (!person) throw new Error(`NIK tidak ditemukan pada penduduk aktif di baris ${index + 2}.`);
      items.push({ person, program, year, status, catatan: String(row.catatan || '').slice(0, 2000) || null });
    }
    await db.transaction(async trx => {
      for (const item of items) {
        const values = { penduduk_id: item.person.id, keluarga_id: item.person.keluarga_id || null, nik: item.person.nik, no_kk: item.person.no_kk, nama_penerima: item.person.nama_lengkap, dusun: item.person.dusun || null, rt: item.person.rt || null, rw: item.person.rw || null, nama_program: item.program, tahun: item.year, status: item.status, catatan: item.catatan, updated_at: db.fn.now(), deleted_at: null };
        const existing = await trx('bansos_penerima').where({ penduduk_id: item.person.id, nama_program: item.program, tahun: item.year }).whereNull('deleted_at').first();
        if (existing) await trx('bansos_penerima').where({ id: existing.id }).update(values);
        else await trx('bansos_penerima').insert({ ...values, created_at: db.fn.now() });
      }
    });
    flash(req, `${items.length} KPM berhasil diimpor.`);
    res.redirect('/admin/bansos');
  } catch (error) {
    if (error.status) return res.status(error.status).send(error.message);
    if (error.message && /CSV|baris|NIK|program|tahun/i.test(error.message)) return res.status(422).send(error.message);
    next(error);
  }
});
app.post('/admin/bansos', requirePermission('bansos.write'), verifyCsrf, (req, res, next) => saveAidRecipient(req, res, next));
app.get('/admin/bansos/:id/edit', requirePermission('bansos.read'), async (req, res, next) => {
  try {
    const editable = await db('bansos_penerima').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!editable) return res.status(404).send('KPM tidak ditemukan.');
    res.render('admin-aid', { pageTitle: 'Edit KPM', ...(await loadAidAdminData(req.query)), editable, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.post('/admin/bansos/:id', requirePermission('bansos.write'), verifyCsrf, (req, res, next) => saveAidRecipient(req, res, next, Number(req.params.id)));
app.post('/admin/bansos/:id/archive', requirePermission('bansos.write'), verifyCsrf, async (req, res, next) => {
  try { await db('bansos_penerima').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() }); await recordActivity(req, 'Bansos', 'hapus', `Mengarsipkan KPM ID ${req.params.id}`); flash(req, 'KPM diarsipkan.'); res.redirect('/admin/bansos'); }
  catch (error) { next(error); }
});
app.post('/admin/bansos/:id/penyaluran', requirePermission('bansos.write'), privateAttachmentUpload.single('bukti'), verifyPrivateUploadCsrf, async (req, res, next) => {
  try {
    const penerimaId = Number(req.params.id);
    const periode = String(req.body.periode || '').trim().slice(0, 80);
    const nominal = req.body.nominal ? Number(req.body.nominal) : null;
    const tanggal = String(req.body.tanggal_salur || '').trim();
    const status = String(req.body.status || 'Tersalurkan');
    const recipient = await db('bansos_penerima').where({ id: penerimaId }).whereNull('deleted_at').first();
    if (!recipient || !periode || !['Tersalurkan', 'Belum Tersalurkan'].includes(status) || (nominal !== null && (!Number.isFinite(nominal) || nominal < 0)) || (tanggal && (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || Number.isNaN(Date.parse(tanggal))))) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Periksa kembali data penyaluran.');
      return res.redirect('/admin/bansos');
    }
    await db('bansos_penyaluran').insert({ penerima_id: penerimaId, periode, tanggal_salur: tanggal || null, nominal, bentuk_barang: String(req.body.bentuk_barang || '').trim().slice(0, 180) || null, status, catatan: String(req.body.catatan || '').trim().slice(0, 1000) || null, bukti_path: req.file ? path.basename(req.file.filename) : null, disalurkan_oleh: req.session.admin.id, created_at: db.fn.now(), updated_at: db.fn.now() });
    flash(req, 'Riwayat penyaluran dicatat.');
    res.redirect('/admin/bansos');
  } catch (error) { if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {}); next(error); }
});
app.post('/admin/bansos/penyaluran/:id/archive', requirePermission('bansos.write'), verifyCsrf, async (req, res, next) => {
  try { await db('bansos_penyaluran').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() }); flash(req, 'Riwayat penyaluran diarsipkan.'); res.redirect('/admin/bansos'); }
  catch (error) { next(error); }
});
app.get('/admin/bansos/penyaluran/:id/bukti', requirePermission('bansos.read'), async (req, res, next) => {
  try {
    const row = await db('bansos_penyaluran').where({ id: req.params.id }).whereNull('deleted_at').first();
    if (!row?.bukti_path) return res.status(404).send('Bukti penyaluran tidak ditemukan.');
    res.sendFile(path.join(privateUploadDir, path.basename(row.bukti_path)));
  } catch (error) { next(error); }
});

const visitorSubmissionLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false });
app.get('/resepsionis', (_req, res) => res.render('reception-portal', { visitSaved: false, visitError: null }));
app.post('/resepsionis/kunjungan', visitorSubmissionLimiter, privateAttachmentUpload.fields([{ name: 'foto', maxCount: 1 }, { name: 'tanda_tangan', maxCount: 1 }]), verifyPrivateUploadCsrf, async (req, res, next) => {
  const uploadedFiles = Object.values(req.files || {}).flat();
  try {
    const nama = String(req.body.nama_tamu || '').trim().slice(0, 160);
    const telepon = String(req.body.telepon || '').replace(/\D/g, '').slice(0, 15);
    const tujuan = String(req.body.tujuan || '').trim().slice(0, 255);
    if (!nama || !tujuan || (telepon && !/^\d{8,15}$/.test(telepon))) {
      await Promise.all(uploadedFiles.map(file => fs.promises.unlink(file.path).catch(() => {})));
      return res.status(422).render('reception-portal', { visitSaved: false, visitError: 'Nama dan tujuan wajib diisi. Nomor kontak harus 8-15 digit.' });
    }
    const photo = req.files?.foto?.[0] || null;
    const signature = req.files?.tanda_tangan?.[0] || null;
    if ([photo, signature].some(file => file && path.extname(file.originalname).toLowerCase() === '.pdf')) {
      await Promise.all(uploadedFiles.map(file => fs.promises.unlink(file.path).catch(() => {})));
      return res.status(422).render('reception-portal', { visitSaved: false, visitError: 'Foto dan tanda tangan harus berupa gambar JPG, PNG, atau WebP.' });
    }
    await db('buku_tamu').insert({
      nama_tamu: nama, instansi: String(req.body.instansi || '').trim().slice(0, 160) || null,
      asal: String(req.body.asal || '').trim().slice(0, 180) || null,
      alamat_tamu: String(req.body.alamat_tamu || '').trim().slice(0, 255) || null,
      telepon: telepon || null, tujuan, unit_tujuan: String(req.body.unit_tujuan || '').trim().slice(0, 120) || null,
      pejabat_tujuan: String(req.body.pejabat_tujuan || '').trim().slice(0, 120) || null,
      foto_path: photo ? path.basename(photo.filename) : null,
      tanda_tangan_path: signature ? path.basename(signature.filename) : null,
      status: 'Sedang Berkunjung', waktu_masuk: db.fn.now(), updated_at: db.fn.now()
    });
    res.render('reception-portal', { visitSaved: true, visitError: null });
  } catch (error) {
    await Promise.all(uploadedFiles.map(file => fs.promises.unlink(file.path).catch(() => {})));
    next(error);
  }
});
app.get('/admin/resepsionis', requirePermission('resepsionis.read'), async (req, res, next) => {
  try {
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    const status = String(req.query.status || '').trim();
    const builder = db('buku_tamu').whereNull('deleted_at');
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) builder.where('waktu_masuk', '>=', `${from} 00:00:00`);
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) builder.where('waktu_masuk', '<=', `${to} 23:59:59`);
    if (status && ['Sedang Berkunjung', 'Selesai'].includes(status)) builder.where({ status });
    const visits = await builder.orderBy('waktu_masuk', 'desc').limit(500);
    const summary = {
      total: visits.length,
      sedang: visits.filter(visit => visit.status === 'Sedang Berkunjung').length,
      selesai: visits.filter(visit => visit.status === 'Selesai').length
    };
    res.render('admin-reception', { pageTitle: 'Resepsionis', visits, summary, from, to, statusFilter: status, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.post('/admin/resepsionis/:id/checkout', requirePermission('resepsionis.write'), verifyCsrf, async (req, res, next) => {
  try {
    await db('buku_tamu').where({ id: req.params.id }).whereNull('deleted_at').where({ status: 'Sedang Berkunjung' }).update({ status: 'Selesai', waktu_keluar: db.fn.now(), updated_at: db.fn.now() });
    await recordActivity(req, 'Resepsionis', 'ubah', `Menandai kunjungan ID ${req.params.id} selesai`);
    flash(req, 'Kunjungan ditandai selesai.');
    res.redirect('/admin/resepsionis');
  } catch (error) { next(error); }
});
app.post('/admin/resepsionis/:id/archive', requirePermission('resepsionis.write'), verifyCsrf, async (req, res, next) => {
  try { await db('buku_tamu').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() }); flash(req, 'Catatan kunjungan diarsipkan.'); res.redirect('/admin/resepsionis'); }
  catch (error) { next(error); }
});
app.get('/admin/resepsionis/:id/:file', requirePermission('resepsionis.read'), async (req, res, next) => {
  try {
    const row = await db('buku_tamu').where({ id: req.params.id }).whereNull('deleted_at').first();
    const fileName = req.params.file === 'foto' ? row?.foto_path : req.params.file === 'tanda-tangan' ? row?.tanda_tangan_path : null;
    if (!fileName) return res.status(404).send('Lampiran kunjungan tidak ditemukan.');
    res.sendFile(path.join(privateUploadDir, path.basename(fileName)));
  } catch (error) { next(error); }
});

async function renderWebsiteHome(_req, res, next) {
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
      populationSummary: await getPopulationSummary(),
      homeBannerImages: (() => { try { return Array.isArray(homeBanner?.banner_images) ? homeBanner.banner_images : JSON.parse(homeBanner?.banner_images || '[]'); } catch (_error) { return []; } })(),
      homeBannerEmbed: bannerVideoInfo(homeBanner?.video_url).embed, homeBannerType: bannerVideoInfo(homeBanner?.video_url).type });
  } catch (error) { next(error); }
}
app.get('/', renderWebsiteHome);
app.get('/web-profil', (_req, res) => res.redirect(301, '/'));
app.get('/api/population-summary', async (_req, res, next) => {
  try { res.json(await getPopulationSummary()); } catch (error) { next(error); }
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
    renderPublic(res, 'infografis', { pageTitle: `${selected.category} Desa Panyingkiran`, infographic: selected, infographicTabs, infographicYearOptions, chartData: makeChartData(selected), populationData: makePopulationData(selected), populationSummary: selected.category === 'Penduduk' ? await getPopulationSummary() : null, budget: apbItems });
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
    renderPublic(res, 'custom-page', { item: { ...item, content: sanitizePageBuilderContent(item.content) }, publicDocuments, pageTitle: item.title, pageBanner: pageBannerCategory ? await getPageBanner(pageBannerCategory) : null });
  } catch (error) { next(error); }
});

const complaintCategories = ['Umum', 'Sosial', 'Keamanan', 'Kesehatan', 'Kebersihan', 'Pembangunan', 'Permintaan', 'Lainnya'];
app.get('/pengaduan', async (_req, res, next) => {
  try { renderPublic(res, 'complaint', { complaintCategories }); } catch (error) { next(error); }
});
app.post('/pengaduan', complaintAttachmentUpload.single('attachment'), verifyCsrf, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim().slice(0, 120);
    const phone = String(req.body.phone || '').trim().slice(0, 40);
    const subject = String(req.body.subject || '').trim().slice(0, 180);
    const message = String(req.body.message || '').trim().slice(0, 5000);
    if (!name || !/^\d{8,15}$/.test(phone) || !complaintCategories.includes(subject) || message.length < 10) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      if (req.xhr || req.get('accept')?.includes('application/json')) return res.status(422).json({ error: 'Isi nama, nomor telepon/WA 8-15 digit, kategori, dan isi pengaduan minimal 10 karakter.' });
      return renderPublic(res.status(422), 'complaint', {
        formError: 'Isi nama, nomor telepon/WA 8-15 digit, kategori, dan isi pengaduan minimal 10 karakter.',
        formValues: { ...req.body, phone }, complaintCategories
      });
    }
    const reference = `BW-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const attachment = req.file ? `/uploads/${req.file.filename}` : null;
    await db('complaints').insert({ reference, name, phone, subject, message, attachment, status: 'Menunggu' });
    if (req.xhr || req.get('accept')?.includes('application/json')) return res.json({ ok: true, reference });
    renderPublic(res, 'complaint', { submittedReference: reference, complaintCategories });
  } catch (error) {
    if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
    if (req.xhr || req.get('accept')?.includes('application/json')) return res.status(500).json({ error: 'Pengaduan gagal dikirim. Coba kembali.' });
    next(error);
  }
});
app.post('/pengaduan/cek', verifyCsrf, async (req, res, next) => {
  try {
    const reference = String(req.body.reference || '').trim().toUpperCase().slice(0, 20);
    const complaint = await db('complaints').where({ reference }).whereNull('deleted_at').first();
    renderPublic(res, 'complaint', { complaintCategories, checkedReference: reference, checkedComplaint: complaint || null,
      checkError: complaint ? null : 'Nomor tiket belum ditemukan. Periksa kembali nomor yang dimasukkan.' });
  } catch (error) { next(error); }
});

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
app.get('/api/me', (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!req.session.admin) return res.status(401).json({ authenticated: false });
  return res.json({ authenticated: true, admin: { id: req.session.admin.id, username: req.session.admin.username, role_key: req.session.admin.role_key, permissions: req.session.admin.permissions } });
});
app.get('/api/session', (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!req.session.admin) return res.status(401).json({ authenticated: false });
  return res.json({ authenticated: true, expiresAt: new Date(Date.now() + sessionMaxAge).toISOString(), admin: { id: req.session.admin.id, username: req.session.admin.username, role_key: req.session.admin.role_key } });
});
app.get('/login', (req, res) => {
  const requested = String(req.query.returnTo || '').trim();
  res.redirect(`/admin?returnTo=${encodeURIComponent(requested ? safeReturnTo(requested, '/gate/menu') : '/gate/menu')}`);
});
app.get('/admin/login', (req, res) => res.redirect(`/admin?returnTo=${encodeURIComponent(safeReturnTo(req.query.returnTo, '/gate/menu'))}`));
app.get('/login/success', requireAdmin, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.render('admin-login-success', { pageTitle: 'Login Berhasil', redirectTo: safeReturnTo(req.query.returnTo, '/gate/menu') });
});
app.get('/admin/lupa-kata-sandi', (req, res) => res.render('admin-login', { pageTitle: 'Masuk', error: 'Fitur pemulihan kata sandi akan dikelola oleh administrator sistem.', loginReturnTo: '/gate/menu', csrfToken: res.locals.csrfToken }));
async function authenticateAdmin(req, res, next) {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const admin = await db('admins').where({ username }).first();
    if (!admin || admin.is_active === false || admin.deleted_at || !bcrypt.compareSync(password, admin.password_hash)) {
      return res.status(401).render('admin-login', { pageTitle: 'Masuk', error: 'Username atau kata sandi tidak sesuai.', loginReturnTo: safeReturnTo(req.body.returnTo, '/gate/menu'), csrfToken: res.locals.csrfToken });
    }
    const role = await db('admin_roles').where({ role_key: admin.role_key || 'superadmin' }).first();
    let permissions = ['*'];
    try { permissions = JSON.parse(role?.permissions || '["*"]'); } catch (_error) { permissions = []; }
    req.session.regenerate(error => {
      if (error) return next(error);
      req.session.admin = { id: admin.id, username: admin.username, display_name: admin.display_name || admin.username, email: admin.email || '', avatar_path: admin.avatar_path || '', role_key: role?.role_key || 'superadmin', permissions: Array.isArray(permissions) ? permissions : [] };
      req.session.csrfToken = crypto.randomBytes(32).toString('hex');
      req.session.cookie.maxAge = sessionMaxAge;
      req.session.save(saveError => {
        if (saveError) return next(saveError);
        const destination = safeReturnTo(req.body.returnTo, '/gate/menu');
        res.redirect(`/login/success?returnTo=${encodeURIComponent(destination)}`);
      });
    });
  } catch (error) { next(error); }
}
app.post('/login', loginLimiter, verifyCsrf, authenticateAdmin);
app.post('/admin/login', loginLimiter, verifyCsrf, authenticateAdmin);
function requireSuperAdmin(req, res, next) {
  if (!req.session.admin) return res.redirect(`/admin?returnTo=${encodeURIComponent(safeReturnTo(req.originalUrl, '/gate/menu'))}`);
  if (req.session.admin.role_key !== 'superadmin') return res.status(403).send('Hanya super admin yang dapat mengelola akun dan role.');
  next();
}

const settingsModules = [
  { key: 'dashboard', label: 'Dashboard', menu: 'Dashboard utama' },
  { key: 'web-profile', label: 'Web Profil Desa', menu: 'CMS Web Profil' },
  { key: 'administrasi', label: 'Administrasi Desa', menu: 'Keluarga dan penduduk' },
  { key: 'pelayanan', label: 'Pelayanan Desa', menu: 'Permohonan surat' },
  { key: 'perpajakan', label: 'Perpajakan Desa', menu: 'SPPT PBB-P2' },
  { key: 'bansos', label: 'Bansos Desa', menu: 'KPM dan penyaluran' },
  { key: 'resepsionis', label: 'Resepsionis', menu: 'Buku tamu' },
  { key: 'laporan', label: 'Pusat Laporan', menu: 'Rekap lintas modul' },
  { key: 'audit-log', label: 'Audit Log', menu: 'Aktivitas sistem' }
];

app.get('/admin/pengaturan', requireSuperAdmin, async (req, res, next) => {
  try {
    const tab = ['roles', 'print-header'].includes(req.query.tab) ? req.query.tab : 'accounts';
    const accounts = await db('admins').whereNull('deleted_at').orderBy('display_name').orderBy('username');
    const roles = await db('admin_roles').orderBy('label');
    const roleKey = String(req.query.role || roles[0]?.role_key || '');
    const permissions = await db('role_permissions').where({ role_key: roleKey });
    const permissionMap = new Map(permissions.map(row => [row.module_key, row]));
    const printHeaderDesign = tab === 'print-header' ? await getPrintHeaderDesign() : null;
    res.render('admin-settings', { pageTitle: 'Pengaturan', tab, accounts, roles, roleKey, permissionMap, settingsModules, printHeaderDesign, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});

app.post('/admin/pengaturan/print-header', requireSuperAdmin, upload.single('header_logo'), verifyCsrf, async (req, res, next) => {
  try {
    const current = await getPrintHeaderDesign();
    let submitted = {};
    try { submitted = JSON.parse(String(req.body.print_header_design || '{}')); } catch (_) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Desain kop tidak valid. Periksa kembali isian baris teks.');
      return res.redirect('/admin/pengaturan?tab=print-header');
    }
    const design = normalizePrintHeaderDesign({
      logoPath: req.file ? `/uploads/${path.basename(req.file.filename)}` : submitted.logoPath || current.logoPath,
      borderStyle: submitted.borderStyle,
      lines: submitted.lines
    });
    if (req.file) await compressUploadedImages({ header_logo: [req.file] });
    await saveSiteSetting('print_header_design', JSON.stringify(design));
    flash(req, 'Desain kop cetak berhasil disimpan.');
    res.redirect('/admin/pengaturan?tab=print-header');
  } catch (error) { next(error); }
});

app.post('/admin/pengaturan/accounts', requireSuperAdmin, upload.single('avatar'), verifyCsrf, async (req, res, next) => {
  try {
    const displayName = String(req.body.display_name || '').trim().slice(0, 160);
    const username = String(req.body.username || '').trim().slice(0, 80);
    const email = String(req.body.email || '').trim().slice(0, 254);
    const roleKey = String(req.body.role_key || 'operator');
    const password = String(req.body.password || '');
    const accountId = Number(req.body.account_id || 0);
    if (!displayName || !username || !email || (accountId === 0 && !password)) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Nama, nama pengguna, email, dan password wajib diisi untuk akun baru.');
      return res.redirect('/admin/pengaturan?tab=accounts');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Format email akun tidak valid.');
      return res.redirect('/admin/pengaturan?tab=accounts');
    }
    if (password && password.length < 8) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Password minimal 8 karakter.');
      return res.redirect('/admin/pengaturan?tab=accounts');
    }
    const role = await db('admin_roles').where({ role_key: roleKey }).first();
    if (!role) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Role tidak ditemukan.');
      return res.redirect('/admin/pengaturan?tab=accounts');
    }
    const duplicate = await db('admins').where({ username }).whereNull('deleted_at').modify(query => accountId > 0 && query.whereNot({ id: accountId })).first();
    if (duplicate) {
      if (req.file?.path) await fs.promises.unlink(req.file.path).catch(() => {});
      flash(req, 'Nama pengguna sudah digunakan.');
      return res.redirect('/admin/pengaturan?tab=accounts');
    }
    const values = { username, display_name: displayName, email, role_key: roleKey, is_active: req.body.is_active === 'on', updated_at: db.fn.now() };
    if (req.file?.path) values.avatar_path = `/uploads/${path.basename(req.file.filename)}`;
    if (password) values.password_hash = bcrypt.hashSync(password, 12);
    if (accountId > 0) await db('admins').where({ id: accountId }).whereNull('deleted_at').update(values);
    else await db('admins').insert({ ...values, password_hash: values.password_hash, is_active: values.is_active !== false, created_at: db.fn.now() });
    flash(req, accountId > 0 ? 'Akun berhasil diperbarui.' : 'Akun baru berhasil ditambahkan.');
    res.redirect('/admin/pengaturan?tab=accounts');
  } catch (error) { next(error); }
});

app.post('/admin/pengaturan/accounts/:id/status', requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    if (Number(req.params.id) === req.session.admin.id) return res.status(400).send('Akun aktif tidak dapat dinonaktifkan dari akun yang sedang digunakan.');
    await db('admins').where({ id: req.params.id }).whereNull('deleted_at').update({ is_active: req.body.is_active === 'on', updated_at: db.fn.now() });
    flash(req, 'Status akun diperbarui.');
    res.redirect('/admin/pengaturan?tab=accounts');
  } catch (error) { next(error); }
});

app.post('/admin/pengaturan/accounts/:id/delete', requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    if (Number(req.params.id) === req.session.admin.id) return res.status(400).send('Akun yang sedang digunakan tidak dapat dihapus.');
    await db('admins').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), is_active: false, updated_at: db.fn.now() });
    flash(req, 'Akun dihapus dari daftar aktif.');
    res.redirect('/admin/pengaturan?tab=accounts');
  } catch (error) { next(error); }
});

app.post('/admin/pengaturan/roles', requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const label = String(req.body.label || '').trim().slice(0, 100);
    let roleKey = String(req.body.role_key || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    if (!label) return res.status(422).send('Nama role wajib diisi.');
    if (!roleKey) roleKey = slugify(label).slice(0, 40);
    await db('admin_roles').insert({ role_key: roleKey, label, permissions: JSON.stringify([]), updated_at: db.fn.now() }).onConflict('role_key').merge({ label, updated_at: db.fn.now() });
    for (const module of settingsModules) {
      await db('role_permissions').insert({ role_key: roleKey, module_key: module.key, enabled: false, can_view: false, can_edit: false, can_delete: false, updated_at: db.fn.now() }).onConflict(['role_key', 'module_key']).ignore();
    }
    flash(req, 'Role berhasil ditambahkan/diperbarui.');
    res.redirect(`/admin/pengaturan?tab=roles&role=${encodeURIComponent(roleKey)}`);
  } catch (error) { next(error); }
});

app.post('/admin/pengaturan/roles/:roleKey/permissions', requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const roleKey = req.params.roleKey;
    if (!await db('admin_roles').where({ role_key: roleKey }).first()) return res.status(404).send('Role tidak ditemukan.');
    for (const module of settingsModules) {
      const prefix = `module_${module.key}`;
      const enabled = req.body[`${prefix}_enabled`] === 'on';
      await db('role_permissions').insert({ role_key: roleKey, module_key: module.key, enabled, can_view: enabled && req.body[`${prefix}_view`] === 'on', can_edit: enabled && req.body[`${prefix}_edit`] === 'on', can_delete: enabled && req.body[`${prefix}_delete`] === 'on', updated_at: db.fn.now() }).onConflict(['role_key', 'module_key']).merge({ enabled, can_view: enabled && req.body[`${prefix}_view`] === 'on', can_edit: enabled && req.body[`${prefix}_edit`] === 'on', can_delete: enabled && req.body[`${prefix}_delete`] === 'on', updated_at: db.fn.now() });
    }
    flash(req, 'Hak akses role berhasil disimpan.');
    res.redirect(`/admin/pengaturan?tab=roles&role=${encodeURIComponent(roleKey)}`);
  } catch (error) { next(error); }
});

app.post('/admin/logout', requireAdmin, verifyCsrf, (req, res, next) => req.session.destroy(error => {
  if (error) return next(error);
  res.clearCookie('panyingkiran.sid', { path: '/', httpOnly: true, sameSite: 'lax', secure: sessionCookieSecure });
  res.redirect('/admin');
}));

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
    const allowedMime = { '.pdf': 'application/pdf', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
    if (!allowedMime[ext] || (file.mimetype && file.mimetype !== allowedMime[ext])) {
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
    const customPages = await getItems('halaman');
    const builtInPages = [
      { title: 'Beranda', href: '/' }, { title: 'Profil Wilayah Desa', href: '/profil/wilayah' },
      { title: 'Sejarah Desa', href: '/profil/sejarah' }, { title: 'Visi dan Misi', href: '/profil/visi-misi' },
      { title: 'Aparatur Desa', href: '/pemerintah' }, { title: 'SOTK', href: '/sotk' },
      { title: 'Peta Desa', href: '/listing' }, { title: 'Galeri Foto', href: '/galeri' },
      { title: 'Kependudukan', href: '/infografis/penduduk' }, { title: 'APB Desa', href: '/infografis/apbdes' },
      { title: 'Stunting', href: '/infografis/stunting' }, { title: 'Bansos', href: '/infografis/bansos' },
      { title: 'Indeks Desa', href: '/infografis/indeks-desa' }, { title: 'SDGs', href: '/infografis/sdgs' },
      { title: 'Pembangunan', href: '/pembangunan' }, { title: 'Berita dan Artikel', href: '/berita' },
      { title: 'Wisata Desa', href: '/wisata' }, { title: 'Lapak Warga', href: '/belanja' },
      { title: 'Pengaduan', href: '/pengaduan' }, { title: 'Produk Hukum', href: '/halaman/produk-hukum' },
      { title: 'Informasi Publik', href: '/halaman/ppid' }
    ];
    res.render('admin', { page: 'menu-settings', pageTitle: 'Manajemen Menu', headerMenus: uiSettings.headerMenus, builtInPages, customPages, csrfToken: res.locals.csrfToken });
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

app.get('/admin/pengaturan/manajemen-halaman', requireAdmin, async (req, res, next) => {
  try {
    const cmsPages = await getItems('halaman');
    const overrides = await getBuiltInPageOverrides();
    const builtInPages = builtInPageSpecs.map(([key, title, href]) => ({
      id: null, key, title: overrides[key]?.title || title,
      slug: overrides[key]?.slug || href.split('/').filter(Boolean).pop() || 'beranda', href,
      editHref: `/admin/pengaturan/manajemen-halaman/editor/bawaan/${key}`, nav_group: 'Halaman bawaan',
      status: overrides[key]?.status || 'published', builtIn: true
    })).filter(page => page.status !== 'deleted');
    const customPages = cmsPages.map(page => ({ ...page, href: page.nav_url || `/halaman/${page.slug}`, editHref: `/admin/pengaturan/manajemen-halaman/editor/${page.id}`, builtIn: false }));
    const pages = [...builtInPages, ...customPages].sort((first, second) => String(first.nav_group || '').localeCompare(String(second.nav_group || '')) || String(first.title).localeCompare(String(second.title)));
    res.render('admin', { page: 'page-management', pageTitle: 'Manajemen Halaman', pages, editPage: null, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.get('/admin/pengaturan/manajemen-halaman/editor/bawaan/:key', requireAdmin, async (req, res, next) => {
  try {
    const spec = builtInPageSpecs.find(([key]) => key === req.params.key);
    if (!spec) return res.status(404).send('Halaman bawaan tidak ditemukan.');
    const override = (await getBuiltInPageOverrides())[req.params.key] || {};
    const editPage = {
      id: null, key: req.params.key, title: override.title || spec[1], slug: override.slug || spec[2].split('/').filter(Boolean).pop() || 'beranda',
      href: spec[2], nav_visible: override.nav_visible || 'yes', status: override.status || 'published', content: override.content || '', odoo_state: override.odoo_state || '', builtIn: true
    };
    res.render('page-builder', { editPage, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.get('/admin/pengaturan/manajemen-halaman/editor/:id', requireAdmin, async (req, res, next) => {
  try {
    const editPage = (await getItems('halaman')).find(page => String(page.id) === String(req.params.id));
    if (!editPage) return res.status(404).send('Halaman tidak ditemukan.');
    res.render('page-builder', { editPage: { ...editPage, builtIn: false }, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.get('/admin/pengaturan/manajemen-halaman/bawaan/:key/edit', requireAdmin, async (req, res, next) => {
  try {
    const spec = builtInPageSpecs.find(([key]) => key === req.params.key);
    if (!spec) return res.status(404).send('Halaman bawaan tidak ditemukan.');
    const overrides = await getBuiltInPageOverrides();
    const override = overrides[req.params.key] || {};
    const editPage = {
      id: null, key: req.params.key, title: override.title || spec[1], slug: override.slug || spec[2].split('/').filter(Boolean).pop() || 'beranda',
      href: spec[2], editHref: `/admin/pengaturan/manajemen-halaman/editor/bawaan/${req.params.key}`,
      nav_visible: override.nav_visible || 'yes', status: override.status || 'published', content: override.content || '', odoo_state: override.odoo_state || '', builtIn: true
    };
    const customPages = (await getItems('halaman')).map(page => ({ ...page, href: page.nav_url || `/halaman/${page.slug}`, editHref: `/admin/pengaturan/manajemen-halaman/editor/${page.id}`, builtIn: false }));
    const overrideEntries = await getBuiltInPageOverrides();
    const builtInPages = builtInPageSpecs.map(([key, title, href]) => ({
      id: null, key, title: overrideEntries[key]?.title || title, slug: overrideEntries[key]?.slug || href.split('/').filter(Boolean).pop() || 'beranda',
      href: overrideEntries[key]?.slug && href.startsWith('/halaman/') ? `/halaman/${overrideEntries[key].slug}` : href,
      editHref: `/admin/pengaturan/manajemen-halaman/editor/bawaan/${key}`, nav_group: 'Halaman bawaan',
      status: overrideEntries[key]?.status || 'published', builtIn: true
    })).filter(page => page.status !== 'deleted');
    res.redirect(`/admin/pengaturan/manajemen-halaman/editor/bawaan/${req.params.key}`);
  } catch (error) { next(error); }
});
app.post('/admin/pengaturan/manajemen-halaman/bawaan/:key', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const spec = builtInPageSpecs.find(([key]) => key === req.params.key);
    if (!spec) return res.status(404).send('Halaman bawaan tidak ditemukan.');
    const overrides = await getBuiltInPageOverrides();
    const slug = slugify(String(req.body.slug || spec[1])) || slugify(spec[1]);
    overrides[req.params.key] = {
      title: String(req.body.title || spec[1]).trim().slice(0, 255) || spec[1], slug,
      nav_visible: req.body.nav_visible === 'yes' ? 'yes' : 'no',
      status: req.body.status === 'draft' ? 'draft' : 'published', content: sanitizePageBuilderContent(req.body.content), odoo_state: String(req.body.odoo_state || '')
    };
    await saveSiteSetting('built_in_page_overrides', JSON.stringify(overrides));
    flash(req, 'Halaman bawaan berhasil diperbarui.');
    res.redirect('/admin/pengaturan/manajemen-halaman');
  } catch (error) { next(error); }
});
app.post('/admin/pengaturan/manajemen-halaman/bawaan/:key/delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const spec = builtInPageSpecs.find(([key]) => key === req.params.key);
    if (!spec) return res.status(404).send('Halaman bawaan tidak ditemukan.');
    const overrides = await getBuiltInPageOverrides();
    overrides[req.params.key] = { ...(overrides[req.params.key] || {}), status: 'deleted' };
    await saveSiteSetting('built_in_page_overrides', JSON.stringify(overrides));
    flash(req, 'Halaman bawaan berhasil dihapus.');
    res.redirect('/admin/pengaturan/manajemen-halaman');
  } catch (error) { next(error); }
});

app.get('/admin/pengaturan/manajemen-halaman/:id/edit', requireAdmin, async (req, res, next) => {
  try {
    const customPages = await getItems('halaman');
    const editPage = customPages.find(page => String(page.id) === String(req.params.id));
    if (!editPage) return res.status(404).send('Halaman tidak ditemukan.');
    const pages = customPages.map(page => ({ ...page, href: page.nav_url || `/halaman/${page.slug}`, editHref: `/admin/pengaturan/manajemen-halaman/editor/${page.id}`, builtIn: false }));
    res.redirect(`/admin/pengaturan/manajemen-halaman/editor/${req.params.id}`);
  } catch (error) { next(error); }
});
app.post('/admin/pengaturan/manajemen-halaman', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim().slice(0, 255);
    const content = sanitizePageBuilderContent(req.body.content).trim();
    if (!title || !content) return res.status(422).send('Judul dan konten halaman wajib diisi.');
    let slug = slugify(String(req.body.slug || title));
    let suffix = 2;
    while (await db('content_items').where({ kind: 'halaman', slug }).whereNull('deleted_at').first()) slug = `${slugify(String(req.body.slug || title))}-${suffix++}`;
    const payload = {
      title, slug, nav_label: String(req.body.nav_label || '').trim().slice(0, 100),
      nav_group: String(req.body.nav_group || '').trim().slice(0, 100), nav_url: String(req.body.nav_url || '').trim().slice(0, 300),
      content, odoo_state: String(req.body.odoo_state || ''), nav_visible: req.body.nav_visible === 'yes' ? 'yes' : 'no',
      sort_order: Number.parseInt(req.body.sort_order || '0', 10) || 0, status: req.body.status === 'draft' ? 'draft' : 'published'
    };
    await db('content_items').insert({ kind: 'halaman', title, slug, payload: JSON.stringify(payload), status: payload.status, sort_order: payload.sort_order, updated_at: db.fn.now() });
    flash(req, 'Halaman berhasil ditambahkan.'); res.redirect('/admin/pengaturan/manajemen-halaman');
  } catch (error) { next(error); }
});
app.post('/admin/pengaturan/manajemen-halaman/:id', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const row = await db('content_items').where({ id: req.params.id, kind: 'halaman' }).whereNull('deleted_at').first();
    if (!row) return res.status(404).send('Halaman tidak ditemukan.');
    const title = String(req.body.title || '').trim().slice(0, 255);
    const content = sanitizePageBuilderContent(req.body.content).trim();
    if (!title || !content) return res.status(422).send('Judul dan konten halaman wajib diisi.');
    const baseSlug = slugify(String(req.body.slug || title));
    let slug = baseSlug;
    let suffix = 2;
    while (await db('content_items').where({ kind: 'halaman', slug }).whereNot({ id: row.id }).whereNull('deleted_at').first()) slug = `${baseSlug}-${suffix++}`;
    const payload = {
      title, slug, nav_label: String(req.body.nav_label || '').trim().slice(0, 100),
      nav_group: String(req.body.nav_group || '').trim().slice(0, 100), nav_url: String(req.body.nav_url || '').trim().slice(0, 300),
      content, odoo_state: String(req.body.odoo_state || ''), nav_visible: req.body.nav_visible === 'yes' ? 'yes' : 'no',
      sort_order: Number.parseInt(req.body.sort_order || '0', 10) || 0, status: req.body.status === 'draft' ? 'draft' : 'published'
    };
    await db('content_items').where({ id: row.id }).update({ title, slug, payload: JSON.stringify(payload), status: payload.status, sort_order: payload.sort_order, updated_at: db.fn.now() });
    flash(req, 'Halaman berhasil diperbarui.'); res.redirect('/admin/pengaturan/manajemen-halaman');
  } catch (error) { next(error); }
});
app.post('/admin/pengaturan/manajemen-halaman/:id/delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const deleted = await db('content_items').where({ id: req.params.id, kind: 'halaman' }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    flash(req, deleted ? 'Halaman dipindahkan ke Sampah.' : 'Halaman tidak ditemukan.');
    res.redirect('/admin/pengaturan/manajemen-halaman');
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
async function getBumdesUnits() {
  const row = await db('app_settings').where({ setting_key: 'bumdes_units' }).first();
  try {
    const units = JSON.parse(row?.setting_value || '[]');
    if (row && Array.isArray(units)) return units;
  } catch {}
  return [
    { id: 'UNIT-059', name: 'BUMDes Usaha Banjar-Banjaran', category: 'Perdagangan', founded: '2026-10-08', phone: '123456787887656', email: '', address: 'jalan tanjung sari', status: 'Aktif', description: '' },
    { id: 'UNIT-054', name: 'Test123', category: 'Pertanian', founded: '2026-10-08', phone: '', email: '', address: '', status: 'Aktif', description: '' },
    { id: 'UNIT-052', name: 'Suka Jaya', category: 'Jasa', founded: '', phone: '', email: '', address: '', status: 'Aktif', description: '' },
    { id: 'UNIT-046', name: 'Toko Sembako', category: 'Perdagangan', founded: '', phone: '', email: '', address: '', status: 'Aktif', description: '' },
    { id: 'UNIT-040', name: 'Unit Usaha Mekar Abadi', category: 'Pertanian', founded: '', phone: '', email: '', address: '', status: 'Aktif', description: '' },
    { id: 'UNIT-039', name: 'Pekerbunan', category: 'Perkebunan', founded: '', phone: '', email: '', address: '', status: 'Aktif', description: '' },
    { id: 'UNIT-038', name: 'Peternakan', category: 'Peternakan', founded: '', phone: '', email: '', address: '', status: 'Aktif', description: '' }
  ];
}
async function saveBumdesUnits(units) { await saveSiteSetting('bumdes_units', JSON.stringify(units)); }
async function getBumdesFinance() {
  const row = await db('app_settings').where({ setting_key: 'bumdes_finance' }).first();
  try { const finance = JSON.parse(row?.setting_value || '{}'); if (finance && typeof finance === 'object') return { openingBalance: Number(finance.openingBalance || 0), reportMonth: finance.reportMonth || '', transactions: Array.isArray(finance.transactions) ? finance.transactions : [] }; } catch {}
  return { openingBalance: 0, reportMonth: '', transactions: [] };
}
async function saveBumdesFinance(finance) { await saveSiteSetting('bumdes_finance', JSON.stringify(finance)); }

app.get('/admin/bumdes', requireAdmin, (_req, res) => res.redirect('/admin/bumdes/unit-usaha'));
app.get('/admin/bumdes/unit-usaha', requireAdmin, async (req, res, next) => {
  try {
    const units = await getBumdesUnits();
    res.render('admin', { page: 'bumdes-units', pageTitle: 'Unit Usaha BUMDes', resourceType: 'bumdes', units, editUnit: null, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.get('/admin/bumdes/unit-usaha/:id/detail', requireAdmin, async (req, res, next) => {
  try {
    const units = await getBumdesUnits();
    const unit = units.find(entry => String(entry.id) === String(req.params.id));
    if (!unit) return res.status(404).send('Unit usaha tidak ditemukan.');
    res.render('admin', { page: 'bumdes-unit-detail', pageTitle: 'Detail Unit Usaha', resourceType: 'bumdes', unit, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.post('/admin/bumdes/unit-usaha', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const units = await getBumdesUnits();
    const numericIds = units.map(unit => Number(String(unit.id).replace(/\D/g, ''))).filter(Number.isFinite);
    const nextNumber = String(Math.max(37, ...numericIds) + 1).padStart(3, '0');
    const unit = {
      id: `UNIT-${nextNumber}`, name: String(req.body.name || '').trim().slice(0, 255),
      category: String(req.body.category || 'Perdagangan').trim().slice(0, 100), founded: String(req.body.founded || '').trim(),
      phone: String(req.body.phone || '').trim().slice(0, 30), email: String(req.body.email || '').trim().slice(0, 120),
      address: String(req.body.address || '').trim().slice(0, 255), status: req.body.status === 'Tidak Aktif' ? 'Tidak Aktif' : 'Aktif',
      description: String(req.body.description || '').trim()
    };
    if (!unit.name) return res.status(422).send('Nama unit usaha wajib diisi.');
    units.unshift(unit); await saveBumdesUnits(units); flash(req, 'Unit usaha berhasil ditambahkan.');
    res.redirect('/admin/bumdes/unit-usaha');
  } catch (error) { next(error); }
});
app.post('/admin/bumdes/unit-usaha/:id', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const units = await getBumdesUnits();
    const index = units.findIndex(unit => String(unit.id) === String(req.params.id));
    if (index < 0) return res.status(404).send('Unit usaha tidak ditemukan.');
    units[index] = {
      ...units[index], name: String(req.body.name || units[index].name).trim().slice(0, 255),
      category: String(req.body.category || units[index].category).trim().slice(0, 100), founded: String(req.body.founded || '').trim(),
      phone: String(req.body.phone || '').trim().slice(0, 30), email: String(req.body.email || '').trim().slice(0, 120),
      address: String(req.body.address || '').trim().slice(0, 255), status: req.body.status === 'Tidak Aktif' ? 'Tidak Aktif' : 'Aktif',
      description: String(req.body.description || '').trim()
    };
    await saveBumdesUnits(units); flash(req, 'Unit usaha berhasil diperbarui.');
    res.redirect(`/admin/bumdes/unit-usaha/${encodeURIComponent(units[index].id)}/detail`);
  } catch (error) { next(error); }
});
app.post('/admin/bumdes/unit-usaha/bulk-delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const units = await getBumdesUnits();
    const ids = Array.isArray(req.body.ids) ? req.body.ids : (req.body.ids ? [req.body.ids] : []);
    const selected = new Set(ids.map(String));
    if (!selected.size) return res.status(400).send('Pilih minimal satu unit usaha.');
    await saveBumdesUnits(units.filter(unit => !selected.has(String(unit.id))));
    flash(req, 'Unit usaha terpilih berhasil dihapus.'); res.redirect('/admin/bumdes/unit-usaha');
  } catch (error) { next(error); }
});
app.post('/admin/bumdes/unit-usaha/:id/delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const units = await getBumdesUnits();
    const filtered = units.filter(unit => String(unit.id) !== String(req.params.id));
    if (filtered.length === units.length) return res.status(404).send('Unit usaha tidak ditemukan.');
    await saveBumdesUnits(filtered); flash(req, 'Unit usaha berhasil dihapus.');
    res.redirect('/admin/bumdes/unit-usaha');
  } catch (error) { next(error); }
});
app.get('/admin/bumdes/keuangan', requireAdmin, async (req, res, next) => {
  try {
    const finance = await getBumdesFinance();
    res.render('admin', { page: 'bumdes-finance', pageTitle: 'Keuangan Unit Usaha', resourceType: 'bumdes', finance, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.post('/admin/bumdes/keuangan', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const dates = Array.isArray(req.body.transaction_date) ? req.body.transaction_date : (req.body.transaction_date ? [req.body.transaction_date] : []);
    const descriptions = Array.isArray(req.body.transaction_description) ? req.body.transaction_description : (req.body.transaction_description ? [req.body.transaction_description] : []);
    const types = Array.isArray(req.body.transaction_type) ? req.body.transaction_type : (req.body.transaction_type ? [req.body.transaction_type] : []);
    const categories = Array.isArray(req.body.transaction_category) ? req.body.transaction_category : (req.body.transaction_category ? [req.body.transaction_category] : []);
    const amounts = Array.isArray(req.body.transaction_amount) ? req.body.transaction_amount : (req.body.transaction_amount ? [req.body.transaction_amount] : []);
    const transactions = descriptions.map((description, index) => ({ date: String(dates[index] || ''), description: String(description || '').trim(), type: types[index] === 'Pengeluaran' ? 'Pengeluaran' : 'Pemasukan', category: String(categories[index] || ''), amount: Math.max(0, Number(String(amounts[index] || 0).replace(/[^0-9.-]/g, '')) || 0) })).filter(item => item.description || item.amount);
    await saveBumdesFinance({ openingBalance: Math.max(0, Number(req.body.opening_balance || 0) || 0), reportMonth: String(req.body.report_month || ''), transactions });
    flash(req, 'Data keuangan BUMDes berhasil diperbarui.'); res.redirect('/admin/bumdes/keuangan');
  } catch (error) { next(error); }
});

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

app.get('/admin', (req, res, next) => {
  if (!req.session.admin) {
    const requested = String(req.query.returnTo || '').trim();
    return res.render('admin-login', { pageTitle: 'Masuk', error: null, loginReturnTo: requested ? safeReturnTo(requested, '/gate/menu') : '/gate/menu', csrfToken: res.locals.csrfToken });
  }
  if (req.query.cms === '1') return res.redirect('/admin/dashboard');
  return res.redirect('/gate/menu');
});

async function renderCmsDashboard(req, res, next) {
  if (!req.session.admin) return res.redirect('/admin?returnTo=%2Fadmin%2Fdashboard');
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
}
app.get('/admin/dashboard', requireAdmin, renderCmsDashboard);

app.get('/admin/laporan', requireAdmin, async (req, res, next) => {
  try {
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    const year = String(req.query.year || new Date().getFullYear()).replace(/\D/g, '').slice(0, 4);
    const [populationRows, agendaRows, letterRows, taxRows, aidRows, aidDisbursementRows, visitRows] = await Promise.all([
      db('penduduk').select('dusun', 'rt', 'jenis_kelamin', 'pendidikan', 'status_perkawinan').where({ status_kependudukan: 'aktif', status_hidup: 'hidup' }).whereNull('deleted_at').orderBy('dusun').orderBy('rt').limit(5000),
      db('agenda_surat').whereNull('deleted_at').modify(query => { if (/^\d{4}-\d{2}-\d{2}$/.test(from)) query.where('tanggal_surat', '>=', from); if (/^\d{4}-\d{2}-\d{2}$/.test(to)) query.where('tanggal_surat', '<=', to); }).orderBy('tanggal_surat', 'desc').limit(5000),
      db('surat_layanan').whereNull('deleted_at').modify(query => { if (/^\d{4}-\d{2}-\d{2}$/.test(from)) query.where('diajukan_pada', '>=', `${from} 00:00:00`); if (/^\d{4}-\d{2}-\d{2}$/.test(to)) query.where('diajukan_pada', '<=', `${to} 23:59:59`); }).orderBy('diajukan_pada', 'desc').limit(5000),
      db('pbb_sppt').whereNull('deleted_at').modify(query => { if (/^\d{4}$/.test(year)) query.where('tahun_pajak', Number(year)); }).orderBy('dusun').orderBy('rt').limit(5000),
      db('bansos_penerima').whereNull('deleted_at').orderBy('nama_program').orderBy('nama_penerima').limit(5000),
      db('bansos_penyaluran as d').leftJoin('bansos_penerima as b', 'd.penerima_id', 'b.id').select('d.*', 'b.nama_program', 'b.nama_penerima', 'b.tahun').whereNull('d.deleted_at').modify(query => { if (/^\d{4}-\d{2}-\d{2}$/.test(from)) query.where('d.tanggal_salur', '>=', from); if (/^\d{4}-\d{2}-\d{2}$/.test(to)) query.where('d.tanggal_salur', '<=', to); }).orderBy('d.tanggal_salur', 'desc').limit(5000),
      db('buku_tamu').whereNull('deleted_at').modify(query => { if (/^\d{4}-\d{2}-\d{2}$/.test(from)) query.where('waktu_masuk', '>=', `${from} 00:00:00`); if (/^\d{4}-\d{2}-\d{2}$/.test(to)) query.where('waktu_masuk', '<=', `${to} 23:59:59`); }).orderBy('waktu_masuk', 'desc').limit(5000)
    ]);
    res.render('admin-reports', { pageTitle: 'Pusat Laporan', populationRows, agendaRows, letterRows, taxRows, aidRows, aidDisbursementRows, visitRows, from, to, year, csrfToken: res.locals.csrfToken });
  } catch (error) { next(error); }
});
app.get('/admin/audit-log', requireAdmin, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = 50;
    const offset = (page - 1) * limit;
    const [logs, countRow] = await Promise.all([
      db('activity_logs').orderBy('created_at', 'desc').orderBy('id', 'desc').limit(limit).offset(offset),
      db('activity_logs').count({ total: '*' }).first()
    ]);
    const total = Number(countRow?.total || 0);
    res.render('admin-audit', { pageTitle: 'Audit Log Aktivitas', logs, page, totalPages: Math.max(1, Math.ceil(total / limit)), csrfToken: res.locals.csrfToken });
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
app.get('/admin/api/complaints', requireAdmin, async (req, res, next) => {
  try {
    const complaints = await db('complaints').whereNull('deleted_at').orderBy('created_at', 'desc');
    res.json({ complaints: complaints.map(row => ({
      id: Number(row.id), reference: row.reference, name: row.name, phone: row.phone,
      category: row.subject, message: row.message, attachment: row.attachment || '',
      status: row.status, reply: row.reply || '', created_at: row.created_at || ''
    })) });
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
app.post('/admin/pengaduan/:id/delete', requireAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const deleted = await db('complaints').where({ id: req.params.id }).whereNull('deleted_at').update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    flash(req, deleted ? 'Pengaduan dipindahkan ke Sampah.' : 'Pengaduan tidak ditemukan.');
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
  const [resourceCategories, newsCategories] = await Promise.all([
    db('resource_categories').where({ resource_type: resourceType }).whereNull('deleted_at').orderBy('name', 'asc'),
    db('news_categories').whereNull('deleted_at').select('name')
  ]);
  const newsCategoryNames = new Set(newsCategories.map(category => category.name.trim().toLocaleLowerCase('id')));
  return resourceCategories.filter(category => !newsCategoryNames.has(category.name.trim().toLocaleLowerCase('id')));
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
    await recordActivity(req, 'CMS', 'tambah', `Menambahkan ${req.resource.singular} ${mainTitle(payload)}`);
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
    const oldPayload = safeData(row);
    const payload = collectPayload(req, req.resource.fields, oldPayload, req.params.type);
    if (req.params.type === 'galeri' && oldPayload.category) payload.category = oldPayload.category;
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
    await recordActivity(req, 'CMS', 'ubah', `Memperbarui ${req.resource.singular} ${mainTitle(payload)}`);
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
    await recordActivity(req, 'CMS', 'hapus', `Mengarsipkan ${req.resource.singular} ID ${req.params.id}`);
    flash(req, deleted ? `${req.resource.singular} dipindahkan ke Sampah.` : 'Konten tidak ditemukan.'); res.redirect(`/admin/${req.params.type}`);
  } catch (error) { next(error); }
});

app.use((req, res) => {
  res.status(404).render('public', publicPageLocals(res, 'not-found', { page: 'not-found', pageTitle: 'Halaman tidak ditemukan', navPages: [], profile: null, errorMessage: 'Halaman yang Anda cari tidak tersedia.' }));
});

app.use((error, req, res, _next) => {
  console.error(error);
  const tooLarge = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE';
  const message = tooLarge ? 'Ukuran file melebihi batas unggah.' : (error.status && error.status < 500 ? error.message : 'Terjadi kesalahan pada server. Silakan coba kembali.');
  res.status(tooLarge ? 413 : (error.status || 500)).render('public', publicPageLocals(res, 'error', { page: 'error', pageTitle: 'Terjadi kesalahan', errorMessage: message, navPages: [], profile: null }));
});

const port = Number(process.env.PORT || 3000);
initDb().then(() => app.listen(port, () => console.log(`Website Desa Panyingkiran berjalan di http://localhost:${port}`)))
  .catch(error => { console.error('Gagal menyiapkan database:', error); process.exit(1); });