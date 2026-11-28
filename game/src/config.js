// Lullock — config.js
// One quiet place for every number the session tunes by: how many tiles the
// ring holds, how slowly a tile turns, how deep the night gets, and the shape
// of the closing breath. Nothing here is a score, a timer, or a fail state.

export const TILE_COUNT = 8;
export const STEP_DEGREES = 360 / TILE_COUNT;

// A tile turns one step over a little more than a second, eased, so no turn
// can ever feel quick. Clicks that arrive mid-turn are simply ignored.
export const TURN_MS = 1150;

// How far a tile may sit from its home angle and still count as settled.
// Zero would demand perfection; a small window lets a tile rest softly.
export const SETTLE_TOLERANCE_DEGREES = 6;

// The night deepens one eighth at a time, from dusk to almost-dark.
export const DUSK = {
  skyTop: '#3a3560',
  skyBottom: '#191830',
  starAlpha: 0.85,
  moonGlow: 0.55,
  veil: 0.0,
};
export const NIGHT = {
  skyTop: '#0a0a1e',
  skyBottom: '#04050f',
  starAlpha: 0.35,
  moonGlow: 0.16,
  veil: 0.55,
};

// The closing breath, in seconds: breathe in, hold, let go. Three rounds.
export const BREATH = {
  inhaleSeconds: 4,
  holdSeconds: 7,
  exhaleSeconds: 8,
  rounds: 3,
};

// The settle chime climbs one step of a soft pentatonic ladder per tile that
// rests, so the last chime sits highest and quietest.
export const CHIME_FREQUENCIES = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 1046.5, 1174.66];

// The warm pad underneath the session: two low voices a fifth apart.
export const PAD_FREQUENCIES = [130.81, 196.0, 261.63];
export const PAD_START_GAIN = 0.05;
export const PAD_END_GAIN = 0.012;

// Canvas sizing for the room the puzzle lives in.
export const RING_RADIUS_FRACTION = 0.26;
export const MOON_RADIUS_FRACTION = 0.13;
export const TILE_ARC_FRACTION = 0.78;
