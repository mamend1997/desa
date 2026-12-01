const bcrypt = require('bcryptjs');

const demoContent = [
  ['banners', 'Selamat Datang di Desa Panyingkiran', 'Menjaga tradisi, merawat alam, membangun masa depan bersama.', 'active', 0, { subtitle: 'Informasi dan layanan masyarakat desa', image: '/theme/images/slider/slider-1-1.jpg' }],
  ['sambutan', 'Sambutan Kepala Desa Panyingkiran', 'H. SOLEH', 'published', 0, { nama: 'H. SOLEH', jabatan: 'Kepala Desa Panyingkiran', content: 'Assalamu’alaikum warahmatullahi wabarakatuh.\n\nPuji syukur ke hadirat Allah SWT atas rahmat dan karunia-Nya, sehingga website resmi Desa Panyingkiran dapat hadir sebagai sarana informasi, komunikasi, dan pelayanan bagi seluruh masyarakat. Melalui portal ini, Pemerintah Desa berkomitmen menghadirkan pelayanan yang terbuka, transparan, responsif, dan berkelanjutan. Mari bersama-sama menjaga kebersamaan, gotong royong, dan membangun Desa Panyingkiran yang maju serta sejahtera.', image: '/kepala-desa.webp' }],
  ['profil', 'Mengenal Desa Panyingkiran', 'Desa Panyingkiran', 'published', 0, { district: 'Ciamis', regency: 'Ciamis', phone: '', email: '', instagram: '', facebook: '', twitter: '', youtube: '', tiktok: '', banner_images: ['/panyingkiran-fields.jpg','/theme/images/history/history-1-1.jpg','/panyingkiran-fields.jpg','/theme/images/event/event-1-1.jpg','/theme/images/backgrounds/inner-banner-team-bg.jpg'], banner_video: '', map_image: '/theme/images/backgrounds/contact-bg-1-1.jpg', history_image: '/theme/images/resources/about-two-1-1.jpg', administration: 'Kecamatan / Kabupaten|Ciamis, Jawa Barat\nKode Pos|46218\nLuas Wilayah|2,64 km²\nPopulasi|Sekitar 6.506 jiwa\nPembagian Wilayah|3 dusun (Gunungsari, Linggamanik, Panyingkiran), 9 RW, dan 36 RT\nKantor Desa|Jl. Linggamanik, Desa Panyingkiran, Kec. Ciamis', borders: 'Utara|Desa Imbanagara dan Kelurahan Sindangrasa\nTimur|Desa Pawindan\nSelatan|Desa Margaluyu (Kabupaten Tasikmalaya)\nBarat|Desa Imbanagara dan Kelurahan Singkup', geography: 'Desa Panyingkiran terletak di Kecamatan Ciamis dan berada di kawasan dataran serta area pertanian yang mendukung aktivitas warga.', history: 'Desa Panyingkiran tumbuh dari tradisi gotong royong, pertanian, dan kedekatan masyarakat dengan alam.', vision: 'Terwujudnya Desa Panyingkiran yang maju, mandiri, sejahtera, dan berbudaya.', mission: 'Meningkatkan kualitas pelayanan publik.\nMenguatkan ekonomi masyarakat dan potensi lokal.\nMendorong pembangunan yang terbuka dan berkelanjutan.\nMerawat budaya serta semangat gotong royong.', borders: 'Batas administratif dan desa yang berbatasan dapat diperbarui melalui panel admin.', geography: 'Lengkapi informasi wilayah administratif melalui panel admin.' }],
  ['pemerintah', 'Drs. Andi Makkulau', 'Kepala Desa', 'published', 0, { position: 'Kepala Desa', image: '/theme/images/team/team-1-1.jpg' }],
  ['pemerintah', 'Sitti Rahmawati, S.Sos.', 'Sekretaris Desa', 'published', 1, { position: 'Sekretaris Desa', image: '/theme/images/team/team-1-2.jpg' }],
  ['pemerintah', 'Muhammad Yusuf', 'Kasi Pemerintahan', 'published', 2, { position: 'Kasi Pemerintahan', image: '/theme/images/team/team-1-3.jpg' }],
  ['pemerintah', 'Nurhayati', 'Kaur Keuangan', 'published', 3, { position: 'Kaur Keuangan', image: '/theme/images/team/team-1-4.jpg' }],
  ['berita', 'Warga Panyingkiran Gotong Royong Perbaiki Jalan Tani', 'Berita Desa', 'published', 0, { slug: 'gotong-royong-jalan-tani', category: 'Pembangunan', excerpt: 'Pemerintah desa bersama warga melaksanakan kerja bakti untuk memperbaiki akses jalan tani.', content: 'Pemerintah Desa Panyingkiran bersama masyarakat melaksanakan kegiatan gotong royong untuk memperbaiki akses jalan tani. Kegiatan ini menjadi bagian dari upaya menjaga kelancaran aktivitas pertanian dan mempererat kebersamaan warga.\n\nKepala desa mengapresiasi partisipasi masyarakat dan mengajak warga merawat fasilitas yang telah dibangun.', author: 'PPID Desa Panyingkiran', published_at: '2026-10-12', image: '/theme/images/blog/blog-1-1.jpg' }],
  ['berita', 'Peringatan Hari Jadi Daerah Berlangsung Khidmat', 'Berita Desa', 'published', 1, { slug: 'hari-jadi-daerah', category: 'Pemerintahan', excerpt: 'Masyarakat dan pemerintah desa mengikuti rangkaian peringatan hari jadi daerah.', content: 'Pemerintah dan masyarakat Desa Panyingkiran turut mengikuti peringatan hari jadi daerah. Momentum ini menjadi pengingat untuk terus merawat sejarah dan membangun bersama.', author: 'PPID Desa Panyingkiran', published_at: '2026-04-20', image: '/theme/images/blog/blog-1-2.jpg' }],
  ['berita', 'Musyawarah Desa Bahas Prioritas Pembangunan Tahun Depan', 'Berita Desa', 'published', 2, { slug: 'musyawarah-prioritas-pembangunan', category: 'Musyawarah', excerpt: 'Musyawarah desa menghimpun aspirasi warga untuk menyusun prioritas pembangunan.', content: 'Perwakilan masyarakat, lembaga desa, dan pemerintah Desa Panyingkiran mengikuti musyawarah untuk menyepakati usulan prioritas pembangunan. Hasil pembahasan menjadi bahan penyusunan rencana kerja pemerintah desa.', author: 'PPID Desa Panyingkiran', published_at: '2026-03-08', image: '/theme/images/blog/blog-1-3.jpg' }],
  ['halaman', 'Informasi Publik', 'ppid', 'published', 0, { slug: 'ppid', nav_visible: 'yes', sort_order: '1', content: '' }],
  ['halaman', 'Produk Hukum', 'produk-hukum', 'published', 1, { slug: 'produk-hukum', nav_visible: 'yes', sort_order: '1', content: '' }],
  ['potensi', 'Pertanian dan Perkebunan', 'Pertanian', 'published', 0, { category: 'Pertanian', excerpt: 'Pertanian dan perkebunan menjadi bagian penting kehidupan dan penghidupan warga.', content: 'Lahan pertanian dan perkebunan lokal memiliki potensi untuk dikembangkan melalui penguatan hasil panen, pengolahan produk, dan pemasaran bersama.', image: '/theme/images/services/services-1-1.jpg' }],
  ['potensi', 'Kekuatan Gotong Royong Warga', 'Sumber daya manusia', 'published', 1, { category: 'Sumber Daya Manusia', excerpt: 'Kebersamaan warga adalah modal sosial penting bagi pembangunan desa.', content: 'Kelompok masyarakat dan tradisi gotong royong mendukung kegiatan sosial, ekonomi, serta pembangunan lingkungan.', image: '/theme/images/services/services-1-2.jpg' }],
  ['wisata', 'Wisata Alam Wai Tiddo', 'Alam', 'published', 0, { slug: 'wisata-alam-wai-tiddo', category: 'Wisata alam', content: 'Wisata alam Wai Tiddo menawarkan suasana sejuk di sekitar aliran air dan bentang alam yang asri. Contoh destinasi ini dapat dilengkapi informasi operasional dan akses oleh pengelola desa.', location: 'Desa Panyingkiran', coordinates: '', facilities: 'Area bersantai\nAkses jalan desa', gallery: '', image: '/theme/images/event/event-1-1.jpg' }],
  ['wisata', 'Wisata Alam Pakalolo', 'Alam', 'published', 1, { slug: 'wisata-alam-pakalolo', category: 'Wisata alam', content: 'Pakalolo merupakan contoh potensi wisata alam desa yang dapat dikembangkan dengan tetap menjaga kebersihan dan kelestarian lingkungan.', location: 'Desa Panyingkiran', coordinates: '', facilities: 'Pemandangan alam\nArea kunjungan', gallery: '', image: '/theme/images/event/event-1-2.jpg' }],
  ['umkm', 'Kopi Robusta Panyingkiran', 'Produk lokal', 'published', 0, { slug: 'kopi-robusta-panyingkiran', category: 'Hasil kebun', price: '35000', content: 'Kopi pilihan dari kebun warga, dikemas untuk dinikmati di rumah atau sebagai buah tangan.', whatsapp: '6281234567890', image: '/theme/images/resources/about-two-1-1.jpg', gallery: '/theme/images/resources/about-two-1-1.jpg\n/theme/images/resources/about-two-1-2.jpg', rating: '5', reviews: 'Siti Nurhaliza|5|Rasanya enak dan pengirimannya cepat.|28 November 2026\nAhmad Fauzi|5|Produk berkualitas, cocok untuk buah tangan.|25 November 2026' }],
  ['umkm', 'Olahan Pisang Rumahan', 'Produk lokal', 'published', 1, { slug: 'olahan-pisang-rumahan', category: 'Makanan', price: '20000', content: 'Camilan olahan pisang buatan pelaku UMKM Desa Panyingkiran.', whatsapp: '6281234567890', image: '/theme/images/resources/about-two-1-2.jpg' }],
  ['apb', 'Dana Desa', '2026', 'published', 0, { year: '2026', category: 'Pendapatan', budget: '850000000', realization: '425000000' }],
  ['apb', 'Pembangunan dan Pemberdayaan', '2026', 'published', 1, { year: '2026', category: 'Belanja', budget: '620000000', realization: '298000000' }],
  ['apb', 'Pembiayaan Netto', '2026', 'published', 2, { year: '2026', category: 'Pembiayaan', budget: '50000000', realization: '25000000' }],
  ['listing', 'Kantor Desa Panyingkiran', 'Pemerintahan', 'published', 0, { category: 'Pemerintahan', address: 'Desa Panyingkiran', coordinates: '', contact: '' }],
  ['listing', 'Sekolah Desa Panyingkiran', 'Pendidikan', 'published', 1, { category: 'Pendidikan', address: 'Desa Panyingkiran', coordinates: '', contact: '' }],
  ['listing', 'Wisata Alam Wai Tiddo', 'Wisata', 'published', 2, { category: 'Wisata', address: 'Desa Panyingkiran', coordinates: '', contact: '' }],
  ['galeri', 'Kerja Bakti Lingkungan Desa', 'Kegiatan', 'published', 0, { category: 'Kegiatan desa', caption: 'Warga bergotong royong menjaga lingkungan desa.', image: '/theme/images/event/event-1-1.jpg' }]
];

