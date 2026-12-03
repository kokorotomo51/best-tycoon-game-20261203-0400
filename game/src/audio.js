// Procedural sound: three tiny WebAudio bleeps, no audio files. The
// context is created on the first click, so autoplay rules never block
// the game, and everything degrades silently when audio is unavailable.

let ctx = null;
let muted = false;

/** Create the audio context on first user gesture. Safe to call anytime. */
export function ensureAudio() {
  if (typeof window === 'undefined') return;
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  } catch {
    ctx = null;
  }
}

/** Whether sound is currently muted. */
export function isMuted() {
  return muted;
}

/** Toggle the mute flag. Returns the new state. */
export function toggleMute() {
  muted = !muted;
  return muted;
}

/** One short oscillator blip at a frequency for a duration. */
function blip(freq, seconds, kind, gain) {
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = kind;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

/** The coin chime when a customer pays. */
export function soundCoin() {
  blip(1320, 0.12, 'sine', 0.08);
  setTimeout(() => blip(1760, 0.14, 'sine', 0.06), 60);
}

/** The thunk when a stall is built. */
export function soundBuild() {
  blip(180, 0.18, 'triangle', 0.12);
}

/** The buzz when an action cannot be afforded. */
export function soundError() {
  blip(140, 0.2, 'sawtooth', 0.06);
}
