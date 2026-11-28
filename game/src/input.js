// Lullock — input.js
// Mouse and keyboard, both slow by design. A click on a tile turns it one
// step; arrow keys move a soft focus between tiles and Space turns the
// focused one. There is no drag, no double-click shortcut, no way to hurry:
// the puzzle only ever moves at its own pace.

import { TILE_COUNT, RING_RADIUS_FRACTION } from './config.js';
import { PHASE } from './puzzle.js';

export function attachInput(canvas, puzzle) {
  function tileAtPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const width = rect.width;
    const height = rect.height;
    const centerX = width / 2;
    const centerY = height * 0.44;
    const ringRadius = Math.min(width, height) * RING_RADIUS_FRACTION;
    const dx = x - centerX;
    const dy = y - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    // Only the ring band counts: clicks on the moon or the empty sky rest.
    if (Math.abs(distance - ringRadius) > ringRadius * 0.34) return -1;
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const index = Math.round(angle / (360 / TILE_COUNT)) % TILE_COUNT;
    return index;
  }

  function onPointerDown(event) {
    if (puzzle.phase !== PHASE.PLAYING) return;
    const index = tileAtPoint(event.clientX, event.clientY);
    if (index < 0) return;
    puzzle.focusedTile = index;
    puzzle.turnTile(index, performance.now());
  }

  function onKeyDown(event) {
    if (puzzle.phase !== PHASE.PLAYING) return;
    // Any arrow-key or Space use marks the keyboard as in play, which is
    // what brings the soft focus ring out.
    if (event.key.startsWith('Arrow') || event.key === ' ' || event.key === 'Enter') {
      puzzle.keyboardUsed = true;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      puzzle.focusedTile = (puzzle.focusedTile + 1) % TILE_COUNT;
      event.preventDefault();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      puzzle.focusedTile = (puzzle.focusedTile - 1 + TILE_COUNT) % TILE_COUNT;
      event.preventDefault();
    } else if (event.key === ' ' || event.key === 'Enter') {
      puzzle.turnTile(puzzle.focusedTile, performance.now());
      event.preventDefault();
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);

  return function detach() {
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('keydown', onKeyDown);
  };
}
