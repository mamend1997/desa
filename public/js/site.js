document.addEventListener('DOMContentLoaded', () => {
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
    if (lightboxCaption) lightboxCaption.textContent = photo.dataset.galleryCaption || '';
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