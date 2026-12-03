// Overlay screens: the title screen, the build menu, the stall panel,
// the ledger and profit screen, the day summary, help, and the win and
// game-over panels. Each panel draws itself and registers its buttons.

import {
  STALL_TYPES, STALL_ORDER, WEATHER, MAX_LEVEL, HIRE_COST,
  MAX_STAFF, WIN_REPUTATION, WIN_MONEY, stockCapFor, upgradeCostFor,
  restockCostFor, MIN_PRICE, MAX_PRICE,
} from './economy.js';
import { ledgerTotals } from './state.js';
import { addHotspot } from './input.js';
import { drawStar } from './render.js';

/** Draw whichever panel the state currently shows, if any. */
export function drawPanels(ctx, state, frame) {
  if (state.panel === 'title') drawTitle(ctx, state, frame);
  else if (state.panel === 'build') drawBuildMenu(ctx, state);
  else if (state.panel === 'stall') drawStallPanel(ctx, state);
  else if (state.panel === 'ledger') drawLedger(ctx, state);
  else if (state.panel === 'summary') drawSummary(ctx, state);
  else if (state.panel === 'help') drawHelp(ctx, state);
  else if (state.panel === 'win') drawWin(ctx, state);
  else if (state.panel === 'gameover') drawGameOver(ctx, state);
}

/** A dim veil behind every modal panel. */
function veil(ctx, alpha) {
  ctx.fillStyle = `rgba(10, 8, 24, ${alpha})`;
  ctx.fillRect(0, 0, 1280, 720);
}

/** A centred panel box with a title. Returns its rect. */
function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = '#241f38';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#7a6fb0';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, x + w / 2, y + 38);
  return { x, y, w, h };
}

/** A clickable button inside a panel. */
function panelButton(ctx, x, y, w, h, label, action, arg, enabled) {
  ctx.fillStyle = enabled === false ? '#4a4458' : '#7a6fb0';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = enabled === false ? '#8d86a8' : '#ffffff';
  ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
  if (enabled !== false) addHotspot(x, y, w, h, action, arg);
}

