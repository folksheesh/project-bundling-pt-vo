(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Sticky header shrink + hide on scroll down, reveal on scroll up */
  var header = document.querySelector('.site-header');
  if (header) {
    var lastScrollY = window.scrollY;
    var scrollDelta = 8;
    var revealZone = 80;
    var onScroll = function () {
      var currentY = window.scrollY;
      header.classList.toggle('scrolled', currentY > 60);

      if (!document.body.classList.contains('mobile-nav-open')) {
        if (currentY <= revealZone) {
          header.classList.remove('nav-hidden');
        } else if (currentY > lastScrollY + scrollDelta) {
          header.classList.add('nav-hidden');
        } else if (currentY < lastScrollY - scrollDelta) {
          header.classList.remove('nav-hidden');
        }
      }
      lastScrollY = currentY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* Mobile nav toggle */
  var navToggle = document.querySelector('.nav-toggle');
  var headerNav = document.querySelector('.header-nav');
  if (navToggle && headerNav) {
    var closeMobileNav = function () {
      headerNav.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('mobile-nav-open');
    };
    navToggle.addEventListener('click', function () {
      var isOpen = headerNav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      document.body.classList.toggle('mobile-nav-open', isOpen);
    });
    headerNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMobileNav);
    });
    document.addEventListener('click', function (e) {
      if (headerNav.classList.contains('open') && !headerNav.contains(e.target) && !navToggle.contains(e.target)) {
        closeMobileNav();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMobileNav();
    });
  }

  /* Scroll reveal */
  var revealEls = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    var staggerCounters = new Map();
    revealEls.forEach(function (el) {
      var parent = el.parentElement;
      var count = staggerCounters.get(parent) || 0;
      if (el.classList.contains('reveal-stagger')) {
        el.style.setProperty('--stagger-i', count % 6);
        staggerCounters.set(parent, count + 1);
      }
      io.observe(el);
    });
  }

  /* Count-up stats */
  var counters = document.querySelectorAll('[data-counter]');
  if (counters.length) {
    var animateCounter = function (el) {
      var target = parseFloat(el.getAttribute('data-counter'));
      var suffix = el.getAttribute('data-suffix') || '';
      var decimals = (el.getAttribute('data-counter').split('.')[1] || '').length;
      if (reduceMotion) {
        el.textContent = target.toFixed(decimals) + suffix;
        return;
      }
      var duration = 1200;
      var start = null;
      var step = function (ts) {
        if (start === null) start = ts;
        var progress = Math.min((ts - start) / duration, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        var val = target * eased;
        el.textContent = val.toFixed(decimals) + suffix;
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    var counterIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          counterIo.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { counterIo.observe(el); });
  }

  /* FAQ accordion (single-open) */
  var faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(function (item) {
    var q = item.querySelector('.faq-q');
    q.addEventListener('click', function () {
      var isOpen = item.classList.contains('open');
      faqItems.forEach(function (i) { i.classList.remove('open'); i.querySelector('.faq-q').setAttribute('aria-expanded', 'false'); });
      if (!isOpen) {
        item.classList.add('open');
        q.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* Announcement bar dismiss */
  var announceClose = document.querySelector('[data-announce-close]');
  if (announceClose) {
    announceClose.addEventListener('click', function () {
      var bar = document.querySelector('.announce-bar');
      if (bar) bar.remove();
    });
  }

  /* Button loading state affordance */
  document.querySelectorAll('.btn, .mobile-cta-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      btn.classList.add('is-loading');
      setTimeout(function () { btn.classList.remove('is-loading'); }, 900);
    });
  });

  /* Privacy / Terms modals */
  function closeModals() {
    document.querySelectorAll('.modal-backdrop').forEach(function (m) { m.hidden = true; });
    document.body.style.overflow = '';
  }
  document.querySelectorAll('[data-modal-open]').forEach(function (trigger) {
    trigger.addEventListener('click', function (e) {
      e.preventDefault();
      var modal = document.querySelector('[data-modal="' + trigger.getAttribute('data-modal-open') + '"]');
      if (modal) { modal.hidden = false; document.body.style.overflow = 'hidden'; }
    });
  });
  document.querySelectorAll('[data-modal-close]').forEach(function (btn) {
    btn.addEventListener('click', closeModals);
  });
  document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeModals(); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModals(); });

  /* VO photo carousel */
  var carousel = document.querySelector('[data-carousel]');
  if (carousel) {
    var track = carousel.querySelector('[data-carousel-track]');
    var slides = Array.prototype.slice.call(track.children);
    var prevBtn = carousel.querySelector('[data-carousel-prev]');
    var nextBtn = carousel.querySelector('[data-carousel-next]');
    var dots = Array.prototype.slice.call(carousel.querySelectorAll('[data-carousel-dots] button'));
    var current = 0;
    var autoplayTimer = null;
    var isSyncingFromClick = false;

    var updateDots = function () {
      dots.forEach(function (dot, i) { dot.classList.toggle('active', i === current); });
      slides.forEach(function (slide, i) { slide.classList.toggle('is-active', i === current); });
    };
    var goTo = function (index) {
      current = (index + slides.length) % slides.length;
      isSyncingFromClick = true;
      var target = slides[current];
      var centeredLeft = target.offsetLeft - (track.clientWidth - target.offsetWidth) / 2;
      track.scrollTo({ left: centeredLeft, behavior: reduceMotion ? 'auto' : 'smooth' });
      updateDots();
      setTimeout(function () { isSyncingFromClick = false; }, 500);
    };
    var stopAutoplay = function () { if (autoplayTimer) clearInterval(autoplayTimer); };
    var startAutoplay = function () {
      if (reduceMotion) return;
      stopAutoplay();
      autoplayTimer = setInterval(function () { goTo(current + 1); }, 4000);
    };

    if (prevBtn) prevBtn.addEventListener('click', function () { goTo(current - 1); startAutoplay(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { goTo(current + 1); startAutoplay(); });
    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () { goTo(i); startAutoplay(); });
    });

    var scrollTimeout;
    track.addEventListener('scroll', function () {
      if (isSyncingFromClick) return;
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(function () {
        var closest = 0, closestDist = Infinity;
        slides.forEach(function (slide, i) {
          var slideCenteredLeft = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
          var dist = Math.abs(slideCenteredLeft - track.scrollLeft);
          if (dist < closestDist) { closestDist = dist; closest = i; }
        });
        current = closest;
        updateDots();
      }, 100);
    }, { passive: true });

    carousel.addEventListener('mouseenter', stopAutoplay);
    carousel.addEventListener('mouseleave', startAutoplay);
    carousel.addEventListener('touchstart', stopAutoplay, { passive: true });

    updateDots();
    startAutoplay();

    /* Click-to-zoom lightbox */
    var lightbox = document.querySelector('[data-lightbox]');
    if (lightbox) {
      var lightboxImg = lightbox.querySelector('[data-lightbox-img]');
      var lightboxClose = lightbox.querySelector('[data-lightbox-close]');
      var lightboxPrev = lightbox.querySelector('[data-lightbox-prev]');
      var lightboxNext = lightbox.querySelector('[data-lightbox-next]');
      var lightboxIndex = 0;

      var showLightboxAt = function (index) {
        lightboxIndex = (index + slides.length) % slides.length;
        var img = slides[lightboxIndex].querySelector('img');
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
      };
      var openLightbox = function (index) {
        showLightboxAt(index);
        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
        stopAutoplay();
      };
      var closeLightbox = function () {
        lightbox.hidden = true;
        document.body.style.overflow = '';
        startAutoplay();
      };

      slides.forEach(function (slide, i) {
        var startX = 0, startY = 0, moved = false;
        slide.addEventListener('pointerdown', function (e) { startX = e.clientX; startY = e.clientY; moved = false; });
        slide.addEventListener('pointermove', function (e) {
          if (Math.abs(e.clientX - startX) > 6 || Math.abs(e.clientY - startY) > 6) moved = true;
        });
        slide.addEventListener('click', function () {
          if (moved) return;
          openLightbox(i);
        });
      });

      if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
      if (lightboxPrev) lightboxPrev.addEventListener('click', function () { showLightboxAt(lightboxIndex - 1); });
      if (lightboxNext) lightboxNext.addEventListener('click', function () { showLightboxAt(lightboxIndex + 1); });
      lightboxImg.addEventListener('click', closeLightbox);
      lightbox.addEventListener('click', function (e) { if (e.target === lightbox) closeLightbox(); });
      document.addEventListener('keydown', function (e) {
        if (lightbox.hidden) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') showLightboxAt(lightboxIndex - 1);
        if (e.key === 'ArrowRight') showLightboxAt(lightboxIndex + 1);
      });
    }
  }

  /* Cookie consent banner */
  var cookieBanner = document.querySelector('[data-cookie-banner]');
  if (cookieBanner) {
    if (!localStorage.getItem('cookieConsent')) { cookieBanner.hidden = false; }
    var acceptBtn = cookieBanner.querySelector('[data-cookie-accept]');
    if (acceptBtn) {
      acceptBtn.addEventListener('click', function () {
        localStorage.setItem('cookieConsent', '1');
        cookieBanner.hidden = true;
      });
    }
  }
})();
