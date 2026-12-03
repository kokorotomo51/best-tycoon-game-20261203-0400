// The fixed simulation step: one tick of the lane. Every system runs in
// the same order every tick, so a run is a pure function of its seed and
// its inputs. The main loop calls this at a fixed 60 Hz; the self-test
// calls it directly.

import { advanceDay } from './state.js';
import { spawnCustomers, moveCustomers, serveStalls, moveCoins } from './customers.js';
import { assignStaff } from './staff.js';

/** Advance the simulation by dt seconds. */
export function stepGame(state, dt) {
  if (state.gameOver) return;
  state.assignTimer += dt;
  if (state.assignTimer >= 1) {
    state.assignTimer = 0;
    assignStaff(state);
  }
  spawnCustomers(state, dt);
  moveCustomers(state, dt);
  serveStalls(state, dt);
  moveCoins(state, dt);
  advanceDay(state, dt);
  if (state.messageTimer > 0) state.messageTimer -= dt;
}
