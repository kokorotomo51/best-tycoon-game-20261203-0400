// Rendering: everything the player sees, drawn on one canvas at 1280x720.
// Buildings have distinct silhouettes, the HUD strip holds money, day,
// time and stock at a glance, and every clickable rect is registered as
// a hotspot for the input layer as it is drawn.

import { STALL_TYPES, WEATHER, stockCapFor } from './economy.js';
import { PLOTS, dayFraction } from './state.js';
import { addHotspot } from './input.js';
import { drawPanels } from './screens.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

/** Lantern colours strung across the top of the lane. */
const LANTERN_COLORS = ['#ff5a5a', '#ffb84f', '#ffe08a', '#7fd08a', '#6fb7ff'];

/** Draw the whole scene for this frame. `frame` counts rendered frames. */
export function drawScene(ctx, state, frame) {
  drawSky(ctx, state, frame);
  drawPromenade(ctx);
  for (let i = 0; i < PLOTS.length; i++) {
    const plot = PLOTS[i];
    if (state.plots[i].stall) drawStall(ctx, plot, state.plots[i].stall, state, frame, i);
    else drawEmptyPlot(ctx, plot, i, state);
  }
  for (const customer of state.customers) drawCustomer(ctx, customer);
  drawCoins(ctx, state);
  drawWeather(ctx, state, frame);
  drawHud(ctx, state);
  drawBottomBar(ctx, state);
  drawPanels(ctx, state, frame);
}