const infographicContent = [
  ['Jumlah Penduduk dan Kepala Keluarga', 'penduduk', 'Penduduk', 2026, 0, {
    excerpt: 'Ringkasan demografi warga menurut kelompok umur, wilayah, pendidikan, pekerjaan, perkawinan, dan agama.',
    summary: 'Total penduduk|1.384 jiwa\nKepala keluarga|539 KK\nPerempuan|679 jiwa\nLaki-laki|705 jiwa',
    population_total: 1384, population_male: 705, population_female: 679, population_households: 539,
    population_source: 'Administrasi Kependudukan Desa Panyingkiran', population_status: 'Sudah diverifikasi',
    population_ages: '85+|10|34\n80-84|12|19\n75-79|27|35\n70-74|38|35\n65-69|62|33\n60-64|75|35\n55-59|41|35\n50-54|66|56\n45-49|88|70\n40-44|86|88\n35-39|69|90\n30-34|39|59\n25-29|39|59\n20-24|94|65\n15-19|89|76\n10-14|94|72\n5-9|8|7\n0-4|3|1',
    population_regions: 'Gading|34|164|130\nDaleman|6|90|81\nKlurahan|4|117|112\nWilayah lain|580|445|463',
    population_education: 'Tidak / Belum Sekolah|199|177\nBelum Tamat SD/Sederajat|72|47\nTamat SD/Sederajat|110|136\nSLTP/Sederajat|131|148\nSLTA/Sederajat|249|221\nDiploma I/II|5|3\nAkademi Diploma III/S. Muda|9|10\nDiploma IV/Strata I|40|43\nStrata II|1|1',
    population_jobs: 'Belum/Tidak Bekerja|357|0\nPelajar/Mahasiswa|399|0\nMengurus Rumah Tangga|385|0\nKaryawan Swasta|165|0\nWiraswasta|119|0\nPetani/Pekebun|36|0\nNelayan/Perikanan|29|0\nPelaut|21|0\nPegawai Negeri Sipil (PNS)|17|0\nBuruh Harian Lepas|16|0\nLainnya|58|0',
    population_marital: 'Belum Kawin|431|416\nKawin|262|252\nKawin Tercatat|47|45\nCerai Mati|39|39\nKawin Tidak Tercatat|24|22\nCerai Hidup|13|12',
    population_religion: 'Islam|784|757\nKristen|0|0\nKatolik|0|0\nHindu|0|0\nBudha|0|0\nKonghucu|0|0\nKepercayaan lainnya|32|29',
    chart_type: 'bar', chart_labels: '0–14 tahun\n15–29 tahun\n30–44 tahun\n45–59 tahun\n60+ tahun',
    chart_values: '392\n516\n524\n493\n341', chart_values_secondary: '378\n502\n501\n478\n329'
  }],
  ['APBDes Panyingkiran Tahun 2026', 'apbdes', 'APBDes', 2026, 1, {
    excerpt: 'Ringkasan pendapatan, belanja, serta pembiayaan desa.',
    summary: 'Pendapatan|Rp 850.000.000\nBelanja|Rp 620.000.000\nPembiayaan|Rp 50.000.000',
    chart_type: 'bar', chart_labels: 'Pendapatan\nBelanja\nPembiayaan',
    chart_values: '850000000\n620000000\n50000000', chart_values_secondary: '425000000\n298000000\n25000000'
  }],
  ['Data Stunting Desa Tahun 2026', 'stunting', 'Stunting', 2026, 2, {
    excerpt: 'Pemantauan indikator keluarga dan layanan kesehatan masyarakat.',
    summary: 'Balita dipantau|318 anak\nKeluarga sasaran|294 keluarga\nPosyandu aktif|6 unit',
    chart_type: 'bar', chart_labels: 'Keluarga sasaran\nBerisiko\nBaduta\nBalita\nPasangan usia subur\nPUS hamil',
    chart_values: '294\n12\n23\n48\n37\n7', chart_values_secondary: ''
  }],
  ['Jumlah Penerima Bantuan Sosial', 'bansos', 'Bansos', 2026, 3, {
    excerpt: 'Gambaran penerima program bantuan sosial.',
    summary: 'Bantuan pangan|231 keluarga\nPKH|42 keluarga\nBLT|30 keluarga\nBPNT|0 keluarga',
    chart_type: 'bar', chart_labels: 'Bantuan pangan\nPKH\nBLT\nBPNT',
    chart_values: '231\n42\n30\n0', chart_values_secondary: ''
  }],
  ['Indeks Desa Tahun 2025', 'indeks-desa', 'Indeks Desa', 2025, 4, {
    excerpt: 'Ringkasan dimensi layanan dasar, sosial, ekonomi, lingkungan, aksesibilitas, dan tata kelola desa.',
    summary: 'Skor indeks|81,73\nStatus|Desa Mandiri\nDimensi|6',
    idm_score: 81.73, idm_status: 'Desa Mandiri', idm_level: 'Sangat Tinggi', idm_total_points: 519, idm_max_points: 635, idm_previous: '-',
    idm_dimensions: 'Layanan Dasar|147|170|23.15\nSosial|72|85|11.34\nEkonomi|119|160|18.74\nLingkungan|60|90|9.45\nAksesibilitas|48|50|7.56\nTata Kelola Pemerintahan Desa|73|80|11.50',
    idm_subdimensions: 'Pendidikan|Layanan Dasar|42|45\nKesehatan|Layanan Dasar|82|100\nUtilitas Dasar|Layanan Dasar|23|25\nAktivitas|Sosial|60|65\nFasilitas Masyarakat|Sosial|12|20\nProduksi Desa|Ekonomi|28|40\nFasilitas Pendukung Ekonomi|Ekonomi|91|120\nPengelolaan Lingkungan|Lingkungan|43|65\nPenanggulangan Bencana|Lingkungan|17|25\nKondisi Akses Jalan|Aksesibilitas|19|20\nKemudahan Akses|Aksesibilitas|29|30\nKelembagaan dan Pelayanan Desa|Tata Kelola Pemerintahan Desa|34|35\nTata Kelola Keuangan Desa|Tata Kelola Pemerintahan Desa|39|45',
    chart_type: 'bar', chart_labels: 'Layanan dasar\nSosial\nEkonomi\nLingkungan\nAksesibilitas\nTata kelola',
    chart_values: '86\n85\n74\n67\n96\n91', chart_values_secondary: ''
  }],
  ['Capaian SDGs Desa', 'sdgs', 'SDGs', 2026, 5, {
    excerpt: 'SDGs Desa mengacu pada upaya yang dilakukan di tingkat Desa untuk mencapai Tujuan Pembangunan Berkelanjutan (Sustainable Development Goals/SDGs). SDGs merupakan agenda global yang ditetapkan oleh Perserikatan Bangsa-Bangsa (PBB) untuk mengatasi berbagai tantangan sosial, ekonomi, dan lingkungan di seluruh dunia.',
    summary: 'Skor SDGs|34.43\nTujuan SDGs|18\nDesa|Panyingkiran',
    chart_type: 'doughnut', chart_labels: 'Tanpa kemiskinan\nTanpa kelaparan\nSehat dan sejahtera\nPendidikan berkualitas\nAir bersih dan sanitasi\nLingkungan',
    chart_values: '69.2\n50\n75.09\n19.26\n0.4\n74.01\n99.8\n45.75\n0\n51.76\n47.68\n0\n0\n0\n0\n75.57\n0\n11.24', chart_values_secondary: '',
    sdg_goals: '1|Desa Tanpa Kemiskinan|69.2|#e5243b|fa-hand-holding-heart\n2|Desa Tanpa Kelaparan|50|#dda63a|fa-wheat-awn\n3|Desa Sehat dan Sejahtera|75.09|#4c9f38|fa-heart-pulse\n4|Pendidikan Desa Berkualitas|19.26|#c5192d|fa-graduation-cap\n5|Keterlibatan Perempuan Desa|0.4|#ff3a21|fa-venus\n6|Desa Layak Air Bersih dan Sanitasi|74.01|#26bde2|fa-faucet-drip\n7|Desa Berenergi Bersih dan Terbarukan|99.8|#fcc30b|fa-bolt\n8|Pertumbuhan Ekonomi Desa Merata|45.75|#a21942|fa-chart-line\n9|Infrastruktur dan Inovasi Desa Sesuai Kebutuhan|0|#fd6925|fa-industry\n10|Desa Tanpa Kesenjangan|51.76|#dd1367|fa-user-group\n11|Kawasan Pemukiman Desa Aman dan Nyaman|47.68|#fd9d24|fa-building\n12|Konsumsi dan Produksi Desa Sadar Lingkungan|0|#bf8b2e|fa-recycle\n13|Desa Tanggap Perubahan Iklim|0|#3f7e44|fa-cloud-sun\n14|Desa Peduli Lingkungan Laut|0|#0a97d9|fa-fish\n15|Desa Peduli Lingkungan Darat|0|#56c02b|fa-leaf\n16|Desa Damai Berkecukupan|75.57|#00689d|fa-scale-balanced\n17|Kemitraan Untuk Pembangunan Desa|0|#19486a|fa-handshake\n18|Kelembagaan Desa Dinamis dan Budaya Desa Adaptif|11.24|#2b7a78|fa-landmark',
    sdg_icons: []
  }]
];

