// Lullock — shots.js
// The maker's screenshot helper: a `?shot=` query on the page stages the
// session at one of three honest moments of its own play, so the screenshots
// are real renders of the app's own code and not mock-ups.
//   ?shot=start    the ring fresh at dusk, nothing resting yet
//   ?shot=dim      five tiles resting, the room well on its way to night
//   ?shot=breathe  the ring complete, mid-inhale of the closing breath
// Any other value, or none at all, leaves the session exactly as a player
// would find it.

import { TILE_COUNT } from './config.js';

export function applyShot(puzzle, now) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  puzzle.begin(now);
  if (shot === 'start') {
    return 'start';
  }
  if (shot === 'dim') {
    puzzle.stageForShot(5, now);
    return 'dim';
  }
  if (shot === 'breathe') {
    // A second into the first inhale, so the breathing circle is open
    // and the words are on screen.
    puzzle.stageForShot(TILE_COUNT, now, 1000);
    return 'breathe';
  }
  return null;
}
