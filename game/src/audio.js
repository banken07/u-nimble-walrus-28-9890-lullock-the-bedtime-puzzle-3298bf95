// Lullock — audio.js
// Every sound in the session is synthesized live with the Web Audio API:
// a warm low pad that hums underneath everything, and one soft chime each
// time a tile rests. There are no audio files, no network, nothing to load.
// The pad grows quieter and lower as the night deepens; the chimes fade
// with it. Audio only starts after the player presses Begin, as browsers
// require a gesture before any sound.

import { PAD_FREQUENCIES, PAD_START_GAIN, PAD_END_GAIN, CHIME_FREQUENCIES } from './config.js';

export function createAudio() {
  let context = null;
  let padGain = null;
  let padFilter = null;
  let padOscillators = [];
  let enabled = true;
  let started = false;

  function ensureContext() {
    if (context) return context;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
    return context;
  }

  // Begin the pad: three low sine voices through one gentle low-pass filter.
  // It starts barely there and is never allowed to get loud.
  function start() {
    const ctx = ensureContext();
    if (!ctx || started) return;
    started = true;
    padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 620;
    padFilter.Q.value = 0.4;
    padGain = ctx.createGain();
    padGain.gain.value = 0;
    padGain.gain.linearRampToValueAtTime(PAD_START_GAIN, ctx.currentTime + 4);
    padFilter.connect(padGain);
    padGain.connect(ctx.destination);
    padOscillators = PAD_FREQUENCIES.map((frequency, index) => {
      const oscillator = ctx.createOscillator();
      oscillator.type = index === 2 ? 'triangle' : 'sine';
      oscillator.frequency.value = frequency;
      // A slow, barely-there wobble so the pad breathes instead of droning.
      const wobble = ctx.createOscillator();
      wobble.frequency.value = 0.05 + index * 0.02;
      const wobbleGain = ctx.createGain();
      wobbleGain.gain.value = 1.5;
      wobble.connect(wobbleGain);
      wobbleGain.connect(oscillator.frequency);
      oscillator.connect(padFilter);
      oscillator.start();
      wobble.start();
      return oscillator;
    });
  }

  // One soft chime: a sine that blooms and then lets go over two seconds.
  // `step` picks the rung of the pentatonic ladder; `quiet` scales it down
  // as the session grows darker.
  function chime(step, quiet) {
    if (!context || !started || !enabled) return;
    const frequency = CHIME_FREQUENCIES[Math.min(step, CHIME_FREQUENCIES.length - 1)];
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    const peak = 0.16 * quiet;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 2.6);
  }

  // As tiles rest, the pad sinks: quieter, and the filter closes a little
  // more, so the sound itself feels like it is falling asleep.
  function dim(progress) {
    if (!context || !started || !padGain) return;
    const now = context.currentTime;
    const gain = PAD_START_GAIN + (PAD_END_GAIN - PAD_START_GAIN) * progress;
    padGain.gain.linearRampToValueAtTime(enabled ? gain : 0, now + 2.5);
    padFilter.frequency.linearRampToValueAtTime(620 - 320 * progress, now + 2.5);
  }

  // A slow swell that follows the breathing circle: in with the inhale,
  // out with the exhale. Barely audible on purpose.
  function breathSwell(seconds, up) {
    if (!context || !started || !enabled) return;
    const now = context.currentTime;
    const swell = context.createGain();
    swell.gain.setValueAtTime(0.0001, now);
    swell.gain.linearRampToValueAtTime(up ? 0.02 : 0.0001, now + seconds);
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = 196.0;
    oscillator.connect(swell);
    swell.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.1);
  }

  function setEnabled(next) {
    enabled = next;
    if (!context || !started || !padGain) return;
    padGain.gain.linearRampToValueAtTime(enabled ? PAD_START_GAIN : 0, context.currentTime + 1.5);
  }

  function isEnabled() {
    return enabled;
  }

  return { start, chime, dim, breathSwell, setEnabled, isEnabled };
}
