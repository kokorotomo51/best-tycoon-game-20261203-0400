// The economy of Ember Lane: what each stall type costs, earns and needs,
// how upgrades and prices interact, and how weather and festivals move demand.
// All numbers live here so the whole game can be rebalanced from one file.

/** Seconds of one in-game day at speed 1. */
export const DAY_SECONDS = 75;
/** The most stalls the lane holds (two rows of four plots). */
export const PLOT_COUNT = 8;
/** The most hawkers (staff) the player can hire. */
export const MAX_STAFF = 3;
/** Starting money for a new run. */
export const START_MONEY = 400;
/** Starting reputation on the 0..5 scale. */
export const START_REPUTATION = 2.5;
/** Hire cost of one hawker, plus this wage every day. */
export const HIRE_COST = 150;
export const STAFF_WAGE = 15;
/** The goal: reach this reputation and this much money to become a Lane Legend. */
export const WIN_REPUTATION = 4.8;
export const WIN_MONEY = 2000;
/** Money below this ends the run in debt. */
export const DEBT_LIMIT = -100;

/**
 * The five stall types. cost: build price. upkeep: charged every day.
 * price: default selling price. cook: seconds to serve one customer.
 * stock: servings held at full stock. restockUnit: cost of one serving.
 * appeal: base draw for customers. aura: bonus appeal given to neighbours.
 */
export const STALL_TYPES = {
  noodle: {
    key: 'noodle', name: 'Noodle Cart', short: 'Noodles',
    cost: 120, upkeep: 6, price: 8, cook: 3.0, stock: 20, restockUnit: 3,
    appeal: 3, aura: 0, color: '#e2725b', roof: '#f2e3c6', sign: 'NOODLES',
  },
  grill: {
    key: 'grill', name: 'Grill Stand', short: 'Grill',
    cost: 220, upkeep: 10, price: 14, cook: 4.5, stock: 14, restockUnit: 6,
    appeal: 4, aura: 0, color: '#8a5a3b', roof: '#d98e4a', sign: 'GRILL',
  },
  sweet: {
    key: 'sweet', name: 'Sweet Stall', short: 'Sweets',
    cost: 160, upkeep: 8, price: 10, cook: 3.5, stock: 16, restockUnit: 4,
    appeal: 3, aura: 0, color: '#e58bb1', roof: '#f7c8d8', sign: 'SWEETS',
  },
  tea: {
    key: 'tea', name: 'Tea House', short: 'Tea',
    cost: 300, upkeep: 12, price: 12, cook: 2.5, stock: 24, restockUnit: 4,
    appeal: 4, aura: 1, color: '#4f7d6b', roof: '#7fae9c', sign: 'TEA',
  },
  toy: {
    key: 'toy', name: 'Toy Booth', short: 'Toys',
    cost: 260, upkeep: 9, price: 18, cook: 6.0, stock: 10, restockUnit: 8,
    appeal: 5, aura: 0, color: '#4a6fa5', roof: '#f2d060', sign: 'TOYS',
  },
};

/** The stall types in build-menu order. */
export const STALL_ORDER = ['noodle', 'grill', 'sweet', 'tea', 'toy'];

/** Upgrade prices per target level (level 1 -> 2, then 2 -> 3). */
export const UPGRADE_COSTS = { 2: 150, 3: 280 };
/** The highest stall level. */
export const MAX_LEVEL = 3;

/** Cook time multiplier per level: higher levels serve faster. */
export function cookTimeFor(type, level) {
  return type.cook * Math.pow(0.75, level - 1);
}

/** Stock capacity per level: higher levels hold more servings. */
export function stockCapFor(type, level) {
  return type.stock + (level - 1) * 8;
}

/** Appeal per level: higher levels draw more customers. */
export function appealFor(type, level) {
  return type.appeal + (level - 1);
}

/** Cost of filling a stall's stock back to its cap. */
export function restockCostFor(type, level, stock) {
  return Math.max(0, stockCapFor(type, level) - stock) * type.restockUnit;
}

/** Cost of upgrading a stall to the next level, or null at the top. */
export function upgradeCostFor(level) {
  return level >= MAX_LEVEL ? null : UPGRADE_COSTS[level + 1];
}

/** Weather of a day: sun draws crowds, rain thins them but tea sells. */
export const WEATHER = {
  sun: { name: 'Sunny', spawn: 1.15, teaBonus: 0, icon: '☀' },
  cloud: { name: 'Cloudy', spawn: 1.0, teaBonus: 0, icon: '☁' },
  rain: { name: 'Rainy', spawn: 0.6, teaBonus: 2, icon: '☂' },
};

/** Every fifth day is a festival: twice the foot traffic. */
export const FESTIVAL_EVERY = 5;

export function isFestival(day) {
  return day % FESTIVAL_EVERY === 0;
}

/** How strongly demand responds when a price moves away from its default. */
export function demandFor(price, basePrice) {
  const ratio = price / basePrice;
  if (ratio <= 1) return 1 + (1 - ratio) * 0.35;
  return Math.max(0.3, 1 - (ratio - 1) * 0.8);
}

/** The cheapest and dearest price a stall may charge. */
export const MIN_PRICE = 4;
export const MAX_PRICE = 30;
