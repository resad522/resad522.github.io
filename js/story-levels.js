/* ==========================================================================
   My Story: settings and level data (story.html only)
   --------------------------------------------------------------------------
   Loaded before js/story-game.js, which reads CONFIG and LEVELS.
   All distances are in game pixels: the canvas is CONFIG.width x
   CONFIG.height game pixels and is scaled up to fit the screen.
   ========================================================================== */

/* ---------- Tunable values ---------- */
const CONFIG = {
  // Canvas size in game pixels. The aspect ratio on screen follows these.
  width: 400,
  height: 224,
  tileSize: 16,            // one character in a level row = one 16 x 16 tile

  // Movement (pixels per second, pixels per second squared)
  runSpeed: 140,           // the player runs right at this speed
  gravity: 1500,           // pull towards the floor (or the ceiling after a flip)
  maxFallSpeed: 480,
  flipSpeed: 140,          // starting speed towards the new side when gravity flips
  flipBuffer: 0.12,        // s: a flip pressed this long before landing still counts

  // Timing
  stepsPerSecond: 120,     // fixed physics timestep, so speed does not depend on FPS
  maxFrameTime: 0.25,      // s: longest frame the game will catch up on
  runFrameTime: 0.09,      // s per frame of the 4-frame running animation
  respawnDelay: 0.6,       // s between hitting a hazard and reappearing
  readyTime: 0.5,          // s the player waits at the checkpoint before running again

  // Camera and limits
  cameraLead: 120,         // how far from the left edge the player runs
  fallMargin: 32           // px past the top or bottom edge that counts as falling off
};

/* ---------- Levels ----------
   Each level is a list of chunks that are joined from left to right.
   Every chunk has CONFIG.height / CONFIG.tileSize rows (14), and all rows
   in a chunk have the same length.

   #  solid block (floor, ceiling or platform)
   ^  spike on the floor, pointing up
   v  spike under the ceiling, pointing down
   P  player start (stands on the block below)
   C  checkpoint (place it above a floor block)
   E  finish line
   .  empty space                                                          */
const LEVELS = [
  {
    name: 'Test level',
    chunks: [
      {
        name: 'Start',
        rows: [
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
          '...P..........',
          '##############',
          '##############'
        ]
      },
      {
        name: 'First gap in the floor: flip to the ceiling',
        rows: [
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
          '#####...####',
          '#####...####'
        ]
      },
      {
        name: 'Gap in the ceiling: flip back down',
        rows: [
          '#######...####',
          '#######...####',
          '..............',
          '..............',
          '..............',
          '..............',
          '..............',
          '..............',
          '..............',
          '..............',
          '..............',
          '..............',
          '##############',
          '##############'
        ]
      },
      {
        name: 'Spikes on the floor',
        rows: [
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
          '.....^^^......',
          '##############',
          '##############'
        ]
      },
      {
        name: 'Checkpoint 1',
        rows: [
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
          '...C....',
          '########',
          '########'
        ]
      },
      {
        name: 'Ceiling spikes, then a floor gap',
        rows: [
          '##################',
          '##################',
          '...vvv............',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '##########....####',
          '##########....####'
        ]
      },
      {
        name: 'Platform in the middle',
        rows: [
          '#########.....########',
          '#########.....########',
          '......................',
          '......................',
          '......................',
          '......................',
          '......................',
          '.....###########......',
          '......................',
          '......................',
          '......................',
          '......................',
          '####..............####',
          '####..............####'
        ]
      },
      {
        name: 'Checkpoint 2',
        rows: [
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
          '...C....',
          '########',
          '########'
        ]
      },
      {
        name: 'Spikes up and down',
        rows: [
          '########################',
          '########################',
          '........vvv.........vvv.',
          '........................',
          '........................',
          '........................',
          '........................',
          '........................',
          '........................',
          '........................',
          '........................',
          '..^^^.........^^^.......',
          '########################',
          '########################'
        ]
      },
      {
        name: 'Finish',
        rows: [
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
          '....E...............',
          '####################',
          '####################'
        ]
      }
    ]
  }
];