/** The title screen: the game's name, its goal, and the start button. */
function drawTitle(ctx, state, frame) {
  veil(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 84px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('EMBER LANE', 640, 210);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '26px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('A night-market tycoon', 640, 252);
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#b9b2d0';
  ctx.fillText('Build stalls on eight plots, feed the crowds, and grow a quiet lane', 640, 292);
  ctx.fillText('into the street everyone talks about.', 640, 318);
  ctx.fillStyle = '#ffd94f';
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Goal: reach ${WIN_REPUTATION} stars and $${WIN_MONEY} in the bank`, 640, 356);
  for (let s = 0; s < 5; s++) {
    ctx.fillStyle = '#ffd94f';
    drawStar(ctx, 560 + s * 40, 392, 15);
  }
  panelButton(ctx, 540, 430, 200, 52, 'Start the lane', 'start', null, true);
  ctx.fillStyle = '#b9b2d0';
  ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Mouse to build and manage · L ledger · Space pause · H help', 640, 522);
  ctx.fillText('Prices, weather, festivals and word of mouth all move demand.', 640, 548);
  void frame;
}

/** The build menu: every stall type with its cost, on the selected plot. */
function drawBuildMenu(ctx, state) {
  veil(ctx, 0.45);
  const box = panelBox(ctx, 190, 110, 900, 480, `Build on Plot ${state.selectedPlot + 1}`);
  ctx.fillStyle = '#b9b2d0';
  ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Pick a stall. Costs, upkeep and serving speed all interact with demand.', box.x + box.w / 2, box.y + 66);
  const cardW = 160;
  const gap = 12;
  const totalW = STALL_ORDER.length * cardW + (STALL_ORDER.length - 1) * gap;
  let x = box.x + (box.w - totalW) / 2;
  const y = box.y + 92;
  for (const key of STALL_ORDER) {
    const type = STALL_TYPES[key];
    const afford = state.money >= type.cost;
    ctx.fillStyle = afford ? '#3a3450' : '#2c2a3a';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, 300, 8);
    ctx.fill();
    ctx.strokeStyle = type.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = type.color;
    ctx.fillRect(x + 10, y + 14, cardW - 20, 8);
    ctx.fillStyle = '#e8ecff';
    ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(type.name, x + cardW / 2, y + 52);
    ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#b9b2d0';
    const lines = [
      `Build $${type.cost}`,
      `Upkeep $${type.upkeep}/day`,
      `Price $${type.price}`,
      `Serves in ${type.cook}s`,
      `Stock ${type.stock}`,
      `Appeal ${type.appeal}`,
    ];
    if (key === 'tea') lines.push('Lifts neighbours');
    lines.forEach((line, i) => ctx.fillText(line, x + cardW / 2, y + 82 + i * 26));
    panelButton(ctx, x + 20, y + 246, cardW - 40, 38, afford ? 'Build' : 'Too dear', 'build', key, afford);
    x += cardW + gap;
  }
  panelButton(ctx, box.x + box.w / 2 - 80, box.y + box.h - 56, 160, 38, 'Cancel', 'close', null, true);
}

/** The stall panel: price, upgrade, restock and the staff view. */
function drawStallPanel(ctx, state) {
  const plot = state.plots[state.selectedPlot];
  if (!plot || !plot.stall) return;
  const stall = plot.stall;
  const type = STALL_TYPES[stall.type];
  veil(ctx, 0.45);
  const box = panelBox(ctx, 340, 96, 600, 520, `${type.name} · Plot ${state.selectedPlot + 1}`);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8ecff';
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  const rows = [
    `Level ${stall.level} of ${MAX_LEVEL}`,
    `Served today: ${stall.servedToday}  ·  Earned today: $${stall.earnedToday}`,
    `Stock: ${stall.stock} of ${stockCapFor(type, stall.level)}`,
    `Upkeep: $${type.upkeep} a day`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, box.x + 40, box.y + 76 + i * 30));
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Price: $${stall.price}`, box.x + 40, box.y + 216);
  panelButton(ctx, box.x + 200, box.y + 192, 44, 34, '−', 'price', -1, stall.price > MIN_PRICE);
  panelButton(ctx, box.x + 252, box.y + 192, 44, 34, '+', 'price', 1, stall.price < MAX_PRICE);
  ctx.fillStyle = '#b9b2d0';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Higher prices earn more per sale but turn browsers away.', box.x + 40, box.y + 244);
  const upCost = upgradeCostFor(stall.level);
  const upLabel = upCost === null ? 'Top level' : `Upgrade $${upCost}`;
  panelButton(ctx, box.x + 40, box.y + 268, 240, 40, upLabel, 'upgrade', null, upCost !== null && state.money >= upCost);
  const reCost = restockCostFor(type, stall.level, stall.stock);
  const reLabel = reCost <= 0 ? 'Stock full' : `Restock $${reCost}`;
  panelButton(ctx, box.x + 300, box.y + 268, 240, 40, reLabel, 'restock', null, reCost > 0 && state.money >= reCost);
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Hawkers on the lane', box.x + 40, box.y + 348);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
  if (state.staff.length === 0) {
    ctx.fillText('No hawkers yet. Hire one to serve the busiest stall faster.', box.x + 40, box.y + 376);
  } else {
    state.staff.forEach((member, i) => {
      const where = member.stallIndex >= 0 ? `Plot ${member.stallIndex + 1}` : 'Resting';
      ctx.fillText(`${member.name} · wage $${member.wage}/day · ${where}`, box.x + 40, box.y + 376 + i * 26);
    });
  }
  const hireLabel = state.staff.length >= MAX_STAFF ? 'Full crew' : `Hire hawker $${HIRE_COST}`;
  panelButton(ctx, box.x + 40, box.y + 452, 240, 40, hireLabel, 'hire', null, state.staff.length < MAX_STAFF && state.money >= HIRE_COST);
  panelButton(ctx, box.x + box.w - 200, box.y + box.h - 56, 160, 38, 'Done', 'close', null, true);
}

/** The ledger and profit screen: every finished day, its costs and its net. */
function drawLedger(ctx, state) {
  veil(ctx, 0.55);
  const box = panelBox(ctx, 290, 70, 700, 560, 'Ledger · profit by day');
  ctx.textAlign = 'left';
  ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
  const headers = ['Day', 'Income', 'Upkeep', 'Wages', 'Restock', 'Net'];
  const colX = [box.x + 36, box.x + 116, box.x + 216, box.x + 316, box.x + 416, box.x + 526];
  ctx.fillStyle = '#8d86a8';
  headers.forEach((h, i) => ctx.fillText(h, colX[i], box.y + 66));
  ctx.strokeStyle = '#3a3450';
  ctx.beginPath();
  ctx.moveTo(box.x + 30, box.y + 76);
  ctx.lineTo(box.x + box.w - 30, box.y + 76);
  ctx.stroke();
  const rows = state.ledger.slice(-14);
  if (rows.length === 0) {
    ctx.fillStyle = '#b9b2d0';
    ctx.fillText('No finished days yet. Finish a day to see its profit here.', box.x + 36, box.y + 110);
  }
  rows.forEach((row, i) => {
    const y = box.y + 104 + i * 26;
    ctx.fillStyle = '#e8ecff';
    const cells = [
      `${row.day}${row.festival ? ' ★' : ''}${row.weather === 'rain' ? ' ☂' : ''}`,
      `$${row.income}`, `$${row.upkeep}`, `$${row.wages}`, `$${row.restock}`,
    ];
    cells.forEach((cell, j) => ctx.fillText(cell, colX[j], y));
    ctx.fillStyle = row.net >= 0 ? '#7fd08a' : '#ff8a7a';
    ctx.fillText(`$${row.net}`, colX[5], y);
  });
  const totals = ledgerTotals(state);
  const ty = box.y + 104 + rows.length * 26 + 8;
  ctx.strokeStyle = '#3a3450';
  ctx.beginPath();
  ctx.moveTo(box.x + 30, ty - 18);
  ctx.lineTo(box.x + box.w - 30, ty - 18);
  ctx.stroke();
  ctx.fillStyle = '#e8ecff';
  ctx.fillText('Totals', colX[0], ty + 8);
  ctx.fillText(`$${totals.income}`, colX[1], ty + 8);
  ctx.fillText(`$${totals.upkeep}`, colX[2], ty + 8);
  ctx.fillText(`$${totals.wages}`, colX[3], ty + 8);
  ctx.fillText(`$${totals.restock}`, colX[4], ty + 8);
  ctx.fillStyle = totals.net >= 0 ? '#7fd08a' : '#ff8a7a';
  ctx.fillText(`$${totals.net}`, colX[5], ty + 8);
  ctx.fillStyle = '#b9b2d0';
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('A red day is usually a rainy day with full upkeep.', box.x + 36, ty + 36);
  ctx.fillText('Cheaper stalls and lower prices carry the lane through it.', box.x + 36, ty + 58);
  panelButton(ctx, box.x + box.w - 200, box.y + box.h - 56, 160, 38, 'Close', 'close', null, true);
}

