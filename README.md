# Website Resmi Desa Panyingkiran + Admin CMS

Aplikasi server-rendered menggunakan Node.js, Express, EJS, Tailwind CSS, dan SQLite. Database dapat dipindah ke MySQL melalui konfigurasi Knex tanpa mengubah modul konten. Gaya warna dan aset statis memakai template yang tersedia di `politaro/assets`.

## Menjalankan lokal

1. Gunakan Node.js 18 atau lebih baru.
2. Jalankan `npm install`.
3. Salin `.env.example` menjadi `.env`; ubah `SESSION_SECRET` dan `ADMIN_PASSWORD`.
4. Jalankan `npm run dev`, lalu buka `http://localhost:3000`.
5. Panel admin: `http://localhost:3000/admin/login`. Akun awal dari `.env` adalah `admin` / `barowa123`.

Database SQLite dan tabel akan dibuat otomatis saat aplikasi pertama kali berjalan. Tailwind dibangun lokal, jadi tampilan aplikasi tidak bergantung pada CDN.

## MySQL

Buat database kosong lebih dulu. Di `.env`, isi `DB_CLIENT=mysql2`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, dan `DB_PASSWORD`. Schema dibuat saat startup melalui Knex. Untuk deploy, jalankan `npm install`, `npm run build:css`, lalu `npm start`; pasang HTTPS dan gunakan `NODE_ENV=production` serta rahasia sesi yang kuat.

## Tahap 4: laporan, audit, dan kesiapan operasional

- Buka `/admin/laporan` untuk rekap lintas-modul kependudukan, agenda dan surat, PBB-P2, bansos, serta buku tamu; gunakan tombol Cetak untuk format print-ready.
- Buka `/admin/audit-log` untuk memantau pengguna, waktu, modul, aksi, ringkasan perubahan, dan alamat IP. Catatan dibuat otomatis pada perubahan administrasi, PBB, bansos, resepsionis, dan CMS.
- Hasil cek mandiri publik menyamarkan NIK, NOP, dan nama. Jangan menambahkan identitas sensitif ke tabel atau respons publik.
- Audit log paginasi; rekap dibatasi 5.000 baris per modul pada render panel agar tidak membebani browser.
- Gunakan HTTPS dan `SESSION_COOKIE_SECURE=true` di production. Atur `TRUST_PROXY=1` jika aplikasi berada di belakang reverse proxy yang tepercaya.

## Modul CMS

Admin mengelola Sambutan, Spanduk, Profil, SOTK, Berita, Halaman dan navigasi, Potensi, Wisata, Galeri, UMKM, APB Desa, Listing lokasi, serta enam kategori Infografis melalui CMS. Menu publik halaman CMS mengikuti label, grup, tautan, visibilitas, dan urutan yang diatur di admin. Bagian beranda dapat diaktif/nonaktifkan dan diurutkan melalui menu Bagian Beranda. Pratinjau form menggunakan layout publik tanpa menyimpan konten.

Berita menyediakan urutan tampil, preview publik, arsip dan statistik baca. Komentar pembaca menunggu moderasi sebelum tampil; admin dapat menyetujui/menolak, membalas, menyukai, dan menghapus komentar atau thread. Pengaduan memiliki alur status Menunggu, Diproses, Selesai, balasan admin, dan pencarian nomor tiket publik. Konten publik hanya menampilkan data berstatus terbit/aktif.

Upload dibatasi ke JPG, PNG, atau WebP, maksimal 2 MB, dengan kecocokan tipe MIME dan ekstensi; file dinamai ulang secara acak dan gambar dikompresi ke WebP. Form POST dilindungi token CSRF, password disimpan dengan bcrypt, dan percobaan login dibatasi. Konten rich text disanitasi sebelum disimpan. Animasi slide-in menghormati pengaturan reduced motion perangkat.

Jalankan `npm run test:smoke` saat server lokal aktif untuk memeriksa route publik/admin, CRUD, pengaduan, sanitasi rich text, dan upload.

## Struktur

```text
src/server.js       Express routes, schema bootstrap, validasi, dan middleware
src/seed.js         Contoh data Desa Panyingkiran
src/styles/input.css Tailwind dan gaya tambahan
views/              Template EJS publik dan admin
public/css/         Hasil build Tailwind
public/uploads/     Gambar yang diunggah admin
storage/            Database SQLite dan berkas sesi lokal
politaro/assets/    Aset visual template yang sudah tersedia
```

Seed Wai Tiddo, Pakalolo, aparatur, berita, serta angka APB adalah contoh awal untuk diedit melalui admin, bukan pengganti verifikasi data resmi. Sesuaikan contoh kontak WhatsApp dan data geografis dengan data pemerintah desa sebelum dipublikasikan.

Foto latar beranda dibundel lokal di `public/panyingkiran-fields.jpg` dari Unsplash (`photo-1500382017468-9049fed747ef`) dan digunakan sesuai [Unsplash License](https://unsplash.com/license). Grafik memakai animasi naik dari baseline; angka ringkasan menghitung dari nol.