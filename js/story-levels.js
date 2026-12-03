/* ==========================================================================
   My Story: settings, level pieces and worlds (story.html only)
   --------------------------------------------------------------------------
   Loaded before js/story-game.js, which reads CONFIG, CHUNKS and WORLDS.
   All distances are in game pixels: the canvas is CONFIG.width x
   CONFIG.height game pixels and is scaled up to fit the screen.
   ========================================================================== */

/* ---------- Tunable values ---------- */
const CONFIG = {
  // Canvas size in game pixels. The aspect ratio on screen follows these.
  width: 400,
  height: 224,
  tileSize: 16,            // one character in a chunk row = one 16 x 16 tile

  // Movement (pixels per second, pixels per second squared)
  runSpeed: 140,           // used if a world has no runSpeed of its own
  gravity: 1500,           // pull towards the floor (or the ceiling after a flip)
  maxFallSpeed: 480,
  flipSpeed: 140,          // starting speed towards the new side when gravity flips
  flipBuffer: 0.12,        // s: a flip pressed this long before landing still counts

  // Timing
  stepsPerSecond: 120,     // fixed physics timestep, so speed does not depend on FPS
  maxFrameTime: 0.25,      // s: longest frame the game will catch up on
  runFrameTime: 0.09,      // s per frame of the 4-frame running animation
  respawnDelay: 0.6,       // s between hitting an obstacle and reappearing
  readyTime: 0.5,          // s the player waits at a checkpoint before running again
  worldCompleteTime: 4.5,  // s the "world complete" card stays before the next world

  // Inside the PC: OVERCLOCK and the ending
  speedChange: 45,         // px/s per second: how quickly the run speed eases to a new value
  overclockWarningTime: 2.4, // s the OVERCLOCK warning flashes
  messageTime: 4,          // s a message (like the one in the network port) stays on screen
  transitionTime: 2.6,     // s for the city to turn into pixels and circuit lines
  lightSpreadTime: 2.4,    // s for the light to spread along the circuit lines
  zoomOutTime: 5,          // s for the camera to zoom out over the whole journey

  // Camera and limits
  cameraLead: 120,         // how far from the left edge the player runs
  fallMargin: 32           // px past the top or bottom edge that counts as falling off
};

/* ---------- Level pieces (chunks) ----------
   A world is a list of chunk names, joined from left to right. Every chunk
   has 14 rows (CONFIG.height / CONFIG.tileSize), and all rows in a chunk
   have the same length. Rows 0-1 are the ceiling, rows 12-13 the floor.

   #  solid block (floor, ceiling or platform)
   ^  spike on the floor, pointing up        (drawn in the world's style)
   v  spike under the ceiling, pointing down
   b  stack of books   (on the floor, or hanging from the ceiling)
   d  school desk      (on the floor, or hanging from the ceiling)
   c  capacitor        (on the floor, or hanging from the ceiling)
   i  computer chip    (on the floor, or hanging from the ceiling)
   M  memory chip to collect
   P  player start (stands on the block below)
   C  checkpoint (place it above a floor block)
   N  network port: put it right under the port's metal housing (a row of
      blocks); "Currently building: Nannyhere backend" appears here
   O  OVERCLOCK starts here: a warning flashes and the speed goes up
      (put a checkpoint before it)
   X  OVERCLOCK ends here: everything calms down and the AI chip appears
   E  end of the world
   A  the AI chip at the end of the last world (stands on the block below)
   .  empty space                                                          */
