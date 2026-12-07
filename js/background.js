/* ==========================================================================
   Network background (index.html only)
   --------------------------------------------------------------------------
   Draws the Vanta NET effect (nodes joined by thin lines, like a circuit or
   a neural network) into the empty .net-layer boxes of the Home page:
   behind the welcome screen while it is open, then behind the profile
   header. The boxes are styled in css/pages/home.css.

   Rules (see CLAUDE.md):
   - three.js r134 and Vanta 0.5.24 are pinned and only loaded when the
     effect is allowed. The integrity hashes make the browser refuse a
     changed file.
   - Off for visitors who prefer reduced motion (also if they switch it on
     while the page is open).
   - Destroyed while the tab is hidden, started again when it comes back.
   - Switched off on slow devices: if the first ~3 seconds run below 40
     frames per second, it stops and stays off for the rest of the visit.
   - Never blocks clicks: the boxes have pointer-events: none, and Vanta's
     own mouse and touch tracking is turned off.
   - Colours come from the design tokens in css/tokens.css.
   Without the effect, the page keeps its plain off-white background.
   ========================================================================== */
(function () {
  const LIBRARIES = [
    {
      src: 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r134/three.min.js',
      integrity: 'sha384-9EQoUIJYrv09/oYhSxnw1VpLcfPw3BM9dE7+D/3wGUPeLLa7F9Z6OAoD+i/M6FK9'
    },
    {
      src: 'https://cdn.jsdelivr.net/npm/vanta@0.5.24/dist/vanta.net.min.js',
      integrity: 'sha384-L0sjdcIWJ156WmvbxIBHx79j1WrCqANCyw456nl/aPWSYiHNywEU2VIAcbSJeIiX'
    }
  ];

  const MIN_FPS = 40;        // below this the device counts as slow
  const TEST_TIME = 3000;    // ms of frames to measure
  const WARM_UP = 300;       // ms to skip first (setting up the 3D scene)
  const SLOW_KEY = 'netBackgroundOff';

  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const heroLayer = document.querySelector('[data-net="hero"]');
  const welcomeLayer = document.querySelector('[data-net="welcome"]');
  if (!heroLayer && !welcomeLayer) return;

  const effects = new Map(); // layer element -> running Vanta effect
  let librariesLoading = null;
  let welcomeClosing = false;
  let speedTested = false;
  let turnedOff = readTurnedOff();

  /* ---------- When may the effect run, and where? ---------- */

  function allowed() {
    return !turnedOff && !reducedMotion.matches && !document.hidden;
  }

  // Behind the welcome screen while it is open; during its fade-out the
  // profile header starts too, so the lines are already there underneath.
  function wantedLayers() {
    const welcomeOpen = root.classList.contains('welcome-open') && welcomeLayer;
    const layers = [];
    if (welcomeOpen) layers.push(welcomeLayer);
    if (!welcomeOpen || welcomeClosing) layers.push(heroLayer);
    return layers.filter(Boolean);
  }

  function update() {
    if (!allowed()) {
      stopAll();
      return;
    }
    loadLibraries().then(function () {
      if (!allowed() || !window.VANTA || !window.VANTA.NET) return;
      const wanted = wantedLayers();
      Array.from(effects.keys()).forEach(function (layer) {
        if (wanted.indexOf(layer) === -1) stop(layer);
      });
      wanted.forEach(start);
    }).catch(function () {
      // Offline or the CDN is blocked: keep the plain background.
    });
  }

  /* ---------- Loading three.js and Vanta (once) ---------- */

  function loadScript(library) {
    return new Promise(function (resolve, reject) {
      const script = document.createElement('script');
      script.src = library.src;
      script.integrity = library.integrity;
      script.crossOrigin = 'anonymous';
      script.referrerPolicy = 'no-referrer';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function loadLibraries() {
    if (!librariesLoading) {
      // Vanta needs three.js first.
      librariesLoading = loadScript(LIBRARIES[0]).then(function () {
        return loadScript(LIBRARIES[1]);
      });
    }
    return librariesLoading;
  }

  /* ---------- Starting and stopping ---------- */

  // Reads a "#rrggbb" colour token from css/tokens.css as a number for Vanta.
  function tokenColor(name) {
    const value = getComputedStyle(root).getPropertyValue(name).trim();
    return parseInt(value.replace('#', ''), 16);
  }

  function start(layer) {
    if (effects.has(layer)) return;
    let effect;
    try {
      effect = window.VANTA.NET({
        el: layer,
        THREE: window.THREE,
        mouseControls: false,
        touchControls: false,
        gyroControls: false,
        minHeight: 200,
        minWidth: 200,
        scale: 1,
        scaleMobile: 1,
        color: tokenColor('--color-net-line'),
        backgroundColor: tokenColor('--color-bg'),
        backgroundAlpha: 0,   // transparent: the page background shows through
        points: 9,
        maxDistance: 21,
        spacing: 17,
        showDots: true
      });
    } catch (error) {
      effect = null;
    }
    if (!effect || !effect.renderer) {
      // No WebGL: give up for this visit.
      if (effect) effect.destroy();
      turnOff();
      return;
    }
    effects.set(layer, effect);
    requestAnimationFrame(function () {
      layer.classList.add('is-on'); // fades the lines in
    });
    if (!speedTested) testSpeed();
  }

  function stop(layer) {
    const effect = effects.get(layer);
    if (!effect) return;
    effect.destroy();
    effects.delete(layer);
    layer.classList.remove('is-on');
  }

  function stopAll() {
    Array.from(effects.keys()).forEach(stop);
  }

  /* ---------- Slow device check ---------- */

  // Counts animation frames for TEST_TIME ms. If the tab is hidden or the
  // effect stops in the middle, the test runs again next time.
  function testSpeed() {
    speedTested = true;
    let frames = 0;
    let startTime = null;

    function tick(now) {
      if (document.hidden || effects.size === 0) {
        speedTested = false;
        return;
      }
      if (startTime === null) startTime = now;
      else frames++;
      const elapsed = now - startTime;
      if (elapsed < TEST_TIME) {
        requestAnimationFrame(tick);
        return;
      }
      const fps = (frames * 1000) / elapsed;
      if (fps < MIN_FPS) turnOff();
    }

    setTimeout(function () {
      requestAnimationFrame(tick);
    }, WARM_UP);
  }

  function readTurnedOff() {
    try {
      return sessionStorage.getItem(SLOW_KEY) === 'yes';
    } catch (error) {
      return false;
    }
  }

  function turnOff() {
    turnedOff = true;
    stopAll();
    try {
      sessionStorage.setItem(SLOW_KEY, 'yes');
    } catch (error) {
      // Storage blocked: it stays off until the page is reloaded.
    }
  }

  /* ---------- Events ---------- */

  document.addEventListener('visibilitychange', update);

  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener('change', update);
  } else if (reducedMotion.addListener) {
    reducedMotion.addListener(update); // older Safari
  }

  document.addEventListener('welcome:closing', function () {
    welcomeClosing = true;
    update();
  });

  document.addEventListener('welcome:closed', function () {
    welcomeClosing = false;
    update();
  });

  update();
})();
