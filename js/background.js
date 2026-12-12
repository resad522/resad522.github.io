/* ==========================================================================
   Network background (every page)
   --------------------------------------------------------------------------
   Draws the Vanta NET effect (nodes joined by thin lines, like a circuit or
   a neural network) into the empty .net-layer boxes of a page. Each box says
   where it is with data-net:
   - "page"    About, Projects, My Story: one layer the size of the window,
               fixed behind the content (styled in components.css, section 10)
   - "welcome" Home: behind the welcome screen while it is open
   - "hero"    Home: behind the profile header once the welcome screen closes
   Every page includes this file the same way:
     <script src="js/background.js" defer></script>

   Rules (see CLAUDE.md):
   - three.js r134 and Vanta 0.5.24 are pinned and only loaded when the
     effect is allowed. The integrity hashes make the browser refuse a
     changed file. Nothing starts before the page has finished loading, so
     the content is always drawn first.
   - Off for visitors who prefer reduced motion (also if they switch it on
     while the page is open).
   - Destroyed while the tab is hidden, started again when it comes back.
   - Switched off on slow devices: if the first ~3 seconds run below 40
     frames per second, it stops and stays off for the rest of the visit.
   - My Story: while a run is active the lines stand still, so the game has
     the frames to itself (see the "story:run" event in js/story-game.js).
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
  const pageLayer = document.querySelector('[data-net="page"]');
  const heroLayer = document.querySelector('[data-net="hero"]');
  const welcomeLayer = document.querySelector('[data-net="welcome"]');
  if (!pageLayer && !heroLayer && !welcomeLayer) return;

  const effects = new Map(); // layer element -> running Vanta effect
  let librariesLoading = null;
  let pageLoaded = false;
  let welcomeClosing = false;
  let runActive = false;     // My Story: a run is being played
  let speedTested = false;
  let turnedOff = readTurnedOff();

  /* ---------- When may the effect run, and where? ---------- */

  function allowed() {
    return pageLoaded && !turnedOff && !reducedMotion.matches && !document.hidden;
  }

  // Home: behind the welcome screen while it is open; during its fade-out
  // the profile header starts too, so the lines are already there underneath.
  // Other pages: always the one page layer.
  function wantedLayers() {
    const welcomeOpen = root.classList.contains('welcome-open') && welcomeLayer;
    const layers = [pageLayer];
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
    if (runActive) hold(effect);
    if (!speedTested && !runActive) testSpeed();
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

  /* ---------- Holding still during a My Story run ---------- */

  // Vanta draws one frame in animationLoop() and asks for the next one in
  // effect.req. Cancelling that request stops the drawing; the last frame
  // stays on screen. Calling animationLoop() again carries on. If a future
  // Vanta works differently, the effect is removed for the run instead.
  function canHold(effect) {
    return typeof effect.animationLoop === 'function' && 'req' in effect;
  }

  function hold(effect) {
    if (effect.held) return;
    if (!canHold(effect)) return;
    window.cancelAnimationFrame(effect.req);
    effect.held = true;
  }

  function release(effect) {
    if (!effect.held) return;
    effect.held = false;
    effect.prevNow = null; // no jump in time after the pause
    effect.animationLoop();
  }

  function setRunActive(active) {
    if (active === runActive) return;
    runActive = active;
    effects.forEach(function (effect, layer) {
      if (!active) release(effect);
      else if (canHold(effect)) hold(effect);
      else stop(layer);
    });
    if (active) return;
    update(); // starts a layer that was removed for the run
    if (!speedTested && effects.size > 0) testSpeed();
  }

  // A held canvas is cleared when the window changes size: draw it once more.
  window.addEventListener('resize', function () {
    effects.forEach(function (effect) {
      if (effect.held && effect.renderer && effect.scene && effect.camera) {
        effect.renderer.render(effect.scene, effect.camera);
      }
    });
  });

  /* ---------- Slow device check ---------- */

  // Counts animation frames for TEST_TIME ms. If the tab is hidden, the
  // effect stops or a My Story run starts in the middle, the test runs again
  // next time the lines move.
  function testSpeed() {
    speedTested = true;
    let frames = 0;
    let startTime = null;

    function tick(now) {
      if (document.hidden || effects.size === 0 || runActive) {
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

  // Sent by js/story-game.js when a run starts and when it stops.
  document.addEventListener('story:run', function (event) {
    setRunActive(!!(event.detail && event.detail.active));
  });

  // Start only after the page (text, images, styles) is loaded and its
  // content is on screen: the browser reports that as the first contentful
  // paint. Browsers without that report wait two animation frames instead
  // (the second one comes after a paint).
  function go() {
    if (pageLoaded) return;
    pageLoaded = true;
    update();
  }

  function afterFirstPaint() {
    const types = (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes) || [];
    if (types.indexOf('paint') === -1) {
      requestAnimationFrame(function () { requestAnimationFrame(go); });
      return;
    }
    const observer = new PerformanceObserver(function (list) {
      if (list.getEntriesByName('first-contentful-paint').length === 0) return;
      observer.disconnect();
      go();
    });
    observer.observe({ type: 'paint', buffered: true });
    setTimeout(go, 3000); // a page with nothing to paint still gets the lines
  }

  if (document.readyState === 'complete') afterFirstPaint();
  else window.addEventListener('load', afterFirstPaint, { once: true });
})();
