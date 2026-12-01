document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('page-builder-form');
  const canvas = document.getElementById('pb-canvas');
  const stateInput = document.getElementById('page-builder-state');
  const contentInput = document.getElementById('page-builder-content');
  let blocks = [];
  let history = [];
  let future = [];
  let selectedId = null;
  let draggedId = null;
  let selectedFreePosition = null;

  try { blocks = stateInput?.value ? JSON.parse(stateInput.value) : []; } catch { blocks = []; }

  const uid = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  const templates = {
    intro:{title:'Judul utama',text:'Ringkasan singkat halaman yang dapat diedit langsung.',actionLabel:'Pelajari lebih lanjut',actionUrl:'/profil'},
    columns:{title:'Judul kolom',columnCount:2,columns:[{title:'Kolom 1',text:'Isi kolom pertama.'},{title:'Kolom 2',text:'Isi kolom kedua.'}]},
    content:{title:'Konten halaman',text:'Tuliskan isi konten di sini.'}, text:{title:'Judul teks',text:'Paragraf dapat diedit langsung pada kanvas.'},
    image:{title:'Keterangan gambar',text:'',src:'/theme/images/backgrounds/inner-banner-team-bg.jpg',alt:'Gambar halaman'},
    people:{title:'Tim desa',text:'Kenali aparatur dan penggerak desa.',items:['Kepala Desa','Sekretaris Desa','Aparatur Desa']},
    form:{title:'Hubungi kami',text:'Kirim pertanyaan atau kebutuhan layanan.',items:['Nama','Email','Pesan'],actionLabel:'Kirim pesan',actionUrl:'/pengaduan'},
    social:{title:'Ikuti kami',text:'Temukan kabar terbaru desa.',items:['Facebook','Instagram','YouTube'],urls:['','','']},
    commerce:{title:'Produk desa',text:'Produk unggulan dan layanan warga.',actionLabel:'Jelajahi produk',actionUrl:'/belanja'},
    blog:{title:'Berita terbaru',text:'Informasi dan cerita dari desa.',items:['Kegiatan desa','Informasi warga','Pengumuman']},
    event:{title:'Agenda desa',text:'Agenda dan kegiatan mendatang.',items:['Tanggal: 12 Juni','Lokasi: Balai Desa','Keterangan acara']},
    appointment:{title:'Janji layanan',text:'Atur waktu kunjungan untuk layanan desa.',actionLabel:'Hubungi layanan',actionUrl:'/pengaduan'},
    button:{title:'Pelajari lebih lanjut',text:'',actionUrl:'/profil'}, divider:{title:'','text':''},
    video:{title:'Video desa',text:'Tonton cerita dan kegiatan desa.',videoUrl:'https://www.youtube.com/'},
    icon:{title:'Ikon layanan',text:'Deskripsi singkat layanan.',icon:'fa-star'},
    accordion:{title:'Pertanyaan umum',text:'Temukan jawaban untuk pertanyaan warga.',items:[{title:'Bagaimana menghubungi kantor desa?',text:'Hubungi kantor desa melalui halaman kontak.'},{title:'Kapan jam pelayanan?',text:'Silakan periksa informasi pelayanan terbaru.'}]},
    alert:{title:'Informasi penting',text:'Pesan pemberitahuan untuk warga.'},
    list:{title:'Daftar layanan',text:'Layanan yang tersedia:',items:['Layanan administrasi','Layanan kependudukan','Informasi desa']},
    rating:{title:'Penilaian layanan',text:'Berikan penilaian untuk layanan kami.',rating:5},
    card:{title:'Kartu informasi',text:'Deskripsi singkat pada kartu.'},
    search:{title:'Cari informasi',text:'Temukan informasi di situs desa.',placeholder:'Ketik kata kunci'},
    share:{title:'Bagikan halaman',text:'Bagikan informasi ini kepada warga.'},
    quote:{title:'Pesan desa',text:'Masukkan kutipan atau pesan penting.'},
    number:{title:'Statistik desa',text:'Jumlah warga terdata.',value:'1250'},
    countdown:{title:'Hitung mundur',text:'Waktu menuju kegiatan berikutnya.',value:'00 Hari 00 Jam'},
    map:{title:'Lokasi desa',text:'Desa Panyingkiran',mapUrl:'https://maps.google.com/?q=Desa+Panyingkiran'}
  };
  const templateCatalog = [
    ['intro','split','Hero split','','hero-split',{variant:'split',title:'Informasi yang mendekatkan desa',text:'Layanan, kegiatan, dan kabar terbaru untuk seluruh warga.',actionLabel:'Jelajahi desa',actionUrl:'/profil'}],
    ['intro','fullscreen','Hero layar penuh','Layar Penuh','hero-full',{variant:'fullscreen',title:'Desa Panyingkiran',text:'Bersama membangun desa yang maju dan terbuka.',actionLabel:'Kenali desa kami',actionUrl:'/profil',imageSrc:'/theme/images/backgrounds/inner-banner-about-bg.jpg'}],
    ['intro','parallax','Hero parallax','Parallax','hero-parallax',{variant:'parallax',title:'Ruang tumbuh bersama',text:'Potensi dan cerita desa dalam satu tempat.',actionLabel:'Lihat potensi',actionUrl:'/potensi',imageSrc:'/theme/images/backgrounds/inner-banner-team-bg.jpg'}],
    ['intro','carousel','Hero carousel','Carousel','hero-carousel',{variant:'carousel',title:'Cerita Panyingkiran',text:'Kabar baik dari lingkungan kita.',actionLabel:'Baca cerita',actionUrl:'/berita',activeSlide:0,slides:[{title:'Cerita Panyingkiran',text:'Kabar baik dari lingkungan kita.',imageSrc:'/theme/images/backgrounds/inner-banner-team-bg.jpg'},{title:'Potensi desa kita',text:'Kenali karya dan usaha masyarakat.',imageSrc:'/theme/images/backgrounds/inner-banner-about-bg.jpg'},{title:'Bergerak bersama',text:'Kegiatan dan layanan untuk seluruh warga.',imageSrc:'/theme/images/event/event-3-1.jpg'}]}],
    ['intro','centered','Hero terpusat','','hero-centered',{variant:'centered',title:'Selamat datang di Desa Panyingkiran',text:'Website resmi untuk informasi dan pelayanan masyarakat.',actionLabel:'Lihat informasi',actionUrl:'/halaman/ppid'}],
    ['intro','maintenance','Pemeliharaan / segera hadir','Segera Hadir','hero-maintenance',{variant:'maintenance',title:'Kami sedang menyiapkan sesuatu',text:'Informasi baru akan segera tersedia. Terima kasih telah menunggu.'}],
    ['columns','features','Tiga fitur bergambar','','columns-features',{variant:'features',title:'Layanan untuk warga',columnCount:3,columns:[{title:'Administrasi desa',text:'Informasi dokumen dan layanan warga.',icon:'fa-file-alt'},{title:'Informasi publik',text:'Akses informasi yang terbuka.',icon:'fa-bullhorn'},{title:'Aspirasi warga',text:'Sampaikan masukan untuk desa.',icon:'fa-comments'}]}],
    ['columns','asymmetric','Kolom asimetris','','columns-asymmetric',{variant:'asymmetric',title:'Kenali potensi desa',columnCount:2,columns:[{title:'Sumber daya lokal',text:'Potensi unggulan yang tumbuh dari masyarakat.',imageSrc:'/theme/images/backgrounds/inner-banner-about-bg.jpg'},{title:'Bergerak bersama',text:'Kolaborasi membangun masa depan desa.'}]}],
    ['columns','numbered','Langkah bernomor','','columns-numbered',{variant:'numbered',title:'Cara mengakses layanan',columnCount:3,columns:[{title:'Pilih layanan',text:'Temukan layanan yang dibutuhkan.'},{title:'Siapkan berkas',text:'Lengkapi persyaratan yang tersedia.'},{title:'Hubungi petugas',text:'Konfirmasi melalui kanal resmi.'}]}],
    ['columns','comparison','Tabel perbandingan','','columns-comparison',{variant:'comparison',title:'Informasi layanan',columnCount:3,columns:[{title:'Layanan',text:'Administrasi'},{title:'Waktu',text:'Hari kerja'},{title:'Biaya',text:'Sesuai ketentuan'}]}],
    ['columns','team','Tim dan mitra','','columns-team',{variant:'team',title:'Perangkat desa',columnCount:3,columns:[{title:'Kepala Desa',text:'Pimpinan pemerintahan desa.'},{title:'Sekretaris Desa',text:'Koordinasi administrasi.'},{title:'Pelayanan Warga',text:'Melayani kebutuhan masyarakat.'}]}],
    ['content','text-image-right','Teks dan gambar kanan','','content-image-right',{variant:'image-right',title:'Desa yang terus berkembang',text:'Kenali program dan potensi yang menggerakkan kehidupan masyarakat desa.',imageSrc:'/theme/images/backgrounds/inner-banner-about-bg.jpg'}],
    ['content','image-text-left','Gambar kiri dan teks','','content-image-left',{variant:'image-left',title:'Ruang hidup yang lestari',text:'Cerita tentang lingkungan, tradisi, dan gotong royong warga.',imageSrc:'/theme/images/backgrounds/inner-banner-team-bg.jpg'}],
    ['content','statistics','Banner statistik','','content-statistics',{variant:'statistics',title:'Bertumbuh bersama warga',text:'Kolaborasi membangun pelayanan yang lebih dekat.',value:'50,000+',actionLabel:'Lihat data desa',actionUrl:'/infografis'}],
    ['content','search','Pencarian halaman','','content-search',{variant:'search',title:'Apa yang Anda cari?',text:'Temukan layanan dan informasi desa dengan cepat.',placeholder:'Cari informasi'}],
    ['content','popup','Callout / popup','Popup','content-popup',{variant:'popup',title:'Informasi untuk warga',text:'Periksa pengumuman terbaru dari pemerintah desa.',actionLabel:'Baca pengumuman',actionUrl:'/berita'}],
    ['image','framed','Gambar berbingkai','','image-framed',{variant:'framed',title:'Pemandangan desa',text:'Dokumentasi suasana dan kegiatan desa.',src:'/theme/images/backgrounds/inner-banner-about-bg.jpg',alt:'Suasana Desa Panyingkiran'}],
    ['image','mosaic','Kolase mozaik','','image-mosaic',{variant:'mosaic',title:'Potret kegiatan warga',text:'Momen kebersamaan di lingkungan desa.',images:['/theme/images/backgrounds/inner-banner-team-bg.jpg','/theme/images/event/event-1-2.jpg','/theme/images/event/event-1-3.jpg']}],
    ['image','gallery','Galeri foto','Galeri','image-gallery',{variant:'gallery',title:'Galeri Desa Panyingkiran',text:'Kumpulan dokumentasi kegiatan desa.',images:['/theme/images/event/event-1-2.jpg','/theme/images/event/event-1-3.jpg','/theme/images/event/event-3-1.jpg','/theme/images/event/event-3-2.jpg']}],
    ['image','image-stat','Gambar dan angka','','image-stat',{variant:'image-stat',title:'Potensi pertanian desa',text:'Hasil kerja bersama warga.',value:'1250',src:'/theme/images/backgrounds/inner-banner-about-bg.jpg',alt:'Potensi desa'}],
    ['people','profiles','Profil perangkat desa','','people-profiles',{variant:'profiles',title:'Perangkat desa',text:'Kenali para pelayan masyarakat.',items:['Kepala Desa','Sekretaris Desa','Kaur Pemerintahan','Kaur Pelayanan']}],
    ['people','officials','Pengurus dan aparatur','','people-officials',{variant:'officials',title:'Pengurus lingkungan',text:'Koordinator dan perwakilan wilayah.',items:['Ketua RW 01','Ketua RW 02','Ketua RW 03']}],
    ['people','testimonial','Testimoni warga','','people-testimonial',{variant:'testimonial',title:'Cerita warga',text:'“Pelayanan semakin mudah dijangkau dan informasinya jelas.”',items:['Warga Desa Panyingkiran']}],
    ['text','narrative','Narasi dua kolom','','text-narrative',{variant:'narrative',title:'Tentang Panyingkiran',text:'Desa tumbuh melalui kebersamaan, keterbukaan, dan semangat gotong royong.'}],
    ['text','quote','Kutipan tokoh','','text-quote',{variant:'quote',title:'Pesan untuk desa',text:'“Kemajuan desa dimulai dari kepedulian dan kerja bersama.”'}],
    ['text','announcements','Daftar pengumuman','','text-announcements',{variant:'announcements',title:'Pengumuman warga',text:'Informasi penting dari pemerintah desa.',items:['Jadwal pelayanan kantor desa','Pembaruan data keluarga','Agenda musyawarah warga']}],
    ['form','contact','Form kontak dan informasi','','form-contact',{variant:'contact',title:'Hubungi pemerintah desa',text:'Sampaikan pertanyaan atau kebutuhan pelayanan.',items:['Nama lengkap','Email atau nomor HP','Subjek','Pesan'],actionLabel:'Kirim pesan',actionUrl:'/pengaduan'}],
    ['form','complaint','Form pengaduan warga','','form-complaint',{variant:'complaint',title:'Sampaikan aspirasi',text:'Masukan dan laporan Anda membantu pelayanan desa.',items:['Nama','Nomor telepon','Kategori','Pesan'],actionLabel:'Kirim aspirasi',actionUrl:'/pengaduan'}],
    ['form','service','Form permintaan layanan','','form-service',{variant:'service',title:'Permintaan layanan',text:'Hubungi petugas untuk informasi persyaratan dan jadwal.',items:['Nama pemohon','Jenis layanan','Nomor HP'],actionLabel:'Hubungi petugas',actionUrl:'/pengaduan'}],
    ['social','links','Tautan media sosial','','social-links',{variant:'links',title:'Ikuti kanal desa',text:'Informasi resmi dan kabar terbaru.',items:['Instagram','Facebook','YouTube'],urls:['','','']}],
    ['social','share','Bagikan informasi','','social-share',{variant:'share',title:'Bagikan halaman ini',text:'Sebarkan informasi bermanfaat kepada warga.'}],
    ['social','feed','Feed galeri sosial','','social-feed',{variant:'feed',title:'Kegiatan warga',text:'Potret kebersamaan dari lingkungan desa.',items:['Gotong royong','Kegiatan pemuda','Musyawarah warga']}],
    ['commerce','products','Katalog produk warga','','commerce-products',{variant:'products',title:'Produk unggulan warga',text:'Dukung usaha lokal Desa Panyingkiran.',items:['Kopi robusta','Olahan singkong','Kerajinan warga'],actionLabel:'Lihat lapak warga',actionUrl:'/belanja'}],
    ['commerce','featured','Produk unggulan','','commerce-featured',{variant:'featured',title:'Pilihan produk desa',text:'Produk lokal pilihan dengan kualitas terbaik.',items:['Produk unggulan minggu ini'],actionLabel:'Lihat detail',actionUrl:'/belanja'}],
    ['commerce','services','Layanan dan fasilitas','','commerce-services',{variant:'services',title:'Layanan masyarakat',text:'Informasi layanan yang tersedia bagi warga.',items:['Administrasi kependudukan','Informasi publik','Pengaduan warga'],actionLabel:'Jelajahi layanan',actionUrl:'/pengaduan'}],
    ['blog','grid','Grid berita terbaru','','blog-grid',{variant:'grid',title:'Berita terbaru',text:'Kabar dan cerita dari Desa Panyingkiran.',items:['Kegiatan gotong royong','Musyawarah desa','Program pelayanan warga']}],
    ['blog','featured','Artikel unggulan','','blog-featured',{variant:'featured',title:'Kabar utama desa',text:'Ikuti perkembangan program dan kegiatan masyarakat.',items:['Berita pilihan']}],
    ['blog','list','Daftar artikel','','blog-list',{variant:'list',title:'Informasi dan artikel',text:'Bacaan terbaru untuk warga.',items:['Informasi pelayanan','Cerita potensi desa','Agenda mendatang']}],
    ['event','cards','Kartu agenda','','event-cards',{variant:'cards',title:'Agenda desa',text:'Kegiatan masyarakat dalam waktu dekat.',items:['Musyawarah warga · 12 Juni','Kerja bakti · 18 Juni','Posyandu · 24 Juni']}],
    ['event','timeline','Timeline kegiatan','','event-timeline',{variant:'timeline',title:'Jadwal kegiatan',text:'Agenda terdekat pemerintah desa.',items:['08.00 · Pembukaan','09.00 · Musyawarah','11.00 · Penutupan']}],
    ['event','registration','Acara dan informasi','','event-registration',{variant:'registration',title:'Pekan kebersamaan warga',text:'Balai Desa · Sabtu, 12 Juni · 08.00 WIB',items:['Pendaftaran warga','Jadwal kegiatan','Informasi lokasi'],actionLabel:'Lihat informasi',actionUrl:'/berita'}],
    ['appointment','booking','Booking layanan','','appointment-booking',{variant:'booking',title:'Buat janji layanan',text:'Pilih layanan dan hubungi petugas untuk konfirmasi jadwal.',items:['Administrasi kependudukan','Surat pengantar','Konsultasi warga'],actionLabel:'Konfirmasi jadwal',actionUrl:'/pengaduan'}],
    ['appointment','hours','Jadwal dan jam layanan','','appointment-hours',{variant:'hours',title:'Jam pelayanan kantor',text:'Senin–Jumat · 08.00–15.00 WIB',items:['Pagi · 08.00–12.00','Istirahat · 12.00–13.00','Siang · 13.00–15.00'],actionLabel:'Hubungi kantor desa',actionUrl:'/pengaduan'}],
    ['appointment','queue','Layanan tanpa antre','','appointment-queue',{variant:'queue',title:'Rencanakan kunjungan',text:'Periksa persyaratan sebelum datang ke kantor desa.',items:['Pilih jenis layanan','Siapkan dokumen','Konfirmasi waktu kunjungan'],actionLabel:'Tanya petugas',actionUrl:'/pengaduan'}]
  ].map(([category,key,name,badge,preview,props]) => ({category,key,name,badge,preview,block:{type:category,props}}));
  const makeBlock = (type,preset = {}) => ({ id:uid(), type, props:{...JSON.parse(JSON.stringify(templates[type] || {title:'Blok baru',text:'Edit teks langsung di kanvas.'})),...JSON.parse(JSON.stringify(preset))}, style:{background:'#ffffff',paddingY:32,paddingX:32,radius:6,shadow:false,visible:true,width:960,widthMode:'full',layout:'grid',height:'auto'}, children:[] });
  const snapshot = () => JSON.stringify(blocks);
  const pushHistory = () => { history.push(snapshot()); if(history.length>50)history.shift(); future=[]; };
  const recordHistorySnapshot = previous => { history.push(previous); if(history.length>50)history.shift(); future=[]; };
  const propertiesPanel = document.getElementById('pb-selected-properties');
  let editingSnapshot = null;

  const propertyField = (label, name, value, type = 'text') => {
    const limits = {columnCount:' min="1" max="4"',rating:' min="0" max="5"',paddingY:' min="0" max="120"',paddingX:' min="0" max="120"',width:' min="320" max="1400"',radius:' min="0" max="50"'};
    return `<label>${label}<input type="${type}" data-pb-property="${name}" value="${escapeHtml(value)}"${limits[name] || ''}></label>`;
  };
  const styleField = (label, name, value, type = 'number') => `<label>${label}<input type="${type}" data-pb-style="${name}" value="${escapeHtml(value)}"></label>`;
  const propertyArea = (label, name, value) => `<label>${label}<textarea data-pb-property="${name}" rows="3">${escapeHtml(value)}</textarea></label>`;
  const renderSelectedProperties = () => {
    const block = blocks.find(item => item.id === selectedId);
    if (!propertiesPanel) return;
    if (!block) { propertiesPanel.innerHTML = '<p>Pilih blok untuk mengatur propertinya.</p>'; return; }
    const props = block.props || {};
    let fields = propertyField('Judul','title',props.title || '');
    if (props.text !== undefined) fields += propertyArea('Teks pendukung','text',props.text || '');
    if (block.type === 'image') fields += propertyField('URL gambar','src',props.src || 'url') + propertyField('Teks alternatif','alt',props.alt || '');
    if (props.imageSrc !== undefined) fields += propertyField('URL gambar','imageSrc',props.imageSrc || '');
    if (Array.isArray(props.images)) fields += propertyArea('URL gambar (satu per baris)','images',props.images.join('\n'));
    if (block.type === 'columns') fields += propertyField('Jumlah kolom','columnCount',props.columnCount || 2,'number');
    if (props.secondaryText !== undefined) fields += propertyArea('Teks kolom kedua','secondaryText',props.secondaryText || '');
    if (['intro','content','button','commerce','appointment','form','event'].includes(block.type) && props.actionLabel !== undefined) fields += propertyField('Label tautan','actionLabel',props.actionLabel || '') + propertyField('URL tautan','actionUrl',props.actionUrl || '');
    if (block.type === 'video') fields += propertyField('URL video','videoUrl',props.videoUrl || '');
    if (block.type === 'map') fields += propertyField('URL peta','mapUrl',props.mapUrl || '');
    if (block.type === 'social') fields += propertyArea('URL sosial (satu per baris)','urls',(props.urls || []).join('\n'));
    if (block.type === 'icon') fields += propertyField('Kelas ikon Font Awesome','icon',props.icon || 'fa-star');
    if (block.type === 'search') fields += propertyField('Placeholder','placeholder',props.placeholder || '');
    if (props.value !== undefined) fields += propertyField('Nilai','value',props.value || '');
    if (block.type === 'rating') fields += propertyField('Nilai rating (0-5)','rating',props.rating || 5,'number');
    if (Array.isArray(props.items) && props.items.every(item => typeof item === 'string')) fields += propertyArea('Item (satu per baris)','items',props.items.join('\n'));
    if (block.type === 'accordion') fields += (props.items || []).map((entry,index) => `<fieldset><legend>Item ${index + 1}</legend>${propertyField('Pertanyaan',`accordion-title-${index}`,entry.title || '')}${propertyArea('Jawaban',`accordion-text-${index}`,entry.text || '')}</fieldset>`).join('');
    const style = block.style || {};
    fields += `<fieldset><legend>Tampilan blok</legend><label>Warna latar<input type="color" data-pb-style="background" value="${/^#[0-9a-f]{6}$/i.test(style.background || '') ? style.background : '#ffffff'}"></label><label>Lebar wrapper<select data-pb-style="widthMode"><option value="full">Penuh</option><option value="boxed">Dibatasi</option></select></label>${styleField('Lebar konten','width',style.width ?? 960)}${styleField('Padding vertikal','paddingY',style.paddingY ?? 32)}${styleField('Padding horizontal','paddingX',style.paddingX ?? 32)}${styleField('Radius sudut','radius',style.radius ?? 6)}<label class="pb-property-toggle"><input type="checkbox" data-pb-style="visible"${style.visible === false ? '' : ' checked'}> Tampilkan blok</label></fieldset>`;
    propertiesPanel.innerHTML = fields;
    propertiesPanel.querySelector('[data-pb-style="widthMode"]').value = style.widthMode || 'full';
    const widthLimited = (style.widthMode || 'full') === 'boxed';
    propertiesPanel.querySelector('[data-pb-style="width"]').disabled = !widthLimited;
    document.getElementById('pb-padding-y').value = style.paddingY ?? 32;
    document.getElementById('pb-padding-x').value = style.paddingX ?? 32;
    document.getElementById('pb-background').value = /^#[0-9a-f]{6}$/i.test(style.background || '') ? style.background : '#ffffff';
    document.getElementById('pb-width').value = style.width ?? 960;
    document.getElementById('pb-visible').checked = style.visible !== false;
    document.getElementById('pb-width').disabled = !widthLimited;
    document.getElementById('pb-layout').value = style.layout || 'grid';
    document.getElementById('pb-height').value = style.height || 'Otomatis';
  };

  const activateStylePanel = () => {
    document.querySelectorAll('[data-pb-tab]').forEach(tab => tab.classList.toggle('is-active', tab.dataset.pbTab === 'style'));
    document.querySelectorAll('[data-pb-panel]').forEach(panel => panel.classList.toggle('is-active', panel.dataset.pbPanel === 'style'));
  };

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const safeUrl = value => /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(String(value || '')) ? String(value) : '#';
  const renderBlock = (block, isEditor) => {
    const props = block.props || {};
    const style = block.style || {};
    let editSequence = 0;
    const clampPosition = value => Math.max(-4096,Math.min(4096,Math.round(Number(value) || 0)));
    const positionAttributes = key => {
      const position = props.freePositions?.[key];
      const selected = isEditor && selectedFreePosition === `${block.id}:${key}`;
      const classes = [position ? 'pb-free-positioned' : '',selected ? 'is-free-selected' : ''].filter(Boolean).join(' ');
      return {className:classes ? ` class="${classes}"` : '',style:position ? ` style="position:absolute;left:${clampPosition(position.x)}px;top:${clampPosition(position.y)}px"` : ''};
    };
    const edit = (tag, field, value, extra = {}) => {
      const layoutKey = extra.layoutKey || `${field}-${extra.index ?? 'main'}-${extra.subfield || editSequence++}`;
      const position = positionAttributes(layoutKey);
      const metadata = isEditor ? ` data-pb-layout-key="${escapeHtml(layoutKey)}" contenteditable="true" data-pb-editable="true" data-pb-field="${field}"${extra.index !== undefined ? ` data-pb-index="${extra.index}"` : ''}${extra.subfield ? ` data-pb-subfield="${extra.subfield}"` : ''}` : '';
      return `<${tag}${position.className}${position.style}${metadata}>${escapeHtml(value).replace(/\n/g,'<br>')}</${tag}>`;
    };
    const title = (tag = 'h2') => edit(tag,'title',props.title || '');
    const text = (tag = 'p') => edit(tag,'text',props.text || '');
    const item = (tag, index, value) => edit(tag,'items',value,{index});
    const blockHref = href => isEditor ? '#' : safeUrl(href);
    const defaultActionUrls = {intro:'/profil',form:'/pengaduan',commerce:'/belanja',appointment:'/pengaduan'};
    const action = (label = props.actionLabel || 'Pelajari lebih lanjut', href = props.actionUrl ?? defaultActionUrls[block.type] ?? '') => `<p>${href ? `<a class="pb-content-button" href="${escapeHtml(blockHref(href))}">${edit('span','actionLabel',label)}</a>` : `<span class="pb-content-button">${edit('span','actionLabel',label)}</span>`}</p>`;
    const items = (tag = 'li') => `<${tag === 'li' ? 'ul' : 'div'}>${(props.items || []).map((value,index) => item(tag,index,value)).join('')}</${tag === 'li' ? 'ul' : 'div'}>`;
    const image = (src,alt = props.title || '',layoutKey = 'image') => {
      const position = positionAttributes(layoutKey);
      return `<img${position.className}${position.style}${isEditor ? ` data-pb-layout-key="${escapeHtml(layoutKey)}"` : ''} src="${escapeHtml(safeUrl(src || '/theme/images/backgrounds/inner-banner-team-bg.jpg'))}" alt="${escapeHtml(alt)}">`;
    };
    const itemCards = (className = '') => `<div class="pb-item-cards ${className}">${(props.items || []).map((value,index) => `<article>${image(props.images?.[index] || props.imageSrc,props.title,`card-image-${index}`)}<div><span class="pb-card-meta">${escapeHtml(props.meta?.[index] || '')}</span>${item('h3',index,value)}<p>${escapeHtml(props.description?.[index] || props.text || '')}</p></div></article>`).join('')}</div>`;
    let body = '';
    switch (block.type) {
      case 'intro': {
        const variant = props.variant || 'split';
        const copy = `<div class="pb-hero-copy">${title()}${text()}${action()}</div>`;
        const visual = `<figure class="pb-hero-visual">${image(props.imageSrc)}<figcaption>${escapeHtml(props.imageCaption || 'Desa Panyingkiran')}</figcaption></figure>`;
        if (variant === 'fullscreen' || variant === 'parallax') body = `<header class="pb-hero pb-hero-${variant}">${image(props.imageSrc)}<div class="pb-hero-shade"></div>${copy}<span class="pb-hero-label">${variant === 'fullscreen' ? 'Layar Penuh' : 'Parallax'}</span></header>`;
        else if (variant === 'carousel') {
          const slideCount = props.slides?.length || 1;
          const controls = isEditor ? `<div class="pb-carousel-controls"><button type="button" data-pb-carousel-step="-1" aria-label="Slide sebelumnya">‹</button><div class="pb-carousel-dots">${Array.from({length:slideCount},(_,index) => `<button type="button" class="${index === (props.activeSlide || 0) ? 'is-active' : ''}" data-pb-carousel-index="${index}" aria-label="Buka slide ${index + 1}"></button>`).join('')}</div><button type="button" data-pb-carousel-step="1" aria-label="Slide berikutnya">›</button></div>` : '';
          body = `<header class="pb-hero pb-hero-carousel">${copy}${visual}${controls}</header>`;
        }
        else if (variant === 'centered') body = `<header class="pb-hero pb-hero-centered">${copy}</header>`;
        else if (variant === 'maintenance') body = `<header class="pb-hero pb-hero-maintenance"><span class="pb-hero-label">Segera Hadir</span>${copy}</header>`;
        else body = `<header class="pb-hero pb-hero-split">${copy}${visual}</header>`;
        break;
      }
      case 'columns': {
        const columns = props.columns || [];
        const count = Math.max(1,Math.min(4,Number(props.columnCount) || columns.length || 2));
        body = `<section class="pb-column-block pb-column-${escapeHtml(props.variant || 'features')}">${title()}${text()}<div class="pb-columns pb-columns-${count}">${Array.from({length:count},(_,index) => { const column = columns[index] || {title:`Kolom ${index + 1}`,text:'Isi kolom.'}; return `<article>${props.variant === 'numbered' ? `<span class="pb-column-number">0${index + 1}</span>` : ''}${props.variant === 'features' ? `<i class="fas ${escapeHtml(column.icon || 'fa-star')}" aria-hidden="true"></i>` : ''}${props.variant === 'team' || column.imageSrc ? `<figure>${image(column.imageSrc)}</figure>` : ''}${props.variant === 'comparison' ? `<span class="pb-card-meta">${index === 0 ? 'Informasi' : 'Detail'}</span>` : ''}${edit('h3','columns',column.title,{index,subfield:'title'})}${edit('p','columns',column.text,{index,subfield:'text'})}</article>`; }).join('')}</div></section>`;
        break;
      }
      case 'content': {
        const variant = props.variant || 'standard';
        if (variant === 'statistics') body = `<article class="pb-content-statistics">${title()}${text()}<strong>${edit('span','value',props.value || '50,000+')}</strong>${action()}</article>`;
        else if (variant === 'search') body = `<article class="pb-content-search">${title()}${text()}<p><span>${escapeHtml(props.placeholder || 'Cari informasi')}</span><a href="${escapeHtml(blockHref('/cari'))}">Cari</a></p></article>`;
        else if (variant === 'popup') body = `<aside class="pb-content-popup">${isEditor ? '<button type="button" data-pb-dismiss aria-label="Tutup">×</button>' : ''}${title()}${text()}${action()}</aside>`;
        else if (variant === 'image-left' || variant === 'image-right') body = `<article class="pb-content-image pb-content-${variant}">${image(props.imageSrc)}<div>${title()}${text()}${action()}</div></article>`;
        else body = `<article>${title()}${text()}${action()}</article>`;
        break;
      }
      case 'text': {
        const variant = props.variant || 'standard';
        if (variant === 'quote') body = `<blockquote class="pb-text-quote">${text('p')}${title('cite')}</blockquote>`;
        else if (variant === 'announcements') body = `<section class="pb-announcements">${title()}${text()}${items()}</section>`;
        else body = `<article class="pb-text-narrative">${title()}<div>${text()}${edit('p','text',props.secondaryText || 'Kebersamaan dan keterbukaan menjadi dasar pelayanan yang terus berkembang.')}</div></article>`;
        break;
      }
      case 'image': {
        const variant = props.variant || 'framed';
        const images = props.images || [];
        const captions = images.map((src,index) => `<figure>${image(src,props.alt || props.title,`image-${index}`)}<figcaption>${escapeHtml(props.items?.[index] || props.title || '')}</figcaption></figure>`).join('');
        if (variant === 'gallery' || variant === 'mosaic') body = `<section class="pb-image-gallery pb-image-${variant}">${title()}${text()}<div>${captions || image(props.src,props.alt)}</div></section>`;
        else if (variant === 'image-stat') body = `<article class="pb-image-stat">${image(props.src,props.alt)}<div>${title()}${text()}<strong>${edit('span','value',props.value || '1250')}</strong></div></article>`;
        else body = `<figure class="pb-image-framed">${image(props.src,props.alt)}<figcaption>${title()}${text()}</figcaption></figure>`;
        if (isEditor) body = body.replace('<img ', '<img data-pb-image ');
        break;
      }
      case 'people': {
        if (props.variant === 'testimonial') body = `<blockquote class="pb-people-testimonial">${text()}<cite>${title('span')}</cite></blockquote>`;
        else body = `<section class="pb-people-section">${title()}${text()}<div class="pb-people-list">${(props.items || []).map((value,index) => `<article>${image(props.images?.[index])}<div><i class="fas fa-user" aria-hidden="true"></i>${item('h3',index,value)}<p>${escapeHtml(props.roles?.[index] || 'Aparatur Desa')}</p>${edit('p','text',props.bio || 'Melayani dan mendampingi masyarakat.')}</div></article>`).join('')}</div></section>`;
        break;
      }
      case 'form': body = `<section class="pb-form-block pb-form-${escapeHtml(props.variant || 'contact')}"><div>${title()}${text()}<ul>${(props.items || []).map((value,index) => `<li><label>${item('span',index,value)}<span class="pb-form-input"></span></label></li>`).join('')}</ul>${action()}</div><aside><h3>Informasi layanan</h3><p>Desa Panyingkiran</p><p>Senin–Jumat · 08.00–15.00 WIB</p><a href="tel:085721650006">0857 2165 0006</a></aside></section>`; break;
      case 'social': {
        if (props.variant === 'share') body = `<article class="pb-social-share">${title()}${text()}<p><a href="${escapeHtml(blockHref(`mailto:?subject=${encodeURIComponent(props.title || 'Informasi Desa')}`))}">Bagikan melalui email</a></p></article>`;
        else if (props.variant === 'feed') body = `<section class="pb-social-feed">${title()}${text()}${itemCards('pb-social-cards')}</section>`;
        else body = `<section class="pb-social-links">${title()}${text()}<ul class="pb-social-list">${(props.items || []).map((value,index) => `<li>${props.urls?.[index] ? `<a href="${escapeHtml(blockHref(props.urls[index]))}">${item('span',index,value)}</a>` : item('span',index,value)}</li>`).join('')}</ul></section>`;
        break;
      }
      case 'commerce': body = `<section class="pb-commerce pb-commerce-${escapeHtml(props.variant || 'products')}">${title()}${text()}${itemCards('pb-commerce-cards')}${action()}</section>`; break;
      case 'blog': body = `<section class="pb-blog pb-blog-${escapeHtml(props.variant || 'grid')}">${title()}${text()}${itemCards('pb-blog-cards')}<p><a href="${escapeHtml(blockHref('/berita'))}">Baca selengkapnya</a></p></section>`; break;
      case 'event': body = `<section class="pb-event pb-event-${escapeHtml(props.variant || 'cards')}">${title()}${text()}<div>${(props.items || []).map((value,index) => `<article><span class="pb-event-date">${escapeHtml(value.split('·')[0])}</span>${item('h3',index,value)}<p>${escapeHtml(props.location || 'Balai Desa Panyingkiran')} · ${escapeHtml(props.time || '08.00 WIB')}</p><a href="${escapeHtml(blockHref(props.actionUrl || '/berita'))}">Info acara</a></article>`).join('')}</div></section>`; break;
      case 'appointment': body = `<section class="pb-appointment pb-appointment-${escapeHtml(props.variant || 'booking')}">${title()}${text()}<div class="pb-appointment-slots">${(props.items || []).map((value,index) => `<a href="${escapeHtml(blockHref(`/pengaduan?layanan=${encodeURIComponent(value)}`))}">${item('span',index,value)}<i class="fas fa-arrow-right" aria-hidden="true"></i></a>`).join('')}</div>${action()}</section>`; break;
      case 'button': { const href = props.actionUrl ?? '/profil'; body = `<p>${href ? `<a class="pb-content-button" href="${escapeHtml(blockHref(href))}">${edit('span','title',props.title || 'Tombol')}</a>` : `<span class="pb-content-button">${edit('span','title',props.title || 'Tombol')}</span>`}</p>`; break; }
      case 'divider': body = '<hr>'; break;
      case 'video': body = `<article>${title()}${text()}<p><a href="${escapeHtml(blockHref(props.videoUrl ?? 'https://www.youtube.com/'))}" target="_blank" rel="noopener"><i class="fas fa-play-circle" aria-hidden="true"></i> Buka video</a></p></article>`; break;
      case 'icon': body = `<p><i class="fas ${escapeHtml(props.icon || 'fa-star')}" aria-hidden="true"></i> ${edit('strong','title',props.title || '')}</p>${text()}`; break;
      case 'accordion': body = `<article>${title()}${text()}${(props.items || []).map((entry,index) => `<details><summary>${edit('span','items',entry.title,{index,subfield:'title'})}</summary>${edit('p','items',entry.text,{index,subfield:'text'})}</details>`).join('')}</article>`; break;
      case 'alert': body = `<aside class="pb-alert"><strong>${title('span')}</strong>${text()}</aside>`; break;
      case 'rating': body = `<article>${title()}${text()}<p>${edit('strong','rating',props.rating || 5)} / 5</p></article>`; break;
      case 'search': body = `<article>${title()}${text()}<p>${edit('span','placeholder',props.placeholder || 'Ketik kata kunci')} <a href="/cari">Buka pencarian</a></p></article>`; break;
      case 'share': body = `<article>${title()}${text()}<p><a href="${escapeHtml(blockHref(`mailto:?subject=${encodeURIComponent(props.title || 'Informasi Desa')}`))}">Bagikan melalui email</a></p></article>`; break;
      case 'quote': body = `<blockquote>${title('strong')}${text('span')}</blockquote>`; break;
      case 'number': body = `<article>${title()}${text()}<p class="pb-number-value">${edit('strong','value',props.value || '0')}</p></article>`; break;
      case 'countdown': body = `<article>${title()}${text()}<p>${edit('strong','value',props.value || '00 Hari 00 Jam')}</p></article>`; break;
      case 'map': body = `<article>${title()}${text()}<p><a href="${escapeHtml(blockHref(props.mapUrl ?? 'https://maps.google.com/?q=Desa+Panyingkiran'))}" target="_blank" rel="noopener">Lihat lokasi di peta</a></p></article>`; break;
      default: body = `<article>${title()}${text()}</article>`;
    }
    const clampStyleValue = (value, maximum) => Math.max(0,Math.min(maximum,Number(value) || 0));
    const height = style.height === '75%' ? '75vh' : style.height === '100%' ? '100vh' : '';
    const freePosition = style.freePosition;
    const styleText = `position:relative;box-sizing:border-box;width:${freePosition && style.freeWidth ? `${Math.max(240,Math.min(1400,Number(style.freeWidth)))}px` : '100%'};max-width:100%;background-color:${/^#[0-9a-f]{6}$/i.test(style.background || '') ? style.background : '#ffffff'};padding:${clampStyleValue(style.paddingY,120)}px ${clampStyleValue(style.paddingX,120)}px;border-radius:${clampStyleValue(style.radius,50)}px;margin-left:auto;margin-right:auto${height ? `;min-height:${height}` : ''}${freePosition ? `;transform:translate(${clampPosition(freePosition.x)}px, ${clampPosition(freePosition.y)}px)` : ''}`;
    const boxedWidth = style.widthMode === 'boxed' ? Math.max(320,Math.min(1400,Number(style.width) || 960)) : null;
    const contentStyle = `width:100%;max-width:${boxedWidth ? `${boxedWidth}px` : '100%'};box-sizing:border-box;margin-left:auto;margin-right:auto`;
    const contentBody = `<div class="pb-block-content" style="${contentStyle}">${body}</div>`;
    const layoutClass = `pb-layout-${style.layout === 'columns' ? 'columns' : 'grid'}`;
    if (!isEditor) return style.visible === false ? '' : `<section class="pb-public-block ${layoutClass}${freePosition ? ' pb-free-positioned' : ''}" style="${styleText}">${contentBody}</section>`;
    const blockId = escapeHtml(block.id);
    const editorStyle = `${styleText};${style.visible === false ? 'display:none;' : ''}`;
    return `<section class="pb-block ${layoutClass}${freePosition ? ' is-free-positioned' : ''}${selectedFreePosition === `${block.id}:block` ? ' is-free-selected' : ''}${selectedId === block.id ? ' is-selected' : ''}" data-pb-id="${blockId}" style="${editorStyle}"><div class="pb-block-toolbar"><button type="button" class="pb-drag-handle" data-pb-drag-handle draggable="true" title="Pindahkan blok"><i class="fas fa-grip-lines" aria-hidden="true"></i></button><button type="button" class="pb-free-position-handle" data-pb-free-handle="block" title="Geser bebas"><i class="fas fa-arrows-alt" aria-hidden="true"></i></button><button type="button" data-pb-action="up" title="Naik"><i class="fas fa-arrow-up"></i></button><button type="button" data-pb-action="down" title="Turun"><i class="fas fa-arrow-down"></i></button><button type="button" data-pb-action="duplicate" title="Duplikat"><i class="fas fa-copy"></i></button><button type="button" data-pb-action="delete" title="Hapus"><i class="fas fa-trash"></i></button></div>${contentBody}</section>`;
  };
  const publicHtml = () => blocks.map(block => renderBlock(block,false)).join('');
  const positionIndicator = document.getElementById('pb-position-indicator');
  let activeFreeDrag = null;

  const updateFreeHandlePosition = (handle,target,blockElement) => {
    const targetRect = target.getBoundingClientRect();
    const blockRect = blockElement.getBoundingClientRect();
    handle.style.left = `${Math.max(0,targetRect.left - blockRect.left - 10)}px`;
    handle.style.top = `${Math.max(0,targetRect.top - blockRect.top - 10)}px`;
  };
  const addFreeElementHandles = () => {
    canvas.querySelectorAll('.pb-block').forEach(blockElement => {
      blockElement.querySelectorAll('[data-pb-layout-key]').forEach(target => {
        const key = target.dataset.pbLayoutKey;
        const handle = document.createElement('button');
        handle.type = 'button';
        handle.className = 'pb-element-free-handle';
        handle.dataset.pbFreeHandle = key;
        handle.setAttribute('aria-label','Geser elemen bebas');
        handle.title = 'Geser elemen bebas';
        handle.innerHTML = '<i class="fas fa-arrows-alt" aria-hidden="true"></i>';
        blockElement.append(handle);
        updateFreeHandlePosition(handle,target,blockElement);
        target.addEventListener('pointerenter',() => handle.classList.add('is-visible'));
        target.addEventListener('pointerleave',() => setTimeout(() => { if (!handle.matches(':hover')) handle.classList.remove('is-visible'); },80));
        handle.addEventListener('pointerenter',() => handle.classList.add('is-visible'));
        handle.addEventListener('pointerleave',() => handle.classList.remove('is-visible'));
        target.addEventListener('focusin',() => handle.classList.add('is-visible'));
      });
    });
  };
  const updateFreePositionIndicator = (x,y,clientX,clientY) => {
    if (!positionIndicator) return;
    positionIndicator.hidden = false;
    positionIndicator.textContent = `x: ${Math.round(x)}px  y: ${Math.round(y)}px  ·  snap 16px`;
    positionIndicator.style.left = `${Math.min(clientX + 16,window.innerWidth - 180)}px`;
    positionIndicator.style.top = `${Math.min(clientY + 16,window.innerHeight - 42)}px`;
  };
  const finishFreeDrag = event => {
    const drag = activeFreeDrag;
    if (!drag || (event && event.pointerId !== drag.pointerId)) return;
    if (drag.moved) {
      if (drag.isBlock) { drag.block.style.freePosition = {x:drag.x,y:drag.y}; drag.block.style.freeWidth = Math.round(drag.freeWidth); }
      else {
        drag.block.props.freePositions = drag.block.props.freePositions || {};
        drag.block.props.freePositions[drag.key] = {x:drag.x,y:drag.y};
        drag.target.classList.add('pb-free-positioned','is-free-selected');
      }
      drag.blockElement.classList.add('is-free-positioned','is-free-selected');
      selectedId = drag.block.id;
      recordHistorySnapshot(drag.snapshot);
      stateInput.value = JSON.stringify(blocks);
      contentInput.value = publicHtml();
    } else {
      if (drag.isBlock) drag.blockElement.style.width = drag.originalInline.width;
      else {
        drag.target.style.position = drag.originalInline.position;
        drag.target.style.left = drag.originalInline.left;
        drag.target.style.top = drag.originalInline.top;
        if (!drag.block.props.freePositions?.[drag.key]) drag.target.classList.remove('pb-free-positioned');
      }
    }
    canvas.classList.remove('is-free-dragging');
    drag.blockElement.classList.remove('is-free-pointer-dragging');
    drag.target.classList.remove('is-free-pointer-dragging');
    if (positionIndicator) positionIndicator.hidden = true;
    activeFreeDrag = null;
    drag.blockElement.querySelectorAll('.pb-element-free-handle').forEach(handle => {
      const target = [...drag.blockElement.querySelectorAll('[data-pb-layout-key]')].find(item => item.dataset.pbLayoutKey === handle.dataset.pbFreeHandle);
      if (target) updateFreeHandlePosition(handle,target,drag.blockElement);
    });
  };

  canvas.addEventListener('pointerdown',event => {
    const handle = event.target.closest('[data-pb-free-handle]');
    if (!handle || event.button !== 0 || activeFreeDrag) return;
    const blockElement = handle.closest('.pb-block');
    const block = blocks.find(item => item.id === blockElement?.dataset.pbId);
    if (!block || !blockElement) return;
    const isBlock = handle.dataset.pbFreeHandle === 'block';
    const key = isBlock ? '' : handle.dataset.pbFreeHandle;
    const target = isBlock ? blockElement : [...blockElement.querySelectorAll('[data-pb-layout-key]')].find(item => item.dataset.pbLayoutKey === key);
    if (!target) return;
    event.preventDefault();
    const storedPosition = isBlock ? (block.style.freePosition || {x:0,y:0}) : (block.props.freePositions?.[key] || null);
    const originalInline = {width:blockElement.style.width,position:target.style.position,left:target.style.left,top:target.style.top};
    if (isBlock) blockElement.style.width = `${Math.max(240,Number(block.style.freeWidth) || Math.min(canvas.clientWidth * .82,720))}px`;
    let blockRect = blockElement.getBoundingClientRect();
    let targetRect = target.getBoundingClientRect();
    if (!isBlock && !storedPosition) {
      target.classList.add('pb-free-positioned');
      target.style.position = 'absolute';
      target.style.left = `${targetRect.left - blockRect.left}px`;
      target.style.top = `${targetRect.top - blockRect.top}px`;
      targetRect = target.getBoundingClientRect();
    }
    blockRect = blockElement.getBoundingClientRect();
    const containerRect = isBlock ? canvas.getBoundingClientRect() : blockRect;
    const freeWidth = isBlock ? blockElement.getBoundingClientRect().width : null;
    const initialLocalX = isBlock ? blockRect.left - containerRect.left - (Number(storedPosition.x) || 0) : targetRect.left - containerRect.left;
    const initialLocalY = isBlock ? blockRect.top - containerRect.top - (Number(storedPosition.y) || 0) : targetRect.top - containerRect.top;
    const initialX = isBlock || storedPosition ? Number(storedPosition.x) || 0 : targetRect.left - blockRect.left;
    const initialY = isBlock || storedPosition ? Number(storedPosition.y) || 0 : targetRect.top - blockRect.top;
    selectedFreePosition = `${block.id}:${isBlock ? 'block' : key}`;
    selectedId = block.id;
    activeFreeDrag = {
      pointerId:event.pointerId,handle,blockElement,block,target,key,isBlock,
      startX:event.clientX,startY:event.clientY,
      x:initialX,y:initialY,startPositionX:initialX,startPositionY:initialY,
      initialLocalX,initialLocalY,freeWidth,originalInline,
      initialWidth:targetRect.width,initialHeight:targetRect.height,
      snapshot:snapshot(),moved:false
    };
    blockElement.classList.add('is-free-pointer-dragging');
    target.classList.add('is-free-pointer-dragging');
    canvas.classList.add('is-free-dragging');
    try { handle.setPointerCapture(event.pointerId); } catch (_error) {}
    updateFreePositionIndicator(activeFreeDrag.x,activeFreeDrag.y,event.clientX,event.clientY);
  });
  canvas.addEventListener('pointermove',event => {
    const drag = activeFreeDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const containerSize = drag.isBlock
      ? {width:canvas.clientWidth,height:canvas.clientHeight}
      : {width:drag.blockElement.clientWidth,height:drag.blockElement.clientHeight};
    const snap = value => Math.round(value / 16) * 16;
    let nextX = drag.startPositionX + (event.clientX - drag.startX);
    let nextY = drag.startPositionY + (event.clientY - drag.startY);
    if (drag.isBlock) {
      nextX = Math.max(-drag.initialLocalX,Math.min(containerSize.width - drag.initialLocalX - drag.initialWidth,snap(nextX)));
      nextY = Math.max(-drag.initialLocalY,Math.min(containerSize.height - drag.initialLocalY - drag.initialHeight,snap(nextY)));
      drag.target.style.transform = `translate(${nextX}px,${nextY}px)`;
    } else {
      nextX = Math.max(0,Math.min(containerSize.width - drag.initialWidth,snap(nextX)));
      nextY = Math.max(0,Math.min(containerSize.height - drag.initialHeight,snap(nextY)));
      drag.target.style.position = 'absolute';
      drag.target.style.left = `${nextX}px`;
      drag.target.style.top = `${nextY}px`;
    }
    drag.x = nextX;
    drag.y = nextY;
    drag.moved = true;
    updateFreePositionIndicator(nextX,nextY,event.clientX,event.clientY);
    if (!drag.isBlock) {
      const handle = [...drag.blockElement.querySelectorAll('.pb-element-free-handle')].find(item => item.dataset.pbFreeHandle === drag.key);
      if (handle) updateFreeHandlePosition(handle,drag.target,drag.blockElement);
    }
    event.preventDefault();
  });
  canvas.addEventListener('pointerup',finishFreeDrag);
  canvas.addEventListener('pointercancel',finishFreeDrag);

  const render = () => {
    canvas.innerHTML = blocks.length ? blocks.map(block => renderBlock(block,true)).join('') : '<div class="pb-empty-dropzone"><i class="fas fa-plus-circle"></i><strong>Seret blok ke sini</strong><span>atau pilih blok dari panel kiri</span></div>';
    addFreeElementHandles();
    stateInput.value = JSON.stringify(blocks);
    contentInput.value = publicHtml();
    renderSelectedProperties();
  };

  const insertModal = document.getElementById('pb-insert-modal');
  const templateGrid = document.getElementById('pb-template-grid');
  const templateSearch = document.getElementById('pb-template-search');
  const modalDialog = insertModal?.querySelector('.pb-insert-dialog');
  let activeTemplateCategory = 'intro';
  let insertModalTrigger = null;
  let modalCloseTimer = null;
  const previewMarkup = preview => `<div class="pb-preview-scene pb-preview-${escapeHtml(preview)}" aria-hidden="true"><div class="pb-preview-surface"><div class="pb-preview-copy"><span class="pb-preview-eyebrow"></span><b></b><i></i><i></i><span class="pb-preview-cta"></span></div><div class="pb-preview-image"></div><div class="pb-preview-cards"><span></span><span></span><span></span></div><div class="pb-preview-indicators"><i></i><i></i><i></i></div></div></div>`;
  const renderTemplateCards = () => {
    if (!templateGrid) return;
    const query = templateSearch.value.trim().toLocaleLowerCase('id');
    const categoryLabels = {intro:'Intro',columns:'Kolom',content:'Konten',image:'Gambar',people:'Orang',text:'Teks',form:'Kontak & Formulir',social:'Sosial',commerce:'eCommerce',blog:'Blog',event:'Acara',appointment:'Appointment'};
    const matches = templateCatalog.filter(template => {
      const categoryMatches = query || template.category === activeTemplateCategory;
      return categoryMatches && `${template.name} ${categoryLabels[template.category]} ${template.badge}`.toLocaleLowerCase('id').includes(query);
    });
    templateGrid.innerHTML = matches.length ? matches.map(template => `<button type="button" class="pb-template-card" data-pb-template="${template.key}" aria-label="Masukkan template ${escapeHtml(template.name)}">${template.badge ? `<span class="pb-template-badge">${escapeHtml(template.badge)}</span>` : ''}${previewMarkup(template.preview)}<span class="pb-template-card-title">${escapeHtml(template.name)}</span><span class="pb-template-card-category">${escapeHtml(categoryLabels[template.category])}</span></button>`).join('') : '<p class="pb-template-empty">Template tidak ditemukan.</p>';
  };
  const openInsertModal = category => {
    if (!insertModal) return;
    clearTimeout(modalCloseTimer);
    insertModalTrigger = document.activeElement;
    activeTemplateCategory = category;
    templateSearch.value = '';
    insertModal.hidden = false;
    insertModal.setAttribute('aria-hidden','false');
    insertModal.classList.add('is-open');
    document.body.classList.add('pb-modal-open');
    document.querySelectorAll('[data-pb-template-category]').forEach(button => button.classList.toggle('is-active',button.dataset.pbTemplateCategory === category));
    renderTemplateCards();
    requestAnimationFrame(() => templateSearch.focus());
  };
  const closeInsertModal = () => {
    if (!insertModal || insertModal.hidden) return;
    insertModal.classList.remove('is-open');
    modalDialog.classList.remove('is-expanded');
    insertModal.setAttribute('aria-hidden','true');
    document.body.classList.remove('pb-modal-open');
    const expandButton = insertModal.querySelector('[data-pb-modal-expand]');
    expandButton?.setAttribute('aria-label','Perbesar modal');
    if (expandButton) { expandButton.title = 'Perbesar'; expandButton.querySelector('i').className = 'fas fa-expand-alt'; }
    modalCloseTimer = setTimeout(() => { insertModal.hidden = true; },220);
    insertModalTrigger?.focus();
  };

  document.querySelectorAll('.pb-block-grid [data-pb-block]').forEach(button => {
    button.draggable = false;
    button.addEventListener('click', () => openInsertModal(button.dataset.pbBlock));
  });
  document.querySelectorAll('.pb-inner-grid [data-pb-block]').forEach(button => {
    button.draggable = true;
    button.addEventListener('dragstart', event => event.dataTransfer.setData('text/pb-block',button.dataset.pbBlock));
    button.addEventListener('click', () => { pushHistory(); const block = makeBlock(button.dataset.pbBlock); blocks.push(block); selectedId = block.id; render(); activateStylePanel(); });
  });
  document.querySelectorAll('[data-pb-template-category]').forEach(button => button.addEventListener('click', () => {
    activeTemplateCategory = button.dataset.pbTemplateCategory;
    document.querySelectorAll('[data-pb-template-category]').forEach(item => item.classList.toggle('is-active',item === button));
    renderTemplateCards();
  }));
  templateSearch?.addEventListener('input',renderTemplateCards);
  document.querySelector('[data-pb-modal-close]')?.addEventListener('click',closeInsertModal);
  document.querySelector('[data-pb-modal-expand]')?.addEventListener('click',event => {
    const expanded = modalDialog.classList.toggle('is-expanded');
    event.currentTarget.setAttribute('aria-label',expanded ? 'Kembalikan ukuran modal' : 'Perbesar modal');
    event.currentTarget.title = expanded ? 'Kembalikan ukuran' : 'Perbesar';
    event.currentTarget.querySelector('i').className = `fas ${expanded ? 'fa-compress-alt' : 'fa-expand-alt'}`;
  });
  insertModal?.addEventListener('click',event => { if (event.target === insertModal) closeInsertModal(); });
  insertModal?.addEventListener('click',event => {
    const card = event.target.closest('[data-pb-template]');
    if (!card) return;
    const template = templateCatalog.find(item => item.key === card.dataset.pbTemplate);
    if (!template) return;
    pushHistory();
    const block = makeBlock(template.block.type,template.block.props);
    block.templateKey = template.key;
    blocks.push(block);
    selectedId = block.id;
    render();
    activateStylePanel();
    closeInsertModal();
    setTimeout(() => {
      const inserted = canvas.querySelector(`[data-pb-id="${CSS.escape(block.id)}"]`);
      inserted?.scrollIntoView({behavior:'smooth',block:'center'});
      inserted?.querySelector('[data-pb-editable="true"]')?.focus({preventScroll:true});
    },240);
  });
  document.addEventListener('keydown',event => {
    if (!insertModal || insertModal.hidden) return;
    if (event.key === 'Escape') { closeInsertModal(); return; }
    if (event.key !== 'Tab') return;
    const focusable = [...modalDialog.querySelectorAll('button:not([disabled]),input:not([disabled])')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  document.querySelectorAll('[data-pb-tab]').forEach(tab => tab.addEventListener('click', () => {
    document.querySelectorAll('[data-pb-tab]').forEach(item => item.classList.toggle('is-active', item === tab));
    document.querySelectorAll('[data-pb-panel]').forEach(panel => panel.classList.toggle('is-active', panel.dataset.pbPanel === tab.dataset.pbTab));
  }));

  document.getElementById('pb-block-search')?.addEventListener('input', event => {
    const query = event.target.value.toLocaleLowerCase('id');
    document.querySelectorAll('[data-pb-block]').forEach(button => { button.hidden = !button.textContent.toLocaleLowerCase('id').includes(query); });
  });

  const selectBlock = id => {
    selectedId = id;
    selectedFreePosition = null;
    canvas.querySelectorAll('[data-pb-id]').forEach(element => element.classList.toggle('is-selected', element.dataset.pbId === id));
    renderSelectedProperties();
    activateStylePanel();
  };

  canvas.addEventListener('click', event => {
    const element = event.target.closest('[data-pb-id]');
    if (element && element.dataset.pbId !== selectedId) selectBlock(element.dataset.pbId);
    if (event.target.closest('[data-pb-editable]')) return;
    const carouselControl = event.target.closest('[data-pb-carousel-step],[data-pb-carousel-index]');
    if (carouselControl && element) {
      const block = blocks.find(item => item.id === element.dataset.pbId);
      if (block?.props.slides?.length) {
        pushHistory();
        const current = Number(block.props.activeSlide) || 0;
        const next = carouselControl.dataset.pbCarouselIndex !== undefined
          ? Number(carouselControl.dataset.pbCarouselIndex)
          : (current + Number(carouselControl.dataset.pbCarouselStep) + block.props.slides.length) % block.props.slides.length;
        block.props.activeSlide = next;
        Object.assign(block.props,block.props.slides[next]);
        render();
        activateStylePanel();
      }
      return;
    }
    if (event.target.closest('a')) event.preventDefault();
    if (event.target.closest('[data-pb-dismiss]') && element) {
      pushHistory();
      const block = blocks.find(item => item.id === element.dataset.pbId);
      if (block) block.style.visible = false;
      render();
      return;
    }
    const actionButton = event.target.closest('[data-pb-action]');
    if(actionButton && element) {
      const action = actionButton.dataset.pbAction;
      const index = blocks.findIndex(block => block.id === element.dataset.pbId);
      if(index < 0)return;
      pushHistory();
      if(action === 'delete') blocks.splice(index,1);
      if(action === 'duplicate') blocks.splice(index+1,0,{...blocks[index],id:uid()});
      if(action === 'up' && index>0)[blocks[index-1],blocks[index]]=[blocks[index],blocks[index-1]];
      if(action === 'down' && index<blocks.length-1)[blocks[index+1],blocks[index]]=[blocks[index],blocks[index+1]];
      render();
      return;
    }
  });

  canvas.addEventListener('focusin', event => {
    const editable = event.target.closest('[data-pb-editable="true"]');
    if (!editable) return;
    if (editingSnapshot === null) editingSnapshot = snapshot();
    const block = editable.closest('[data-pb-id]');
    if (block && block.dataset.pbId !== selectedId) selectBlock(block.dataset.pbId);
    if (block) selectedFreePosition = `${block.dataset.pbId}:${editable.dataset.pbLayoutKey}`;
  });

  canvas.addEventListener('input', event => {
    const editable = event.target.closest('[data-pb-editable="true"]');
    if (!editable) return;
    const element = event.target.closest('[data-pb-id]');
    if (!element) return;
    const block = blocks.find(item => item.id === element.dataset.pbId);
    if (!block) return;
    const field = editable.dataset.pbField || 'text';
    const value = editable.innerText.replace(/\u00a0/g,' ').trimEnd();
    if (field === 'columns' || (field === 'items' && editable.dataset.pbSubfield)) {
      const index = Number(editable.dataset.pbIndex);
      const collection = block.props[field] || (block.props[field] = []);
      if (!collection[index]) collection[index] = {};
      collection[index][editable.dataset.pbSubfield] = value;
    } else if (field === 'items' && editable.dataset.pbIndex !== undefined) {
      block.props.items[Number(editable.dataset.pbIndex)] = value;
    } else if (field === 'items') {
      block.props.items = value.split(/\r?\n/).map(entry => entry.trim()).filter(Boolean);
    } else {
      block.props[field] = value;
    }
    if (block.type === 'intro' && block.props.variant === 'carousel' && ['title','text'].includes(field)) {
      const slide = block.props.slides?.[Number(block.props.activeSlide) || 0];
      if (slide) slide[field] = value;
    }
    stateInput.value = JSON.stringify(blocks);
    contentInput.value = publicHtml();
  });

  canvas.addEventListener('focusout', event => {
    if (!event.target.closest('[data-pb-editable="true"]')) return;
    if (editingSnapshot !== null && editingSnapshot !== snapshot()) recordHistorySnapshot(editingSnapshot);
    editingSnapshot = null;
    stateInput.value = JSON.stringify(blocks);
    contentInput.value = publicHtml();
  });

  propertiesPanel?.addEventListener('input', event => {
    const control = event.target.closest('[data-pb-property],[data-pb-style]');
    const block = blocks.find(item => item.id === selectedId);
    if (!control || !block) return;
    if (editingSnapshot === null) editingSnapshot = snapshot();
    const key = control.dataset.pbProperty;
    if (control.dataset.pbStyle) block.style[control.dataset.pbStyle] = control.type === 'checkbox' ? control.checked : (control.type === 'number' ? Number(control.value) : control.value);
    else if (key.startsWith('accordion-')) {
      const [,subfield,indexText] = key.match(/^accordion-(title|text)-(\d+)$/) || [];
      if (subfield) block.props.items[Number(indexText)][subfield] = control.value;
    } else if (key === 'items' || key === 'urls' || key === 'images') block.props[key] = control.value.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    else if (control.type === 'number') block.props[key] = Number(control.value);
    else block.props[key] = control.value;
    if (block.type === 'columns' && key === 'columnCount') {
      block.props.columnCount = Math.max(1,Math.min(4,Number(control.value) || 1));
      block.props.columns = Array.from({length:block.props.columnCount},(_,index) => block.props.columns[index] || {title:`Kolom ${index + 1}`,text:'Isi kolom.'});
    }
    stateInput.value = JSON.stringify(blocks);
    contentInput.value = publicHtml();
  });
  propertiesPanel?.addEventListener('change', event => {
    if (!event.target.closest('[data-pb-property],[data-pb-style]')) return;
    if (editingSnapshot !== null && editingSnapshot !== snapshot()) recordHistorySnapshot(editingSnapshot);
    editingSnapshot = null;
    render();
  });

  const clearDropState = () => {
    canvas.classList.remove('is-drop-active');
    canvas.querySelectorAll('.is-drop-before,.is-drop-after,.is-dragging').forEach(element => element.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging'));
  };
  canvas.addEventListener('dragstart', event => {
    const handle = event.target.closest('[data-pb-drag-handle]');
    const element = handle?.closest('[data-pb-id]');
    if (!element) { event.preventDefault(); return; }
    draggedId = element.dataset.pbId;
    event.dataTransfer.setData('text/pb-id', draggedId);
    element.classList.add('is-dragging');
  });
  canvas.addEventListener('dragend', clearDropState);
  canvas.addEventListener('dragover', event => {
    event.preventDefault();
    canvas.classList.add('is-drop-active');
    const target = event.target.closest('[data-pb-id]');
    canvas.querySelectorAll('.is-drop-before,.is-drop-after').forEach(element => element.classList.remove('is-drop-before', 'is-drop-after'));
    if (target && target.dataset.pbId !== draggedId) {
      const after = event.clientY > target.getBoundingClientRect().top + target.offsetHeight / 2;
      target.classList.add(after ? 'is-drop-after' : 'is-drop-before');
    }
  });
  canvas.addEventListener('dragleave', event => {
    if (!canvas.contains(event.relatedTarget)) clearDropState();
  });
  canvas.addEventListener('drop', event => {
    event.preventDefault();
    const paletteType = event.dataTransfer.getData('text/pb-block');
    const target = event.target.closest('[data-pb-id]');
    const after = target?.classList.contains('is-drop-after');
    if (paletteType) {
      pushHistory();
      const block = makeBlock(paletteType);
      const index = target ? blocks.findIndex(item => item.id === target.dataset.pbId) : -1;
      blocks.splice(index >= 0 ? index + Number(after) : blocks.length, 0, block);
      selectedId = block.id;
      render();
      clearDropState();
      return;
    }
    if (!target || target.dataset.pbId === draggedId) { clearDropState(); return; }
    const from = blocks.findIndex(item => item.id === draggedId);
    let to = blocks.findIndex(item => item.id === target.dataset.pbId) + Number(after);
    if (from >= 0 && to >= 0) {
      pushHistory();
      const [block] = blocks.splice(from, 1);
      if (from < to) to -= 1;
      blocks.splice(to, 0, block);
      selectedId = block.id;
      render();
    }
    clearDropState();
  });

  document.querySelectorAll('[data-pb-device]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-pb-device]').forEach(item => item.classList.toggle('is-active', item === button));
    document.getElementById('pb-canvas-frame')?.classList.toggle('is-mobile', button.dataset.pbDevice === 'mobile');
  }));

  document.getElementById('pb-undo')?.addEventListener('click', () => { const previous=history.pop(); if(!previous)return; future.push(snapshot()); blocks=JSON.parse(previous); render(); });
  document.getElementById('pb-redo')?.addEventListener('click', () => { const next=future.pop(); if(!next)return; history.push(snapshot()); blocks=JSON.parse(next); render(); });
  document.getElementById('pb-discard')?.addEventListener('click', () => { if(confirm('Buang perubahan?')){try{blocks=stateInput.value?JSON.parse(stateInput.value):[];}catch{blocks=[];}render();} });
  document.getElementById('pb-ai')?.addEventListener('click', () => alert('AI Page Builder belum dihubungkan ke provider.'));
  document.getElementById('pb-back')?.addEventListener('click', () => {
    if(window.opener) window.close(); else window.location.href='/admin/pengaturan/manajemen-halaman';
  });

  document.querySelectorAll('#pb-padding-y,#pb-padding-x,#pb-background,#pb-width,#pb-visible,#pb-layout,#pb-height').forEach(control => control.addEventListener('change', () => {
    if (!selectedId) return;
    const block = blocks.find(item => item.id === selectedId);
    if (!block) return;
    const previous = snapshot();
    block.style.paddingY = Number(document.getElementById('pb-padding-y').value || 32);
    block.style.paddingX = Number(document.getElementById('pb-padding-x').value || 32);
    block.style.background = document.getElementById('pb-background').value || '#ffffff';
    block.style.width = Number(document.getElementById('pb-width').value || 960);
    if (control.id === 'pb-width') block.style.widthMode = 'boxed';
    block.style.visible = document.getElementById('pb-visible').checked;
    block.style.layout = document.getElementById('pb-layout').value;
    block.style.height = document.getElementById('pb-height').value;
    recordHistorySnapshot(previous);
    render();
  }));

  ['pb-theme-primary','pb-theme-secondary','pb-theme-font','pb-theme-gap'].forEach(id => document.getElementById(id)?.addEventListener('input', () => {
    canvas.style.setProperty('--pb-primary',document.getElementById('pb-theme-primary').value); canvas.style.setProperty('--pb-secondary',document.getElementById('pb-theme-secondary').value); canvas.style.fontFamily=document.getElementById('pb-theme-font').value; canvas.style.setProperty('--pb-gap',`${document.getElementById('pb-theme-gap').value}px`);
  }));

  form.addEventListener('submit', () => { stateInput.value=JSON.stringify(blocks); contentInput.value=publicHtml(); });
  render();
});
