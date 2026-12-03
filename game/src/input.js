// Input: mouse clicks on the hotspots the renderer registers, and the
// keyboard shortcuts. Every click is routed through one action table so
// the panels, the plots and the bottom bar all behave the same way.

import { buildStall, upgradeStall, restockStall, changePrice, hireStaff } from './state.js';
import { ensureAudio, toggleMute, soundBuild, soundError, soundCoin } from './audio.js';

/** The clickable rects of the last rendered frame, newest last. */
export const hotspots = [];

/** Clear the frame's hotspots before drawing. */
export function clearHotspots() {
  hotspots.length = 0;
}

/** Register one clickable rect for this frame. */
export function addHotspot(x, y, w, h, action, arg) {
  hotspots.push({ x, y, w, h, action, arg });
}

/** The topmost hotspot under a point, or null. */
export function hotspotAt(x, y) {
  for (let i = hotspots.length - 1; i >= 0; i--) {
    const h = hotspots[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

/** Run one UI action. Returns true when the action did something. */
export function doAction(state, action, arg, hooks) {
  if (action === 'plot') {
    const plot = state.plots[arg];
    if (!plot) return false;
    state.selectedPlot = arg;
    state.panel = plot.stall ? 'stall' : 'build';
    return true;
  }
  if (action === 'build') {
    if (buildStall(state, state.selectedPlot, arg)) {
      soundBuild();
      state.panel = null;
      return true;
    }
    soundError();
    return false;
  }
  if (action === 'close') {
    state.panel = null;
    state.selectedPlot = -1;
    return true;
  }
  if (action === 'price') {
    return changePrice(state, state.selectedPlot, arg);
  }
  if (action === 'upgrade') {
    if (upgradeStall(state, state.selectedPlot)) {
      soundBuild();
      return true;
    }
    soundError();
    return false;
  }
  if (action === 'restock') {
    if (restockStall(state, state.selectedPlot)) {
      soundCoin();
      return true;
    }
    soundError();
    return false;
  }
  if (action === 'hire') {
    if (hireStaff(state)) {
      soundBuild();
      return true;
    }
    soundError();
    return false;
  }
  if (action === 'ledger') {
    state.panel = state.panel === 'ledger' ? null : 'ledger';
    return true;
  }
  if (action === 'help') {
    state.panel = state.panel === 'help' ? null : 'help';
    return true;
  }
  if (action === 'pause') {
    state.paused = !state.paused;
    return true;
  }
  if (action === 'speed') {
    state.speed = arg;
    state.paused = false;
    return true;
  }
  if (action === 'mute') {
    toggleMute();
    return true;
  }
  if (action === 'start') {
    state.panel = null;
    return true;
  }
  if (action === 'restart') {
    if (hooks && hooks.onRestart) hooks.onRestart();
    return true;
  }
  return false;
}

/** Wire mouse and keyboard events on the canvas. */
export function bindInput(canvas, getState, hooks) {
  canvas.addEventListener('click', (event) => {
    ensureAudio();
    const state = getState();
    if (!state) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    const hit = hotspotAt(x, y);
    if (hit) doAction(state, hit.action, hit.arg, hooks);
    else if (state.panel === 'build' || state.panel === 'stall') {
      state.panel = null;
      state.selectedPlot = -1;
    }
  });
  window.addEventListener('keydown', (event) => {
    const state = getState();
    if (!state) return;
    const key = event.key;
    if (key === 'Escape') {
      if (state.panel) {
        state.panel = null;
        state.selectedPlot = -1;
      }
    } else if (key === 'l' || key === 'L') {
      doAction(state, 'ledger', null, hooks);
    } else if (key === 'h' || key === 'H') {
      doAction(state, 'help', null, hooks);
    } else if (key === ' ') {
      event.preventDefault();
      doAction(state, 'pause', null, hooks);
    } else if (key === 'p' || key === 'P') {
      doAction(state, 'pause', null, hooks);
    } else if (key === '1' || key === '2' || key === '3') {
      doAction(state, 'speed', Number(key), hooks);
    }
  });
}
