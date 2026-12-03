// Customers: they stroll in from the edges of the lane, pick a stall by
// appeal and price, queue, pay, and leave happy or walk away angry.
// Their choices drive the money, the reputation and the ledger.

import { STALL_TYPES, WEATHER, isFestival, demandFor, appealFor, cookTimeFor } from './economy.js';
import { PLOTS } from './state.js';
import { randFloat, randInt, randPick, randBool } from './random.js';

/** Where a customer walks: the promenade between the two rows of plots. */
export const WALK_Y = 352;
/** Seconds between customer arrivals at neutral demand. */
const BASE_SPAWN_INTERVAL = 2.2;
/** The most customers on the lane at once. */
const MAX_CUSTOMERS = 26;

/** A point in front of a plot where its queue stands. */
export function queueSpot(plotIndex, place) {
  const plot = PLOTS[plotIndex];
  const cx = plot.x + plot.w / 2;
  if (plotIndex < 4) return { x: cx + (place - 1) * 26, y: plot.y + plot.h + 26 + Math.floor(place / 3) * 24 };
  return { x: cx + (place - 1) * 26, y: plot.y - 26 - Math.floor(place / 3) * 24 };
}

/** How busy the lane is right now: weather, festivals and reputation. */
export function demandFactor(state) {
  const weather = WEATHER[state.weather];
  let factor = weather.spawn;
  if (state.festival) factor *= 2;
  factor *= 0.8 + (state.reputation / 5) * 0.4;
  return factor;
}

/** Spawn new customers on the lane's schedule. */
export function spawnCustomers(state, dt) {
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;
  state.spawnTimer = BASE_SPAWN_INTERVAL / demandFactor(state);
  if (state.customers.length >= MAX_CUSTOMERS) return;
  const fromLeft = randBool(state.rng, 0.5);
  const customer = {
    id: state.nextCustomerId++,
    x: fromLeft ? -20 : 1300,
    y: WALK_Y + randFloat(state.rng, -8, 8),
    dir: fromLeft ? 1 : -1,
    speed: randFloat(state.rng, 42, 62),
    budget: randInt(state.rng, 6, 26),
    patience: randFloat(state.rng, 14, 22),
    wait: 0,
    color: randPick(state.rng, ['#d94f4f', '#4f7dd9', '#d9a44f', '#5fae6b', '#9b5fd9', '#d96fa8', '#4fb3ae']),
    hat: randBool(state.rng, 0.35),
    mode: 'arrive',
    plot: -1,
    queuePlace: 0,
    bob: randFloat(state.rng, 0, Math.PI * 2),
  };
  chooseStall(state, customer);
  state.customers.push(customer);
}

/** Pick the best stall for a customer, or leave them browsing. */
export function chooseStall(state, customer) {
  let best = -1;
  let bestScore = -Infinity;
  for (let i = 0; i < state.plots.length; i++) {
    const plot = state.plots[i];
    if (!plot.stall) continue;
    const stall = plot.stall;
    const type = STALL_TYPES[stall.type];
    if (stall.stock <= 0) continue;
    if (stall.queue.length >= 3) continue;
    if (stall.price > customer.budget * 1.2) continue;
    let score = appealFor(type, stall.level) * demandFor(stall.price, type.price);
    score += teaAura(state, i);
    score -= stall.queue.length * 0.8;
    score += state.rng() * 0.6;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  if (best >= 0) {
    customer.plot = best;
    customer.mode = 'toQueue';
    state.plots[best].stall.queue.push(customer.id);
    customer.queuePlace = state.plots[best].stall.queue.length - 1;
  } else {
    customer.mode = 'browse';
    customer.browseX = randFloat(state.rng, 120, 1160);
  }
}

/** A tea house lifts the appeal of its neighbouring plots by its aura. */
export function teaAura(state, plotIndex) {
  let aura = 0;
  const neighbours = plotIndex < 4
    ? [plotIndex - 1, plotIndex + 1, plotIndex + 4]
    : [plotIndex - 1, plotIndex + 1, plotIndex - 4];
  for (const n of neighbours) {
    const plot = state.plots[n];
    if (plot && plot.stall && plot.stall.type === 'tea') aura += STALL_TYPES.tea.aura;
  }
  if (state.weather === 'rain') aura += WEATHER.rain.teaBonus * 0.5;
  return aura;
}

/** Move every customer one fixed step: walking, queuing, leaving. */
export function moveCustomers(state, dt) {
  const kept = [];
  for (const c of state.customers) {
    c.bob += dt * 6;
    if (c.mode === 'arrive' || c.mode === 'browse' || c.mode === 'toQueue') {
      const targetX = c.mode === 'toQueue' ? queueSpot(c.plot, c.queuePlace).x : c.mode === 'browse' ? c.browseX : (c.dir === 1 ? 1300 : -20);
      const dx = targetX - c.x;
      const step = c.speed * dt * Math.sign(dx);
      c.x += Math.abs(step) >= Math.abs(dx) ? dx : step;
      if (c.mode === 'toQueue') {
        const spot = queueSpot(c.plot, c.queuePlace);
        const dy = spot.y - c.y;
        c.y += Math.abs(dy) < 2 ? 0 : Math.sign(dy) * Math.min(Math.abs(dy), c.speed * dt);
        if (Math.abs(dx) < 2 && Math.abs(spot.y - c.y) < 3) c.mode = 'queued';
      } else if (Math.abs(dx) < 2) {
        if (c.mode === 'browse') {
          c.mode = 'leaving';
          c.wait = 0;
        } else {
          c.mode = 'leaving';
        }
      }
    } else if (c.mode === 'queued') {
      const spot = queueSpot(c.plot, c.queuePlace);
      c.x += (spot.x - c.x) * Math.min(1, dt * 4);
      c.y += (spot.y - c.y) * Math.min(1, dt * 4);
      c.wait += dt;
      if (c.wait > c.patience) {
        leaveQueue(state, c, false);
        c.mode = 'leaving';
        c.wait = 0;
      }
    } else if (c.mode === 'leaving' || c.mode === 'happy') {
      const exitX = c.dir === 1 ? 1300 : -20;
      const dx = exitX - c.x;
      c.x += Math.sign(dx) * c.speed * 1.3 * dt;
      c.y += (WALK_Y - c.y) * Math.min(1, dt * 2);
      if (Math.abs(dx) < 4) continue;
    }
    kept.push(c);
  }
  state.customers = kept;
}

/** Number every queued customer from the front after a queue changes. */
export function reindexQueue(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || !plot.stall) return;
  plot.stall.queue.forEach((id, place) => {
    const customer = state.customers.find((c) => c.id === id);
    if (customer) customer.queuePlace = place;
  });
}