/** The day summary shown when a day ends: what the day earned and cost. */
function drawSummary(ctx, state) {
  const row = state.summary;
  if (!row) return;
  veil(ctx, 0.5);
  const box = panelBox(ctx, 430, 170, 420, 330, `Day ${row.day} closes`);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8ecff';
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  const weather = WEATHER[row.weather];
  ctx.fillText(`${weather.icon} ${weather.name}${row.festival ? ' · Festival' : ''}`, 640, box.y + 72);
  const lines = [
    `Income $${row.income}`,
    `Upkeep $${row.upkeep} · Wages $${row.wages} · Restock $${row.restock}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, box.y + 108 + i * 32));
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = row.net >= 0 ? '#7fd08a' : '#ff8a7a';
  ctx.fillText(`Net ${row.net >= 0 ? '+' : ''}$${row.net}`, 640, box.y + 186);
  ctx.fillStyle = '#b9b2d0';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(row.net < 0 ? 'A slow day. The ledger remembers it.' : 'A good day on the lane.', 640, box.y + 220);
  panelButton(ctx, 560, box.y + box.h - 56, 160, 38, `Start Day ${state.day}`, 'close', null, true);
}

/** The help panel: how the lane works, in one screen. */
function drawHelp(ctx, state) {
  veil(ctx, 0.55);
  const box = panelBox(ctx, 330, 90, 620, 520, 'How to play');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8ecff';
  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  const lines = [
    'Click an empty plot, pick a stall, and watch the crowds come.',
    'Customers queue at the stall they fancy and pay on being served.',
    'Coins fly to your money counter as each sale lands.',
    'Click a stall to change its price, upgrade it, restock it,',
    'or hire a hawker to serve its queue faster.',
    'Rain thins the crowds; festivals double them. Tea houses',
    'lift the stalls beside them, and a high price turns',
    'browsers away while a low one fills every queue.',
    'Each day charges upkeep and wages. The ledger (L) shows',
    'which days made money and which ones cost you.',
    'Reach the goal stars and savings to become a Lane Legend.',
    'Keys: L ledger · Space pause · H help · Esc close.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, box.x + 44, box.y + 74 + i * 30));
  panelButton(ctx, box.x + box.w / 2 - 80, box.y + box.h - 56, 160, 38, 'Close', 'close', null, true);
  void state;
}

/** The win panel: the lane is a legend. */
function drawWin(ctx, state) {
  veil(ctx, 0.5);
  const box = panelBox(ctx, 430, 180, 420, 300, 'Lane Legend!');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe08a';
  ctx.font = '22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('The whole city talks about', 640, box.y + 76);
  ctx.fillText('Ember Lane tonight.', 640, box.y + 106);
  for (let s = 0; s < 5; s++) {
    ctx.fillStyle = '#ffd94f';
    drawStar(ctx, 560 + s * 40, box.y + 142, 15);
  }
  ctx.fillStyle = '#e8ecff';
  ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Day ${state.day} · $${Math.floor(state.money)} in the bank`, 640, box.y + 182);
  panelButton(ctx, 560, box.y + box.h - 56, 160, 38, 'Keep playing', 'close', null, true);
}

/** The game-over panel: debt ended the run, with a fresh start. */
function drawGameOver(ctx, state) {
  veil(ctx, 0.6);
  const box = panelBox(ctx, 430, 180, 420, 300, 'The lane closes');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8ecff';
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Upkeep and wages outran the takings.', 640, box.y + 78);
  ctx.fillText(`The lane lasted ${state.day} days and served`, 640, box.y + 110);
  ctx.fillText(`${state.stats.served} customers.`, 640, box.y + 140);
  ctx.fillStyle = '#b9b2d0';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Cheaper stalls and fuller queues carry a lane', 640, box.y + 176);
  ctx.fillText('through the rainy days.', 640, box.y + 200);
  panelButton(ctx, 560, box.y + box.h - 56, 160, 38, 'Start over', 'restart', null, true);
}
