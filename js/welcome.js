/* ==========================================================================
   Welcome overlay (index.html only)
   --------------------------------------------------------------------------
   Covers the Home page the first time it opens in a browser session and
   offers two choices: "Play my story" (a link to story.html) and "Enter
   website" (closes the overlay with a fade). Escape also closes it.

   This file is loaded in the <head>, so the line that adds "welcome-open"
   to <html> runs before anything is drawn and the Home page never flashes
   first. sessionStorage remembers that the overlay was shown, so it does
   not come back when the visitor clicks Home in the menu. Without
   JavaScript the overlay stays hidden (see section 8 of css/components.css).

   Two events tell js/background.js where to draw the network lines:
   "welcome:closing" when the fade-out starts and "welcome:closed" when the
   overlay is gone.
   ========================================================================== */
(function () {
  const STORAGE_KEY = 'welcomeShown';
  const FADE_TIME = 450; // ms, matches the .welcome transition in components.css
  const root = document.documentElement;

  // Returns true if the overlay was already shown in this session, and
  // remembers that it is being shown now.
  function shownBefore() {
    try {
      if (sessionStorage.getItem(STORAGE_KEY)) return true;
      sessionStorage.setItem(STORAGE_KEY, 'yes');
    } catch (error) {
      // Storage is blocked (strict privacy settings): show the overlay anyway.
    }
    return false;
  }

  if (shownBefore()) return;
  root.classList.add('welcome-open');

  document.addEventListener('DOMContentLoaded', function () {
    const overlay = document.querySelector('.welcome');
    if (!overlay) {
      root.classList.remove('welcome-open');
      return;
    }

    const enterButton = overlay.querySelector('.welcome-enter');
    const focusable = Array.from(overlay.querySelectorAll('a[href], button'));

    // Everything else on the page can't be clicked or reached with Tab
    // while the overlay is open.
    const pageParts = Array.from(document.body.children).filter(function (element) {
      return element !== overlay && element.tagName !== 'SCRIPT';
    });
    pageParts.forEach(function (element) {
      element.setAttribute('inert', '');
    });

    // Focus the dialog itself; the first Tab then reaches "Play my story".
    overlay.focus({ preventScroll: true });

    let closing = false;

    function close() {
      if (closing) return;
      closing = true;
      document.removeEventListener('keydown', onKeydown);
      overlay.classList.add('is-closing'); // starts the fade-out
      document.dispatchEvent(new CustomEvent('welcome:closing'));

      let finished = false;
      function finish() {
        if (finished) return;
        finished = true;
        root.classList.remove('welcome-open');
        overlay.hidden = true;
        pageParts.forEach(function (element) {
          element.removeAttribute('inert');
        });
        // Keyboard users continue from the top of the Home page.
        if (overlay.contains(document.activeElement)) document.activeElement.blur();
        document.dispatchEvent(new CustomEvent('welcome:closed'));
      }

      overlay.addEventListener('transitionend', function (event) {
        if (event.target === overlay && event.propertyName === 'opacity') finish();
      });
      setTimeout(finish, FADE_TIME + 100); // in case transitionend never fires
    }

    function onKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }

      // Keep Tab inside the overlay (for browsers without "inert").
      if (event.key === 'Tab' && focusable.length > 0) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || active === overlay)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    enterButton.addEventListener('click', close);
    document.addEventListener('keydown', onKeydown);
  });
})();