/** Take a customer out of their stall's queue and shift the rest forward. */
export function leaveQueue(state, customer, served) {
  const plot = state.plots[customer.plot];
  if (!plot || !plot.stall) return;
  const queue = plot.stall.queue;
  const at = queue.indexOf(customer.id);
  if (at >= 0) queue.splice(at, 1);
  reindexQueue(state, customer.plot);
  if (!served) {
    state.reputation = Math.max(0, state.reputation - 0.06);
    state.stats.lost++;
  }
}

/** Cook and serve: the front of each queue is served when its timer ends. */
export function serveStalls(state, dt) {
  for (let i = 0; i < state.plots.length; i++) {
    const plot = state.plots[i];
    if (!plot.stall) continue;
    const stall = plot.stall;
    if (stall.queue.length === 0) {
      stall.cookTimer = 0;
      continue;
    }
    const type = STALL_TYPES[stall.type];
    let cook = cookTimeFor(type, stall.level);
    if (stall.staffId !== null) cook *= 0.6;
    stall.cookTimer += dt;
    if (stall.cookTimer < cook) continue;
    stall.cookTimer = 0;
    const frontId = stall.queue[0];
    const customer = state.customers.find((c) => c.id === frontId);
    if (!customer) {
      stall.queue.shift();
      continue;
    }
    if (stall.stock <= 0) {
      leaveQueue(state, customer, false);
      customer.mode = 'leaving';
      customer.wait = 0;
      continue;
    }
    stall.stock--;
    stall.queue.shift();
    reindexQueue(state, i);
    state.money += stall.price;
    state.today.income += stall.price;
    state.stats.earned += stall.price;
    state.stats.served++;
    stall.servedToday++;
    stall.earnedToday += stall.price;
    state.reputation = Math.min(5, state.reputation + 0.04);
    spawnCoins(state, i, stall.price);
    customer.mode = 'happy';
    customer.wait = 0;
  }
}

/** Gold coins that fly from a stall up to the money counter. */
export function spawnCoins(state, plotIndex, amount) {
  const plot = PLOTS[plotIndex];
  const n = Math.min(5, 1 + Math.floor(amount / 6));
  for (let k = 0; k < n; k++) {
    state.coins.push({
      x: plot.x + plot.w / 2 + (state.rng() - 0.5) * 60,
      y: plot.y + plot.h / 2,
      vx: (state.rng() - 0.5) * 40,
      vy: -randFloat(state.rng, 60, 120),
      life: 0,
    });
  }
}

/** Coins arc up, then home in on the money counter and vanish. */
export function moveCoins(state, dt) {
  const kept = [];
  for (const coin of state.coins) {
    coin.life += dt;
    if (coin.life < 0.45) {
      coin.x += coin.vx * dt;
      coin.y += coin.vy * dt;
      coin.vy += 220 * dt;
    } else {
      const tx = 150;
      const ty = 30;
      const dx = tx - coin.x;
      const dy = ty - coin.y;
      const dist = Math.hypot(dx, dy);
      const speed = 520 * dt;
      if (dist < speed + 6) continue;
      coin.x += (dx / dist) * speed;
      coin.y += (dy / dist) * speed;
    }
    if (coin.life < 2.5) kept.push(coin);
  }
  state.coins = kept;
}