const CHUNKS = {
  /* ----- Basic pieces, used in every world ----- */
  start: [
    '############',
    '############',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '...P........',
    '############',
    '############'
  ],
  flat8: [
    '########',
    '########',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '########',
    '########'
  ],
  flat12: [
    '############',
    '############',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '############',
    '############'
  ],
  checkpoint: [
    '##########',
    '##########',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '....C.....',
    '##########',
    '##########'
  ],
  end: [
    '##########################',
    '##########################',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '......E...................',
    '##########################',
    '##########################'
  ],

  /* ----- Gaps ----- */
  gapFloorWide: [            // long run-up: the first flip of the game
    '################',
    '################',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '########...#####',
    '########...#####'
  ],
  gapCeilWide: [
    '########...#####',
    '########...#####',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '################',
    '################'
  ],
  gapFloor3: [
    '##########',
    '##########',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '####...###',
    '####...###'
  ],
  gapFloor4: [
    '###########',
    '###########',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '####....###',
    '####....###'
  ],
  gapFloor5: [
    '############',
    '############',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '####.....###',
    '####.....###'
  ],
  gapCeil3: [
    '####...###',
    '####...###',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '##########',
    '##########'
  ],
  gapCeil4: [
    '####....###',
    '####....###',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    '###########',
    '###########'
  ],

  /* ----- Spikes (rocks in Dasta Kend, books in School, metal in the city) ----- */
  hazFloor1: [
    '########',
    '########',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '....^...',
    '########',
    '########'
  ],
  hazFloor2: [
    '########',
    '########',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '....^^..',
    '########',
    '########'
  ],
  hazFloor3: [
    '##########',
    '##########',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '...^^^....',
    '##########',
    '##########'
  ],
  hazCeil1: [
    '########',
    '########',
    '....v...',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '########',
    '########'
  ],
  hazCeil2: [
    '########',
    '########',
    '....vv..',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '########',
    '########'
  ],
  hazCeil3: [
    '##########',
    '##########',
    '...vvv....',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '##########',
    '##########'
  ],
  weave: [                   // floor spikes, then ceiling spikes
    '####################',
    '####################',
    '..........vvv.......',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '..^^^...............',
    '####################',
    '####################'
  ],
  weaveTight: [              // floor, ceiling, floor: three flips in a row
    '################',
    '################',
    '.......vvv......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..^^^.......^^^.',
    '################',
    '################'
  ],

  /* ----- Memory chips ----- */
  chipFloor: [
    '########',
    '########',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '....M...',
    '########',
    '########'
  ],
  chipCeil: [
    '########',
    '########',
    '....M...',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '########',
    '########'
  ],
  chipBetween: [             // the chip floats mid-air: flip at the right moment
    '##############',
    '##############',
    '..........vv..',
    '..............',
    '..............',
    '..............',
    '..............',
    '.....M........',
    '..............',
    '..............',
    '..............',
    '....^^........',
    '##############',
    '##############'
  ],

  /* ----- School: desks, books and shelves ----- */
  desk: [
    '##########',
    '##########',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '.....d....',
    '##########',
    '##########'
  ],
  books: [
    '##########',
    '##########',
    '.......b..',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '...b......',
    '##########',
    '##########'
  ],
  deskRow: [
    '################',
    '################',
    '..........bb....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '...dd...........',
    '################',
    '################'
  ],
  library: [
    '##################',
    '##################',
    '........bb........',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..bb..........bb..',
    '##################',
    '##################'
  ],
  deskGap: [
    '##############',
    '##############',
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..d...........',
    '#######...####',
    '#######...####'
  ],
  shelfBooks: [              // books under a shelf: flip up and run on its underside
    '####################',
    '####################',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....############....',
    '....................',
    '....................',
    '....................',
    '..........b.........',
    '####################',
    '####################'
  ],
  shelfChip: [               // the chip is under the shelf: only reachable from the floor
    '####################',
    '####################',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....############....',
    '..........M.........',
    '....................',
    '....................',
    '....................',
    '####################',
    '####################'
  ],

  /* ----- City: rooftops and long gaps ----- */
  rooftop: [                 // drop onto the roof, then flip back up to the ceiling
    '#########....###########',
    '#########....###########',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '.......#########........',
    '........................',
    '........................',
    '........................',
    '........................',
    '####................####',
    '####................####'
  ],
  rooftopChip: [             // the chip waits above the end of the roof
    '#########....###########',
    '#########....###########',
    '........................',
    '........................',
    '........................',
    '..............M.........',
    '........................',
    '.......#########........',
    '........................',
    '........................',
    '........................',
    '........................',
    '####................####',
    '####................####'
  ],
  cityRun: [                 // floor gap, ceiling gap, floor gap
    '##########....########',
    '##########....########',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '###....#########....##',
    '###....#########....##'
  ],

  /* ----- Inside the PC: chips and capacitors on the motherboard ----- */
  pcbChip: [
    '##########',
    '##########',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '.....i....',
    '##########',
    '##########'
  ],
  pcbCaps: [
    '##########',
    '##########',
    '.......c..',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '..........',
    '...c......',
    '##########',
    '##########'
  ],
  pcbRow: [
    '################',
    '################',
    '..........cc....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '...ii...........',
    '################',
    '################'
  ],
  pcbWeave: [
    '################',
    '################',
    '.........ii.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..cc............',
    '################',
    '################'
  ],
  port: [                    // run through the network port; a memory chip waits on its roof
    '########################',
    '########################',
    '.c...################...',
    '.....################...',
    '.....################...',
    '.....################...',
    '.......N....M...........',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '########################',
    '########################'
  ],

  /* ----- OVERCLOCK: fast obstacles from the floor and the ceiling ----- */
  ocStart: [                 // its own checkpoint, then the warning
    '########################',
    '########################',
    '........................',
    '........................',
    '........................',
    '........................',
    '........O...............',
    '........................',
    '........................',
    '........................',
    '........................',
    '...C....................',
    '########################',
    '########################'
  ],
  ocA: [
    '################',
    '################',
    '............cc..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '....ii..........',
    '################',
    '################'
  ],
  ocB: [
    '################',
    '################',
    '.............i..',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '####....########',
    '####....########'
  ],
  ocC: [                     // flip up early and stay on the ceiling
    '####################',
    '####################',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....ii...c...i......',
    '####################',
    '####################'
  ],
  ocD: [
    '################',
    '################',
    '...cc...........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '##########....##',
    '##########....##'
  ],
  ocChip: [                  // the chip floats mid-air: flip up early to pass through it
    '####################',
    '####################',
    '....i...............',
    '....................',
    '....................',
    '....................',
    '....................',
    '............M.......',
    '....................',
    '....................',
    '....................',
    '...............cc...',
    '####################',
    '####################'
  ],
  ocE: [
    '##################',
    '##################',
    '...ii.............',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '...........c......',
    '##################',
    '##################'
  ],
  ocF: [
    '################',
    '################',
    '...c............',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..........ii....',
    '################',
    '################'
  ],
  ocG: [
    '####....########',
    '####....########',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '...........c....',
    '################',
    '################'
  ],
  ocH: [
    '################',
    '################',
    '...cc...........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '################',
    '################'
  ],

  /* ----- The end of the journey ----- */
  calm: [                    // OVERCLOCK ends: the speed drops and the AI chip appears
    '########################',
    '########################',
    '........................',
    '........................',
    '........................',
    '........................',
    '..X.....................',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
    '########################',
    '########################'
  ],
  aiEnd: [
    '##########################',
    '##########################',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '..........................',
    '........A.................',
    '##########################',
    '##########################'
  ]
};

