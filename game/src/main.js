// Lullock — main.js
// The session's front door. It wires the puzzle, the renderer, the sound
// and the input together, runs the frame loop, and owns the three quiet
// pieces of page furniture: the Begin button, the sound toggle, and the
// begin-again link at the very end. Everything else lives in its own file.

import { createPuzzle, PHASE } from './puzzle.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('scene');
const welcome = document.getElementById('welcome');
const beginButton = document.getElementById('begin-button');
const soundButton = document.getElementById('sound-button');
const againButton = document.getElementById('again-button');

const audio = createAudio();
const renderer = createRenderer(canvas);
const seed = (Date.now() % 2147483647) || 7;
const puzzle = createPuzzle(seed);

let lastBreathPhase = 'inhale';

// Each tile that rests chimes once, a rung higher than the last, and the
// pad sinks a little further toward quiet.
puzzle.onRest = (settledCount, progress) => {
  const quiet = 1 - progress * 0.55;
  audio.chime(settledCount - 1, quiet);
  audio.dim(progress);
};

// The last tile resting opens the breathing cue with one low swell.
puzzle.onAllRest = () => {
  audio.breathSwell(4, true);
};

// Each breath phase gets its own swell, in or out, never louder than a
// whisper.
puzzle.onBreathPhase = (phase) => {
  if (phase === 'inhale') audio.breathSwell(4, true);
  if (phase === 'exhale') audio.breathSwell(8, false);
  lastBreathPhase = phase;
};

// When the last exhale ends, the begin-again link fades in below the moon.
puzzle.onDone = () => {
  againButton.hidden = false;
  againButton.classList.add('visible');
};

function beginSession() {
  audio.start();
  puzzle.begin(performance.now());
  welcome.classList.add('hidden');
  soundButton.hidden = false;
  canvas.focus();
}

beginButton.addEventListener('click', beginSession);

soundButton.addEventListener('click', () => {
  audio.setEnabled(!audio.isEnabled());
  soundButton.textContent = audio.isEnabled() ? 'sound on' : 'sound off';
  soundButton.setAttribute('aria-pressed', String(audio.isEnabled()));
});

againButton.addEventListener('click', () => {
  againButton.classList.remove('visible');
  againButton.hidden = true;
  puzzle.reset((Date.now() % 2147483647) || 7);
  audio.dim(0);
});

attachInput(canvas, puzzle);

function frame(now) {
  puzzle.update(now);
  renderer.draw(puzzle, now);
  requestAnimationFrame(frame);
}

function resize() {
  renderer.resize();
}

window.addEventListener('resize', resize);
resize();

// A screenshot staging, when the page was opened with ?shot=, skips the
// welcome screen and lays the session out at that honest moment.
const staged = applyShot(puzzle, performance.now());
if (staged) {
  welcome.classList.add('hidden');
  soundButton.hidden = false;
  audio.start();
}

requestAnimationFrame(frame);