function replaceVillageName(value) {
  if (typeof value === 'string') {
    return value
      .replace(/barowa/gi, match => match === match.toUpperCase() ? 'PANYINGKIRAN' : match[0] === match[0].toUpperCase() ? 'Panyingkiran' : 'panyingkiran')
      .replace(/Peringatan Hari Jadi Kabupaten Luwu/gi, 'Peringatan Hari Jadi Daerah')
      .replace(/Hari Jadi Kabupaten Luwu/gi, 'hari jadi daerah')
      .replace(/Desa Panyingkiran merupakan salah satu desa tertua di antara 13 desa yang berada di Kecamatan Bua, Kabupaten Luwu\./gi, 'Desa Panyingkiran tumbuh dari tradisi gotong royong, pertanian, dan kedekatan masyarakat dengan alam.')
      .replace(/Wilayah Desa Panyingkiran berbatasan dengan desa-desa di Kecamatan Bua\./gi, 'Batas administratif dan desa yang berbatasan dapat diperbarui melalui panel admin.')
      .replace(/Berada di Kecamatan Bua, Kabupaten Luwu, Provinsi Sulawesi Selatan\./gi, 'Lengkapi informasi wilayah administratif melalui panel admin.')
      .replace(/Kecamatan Bua, Kabupaten Luwu, Sulawesi Selatan/gi, 'Informasi dan layanan masyarakat desa')
      .replace(/Desa Panyingkiran, Kecamatan Bua(?:, Kabupaten Luwu)?/gi, 'Desa Panyingkiran')
      .replace(/Desa Panyingkiran tumbuh dari tradisi gotong royong, pertanian, dan kedekatan masyarakat dengan alam\. Kehidupan masyarakat tumbuh dari tradisi gotong royong, pertanian, dan kedekatan dengan alam\./gi, 'Desa Panyingkiran tumbuh dari tradisi gotong royong, pertanian, dan kedekatan masyarakat dengan alam.')
      .replace(/Batas administratif dan desa yang berbatasan dapat diperbarui melalui panel admin\. Batas administratif terperinci dapat diperbarui melalui pemerintah desa\./gi, 'Batas administratif dan desa yang berbatasan dapat diperbarui melalui panel admin.');
  }
  if (Array.isArray(value)) return value.map(replaceVillageName);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, replaceVillageName(entry)]));
  return value;
}