/** Night sky, stars, rooflines and the lantern strings over the lane. */
function drawSky(ctx, state, frame) {
  const sky = ctx.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#141a33');
  sky.addColorStop(1, '#2a2a4a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, 240);
  ctx.fillStyle = '#e8ecff';
  for (let i = 0; i < 40; i++) {
    const x = (i * 173 + 41) % VIEW_W;
    const y = (i * 67 + 13) % 150;
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(frame / 30 + i);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#1d1a2e';
  ctx.fillRect(0, 196, VIEW_W, 44);
  ctx.fillStyle = '#241f38';
  for (let x = 0; x < VIEW_W; x += 90) {
    const h = 26 + ((x / 90) % 3) * 10;
    ctx.fillRect(x + 8, 196 - h, 66, h + 44);
    ctx.beginPath();
    ctx.moveTo(x + 8, 196 - h);
    ctx.lineTo(x + 41, 196 - h - 16);
    ctx.lineTo(x + 74, 196 - h);
    ctx.closePath();
    ctx.fill();
  }
  drawLanterns(ctx, frame);
}

/** Two strings of glowing paper lanterns across the sky. */
function drawLanterns(ctx, frame) {
  for (let row = 0; row < 2; row++) {
    const y = 34 + row * 30;
    ctx.strokeStyle = '#3a3450';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y - 14);
    ctx.quadraticCurveTo(VIEW_W / 2, y + 22, VIEW_W, y - 14);
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const x = t * VIEW_W;
      const sag = Math.sin(t * Math.PI) * 18;
      const sway = Math.sin(frame / 40 + i) * 2;
      ctx.fillStyle = LANTERN_COLORS[i % LANTERN_COLORS.length];
      ctx.beginPath();
      ctx.ellipse(x + sway, y + sag, 11, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(x + sway - 3, y + sag - 4, 3, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The promenade the customers stroll along, with paving and planters. */
function drawPromenade(ctx) {
  ctx.fillStyle = '#4a4458';
  ctx.fillRect(0, 240, VIEW_W, 240);
  ctx.fillStyle = '#554e66';
  for (let y = 260; y < 480; y += 40) ctx.fillRect(0, y, VIEW_W, 2);
  for (let x = 20; x < VIEW_W; x += 80) ctx.fillRect(x, 240, 2, 240);
  ctx.fillStyle = '#5d5470';
  ctx.fillRect(0, 240, VIEW_W, 8);
  ctx.fillRect(0, 472, VIEW_W, 8);
  for (const x of [16, 1248]) {
    ctx.fillStyle = '#6b4a35';
    ctx.fillRect(x, 300, 18, 46);
    ctx.fillStyle = '#4f7d4a';
    ctx.beginPath();
    ctx.arc(x + 9, 292, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** An empty plot: a dashed pitch with a build hint. */
function drawEmptyPlot(ctx, plot, index, state) {
  ctx.save();
  ctx.strokeStyle = state.selectedPlot === index ? '#ffe08a' : '#8d86a8';
  ctx.lineWidth = state.selectedPlot === index ? 3 : 2;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(plot.x + 4, plot.y + 4, plot.w - 8, plot.h - 8);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(plot.x + 4, plot.y + 4, plot.w - 8, plot.h - 8);
  ctx.fillStyle = '#b9b2d0';
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('+ BUILD', plot.x + plot.w / 2, plot.y + plot.h / 2 - 6);
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Plot ${index + 1}`, plot.x + plot.w / 2, plot.y + plot.h / 2 + 20);
  ctx.restore();
  addHotspot(plot.x, plot.y, plot.w, plot.h, 'plot', index);
}

/** A built stall: one distinct silhouette per type, plus its live readouts. */
function drawStall(ctx, plot, stall, state, frame, index) {
  const type = STALL_TYPES[stall.type];
  const cx = plot.x + plot.w / 2;
  const top = plot.y + 14;
  const w = 150;
  const x0 = cx - w / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, plot.y + plot.h - 8, w / 2 + 8, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  drawStallBody(ctx, stall, type, x0, top, w, frame);
  ctx.fillStyle = '#241f38';
  ctx.fillRect(x0 - 6, top + 86, w + 12, 10);
  ctx.fillStyle = '#f2e3c6';
  ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  const signText = stall.queue.length > 0 ? `${type.sign} · Q${stall.queue.length}` : type.sign;
  ctx.fillText(signText, cx, top + 79);
  for (let s = 0; s < stall.level; s++) {
    ctx.fillStyle = '#ffd94f';
    drawStar(ctx, x0 + 14 + s * 18, top - 6, 7);
  }
  const cap = stockCapFor(type, stall.level);
  ctx.fillStyle = '#3a3450';
  ctx.fillRect(x0, top + 100, w, 8);
  ctx.fillStyle = stall.stock === 0 ? '#d94f4f' : '#7fd08a';
  ctx.fillRect(x0, top + 100, (w * stall.stock) / cap, 8);
  ctx.fillStyle = '#e8ecff';
  ctx.font = '14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`$${stall.price}  stock ${stall.stock}/${cap}`, cx, top + 122);
  if (stall.staffId !== null) {
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(x0 + w - 8, top + 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241f38';
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('H', x0 + w - 8, top + 10);
  }
  ctx.restore();
  addHotspot(plot.x, plot.y, plot.w, plot.h, 'plot', index);
}

/** The body of each stall type: a silhouette nobody confuses with another. */
function drawStallBody(ctx, stall, type, x0, top, w, frame) {
  const cx = x0 + w / 2;
  if (stall.type === 'noodle') {
    ctx.fillStyle = type.color;
    ctx.fillRect(x0 + 10, top + 30, w - 20, 56);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f2e3c6' : '#d94f4f';
      ctx.fillRect(x0 + 4 + i * 30, top + 8, 30, 22);
    }
    ctx.fillStyle = '#3a3450';
    ctx.fillRect(x0 + 52, top + 44, 46, 26);
    ctx.fillStyle = '#8fb7d9';
    ctx.beginPath();
    ctx.ellipse(cx, top + 44, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    drawSteam(ctx, cx, top + 26, frame);
  } else if (stall.type === 'grill') {
    ctx.fillStyle = '#3a3450';
    ctx.fillRect(x0 + 118, top - 6, 16, 40);
    drawSmoke(ctx, x0 + 126, top - 8, frame);
    ctx.fillStyle = type.color;
    ctx.fillRect(x0 + 10, top + 34, w - 20, 52);
    ctx.fillStyle = '#241f38';
    ctx.fillRect(x0 + 18, top + 42, w - 36, 18);
    ctx.strokeStyle = '#c9c2dd';
    ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + 18 + i * 22, top + 42);
      ctx.lineTo(x0 + 18 + i * 22, top + 60);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff8a3c';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(x0 + 34 + i * 28, top + 68, 5 + Math.sin(frame / 8 + i) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stall.type === 'sweet') {
    ctx.fillStyle = type.color;
    ctx.fillRect(x0 + 10, top + 34, w - 20, 52);
    ctx.fillStyle = type.roof;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x0 + 22 + i * 28, top + 34, 14, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillRect(x0 + 8, top + 18, w - 16, 16);
    const jarColors = ['#ff5a5a', '#ffd94f', '#7fd08a'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(x0 + 26 + i * 40, top + 46, 26, 30);
      ctx.fillStyle = jarColors[i];
      ctx.beginPath();
      ctx.arc(x0 + 39 + i * 40, top + 62, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stall.type === 'tea') {
    ctx.fillStyle = type.color;
    ctx.fillRect(x0 + 22, top + 34, w - 44, 52);
    ctx.fillStyle = type.roof;
    ctx.beginPath();
    ctx.moveTo(x0 + 8, top + 36);
    ctx.lineTo(cx, top + 2);
    ctx.lineTo(x0 + w - 8, top + 36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#241f38';
    ctx.fillRect(cx - 4, top - 8, 8, 10);
    ctx.fillStyle = '#f2e3c6';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x0 + 48 + i * 30, top + 62, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7fae9c';
      ctx.beginPath();
      ctx.arc(x0 + 48 + i * 30, top + 62, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2e3c6';
    }
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.ellipse(x0 + w - 4, top + 44, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = type.color;
    ctx.fillRect(x0 + 10, top + 34, w - 20, 52);
    ctx.fillStyle = type.roof;
    ctx.fillRect(x0 + 4, top + 20, w - 8, 14);
    ctx.fillStyle = '#f2e3c6';
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ TOYS ★', cx, top + 32);
    const balloonColors = ['#ff5a5a', '#ffd94f', '#7fd08a'];
    for (let i = 0; i < 3; i++) {
      const bx = x0 + 34 + i * 42;
      const by = top - 8 + Math.sin(frame / 25 + i * 2) * 3;
      ctx.strokeStyle = '#c9c2dd';
      ctx.beginPath();
      ctx.moveTo(bx, by + 10);
      ctx.lineTo(bx, top + 20);
      ctx.stroke();
      ctx.fillStyle = balloonColors[i];
      ctx.beginPath();
      ctx.ellipse(bx, by, 11, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Steam curls above the noodle pot. */
function drawSteam(ctx, x, y, frame) {
  ctx.strokeStyle = 'rgba(232,236,255,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const sway = Math.sin(frame / 12 + i * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(x - 12 + i * 12, y);
    ctx.quadraticCurveTo(x - 12 + i * 12 + sway, y - 8, x - 12 + i * 12 - sway, y - 16);
    ctx.stroke();
  }
}

/** Smoke puffs from the grill chimney. */
function drawSmoke(ctx, x, y, frame) {
  ctx.fillStyle = 'rgba(200,198,220,0.5)';
  for (let i = 0; i < 3; i++) {
    const t = ((frame / 20 + i / 3) % 1);
    ctx.beginPath();
    ctx.arc(x + t * 10, y - t * 26, 4 + t * 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A five-pointed star, for level pips and the reputation meter. */
export function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/** One customer: a strolling figure with a coloured coat and a bob. */
function drawCustomer(ctx, c) {
  const bob = Math.sin(c.bob) * 2;
  const x = c.x;
  const y = c.y + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, c.y + 20, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 2, 16, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x, y - 10, 8, 0, Math.PI * 2);
  ctx.fill();
  if (c.hat) {
    ctx.fillStyle = '#e8b84f';
    ctx.beginPath();
    ctx.ellipse(x, y - 15, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 6, y - 22, 12, 7);
  }
  if (c.mode === 'happy') {
    ctx.fillStyle = '#ffd94f';
    ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('♪', x, y - 26);
  } else if (c.mode === 'queued' && c.wait > c.patience * 0.6) {
    ctx.fillStyle = '#ff8a3c';
    ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 26);
  }
}

/** Coins flying from a stall to the money counter. */
function drawCoins(ctx, state) {
  for (const coin of state.coins) {
    ctx.fillStyle = '#ffd94f';
    ctx.beginPath();
    ctx.arc(coin.x, coin.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b8860b';
    ctx.beginPath();
    ctx.arc(coin.x, coin.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Rain streaks on rainy days. */
function drawWeather(ctx, state, frame) {
  if (state.weather !== 'rain') return;
  ctx.strokeStyle = 'rgba(160,190,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    const x = (i * 211 + frame * 9) % VIEW_W;
    const y = (i * 137 + frame * 22) % VIEW_H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 12);
    ctx.stroke();
  }
}

/** The strip holding money, time and stock: one glance tells the run. */
function drawHud(ctx, state) {
  ctx.fillStyle = '#1d1a2e';
  ctx.fillRect(0, 0, VIEW_W, 54);
  ctx.fillStyle = '#3a3450';
  ctx.fillRect(0, 54, VIEW_W, 2);
  ctx.fillStyle = state.money < 0 ? '#ff8a7a' : '#ffd94f';
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`$${Math.floor(state.money)}`, 24, 37);
  ctx.fillStyle = '#e8ecff';
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Day ${state.day}`, 180, 35);
  const frac = dayFraction(state);
  ctx.fillStyle = '#3a3450';
  ctx.beginPath();
  ctx.arc(316, 27, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe08a';
  const sunAngle = -Math.PI / 2 + frac * Math.PI;
  ctx.beginPath();
  ctx.arc(316 + Math.cos(sunAngle) * 9, 27 + Math.sin(sunAngle) * 9, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8d86a8';
  ctx.beginPath();
  ctx.arc(316, 27, 15, 0, Math.PI * 2);
  ctx.stroke();
  const weather = WEATHER[state.weather];
  ctx.fillStyle = '#e8ecff';
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${weather.icon} ${weather.name}`, 348, 35);
  if (state.festival) {
    ctx.fillStyle = '#ff8a3c';
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('★ FESTIVAL ★', 480, 35);
  }
  for (let s = 0; s < 5; s++) {
    ctx.fillStyle = s < Math.round(state.reputation) ? '#ffd94f' : '#3a3450';
    drawStar(ctx, 700 + s * 26, 27, 10);
  }
  ctx.fillStyle = '#e8ecff';
  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Rep ${state.reputation.toFixed(1)}`, 840, 35);
  let stock = 0;
  let cap = 0;
  for (const plot of state.plots) {
    if (plot.stall) {
      stock += plot.stall.stock;
      cap += stockCapFor(STALL_TYPES[plot.stall.type], plot.stall.level);
    }
  }
  ctx.fillText(`Stock ${stock}/${cap}`, 960, 35);
  ctx.fillText(`Staff ${state.staff.length}/${3}`, 1110, 35);
  if (state.messageTimer > 0) {
    ctx.fillStyle = '#ffe08a';
    ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW_W / 2, 76);
  }
}

/** The bottom bar: ledger, help, pause, speed and sound controls. */
function drawBottomBar(ctx, state) {
  ctx.fillStyle = '#1d1a2e';
  ctx.fillRect(0, 664, VIEW_W, 56);
  ctx.fillStyle = '#3a3450';
  ctx.fillRect(0, 664, VIEW_W, 2);
  barButton(ctx, 24, 676, 110, 32, 'Ledger (L)', state.panel === 'ledger');
  barButton(ctx, 146, 676, 100, 32, 'Help (H)', state.panel === 'help');
  barButton(ctx, 258, 676, 110, 32, state.paused ? 'Resume' : 'Pause', state.paused);
  barButton(ctx, 380, 676, 52, 32, '1×', state.speed === 1);
  barButton(ctx, 438, 676, 52, 32, '2×', state.speed === 2);
  barButton(ctx, 496, 676, 52, 32, '3×', state.speed === 3);
  barButton(ctx, 560, 676, 100, 32, 'Sound: on', false);
  ctx.fillStyle = '#8d86a8';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Click a plot to build · click a stall to manage it · goal: 5 stars and a thriving lane', 690, 697);
  addHotspot(24, 676, 110, 32, 'ledger', null);
  addHotspot(146, 676, 100, 32, 'help', null);
  addHotspot(258, 676, 110, 32, 'pause', null);
  addHotspot(380, 676, 52, 32, 'speed', 1);
  addHotspot(438, 676, 52, 32, 'speed', 2);
  addHotspot(496, 676, 52, 32, 'speed', 3);
  addHotspot(560, 676, 100, 32, 'mute', null);
}

/** One bottom-bar button. */
function barButton(ctx, x, y, w, h, label, active) {
  ctx.fillStyle = active ? '#7a6fb0' : '#3a3450';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = '#e8ecff';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 21);
}
