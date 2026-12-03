// The state of one Ember Lane run: money, day, plots, stalls, customers,
// staff, the ledger, and every action the player can take. The simulation
// only ever mutates this object, so a run can be staged, stepped and read
// back deterministically.

import {
  DAY_SECONDS, PLOT_COUNT, MAX_STAFF, START_MONEY, START_REPUTATION,
  STALL_TYPES, UPGRADE_COSTS, MAX_LEVEL, HIRE_COST, STAFF_WAGE,
  WIN_REPUTATION, WIN_MONEY, DEBT_LIMIT, MIN_PRICE, MAX_PRICE,
  cookTimeFor, stockCapFor, restockCostFor, upgradeCostFor, isFestival,
} from './economy.js';
import { mulberry32, hashSeed } from './random.js';

/** The eight plot rectangles on the lane, two rows of four. */
export const PLOTS = [
  { x: 40, y: 84, w: 240, h: 128 },
  { x: 350, y: 84, w: 240, h: 128 },
  { x: 660, y: 84, w: 240, h: 128 },
  { x: 970, y: 84, w: 240, h: 128 },
  { x: 40, y: 492, w: 240, h: 128 },
  { x: 350, y: 492, w: 240, h: 128 },
  { x: 660, y: 492, w: 240, h: 128 },
  { x: 970, y: 492, w: 240, h: 128 },
];

/** A fresh run. The rng is stored on the state so every system draws from it. */
export function newGame(seed) {
  const rng = mulberry32(seed);
  return {
    seed,
    rng,
    money: START_MONEY,
    day: 1,
    dayTime: 0,
    speed: 1,
    paused: false,
    weather: weatherFor(seed, 1),
    festival: false,
    reputation: START_REPUTATION,
    plots: Array.from({ length: PLOT_COUNT }, () => ({ stall: null })),
    customers: [],
    coins: [],
    staff: [],
    ledger: [],
    today: { income: 0, upkeep: 0, wages: 0, restock: 0 },
    spawnTimer: 1.2,
    stats: { served: 0, lost: 0, earned: 0, built: 0 },
    panel: 'title',
    selectedPlot: -1,
    selectedStall: null,
    summary: null,
    won: false,
    gameOver: false,
    message: 'Welcome to Ember Lane!',
    messageTimer: 0,
    assignTimer: 0,
    nextCustomerId: 1,
    nextStaffId: 1,
    rainDrops: [],
    staffNames: ['Mira', 'Bimo', 'Sari', 'Dedi', 'Lala'],
  };
}

/** Deterministic weather for a day, from the run seed and the day number. */
export function weatherFor(seed, day) {
  const r = mulberry32(hashSeed(`${seed}:${day}`));
  const roll = r();
  if (roll < 0.55) return 'sun';
  if (roll < 0.8) return 'cloud';
  return 'rain';
}

/** A fresh stall of the given type, fully stocked, at level 1. */
export function makeStall(typeKey) {
  const type = STALL_TYPES[typeKey];
  return {
    type: typeKey,
    level: 1,
    stock: type.stock,
    price: type.price,
    cookTimer: 0,
    queue: [],
    servedToday: 0,
    earnedToday: 0,
    staffId: null,
  };
}

/** Build a stall on an empty plot. Returns false when it cannot be built. */
export function buildStall(state, plotIndex, typeKey) {
  const plot = state.plots[plotIndex];
  if (!plot || plot.stall) return false;
  const type = STALL_TYPES[typeKey];
  if (!type || state.money < type.cost) return false;
  state.money -= type.cost;
  plot.stall = makeStall(typeKey);
  state.stats.built++;
  state.message = `${type.name} built!`;
  state.messageTimer = 3;
  return true;
}