async function migrateVillageName(db) {
  const rows = await db('content_items').select('id', 'title', 'slug', 'payload');
  for (const row of rows) {
    if (row.title === 'Mengenal Desa Panyingkiran' || row.slug === 'profil') {
      let payload = JSON.parse(row.payload || '{}');
      payload = {
        district: 'Ciamis', regency: 'Ciamis',
        phone: payload.phone || '', email: payload.email || '', instagram: payload.instagram || '', facebook: payload.facebook || '', twitter: payload.twitter || '', youtube: payload.youtube || '', tiktok: payload.tiktok || '',
        history: 'Latar Cerita Rakyat: Desa Panyingkiran didirikan kira-kira pada abad ke-17 oleh tokoh bernama Embah Gambir yang mendapat tugas dari Kerajaan Mataram untuk mencari permisiuri. Setelah bertahun-tahun mencari tanpa hasil dan khawatir hendak dihukum, ia bersembunyi (nyingkir) di hutan belantara—yang kemudian melahirkan nama Panyingkiran.\n\nPeninggalan Era Kolonial: Di wilayah desa ini terdapat Jembatan Cirahong (sekitar 202 meter) yang membentang di atas Sungai Citanduy dari masa pemerintahan kolonial Belanda (sekit ar 1893). Jembatan ini dikenal sebagai jembatan gandua/tunggal dua tingkat untuk kendaraan bermotor dan jalur kereta api.\n\nPerkembangan Budaya: Selain sektor pertanian, kawasan perkotaan/permukiman, Desa Panyingkiran juga dikenal dengan Kampung Angklung yang dirintis oleh Imudin dan dideklarasikan sebagai resmi pada 2014 sebagai sentra pembuatan dan edukasi wisata angklung.',
        history_image: payload.history_image || '/theme/images/history/history-1-1.jpg',
        map_image: payload.map_image || '/theme/images/resources/map-1-1.jpg',
        administration: 'Kecamatan / Kabupaten|Kecamatan Ciamis, Kabupaten Ciamis, Jawa Barat\nKode Pos|46218\nLuas Wilayah|2,64 km²\nPopulasi|Sekitar 6.506 jiwa (data 2022)\nPembagian Wilayah|3 dusun (Gunungsari, Linggamanik, Panyingkiran), 9 RW, dan 36 RT\nKantor Desa|Jl. Linggamanik, Desa Panyingkiran, Kec. Ciamis',
        borders: 'Utara|Desa Imbanagara dan Kelurahan Sindangrasa\nTimur|Desa Pawindan\nSelatan|Desa Margaluyu (Kabupaten Tasikmalaya)\nBarat|Desa Imbanagara dan Kelurahan Singkup',
        geography: payload.geography || 'Desa Panyingkiran terletak di Kecamatan Ciamis, Kabupaten Ciamis, Jawa Barat.',
        vision: payload.vision || '', mission: payload.mission || '', title: payload.title || 'Mengenal Desa Panyingkiran', borders: payload.borders && payload.borders.includes('|') ? payload.borders : 'Utara|Desa Imbanagara dan Kelurahan Sindangrasa\nTimur|Desa Pawindan\nSelatan|Desa Margaluyu (Kabupaten Tasikmalaya)\nBarat|Desa Imbanagara dan Kelurahan Singkup'
      };
      await db('content_items').where({ id: row.id }).update({ payload: JSON.stringify(payload) });
      continue;
    }

    const title = replaceVillageName(row.title);
    const slug = replaceVillageName(row.slug);
    const payload = JSON.stringify(replaceVillageName(JSON.parse(row.payload || '{}')));
    if (title !== row.title || slug !== row.slug || payload !== row.payload) {
      await db('content_items').where({ id: row.id }).update({ title, slug, payload });
    }
  }
}

