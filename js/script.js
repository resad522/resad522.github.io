/* ==========================================================================
   SITE 1101 Portfolio: shared script for every page
   --------------------------------------------------------------------------
   Loaded in the <head> of each page so the line below runs before anything
   is drawn. Everything else waits for the HTML to finish loading.
   ========================================================================== */

// Tell the CSS that JavaScript is available. JS-only features (the collapsible
// mobile menu, scroll animations) are styled under ".js", so
// the site still works, with everything visible, if JavaScript is turned off.
document.documentElement.classList.add('js');

document.addEventListener('DOMContentLoaded', function () {
  initMobileNav();
  initImageFallbacks();
  initScrollReveal();
  setFooterYear();
});

/* --------------------------------------------------------------------------
   Mobile navigation: the hamburger button opens and closes the menu
   -------------------------------------------------------------------------- */
function initMobileNav() {
  const toggle = document.querySelector('.nav-toggle');
  const menu = document.getElementById('nav-menu');
  if (!toggle || !menu) return;

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.classList.toggle('is-open', open);
  }

  toggle.addEventListener('click', function () {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  // Close after choosing a link.
  menu.addEventListener('click', function (event) {
    if (event.target.closest('a')) setOpen(false);
  });

  // Close when clicking anywhere outside the navigation.
  document.addEventListener('click', function (event) {
    if (!event.target.closest('.nav')) setOpen(false);
  });

  // Close with the Escape key and return focus to the button.
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && menu.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  // Reset if the window is widened to the desktop layout.
  const desktop = window.matchMedia('(min-width: 768px)');
  desktop.addEventListener('change', function (event) {
    if (event.matches) setOpen(false);
  });
}

/* --------------------------------------------------------------------------
   Missing images: if the profile photo or a project image can't be loaded,
   remove it so the coloured background shows instead of a broken-image icon.
   -------------------------------------------------------------------------- */
function initImageFallbacks() {
  document.querySelectorAll('.avatar img, .project-cover img').forEach(function (img) {
    function removeImage() {
      img.remove();
    }

    // The image may already have failed before this code ran.
    if (img.complete && img.naturalWidth === 0) {
      removeImage();
    } else {
      img.addEventListener('error', removeImage);
    }
  });
}

/* --------------------------------------------------------------------------
   Scroll reveal: fade in elements with the class "reveal"
   -------------------------------------------------------------------------- */
function initScrollReveal() {
  const items = document.querySelectorAll('.reveal');
  if (items.length === 0) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Show everything at once if the visitor prefers less motion or the
  // browser is too old to support IntersectionObserver.
  if (reduceMotion || !('IntersectionObserver' in window)) {
    items.forEach(function (item) {
      item.classList.add('is-visible');
    });
    return;
  }

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

  items.forEach(function (item) {
    observer.observe(item);
  });
}

/* --------------------------------------------------------------------------
   Footer: keep the copyright year current
   -------------------------------------------------------------------------- */
function setFooterYear() {
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
}