/** Upgrade a stall one level. Returns false when it cannot be upgraded. */
export function upgradeStall(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || !plot.stall) return false;
  const stall = plot.stall;
  const cost = upgradeCostFor(stall.level);
  if (cost === null || state.money < cost) return false;
  state.money -= cost;
  stall.level++;
  state.message = `${STALL_TYPES[stall.type].name} upgraded to level ${stall.level}!`;
  state.messageTimer = 3;
  return true;
}

/** Fill a stall's stock to its cap. Returns false when nothing was needed. */
export function restockStall(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || !plot.stall) return false;
  const stall = plot.stall;
  const type = STALL_TYPES[stall.type];
  const cost = restockCostFor(type, stall.level, stall.stock);
  if (cost <= 0 || state.money < cost) return false;
  state.money -= cost;
  stall.stock = stockCapFor(type, stall.level);
  state.today.restock += cost;
  state.message = `${type.name} restocked.`;
  state.messageTimer = 2;
  return true;
}

/** Nudge a stall's price up or down within its allowed range. */
export function changePrice(state, plotIndex, delta) {
  const plot = state.plots[plotIndex];
  if (!plot || !plot.stall) return false;
  const stall = plot.stall;
  const next = Math.min(MAX_PRICE, Math.max(MIN_PRICE, stall.price + delta));
  if (next === stall.price) return false;
  stall.price = next;
  return true;
}

/** Hire a hawker. Returns the new staff member or null when it cannot hire. */
export function hireStaff(state) {
  if (state.staff.length >= MAX_STAFF) return null;
  if (state.money < HIRE_COST) return null;
  state.money -= HIRE_COST;
  const member = {
    id: state.nextStaffId++,
    name: state.staffNames[(state.nextStaffId - 2) % state.staffNames.length],
    wage: STAFF_WAGE,
    stallIndex: -1,
  };
  state.staff.push(member);
  state.message = `${member.name} joins the lane!`;
  state.messageTimer = 3;
  return member;
}

/** Charge the day's upkeep and wages, record the ledger row, start a new day. */
export function endDay(state) {
  let upkeep = 0;
  for (const plot of state.plots) {
    if (plot.stall) upkeep += STALL_TYPES[plot.stall.type].upkeep;
  }
  const wages = state.staff.length * STAFF_WAGE;
  state.money -= upkeep + wages;
  const row = {
    day: state.day,
    income: state.today.income,
    upkeep,
    wages,
    restock: state.today.restock,
    net: state.today.income - upkeep - wages - state.today.restock,
    weather: state.weather,
    festival: state.festival,
  };
  state.ledger.push(row);
  state.today = { income: 0, upkeep: 0, wages: 0, restock: 0 };
  state.day++;
  state.dayTime = 0;
  state.weather = weatherFor(state.seed, state.day);
  state.festival = isFestival(state.day);
  for (const plot of state.plots) {
    if (plot.stall) {
      plot.stall.servedToday = 0;
      plot.stall.earnedToday = 0;
    }
  }
  state.summary = row;
  state.panel = 'summary';
  if (state.money < DEBT_LIMIT) {
    state.gameOver = true;
    state.panel = 'gameover';
  }
  if (!state.won && state.reputation >= WIN_REPUTATION && state.money >= WIN_MONEY) {
    state.won = true;
    state.panel = 'win';
  }
}

/** Ledger totals across all finished days. */
export function ledgerTotals(state) {
  const totals = { income: 0, upkeep: 0, wages: 0, restock: 0, net: 0 };
  for (const row of state.ledger) {
    totals.income += row.income;
    totals.upkeep += row.upkeep;
    totals.wages += row.wages;
    totals.restock += row.restock;
    totals.net += row.net;
  }
  return totals;
}

/** The day's clock as a 0..1 fraction, for the sun dial on the HUD strip. */
export function dayFraction(state) {
  return Math.min(1, state.dayTime / DAY_SECONDS);
}

/** Advance the day clock by dt seconds of simulation time. */
export function advanceDay(state, dt) {
  state.dayTime += dt;
  if (state.dayTime >= DAY_SECONDS) endDay(state);
}
