/* ==========================================================================
   My Story: gravity-flip runner engine (story.html only)
   --------------------------------------------------------------------------
   The player runs right on their own. Space, a click or a tap flips gravity,
   but only while the player touches the floor or the ceiling. Obstacles and
   falling off the screen send the player back to the last checkpoint.
   The game is played in worlds, one after another; each world has memory
   chips to collect, a checkpoint in the middle and a short "world complete"
   card at the end.

   Settings (CONFIG), level pieces (CHUNKS) and worlds (WORLDS) live in
   js/story-levels.js, which is loaded first.

   Sections: sprites, level parsing, game state, physics, input, rendering
   (blocks, obstacles, background layers), main loop.
   ========================================================================== */
(function () {
  const stage = document.getElementById('story-game');
  if (!stage || typeof CONFIG === 'undefined' || typeof CHUNKS === 'undefined' || typeof WORLDS === 'undefined') return;

  const canvas = stage.querySelector('.story-canvas');
  const ctx = canvas.getContext('2d');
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
    chip: makeSprite(CHIP, CHIP_PALETTE),
    checkpoint: makeSprite(withPole(FLAG), { p: '#64748b', b: '#475569', f: '#cbd5e1', F: '#94a3b8' }),
    checkpointOn: makeSprite(withPole(FLAG), { p: '#64748b', b: '#475569', f: '#06b6d4', F: '#0891b2' }),
    finish: makeSprite(withPole(FINISH_FLAG), { p: '#64748b', b: '#475569', k: '#0f172a', w: '#ffffff' })
  };
  sprites.booksDown = flipVertically(sprites.books);
  sprites.deskDown = flipVertically(sprites.desk);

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
    const world = {
      index: index,
      name: data.name,
      endText: data.endText,
      runSpeed: data.runSpeed || CONFIG.runSpeed,
      theme: data.theme,
      cols: cols,
      width: cols * TILE,
      solid: new Array(cols * ROWS).fill(false),
      hazards: [],
      chips: [],
      checkpoints: [],
      start: spawnAt(1, ROWS - 3),
      finish: null
    };
    const isSolid = function (c, r) { return r >= 0 && r < ROWS && grid[r][c] === '#'; };

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = grid[r][c];
        const x = c * TILE;
        const y = r * TILE;
        if (ch === '#') world.solid[r * cols + c] = true;
        else if (ch === '^' || ch === 'v') world.hazards.push({ kind: 'spike', x: x, y: y, up: ch === '^' });
        else if (ch === 'b' || ch === 'd') {
          // Books and desks stand on whatever is next to them: the floor or the ceiling.
          const up = isSolid(c, r + 1) || !isSolid(c, r - 1);
          world.hazards.push({ kind: ch === 'b' ? 'books' : 'desk', x: x, y: y, up: up });
        }
        else if (ch === 'M') world.chips.push({ x: x + TILE / 2, y: y + TILE / 2, taken: false });
        else if (ch === 'P') world.start = spawnAt(c, r);
        else if (ch === 'C') world.checkpoints.push(Object.assign({ col: c, row: r, active: false }, spawnAt(c, r)));
        else if (ch === 'E') world.finish = { col: c, row: r, x: c * TILE + TILE / 2 };
      }
    }

    // Chips in the order the player meets them.
    world.chips.sort(function (a, b) { return a.x - b.x; });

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
  let state = 'start';        // start | running | paused | between | finished
  let respawnPoint = null;
  let particles = [];
  let flipBuffer = 0;         // > 0 while a flip press is waiting for the player to land
  let elapsed = 0;            // s of play, shown in the HUD
  let betweenTimer = 0;       // s left on the "world complete" card
  let totalChips = 0;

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

  function loadWorld(index) {
    worldIndex = index;
    level = worlds[index];
    respawnPoint = level.start;
    particles = [];
    placePlayer(respawnPoint);
    player.ready = 0;
    updateHud();
  }

  function resetGame() {
    worlds = WORLDS.map(buildWorld);
    totalChips = worlds.reduce(function (sum, w) { return sum + w.chips.length; }, 0);
    elapsed = 0;
    loadWorld(0);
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
    if (worldIndex + 1 >= worlds.length) {
      finish();
      return;
    }
    loadWorld(worldIndex + 1);
    player.ready = CONFIG.readyTime;
    state = 'running';
    overlay.hidden = true;
    pauseButton.hidden = false;
    setPauseButton(false);
    say('World ' + (worldIndex + 1) + ': ' + level.name + '.');
  }

  function finish() {
    state = 'finished';
    hidePauseButton();
    showOverlay({
      eyebrow: 'All ' + worlds.length + ' worlds complete',
      title: 'Time ' + formatTime(elapsed),
      note: 'Memory chips: ' + chipsCollected() + '/' + totalChips,
      text: 'Press Space or tap to play again',
      card: true
    });
    say('All worlds complete. Time ' + formatTime(elapsed) + '. Memory chips: ' + chipsCollected() + ' of ' + totalChips + '.');
  }

  function restart() {
    resetGame();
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
    elapsed += dt;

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
    moveX(level.runSpeed * dt);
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

    if (hitHazard() || player.y > CONFIG.height + CONFIG.fallMargin || player.y + PLAYER_H < -CONFIG.fallMargin) {
      die();
      return;
    }

    if (level.finish && player.x >= level.finish.x) completeWorld();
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
    else if (state === 'finished') restart();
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
     and sprites stay sharp at any screen size. camPx is the horizontal
     scroll in device pixels; background layers set their own camPx for
     parallax.
     ====================================================================== */

  let sx = 1;
  let sy = 1;
  let camPx = 0;
  let clock = 0;              // s, for background animations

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

  // A filled pixel circle.
  function circle(cx, cy, r, color) {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      rect(cx - half, cy + dy, half * 2, 1, color);
    }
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
      if (clipLeft >= canvas.width) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(Math.max(0, clipLeft), 0, canvas.width, canvas.height);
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
        } else {
          rect(x + (odd ? 4 : 10), y + (odd ? 5 : 9), 2, 2, m.detail);
        }

        const openAbove = r > 0 && !solidAt(c, r - 1);
        const openBelow = r < ROWS - 1 && !solidAt(c, r + 1);
        // The side that faces the play area gets the surface colour (grass,
        // tiles, lamps...); the other side a plain darker edge.
        if (openAbove) {
          rect(x, y, TILE, 3, upper ? m.under : m.face);
          if (!upper && m.faceDark) {
            rect(x + (c * 7) % 13, y + 3, 2, 1, m.faceDark);
            rect(x + (c * 11 + 5) % 14, y + 3, 1, 2, m.faceDark);
          }
        }
        if (openBelow) {
          rect(x, y + TILE - 3, TILE, 3, upper ? m.face : m.under);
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
      if (h.kind === 'books') image = h.up ? sprites.books : sprites.booksDown;
      else if (h.kind === 'desk') image = h.up ? sprites.desk : sprites.deskDown;
      else image = h.up ? level.spikeUp : level.spikeDown;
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

    const moving = state !== 'start' && player.grounded && player.ready <= 0;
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

  function render(alpha) {
    const x = player.prevX + (player.x - player.prevX) * alpha;
    const y = player.prevY + (player.y - player.prevY) * alpha;

    // Follow the player, but never show past the level's edges.
    let camera = x + PLAYER_W / 2 - CONFIG.cameraLead;
    camera = Math.max(0, Math.min(level.width - CONFIG.width, camera));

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
  let shownTime = '';

  function frame(now) {
    requestAnimationFrame(frame);
    if (lastTime === null) lastTime = now;
    const passed = Math.min(CONFIG.maxFrameTime, (now - lastTime) / 1000);
    lastTime = now;
    clock += passed;

    if (state === 'running') {
      accumulator += passed;
      while (accumulator >= STEP) {
        update(STEP);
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
