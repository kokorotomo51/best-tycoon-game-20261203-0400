// Boot and the main loop: one fixed 60 Hz simulation step, a canvas kept
// at 1280x720, and three modes chosen by the address bar — the game
// itself, one staged screenshot scene, or the headless self-test.

import { newGame } from './state.js';
import { stepGame } from './sim.js';
import { drawScene, VIEW_W, VIEW_H } from './render.js';
import { bindInput, clearHotspots } from './input.js';
import { stageShot, runSelftest } from './shots.js';

/** The simulation's fixed step, in seconds. */
const STEP = 1 / 60;
/** The most fixed steps a frame may catch up, so a slow frame cannot spiral. */
const MAX_STEPS = 5;

const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

/** Errors surface in the page, so a headless run can report them. */
window.addEventListener('error', (event) => {
  const div = document.getElementById('errors') || document.createElement('div');
  div.id = 'errors';
  div.textContent += `ERROR: ${event.message} `;
  document.body.appendChild(div);
});

/** The run currently on screen; restart swaps it for a fresh one. */
let state;
let frameCount = 0;
let last = performance.now();
let acc = 0;

if (params.has('selftest')) {
  const steps = Number.parseInt(params.get('selftest') || '1800', 10) || 1800;
  const result = runSelftest(seed, steps);
  state = result.state;
  clearHotspots();
  drawScene(ctx, state, frameCount++);
} else if (params.has('shot')) {
  state = stageShot(seed, params.get('shot') || 'title');
  clearHotspots();
  drawScene(ctx, state, frameCount++);
} else {
  state = newGame(seed);
  bindInput(canvas, () => state, {
    onRestart: () => {
      state = newGame(seed);
    },
  });
  requestAnimationFrame(frame);
}

/** Panels that freeze the simulation while they are open. */
function isModal(panel) {
  return panel === 'title' || panel === 'summary' || panel === 'win' || panel === 'gameover';
}

/** One animation frame: catch the simulation up, then draw. */
function frame(now) {
  requestAnimationFrame(frame);
  const dtReal = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!state.paused && !isModal(state.panel)) {
    acc += dtReal * state.speed;
    let n = 0;
    while (acc >= STEP && n < MAX_STEPS) {
      stepGame(state, STEP);
      acc -= STEP;
      n++;
    }
    if (n === MAX_STEPS) acc = 0;
  }
  clearHotspots();
  drawScene(ctx, state, frameCount++);
}

/** The live run, for debugging from the browser console. */
window.__ember = { get state() { return state; } };