/* ---------- Worlds ----------
   Each world has a name for the HUD, a short name for the journey view at
   the end, its own run speed, the line shown when it is complete, a list of
   chunks, and a theme: sky colours, block materials, the look of its spikes
   and the background layers (drawn back to front; parallax 0 = fixed,
   1 = moves with the level). "postcard" is where the camera stands (in
   pixels from the start) for this world's picture in the journey view. */
const WORLDS = [
  {
    name: 'Dasta Kend',
    shortName: 'Dasta Kend',
    postcard: 0,
    runSpeed: 120,
    endText: 'Dasta Kend, Nakhchivan — where it started.',
    chunks: [
      'start', 'flat8', 'gapFloorWide', 'flat8', 'gapCeilWide', 'chipFloor', 'flat8',
      'hazFloor1', 'flat8', 'gapFloor3', 'chipCeil', 'hazCeil1', 'flat8',
      'checkpoint',
      'hazFloor3', 'flat8', 'gapCeil3', 'flat8', 'chipBetween', 'flat8', 'gapFloor4',
      'hazCeil3', 'flat8', 'end'
    ],
    theme: {
      sky: ['#3b2a5c', '#5a3468', '#7e406f', '#a84d6f', '#d0636a', '#ec8a5c', '#f6b36b', '#f9d38a'],
      playerOutline: '#fff1d6',
      floor: { base: '#7a4e2d', detail: '#64401f', edge: '#523318', face: '#7aa34a', faceDark: '#5d8436', under: '#5e3b20' },
      ceiling: { base: '#8a7d72', detail: '#6f645b', edge: '#5b5149', face: '#a3958a', under: '#6f645b', bricks: true },
      spike: { dark: '#4a3b34', light: '#a08f82' },
      layers: [
        { type: 'sun', parallax: 0.03, x: 300, y: 112, r: 22, color: '#ffe7a3', glow: '#fbcf86' },
        { type: 'clouds', parallax: 0.08, y: 58, spacing: 150, seed: 3, color: '#f4a3a0' },
        { type: 'mountains', parallax: 0.12, base: 182, minH: 44, maxH: 86, spacing: 120, seed: 1, color: '#a15a66', shade: '#8a4a5a' },
        { type: 'mountains', parallax: 0.28, base: 190, minH: 22, maxH: 54, spacing: 90, seed: 7, color: '#74405a', shade: '#62354d' },
        { type: 'village', parallax: 0.55, base: 192, spacing: 46, seed: 11,
          wall: '#c9a27a', shade: '#a9825c', roof: '#7a5238', window: '#ffd27a', door: '#5a3a28',
          tree: '#3e5f3a', trunk: '#4a3426' }
      ]
    }
  },
  {
    name: 'School',
    shortName: 'School',
    postcard: 0,
    runSpeed: 135,
    endText: '2024 — graduated with a score of 648.',
    chunks: [
      'start', 'flat12', 'flat8', 'desk', 'flat8', 'books', 'chipFloor', 'gapFloor3', 'flat8',
      'deskRow', 'chipCeil',
      'checkpoint',
      'shelfBooks', 'flat8', 'gapCeil4', 'library', 'flat8', 'shelfChip', 'deskGap',
      'hazCeil2', 'flat8', 'end'
    ],
    theme: {
      sky: ['#a7d8ff', '#b9e0ff', '#cbe8ff', '#dcf0ff', '#ecf7ff'],
      playerOutline: null,
      floor: { base: '#c9b8a0', detail: '#b8a68c', edge: '#9c8a72', face: '#e6dccb', under: '#a8957b', checker: true },
      ceiling: { base: '#e2e8f0', detail: '#cbd5e1', edge: '#94a3b8', face: '#f8fafc', under: '#cbd5e1', panels: true, lamp: '#fff3b0' },
      spike: { dark: '#334155', light: '#94a3b8' },
      layers: [
        { type: 'clouds', parallax: 0.1, y: 60, spacing: 130, seed: 5, color: '#ffffff' },
        { type: 'school', parallax: 0.45, x: 110, width: 250, height: 118, base: 192,
          wall: '#e9d8b4', trim: '#c9b48a', roof: '#a0523d', window: '#7fb3d5', frame: '#ffffff', door: '#6b4226' },
        { type: 'corridor', from: 30, parallax: 0.7, spacing: 74, seed: 5,
          wall: '#f4ead5', wainscot: '#8fb8c9', rail: '#6f9cb0', baseboard: '#5f7f8c',
          frame: '#ffffff', glass: '#bfe3ff', door: '#a8754a', doorDark: '#8a5d38',
          board: '#c79a63', papers: ['#ffffff', '#ffe08a', '#ffb4b4', '#a8d8ff'],
          locker: '#7fa8bf', lockerDark: '#6b93aa' }
      ]
    }
  },
  {
    name: 'ADA University, Baku',
    shortName: 'ADA University',
    postcard: 1344,
    runSpeed: 150,
    endText: '2024 — started Computer Engineering at ADA University.',
    chunks: [
      'start', 'flat8', 'gapFloor4', 'gapCeil4', 'weave', 'cityRun', 'chipCeil', 'flat8',
      'checkpoint',
      'rooftop', 'weaveTight', 'chipBetween', 'flat8', 'rooftopChip', 'gapFloor5',
      'hazCeil3', 'hazFloor2', 'hazCeil2', 'flat8', 'end'
    ],
    theme: {
      sky: ['#1b1745', '#241f5c', '#2f2a74', '#3f358a', '#5a439c', '#7c4fa8', '#a35aa9', '#c86aa3'],
      playerOutline: '#e0e7ff',
      floor: { base: '#475569', detail: '#3c4858', edge: '#334155', face: '#94a3b8', under: '#3c4858' },
      ceiling: { base: '#2b3445', detail: '#3a4558', edge: '#1f2735', face: '#64748b', under: '#1f2735' },
      spike: { dark: '#94a3b8', light: '#f1f5f9' },
      layers: [
        { type: 'stars', count: 46, maxY: 120, seed: 2, color: '#e0e7ff' },
        { type: 'flames', parallax: 0.1, x: 250, base: 192, glass: '#27306b', line: '#34408a',
          fire: ['#f59e0b', '#fb923c', '#fde68a'] },
        { type: 'skyline', parallax: 0.25, base: 192, spacing: 30, minH: 30, maxH: 70, seed: 4,
          color: '#2a2d66', window: '#f5c56b', windowOff: '#363a7a' },
        { type: 'skyline', parallax: 0.45, base: 192, spacing: 38, minH: 24, maxH: 64, seed: 9,
          color: '#1c1f4d', window: '#fde68a', windowOff: '#2a2e66' },
        { type: 'campus', parallax: 0.6, start: 900, end: 2500, base: 192, spacing: 96,
          color: '#3b4a6b', glass: '#7cc4f0', glassDark: '#4f8fc0', trim: '#e2e8f0', tree: '#2f5d50', trunk: '#3b2f2a' }
      ]
    }
  },
  {
    // The last world: no "complete" card. It ends at the AI chip (A), followed
    // by the light, "Next stop: AI hardware.", the journey view and the results.
    name: 'Inside the PC',
    shortName: 'Inside the PC',
    intro: 'pixels',         // the city turns into pixels and circuit lines first
    runSpeed: 150,
    overclockSpeed: 190,     // speed during OVERCLOCK (between O and X)
    calmSpeed: 100,          // speed after X, on the way to the AI chip
    chunks: [
      'start', 'flat8', 'pcbChip', 'flat8', 'pcbCaps', 'gapFloor4', 'chipCeil', 'pcbRow',
      'gapCeil4', 'rooftop', 'flat8', 'pcbWeave', 'port',
      'checkpoint',
      'cityRun', 'pcbRow', 'gapFloor5', 'pcbCaps', 'flat8',
      'ocStart', 'ocA', 'ocB', 'ocC', 'ocD', 'ocChip', 'ocE', 'ocF', 'ocG', 'ocH', 'ocA', 'ocB',
      'calm', 'aiEnd'
    ],
    theme: {
      sky: ['#063223'],      // the board itself: one flat colour
      playerOutline: '#bbf7d0',
      // traces: copper lines on the blocks; lit: their colour once the light
      // reaches them; hot: the glowing edge during OVERCLOCK.
      floor: { base: '#0f3f2c', detail: '#a16207', via: '#ca8a04', edge: '#04261a', face: '#34d399',
        under: '#0a3021', traces: true, lit: '#ecfeff', hot: '#fb7185' },
      ceiling: { base: '#0d3a29', detail: '#a16207', via: '#ca8a04', edge: '#04261a', face: '#34d399',
        under: '#0a3021', traces: true, lit: '#ecfeff', hot: '#fb7185' },
      spike: { dark: '#94a3b8', light: '#e2e8f0' },
      layers: [
        { type: 'board', parallax: 0.3, top: 40, gap: 16, lanes: 9, spacing: 150, seed: 6,
          trace: '#0f5e40', pad: '#7c6224', pulse: '#6ee7b7', hot: '#fb923c', lit: '#a5f3fc', litPad: '#fde68a' },
        { type: 'components', parallax: 0.55, spacing: 124, seed: 8,
          body: '#0a1f17', edge: '#1d4434', pin: '#4b6a5c', mark: '#2c5546', cap: '#1d2b4d', capTop: '#33456f' }
      ]
    }
  }
];
