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
  initSpotTheLie();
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
  document.querySelectorAll('.avatar img, .project-thumb img').forEach(function (img) {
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
   "Spot the Lie" mini game (about.html)
   Each .game-round is one case with three .game-option buttons; the made-up
   statement has the data-lie attribute. Statements are shuffled every time a
   case is shown, and the visitor's best score is remembered in localStorage.
   -------------------------------------------------------------------------- */
function initSpotTheLie() {
  const game = document.querySelector('.lie-game');
  if (!game) return;

  const rounds = Array.from(game.querySelectorAll('.game-round'));
  if (rounds.length === 0) return;

  const play = game.querySelector('.game-play');
  const caseNumber = game.querySelector('.game-case-number');
  const caseTotal = game.querySelector('.game-case-total');
  const scoreValue = game.querySelector('.game-score-value');
  const pipList = game.querySelector('.game-pips');
  const feedback = game.querySelector('.game-feedback');
  const nextButton = game.querySelector('.game-next');
  const result = game.querySelector('.game-result');
  const resultScore = game.querySelector('.game-result-score');
  const resultTitle = game.querySelector('.game-result-title');
  const resultText = game.querySelector('.game-result-text');
  const bestText = game.querySelector('.game-best');
  const againButton = game.querySelector('.game-again');

  const BEST_SCORE_KEY = 'spotTheLieBest';

  // Ranks by share of lies found, checked from the top down.
  const RANKS = [
    { min: 1, title: 'Master detective', text: 'You saw through every one of my stories. Nothing gets past you.' },
    { min: 0.6, title: 'Sharp detective', text: 'Hard to fool! Only a few of my stories slipped past you.' },
    { min: 0.3, title: 'Rookie detective', text: 'You caught some of my lies. Read the rest of this page for clues and try again.' },
    { min: 0, title: 'Case unsolved', text: 'I fooled you every time! Scroll up for clues and try again.' }
  ];

  let current = 0;
  let score = 0;
  let answered = false;

  // One progress pip per case.
  const pips = rounds.map(function () {
    const pip = document.createElement('li');
    pip.className = 'game-pip';
    pipList.appendChild(pip);
    return pip;
  });
  caseTotal.textContent = rounds.length;

  // Put a list's items in random order (Fisher-Yates shuffle).
  function shuffle(list) {
    const items = Array.from(list.children);
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = items[i];
      items[i] = items[j];
      items[j] = temp;
    }
    items.forEach(function (item) {
      list.appendChild(item);
    });
  }

  function optionsOf(round) {
    return round.querySelectorAll('.game-option');
  }

  function showRound(index) {
    current = index;
    answered = false;

    rounds.forEach(function (round, i) {
      round.hidden = i !== index;
    });

    const round = rounds[index];
    shuffle(round.querySelector('.game-options'));
    optionsOf(round).forEach(function (option) {
      option.classList.remove('is-picked', 'is-lie', 'is-true');
      option.removeAttribute('aria-disabled');
      const verdict = option.querySelector('.game-verdict');
      if (verdict) verdict.remove();
    });
    round.querySelector('.game-explain').hidden = true;

    pips.forEach(function (pip, i) {
      pip.classList.toggle('is-current', i === index);
    });
    caseNumber.textContent = index + 1;
    feedback.textContent = '';
    feedback.className = 'game-feedback';
    nextButton.hidden = true;
  }

  function answer(picked) {
    if (answered) return;
    answered = true;

    const round = rounds[current];
    const correct = picked.hasAttribute('data-lie');

    // Reveal every statement. aria-disabled (not disabled) keeps them
    // focusable, so screen-reader users can still read the "Lie"/"True" labels.
    optionsOf(round).forEach(function (option) {
      const isLie = option.hasAttribute('data-lie');
      option.classList.add(isLie ? 'is-lie' : 'is-true');
      option.setAttribute('aria-disabled', 'true');

      const verdict = document.createElement('span');
      verdict.className = 'game-verdict';
      verdict.textContent = isLie ? 'Lie' : 'True';
      option.appendChild(verdict);
    });
    picked.classList.add('is-picked');

    if (correct) score++;
    scoreValue.textContent = score;
    pips[current].classList.remove('is-current');
    pips[current].classList.add(correct ? 'is-correct' : 'is-wrong');

    feedback.textContent = correct
      ? 'Got it! That one was the lie.'
      : 'Not quite. That one is actually true.';
    feedback.classList.add(correct ? 'is-good' : 'is-bad');
    round.querySelector('.game-explain').hidden = false;

    const isLastRound = current === rounds.length - 1;
    nextButton.textContent = isLastRound ? 'See my result' : 'Next case';
    nextButton.hidden = false;
    nextButton.focus();
  }

  function showResult() {
    const ratio = score / rounds.length;
    const rank = RANKS.find(function (r) {
      return ratio >= r.min;
    });

    // Remember the best score; skip quietly if the browser blocks storage.
    let best = score;
    try {
      best = Math.max(score, Number(localStorage.getItem(BEST_SCORE_KEY)) || 0);
      localStorage.setItem(BEST_SCORE_KEY, String(best));
    } catch (error) {
      best = score;
    }

    resultScore.textContent = score + '/' + rounds.length;
    resultTitle.textContent = rank.title;
    resultText.textContent = rank.text;
    bestText.textContent = 'Your best: ' + Math.min(best, rounds.length) + '/' + rounds.length;

    play.hidden = true;
    result.hidden = false;
    resultTitle.focus();
  }

  function restart() {
    score = 0;
    scoreValue.textContent = 0;
    pips.forEach(function (pip) {
      pip.className = 'game-pip';
    });
    result.hidden = true;
    play.hidden = false;
    showRound(0);
    optionsOf(rounds[0])[0].focus();
  }

  game.addEventListener('click', function (event) {
    const option = event.target.closest('.game-option');
    if (option) answer(option);
  });

  nextButton.addEventListener('click', function () {
    if (current < rounds.length - 1) {
      showRound(current + 1);
      optionsOf(rounds[current])[0].focus();
    } else {
      showResult();
    }
  });

  againButton.addEventListener('click', restart);

  showRound(0);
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
