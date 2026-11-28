// Lullock — puzzle.js
// The session itself: one ring of tiles around a sleeping moon, and the
// slow walk from dusk to night. A tile turns one step at a time, only when
// asked, and only ever slowly. When a tile's bright edge faces outward it
// rests, and the room dims one step with it. When every tile rests, the
// puzzle is done and the session closes on a breathing cue. There is no
// score, no timer, no fail state, and nothing here can be lost.

import {
  TILE_COUNT,
  STEP_DEGREES,
  TURN_MS,
  SETTLE_TOLERANCE_DEGREES,
  BREATH,
} from './config.js';

export const PHASE = {
  WELCOME: 'welcome',
  PLAYING: 'playing',
  BREATHING: 'breathing',
  RESTING: 'resting',
};

// A small seeded random so a screenshot session can be laid out the same
// way twice, while a real session still shuffles its tiles.
export function mulberry32(seed) {
  let value = seed >>> 0;
  return function next() {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPuzzle(seed) {
  const random = mulberry32(seed);
  // Lay the tiles out on distinct ring positions, each one to three steps
  // clockwise from its home, so every tile needs turning, no tile starts
  // at rest, and no two tiles ever stack on the same spot.
  let positions = null;
  for (let attempt = 0; attempt < 200 && !positions; attempt += 1) {
    const shuffled = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const ok = shuffled.every((position, index) => {
      const away = (position - index + TILE_COUNT) % TILE_COUNT;
      return away >= 1 && away <= 3;
    });
    if (ok) positions = shuffled;
  }
  if (!positions) positions = [2, 3, 4, 5, 6, 7, 0, 1];

  const tiles = [];
  for (let index = 0; index < TILE_COUNT; index += 1) {
    // Home is the angle where this tile's bright edge faces outward.
    const home = index * STEP_DEGREES;
    const startAngle = positions[index] * STEP_DEGREES;
    const away = (positions[index] - index + TILE_COUNT) % TILE_COUNT;
    tiles.push({
      index,
      home,
      // Angle in degrees, eased toward its target while turning.
      angle: startAngle,
      targetAngle: startAngle,
      resting: false,
      // A tile one step from home glimmers faintly: a whisper, not a hint
      // arrow. The player is never told what to do, only gently shown.
      nearHome: away === 1,
      turning: false,
      turnStart: 0,
      turnFrom: 0,
    });
  }

  const puzzle = {
    phase: PHASE.WELCOME,
    tiles,
    settledCount: 0,
    focusedTile: 0,
    keyboardUsed: false,
    breathRound: 0,
    breathPhase: 'inhale',
    breathPhaseStart: 0,
    breathStartedAt: 0,
    onRest: null,
    onAllRest: null,
    onBreathPhase: null,
    onDone: null,
  };

  function progress() {
    return puzzle.settledCount / TILE_COUNT;
  }

  function angleDistance(a, b) {
    let d = (a - b) % 360;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return Math.abs(d);
  }

  function isAtHome(tile) {
    return angleDistance(tile.angle, tile.home) <= SETTLE_TOLERANCE_DEGREES;
  }

  // Turn one tile a single step clockwise. The turn takes its time; a tile
  // already turning, or already resting, simply stays as it is.
  function turnTile(index, now) {
    if (puzzle.phase !== PHASE.PLAYING) return false;
    const tile = tiles[index];
    if (!tile || tile.resting || tile.turning) return false;
    tile.turning = true;
    tile.turnStart = now;
    tile.turnFrom = tile.angle;
    tile.targetAngle = tile.angle + STEP_DEGREES;
    return true;
  }

  // Advance every turning tile along its ease. Called once a frame.
  function update(now) {
    for (const tile of tiles) {
      if (!tile.turning) continue;
      const elapsed = now - tile.turnStart;
      const t = Math.min(1, elapsed / TURN_MS);
      // Ease in-out: the tile leaves slowly and arrives slowly.
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
      tile.angle = tile.turnFrom + (tile.targetAngle - tile.turnFrom) * eased;
      if (t >= 1) {
        tile.turning = false;
        tile.angle = tile.targetAngle % 360;
        tile.nearHome = angleDistance(tile.angle, tile.home) <= STEP_DEGREES + SETTLE_TOLERANCE_DEGREES;
        if (isAtHome(tile)) restTile(tile, now);
      }
    }
    if (puzzle.phase === PHASE.BREATHING) updateBreath(now);
  }

  function restTile(tile, now) {
    tile.resting = true;
    tile.nearHome = false;
    puzzle.settledCount += 1;
    if (typeof puzzle.onRest === 'function') puzzle.onRest(puzzle.settledCount, progress());
    if (puzzle.settledCount >= TILE_COUNT) beginBreath(now);
  }

  function beginBreath(now) {
    puzzle.phase = PHASE.BREATHING;
    puzzle.breathRound = 1;
    puzzle.breathPhase = 'inhale';
    puzzle.breathPhaseStart = now;
    puzzle.breathStartedAt = now;
    if (typeof puzzle.onAllRest === 'function') puzzle.onAllRest();
    if (typeof puzzle.onBreathPhase === 'function') puzzle.onBreathPhase('inhale', 1);
  }

  // The 4-7-8 breath: inhale, hold, exhale, then the next round. After the
  // last exhale the session rests and simply stays dark and quiet.
  function updateBreath(now) {
    const inhaleMs = BREATH.inhaleSeconds * 1000;
    const holdMs = BREATH.holdSeconds * 1000;
    const exhaleMs = BREATH.exhaleSeconds * 1000;
    const cycleMs = inhaleMs + holdMs + exhaleMs;
    const elapsed = now - puzzle.breathStartedAt;
    const round = Math.floor(elapsed / cycleMs) + 1;
    if (round > BREATH.rounds) {
      puzzle.phase = PHASE.RESTING;
      puzzle.breathPhase = 'done';
      if (typeof puzzle.onDone === 'function') puzzle.onDone();
      return;
    }
    const inCycle = elapsed % cycleMs;
    let phase = 'inhale';
    if (inCycle >= inhaleMs + holdMs) phase = 'exhale';
    else if (inCycle >= inhaleMs) phase = 'hold';
    if (phase !== puzzle.breathPhase || round !== puzzle.breathRound) {
      puzzle.breathPhase = phase;
      puzzle.breathRound = round;
      puzzle.breathPhaseStart = now - inCycle + (phase === 'inhale' ? 0 : phase === 'hold' ? inhaleMs : inhaleMs + holdMs);
      if (typeof puzzle.onBreathPhase === 'function') puzzle.onBreathPhase(phase, round);
    }
  }

  // How far through the current breath phase we are, 0 to 1, for the
  // breathing circle to follow.
  function breathProgress(now) {
    if (puzzle.phase !== PHASE.BREATHING) return 0;
    const inhaleMs = BREATH.inhaleSeconds * 1000;
    const holdMs = BREATH.holdSeconds * 1000;
    const exhaleMs = BREATH.exhaleSeconds * 1000;
    const cycleMs = inhaleMs + holdMs + exhaleMs;
    const inCycle = (now - puzzle.breathStartedAt) % cycleMs;
    if (puzzle.breathPhase === 'inhale') return Math.min(1, inCycle / inhaleMs);
    if (puzzle.breathPhase === 'hold') return 1;
    const exhaleElapsed = inCycle - inhaleMs - holdMs;
    return Math.max(0, 1 - exhaleElapsed / exhaleMs);
  }

  function begin(now) {
    if (puzzle.phase !== PHASE.WELCOME) return;
    puzzle.phase = PHASE.PLAYING;
  }

  // Lay the session out again from the start: new shuffle, dusk again.
  function reset(seed) {
    const fresh = createPuzzle(seed);
    puzzle.tiles = fresh.tiles;
    puzzle.settledCount = 0;
    puzzle.phase = PHASE.PLAYING;
    puzzle.focusedTile = 0;
    puzzle.keyboardUsed = false;
    puzzle.breathRound = 0;
    puzzle.breathPhase = 'inhale';
    puzzle.breathStartedAt = 0;
  }

  // Stage a session for a screenshot: rest the first `settled` tiles at
  // home so the frame shows the session part-way through its dimming, or
  // rest them all to show the closing breath. The tiles left unresting are
  // spread over the ring positions the resting tiles did not take, and
  // never left sitting on their own home, so no two tiles ever stack in
  // the frame. Only the maker's screenshot helper calls this; real play
  // never does.
  function stageForShot(settled, now, breathOffsetMs) {
    let count = 0;
    for (const tile of tiles) {
      if (count >= settled) break;
      tile.angle = tile.home;
      tile.targetAngle = tile.home;
      tile.resting = true;
      tile.nearHome = false;
      tile.turning = false;
      count += 1;
    }
    puzzle.settledCount = count;
    const free = [];
    for (let position = 0; position < TILE_COUNT; position += 1) {
      if (position >= settled) free.push(position);
    }
    // Hand the free positions out rotated by one: every unresting tile
    // lands one slot away from its own home, so no tile sits at home
    // without resting and no two tiles stack.
    const unresting = tiles.filter((tile) => !tile.resting);
    unresting.forEach((tile, i) => {
      const position = free[(i + 1) % free.length];
      tile.angle = position * STEP_DEGREES;
      tile.targetAngle = position * STEP_DEGREES;
      tile.nearHome = angleDistance(tile.angle, tile.home) <= STEP_DEGREES + SETTLE_TOLERANCE_DEGREES;
      tile.turning = false;
    });
    if (count >= TILE_COUNT) {
      beginBreath(now);
      if (breathOffsetMs) puzzle.breathStartedAt = now - breathOffsetMs;
    }
  }

  // The returned handle reads live state through getters: the puzzle object
  // itself is the single source of truth, so a reset never leaves a stale
  // copy of the phase or the tiles behind.
  return {
    get phase() {
      return puzzle.phase;
    },
    get tiles() {
      return puzzle.tiles;
    },
    get settledCount() {
      return puzzle.settledCount;
    },
    get focusedTile() {
      return puzzle.focusedTile;
    },
    set focusedTile(value) {
      puzzle.focusedTile = value;
    },
    get keyboardUsed() {
      return puzzle.keyboardUsed;
    },
    set keyboardUsed(value) {
      puzzle.keyboardUsed = value;
    },
    get breathRound() {
      return puzzle.breathRound;
    },
    get breathPhase() {
      return puzzle.breathPhase;
    },
    get onRest() {
      return puzzle.onRest;
    },
    set onRest(value) {
      puzzle.onRest = value;
    },
    get onAllRest() {
      return puzzle.onAllRest;
    },
    set onAllRest(value) {
      puzzle.onAllRest = value;
    },
    get onBreathPhase() {
      return puzzle.onBreathPhase;
    },
    set onBreathPhase(value) {
      puzzle.onBreathPhase = value;
    },
    get onDone() {
      return puzzle.onDone;
    },
    set onDone(value) {
      puzzle.onDone = value;
    },
    progress,
    turnTile,
    update,
    begin,
    reset,
    stageForShot,
    breathProgress,
    isAtHome,
  };
}