async function migrateProfileData(db) {
  const row = await db('content_items').where({ kind: 'profil' }).first();
  if (!row) return;
  let payload;
  try { payload = JSON.parse(row.payload || '{}'); } catch { payload = {}; }
  const defaults = {
    district: 'Ciamis', regency: 'Ciamis',
    phone: '', email: '', instagram: '', facebook: '', twitter: '', youtube: '', tiktok: '',
    history: 'Latar Cerita Rakyat: Desa Panyingkiran didirikan kira-kira pada abad ke-17 oleh tokoh bernama Embah Gambir yang mendapat tugas dari Kerajaan Mataram untuk mencari permisiuri. Setelah bertahun-tahun mencari tanpa hasil dan khawatir akan dihukum, ia bersembunyi (nyingkir) di hutan belantara—yang kemudian melahirkan nama Panyingkiran.\n\nPeninggalan Era Kolonial: Di wilayah desa ini terdapat Jembatan Cirahong (sekitar 202 meter) yang membentang di atas Sungai Citanduy dari masa pemerintahan kolonial Belanda (sekitar tahun 1893). Jembatan ini dikenal sebagai jembatan gandua/tunggal dua tingkat untuk kendaraan bermotor dan jalur kereta api.\n\nPerkembangan Budaya: Selain sektor pertanian dan kawasan permukiman, Desa Panyingkiran juga dikenal dengan Kampung Angklung yang dirintis oleh Imudin dan dideklarasikan secara resmi pada 2014 sebagai sentra pembuatan serta edukasi wisata angklung.',
    history_image: '/theme/images/history/history-1-1.jpg',
    map_image: '/theme/images/resources/map-1-1.jpg',
    administration: 'Kecamatan / Kabupaten|Kecamatan Ciamis, Kabupaten Ciamis, Jawa Barat\nKode Pos|46218\nLuas Wilayah|2,64 km²\nPopulasi|Sekitar 6.506 jiwa (data 2022)\nPembagian Wilayah|3 dusun (Gunungsari, Linggamanik, Panyingkiran), 9 RW, dan 36 RT\nKantor Desa|Jl. Linggamanik, Desa Panyingkiran, Kec. Ciamis',
    borders: 'Utara|Desa Imbanagara dan Kelurahan Sindangrasa\nTimur|Desa Pawindan\nSelatan|Desa Margaluyu (Kabupaten Tasikmalaya)\nBarat|Desa Imbanagara dan Kelurahan Singkup',
    geography: 'Desa Panyingkiran terletak di Kecamatan Ciamis, Kabupaten Ciamis, Jawa Barat.'
  };
  const nextPayload = { ...defaults, ...payload, district: payload.district || defaults.district, regency: payload.regency || defaults.regency,
    history: payload.history && payload.history.length > 40 ? payload.history : defaults.history,
    history_image: payload.history_image || defaults.history_image,
    map_image: payload.map_image || defaults.map_image,
    administration: payload.administration || defaults.administration,
    borders: payload.borders && payload.borders.includes('|') ? payload.borders : defaults.borders,
    geography: payload.geography && !payload.geography.includes('Lengkapi') ? payload.geography : defaults.geography
  };
  await db('content_items').where({ id: row.id }).update({ payload: JSON.stringify(nextPayload) });
}

