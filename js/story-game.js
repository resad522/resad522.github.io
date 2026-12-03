/* ==========================================================================
   My Story: gravity-flip runner engine (story.html only)
   --------------------------------------------------------------------------
   The player runs right on their own. Space, a click or a tap flips gravity,
   but only while the player touches the floor or the ceiling. Spikes and
   falling off the screen send the player back to the last checkpoint.

   Settings (CONFIG) and level data (LEVELS) live in js/story-levels.js,
   which is loaded first.

   Sections: sprites, level parsing, game state, physics, input, rendering,
   main loop.
   ========================================================================== */
(function () {
  const stage = document.getElementById('story-game');
  if (!stage || typeof CONFIG === 'undefined' || typeof LEVELS === 'undefined') return;

  const canvas = stage.querySelector('.story-canvas');
  const ctx = canvas.getContext('2d');
  const overlay = stage.querySelector('.story-overlay');
  const overlayTitle = stage.querySelector('.story-overlay-title');
  const overlayText = stage.querySelector('.story-overlay-text');
  const pauseButton = stage.querySelector('.story-pause');
  const status = stage.querySelector('.story-status');

  const TILE = CONFIG.tileSize;
  const ROWS = Math.round(CONFIG.height / TILE);
  const STEP = 1 / CONFIG.stepsPerSecond;
  const EPS = 0.001;

  // The player's hitbox is narrower than the 16 x 24 sprite, so near misses
  // feel fair. The sprite is drawn SPRITE_X pixels to the left of the hitbox.
  const PLAYER_W = 10;
  const PLAYER_H = 24;
  const SPRITE_X = 3;

  // Let the CSS size the stage with the same aspect ratio as the canvas.
  stage.style.setProperty('--game-ratio', CONFIG.width + ' / ' + CONFIG.height);
  stage.style.setProperty('--game-aspect', String(CONFIG.width / CONFIG.height));

  /* ======================================================================
     Sprites
     Pixel art is written as rows of characters. Each character is one
     pixel, coloured from the palette; "." is transparent. Sprites are drawn
     once into small canvases and scaled up without smoothing.
     ====================================================================== */

  const COLORS = {
    sky: '#eef2ff',
    farLine: '#dfe5fd',
    farNode: '#c7d2fe',
    block: '#4f46e5',
    blockDark: '#4338ca',
    blockEdge: '#3730a3',
    blockLight: '#818cf8',
    dust: '#a5b4fc'
  };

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

  // Spikes: two points per tile. The ceiling version is the same, flipped.
  const SPIKE_PALETTE = { D: '#1e293b', L: '#64748b' };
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

  const playerFrames = PLAYER_LEGS.map(function (legs) {
    return makeSprite(PLAYER_TOP.concat(legs), PLAYER_PALETTE);
  });
  const sprites = {
    run: playerFrames,
    runFlipped: playerFrames.map(flipVertically),
    spikeUp: makeSprite(SPIKE, SPIKE_PALETTE),
    spikeDown: null,
    checkpoint: makeSprite(withPole(FLAG), { p: '#64748b', b: '#475569', f: '#cbd5e1', F: '#94a3b8' }),
    checkpointOn: makeSprite(withPole(FLAG), { p: '#64748b', b: '#475569', f: '#06b6d4', F: '#0891b2' }),
    finish: makeSprite(withPole(FINISH_FLAG), { p: '#64748b', b: '#475569', k: '#0f172a', w: '#ffffff' })
  };
  sprites.spikeDown = flipVertically(sprites.spikeUp);

  /* ======================================================================
     Level parsing: join the chunks and find blocks, spikes and markers
     ====================================================================== */

  function spawnAt(col, row) {
    // Stand on the tile below the marker, centred in the column.
    return { x: col * TILE + (TILE - PLAYER_W) / 2, y: (row + 1) * TILE - PLAYER_H };
  }

  function buildLevel(data) {
    const grid = [];
    for (let r = 0; r < ROWS; r++) grid.push('');

    data.chunks.forEach(function (chunk) {
      const width = chunk.rows[0].length;
      if (chunk.rows.length !== ROWS) console.warn('Chunk "' + chunk.name + '" needs ' + ROWS + ' rows.');
      for (let r = 0; r < ROWS; r++) {
        const row = chunk.rows[r] || '';
        if (row.length !== width) console.warn('Chunk "' + chunk.name + '", row ' + r + ' has the wrong length.');
        grid[r] += row.padEnd(width, '.').slice(0, width);
      }
    });

    const cols = grid[0].length;
    const level = {
      name: data.name,
      cols: cols,
      width: cols * TILE,
      solid: new Array(cols * ROWS).fill(false),
      spikes: [],
      checkpoints: [],
      start: spawnAt(1, ROWS - 3),
      finish: null
    };

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = grid[r][c];
        if (ch === '#') level.solid[r * cols + c] = true;
        else if (ch === '^' || ch === 'v') level.spikes.push({ x: c * TILE, y: r * TILE, up: ch === '^' });
        else if (ch === 'P') level.start = spawnAt(c, r);
        else if (ch === 'C') level.checkpoints.push(Object.assign({ col: c, row: r, active: false }, spawnAt(c, r)));
        else if (ch === 'E') level.finish = { col: c, row: r, x: c * TILE + TILE / 2 };
      }
    }
    return level;
  }

  /* ======================================================================
     Game state
     ====================================================================== */

  let level = null;
  let state = 'start';        // start | running | paused | complete
  let respawnPoint = null;
  let particles = [];
  let flipBuffer = 0;         // > 0 while a flip press is waiting for the player to land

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

  function resetLevel() {
    level = buildLevel(LEVELS[0]);
    respawnPoint = level.start;
    particles = [];
    placePlayer(respawnPoint);
    player.ready = 0;
  }

  function showOverlay(title, text) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlay.hidden = false;
  }

  function setPauseButton(paused) {
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.setAttribute('aria-label', paused ? 'Resume game' : 'Pause game');
  }

  function start() {
    state = 'running';
    overlay.hidden = true;
    pauseButton.hidden = false;
    setPauseButton(false);
    say('Game started. Press Space, click or tap to flip gravity.');
  }

  function pause() {
    if (state !== 'running') return;
    state = 'paused';
    setPauseButton(true);
    showOverlay('Paused', 'Press Space or tap to resume');
    say('Paused.');
  }

  function resume() {
    if (state !== 'paused') return;
    state = 'running';
    overlay.hidden = true;
    setPauseButton(false);
    say('Resumed.');
  }

  function complete() {
    state = 'complete';
    if (document.activeElement === pauseButton) stage.focus({ preventScroll: true });
    pauseButton.hidden = true;
    showOverlay('Level complete', 'Press Space or tap to play again');
    say('Level complete.');
  }

  function restart() {
    resetLevel();
    start();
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
    player.dir = -player.dir;
    player.vy = CONFIG.flipSpeed * player.dir;
    player.grounded = false;
    flipBuffer = 0;
    // A little dust where the feet left the surface.
    const footY = player.dir > 0 ? player.y : player.y + PLAYER_H;
    burst(player.x + PLAYER_W / 2, footY, [COLORS.dust], 5, 50, -player.dir);
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function hitSpike() {
    const box = { x: player.x + 1, y: player.y + 1, w: PLAYER_W - 2, h: PLAYER_H - 2 };
    return level.spikes.some(function (spike) {
      if (Math.abs(spike.x - player.x) > TILE * 2) return false;
      // Smaller than the tile: only the pointed part hurts.
      const hit = { x: spike.x + 2, y: spike.up ? spike.y + 8 : spike.y, w: TILE - 4, h: TILE - 8 };
      return overlaps(box, hit);
    });
  }

  function die() {
    player.dead = true;
    player.deadTimer = CONFIG.respawnDelay;
    flipBuffer = 0;
    burst(player.x + PLAYER_W / 2, player.y + PLAYER_H / 2,
      [PLAYER_PALETTE.N, PLAYER_PALETTE.S, PLAYER_PALETTE.H, PLAYER_PALETTE.k], 16, 130, 0);
  }

  function respawn() {
    placePlayer(respawnPoint);
    player.ready = CONFIG.readyTime;
    say('Back to the last checkpoint.');
  }

  function update(dt) {
    if (state !== 'running') return;
    updateParticles(dt);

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
    moveX(CONFIG.runSpeed * dt);
    moveY(player.vy * dt);

    // A flip pressed just before landing happens as soon as the player lands.
    if (flipBuffer > 0 && player.grounded) flip();
    flipBuffer = Math.max(0, flipBuffer - dt);
    player.runTime += dt;

    level.checkpoints.forEach(function (checkpoint) {
      if (!checkpoint.active && player.x >= checkpoint.x) {
        checkpoint.active = true;
        respawnPoint = checkpoint;
        burst(checkpoint.col * TILE + 10, checkpoint.row * TILE - 8, ['#06b6d4', '#67e8f9'], 10, 70, 0);
        say('Checkpoint reached.');
      }
    });

    if (hitSpike() || player.y > CONFIG.height + CONFIG.fallMargin || player.y + PLAYER_H < -CONFIG.fallMargin) {
      die();
      return;
    }

    if (level.finish && player.x >= level.finish.x) complete();
  }

  /* ---------- Particles (dust, checkpoint sparkle, hit) ---------- */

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
    else if (state === 'complete') restart();
    else if (state === 'running' && !player.dead && player.ready <= 0) flipBuffer = CONFIG.flipBuffer;
  }

  stage.addEventListener('pointerdown', function (event) {
    if (event.target.closest('button')) return;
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
    // Let buttons and form fields keep their normal Space and key behaviour.
    if (event.target.closest && event.target.closest('button, input, textarea, select, [contenteditable]')) return;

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
     and sprites stay sharp at any screen size.
     ====================================================================== */

  let sx = 1;
  let sy = 1;
  let camPx = 0;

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
    ctx.imageSmoothingEnabled = false;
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

  function drawBackground(camera) {
    ctx.fillStyle = COLORS.sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Faint circuit lines far away, moving at a third of the speed.
    const far = camera / 3;
    const saved = camPx;
    camPx = Math.round(far * sx);
    const first = Math.floor(far / 48) - 1;
    for (let i = first; i < first + CONFIG.width / 48 + 3; i++) {
      const seed = Math.abs(Math.sin(i * 91.7) * 1000) % 1;
      const y = TILE * 2 + 8 + Math.floor(seed * 8) * TILE;
      const length = 24 + Math.floor(seed * 4) * 12;
      rect(i * 48, y, length, 2, COLORS.farLine);
      rect(i * 48 + length - 2, y - 2, 6, 6, COLORS.farNode);
      if (seed > 0.5) rect(i * 48, y - 12, 2, 12, COLORS.farLine);
    }
    camPx = saved;
  }

  function drawBlocks(camera) {
    const firstCol = Math.max(0, Math.floor(camera / TILE));
    const lastCol = Math.min(level.cols - 1, Math.floor((camera + CONFIG.width) / TILE));
    for (let c = firstCol; c <= lastCol; c++) {
      for (let r = 0; r < ROWS; r++) {
        if (!solidAt(c, r)) continue;
        const x = c * TILE;
        const y = r * TILE;
        rect(x, y, TILE, TILE, COLORS.block);
        // Small pixel pattern inside each block.
        rect(x + ((c + r) % 2 ? 4 : 10), y + ((c + r) % 2 ? 5 : 9), 2, 2, COLORS.blockDark);
        // Light edge on open faces, dark edge on the sides of gaps.
        if (!solidAt(c, r - 1) && r > 0) rect(x, y, TILE, 2, COLORS.blockLight);
        if (!solidAt(c, r + 1) && r < ROWS - 1) rect(x, y + TILE - 2, TILE, 2, COLORS.blockLight);
        if (!solidAt(c - 1, r)) rect(x, y, 2, TILE, COLORS.blockEdge);
        if (!solidAt(c + 1, r) && c < level.cols - 1) rect(x + TILE - 2, y, 2, TILE, COLORS.blockEdge);
      }
    }
  }

  function drawMarkers(camera) {
    const visible = function (x) { return x > camera - TILE * 2 && x < camera + CONFIG.width + TILE; };
    level.spikes.forEach(function (spike) {
      if (visible(spike.x)) sprite(spike.up ? sprites.spikeUp : sprites.spikeDown, spike.x, spike.y);
    });
    level.checkpoints.forEach(function (checkpoint) {
      const x = checkpoint.col * TILE;
      if (visible(x)) sprite(checkpoint.active ? sprites.checkpointOn : sprites.checkpoint, x, (checkpoint.row + 1) * TILE - 32);
    });
    if (level.finish && visible(level.finish.col * TILE)) {
      sprite(sprites.finish, level.finish.col * TILE, (level.finish.row + 1) * TILE - 32);
    }
  }

  function drawPlayer(x, y) {
    if (player.dead) return;
    // Blink while waiting at a checkpoint.
    if (player.ready > 0 && Math.floor(player.ready * 10) % 2 === 1) return;

    let frame = 1; // standing and in the air: legs together
    if (state !== 'start' && player.grounded && player.ready <= 0) {
      frame = Math.floor(player.runTime / CONFIG.runFrameTime) % 4;
    }
    // Small bounce: the body is 1 pixel higher in the "passing" frames.
    const bob = (state !== 'start' && player.grounded && frame % 2 === 1) ? -player.dir : 0;
    const image = player.dir > 0 ? sprites.run[frame] : sprites.runFlipped[frame];
    sprite(image, x - SPRITE_X, y + bob);
  }

  function drawParticles() {
    particles.forEach(function (p) {
      rect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2, p.color);
    });
  }

  function render(alpha) {
    const x = player.prevX + (player.x - player.prevX) * alpha;
    const y = player.prevY + (player.y - player.prevY) * alpha;

    // Follow the player, but never show past the level's edges.
    let camera = x + PLAYER_W / 2 - CONFIG.cameraLead;
    camera = Math.max(0, Math.min(level.width - CONFIG.width, camera));

    camPx = 0;
    drawBackground(camera);
    camPx = Math.round(camera * sx);
    drawBlocks(camera);
    drawMarkers(camera);
    drawPlayer(x, y);
    drawParticles();
  }

  /* ======================================================================
     Main loop: fixed physics steps, drawing once per screen refresh
     ====================================================================== */

  let lastTime = null;
  let accumulator = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    if (lastTime === null) lastTime = now;
    const elapsed = Math.min(CONFIG.maxFrameTime, (now - lastTime) / 1000);
    lastTime = now;

    if (state === 'running') {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        update(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    render(state === 'running' ? accumulator / STEP : 1);
  }

  if ('ResizeObserver' in window) {
    new ResizeObserver(resize).observe(canvas);
  } else {
    window.addEventListener('resize', resize);
  }

  resetLevel();
  resize();
  showOverlay('My Story', 'Press Space or tap to start');
  requestAnimationFrame(frame);
})();
