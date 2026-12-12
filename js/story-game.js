/* ==========================================================================
   My Story: gravity-flip runner engine (story.html only)
   --------------------------------------------------------------------------
   The player runs right on their own. Space, a click or a tap flips gravity,
   but only while the player touches the floor or the ceiling. Obstacles and
   falling off the screen send the player back to the last checkpoint.
   The game is played in worlds, one after another; each world has memory
   chips to collect, a checkpoint in the middle and a short "world complete"
   card at the end. The last world, Inside the PC, starts with the city
   turning into pixels and circuit lines, has a network port and an
   OVERCLOCK part, and ends at a large AI chip: light spreads along the
   circuit lines, the camera zooms out over the whole journey and the
   results screen appears.

   Settings (CONFIG), level pieces (CHUNKS) and worlds (WORLDS) live in
   js/story-levels.js, which is loaded first.

   Sections: sprites, level parsing, game state, physics, input, rendering
   (background layers, blocks, obstacles, the port and the AI chip, the
   transition and the journey view), main loop.
   ========================================================================== */
(function () {
  const stage = document.getElementById('story-game');
  if (!stage || typeof CONFIG === 'undefined' || typeof CHUNKS === 'undefined' || typeof WORLDS === 'undefined') return;

  const canvas = stage.querySelector('.story-canvas');
  let ctx = canvas.getContext('2d'); // swapped for a moment while the journey pictures are drawn
  const overlay = stage.querySelector('.story-overlay');
  const overlayEyebrow = stage.querySelector('.story-overlay-eyebrow');
  const overlayTitle = stage.querySelector('.story-overlay-title');
  const overlayNote = stage.querySelector('.story-overlay-note');
  const overlayText = stage.querySelector('.story-overlay-text');
  const pauseButton = stage.querySelector('.story-pause');
  const status = stage.querySelector('.story-status');
  const hud = stage.querySelector('.story-hud');
  const hudWorld = stage.querySelector('.story-hud-world');
  const hudChips = stage.querySelector('.story-hud-chips-count');
  const hudTime = stage.querySelector('.story-hud-time');
  const banner = stage.querySelector('.story-banner');
  const results = stage.querySelector('.story-results');
  const replayButton = results.querySelector('.story-replay');
  const resultFields = {
    time: results.querySelector('.story-result-time'),
    best: results.querySelector('.story-result-best'),
    flips: results.querySelector('.story-result-flips'),
    falls: results.querySelector('.story-result-falls'),
    chips: results.querySelector('.story-result-chips'),
    record: results.querySelector('.story-results-record'),
    secret: results.querySelector('.story-results-secret')
  };

  const TILE = CONFIG.tileSize;
  const ROWS = Math.round(CONFIG.height / TILE);
  const FLOOR_Y = (ROWS - 2) * TILE; // top of the normal floor
  const STEP = 1 / CONFIG.stepsPerSecond;
  const EPS = 0.001;
  const AI_SIZE = 64;                // the AI chip at the end, in game pixels
  const BEST_TIME_KEY = 'myStoryBestTime';
  const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fontFamily = getComputedStyle(stage).fontFamily;

  // When each part of the ending starts, in seconds after reaching the AI chip.
  const ENDING = { lightDelay: 0.6, cameraTime: 1.2 };
  ENDING.textAt = ENDING.lightDelay + CONFIG.lightSpreadTime + 0.3;
  ENDING.zoomAt = ENDING.textAt + 2;
  ENDING.zoomTime = reducedMotion ? 0.01 : CONFIG.zoomOutTime;
  ENDING.resultsAt = ENDING.zoomAt + ENDING.zoomTime + 1.6;

  // The player's hitbox is narrower than the 16 x 24 sprite, so near misses
  // feel fair. The sprite is drawn SPRITE_X pixels to the left of the hitbox.
  const PLAYER_W = 10;
  const PLAYER_H = 24;
  const SPRITE_X = 3;

  // Let the CSS size the stage with the same aspect ratio as the canvas.
  stage.style.setProperty('--game-ratio', CONFIG.width + ' / ' + CONFIG.height);
  stage.style.setProperty('--game-aspect', String(CONFIG.width / CONFIG.height));

  // Repeatable "random" number between 0 and 1 for background details.
  function hash(n, seed) {
    const value = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return value - Math.floor(value);
  }

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds - minutes * 60;
    return minutes + ':' + (rest < 10 ? '0' : '') + rest.toFixed(1);
  }

  /* ======================================================================
     Sprites
     Pixel art is written as rows of characters. Each character is one
     pixel, coloured from the palette; "." is transparent. Sprites are drawn
     once into small canvases and scaled up without smoothing.
     ====================================================================== */

  const DUST = '#f8fafc';

  // The player: a boy with tall dark hair, a full beard, big silver glasses,
  // a navy "ADA" hoodie, headphones around his neck and black trousers.
  const PLAYER_PALETTE = {
    H: '#2a1b14', // hair
    h: '#4b3426', // hair highlight
    S: '#f5cfa8', // skin
    s: '#dfa985', // skin shadow (nose, mouth)
    B: '#241812', // beard
    G: '#8792a2', // glasses frame (silver)
    g: '#eaf4ff', // lens
    E: '#1e293b', // eyes
    K: '#475569', // headphone band
    k: '#06b6d4', // headphone ear cups
    N: '#1e2b55', // hoodie (navy)
    n: '#141d3d', // hoodie shadow and sleeves
    W: '#f1f5f9', // "ADA" letters
    P: '#22262e', // near leg (black trousers)
    p: '#0f1116', // far leg
    O: '#64748b'  // shoes
  };

  // Rows 0-17 (head and hoodie) are the same in every frame.
  const PLAYER_TOP = [
    '....HH.HHHH.H...',
    '...HHHhHHHHhHH..',
    '..HHHhHHHHHHhHH.',
    '.HHHHHHHHHHHHHH.',
    '.HHSSSSSSSSSSSH.',
    '.HHSGGGGSGGGGSH.',
    '.HHGGgEGGGgEGSH.',
    '.HHSGggGSGggGSH.',
    '.HBSGGGGSGGGGSB.',
    '..BBSSSSSSsSSBB.',
    '..BBBBBBBBBBBBB.',
    '...BBBBBssBBBB..',
    '....BBBBBBBBB...',
    '...kKKKKKKKKk...',
    '.nNkNNNNNNNNkNn.',
    '.nNWWWNWWNNWWWn.',
    '.nNWNWNWNWNWNWn.',
    '.nNWWWNWNWNWWWn.'
  ];

  // Rows 18-23 for each of the 4 running frames: stride, passing,
  // stride with the other leg in front, passing with the other leg.
  const PLAYER_LEGS = [
    [
      '.nNWNWNWWNNWNWn.',
      '.SnnnnnnnnnnnnS.',
      '...PPPPPPPPPP...',
      '..pppp....PPPP..',
      '.ppp........PPP.',
      'OO...........OOO'
    ],
    [
      '.SNWNWNWWNNWNWS.',
      '..nnnnnnnnnnnn..',
      '...PPPPPPPPPP...',
      '....pppPPPPPP...',
      '.....ppp...PPOO.',
      '.....OOO........'
    ],
    [
      '.nNWNWNWWNNWNWn.',
      '.SnnnnnnnnnnnnS.',
      '...PPPPPPPPPP...',
      '..PPPP....pppp..',
      '.PPP........ppp.',
      'OO...........OOO'
    ],
    [
      '.SNWNWNWWNNWNWS.',
      '..nnnnnnnnnnnn..',
      '...PPPPPPPPPP...',
      '....PPPpppppp...',
      '.....PPP...ppOO.',
      '.....OOO........'
    ]
  ];

  // Spikes: two points per tile, coloured by each world's theme.
  const SPIKE = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '...LD.......LD..',
    '...LD.......LD..',
    '..LDDD.....LDDD.',
    '..LDDD.....LDDD.',
    '.LDDDDD...LDDDDD',
    '.LDDDDD...LDDDDD',
    'LDDDDDDD.LDDDDDD',
    'LDDDDDDDLDDDDDDD',
    'LDDDDDDDLDDDDDDD'
  ];

  // A stack of four books (School).
  const BOOKS = [
    '................',
    '................',
    '................',
    '................',
    '....RRRRRRRRR...',
    '....rwwwwwwwr...',
    '....RRRRRRRRR...',
    '...BBBBBBBBBBB..',
    '...bwwwwwwwwwb..',
    '...BBBBBBBBBBB..',
    '....GGGGGGGGGG..',
    '....gwwwwwwwwg..',
    '....GGGGGGGGGG..',
    '..YYYYYYYYYYY...',
    '..ywwwwwwwwwy...',
    '..YYYYYYYYYYY...'
  ];
  const BOOKS_PALETTE = {
    R: '#dc2626', r: '#b91c1c', B: '#2563eb', b: '#1d4ed8', G: '#16a34a', g: '#15803d',
    Y: '#eab308', y: '#ca8a04', w: '#fef3c7'
  };

  // A wooden school desk with a front panel (School).
  const DESK = [
    '................',
    '................',
    '................',
    '................',
    '.TTTTTTTTTTTTTT.',
    '.TTTTTTTTTTTTTT.',
    '.tttttttttttttt.',
    '..LLssssssssLL..',
    '..LLssssssssLL..',
    '..LLssssssssLL..',
    '..LL........LL..',
    '..LL........LL..',
    '..LL........LL..',
    '..LL........LL..',
    '..LL........LL..',
    '.LLL........LLL.'
  ];
  const DESK_PALETTE = { T: '#c08552', t: '#7c4a24', L: '#334155', s: '#9a6a40' };

  // A capacitor on the motherboard (Inside the PC).
  const CAPACITOR = [
    '................',
    '................',
    '................',
    '....TTTTTTTT....',
    '...TttttttttT...',
    '...BBBBBBBWwB...',
    '...BbBBBBBWwB...',
    '...BbBBBBBWwB...',
    '...BbBBBBBWwB...',
    '...BbBBBBBWwB...',
    '...BbBBBBBWwB...',
    '...BbBBBBBWwB...',
    '...DDDDDDDDDD...',
    '.....L....L.....',
    '.....L....L.....',
    '....LLL..LLL....'
  ];
  const CAPACITOR_PALETTE = {
    T: '#e2e8f0', t: '#94a3b8', B: '#4338ca', b: '#6366f1', W: '#e0e7ff', w: '#a5b4fc', D: '#1e1b4b', L: '#cbd5e1'
  };

  // A small computer chip with silver legs (Inside the PC).
  const MICROCHIP = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.hhhhhhhhhhhhhh.',
    '.KwKKKKKKKKKKKK.',
    '.KKKggggggggKKK.',
    '.KKKKKKKKKKKKKK.',
    '.KKKgggggKKKKKK.',
    '.kkkkkkkkkkkkkk.',
    '...P.P.P.P.P.P..',
    '...P.P.P.P.P.P..',
    '...p.p.p.p.p.p..'
  ];
  const MICROCHIP_PALETTE = {
    h: '#4b5563', K: '#111827', k: '#030712', w: '#f9fafb', g: '#6b7280', P: '#d1d5db', p: '#9ca3af'
  };

  // Memory chip to collect.
  const CHIP = [
    '.y.y.y.y.y.',
    'KKKKKKKKKKK',
    'KwkkkkkkkkK',
    'KkccccccckK',
    'KkkkkkkkkkK',
    'KKKKKKKKKKK',
    '.y.y.y.y.y.'
  ];
  const CHIP_PALETTE = { K: '#0f172a', k: '#334155', c: '#22d3ee', w: '#e0f2fe', y: '#fbbf24' };

  // Checkpoint flag (grey until reached, then cyan) and the finish flag.
  const FLAG = [
    '................',
    '...pp...........',
    '...pp...........',
    '...ppffffffff...',
    '...ppfffffffff..',
    '...ppffffffffff.',
    '...ppfffffffff..',
    '...ppffffffff...',
    '...ppFFFFFFF....'
  ];
  const FINISH_FLAG = [
    '................',
    '...pp...........',
    '...pp...........',
    '...ppkkwwkkwwkk.',
    '...ppkkwwkkwwkk.',
    '...ppwwkkwwkkww.',
    '...ppwwkkwwkkww.',
    '...ppkkwwkkwwkk.',
    '...ppkkwwkkwwkk.'
  ];
  const POLE = '...pp...........';
  const POLE_BASE = '.bbbbbb.........';

  function withPole(top) {
    const rows = top.slice();
    while (rows.length < 31) rows.push(POLE);
    rows.push(POLE_BASE);
    return rows;
  }

  function makeSprite(rows, palette) {
    const sprite = document.createElement('canvas');
    sprite.width = rows[0].length;
    sprite.height = rows.length;
    const g = sprite.getContext('2d');
    rows.forEach(function (row, y) {
      if (row.length !== sprite.width) console.warn('Sprite row ' + y + ' has the wrong length:', row);
      for (let x = 0; x < row.length; x++) {
        const color = palette[row[x]];
        if (!color) continue;
        g.fillStyle = color;
        g.fillRect(x, y, 1, 1);
      }
    });
    return sprite;
  }

  function flipVertically(source) {
    const sprite = document.createElement('canvas');
    sprite.width = source.width;
    sprite.height = source.height;
    const g = sprite.getContext('2d');
    g.translate(0, source.height);
    g.scale(1, -1);
    g.drawImage(source, 0, 0);
    return sprite;
  }

  // A copy of a sprite with a 1-pixel outline, so the player stays visible
  // on dark skies. The copy is 2 pixels wider and taller.
  function outlined(source, color) {
    const w = source.width + 2;
    const h = source.height + 2;
    const shape = document.createElement('canvas');
    shape.width = w;
    shape.height = h;
    const s = shape.getContext('2d');
    [[0, 1], [2, 1], [1, 0], [1, 2]].forEach(function (offset) {
      s.drawImage(source, offset[0], offset[1]);
    });
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = color;
    s.fillRect(0, 0, w, h);
    const sprite = document.createElement('canvas');
    sprite.width = w;
    sprite.height = h;
    const g = sprite.getContext('2d');
    g.drawImage(shape, 0, 0);
    g.drawImage(source, 1, 1);
    return sprite;
  }

  const playerFrames = PLAYER_LEGS.map(function (legs) {
    return makeSprite(PLAYER_TOP.concat(legs), PLAYER_PALETTE);
  });
  const sprites = {
    run: playerFrames,
    runFlipped: playerFrames.map(flipVertically),
    books: makeSprite(BOOKS, BOOKS_PALETTE),
    desk: makeSprite(DESK, DESK_PALETTE),
    capacitor: makeSprite(CAPACITOR, CAPACITOR_PALETTE),
    microchip: makeSprite(MICROCHIP, MICROCHIP_PALETTE),
    chip: makeSprite(CHIP, CHIP_PALETTE),
    checkpoint: makeSprite(withPole(FLAG), { p: '#64748b', b: '#475569', f: '#cbd5e1', F: '#94a3b8' }),
    checkpointOn: makeSprite(withPole(FLAG), { p: '#64748b', b: '#475569', f: '#06b6d4', F: '#0891b2' }),
    finish: makeSprite(withPole(FINISH_FLAG), { p: '#64748b', b: '#475569', k: '#0f172a', w: '#ffffff' })
  };
  // Obstacles hanging from the ceiling use upside-down copies.
  ['books', 'desk', 'capacitor', 'microchip'].forEach(function (name) {
    sprites[name + 'Down'] = flipVertically(sprites[name]);
  });

  // Outlined player frames, made once per outline colour.
  const outlineCache = {};
  function playerSprites(color) {
    if (!color) return { run: sprites.run, runFlipped: sprites.runFlipped, pad: 0 };
    if (!outlineCache[color]) {
      outlineCache[color] = {
        run: sprites.run.map(function (frame) { return outlined(frame, color); }),
        runFlipped: sprites.runFlipped.map(function (frame) { return outlined(frame, color); }),
        pad: 1
      };
    }
    return outlineCache[color];
  }

  /* ======================================================================
     Level parsing: join a world's chunks and find blocks, obstacles,
     chips and markers
     ====================================================================== */

  function spawnAt(col, row) {
    // Stand on the tile below the marker, centred in the column.
    return { x: col * TILE + (TILE - PLAYER_W) / 2, y: (row + 1) * TILE - PLAYER_H };
  }

  function buildWorld(data, index) {
    const grid = [];
    for (let r = 0; r < ROWS; r++) grid.push('');

    data.chunks.forEach(function (name) {
      const rows = CHUNKS[name];
      if (!rows) {
        console.warn('World "' + data.name + '" uses an unknown chunk: ' + name);
        return;
      }
      const width = rows[0].length;
      if (rows.length !== ROWS) console.warn('Chunk "' + name + '" needs ' + ROWS + ' rows.');
      for (let r = 0; r < ROWS; r++) {
        const row = rows[r] || '';
        if (row.length !== width) console.warn('Chunk "' + name + '", row ' + r + ' has the wrong length.');
        grid[r] += row.padEnd(width, '.').slice(0, width);
      }
    });

    const cols = grid[0].length;
    const runSpeed = data.runSpeed || CONFIG.runSpeed;
    const world = {
      index: index,
      name: data.name,
      shortName: data.shortName || data.name,
      postcard: data.postcard || 0,
      intro: data.intro || null,
      endText: data.endText,
      runSpeed: runSpeed,
      overclockSpeed: data.overclockSpeed || runSpeed,
      calmSpeed: data.calmSpeed || runSpeed,
      theme: data.theme,
      cols: cols,
      width: cols * TILE,
      solid: new Array(cols * ROWS).fill(false),
      hazards: [],
      chips: [],
      checkpoints: [],
      triggers: [],           // things that happen when the player passes them
      ports: [],
      ai: null,
      start: spawnAt(1, ROWS - 3),
      finish: null
    };
    const isSolid = function (c, r) { return r >= 0 && r < ROWS && grid[r][c] === '#'; };
    const STANDING = { b: 'books', d: 'desk', c: 'capacitor', i: 'microchip' };
    const TRIGGERS = { N: 'port', O: 'overclock', X: 'calm' };

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = grid[r][c];
        const x = c * TILE;
        const y = r * TILE;
        if (ch === '#') world.solid[r * cols + c] = true;
        else if (ch === '^' || ch === 'v') world.hazards.push({ kind: 'spike', x: x, y: y, up: ch === '^' });
        else if (STANDING[ch]) {
          // These stand on whatever is next to them: the floor or the ceiling.
          const up = isSolid(c, r + 1) || !isSolid(c, r - 1);
          world.hazards.push({ kind: STANDING[ch], x: x, y: y, up: up });
        }
        else if (ch === 'M') world.chips.push({ x: x + TILE / 2, y: y + TILE / 2, taken: false });
        else if (ch === 'P') world.start = spawnAt(c, r);
        else if (ch === 'C') world.checkpoints.push(Object.assign({ col: c, row: r, active: false }, spawnAt(c, r)));
        else if (ch === 'E') world.finish = { col: c, row: r, x: c * TILE + TILE / 2 };
        else if (ch === 'A') world.ai = { x: x, y: (r + 1) * TILE - AI_SIZE, size: AI_SIZE };
        if (TRIGGERS[ch]) world.triggers.push({ kind: TRIGGERS[ch], x: x, done: false });
        if (ch === 'N') {
          // The port's metal housing is the row of blocks right above N.
          let left = c;
          let right = c;
          while (isSolid(left - 1, r - 1)) left--;
          while (isSolid(right + 1, r - 1)) right++;
          if (!isSolid(c, r - 1)) console.warn('World "' + data.name + '": put N right under the port housing.');
          world.ports.push({ x0: left * TILE, x1: (right + 1) * TILE, top: 2 * TILE, bottom: r * TILE });
        }
      }
    }

    // Chips and triggers in the order the player meets them.
    world.chips.sort(function (a, b) { return a.x - b.x; });
    world.triggers.sort(function (a, b) { return a.x - b.x; });
    if (!world.finish && !world.ai) console.warn('World "' + data.name + '" has no end (E or A).');

    // Spikes in this world's colours.
    const spike = data.theme.spike || { dark: '#1e293b', light: '#64748b' };
    world.spikeUp = makeSprite(SPIKE, { D: spike.dark, L: spike.light });
    world.spikeDown = flipVertically(world.spikeUp);
    return world;
  }

  /* ======================================================================
     Game state
     ====================================================================== */

  let worlds = [];
  let worldIndex = 0;
  let level = null;           // the world being played
  // start | running | paused | between (world complete card) | transition
  // (city to circuits) | ending (AI chip, light, zoom out) | results
  let state = 'start';
  let respawnPoint = null;
  let particles = [];
  let flipBuffer = 0;         // > 0 while a flip press is waiting for the player to land
  let elapsed = 0;            // s of play, shown in the HUD
  let betweenTimer = 0;       // s left on the "world complete" card
  let totalChips = 0;
  let flips = 0;
  let falls = 0;
  let bannerTimer = 0;        // s left on the message banner (0 = stays until hidden)
  let transition = null;      // { t, swapped } while the city turns into circuit lines
  let ending = null;          // { t, from, to, front, ... } after reaching the AI chip
  let lastCamera = 0;
  let light = null;           // { cx, cy, front } while the light spreads (screen game pixels)

  // Run speed and the OVERCLOCK part of the last world.
  const run = { speed: 0, target: 0, overclock: false, overclockTime: 0, calm: false, calmTime: 0 };

  const player = {
    x: 0, y: 0, prevX: 0, prevY: 0,
    vy: 0,
    dir: 1,                   // 1 = gravity pulls down, -1 = gravity pulls up
    grounded: true,
    dead: false,
    deadTimer: 0,
    ready: 0,                 // > 0 while waiting at a checkpoint after respawning
    runTime: 0
  };

  function say(message) {
    status.textContent = message;
  }

  function chipsCollected(world) {
    const list = world ? [world] : worlds;
    return list.reduce(function (sum, w) {
      return sum + w.chips.filter(function (chip) { return chip.taken; }).length;
    }, 0);
  }

  function updateHud() {
    hudWorld.textContent = (worldIndex + 1) + ' · ' + level.name;
    hudChips.textContent = chipsCollected() + '/' + totalChips;
    hudTime.textContent = formatTime(elapsed);
  }

  function placePlayer(point) {
    player.x = player.prevX = point.x;
    player.y = player.prevY = point.y;
    player.vy = 0;
    player.dir = 1;
    player.grounded = true;
    player.dead = false;
    player.runTime = 0;
    flipBuffer = 0;
  }

  // Back to normal speed, then replay what the triggers already passed did
  // (only matters if a checkpoint is placed after O or X).
  function resetRun() {
    run.speed = run.target = level.runSpeed;
    run.overclock = run.calm = false;
    run.overclockTime = run.calmTime = 0;
    level.triggers.forEach(function (trigger) {
      if (!trigger.done) return;
      if (trigger.kind === 'overclock') {
        run.overclock = true;
        run.overclockTime = CONFIG.overclockWarningTime;
        run.speed = run.target = level.overclockSpeed;
      } else if (trigger.kind === 'calm') {
        run.overclock = false;
        run.calm = true;
        run.calmTime = 10;
        run.speed = run.target = level.calmSpeed;
      }
    });
  }

  function loadWorld(index) {
    worldIndex = index;
    level = worlds[index];
    respawnPoint = level.start;
    particles = [];
    placePlayer(respawnPoint);
    player.ready = 0;
    resetRun();
    hideBanner();
    updateHud();
  }

  function resetGame() {
    worlds = WORLDS.map(buildWorld);
    totalChips = worlds.reduce(function (sum, w) { return sum + w.chips.length; }, 0);
    elapsed = 0;
    flips = 0;
    falls = 0;
    transition = null;
    ending = null;
    light = null;
    loadWorld(0);
  }

  // A short message in the middle of the game (the network port, the
  // OVERCLOCK warning, the last line). kind: info | warning | final.
  function showBanner(text, kind, seconds) {
    banner.textContent = text;
    banner.className = 'story-banner is-' + kind;
    banner.hidden = false;
    bannerTimer = seconds || 0;
  }

  function hideBanner() {
    banner.hidden = true;
    bannerTimer = 0;
  }

  function showOverlay(options) {
    overlayEyebrow.textContent = options.eyebrow || '';
    overlayEyebrow.hidden = !options.eyebrow;
    overlayTitle.textContent = options.title;
    overlayNote.textContent = options.note || '';
    overlayNote.hidden = !options.note;
    overlayText.textContent = options.text;
    overlay.classList.toggle('is-card', !!options.card);
    overlay.hidden = false;
  }

  function setPauseButton(paused) {
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.setAttribute('aria-label', paused ? 'Resume game' : 'Pause game');
  }

  function hidePauseButton() {
    if (document.activeElement === pauseButton) stage.focus({ preventScroll: true });
    pauseButton.hidden = true;
  }

  function start() {
    state = 'running';
    overlay.hidden = true;
    hud.hidden = false;
    pauseButton.hidden = false;
    setPauseButton(false);
    say('World 1: ' + level.name + '. Press Space, click or tap to flip gravity.');
  }

  function pause() {
    if (state !== 'running') return;
    state = 'paused';
    setPauseButton(true);
    showOverlay({ title: 'Paused', text: 'Press Space or tap to resume' });
    say('Paused.');
  }

  function resume() {
    if (state !== 'paused') return;
    state = 'running';
    overlay.hidden = true;
    setPauseButton(false);
    say('Resumed.');
  }

  // The short "world complete" card with the world's line of text.
  function completeWorld() {
    state = 'between';
    betweenTimer = CONFIG.worldCompleteTime;
    hidePauseButton();
    const chips = chipsCollected(level) + '/' + level.chips.length;
    showOverlay({
      eyebrow: 'World ' + (worldIndex + 1) + ' complete',
      title: level.endText,
      note: 'Memory chips: ' + chips,
      text: 'Press Space or tap to continue',
      card: true
    });
    say('World ' + (worldIndex + 1) + ' complete. ' + level.endText + ' Memory chips: ' + chips + '.');
  }

  function nextWorld() {
    if (worldIndex + 1 >= worlds.length) return; // the last world ends at the AI chip instead
    overlay.hidden = true;
    if (worlds[worldIndex + 1].intro === 'pixels') {
      // The city turns into pixels and circuit lines; the next world is
      // loaded halfway through (see updateTransition).
      state = 'transition';
      transition = { t: 0, swapped: false };
      say('The city turns into pixels and circuit lines.');
      return;
    }
    loadWorld(worldIndex + 1);
    playWorld();
  }

  // Start running in the world that was just loaded.
  function playWorld() {
    player.ready = CONFIG.readyTime;
    state = 'running';
    overlay.hidden = true;
    pauseButton.hidden = false;
    setPauseButton(false);
    say('World ' + (worldIndex + 1) + ': ' + level.name + '.');
  }

  function updateTransition(dt) {
    transition.t += dt;
    if (!transition.swapped && transition.t >= CONFIG.transitionTime / 2) {
      transition.swapped = true;
      loadWorld(worldIndex + 1);
    }
    if (transition.t >= CONFIG.transitionTime) {
      transition = null;
      playWorld();
    }
  }

  // The player reached the AI chip: the timer stops and the ending plays.
  function startEnding() {
    state = 'ending';
    hidePauseButton();
    hideBanner();
    flipBuffer = 0;
    player.runTime = 0;
    // Arriving upside down? Gravity turns back to normal.
    if (player.dir < 0) {
      player.dir = 1;
      player.vy = 0;
      player.grounded = false;
    }
    const center = level.ai.x + level.ai.size / 2 - CONFIG.width / 2;
    ending = { t: 0, from: lastCamera, to: clampCamera(center), front: 0, finalShown: false, cards: null, resultsShown: false };
    say('You reached the AI chip.');
  }

  function updateEnding(dt) {
    ending.t += dt;
    updateParticles(dt);
    player.prevX = player.x;
    player.prevY = player.y;
    if (!player.grounded) {
      player.vy = Math.min(CONFIG.maxFallSpeed, player.vy + CONFIG.gravity * dt);
      moveY(player.vy * dt);
    }

    // The light spreads out from the chip along every circuit line.
    const spread = Math.min(1, Math.max(0, (ending.t - ENDING.lightDelay) / CONFIG.lightSpreadTime));
    ending.front = (1 - Math.pow(1 - spread, 2)) * 520;

    if (!ending.finalShown && ending.t >= ENDING.textAt) {
      ending.finalShown = true;
      hud.hidden = true;
      showBanner('Next stop: AI hardware.', 'final', 0);
      say('Next stop: AI hardware.');
    }
    if (!ending.cards && ending.t >= ENDING.zoomAt) ending.cards = makePostcards();
    if (!ending.resultsShown && ending.t >= ENDING.resultsAt) showResults();
  }

  // Space or a tap during the ending jumps to the results (after the last line).
  function skipEnding() {
    if (ending.t < ENDING.textAt) return;
    if (!ending.cards) ending.cards = makePostcards();
    ending.t = Math.max(ending.t, ENDING.resultsAt);
    showResults();
  }

  function readBestTime() {
    try {
      const value = parseFloat(localStorage.getItem(BEST_TIME_KEY));
      return value > 0 ? value : null;
    } catch (error) {
      return null;
    }
  }

  function saveBestTime(seconds) {
    try {
      localStorage.setItem(BEST_TIME_KEY, seconds.toFixed(2));
    } catch (error) {
      // Storage is blocked (private mode): the best time is just not kept.
    }
  }

  function showResults() {
    ending.resultsShown = true;
    state = 'results';
    hideBanner();
    hud.hidden = true;

    const best = readBestTime();
    const isRecord = best === null || elapsed < best;
    if (isRecord) saveBestTime(elapsed);
    const chips = chipsCollected();

    resultFields.time.textContent = formatTime(elapsed);
    resultFields.best.textContent = formatTime(isRecord ? elapsed : best);
    resultFields.flips.textContent = String(flips);
    resultFields.falls.textContent = String(falls);
    resultFields.chips.textContent = chips + '/' + totalChips;
    resultFields.record.hidden = !isRecord;
    resultFields.secret.hidden = chips < totalChips;
    results.hidden = false;
    replayButton.focus({ preventScroll: true });

    say('Results. Time ' + formatTime(elapsed) + (isRecord ? ', a new best time' : ', best time ' + formatTime(best)) +
      '. Flips: ' + flips + '. Falls: ' + falls + '. Memory chips: ' + chips + ' of ' + totalChips + '.');
  }

  function restart() {
    results.hidden = true;
    resetGame();
    start();
    stage.focus({ preventScroll: true });
  }

  /* ======================================================================
     Physics and collisions (one fixed step at a time)
     ====================================================================== */

  function solidAt(col, row) {
    if (row < 0 || row >= ROWS) return false;   // open above and below: the player can fall off
    if (col < 0) return true;
    if (col >= level.cols) return false;
    return level.solid[row * level.cols + col];
  }

  function solidInColumn(col, top, bottom) {
    for (let row = Math.floor(top / TILE); row <= Math.floor((bottom - EPS) / TILE); row++) {
      if (solidAt(col, row)) return true;
    }
    return false;
  }

  function solidInRow(row, left, right) {
    for (let col = Math.floor(left / TILE); col <= Math.floor((right - EPS) / TILE); col++) {
      if (solidAt(col, row)) return true;
    }
    return false;
  }

  function moveX(dx) {
    player.x += dx;
    // Running into the side of a block stops the player until they flip away.
    const col = Math.floor((player.x + PLAYER_W - EPS) / TILE);
    if (solidInColumn(col, player.y, player.y + PLAYER_H)) player.x = col * TILE - PLAYER_W;
  }

  function moveY(dy) {
    player.y += dy;
    player.grounded = false;
    if (dy > 0) {
      const row = Math.floor((player.y + PLAYER_H - EPS) / TILE);
      if (solidInRow(row, player.x, player.x + PLAYER_W)) {
        player.y = row * TILE - PLAYER_H;
        player.vy = 0;
        if (player.dir > 0) player.grounded = true;
      }
    } else if (dy < 0) {
      const row = Math.floor(player.y / TILE);
      if (solidInRow(row, player.x, player.x + PLAYER_W)) {
        player.y = (row + 1) * TILE;
        player.vy = 0;
        if (player.dir < 0) player.grounded = true;
      }
    }
  }

  function flip() {
    flips++;
    player.dir = -player.dir;
    player.vy = CONFIG.flipSpeed * player.dir;
    player.grounded = false;
    flipBuffer = 0;
    // A little dust where the feet left the surface.
    const footY = player.dir > 0 ? player.y : player.y + PLAYER_H;
    burst(player.x + PLAYER_W / 2, footY, [DUST], 5, 50, -player.dir);
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function playerBox() {
    return { x: player.x + 1, y: player.y + 1, w: PLAYER_W - 2, h: PLAYER_H - 2 };
  }

  // Only the dangerous part of each obstacle counts, so near misses feel fair.
  function hazardBox(h) {
    if (h.kind === 'books') return { x: h.x + 2, y: h.up ? h.y + 4 : h.y, w: 12, h: 12 };
    if (h.kind === 'desk') return { x: h.x + 1, y: h.up ? h.y + 4 : h.y, w: 14, h: 12 };
    if (h.kind === 'capacitor') return { x: h.x + 4, y: h.up ? h.y + 4 : h.y, w: 8, h: 12 };
    if (h.kind === 'microchip') return { x: h.x + 1, y: h.up ? h.y + 8 : h.y, w: 14, h: 8 };
    return { x: h.x + 2, y: h.up ? h.y + 8 : h.y, w: TILE - 4, h: TILE - 8 };
  }

  function hitHazard() {
    const box = playerBox();
    return level.hazards.some(function (h) {
      if (Math.abs(h.x - player.x) > TILE * 2) return false;
      return overlaps(box, hazardBox(h));
    });
  }

  function collectChips() {
    const box = playerBox();
    level.chips.forEach(function (chip) {
      if (chip.taken || Math.abs(chip.x - player.x) > TILE * 2) return;
      if (overlaps(box, { x: chip.x - 7, y: chip.y - 7, w: 14, h: 14 })) {
        chip.taken = true;
        burst(chip.x, chip.y, ['#fbbf24', '#22d3ee', '#ffffff'], 12, 90, 0);
        updateHud();
        say('Memory chip ' + chipsCollected() + ' of ' + totalChips + '.');
      }
    });
  }

  function die() {
    falls++;
    player.dead = true;
    player.deadTimer = CONFIG.respawnDelay;
    flipBuffer = 0;
    burst(player.x + PLAYER_W / 2, player.y + PLAYER_H / 2,
      [PLAYER_PALETTE.N, PLAYER_PALETTE.S, PLAYER_PALETTE.H, PLAYER_PALETTE.k], 16, 130, 0);
  }

  function respawn() {
    placePlayer(respawnPoint);
    player.ready = CONFIG.readyTime;
    // Everything after the checkpoint happens again (the OVERCLOCK warning too).
    level.triggers.forEach(function (trigger) {
      if (trigger.x > respawnPoint.x) trigger.done = false;
    });
    resetRun();
    hideBanner();
    say('Back to the last checkpoint.');
  }

  function fireTrigger(trigger) {
    if (trigger.kind === 'port') {
      showBanner('Currently building: Nannyhere backend', 'info', CONFIG.messageTime);
      say('Currently building: Nannyhere backend.');
    } else if (trigger.kind === 'overclock') {
      run.overclock = true;
      run.overclockTime = 0;
      run.target = level.overclockSpeed;
      showBanner('⚠ OVERCLOCK', 'warning', CONFIG.overclockWarningTime);
      say('Warning: overclock. Everything speeds up.');
    } else if (trigger.kind === 'calm') {
      run.overclock = false;
      run.calm = true;
      run.calmTime = 0;
      run.target = level.calmSpeed;
      hideBanner();
      say('Everything calms down.');
    }
  }

  function update(dt) {
    if (state !== 'running') return;
    updateParticles(dt);
    elapsed += dt;
    if (run.overclock) run.overclockTime += dt;
    if (run.calm) run.calmTime += dt;
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) hideBanner();
    }

    player.prevX = player.x;
    player.prevY = player.y;

    if (player.dead) {
      player.deadTimer -= dt;
      if (player.deadTimer <= 0) respawn();
      return;
    }
    if (player.ready > 0) {
      player.ready -= dt;
      return;
    }

    if (flipBuffer > 0 && player.grounded) flip();

    player.vy += CONFIG.gravity * player.dir * dt;
    player.vy = Math.max(-CONFIG.maxFallSpeed, Math.min(CONFIG.maxFallSpeed, player.vy));
    // The run speed eases towards its target (faster in OVERCLOCK, slower at the end).
    const change = CONFIG.speedChange * dt;
    run.speed += Math.max(-change, Math.min(change, run.target - run.speed));
    moveX(run.speed * dt);
    moveY(player.vy * dt);

    // A flip pressed just before landing happens as soon as the player lands.
    if (flipBuffer > 0 && player.grounded) flip();
    flipBuffer = Math.max(0, flipBuffer - dt);
    player.runTime += dt;

    collectChips();

    level.checkpoints.forEach(function (checkpoint) {
      if (!checkpoint.active && player.x >= checkpoint.x) {
        checkpoint.active = true;
        respawnPoint = checkpoint;
        burst(checkpoint.col * TILE + 10, checkpoint.row * TILE - 8, ['#06b6d4', '#67e8f9'], 10, 70, 0);
        say('Checkpoint reached.');
      }
    });

    level.triggers.forEach(function (trigger) {
      if (!trigger.done && player.x >= trigger.x) {
        trigger.done = true;
        fireTrigger(trigger);
      }
    });

    if (hitHazard() || player.y > CONFIG.height + CONFIG.fallMargin || player.y + PLAYER_H < -CONFIG.fallMargin) {
      die();
      return;
    }

    if (level.ai && player.x + PLAYER_W >= level.ai.x - 14) startEnding(); // stop just before its legs
    else if (level.finish && player.x >= level.finish.x) completeWorld();
  }

  /* ---------- Particles (dust, sparkles, hits) ---------- */

  function burst(x, y, colors, count, speed, direction) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const power = speed * (0.4 + Math.random() * 0.6);
      particles.push({
        x: x, y: y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power + direction * speed * 0.5,
        life: 0.45 + Math.random() * 0.3,
        color: colors[i % colors.length]
      });
    }
  }

  function updateParticles(dt) {
    particles.forEach(function (p) {
      p.vy += 400 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    });
    particles = particles.filter(function (p) { return p.life > 0; });
  }

  /* ======================================================================
     Input: Space, click or tap does one thing depending on the screen
     ====================================================================== */

  function action() {
    if (state === 'start') start();
    else if (state === 'paused') resume();
    else if (state === 'between') nextWorld();
    else if (state === 'ending') skipEnding();
    else if (state === 'running' && !player.dead && player.ready <= 0) flipBuffer = CONFIG.flipBuffer;
    // transition and results: nothing (the results screen has its own buttons)
  }

  stage.addEventListener('pointerdown', function (event) {
    if (state === 'results' || event.target.closest('button, a')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault(); // no text selection, no double-tap zoom
    // If a button still has focus (the pause button, the menu button), let
    // go of it, so the next Space flips gravity instead of pressing it.
    const focused = document.activeElement;
    if (focused && focused !== document.body && focused.closest('button')) focused.blur();
    action();
  });

  // No long-press menu on phones.
  stage.addEventListener('contextmenu', function (event) {
    event.preventDefault();
  });

  document.addEventListener('keydown', function (event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    // Let buttons, links and form fields keep their normal Space and key behaviour.
    if (event.target.closest && event.target.closest('button, a[href], input, textarea, select, [contenteditable]')) return;

    if (event.code === 'Space' || event.key === ' ') {
      event.preventDefault(); // Space must not scroll the page
      if (!event.repeat) action();
    } else if (event.key === 'p' || event.key === 'P') {
      if (state === 'running') pause();
      else if (state === 'paused') resume();
    } else if (event.key === 'Escape' && state === 'running') {
      pause();
    }
  });

  replayButton.addEventListener('click', restart);

  pauseButton.addEventListener('click', function () {
    if (state === 'running') {
      pause();
    } else if (state === 'paused') {
      resume();
      // Move focus off the button so the next Space flips instead of pausing.
      stage.focus({ preventScroll: true });
    }
  });

  // Pause when the visitor switches tabs or windows.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pause();
  });
  window.addEventListener('blur', pause);

  /* ======================================================================
     Rendering
     The canvas has one pixel per device pixel. Game pixels are scaled by
     (sx, sy) and every edge is rounded to whole device pixels, so blocks
     and sprites stay sharp at any screen size. camPx is the horizontal
     scroll in device pixels; background layers set their own camPx for
     parallax.
     ====================================================================== */

  let sx = 1;
  let sy = 1;
  let camPx = 0;
  let clock = 0;              // s, for background animations
  let pixelRatio = 1;         // device pixels per CSS pixel

  function resize() {
    const box = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(box.width * ratio));
    const height = Math.max(1, Math.round(box.height * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    sx = canvas.width / CONFIG.width;
    sy = canvas.height / CONFIG.height;
    pixelRatio = box.width > 0 ? canvas.width / box.width : ratio;
    ctx.imageSmoothingEnabled = false;
    // The journey pictures are drawn at the canvas size: redraw them.
    if (ending && ending.cards) ending.cards = makePostcards();
  }

  function rect(x, y, w, h, color) {
    const left = Math.round(x * sx) - camPx;
    const top = Math.round(y * sy);
    ctx.fillStyle = color;
    ctx.fillRect(left, top, Math.round((x + w) * sx) - camPx - left, Math.round((y + h) * sy) - top);
  }

  // Sprites keep a fixed on-screen size, so their pixels never shimmer.
  function sprite(image, x, y) {
    ctx.drawImage(image,
      Math.round(x * sx) - camPx, Math.round(y * sy),
      Math.round(image.width * sx), Math.round(image.height * sy));
  }

  // A filled pixel circle.
  function circle(cx, cy, r, color) {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      rect(cx - half, cy + dy, half * 2, 1, color);
    }
  }

  /* ---------- Circuit lines and the spreading light ----------
     At the end, light spreads out from the AI chip. "light" holds the chip's
     position on screen and how far the light has reached (a diamond shape,
     in game pixels). "left" is how far the layer is scrolled, so a point at
     x is at x - left on screen. */

  function isLit(x, y, left) {
    return !!light && Math.abs(x - left - light.cx) + Math.abs(y - light.cy) < light.front;
  }

  // A horizontal circuit line; the part the light has reached is bright.
  function traceH(x, y, w, h, color, bright, left) {
    rect(x, y, w, h, color);
    if (!light || !bright) return;
    const reach = light.front - Math.abs(y + h / 2 - light.cy);
    if (reach <= 0) return;
    const a = Math.max(x, light.cx - reach + left);
    const b = Math.min(x + w, light.cx + reach + left);
    if (b > a) rect(a, y, b - a, h, bright);
  }

  // A 45-degree step of circuit line, drawn as 2 x 2 squares.
  function traceDiagonal(x, y, length, dy, color, bright, left) {
    for (let k = 0; k < length; k++) {
      const px = x + k;
      const py = y + dy * k;
      rect(px, py, 2, 2, bright && isLit(px, py, left) ? bright : color);
    }
  }

  // A square solder pad with a hole.
  function pad(x, y, color, bright, left) {
    rect(x - 2, y - 2, 4, 4, bright && isLit(x, y, left) ? bright : color);
    rect(x - 1, y - 1, 2, 2, '#04190f');
  }

  /* ---------- Background layers ---------- */

  const LAYERS = {
    // Flat bands of colour, top to bottom.
    sky: function (colors) {
      const band = CONFIG.height / colors.length;
      colors.forEach(function (color, i) {
        rect(0, Math.floor(i * band), CONFIG.width, Math.ceil(band) + 1, color);
      });
    },

    sun: function (layer) {
      circle(layer.x, layer.y, layer.r + 4, layer.glow);
      circle(layer.x, layer.y, layer.r, layer.color);
    },

    stars: function (layer) {
      for (let i = 0; i < layer.count; i++) {
        if (hash(i, layer.seed + 9) > 0.85 && Math.floor(clock * 2 + i) % 3 === 0) continue; // twinkle
        rect(Math.floor(hash(i, layer.seed) * CONFIG.width), Math.floor(hash(i, layer.seed + 1) * layer.maxY), 1, 1, layer.color);
      }
    },

    clouds: function (layer, left) {
      const first = Math.floor(left / layer.spacing) - 1;
      for (let i = first; i <= first + CONFIG.width / layer.spacing + 2; i++) {
        if (hash(i, layer.seed) > 0.65) continue;
        const w = 24 + Math.floor(hash(i, layer.seed + 1) * 5) * 4;
        const x = i * layer.spacing + Math.floor(hash(i, layer.seed + 2) * layer.spacing * 0.5);
        const y = layer.y + Math.floor(hash(i, layer.seed + 3) * 5) * 4;
        rect(x, y, w, 4, layer.color);
        rect(x + 4, y - 3, w - 12, 3, layer.color);
        rect(x + 8, y - 5, Math.max(4, w - 22), 2, layer.color);
      }
    },

    // Peaks of different heights; the side away from the sun is darker.
    mountains: function (layer, left) {
      for (let x = Math.floor(left) - 1; x <= left + CONFIG.width + 1; x++) {
        const i0 = Math.floor(x / layer.spacing);
        let height = 0;
        let shaded = false;
        for (let i = i0 - 1; i <= i0 + 2; i++) {
          const center = i * layer.spacing + hash(i, layer.seed) * layer.spacing * 0.6;
          const peak = layer.minH + hash(i, layer.seed + 1) * (layer.maxH - layer.minH);
          const slope = 0.7 + hash(i, layer.seed + 2) * 0.5;
          const h = peak - Math.abs(x - center) * slope;
          if (h > height) {
            height = h;
            shaded = x < center;
          }
        }
        if (height <= 0) continue;
        const top = Math.round(layer.base - height);
        rect(x, top, 1, CONFIG.height - top, shaded && layer.shade ? layer.shade : layer.color);
      }
    },

    // Small stone houses with flat roofs and lit windows, and poplar trees.
    village: function (layer, left) {
      const first = Math.floor(left / layer.spacing) - 1;
      for (let i = first; i <= first + CONFIG.width / layer.spacing + 2; i++) {
        const kind = hash(i, layer.seed);
        const x = i * layer.spacing + Math.floor(hash(i, layer.seed + 3) * 10);
        if (kind < 0.3) {
          // Poplar tree
          const h = 18 + Math.floor(hash(i, layer.seed + 4) * 3) * 4;
          rect(x + 2, layer.base - 4, 1, 4, layer.trunk);
          rect(x, layer.base - h, 5, h - 3, layer.tree);
          rect(x + 1, layer.base - h - 3, 3, 3, layer.tree);
        } else if (kind < 0.9) {
          const w = 16 + Math.floor(hash(i, layer.seed + 1) * 4) * 4;
          const h = 10 + Math.floor(hash(i, layer.seed + 2) * 3) * 4;
          const top = layer.base - h;
          rect(x, top, w, h, layer.wall);
          rect(x + w - 3, top, 3, h, layer.shade);
          rect(x - 1, top - 2, w + 2, 2, layer.roof);
          for (let wx = x + 3; wx + 3 <= x + w - 5; wx += 6) rect(wx, top + 4, 3, 3, layer.window);
          rect(x + Math.floor(w / 2) - 1, layer.base - 6, 3, 6, layer.door);
        }
      }
    },

    // The school building: windows, an entrance and a clock.
    school: function (layer) {
      const x = layer.x;
      const w = layer.width;
      const top = layer.base - layer.height;
      const cx = x + Math.floor(w / 2);
      rect(x - 4, top - 6, w + 8, 6, layer.roof);
      rect(x, top, w, layer.height, layer.wall);
      rect(x, top, w, 4, layer.trim);
      rect(cx - 26, top - 26, 52, 26, layer.wall);
      rect(cx - 30, top - 30, 60, 4, layer.roof);
      circle(cx, top - 13, 7, layer.frame);
      rect(cx, top - 18, 1, 5, layer.door);
      rect(cx, top - 13, 4, 1, layer.door);
      for (let row = 0; row < 3; row++) {
        for (let wx = x + 10; wx + 12 <= x + w - 8; wx += 22) {
          if (Math.abs(wx + 6 - cx) < 26) continue;
          const wy = top + 14 + row * 32;
          rect(wx, wy, 12, 18, layer.frame);
          rect(wx + 1, wy + 1, 10, 16, layer.window);
          rect(wx + 1, wy + 8, 10, 1, layer.frame);
        }
      }
      rect(cx - 12, layer.base - 32, 24, 32, layer.door);
      rect(cx - 1, layer.base - 32, 2, 32, layer.trim);
      rect(cx - 20, layer.base - 4, 40, 4, layer.trim);
    },

    // School corridor: wall, windows, doors, notice boards and lockers.
    // It only covers the level from column "from" onwards.
    corridor: function (layer, left, camera) {
      const startX = layer.from * TILE;
      const clipLeft = Math.round((startX - camera) * sx);
      if (clipLeft >= ctx.canvas.width) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(Math.max(0, clipLeft), 0, ctx.canvas.width, ctx.canvas.height);
      ctx.clip();

      const saved = camPx;
      camPx = 0;
      rect(0, 0, CONFIG.width, CONFIG.height, layer.wall);
      rect(0, 156, CONFIG.width, 36, layer.wainscot);
      rect(0, 153, CONFIG.width, 3, layer.rail);
      rect(0, 186, CONFIG.width, 6, layer.baseboard);
      camPx = saved;

      const first = Math.floor(left / layer.spacing) - 1;
      for (let i = first; i <= first + CONFIG.width / layer.spacing + 2; i++) {
        const x = i * layer.spacing + 12;
        const kind = Math.floor(hash(i, layer.seed) * 4);
        if (kind === 0) {
          rect(x, 92, 40, 52, layer.frame);
          rect(x + 3, 95, 34, 46, layer.glass);
          rect(x + 19, 95, 2, 46, layer.frame);
          rect(x + 3, 116, 34, 2, layer.frame);
        } else if (kind === 1) {
          rect(x, 140, 28, 52, layer.doorDark);
          rect(x + 2, 142, 24, 50, layer.door);
          rect(x + 8, 148, 12, 12, layer.glass);
          rect(x + 21, 168, 2, 2, layer.doorDark);
        } else if (kind === 2) {
          rect(x, 104, 42, 30, layer.doorDark);
          rect(x + 2, 106, 38, 26, layer.board);
          layer.papers.forEach(function (color, k) {
            rect(x + 4 + k * 9, 109 + (k % 2) * 6, 7, 9, color);
          });
        } else {
          for (let k = 0; k < 3; k++) {
            const lx = x + k * 13;
            rect(lx, 150, 12, 36, layer.locker);
            for (let v = 0; v < 3; v++) rect(lx + 2, 154 + v * 3, 8, 1, layer.lockerDark);
            rect(lx + 9, 168, 1, 4, layer.lockerDark);
          }
        }
      }
      ctx.restore();

      // Door frame where the corridor begins (moves with the level).
      camPx = Math.round(camera * sx);
      rect(startX - 6, 32, 6, 160, layer.baseboard);
      camPx = saved;
    },

    // City buildings with lit and dark windows.
    skyline: function (layer, left) {
      const first = Math.floor(left / layer.spacing) - 1;
      for (let i = first; i <= first + CONFIG.width / layer.spacing + 2; i++) {
        const w = Math.round(layer.spacing * (0.6 + hash(i, layer.seed) * 0.5));
        const h = Math.round(layer.minH + hash(i, layer.seed + 1) * (layer.maxH - layer.minH));
        const x = i * layer.spacing;
        const top = layer.base - h;
        rect(x, top, w, h, layer.color);
        if (hash(i, layer.seed + 2) > 0.7) rect(x + Math.floor(w / 2), top - 8, 1, 8, layer.color);
        for (let wy = top + 4; wy < layer.base - 6; wy += 6) {
          for (let wx = x + 3; wx + 2 <= x + w - 3; wx += 5) {
            const lit = hash(i * 131 + wy * 7 + wx, layer.seed + 3) > 0.55;
            rect(wx, wy, 2, 3, lit ? layer.window : layer.windowOff);
          }
        }
      }
    },

    // Baku's three Flame Towers, with fire rising through the glass.
    flames: function (layer) {
      const towers = [
        { dx: 0, h: 124, w: 30, lean: 1 },
        { dx: 42, h: 150, w: 36, lean: -1 },
        { dx: 88, h: 112, w: 28, lean: 1 }
      ];
      towers.forEach(function (tower, k) {
        const cx = layer.x + tower.dx;
        for (let yy = 0; yy < tower.h; yy++) {
          const t = yy / tower.h;
          const half = (tower.w / 2) * (1 - Math.pow(t, 2.2)) + 0.5;
          const lean = Math.sin(t * Math.PI * 0.5) * tower.w * 0.45 * tower.lean;
          let color = yy % 5 === 0 ? layer.line : layer.glass;
          const phase = (((yy - clock * 40 + k * 17) % 60) + 60) % 60;
          if (phase < 14) color = layer.fire[phase < 4 ? 2 : phase < 9 ? 1 : 0];
          rect(Math.round(cx + lean - half), layer.base - yy, Math.max(1, Math.round(half * 2)), 1, color);
        }
      });
    },

    // Modern campus buildings with glass bands and trees.
    campus: function (layer, left) {
      const first = Math.max(Math.floor(layer.start / layer.spacing), Math.floor(left / layer.spacing) - 1);
      const last = Math.min(Math.floor(layer.end / layer.spacing), first + Math.ceil(CONFIG.width / layer.spacing) + 2);
      for (let i = first; i <= last; i++) {
        const x = i * layer.spacing;
        const w = 64 + Math.floor(hash(i, 21) * 3) * 8;
        const h = 34 + Math.floor(hash(i, 22) * 3) * 8;
        const top = layer.base - h;
        rect(x, top, w, h, layer.color);
        rect(x, top, w, 2, layer.trim);
        for (let wy = top + 5; wy < layer.base - 8; wy += 9) {
          rect(x + 3, wy, w - 6, 4, layer.glass);
          for (let wx = x + 3; wx < x + w - 3; wx += 7) rect(wx, wy, 1, 4, layer.glassDark);
        }
        rect(x + Math.floor(w / 2) - 5, layer.base - 9, 10, 9, layer.glassDark);
        // A tree between buildings
        const tx = x + w + 12;
        rect(tx + 3, layer.base - 6, 2, 6, layer.trunk);
        circle(tx + 4, layer.base - 11, 6, layer.tree);
      }
    },

    // Circuit board: rows of copper lines with gold pads, and small pulses of
    // data running along them (orange and faster during OVERCLOCK).
    board: function (layer, left) {
      const first = Math.floor(left / layer.spacing) - 1;
      const last = Math.floor((left + CONFIG.width) / layer.spacing);
      const pulse = run.overclock ? layer.hot : layer.pulse;
      const speed = run.overclock ? 260 : 70;
      for (let lane = 0; lane < layer.lanes; lane++) {
        const y = layer.top + lane * layer.gap;
        for (let i = first; i <= last; i++) {
          const n = i * 13 + lane * 7;
          if (hash(n, layer.seed) < 0.35) continue;
          const x0 = i * layer.spacing + 6 + Math.floor(hash(n, layer.seed + 1) * 4) * 8;
          const length = 64 + Math.floor(hash(n, layer.seed + 2) * 6) * 8;
          // Some lines step up by 8 pixels and back down (always up, so lines never touch).
          const jog = hash(n, layer.seed + 3) > 0.55;
          const a = 8 + Math.floor(hash(n, layer.seed + 4) * 3) * 8;
          const m = 8 + Math.floor(hash(n, layer.seed + 5) * 2) * 8;
          if (jog) {
            traceH(x0, y, a, 2, layer.trace, layer.lit, left);
            traceDiagonal(x0 + a, y, 8, -1, layer.trace, layer.lit, left);
            traceH(x0 + a + 8, y - 8, m, 2, layer.trace, layer.lit, left);
            traceDiagonal(x0 + a + 8 + m, y - 8, 8, 1, layer.trace, layer.lit, left);
            traceH(x0 + a + 16 + m, y, length - a - 16 - m, 2, layer.trace, layer.lit, left);
          } else {
            traceH(x0, y, length, 2, layer.trace, layer.lit, left);
          }
          pad(x0, y + 1, layer.pad, layer.litPad, left);
          pad(x0 + length, y + 1, layer.pad, layer.litPad, left);

          // A pulse of data moving along the line.
          if (light) continue;
          const t = (clock * speed + hash(n, layer.seed + 6) * 500) % (length + 160);
          if (t >= length) continue;
          let py = y;
          if (jog) {
            if (t >= a && t < a + 8) py = y - (t - a);
            else if (t >= a + 8 && t < a + 8 + m) py = y - 8;
            else if (t >= a + 8 + m && t < a + 16 + m) py = y - 8 + (t - a - 8 - m);
          }
          rect(x0 + Math.floor(t), Math.round(py), 3, 2, pulse);
        }
      }
    },

    // Parts on the board behind the play area: chips, capacitors and memory slots.
    components: function (layer, left) {
      const first = Math.floor(left / layer.spacing) - 1;
      const last = Math.floor((left + CONFIG.width) / layer.spacing);
      for (let i = first; i <= last; i++) {
        const kind = hash(i, layer.seed);
        const x = i * layer.spacing + Math.floor(hash(i, layer.seed + 1) * 40);
        const y = 52 + Math.floor(hash(i, layer.seed + 2) * 8) * 10;
        if (kind < 0.45) {
          // A square chip with legs on all four sides
          const s = 28 + Math.floor(hash(i, layer.seed + 3) * 3) * 6;
          for (let k = 4; k < s - 3; k += 4) {
            rect(x + k, y - 3, 2, 3, layer.pin);
            rect(x + k, y + s, 2, 3, layer.pin);
            rect(x - 3, y + k, 3, 2, layer.pin);
            rect(x + s, y + k, 3, 2, layer.pin);
          }
          rect(x, y, s, s, layer.edge);
          rect(x + 1, y + 1, s - 2, s - 2, layer.body);
          rect(x + 4, y + 4, 3, 3, layer.mark);
          rect(x + 8, y + s - 8, s - 16, 2, layer.mark);
        } else if (kind < 0.75) {
          // Two round capacitors seen from above
          for (let k = 0; k < 2; k++) {
            const cx = x + 8 + k * 22;
            const cy = y + 10;
            circle(cx, cy, 8, layer.cap);
            circle(cx, cy, 6, layer.capTop);
            rect(cx - 4, cy, 9, 1, layer.cap);
            rect(cx, cy - 4, 1, 9, layer.cap);
          }
        } else {
          // A memory slot
          rect(x, y, 72, 10, layer.edge);
          rect(x + 2, y + 3, 68, 4, layer.body);
          rect(x + 24, y, 3, 10, layer.mark);
          rect(x - 3, y + 1, 3, 8, layer.mark);
          rect(x + 72, y + 1, 3, 8, layer.mark);
        }
      }
    }
  };

  function drawBackground(camera) {
    const theme = level.theme;
    camPx = 0;
    LAYERS.sky(theme.sky);
    theme.layers.forEach(function (layer) {
      const left = camera * (layer.parallax || 0);
      camPx = Math.round(left * sx);
      LAYERS[layer.type](layer, left, camera);
    });
  }

  /* ---------- Blocks, obstacles, chips and flags ---------- */

  function drawBlocks(camera) {
    const theme = level.theme;
    const firstCol = Math.max(0, Math.floor(camera / TILE));
    const lastCol = Math.min(level.cols - 1, Math.floor((camera + CONFIG.width) / TILE));
    for (let c = firstCol; c <= lastCol; c++) {
      for (let r = 0; r < ROWS; r++) {
        if (!solidAt(c, r)) continue;
        // Upper half: the world's ceiling material; lower half: its floor.
        const upper = r < ROWS / 2;
        const m = upper ? theme.ceiling : theme.floor;
        const x = c * TILE;
        const y = r * TILE;
        const odd = (c + r) % 2 === 1;
        rect(x, y, TILE, TILE, m.base);
        if (m.bricks) {
          rect(x, y + 7, TILE, 1, m.detail);
          rect(x + (r % 2 ? 4 : 11), y, 1, 7, m.detail);
          rect(x + (r % 2 ? 10 : 3), y + 8, 1, 8, m.detail);
        } else if (m.checker) {
          rect(x + (odd ? 8 : 0), y, 8, 8, m.detail);
          rect(x + (odd ? 0 : 8), y + 8, 8, 8, m.detail);
        } else if (m.panels) {
          rect(x, y + 15, TILE, 1, m.detail);
          rect(x + 15, y, 1, TILE, m.detail);
        } else if (m.traces) {
          // A copper line across the block and, now and then, a via.
          traceH(x, y + 8, TILE, 1, m.detail, m.lit, camera);
          if ((c * 3 + r) % 4 === 0) rect(x + 5, y + 4, 2, 2, m.via);
        } else {
          rect(x + (odd ? 4 : 10), y + (odd ? 5 : 9), 2, 2, m.detail);
        }

        const openAbove = r > 0 && !solidAt(c, r - 1);
        const openBelow = r < ROWS - 1 && !solidAt(c, r + 1);
        // The side that faces the play area gets the surface colour (grass,
        // tiles, lamps, a glowing edge...); the other side a plain darker edge.
        const face = run.overclock && m.hot ? m.hot : m.face;
        if (openAbove) {
          if (upper) rect(x, y, TILE, 3, m.under);
          else traceH(x, y, TILE, 3, face, m.lit, camera);
          if (!upper && m.faceDark) {
            rect(x + (c * 7) % 13, y + 3, 2, 1, m.faceDark);
            rect(x + (c * 11 + 5) % 14, y + 3, 1, 2, m.faceDark);
          }
        }
        if (openBelow) {
          if (upper) traceH(x, y + TILE - 3, TILE, 3, face, m.lit, camera);
          else rect(x, y + TILE - 3, TILE, 3, m.under);
          if (upper && m.lamp && c % 5 === 0) rect(x + 3, y + TILE - 3, 10, 3, m.lamp);
        }
        if (!solidAt(c - 1, r)) rect(x, y, 2, TILE, m.edge);
        if (!solidAt(c + 1, r) && c < level.cols - 1) rect(x + TILE - 2, y, 2, TILE, m.edge);
      }
    }
  }

  function drawMarkers(camera) {
    const visible = function (x) { return x > camera - TILE * 2 && x < camera + CONFIG.width + TILE; };
    level.hazards.forEach(function (h) {
      if (!visible(h.x)) return;
      let image;
      if (h.kind === 'spike') image = h.up ? level.spikeUp : level.spikeDown;
      else image = h.up ? sprites[h.kind] : sprites[h.kind + 'Down'];
      sprite(image, h.x, h.y);
    });
    level.checkpoints.forEach(function (checkpoint) {
      const x = checkpoint.col * TILE;
      if (visible(x)) sprite(checkpoint.active ? sprites.checkpointOn : sprites.checkpoint, x, (checkpoint.row + 1) * TILE - 32);
    });
    if (level.finish && visible(level.finish.col * TILE)) {
      sprite(sprites.finish, level.finish.col * TILE, (level.finish.row + 1) * TILE - 32);
    }
    level.chips.forEach(function (chip, i) {
      if (chip.taken || !visible(chip.x)) return;
      const bob = Math.round(Math.sin(clock * 4 + i) * 1.5);
      sprite(sprites.chip, chip.x - 5, chip.y - 3 + bob);
      if (Math.floor(clock * 3 + i) % 3 === 0) rect(chip.x + 6, chip.y - 6 + bob, 1, 1, '#ffffff');
    });
  }

  function drawPlayer(x, y) {
    if (player.dead) return;
    // Blink while waiting at a checkpoint.
    if (player.ready > 0 && Math.floor(player.ready * 10) % 2 === 1) return;

    const moving = state !== 'start' && state !== 'ending' && player.grounded && player.ready <= 0;
    let frame = 1; // standing and in the air: legs together
    if (moving) frame = Math.floor(player.runTime / CONFIG.runFrameTime) % 4;
    // Small bounce: the body is 1 pixel higher in the "passing" frames.
    const bob = moving && frame % 2 === 1 ? -player.dir : 0;
    const set = playerSprites(level.theme.playerOutline);
    const image = player.dir > 0 ? set.run[frame] : set.runFlipped[frame];
    sprite(image, x - SPRITE_X - set.pad, y + bob - set.pad);
  }

  function drawParticles() {
    particles.forEach(function (p) {
      rect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2, p.color);
    });
  }

  /* ---------- Inside the PC: the network port, the AI chip, OVERCLOCK ---------- */

  function onScreen(x0, x1, camera) {
    return x1 > camera && x0 < camera + CONFIG.width;
  }

  // Dark opening of the port, behind the player.
  function drawPortInside(camera) {
    level.ports.forEach(function (port) {
      if (!onScreen(port.x0, port.x1, camera)) return;
      const w = port.x1 - port.x0;
      rect(port.x0, port.bottom, w, FLOOR_Y - port.bottom, '#0b1220');
      for (let y = port.bottom + 12; y < FLOOR_Y - 4; y += 14) rect(port.x0, y, w, 1, '#141d33');
    });
  }

  // Metal housing of the port with its latch slot, gold contacts and lights.
  function drawPortHousing(camera) {
    level.ports.forEach(function (port) {
      if (!onScreen(port.x0, port.x1, camera)) return;
      const w = port.x1 - port.x0;
      const h = port.bottom - port.top;
      rect(port.x0, port.top, w, h, '#9ca3af');
      rect(port.x0, port.top, w, 2, '#e5e7eb');
      for (let x = port.x0 + 32; x < port.x1 - 8; x += 32) rect(x, port.top + 4, 1, h - 12, '#8792a2');
      rect(port.x0, port.bottom - 4, w, 4, '#6b7280');
      rect(port.x0, port.top, 3, h, '#d1d5db');
      rect(port.x1 - 3, port.top, 3, h, '#6b7280');
      const middle = port.x0 + Math.floor(w / 2);
      rect(middle - 20, port.bottom - 4, 40, 4, '#374151');
      for (let k = 0; k < 8; k++) rect(port.x1 - 84 + k * 8, port.bottom, 4, 2, '#eab308');
      // Link light (amber) and activity light (blinking green)
      rect(port.x0 + 10, port.bottom - 12, 6, 4, '#f59e0b');
      rect(port.x0 + 20, port.bottom - 12, 6, 4, Math.floor(clock * 6) % 3 ? '#22c55e' : '#14532d');
      // Metal floor plate
      rect(port.x0, FLOOR_Y, w, 3, '#cbd5e1');
      rect(port.x0, FLOOR_Y + 3, w, CONFIG.height - FLOOR_Y - 3, '#6b7280');
    });
  }

  // Letters for the AI chip, 1 = pixel.
  const AI_LETTERS = [
    ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    ['111', '010', '010', '010', '010', '010', '111']
  ];

  // How visible the AI chip is: it appears once OVERCLOCK ends.
  function aiChipAlpha() {
    if (state === 'running' || state === 'paused') return run.calm ? Math.min(1, run.calmTime / 1.2) : 0;
    return 1;
  }

  // Circuit lines fanning out from the chip's left legs across the board
  // (drawn before the blocks, so the floor covers the lowest ones).
  function drawAiLines(camera) {
    const ai = level.ai;
    if (!ai || !onScreen(ai.x - 280, ai.x, camera)) return;
    const alpha = aiChipAlpha();
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    for (let k = 0; k < 7; k++) {
      const ly = ai.y + 10 + k * 7;
      const out = 6 + Math.abs(k - 3) * 4;
      const spread = k < 3 ? -1 : k > 3 ? 1 : 0;   // up for the top legs, down for the bottom ones
      const bend = Math.abs(k - 3) * 12;
      const farY = ly + spread * bend;
      traceH(ai.x - out, ly, out, 2, '#15803d', '#ecfeff', camera);
      if (spread !== 0) traceDiagonal(ai.x - out - bend, farY, bend, -spread, '#15803d', '#ecfeff', camera);
      traceH(ai.x - 260, farY, 260 - out - bend, 2, '#15803d', '#ecfeff', camera);
      pad(ai.x - 260, farY + 1, '#7c6224', '#fde68a', camera);
    }
    ctx.globalAlpha = 1;
  }

  function drawAiChip(camera) {
    const ai = level.ai;
    if (!ai || !onScreen(ai.x - 8, ai.x + ai.size + 8, camera)) return;
    const alpha = aiChipAlpha();
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    const x = ai.x;
    const y = ai.y;
    const s = ai.size;
    const gold = '#d4a72c';

    // Socket, legs and package
    rect(x - 8, y + s - 6, s + 16, 6, '#1f2937');
    rect(x - 8, y + s - 6, s + 16, 1, '#4b5563');
    for (let k = 0; k < 7; k++) {
      rect(x - 4, y + 8 + k * 7, 4, 3, gold);
      rect(x + s, y + 8 + k * 7, 4, 3, gold);
      rect(x + 8 + k * 7, y - 4, 3, 4, gold);
    }
    rect(x, y, s, s - 6, '#374151');
    rect(x + 2, y + 2, s - 4, s - 10, '#111827');

    // The die in the middle glows, brighter once the light has spread.
    const glow = light ? Math.min(1, light.front / 260) : 0;
    const pulse = (Math.sin(clock * 3) + 1) / 2;
    const dx = x + 14;
    const dy = y + 9;
    rect(dx - 2, dy - 2, 40, 40, glow > 0.5 ? '#67e8f9' : '#312e81');
    rect(dx, dy, 36, 36, glow > 0.5 ? '#22d3ee' : '#4338ca');
    rect(dx + 4, dy + 4, 28, 28, glow > 0.5 ? '#a5f3fc' : pulse > 0.5 ? '#6366f1' : '#5b5bd6');
    rect(dx + 8, dy + 8, 20, 20, glow > 0.5 ? '#ecfeff' : '#818cf8');

    // "AI" in pixel letters
    let lx = dx + 9;
    AI_LETTERS.forEach(function (letter) {
      letter.forEach(function (row, ry) {
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] === '1') rect(lx + rx * 2, dy + 11 + ry * 2, 2, 2, glow > 0.5 ? '#0e7490' : '#ffffff');
        }
      });
      lx += letter[0].length * 2 + 2;
    });
    ctx.globalAlpha = 1;
  }

  // A red tint while OVERCLOCK runs; it flashes (2 times a second) during the warning.
  function drawOverclockTint() {
    let alpha = 0;
    if (run.overclock) {
      const warning = run.overclockTime < CONFIG.overclockWarningTime;
      if (warning && !reducedMotion) alpha = Math.floor(run.overclockTime * 4) % 2 ? 0.06 : 0.24;
      else alpha = 0.1;
    } else if (run.calm) {
      alpha = Math.max(0, 0.1 * (1 - run.calmTime / 1.5));
    }
    if (alpha <= 0) return;
    camPx = 0;
    ctx.globalAlpha = alpha;
    rect(0, 0, CONFIG.width, CONFIG.height, '#ef4444');
    ctx.globalAlpha = 1;
  }

  function clampCamera(camera) {
    return Math.max(0, Math.min(level.width - CONFIG.width, camera));
  }

  // One picture of the game: background, blocks, obstacles and the player.
  function drawScene(camera, x, y, withPlayer) {
    drawBackground(camera);
    drawOverclockTint();
    camPx = Math.round(camera * sx);
    drawPortInside(camera);
    drawAiLines(camera);
    drawBlocks(camera);
    drawPortHousing(camera);
    drawAiChip(camera);
    drawMarkers(camera);
    if (withPlayer) drawPlayer(x, y);
    drawParticles();
  }

  function render(alpha) {
    if (ending && ending.cards) {
      drawJourney();
      return;
    }
    const x = player.prevX + (player.x - player.prevX) * alpha;
    const y = player.prevY + (player.y - player.prevY) * alpha;

    // Follow the player, but never show past the level's edges. At the end,
    // glide over to the AI chip instead.
    let camera = clampCamera(x + PLAYER_W / 2 - CONFIG.cameraLead);
    light = null;
    if (ending) {
      const k = Math.min(1, ending.t / ENDING.cameraTime);
      camera = ending.from + (ending.to - ending.from) * k * k * (3 - 2 * k);
      light = { cx: level.ai.x + level.ai.size / 2 - camera, cy: level.ai.y + level.ai.size / 2, front: ending.front };
    }
    lastCamera = camera;

    drawScene(camera, x, y, true);

    // A short flash when the light starts to spread.
    if (ending && !reducedMotion) {
      const flash = 1 - (ending.t - ENDING.lightDelay) / 0.5;
      if (flash > 0 && flash < 1) {
        camPx = 0;
        ctx.globalAlpha = 0.35 * flash;
        rect(0, 0, CONFIG.width, CONFIG.height, '#ecfeff');
        ctx.globalAlpha = 1;
      }
    }
    if (transition) drawTransition();
  }

  /* ---------- From the city to the motherboard ----------
     The picture breaks into bigger and bigger pixels while circuit lines
     grow over it; halfway through, the next world is loaded and the pixels
     shrink back. */

  const pixelCanvas = document.createElement('canvas');

  function pixelate(block) {
    const size = Math.round(block * sx);
    if (size < 2) return;
    const w = Math.ceil(canvas.width / size);
    const h = Math.ceil(canvas.height / size);
    if (pixelCanvas.width !== w || pixelCanvas.height !== h) {
      pixelCanvas.width = w;
      pixelCanvas.height = h;
    }
    const g = pixelCanvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, canvas.width / size, canvas.height / size);
    ctx.drawImage(pixelCanvas, 0, 0, w, h, 0, 0, w * size, h * size);
  }

  function drawTransition() {
    const half = CONFIG.transitionTime / 2;
    const t = transition.t;
    const amount = t < half ? t / half : Math.max(0, (CONFIG.transitionTime - t) / half); // 0 -> 1 -> 0
    pixelate(1 + Math.round(amount * amount * 11));
    camPx = 0;
    ctx.globalAlpha = 0.6 * amount;
    rect(0, 0, CONFIG.width, CONFIG.height, '#052e1f');
    // The lines grow during the first half and fade during the second.
    ctx.globalAlpha = t < half ? 1 : amount;
    const grown = t < half ? amount : 1;
    for (let k = 0; k < 14; k++) {
      const total = grown * (CONFIG.width + 40) * (0.75 + hash(k, 41) * 0.5);
      let x = -4;
      let y = 18 + k * 14;
      let drawn = 0;
      let part = 0;
      while (drawn < total && x < CONFIG.width + 4) {
        if (part % 2 === 0) {
          const length = Math.min(24 + Math.floor(hash(k * 9 + part, 43) * 6) * 8, total - drawn);
          rect(x, y, length, 2, '#34d399');
          x += length;
          drawn += length;
        } else {
          const dy = hash(k * 9 + part, 47) > 0.5 ? 1 : -1;
          for (let j = 0; j < 6 && drawn < total; j++) {
            rect(x, y, 2, 2, '#34d399');
            x++;
            y += dy;
            drawn++;
          }
        }
        part++;
      }
      if (grown < 1) rect(x - 1, y - 1, 4, 4, '#ecfeff');
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- The whole journey ----------
     One picture of each world is drawn off screen; the camera then zooms out
     from the last one until all four are side by side. */

  function makePostcards() {
    const saved = { ctx: ctx, level: level, light: light };
    const cards = worlds.map(function (world, i) {
      const card = document.createElement('canvas');
      card.width = canvas.width;
      card.height = canvas.height;
      ctx = card.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      level = world;
      const last = i === worlds.length - 1;
      const camera = last ? lastCamera : clampCamera(world.postcard);
      light = last && world.ai ? { cx: world.ai.x + world.ai.size / 2 - camera, cy: world.ai.y + world.ai.size / 2, front: 2000 } : null;
      drawScene(camera, player.x, player.y, last);
      return card;
    });
    ctx = saved.ctx;
    level = saved.level;
    light = saved.light;
    return cards;
  }

  function drawJourney() {
    const cards = ending.cards;
    const W = CONFIG.width;
    const H = CONFIG.height;
    const GAP = 20;
    const total = cards.length * W + (cards.length - 1) * GAP;
    const fit = (W - 24) / total;
    let k = Math.min(1, Math.max(0, (ending.t - ENDING.zoomAt) / ENDING.zoomTime));
    k = k * k * (3 - 2 * k);
    const scale = Math.exp(Math.log(fit) * k);
    const along = (1 - scale) / (1 - fit);
    const focus = (total - W / 2) + (total / 2 - (total - W / 2)) * along;

    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = Math.max(1, Math.round(pixelRatio));
    const top = H / 2 - (H / 2) * scale;
    const cardTop = Math.round(top * sy);
    const cardBottom = Math.round((top + H * scale) * sy);
    cards.forEach(function (card, i) {
      const left = (i * (W + GAP) - focus) * scale + W / 2;
      const x0 = Math.round(left * sx);
      const x1 = Math.round((left + W * scale) * sx);
      if (x1 < 0 || x0 > canvas.width) return;
      ctx.drawImage(card, x0, cardTop, x1 - x0, cardBottom - cardTop);
      if (scale < 0.95) ctx.strokeRect(x0 + 0.5, cardTop + 0.5, x1 - x0 - 1, cardBottom - cardTop - 1);
    });
    ctx.imageSmoothingEnabled = false;

    // Names under the pictures once the camera has stopped.
    const labels = Math.min(1, Math.max(0, (ending.t - ENDING.zoomAt - ENDING.zoomTime) / 0.6));
    if (labels > 0) {
      const size = Math.max(Math.round(7 * sy), Math.round(11 * pixelRatio));
      ctx.globalAlpha = labels;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 ' + size + 'px ' + fontFamily;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      worlds.forEach(function (world, i) {
        const center = (i * (W + GAP) + W / 2 - focus) * scale + W / 2;
        ctx.fillText(world.shortName, Math.round(center * sx), cardBottom + Math.round(6 * sy));
      });
      ctx.globalAlpha = 1;
    }
  }

  /* ======================================================================
     Main loop: fixed physics steps, drawing once per screen refresh
     ====================================================================== */

  let lastTime = null;
  let accumulator = 0;
  let shownTime = '';

  function frame(now) {
    requestAnimationFrame(frame);
    if (lastTime === null) lastTime = now;
    const passed = Math.min(CONFIG.maxFrameTime, (now - lastTime) / 1000);
    lastTime = now;
    clock += passed;

    if (state === 'running' || state === 'transition' || state === 'ending') {
      accumulator += passed;
      while (accumulator >= STEP) {
        if (state === 'running') update(STEP);
        else if (state === 'transition') updateTransition(STEP);
        else if (state === 'ending') updateEnding(STEP);
        else break; // the state changed during this frame (paused, results...)
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      if (state === 'between') {
        betweenTimer -= passed;
        if (betweenTimer <= 0) nextWorld();
      }
    }

    const time = formatTime(elapsed);
    if (time !== shownTime) {
      hudTime.textContent = time;
      shownTime = time;
    }
    render(state === 'running' ? accumulator / STEP : 1);
    reportRun();
  }

  // Tells the page when a run starts and stops (the "story:run" event), so
  // js/background.js can hold the network lines still while the game plays.
  // A run is active from the start until the AI chip is reached, except
  // while paused. Only reads the state; the game never depends on it.
  let reportedRun = false;

  function reportRun() {
    const active = state === 'running' || state === 'between' || state === 'transition';
    if (active === reportedRun) return;
    reportedRun = active;
    document.dispatchEvent(new CustomEvent('story:run', { detail: { active: active } }));
  }

  if ('ResizeObserver' in window) {
    new ResizeObserver(resize).observe(canvas);
  } else {
    window.addEventListener('resize', resize);
  }

  resetGame();
  resize();
  showOverlay({ title: 'My Story', text: 'Press Space or tap to start' });
  requestAnimationFrame(frame);
})();
