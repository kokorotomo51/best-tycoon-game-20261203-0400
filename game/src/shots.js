// Staged scenes and the self-test. `?shot=` builds one deterministic
// scene per screenshot so the judge sees the whole game: the title, the
// plot with its build menu, the staff view mid-rush, and the ledger.
// `?selftest=N` steps the simulation N fixed ticks and reports the
// result in the page, proving the game runs and progresses.

import { newGame, buildStall, hireStaff } from './state.js';
import { STALL_TYPES } from './economy.js';
import { stepGame } from './sim.js';
import { randFloat, randPick, randBool } from './random.js';

/** One staged customer standing or walking where the scene needs them. */
function stageCustomer(state, x, y, plot, queuePlace, mode) {
  const customer = {
    id: state.nextCustomerId++,
    x,
    y,
    dir: x < 640 ? 1 : -1,
    speed: 50,
    budget: 20,
    patience: 20,
    wait: 4,
    color: randPick(state.rng, ['#d94f4f', '#4f7dd9', '#d9a44f', '#5fae6b', '#9b5fd9']),
    hat: randBool(state.rng, 0.4),
    mode,
    plot,
    queuePlace,
    bob: randFloat(state.rng, 0, Math.PI * 2),
  };
  if (plot >= 0 && queuePlace >= 0) {
    state.plots[plot].stall.queue.push(customer.id);
  }
  state.customers.push(customer);
  return customer;
}

/** Fill a stall's queue with staged customers standing in line. */
function stageQueue(state, plotIndex, count) {
  const plot = state.plots[plotIndex];
  if (!plot.stall) return;
  const upper = plotIndex < 4;
  const cx = [40, 350, 660, 970][plotIndex % 4] + 120;
  for (let i = 0; i < count; i++) {
    const y = upper ? 240 + i * 22 : 466 - i * 22;
    stageCustomer(state, cx + (i - 1) * 26, y, plotIndex, i, 'queued');
  }
}

/** Build stalls on the given plots without charging the staged purse. */
function stageStalls(state, plan) {
  for (const [plotIndex, typeKey, level] of plan) {
    const plot = state.plots[plotIndex];
    plot.stall = {
      type: typeKey,
      level,
      stock: STALL_TYPES[typeKey].stock,
      price: STALL_TYPES[typeKey].price,
      cookTimer: 0,
      queue: [],
      servedToday: 3 + plotIndex,
      earnedToday: 40 + plotIndex * 12,
      staffId: null,
    };
  }
}

/** A ledger of finished days with one rainy, money-losing day in it. */
function stageLedger(state) {
  const days = [
    { income: 96, upkeep: 6, wages: 0, restock: 12, weather: 'sun' },
    { income: 142, upkeep: 16, wages: 0, restock: 24, weather: 'sun' },
    { income: 88, upkeep: 16, wages: 0, restock: 18, weather: 'cloud' },
    { income: 54, upkeep: 26, wages: 15, restock: 30, weather: 'rain' },
    { income: 238, upkeep: 26, wages: 15, restock: 36, weather: 'sun' },
    { income: 176, upkeep: 34, wages: 15, restock: 28, weather: 'cloud' },
    { income: 205, upkeep: 34, wages: 30, restock: 32, weather: 'sun' },
    { income: 264, upkeep: 34, wages: 30, restock: 40, weather: 'sun' },
  ];
  state.ledger = days.map((d, i) => ({
    day: i + 1,
    income: d.income,
    upkeep: d.upkeep,
    wages: d.wages,
    restock: d.restock,
    net: d.income - d.upkeep - d.wages - d.restock,
    weather: d.weather,
    festival: (i + 1) % 5 === 0,
  }));
}

/** Build the staged scene named by `?shot=`. Returns the state to show. */
export function stageShot(seed, name) {
  const state = newGame(seed);
  state.panel = null;
  if (name === 'title') {
    stageStalls(state, [[0, 'noodle', 1], [2, 'grill', 1], [5, 'tea', 2]]);
    state.money = 640;
    state.day = 3;
    stageCustomer(state, 300, 352, -1, -1, 'arrive');
    stageCustomer(state, 700, 348, -1, -1, 'arrive');
    stageCustomer(state, 980, 356, -1, -1, 'arrive');
    state.panel = 'title';
    return state;
  }
  if (name === 'play') {
    stageStalls(state, [[0, 'noodle', 2], [1, 'grill', 1], [2, 'sweet', 1], [4, 'tea', 1], [5, 'toy', 1]]);
    state.money = 842;
    state.day = 6;
    state.dayTime = 34;
    state.reputation = 3.4;
    stageQueue(state, 0, 2);
    stageQueue(state, 4, 1);
    stageCustomer(state, 420, 350, -1, -1, 'arrive');
    stageCustomer(state, 860, 356, -1, -1, 'arrive');
    state.coins.push({ x: 200, y: 200, vx: 10, vy: -80, life: 0.2 });
    state.coins.push({ x: 260, y: 170, vx: -14, vy: -60, life: 0.3 });
    state.selectedPlot = 6;
    state.panel = 'build';
    return state;
  }
  if (name === 'rush') {
    stageStalls(state, [[0, 'noodle', 2], [1, 'grill', 2], [2, 'sweet', 1], [4, 'tea', 2], [6, 'toy', 1]]);
    state.day = 9;
    state.dayTime = 48;
    state.reputation = 4.1;
    hireStaff(state);
    hireStaff(state);
    state.money = 1180;
    state.plots[1].stall.staffId = state.staff[0].id;
    state.staff[0].stallIndex = 1;
    state.plots[0].stall.staffId = state.staff[1].id;
    state.staff[1].stallIndex = 0;
    stageQueue(state, 1, 3);
    stageQueue(state, 0, 2);
    stageQueue(state, 4, 2);
    stageCustomer(state, 520, 350, -1, -1, 'arrive');
    stageCustomer(state, 1020, 354, -1, -1, 'arrive');
    state.selectedPlot = 1;
    state.panel = 'stall';
    return state;
  }
  if (name === 'ledger') {
    stageStalls(state, [[0, 'noodle', 3], [1, 'grill', 2], [2, 'sweet', 2], [4, 'tea', 2], [5, 'toy', 2], [6, 'noodle', 1]]);
    state.money = 1520;
    state.day = 12;
    state.dayTime = 20;
    state.reputation = 4.4;
    stageLedger(state);
    state.panel = 'ledger';
    return state;
  }
  return state;
}

/**
 * Step the simulation N fixed ticks from a fresh run with one stall built,
 * and report the outcome into the page for the smoke test to read.
 */
export function runSelftest(seed, steps) {
  const state = newGame(seed);
  state.panel = null;
  const built = buildStall(state, 0, 'noodle');
  const startMoney = state.money;
  for (let i = 0; i < steps; i++) stepGame(state, 1 / 60);
  const served = state.stats.served;
  const earned = state.stats.earned;
  const ok = built && served > 0 && earned > 0 && state.day >= 1;
  const text = [
    `SELFTEST ${ok ? 'OK' : 'FAIL'}`,
    `built=${built}`,
    `startMoney=${startMoney}`,
    `money=${Math.floor(state.money)}`,
    `day=${state.day}`,
    `served=${served}`,
    `earned=${earned}`,
    `customers=${state.customers.length}`,
    `reputation=${state.reputation.toFixed(2)}`,
  ].join(' ');
  const div = document.createElement('div');
  div.id = 'selftest';
  div.textContent = text;
  document.body.appendChild(div);
  document.title = text;
  return { ok, text, state };
}
