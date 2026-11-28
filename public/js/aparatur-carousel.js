document.addEventListener('DOMContentLoaded', () => {
  const carousel = window.jQuery?.('.aparatur-carousel');
  if (!carousel?.length || typeof carousel.owlCarousel !== 'function') return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canLoop = carousel.children().length > 2;

  carousel.on('initialized.owl.carousel refreshed.owl.carousel', () => {
    carousel.find('.owl-prev').attr('aria-label', 'Aparatur sebelumnya');
    carousel.find('.owl-next').attr('aria-label', 'Aparatur berikutnya');
  });

  carousel.owlCarousel({
    items: 5,
    loop: canLoop,
    center: true,
    margin: 18,
    nav: true,
    dots: false,
    autoplay: canLoop && !reducedMotion,
    autoplayTimeout: 3400,
    autoplaySpeed: 900,
    smartSpeed: 900,
    navSpeed: 650,
    autoplayHoverPause: true,
    touchDrag: true,
    mouseDrag: true,
    navText: ['<span aria-hidden="true">‹</span>', '<span aria-hidden="true">›</span>'],
    responsive: {
      0: { items: 1, stagePadding: 48 },
      520: { items: 2, stagePadding: 42 },
      760: { items: 3, stagePadding: 48 },
      1100: { items: 5, stagePadding: 0 }
    }
  });
});
