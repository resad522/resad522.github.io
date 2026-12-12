/* ==========================================================================
   Projects page: bottom sheets and photo galleries (projects.html only)
   --------------------------------------------------------------------------
   Each project's details are a native <dialog class="sheet">. In current
   browsers the card's button opens it and the close button closes it with
   the HTML command attributes (commandfor + command), Esc closes it, and
   closedby="any" closes it on a click on the dimmed page. This file adds:
   - the same opening and closing for older browsers
   - closing by dragging the sheet down by its handle or title row
   - the page behind does not scroll while a sheet is open
   - focus goes back to the project card when the sheet closes
   - the photo gallery: previous/next buttons, and hiding a gallery that
     has no photos (or whose photos fail to load)
   - the YouTube player stops when the sheet closes (its src is reset) and
     is loaded again the next time the sheet opens
   The slide-up animation itself is CSS (css/pages/projects.css).
   ========================================================================== */
(function () {
  const sheets = document.querySelectorAll('dialog.sheet');
  if (sheets.length === 0) return;

  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const DRAG_CLOSE = 0.25;   // close after dragging down a quarter of the sheet...
  const DRAG_FLICK = 0.6;    // ...or after a quick flick (px per ms)
  let opener = null;         // the card button that opened the sheet

  /* ---------- Opening and closing ---------- */

  function open(sheet) {
    if (!sheet.open && typeof sheet.showModal === 'function') sheet.showModal();
  }

  // Older browsers without the command attributes.
  if (!('command' in HTMLButtonElement.prototype)) {
    document.addEventListener('click', function (event) {
      const button = event.target.closest('button[commandfor]');
      if (!button) return;
      const sheet = document.getElementById(button.getAttribute('commandfor'));
      if (!sheet || !sheet.classList.contains('sheet')) return;
      const command = button.getAttribute('command');
      if (command === 'show-modal') open(sheet);
      if (command === 'close') sheet.close();
    });
  }

  // Remember which card opened the sheet, to return focus to it.
  document.addEventListener('click', function (event) {
    const button = event.target.closest('.project-open');
    if (button) opener = button;
  }, true);

  function lockPage() {
    const anyOpen = Array.prototype.some.call(sheets, function (sheet) { return sheet.open; });
    root.classList.toggle('sheet-open', anyOpen);
  }

  sheets.forEach(function (sheet) {
    // The "open" attribute changes however the sheet is opened or closed.
    new MutationObserver(function () {
      lockPage();
      if (sheet.open) {
        const body = sheet.querySelector('.sheet-body');
        if (body) body.scrollTop = 0;
        startVideos(sheet);
        sheet.querySelectorAll('.gallery').forEach(refreshGallery);
      }
    }).observe(sheet, { attributes: true, attributeFilter: ['open'] });

    sheet.addEventListener('close', function () {
      stopVideos(sheet);
      sheet.style.transform = '';
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
      opener = null;
    });

    // A click on the dimmed page closes the sheet in browsers without
    // closedby="any". Clicks on the backdrop land on the <dialog> itself.
    if (!('closedBy' in sheet)) {
      sheet.addEventListener('click', function (event) {
        if (event.target !== sheet) return;
        const box = sheet.getBoundingClientRect();
        const inside = event.clientX >= box.left && event.clientX <= box.right &&
          event.clientY >= box.top && event.clientY <= box.bottom;
        if (!inside) sheet.close();
      });
    }

    initDrag(sheet);
  });

  /* ---------- Video ---------- */

  // Pointing the player at an empty page stops the video at once, also
  // while the sheet is still sliding away. The real address is kept in
  // data-src and put back when the sheet opens again.
  function stopVideos(sheet) {
    sheet.querySelectorAll('.video-frame iframe').forEach(function (frame) {
      if (!frame.dataset.src) frame.dataset.src = frame.getAttribute('src');
      frame.setAttribute('src', 'about:blank');
    });
  }

  function startVideos(sheet) {
    sheet.querySelectorAll('.video-frame iframe').forEach(function (frame) {
      if (frame.dataset.src && frame.getAttribute('src') !== frame.dataset.src) {
        frame.setAttribute('src', frame.dataset.src);
      }
    });
  }

  /* ---------- Dragging the sheet down ---------- */

  function initDrag(sheet) {
    const head = sheet.querySelector('.sheet-head');
    if (!head) return;
    let startY = 0;
    let lastY = 0;
    let lastTime = 0;
    let speed = 0;
    let dragging = false;

    function offset(y) {
      const down = y - startY;
      return down > 0 ? down : down / 4; // a little resistance upwards
    }

    head.addEventListener('pointerdown', function (event) {
      if (event.button !== 0 || event.target.closest('button, a')) return;
      dragging = true;
      startY = lastY = event.clientY;
      lastTime = event.timeStamp;
      speed = 0;
      head.setPointerCapture(event.pointerId);
      sheet.classList.add('is-dragging');
    });

    head.addEventListener('pointermove', function (event) {
      if (!dragging) return;
      const time = event.timeStamp - lastTime;
      if (time > 0) speed = (event.clientY - lastY) / time;
      lastY = event.clientY;
      lastTime = event.timeStamp;
      sheet.style.transform = 'translateY(' + offset(event.clientY) + 'px)';
    });

    function end(event) {
      if (!dragging) return;
      dragging = false;
      const moved = offset(event.clientY);
      // Removing the class turns the transition back on, so the sheet
      // slides from where it was let go: back up, or down and away.
      sheet.classList.remove('is-dragging');
      sheet.style.transform = '';
      if (moved > sheet.offsetHeight * DRAG_CLOSE || (moved > 20 && speed > DRAG_FLICK)) {
        sheet.close();
      }
    }

    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);
  }

  /* ---------- Photo gallery ---------- */

  function refreshGallery(gallery) {
    const track = gallery.querySelector('.gallery-track');
    const slides = track.querySelectorAll('.gallery-slide');
    gallery.hidden = slides.length === 0;
    const several = slides.length > 1;
    gallery.querySelectorAll('.gallery-button').forEach(function (button) {
      button.hidden = !several;
    });
    updateButtons(gallery);
  }

  function updateButtons(gallery) {
    const track = gallery.querySelector('.gallery-track');
    const end = track.scrollWidth - track.clientWidth;
    gallery.querySelector('.gallery-prev').disabled = track.scrollLeft <= 1;
    gallery.querySelector('.gallery-next').disabled = track.scrollLeft >= end - 1;
  }

  // Scrolls by about one photo; scroll snapping lines the next one up.
  function step(gallery, direction) {
    const track = gallery.querySelector('.gallery-track');
    const slide = track.querySelector('.gallery-slide');
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const distance = slide ? slide.offsetWidth + gap : track.clientWidth * 0.8;
    track.scrollBy({
      left: direction * Math.min(distance, track.clientWidth),
      behavior: reducedMotion.matches ? 'auto' : 'smooth'
    });
  }

  document.querySelectorAll('.gallery').forEach(function (gallery) {
    const track = gallery.querySelector('.gallery-track');

    // A photo that cannot be loaded is removed, not shown as a broken image.
    track.querySelectorAll('img').forEach(function (img) {
      function drop() {
        const slide = img.closest('.gallery-slide');
        if (slide) slide.remove();
        refreshGallery(gallery);
      }
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) drop();
      else img.addEventListener('error', drop);
      img.addEventListener('load', function () { updateButtons(gallery); });
    });

    gallery.querySelector('.gallery-prev').addEventListener('click', function () { step(gallery, -1); });
    gallery.querySelector('.gallery-next').addEventListener('click', function () { step(gallery, 1); });
    track.addEventListener('scroll', function () { updateButtons(gallery); }, { passive: true });
    refreshGallery(gallery);
  });
})();