async function migrateRegulationPageCopy(db) {
  for (const slug of ['ppid', 'produk-hukum']) {
    const row = await db('content_items').where({ kind: 'halaman', slug }).whereNull('deleted_at').first();
    if (!row) continue;
    let payload = {};
    try { payload = JSON.parse(row.payload || '{}'); } catch (_error) { payload = {}; }
    await db('content_items').where({ id: row.id }).update({ payload: JSON.stringify({ ...payload, content: '' }), updated_at: db.fn.now() });
  }
}

async function seed(db) {
  const row = await db('content_items').first();
  if (!row) {
    for (const [kind, title, slug, status, sort_order, payload] of demoContent) {
      await db('content_items').insert({ kind, title, slug: payload.slug || null, status, sort_order, payload: JSON.stringify(payload) });
    }
  }
  await migrateRegulationPageCopy(db);
  if (!await db('content_items').where({ kind: 'infografis' }).first()) {
    for (const [title, slug, category, year, sort_order, payload] of infographicContent) {
      await db('content_items').insert({ kind: 'infografis', title, slug, status: 'published', sort_order, payload: JSON.stringify({ ...payload, slug, category, year: String(year), status: 'published', sort_order: String(sort_order) }) });
    }
  }
}

module.exports = { seed, migrateVillageName, migrateProfileData, migrateRegulationPageCopy };