// Lullock — render.js
// Everything the player sees is drawn on one canvas: a slow sky of stars,
// a sleeping moon, the ring of crescent tiles, and, at the end, the
// breathing circle. The palette is mixed fresh every frame between dusk
// and night, so the dimming is a continuous slide, never a step.

import {
  TILE_COUNT,
  STEP_DEGREES,
  DUSK,
  NIGHT,
  RING_RADIUS_FRACTION,
  MOON_RADIUS_FRACTION,
  TILE_ARC_FRACTION,
  BREATH,
} from './config.js';
import { PHASE, mulberry32 } from './puzzle.js';

function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const mixed = ca.map((channel, i) => Math.round(channel + (cb[i] - channel) * t));
  return `rgb(${mixed[0]}, ${mixed[1]}, ${mixed[2]})`;
}

function mixNumber(a, b, t) {
  return a + (b - a) * t;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const starRandom = mulberry32(20261129);
  const stars = [];
  for (let i = 0; i < 140; i += 1) {
    stars.push({
      x: starRandom(),
      y: starRandom() * 0.85,
      radius: 0.4 + starRandom() * 1.1,
      twinkle: starRandom() * Math.PI * 2,
      speed: 0.1 + starRandom() * 0.25,
    });
  }

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(canvas.clientWidth * ratio);
    canvas.height = Math.floor(canvas.clientHeight * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function drawSky(width, height, progress, now) {
    const gradient = context.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, mixHex(DUSK.skyTop, NIGHT.skyTop, progress));
    gradient.addColorStop(1, mixHex(DUSK.skyBottom, NIGHT.skyBottom, progress));
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);

    // Stars drift almost imperceptibly and twinkle slowly, then fade a
    // little as the night deepens, the way real stars do behind cloud.
    const starAlpha = mixNumber(DUSK.starAlpha, NIGHT.starAlpha, progress);
    for (const star of stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(now / 2600 * star.speed + star.twinkle);
      context.globalAlpha = starAlpha * twinkle;
      context.fillStyle = '#e8e4ff';
      context.beginPath();
      context.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawMoon(centerX, centerY, moonRadius, progress, alpha) {
    context.save();
    context.globalAlpha = alpha;
    const glow = mixNumber(DUSK.moonGlow, NIGHT.moonGlow, progress);
    const halo = context.createRadialGradient(centerX, centerY, moonRadius * 0.4, centerX, centerY, moonRadius * 2.6);
    halo.addColorStop(0, `rgba(255, 240, 200, ${0.22 * glow})`);
    halo.addColorStop(1, 'rgba(255, 240, 200, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(centerX, centerY, moonRadius * 2.6, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = '#f7ead0';
    context.beginPath();
    context.arc(centerX, centerY, moonRadius, 0, Math.PI * 2);
    context.fill();

    // Two soft craters, and closed eyes: the moon is already asleep, and
    // the session is only joining it.
    context.fillStyle = 'rgba(214, 190, 150, 0.5)';
    context.beginPath();
    context.arc(centerX - moonRadius * 0.35, centerY - moonRadius * 0.25, moonRadius * 0.16, 0, Math.PI * 2);
    context.arc(centerX + moonRadius * 0.3, centerY + moonRadius * 0.35, moonRadius * 0.11, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = 'rgba(90, 70, 60, 0.75)';
    context.lineWidth = Math.max(1.5, moonRadius * 0.035);
    context.lineCap = 'round';
    for (const side of [-1, 1]) {
      context.beginPath();
      context.arc(centerX + side * moonRadius * 0.38, centerY - moonRadius * 0.05, moonRadius * 0.2, Math.PI * 1.15, Math.PI * 1.85);
      context.stroke();
    }
    context.restore();
  }

  // One crescent tile: an arc segment whose bright edge points along its
  // angle. At rest it glows warm and still; one step from home it shimmers
  // faintly; otherwise it sits dim, waiting to be turned.
  function drawTile(centerX, centerY, ringRadius, tile, progress, now, focused) {
    const angle = (tile.angle * Math.PI) / 180;
    const tileRadius = ringRadius * 0.36;
    const x = centerX + Math.cos(angle) * ringRadius;
    const y = centerY + Math.sin(angle) * ringRadius;
    const arcSpan = (Math.PI * 2) / TILE_COUNT * TILE_ARC_FRACTION;

    context.save();
    context.translate(x, y);
    context.rotate(angle + Math.PI / 2);

    const baseAlpha = tile.resting ? 0.95 : 0.8;
    const shimmer = tile.nearHome && !tile.resting
      ? 0.12 + 0.1 * Math.sin(now / 900)
      : 0;
    context.globalAlpha = baseAlpha;

    // The tile body: a soft petal of blue-violet, with a faint rim so its
    // shape reads against the night sky even before it rests.
    context.fillStyle = tile.resting ? '#4a3f7d' : '#413a78';
    context.beginPath();
    context.arc(0, 0, tileRadius, -arcSpan / 2, arcSpan / 2);
    context.arc(0, 0, tileRadius * 0.45, arcSpan / 2, -arcSpan / 2, true);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(233, 228, 247, 0.3)';
    context.lineWidth = 1;
    context.stroke();

    // The bright edge: a crescent sliver along the outer rim, pointing
    // outward when the tile is home. This is the thing the player aligns.
    context.fillStyle = tile.resting ? '#ffe9b0' : '#ddd2ff';
    context.globalAlpha = baseAlpha * (tile.resting ? 1 : 0.9);
    context.beginPath();
    context.arc(0, 0, tileRadius, -arcSpan / 2, arcSpan / 2);
    context.arc(0, 0, tileRadius * 0.62, arcSpan / 2, -arcSpan / 2, true);
    context.closePath();
    context.fill();

    if (tile.resting) {
      context.globalAlpha = 0.35;
      context.fillStyle = '#ffe9b0';
      context.beginPath();
      context.arc(0, 0, tileRadius * 1.12, -arcSpan / 2, arcSpan / 2);
      context.arc(0, 0, tileRadius * 0.9, arcSpan / 2, -arcSpan / 2, true);
      context.closePath();
      context.fill();
    }

    if (shimmer > 0) {
      context.globalAlpha = Math.max(0, shimmer);
      context.strokeStyle = '#e8dcff';
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(0, 0, tileRadius * 1.08, -arcSpan / 2, arcSpan / 2);
      context.stroke();
    }

    context.restore();

    // Keyboard focus: a slow, soft ring around the focused tile, never a
    // hard outline.
    if (focused) {
      context.save();
      context.globalAlpha = 0.5 + 0.2 * Math.sin(now / 700);
      context.strokeStyle = '#e8dcff';
      context.lineWidth = 1.5;
      context.setLineDash([4, 6]);
      context.beginPath();
      context.arc(x, y, tileRadius * 1.25, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
  }

  function drawWhisper(width, height, text, alpha) {
    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = '#d9d2f2';
    context.font = '300 17px Georgia, "Times New Roman", serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, width / 2, height * 0.88);
    context.restore();
  }

  const WHISPERS = [
    'the room is still dusk',
    'the night is gathering',
    'the stars are settling in',
    'the moon is growing quiet',
    'almost night now',
    'the room is nearly dark',
    'one more turn, gently',
    'the night is here',
  ];

  function drawBreathing(width, height, puzzle, now) {
    const centerX = width / 2;
    const centerY = height * 0.44;
    const baseRadius = Math.min(width, height) * 0.16;
    const breath = puzzle.breathProgress(now);
    const radius = baseRadius * (0.55 + 0.6 * breath);

    // The halo breathes with the player: growing on the inhale, holding,
    // shrinking on the exhale.
    const halo = context.createRadialGradient(centerX, centerY, radius * 0.2, centerX, centerY, radius * 1.5);
    halo.addColorStop(0, 'rgba(255, 233, 176, 0.16)');
    halo.addColorStop(1, 'rgba(255, 233, 176, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(centerX, centerY, radius * 1.5, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = 'rgba(255, 233, 176, 0.75)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.stroke();

    // Three small dots: one per round, filled as rounds pass. A quiet
    // marker of where we are, not a timer.
    for (let round = 1; round <= BREATH.rounds; round += 1) {
      context.fillStyle = round <= puzzle.breathRound ? '#ffe9b0' : 'rgba(255, 233, 176, 0.25)';
      context.beginPath();
      context.arc(centerX + (round - 2) * 26, centerY + radius + 44, 4, 0, Math.PI * 2);
      context.fill();
    }

    const words = {
      inhale: 'breathe in',
      hold: 'hold, softly',
      exhale: 'let it go',
      done: 'sleep well',
    };
    const word = words[puzzle.breathPhase] || 'breathe in';
    context.fillStyle = '#fff6d8';
    context.font = '300 24px Georgia, "Times New Roman", serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(word, centerX, centerY);
  }

  function draw(puzzle, now) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const progress = puzzle.progress();
    const centerX = width / 2;
    const centerY = height * 0.44;
    const ringRadius = Math.min(width, height) * RING_RADIUS_FRACTION;
    const moonRadius = Math.min(width, height) * MOON_RADIUS_FRACTION;

    drawSky(width, height, progress, now);
    // While the breathing cue runs, the moon itself dims down too, so the
    // breathing words stay readable against the night.
    const moonAlpha = puzzle.phase === PHASE.BREATHING || puzzle.phase === PHASE.RESTING ? 0.32 : 1;
    drawMoon(centerX, centerY, moonRadius, progress, moonAlpha);

    if (puzzle.phase === PHASE.PLAYING || puzzle.phase === PHASE.BREATHING || puzzle.phase === PHASE.RESTING) {
      for (const tile of puzzle.tiles) {
        // The focus ring only appears once the player has used the keyboard;
        // mouse players never see it.
        const focused = puzzle.phase === PHASE.PLAYING && puzzle.keyboardUsed && tile.index === puzzle.focusedTile;
        drawTile(centerX, centerY, ringRadius, tile, progress, now, focused);
      }
    }

    if (puzzle.phase === PHASE.PLAYING) {
      const whisper = WHISPERS[Math.min(puzzle.settledCount, WHISPERS.length - 1)];
      drawWhisper(width, height, whisper, 0.75);
    }

    if (puzzle.phase === PHASE.BREATHING) {
      drawBreathing(width, height, puzzle, now);
    }

    if (puzzle.phase === PHASE.RESTING) {
      context.fillStyle = '#efe8ff';
      context.font = '300 26px Georgia, "Times New Roman", serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('sleep well', centerX, centerY);
    }

    // The veil: a final wash of night laid over everything, deepening with
    // progress so the dimming is felt across the whole scene, not just the sky.
    const veil = mixNumber(DUSK.veil, NIGHT.veil, progress);
    if (veil > 0) {
      context.fillStyle = `rgba(3, 4, 12, ${veil * 0.5})`;
      context.fillRect(0, 0, width, height);
    }
  }

  return { resize, draw };
}
