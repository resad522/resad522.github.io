/* ==========================================================================
   "Build my PC" mini game (about.html only)
   --------------------------------------------------------------------------
   Install five parts on a motherboard. Three ways to play:
   - Drag a part onto its slot (mouse, pen or finger).
   - Tap or click a part, then tap or click its slot.
   - Keyboard: Tab to a part, Enter/Space to pick it up, Tab to a slot,
     Enter/Space to install it. Escape cancels.
   A part fits only the slot with the same name: data-part="cpu" goes into
   data-slot="cpu". Installing a part shows the info card from
   <template id="pc-card-cpu"> (and so on) in about.html.
   ========================================================================== */
(function () {
  const game = document.querySelector('.pc-game');
  if (!game) return;

  const board = game.querySelector('.pc-board');
  const parts = Array.from(game.querySelectorAll('.pc-part'));
  const slots = Array.from(game.querySelectorAll('.pc-slot'));
  const cards = game.querySelector('.pc-cards');
  const cardsEmpty = game.querySelector('.pc-cards-empty');
  const trayEmpty = game.querySelector('.pc-tray-empty');
  const countText = game.querySelector('.pc-count');
  const totalText = game.querySelector('.pc-total');
  const status = game.querySelector('.pc-status');
  const showAllButton = game.querySelector('.pc-show-all');
  const restartButtons = game.querySelectorAll('.pc-restart');
  const screen = game.querySelector('.pc-screen');
  const bootScreen = game.querySelector('.pc-boot');
  const readyScreen = game.querySelector('.pc-ready');
  const readyTitle = game.querySelector('.pc-ready-title');

  const BOOT_TIME = 1900;      // ms, matches the boot animation in style.css
  const DRAG_DISTANCE = 6;     // px the pointer must move before a press becomes a drag
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Cards are shown in the same order as the parts list.
  const cardOrder = parts.map(function (part) { return part.dataset.part; });

  let selected = null;         // part picked up by tap, click or keyboard
  let drag = null;             // current drag: { part, startX, startY, active, ghost, over }
  let ignoreClick = false;     // the click that follows a drag is not a "select"
  let dragCancelled = false;   // Escape was pressed during a drag; ignore the release
  let bootTimer = null;

  totalText.textContent = parts.length;

  /* ---------- Small helpers ---------- */

  function partName(part) {
    return part.querySelector('.pc-part-name').textContent;
  }

  function slotName(slot) {
    return slot.querySelector('.pc-slot-label').textContent;
  }

  function isFilled(slot) {
    return slot.classList.contains('is-filled');
  }

  function installedCount() {
    return slots.filter(isFilled).length;
  }

  function cardTemplate(id) {
    return document.getElementById('pc-card-' + id);
  }

  function say(message) {
    status.textContent = message;
  }

  /* ---------- Picking up a part (tap, click, keyboard) ---------- */

  function select(part) {
    if (selected === part) {
      deselect();
      say('');
      return;
    }
    deselect();
    selected = part;
    part.setAttribute('aria-pressed', 'true');
    board.classList.add('is-selecting');
    say(partName(part) + ' picked up. Now choose its slot on the motherboard.');
  }

  function deselect() {
    if (selected) selected.setAttribute('aria-pressed', 'false');
    selected = null;
    if (!drag || !drag.active) board.classList.remove('is-selecting');
  }

  /* ---------- Installing ---------- */

  function shake(slot) {
    slot.classList.remove('is-wrong');
    void slot.offsetWidth; // restart the animation if it is already running
    slot.classList.add('is-wrong');
    slot.addEventListener('animationend', function () {
      slot.classList.remove('is-wrong');
    }, { once: true });
  }

  // Returns true if the part was installed.
  function tryInstall(part, slot) {
    if (isFilled(slot)) {
      say('The ' + slotName(slot) + ' already has its part.');
      return false;
    }
    if (slot.dataset.slot !== part.dataset.part) {
      shake(slot);
      say('The ' + partName(part) + ' does not fit in the ' + slotName(slot) + '. Try another slot.');
      return false;
    }
    install(part, slot);
    const template = cardTemplate(part.dataset.part);
    const topic = template ? template.content.querySelector('h4').textContent : '';
    say(partName(part) + ' installed. ' + (topic ? topic + ' unlocked.' : ''));
    if (installedCount() === slots.length) startBoot();
    return true;
  }

  function install(part, slot) {
    slot.classList.add('is-filled');
    slot.setAttribute('aria-disabled', 'true');
    slot.querySelector('.pc-slot-part').replaceChildren(part.querySelector('.pc-icon').cloneNode(true));
    slot.querySelector('.pc-slot-state').textContent = ', ' + partName(part) + ' installed';
    part.hidden = true;
    if (selected === part) deselect();
    addCard(part.dataset.part);
    updateCounts();
  }

  function addCard(id) {
    const template = cardTemplate(id);
    if (!template) return;
    const card = template.content.firstElementChild.cloneNode(true);
    const position = cardOrder.indexOf(id);
    const before = Array.from(cards.children).find(function (other) {
      return cardOrder.indexOf(other.dataset.part) > position;
    });
    cards.insertBefore(card, before || null);
  }

  function updateCounts() {
    const count = installedCount();
    countText.textContent = count;
    cardsEmpty.hidden = count > 0;
    trayEmpty.hidden = count < parts.length;
    showAllButton.disabled = count === parts.length;
  }

  // After installing with tap or keyboard, move on to the next part.
  function focusNextPart() {
    const next = parts.find(function (part) { return !part.hidden; });
    if (next) next.focus({ preventScroll: true });
  }

  /* ---------- Boot and end screen ---------- */

  function startBoot() {
    const instant = reduceMotion.matches;
    deselect();
    say('All parts installed. Starting up.');
    board.classList.add('is-on');
    screen.hidden = false;
    readyScreen.hidden = true;
    bootScreen.hidden = instant;
    screen.classList.add('is-booting');
    bootTimer = setTimeout(showReady, instant ? 0 : BOOT_TIME);
  }

  function showReady() {
    bootScreen.hidden = true;
    readyScreen.hidden = false;
    say('Rashad.exe is ready.');
    readyTitle.focus();
  }

  /* ---------- Show all and Restart ---------- */

  function showAll() {
    cancelDrag();
    deselect();
    parts.forEach(function (part) {
      if (part.hidden) return;
      const slot = slots.find(function (s) { return s.dataset.slot === part.dataset.part; });
      if (slot) install(part, slot);
    });
    say('All parts installed. Every info card is shown below.');
    restartButtons[0].focus();
  }

  function restart() {
    const focusWasOnScreen = screen.contains(document.activeElement);
    clearTimeout(bootTimer);
    cancelDrag();
    deselect();

    slots.forEach(function (slot) {
      slot.classList.remove('is-filled', 'is-wrong', 'is-over');
      slot.removeAttribute('aria-disabled');
      slot.querySelector('.pc-slot-part').replaceChildren();
      slot.querySelector('.pc-slot-state').textContent = ', empty';
    });
    parts.forEach(function (part) {
      part.hidden = false;
      part.setAttribute('aria-pressed', 'false');
    });
    cards.replaceChildren();
    screen.hidden = true;
    screen.classList.remove('is-booting');
    board.classList.remove('is-on');
    updateCounts();
    say('The board is empty again.');

    if (focusWasOnScreen) parts[0].focus();
  }

  /* ---------- Dragging (pointer events: mouse, pen and touch) ---------- */

  function slotAt(x, y) {
    const element = document.elementFromPoint(x, y);
    const slot = element ? element.closest('.pc-slot') : null;
    return slot && board.contains(slot) ? slot : null;
  }

  function startDrag() {
    deselect();
    drag.active = true;
    drag.part.classList.add('is-dragging');
    board.classList.add('is-selecting');

    const ghost = document.createElement('div');
    ghost.className = 'pc-ghost';
    ghost.dataset.part = drag.part.dataset.part;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.append(drag.part.querySelector('.pc-icon').cloneNode(true), partName(drag.part));
    document.body.append(ghost);
    drag.ghost = ghost;
  }

  function moveGhost(x, y) {
    drag.ghost.style.setProperty('--x', x + 'px');
    drag.ghost.style.setProperty('--y', y + 'px');
  }

  function setOver(slot) {
    if (drag.over === slot) return;
    if (drag.over) drag.over.classList.remove('is-over');
    drag.over = slot;
    if (slot) slot.classList.add('is-over');
  }

  function cancelDrag() {
    if (!drag) return;
    if (drag.active) {
      setOver(null);
      drag.ghost.remove();
      drag.part.classList.remove('is-dragging');
      board.classList.remove('is-selecting');
    }
    drag = null;
  }

  parts.forEach(function (part) {
    part.addEventListener('pointerdown', function (event) {
      if (event.button !== 0 || part.hidden) return;
      dragCancelled = false;
      drag = { part: part, startX: event.clientX, startY: event.clientY, active: false, ghost: null, over: null };
      part.setPointerCapture(event.pointerId);
    });

    part.addEventListener('pointermove', function (event) {
      if (!drag || drag.part !== part) return;
      if (!drag.active) {
        const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
        if (distance < DRAG_DISTANCE) return;
        startDrag();
      }
      moveGhost(event.clientX, event.clientY);
      setOver(slotAt(event.clientX, event.clientY));
    });

    part.addEventListener('pointerup', function (event) {
      if (dragCancelled) {
        dragCancelled = false;
        ignoreClick = true;
        setTimeout(function () { ignoreClick = false; }, 0);
        return;
      }
      if (!drag || drag.part !== part) return;
      if (!drag.active) {
        drag = null; // a short press: the click handler below picks the part up
        return;
      }
      const slot = slotAt(event.clientX, event.clientY);
      cancelDrag();
      ignoreClick = true;
      setTimeout(function () { ignoreClick = false; }, 0);
      if (slot) {
        tryInstall(part, slot);
      } else {
        say('Drop the ' + partName(part) + ' on a slot on the motherboard.');
      }
    });

    part.addEventListener('pointercancel', cancelDrag);

    // Tap, click, Enter or Space: pick the part up (or put it down again).
    part.addEventListener('click', function () {
      if (ignoreClick) return;
      select(part);
    });
  });

  /* ---------- Choosing a slot (tap, click, keyboard) ---------- */

  slots.forEach(function (slot) {
    slot.addEventListener('click', function () {
      if (isFilled(slot)) {
        say('The ' + slotName(slot) + ' already has its part.');
        return;
      }
      if (!selected) {
        say('Pick a part first, then choose its slot.');
        return;
      }
      if (tryInstall(selected, slot) && installedCount() < slots.length) focusNextPart();
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (drag && drag.active) {
      cancelDrag();
      dragCancelled = true;
      say('');
    } else if (selected) {
      const part = selected;
      deselect();
      say('Put the ' + partName(part) + ' back.');
      part.focus();
    }
  });

  showAllButton.addEventListener('click', showAll);
  restartButtons.forEach(function (button) {
    button.addEventListener('click', restart);
  });

  updateCounts();
})();
