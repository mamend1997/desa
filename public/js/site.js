document.addEventListener('DOMContentLoaded', () => {
  const publicNav = document.getElementById('public-nav');
  if (publicNav) {
    let menuSettings = [];
    try { menuSettings = JSON.parse(document.body.dataset.headerMenus || '[]'); } catch { menuSettings = []; }
    const keyByLabel = { 'Profil Desa': 'profile', 'Pemerintahan Desa': 'government', 'Data Desa': 'data', Regulasi: 'regulations', Layanan: 'services' };
    const nodesByKey = new Map();
    [...publicNav.children].forEach(node => {
      if (node.matches('a[href="/"], a[href="/web-profil"]')) nodesByKey.set('home', node);
      const summary = node.querySelector(':scope > summary');
      const textNode = summary && [...summary.childNodes].find(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
      const key = textNode && keyByLabel[textNode.textContent.trim()];
      if (key) nodesByKey.set(key, node);
    });
    const configuredNodes = menuSettings
      .map(setting => ({ setting, node: nodesByKey.get(setting.key) }))
      .filter(entry => entry.node)
      .sort((first, second) => Number(first.setting.sort_order) - Number(second.setting.sort_order));
    const configuredSet = new Set(configuredNodes.map(entry => entry.node));
    const otherNodes = [...publicNav.children].filter(node => !configuredSet.has(node));
    configuredNodes.forEach(({ setting, node }) => {
      node.hidden = !setting.enabled;
      if (setting.key === 'home') node.textContent = setting.label;
      else {
        const labelNode = [...node.querySelector(':scope > summary').childNodes].find(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
        if (labelNode) labelNode.textContent = setting.label;
      }
    });
    publicNav.replaceChildren(...configuredNodes.map(entry => entry.node), ...otherNodes);
    configuredNodes.forEach(({ setting, node }) => {
      if (setting.submenus?.length && setting.key !== 'home') {
        const menu = node.querySelector('.nav-dropdown-menu');
        if (menu) {
          menu.replaceChildren(...setting.submenus.map(item => {
            const link = document.createElement('a');
            link.href = item.href;
            link.textContent = item.label;
            return link;
          }));
        }
      }
    });
    const dataMenu = configuredNodes.find(entry => entry.setting.key === 'data')?.node;
    const servicesMenu = configuredNodes.find(entry => entry.setting.key === 'services')?.node;
    const dataSubmenu = dataMenu?.querySelector('.nav-dropdown-menu');
    const servicesSubmenu = servicesMenu?.querySelector('.nav-dropdown-menu');
    if (dataSubmenu) {
      let tourismLink = document.querySelector('#public-nav a[href="/wisata"]');
      if (!tourismLink) {
        tourismLink = document.createElement('a');
        tourismLink.href = '/wisata';
        tourismLink.textContent = 'Wisata Desa';
      }
      servicesSubmenu?.querySelectorAll('a[href="/wisata"], a[href="/potensi"]').forEach(link => link.remove());
      let potentialLink = dataSubmenu.querySelector('a[href="/potensi"]');
      if (!potentialLink) {
        potentialLink = document.createElement('a');
        potentialLink.href = '/potensi';
        potentialLink.textContent = 'Potensi Desa';
      }
      const existingTourism = dataSubmenu.querySelector('a[href="/wisata"]');
      if (existingTourism) existingTourism.remove();
      dataSubmenu.append(tourismLink, potentialLink);
    }
  }
  document.querySelectorAll('form[action="/pengaduan"] input[data-digits-only]').forEach(phoneInput => {
    phoneInput.addEventListener('input', () => {
      phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 15);
    });
  });

  const complaintTrigger = document.querySelector('[data-open-complaint]');
  const complaintDropup = document.getElementById('complaint-dropup');
  const closeComplaintDropup = () => {
    if (!complaintDropup) return;
    complaintDropup.classList.add('hidden');
    complaintDropup.classList.remove('is-open');
    complaintTrigger?.setAttribute('aria-expanded', 'false');
  };
  complaintTrigger?.addEventListener('click', () => {
    if (!complaintDropup) return;
    const opening = complaintDropup.classList.contains('hidden');
    complaintDropup.classList.toggle('hidden', !opening);
    complaintDropup.classList.toggle('is-open', opening);
    complaintTrigger.setAttribute('aria-expanded', String(opening));
    if (opening) complaintDropup.querySelector('input[name="name"]')?.focus();
  });
  document.querySelector('[data-close-complaint]')?.addEventListener('click', closeComplaintDropup);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeComplaintDropup();
  });
  const complaintDropupForm = document.getElementById('complaint-dropup-form');
  const complaintDropupMessage = document.getElementById('complaint-dropup-message');
  complaintDropupForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const submitButton = complaintDropupForm.querySelector('button[type="submit"]');
    if (submitButton) { submitButton.disabled = true; submitButton.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Mengirim...'; }
    try {
      const response = await fetch('/pengaduan', {
        method: 'POST',
        body: new FormData(complaintDropupForm),
        headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' }
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Pengaduan gagal dikirim.');
      complaintDropupMessage.className = 'rounded border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-900';
      complaintDropupMessage.innerHTML = `<strong>Pengaduan terkirim</strong><br>Nomor tiket: <b>${String(result.reference).replace(/[<>&]/g, '')}</b>`;
      complaintDropupMessage.classList.remove('hidden');
      complaintDropupForm.reset();
    } catch (error) {
      complaintDropupMessage.className = 'rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800';
      complaintDropupMessage.textContent = error.message || 'Pengaduan gagal dikirim.';
      complaintDropupMessage.classList.remove('hidden');
    } finally {
      if (submitButton) { submitButton.disabled = false; submitButton.innerHTML = '<i class="fas fa-paper-plane mr-2"></i>Kirim Pengaduan'; }
    }
  });
  const footerAddress = document.querySelector('.site-footer .max-w-sm');
  if (footerAddress) footerAddress.textContent = document.body.dataset.officeAddress || 'Alamat kantor desa belum tersedia.';
  const productAddress = document.body.dataset.productAddress || '';
  const productCoordinates = document.body.dataset.productCoordinates || '';
  const productDetails = document.querySelector('.lapak-price')?.closest('.flex.flex-col');
  if (productDetails && (productAddress || productCoordinates)) {
    const location = document.createElement('div');
    location.className = 'mt-5 grid gap-2 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600';
    if (productAddress) {
      const address = document.createElement('p');
      address.className = 'flex items-start gap-2';
      address.innerHTML = '<i class="fas fa-location-dot mt-1 text-desa-green" aria-hidden="true"></i>';
      const addressText = document.createElement('span');
      addressText.textContent = productAddress;
      address.appendChild(addressText);
      location.appendChild(address);
    }
    const coordinateParts = productCoordinates.split(/[\s,]+/).filter(Boolean).map(Number);
    if (coordinateParts.length >= 2 && Number.isFinite(coordinateParts[0]) && Number.isFinite(coordinateParts[1])) {
      const mapLink = document.createElement('a');
      mapLink.className = 'inline-flex w-fit items-center gap-2 font-bold text-desa-green hover:underline';
      mapLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${coordinateParts[0]},${coordinateParts[1]}`)}`;
      mapLink.target = '_blank';
      mapLink.rel = 'noopener noreferrer';
      mapLink.innerHTML = '<i class="fas fa-map-marked-alt" aria-hidden="true"></i>Lihat lokasi di peta';
      location.appendChild(mapLink);
    }
    productDetails.querySelector('.lapak-price')?.after(location);
  }
  document.getElementById('infographic-year-select')?.addEventListener('change', event => {
    const url = new URL(window.location.href);
    url.searchParams.set('tahun', event.target.value);
    window.location.assign(url);
  });
  const administrationTable = [...document.querySelectorAll('main table')].find(table =>
    [...table.querySelectorAll('th')].some(header => header.textContent.trim() === 'Kecamatan / Kabupaten')
  );
  const locationRow = administrationTable && [...administrationTable.querySelectorAll('tr')].find(row =>
    row.querySelector('th')?.textContent.trim() === 'Kecamatan / Kabupaten'
  );
  if (locationRow) {
    const locationCell = locationRow.querySelector('td');
    const locationText = locationCell?.textContent.trim() || '';
    const districtMatch = locationText.match(/(?:^|,\s*)Kecamatan\s+([^,]+)/i);
    const regencyMatch = locationText.match(/(?:^|,\s*)Kabupaten\s+([^,]+)/i);
    const values = locationText.split(',').map(value => value.trim());
    const district = districtMatch?.[1]?.trim() || values[0]?.replace(/^Kecamatan\s*/i, '');
    const regency = regencyMatch?.[1]?.trim() || values[1]?.replace(/^Kabupaten\s*/i, '');
    if (locationCell && district && regency) {
      locationRow.querySelector('th').textContent = 'Kecamatan';
      locationCell.textContent = district;
      const regencyRow = locationRow.cloneNode(false);
      const regencyHeader = locationRow.querySelector('th').cloneNode(false);
      const regencyCell = locationCell.cloneNode(false);
      regencyHeader.textContent = 'Kabupaten';
      regencyCell.textContent = regency;
      regencyRow.append(regencyHeader, regencyCell);
      locationRow.after(regencyRow);
    }
  }
  const areaRow = administrationTable && [...administrationTable.querySelectorAll('tr')].find(row =>
    row.querySelector('th')?.textContent.trim() === 'Luas Wilayah'
  );
  const areaCell = areaRow?.querySelector('td');
  if (areaCell) {
    const areaValue = areaCell.textContent.trim();
    const squareKilometerValue = areaValue.match(/^([\d.,]+)\s*km(?:²|2)?$/i);
    if (squareKilometerValue) {
      const localizedNumber = squareKilometerValue[1].includes(',')
        ? squareKilometerValue[1].replace(/\./g, '').replace(',', '.')
        : squareKilometerValue[1].replace(/\.(?=\d{3}(?:\.|$))/g, '');
      const squareKilometers = Number(localizedNumber);
      if (Number.isFinite(squareKilometers)) areaCell.textContent = `${Math.round(squareKilometers * 1000000).toLocaleString('id-ID')} m²`;
    } else {
      const cleanValue = areaValue.replace(/\s*(?:m²|m2|m)$/i, '').trim();
      const normalizedValue = cleanValue.includes(',')
        ? cleanValue.replace(/\./g, '').replace(',', '.')
        : cleanValue.replace(/\.(?=\d{3}(?:\.|$))/g, '');
      const squareMeters = Number(normalizedValue);
      areaCell.textContent = Number.isFinite(squareMeters)
        ? `${Math.round(squareMeters).toLocaleString('id-ID')} m²`
        : `${cleanValue} m²`;
    }
  }
  document.querySelectorAll('[data-home-banner-slides]').forEach(slideshow => {
    const slides = [...slideshow.querySelectorAll('[data-home-banner-slide]')];
    if (slides.length < 2) return;
    let activeIndex = 0;
    window.setInterval(() => {
      slides[activeIndex].classList.remove('is-active', 'opacity-100');
      slides[activeIndex].classList.add('opacity-0');
      activeIndex = (activeIndex + 1) % slides.length;
      slides[activeIndex].classList.remove('opacity-0');
      slides[activeIndex].classList.add('is-active', 'opacity-100');
    }, 5000);
  });
  const homepage = document.querySelector('main:has(.portal-home)');
  if (homepage) {
    fetch('/api/homepage-sections').then(response => response.ok ? response.json() : []).then(settings => {
      const sections = [...homepage.querySelectorAll(':scope > section')];
      const sectionByKey = {
        hero: homepage.querySelector(':scope > .portal-home'),
        ticker: homepage.querySelector(':scope > .announcement-bar'),
        statistics: sections.find(section => section.querySelector('h2')?.textContent.includes('Data Statistik Kependudukan')),
        greeting: sections.find(section => section.querySelector('img[alt="Kepala Desa Panyingkiran"]')),
        officials: sections.find(section => section.querySelector('h2')?.textContent.includes('Aparatur Desa')),
        news: sections.find(section => section.querySelector('h2')?.textContent.includes('Berita dan Artikel')),
        destinations: sections.find(section => section.querySelector('h2')?.textContent.includes('Potensi & Wisata')),
        budget: sections.find(section => section.querySelector('h2')?.textContent.includes('Anggaran Desa')),
        marketplace: sections.find(section => section.querySelector('h2')?.textContent.includes('Produk Desa'))
      };
      if (!settings.length) return;
      homepage.style.display = 'flex';
      homepage.style.flexDirection = 'column';
      settings.forEach(setting => {
        const element = sectionByKey[setting.section_key];
        if (!element) return;
        element.hidden = !setting.enabled;
        element.style.order = String(Number(setting.sort_order) || 0);
      });
    }).catch(() => {});
  }

  document.querySelectorAll('main article').forEach(article => {
    const cardLink = article.querySelector(':scope a[href^="/wisata/"], :scope a[href^="/umkm/"], :scope a[href^="/potensi/"]');
    if (!cardLink) return;
    article.className = `${article.className || ''} cursor-pointer`.trim();
    article.addEventListener('click', event => {
      if (event.target.closest('a, button, input, select, textarea')) return;
      const href = cardLink.getAttribute('href');
      if (href) window.location.href = href;
    });
  });

  const lapakMainImage = document.getElementById('lapak-main-image');
  if (lapakMainImage) {
    document.querySelectorAll('.lapak-gallery-thumb').forEach(thumb => {
      thumb.addEventListener('click', () => {
        lapakMainImage.src = thumb.dataset.image;
        document.querySelectorAll('.lapak-gallery-thumb').forEach(item => item.classList.remove('ring-2', 'ring-desa-green'));
        thumb.classList.add('ring-2', 'ring-desa-green');
      });
    });
  }

  const lightbox = document.getElementById('gallery-lightbox');
  const lightboxImage = document.getElementById('gallery-lightbox-image');
  const lightboxCaption = document.getElementById('gallery-lightbox-caption');
  const lightboxFigure = lightboxImage?.closest('figure');
  const thumbnailNav = document.getElementById('gallery-lightbox-thumbnails');
  const galleryPhotos = [...document.querySelectorAll('[data-gallery-image]')];
  const thumbnailButtons = [];
  let activeGalleryIndex = -1;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const showGalleryPhoto = (index, direction = 0) => {
    if (!galleryPhotos.length) return;
    const previousIndex = activeGalleryIndex;
    activeGalleryIndex = (index + galleryPhotos.length) % galleryPhotos.length;
    const photo = galleryPhotos[activeGalleryIndex];
    lightboxImage.src = photo.dataset.galleryImage;
    lightboxImage.alt = photo.dataset.galleryCaption || 'Foto galeri';
    if (lightboxCaption) {
      const title = photo.dataset.galleryCaption || '';
      const category = photo.dataset.galleryCategory || '';
      const date = photo.dataset.galleryDate || '';
      const description = photo.dataset.galleryDescription || '';
      lightboxCaption.innerHTML = `<span class="block font-bold text-white">${title}</span><span class="mt-1 block text-xs text-slate-200">${[date, category].filter(Boolean).join(' • ')}</span>${description ? `<span class="mt-1 block text-xs leading-5 text-slate-200">${description}</span>` : ''}`;
    }
    thumbnailButtons.forEach((button, thumbnailIndex) => {
      const selected = thumbnailIndex === activeGalleryIndex;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-current', selected ? 'true' : 'false');
    });
    thumbnailButtons[activeGalleryIndex]?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'nearest', inline: 'center' });
    if (!direction && previousIndex >= 0 && previousIndex !== activeGalleryIndex) direction = Math.sign(activeGalleryIndex - previousIndex);
    if (direction && lightboxFigure?.animate && !reduceMotion) {
      lightboxFigure.animate([
        { opacity: 0.35, transform: `translateX(${direction * 36}px)` },
        { opacity: 1, transform: 'translateX(0)' }
      ], { duration: 280, easing: 'cubic-bezier(.22,.61,.36,1)' });
    }
  };
  const closeLightbox = () => {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
  };
  if (lightbox && lightboxImage) {
    if (thumbnailNav) {
      thumbnailNav.hidden = galleryPhotos.length < 2;
      galleryPhotos.forEach((photo, index) => {
        const button = document.createElement('button');
        button.className = 'gallery-lightbox-thumbnail';
        button.type = 'button';
        button.setAttribute('aria-label', `Lihat gambar ${index + 1}: ${photo.dataset.galleryCaption || 'Foto galeri'}`);
        button.setAttribute('aria-current', 'false');
        const image = document.createElement('img');
        image.src = photo.dataset.galleryImage;
        image.alt = '';
        image.loading = 'lazy';
        button.appendChild(image);
        button.addEventListener('click', () => showGalleryPhoto(index));
        thumbnailNav.appendChild(button);
        thumbnailButtons.push(button);
      });
    }
    galleryPhotos.forEach((photo, index) => {
      photo.addEventListener('click', () => {
        showGalleryPhoto(index);
        lightbox.classList.add('open');
        document.body.style.overflow = 'hidden';
      });
    });
    document.getElementById('gallery-lightbox-close')?.addEventListener('click', closeLightbox);
    document.getElementById('gallery-lightbox-prev')?.addEventListener('click', () => showGalleryPhoto(activeGalleryIndex - 1, -1));
    document.getElementById('gallery-lightbox-next')?.addEventListener('click', () => showGalleryPhoto(activeGalleryIndex + 1, 1));
    lightbox.addEventListener('click', event => { if (event.target === lightbox) closeLightbox(); });
    document.addEventListener('keydown', event => {
      if (!lightbox.classList.contains('open')) return;
      if (event.key === 'Escape') closeLightbox();
      if (event.key === 'ArrowLeft') showGalleryPhoto(activeGalleryIndex - 1, -1);
      if (event.key === 'ArrowRight') showGalleryPhoto(activeGalleryIndex + 1, 1);
    });
  }

  document.querySelectorAll('main article').forEach(article => {
    const titleLink = article.querySelector('h2 a[href^="/berita/"]');
    const image = article.querySelector('img');
    if (!titleLink || !image || image.closest('a')) return;

    const imageLink = document.createElement('a');
    imageLink.href = titleLink.getAttribute('href');
    imageLink.className = 'block';
    imageLink.setAttribute('aria-label', `Buka berita: ${titleLink.textContent.trim()}`);
    image.parentNode.insertBefore(imageLink, image);
    imageLink.appendChild(image);
  });

  const archiveTabs = document.querySelectorAll('[data-archive-tab]');
  archiveTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const selected = tab.dataset.archiveTab;
      archiveTabs.forEach(item => {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.classList.toggle('border-cyan-600', active);
        item.classList.toggle('border-transparent', !active);
        item.classList.toggle('text-cyan-700', active);
        item.classList.toggle('text-slate-500', !active);
      });
      document.querySelectorAll('[data-archive-panel]').forEach(panel => {
        panel.hidden = panel.dataset.archivePanel !== selected;
      });
    });
  });

  const newsFilters = document.querySelectorAll('.news-filter');
  const newsCards = document.querySelectorAll('.news-card');
  if (newsFilters.length && newsCards.length) {
    newsFilters.forEach(filter => {
      filter.addEventListener('click', () => {
        const selected = filter.dataset.newsFilter;
        newsFilters.forEach(item => {
          const active = item === filter;
          item.classList.toggle('active', active);
          item.classList.toggle('border-desa-green', active);
          item.classList.toggle('bg-desa-green', active);
          item.classList.toggle('text-white', active);
        });

        let visibleCount = 0;
        newsCards.forEach(card => {
          const cardCategory = card.dataset.newsCategory;
          const matches = selected === 'all' || cardCategory === selected;
          card.classList.toggle('is-filter-hidden', !matches);
          if (matches) visibleCount += 1;
        });

        let emptyMessage = document.getElementById('news-filter-empty');
        if (!visibleCount) {
          if (!emptyMessage) {
            emptyMessage = document.createElement('p');
            emptyMessage.id = 'news-filter-empty';
            emptyMessage.className = 'col-span-full border border-slate-200 bg-white p-8 text-center text-slate-500';
            emptyMessage.textContent = 'Belum ada berita atau artikel pada kategori ini.';
            newsCards[0].parentElement.appendChild(emptyMessage);
          }
        } else {
          emptyMessage?.remove();
        }
      });
    });
  }

  document.querySelectorAll('[data-infografis-action]').forEach(button => {
    button.addEventListener('click', () => {
      if (button.dataset.infografisAction === 'print') {
        window.print();
        return;
      }

      const activePanel = document.querySelector('[data-penduduk-panel]:not([hidden])')
        || document.querySelector('main');
      const activeTable = activePanel?.querySelector('table');
      if (!activeTable) return;

      const caption = activeTable.querySelector('caption')?.textContent.trim() || 'Infografis Kependudukan';
      const title = document.querySelector('h1')?.textContent.trim() || 'Infografis Desa';
      const tableClone = activeTable.cloneNode(true);
      tableClone.setAttribute('border', '1');
      tableClone.setAttribute('cellpadding', '6');
      tableClone.setAttribute('style', 'border-collapse:collapse;width:100%;font-family:Arial,sans-serif');

      const excelHtml = `<!doctype html><html><head><meta charset="utf-8"><style>table{border-collapse:collapse;width:100%;}th,td{border:1px solid #64748b;padding:6px;text-align:center;}th{background:#475569;color:#fff;}caption{font-weight:bold;text-align:left;padding:8px;}</style></head><body><h2>${title}</h2><h3>${caption}</h3>${tableClone.outerHTML}</body></html>`;
      const blob = new Blob(['\ufeff' + excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `infografis-${caption.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'desa'}-${window.location.pathname.split('/').filter(Boolean).pop() || 'desa'}.xls`;
      link.click();
      URL.revokeObjectURL(link.href);
    });
  });

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('page-enter-ready');
    document.querySelectorAll('main').forEach(main => {
      Array.from(main.children).forEach((element, index) => {
        element.classList.add('page-enter-item');
        element.style.setProperty('--page-enter-delay', `${Math.min(index * 70, 280)}ms`);
      });
    });
  }

  const searchForm = document.getElementById('portal-search-form');
  const searchInput = document.getElementById('portal-search');
  const searchResults = document.getElementById('portal-search-results');
  if (searchForm && searchInput && searchResults) {
    let searchTimer;
    let activeIndex = -1;

    const closeResults = () => {
      searchResults.classList.add('hidden');
      searchResults.innerHTML = '';
      searchInput.setAttribute('aria-expanded', 'false');
      searchInput.removeAttribute('aria-activedescendant');
      activeIndex = -1;
    };

    const renderResults = results => {
      activeIndex = -1;
      searchResults.innerHTML = '';
      if (!results.length) {
        closeResults();
        return;
      }
      results.forEach((result, index) => {
        const link = document.createElement('a');
        link.id = `portal-search-option-${index}`;
        link.href = result.href;
        link.className = 'portal-search-option flex items-start gap-3 px-4 py-3 text-left text-slate-700 hover:bg-emerald-50';
        link.setAttribute('role', 'option');

        const icon = document.createElement('span');
        icon.className = 'mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded bg-emerald-50 text-desa-green';
        icon.innerHTML = '<i class="fas fa-search text-xs" aria-hidden="true"></i>';

        const text = document.createElement('span');
        text.className = 'min-w-0';
        const title = document.createElement('strong');
        title.className = 'block truncate text-sm text-desa-ink';
        title.textContent = result.title;
        const kind = document.createElement('small');
        kind.className = 'mt-0.5 block text-[11px] font-bold uppercase text-slate-400';
        kind.textContent = result.kind;
        text.append(title, kind);

        link.append(icon, text);
        searchResults.appendChild(link);
      });
      searchResults.classList.remove('hidden');
      searchInput.setAttribute('aria-expanded', 'true');
    };

    searchInput.addEventListener('input', () => {
      window.clearTimeout(searchTimer);
      const term = searchInput.value.trim();
      if (!term) {
        closeResults();
        return;
      }
      searchTimer = window.setTimeout(async () => {
        try {
          const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`);
          if (!response.ok) throw new Error('Search request failed');
          const data = await response.json();
          renderResults(data.results || []);
        } catch (_error) {
          closeResults();
        }
      }, 180);
    });

    searchInput.addEventListener('keydown', event => {
      const options = Array.from(searchResults.querySelectorAll('[role="option"]'));
      if (!options.length) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        activeIndex = event.key === 'ArrowDown'
          ? (activeIndex + 1) % options.length
          : (activeIndex - 1 + options.length) % options.length;
        options.forEach((option, index) => option.classList.toggle('bg-emerald-50', index === activeIndex));
        searchInput.setAttribute('aria-activedescendant', options[activeIndex].id);
      } else if (event.key === 'Enter' && activeIndex >= 0) {
        event.preventDefault();
        window.location.assign(options[activeIndex].href);
      } else if (event.key === 'Escape') {
        closeResults();
      }
    });

    searchForm.addEventListener('submit', event => {
      if (!searchInput.value.trim()) {
        event.preventDefault();
        closeResults();
        searchInput.focus();
      }
    });

    document.addEventListener('click', event => {
      if (!searchForm.contains(event.target)) closeResults();
    });
  }

  const typewriters = document.querySelectorAll('.header-typewriter, .hero-typewriter');
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    typewriters.forEach(element => {
      const text = element.dataset.typewriter || element.textContent.trim();
      element.textContent = '';
      let index = 0;
      let deleting = false;
      const runTypewriter = () => {
        if (!deleting) {
          index += 1;
          element.textContent = text.slice(0, index);
          if (index === text.length) { deleting = true; window.setTimeout(runTypewriter, 1800); return; }
          window.setTimeout(runTypewriter, index < 8 ? 55 : 38);
        } else {
          index -= 1;
          element.textContent = text.slice(0, index);
          if (index === 0) { deleting = false; window.setTimeout(runTypewriter, 900); return; }
          window.setTimeout(runTypewriter, 24);
        }
      };
      window.setTimeout(runTypewriter, 180);
    });
  }

  const revealTargets = document.querySelectorAll('main > section, main article:not([data-carousel-item]), .infographic-card');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('motion-ready');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });
    revealTargets.forEach((element, index) => {
      element.classList.add('motion-reveal');
      element.style.setProperty('--reveal-delay', `${Math.min(index % 4, 3) * 55}ms`);
      observer.observe(element);
    });
  }

  const button = document.getElementById('menu-toggle');
  const nav = document.getElementById('public-nav');
  if (!button || !nav) return;

  const dropdowns = Array.from(nav.querySelectorAll('details.nav-dropdown'));
  const closeOtherDropdowns = activeDropdown => {
    dropdowns.forEach(dropdown => {
      if (dropdown !== activeDropdown) dropdown.open = false;
    });
  };

  let closeDropdownTimer;

  dropdowns.forEach(dropdown => {
    const summary = dropdown.querySelector('summary');
    const menu = dropdown.querySelector('.nav-dropdown-menu');

    summary.addEventListener('click', () => {
      window.setTimeout(() => {
        if (dropdown.open) closeOtherDropdowns(dropdown);
      }, 0);
    });

    dropdown.addEventListener('mouseenter', () => {
      if (window.matchMedia('(min-width: 768px)').matches) {
        window.clearTimeout(closeDropdownTimer);
        closeOtherDropdowns(dropdown);
        dropdown.open = true;
      }
    });

    dropdown.addEventListener('mouseleave', event => {
      if (window.matchMedia('(min-width: 768px)').matches) {
        const nextTarget = event.relatedTarget;
        if (nextTarget && (dropdown.contains(nextTarget) || menu?.contains(nextTarget))) return;
        window.clearTimeout(closeDropdownTimer);
        closeDropdownTimer = window.setTimeout(() => {
          dropdown.open = false;
        }, 120);
      }
    });

    menu?.addEventListener('mouseenter', () => {
      window.clearTimeout(closeDropdownTimer);
    });

    dropdown.addEventListener('toggle', () => {
      if (dropdown.open) closeOtherDropdowns(dropdown);
    });
  });

  const yearFilter = document.getElementById('public-document-year');
  const categoryFilter = document.getElementById('public-document-category');
  const documentSearch = document.getElementById('public-document-search');
  const documentPageSize = document.getElementById('public-document-page-size');
  const documentRows = Array.from(document.querySelectorAll('.public-document-row'));
  if (yearFilter && categoryFilter && documentSearch && documentRows.length) {
    const emptyMessage = document.getElementById('public-document-empty');
    const applyDocumentFilters = () => {
      const year = yearFilter.value;
      const category = categoryFilter.value;
      const search = documentSearch.value.trim().toLowerCase();
      const limit = Number(documentPageSize?.value || 10);
      let visibleCount = 0;
      documentRows.forEach(row => {
        const matches = (!year || row.dataset.year === year)
          && (!category || row.dataset.category === category)
          && (!search || row.dataset.search.includes(search));
        const visible = matches && visibleCount < limit;
        row.hidden = !visible;
        if (visible) visibleCount += 1;
      });
      emptyMessage?.classList.toggle('hidden', visibleCount > 0);
    };
    [yearFilter, categoryFilter, documentSearch, documentPageSize].forEach(control => {
      control?.addEventListener(control === documentSearch ? 'input' : 'change', applyDocumentFilters);
    });
    applyDocumentFilters();
  }

  document.addEventListener('click', event => {
    if (nav.contains(event.target)) return;
    dropdowns.forEach(dropdown => { dropdown.open = false; });
  });

  button.addEventListener('click', () => {
    const expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('hidden', expanded);
  });
});