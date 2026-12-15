// main.js — The Clockwork Conservatory, a spot-the-difference game.
//
// Two near-identical procedural paintings hang side by side in brass
// frames. Click a difference in either picture and it is ringed on both,
// with a chime and a burst of sparks; click wrong and the clock loses five
// seconds. Four pictures of rising difficulty, hints, a magnifier lens,
// streaks and stars. Shot modes (?shot=play|harbor|night|win) pose real
// mid-game states deterministically for screenshots.

import { SCENES } from './scenes.js';
import { drawScene } from './draw-scene.js';
import { GameState } from './game-state.js';
import { sfx } from './audio.js';
import { attachInput } from './input.js';
import {
  drawBackdrop, drawBottomBar, drawButton, drawCard, drawHUD,
  drawPanelFrame, drawStar, rr, text, GOLD, GOLD_LIGHT, INK, MUTED,
} from './ui.js';

const W = 1280;
const H = 800;
const PANEL_W = 596;
const PANEL_H = 596;
const PANEL_Y = 112;
const PANELS = [
  { x: 28, y: PANEL_Y, w: PANEL_W, h: PANEL_H, variant: 'original', caption: 'THE ORIGINAL' },
  { x: W - 28 - PANEL_W, y: PANEL_Y, w: PANEL_W, h: PANEL_H, variant: 'altered', caption: 'THE ALTERED COPY' },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const state = new GameState(SCENES);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const frozen = Boolean(shot); // screenshot poses never tick down

let mouse = { x: -9999, y: -9999 };
let shiftHeld = false;
let magnifierOn = false;
let particles = [];
let floaters = [];
let wrongMarks = [];
let shakeUntil = 0;
let shakePanel = -1;
let lastTickSecond = -1;
let buttons = [];
let view = { scale: 1, ox: 0, oy: 0, dpr: 1 };

function announce(msg) { if (statusEl) statusEl.textContent = msg; }

/* ------------------------- posed screenshot states ------------------------ */
function poseShot() {
  const preFind = (count, score, streak, timeLeft, mistakes, hintNext) => {
    state.scene.differences.slice(0, count).forEach((d) => {
      state.found.add(d.id);
      state.lastFoundAt.set(d.id, -10);
    });
    state.roundScore = score;
    state.streak = streak;
    state.bestStreak = streak;
    state.timeLeft = timeLeft;
    state.mistakes = mistakes;
    state.elapsed = 60;
    if (hintNext && state.scene.differences[count]) {
      state.hintId = state.scene.differences[count].id;
      state.hintUntil = 1e9;
      state.hintsLeft = 2;
      state.hintsUsed = 1;
    }
    state.mode = 'playing';
  };
  if (shot === 'play') { state.startLevel(0); preFind(3, 375, 3, 96, 1, true); }
  else if (shot === 'harbor') { state.startLevel(1); preFind(4, 550, 2, 88, 1, false); }
  else if (shot === 'observatory') { state.startLevel(2); preFind(4, 625, 3, 82, 1, true); }
  else if (shot === 'night') { state.startLevel(3); preFind(5, 800, 4, 74, 2, false); }
  else if (shot === 'win') {
    state.startLevel(0);
    preFind(state.total, 0, 5, 47, 2, false);
    state.hintsUsed = 1;
    state.hintsLeft = 2;
    state.roundScore = 1150;
    state.finishWin();
  }
}
if (frozen) poseShot();

/* ------------------------------- sizing ---------------------------------- */
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  view = {
    dpr,
    scale,
    ox: (window.innerWidth - W * scale) / 2,
    oy: (window.innerHeight - H * scale) / 2,
  };
}
window.addEventListener('resize', resize);
resize();

function toLogical(px, py) {
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}

/* ------------------------------ effects ---------------------------------- */
const SPARK_COLS = ['#f7c948', '#ffe98a', '#7ae0b8', '#ff8fab', '#ffffff'];
function burst(cx, cy, count = 26) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 190;
    particles.push({
      x: cx, y: cy,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0, max: 0.55 + Math.random() * 0.6,
      size: 2 + Math.random() * 4,
      col: SPARK_COLS[i % SPARK_COLS.length],
    });
  }
}
function floater(cx, cy, str, col = GOLD_LIGHT) {
  floaters.push({ x: cx, y: cy, str, col, life: 0 });
}
function panelPoint(panel, diff) {
  return { x: panel.x + diff.x * panel.w, y: panel.y + diff.y * panel.h };
}

/* ------------------------------ actions ---------------------------------- */
function startLevel(index) {
  state.startLevel(index);
  particles = []; floaters = []; wrongMarks = [];
  lastTickSecond = -1;
  announce(`${state.scene.name}. Find ${state.total} differences.`);
}

function doHint() {
  const pick = state.useHint();
  if (pick) {
    sfx.hint();
    announce(`Hint: look near ${pick.label}. ${state.hintsLeft} hints left.`);
  } else if (state.mode === 'playing') {
    announce('No hints left.');
  }
}

function handleAction(id) {
  sfx.unlock();
  if (id.startsWith('level:')) { sfx.click(); startLevel(Number(id.slice(6))); return; }
  switch (id) {
    case 'start': sfx.click(); startLevel(state.levelIndex); break;
    case 'next': sfx.click(); startLevel(Math.min(state.levelIndex + 1, SCENES.length - 1)); break;
    case 'restart': case 'retry': sfx.click(); startLevel(state.levelIndex); break;
    case 'menu': sfx.click(); state.mode = 'title'; break;
    case 'pause': case 'resume': sfx.click(); state.togglePause(); break;
    case 'hint': doHint(); break;
    case 'magnifier': sfx.click(); magnifierOn = !magnifierOn; break;
    case 'mute': sfx.click(); announce(sfx.toggleMute() ? 'Sound off.' : 'Sound on.'); break;
    default: break;
  }
}

function tapPanel(panelIndex, nx, ny) {
  if (state.mode !== 'playing') return;
  const panel = PANELS[panelIndex];
  const result = state.tryClick(nx, ny, panel.w);
  const cx = panel.x + nx * panel.w;
  const cy = panel.y + ny * panel.h;
  if (result.kind === 'found') {
    sfx.found(state.streak - 1);
    for (const p of PANELS) {
      const pt = panelPoint(p, result.diff);
      burst(pt.x, pt.y, 24);
    }
    floater(cx, cy - 34, `+${result.points}`);
    announce(`Found ${result.diff.label}. ${state.remaining} to go.`);
    if (state.mode === 'won') {
      sfx.win();
      for (const p of PANELS) burst(p.x + p.w / 2, p.y + p.h / 2, 60);
      announce(`Picture complete! ${state.stars()} stars.`);
    }
  } else if (result.kind === 'already') {
    sfx.click();
    floater(cx, cy - 30, 'already found', MUTED);
  } else {
    sfx.wrong();
    wrongMarks.push({ x: cx, y: cy, at: performance.now() });
    shakeUntil = performance.now() + 320;
    shakePanel = panelIndex;
    floater(cx, cy - 34, '−5s', '#ff8a6e');
    announce(`Not a difference. Five seconds lost, ${state.remaining} still to find.`);
    if (state.timeLeft <= 0) { state.mode = 'lost'; sfx.lose(); }
  }
}

attachInput(canvas, {
  toLogical,
  onMove(x, y) { mouse = { x, y }; },
  onTap(x, y) {
    sfx.unlock();
    for (const btn of buttons) {
      if (!btn.disabled && x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        handleAction(btn.id);
        return;
      }
    }
    if (state.mode !== 'playing') return;
    PANELS.forEach((panel, i) => {
      if (x >= panel.x && x <= panel.x + panel.w && y >= panel.y && y <= panel.y + panel.h) {
        tapPanel(i, (x - panel.x) / panel.w, (y - panel.y) / panel.h);
      }
    });
  },
  onKey(key, event) {
    if (key === 'Shift') shiftHeld = true;
    if (key === 'up:Shift') shiftHeld = false;
    const k = key.toLowerCase();
    if (k === 'h') { sfx.unlock(); doHint(); }
    else if (k === 'p' || key === 'Escape') {
      if (state.mode === 'playing' || state.mode === 'paused') state.togglePause();
    } else if (k === 'r' && state.mode !== 'title') startLevel(state.levelIndex);
    else if (k === 'm') magnifierOn = !magnifierOn;
    else if (key === 'Enter') {
      if (state.mode === 'title') startLevel(state.levelIndex);
      else if (state.mode === 'won') handleAction(state.hasNext ? 'next' : 'menu');
      else if (state.mode === 'lost') startLevel(state.levelIndex);
      else if (state.mode === 'paused') state.togglePause();
    } else if (['1', '2', '3', '4'].includes(key) && state.mode === 'title') {
      startLevel(Number(key) - 1);
    }
    if (['h', 'p', 'r', 'm'].includes(k)) event.preventDefault();
  },
});

/* ------------------------------ buttons ---------------------------------- */
function bottomButtons() {
  const y = H - 59;
  const h = 38;
  const list = [
    { id: 'hint', label: `Hint · ${state.hintsLeft}`, x: 40, y, w: 118, h, disabled: state.mode !== 'playing' || state.hintsLeft <= 0 },
    { id: 'magnifier', label: magnifierOn ? 'Lens · on' : 'Lens · hold ⇧', x: 166, y, w: 158, h, active: magnifierOn },
    { id: 'pause', label: state.mode === 'paused' ? 'Resume' : 'Pause', x: 332, y, w: 104, h, disabled: !(state.mode === 'playing' || state.mode === 'paused') },
    { id: 'restart', label: 'Restart', x: 444, y, w: 110, h, disabled: state.mode === 'title' },
    { id: 'menu', label: 'Gallery', x: 562, y, w: 104, h },
    { id: 'mute', label: sfx.muted ? 'Sound · off' : 'Sound · on', x: W - 172, y, w: 132, h },
  ];
  return list;
}

function levelDots() {
  // Clickable progress dots for the four pictures, centred in the bar.
  const dots = [];
  const cy = H - 40;
  const startX = W / 2 + 105;
  SCENES.forEach((scene, i) => {
    dots.push({ id: `level:${i}`, x: startX + i * 52 - 19, y: cy - 19, w: 38, h: 38, dot: i });
  });
  return dots;
}

function overlayButtons(card) {
  const cx = card.x + card.w / 2;
  if (state.mode === 'title') {
    const list = [{ id: 'start', label: 'Begin the hunt', x: cx - 150, y: card.y + 300, w: 300, h: 56, primary: true, size: 23 }];
    SCENES.forEach((scene, i) => {
      list.push({
        id: `level:${i}`,
        label: ['I', 'II', 'III', 'IV'][i],
        sub: scene.name.split('· ')[1],
        x: card.x + 44 + i * ((card.w - 88) / 4),
        y: card.y + 382,
        w: (card.w - 88) / 4 - 10,
        h: 62,
        size: 20,
      });
    });
    return list;
  }
  if (state.mode === 'won') {
    const list = [];
    if (state.hasNext) {
      list.push({ id: 'next', label: 'Next picture →', x: cx - 250, y: card.y + card.h - 92, w: 240, h: 54, primary: true, size: 21 });
      list.push({ id: 'restart', label: 'Replay', x: cx + 10, y: card.y + card.h - 92, w: 110, h: 54 });
      list.push({ id: 'menu', label: 'Gallery', x: cx + 132, y: card.y + card.h - 92, w: 118, h: 54 });
    } else {
      list.push({ id: 'menu', label: 'Back to the gallery', x: cx - 160, y: card.y + card.h - 92, w: 320, h: 54, primary: true, size: 21 });
    }
    return list;
  }
  if (state.mode === 'lost') {
    return [
      { id: 'retry', label: 'Try again', x: cx - 230, y: card.y + card.h - 92, w: 220, h: 54, primary: true, size: 21 },
      { id: 'menu', label: 'Gallery', x: cx + 10, y: card.y + card.h - 92, w: 220, h: 54 },
    ];
  }
  if (state.mode === 'paused') {
    return [
      { id: 'resume', label: 'Resume', x: cx - 230, y: card.y + card.h - 92, w: 220, h: 54, primary: true, size: 21 },
      { id: 'restart', label: 'Restart', x: cx + 10, y: card.y + card.h - 92, w: 220, h: 54 },
    ];
  }
  return [];
}

/* ------------------------------ drawing ---------------------------------- */
function drawMarker(cx, cy, radius, pop, pulse) {
  const r = radius * (0.6 + 0.4 * pop) + Math.sin(pulse * 3.2) * 1.6;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,40,30,0.28)'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#1f7a4d';
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#7ae0b8';
  ctx.stroke();
  // A small check badge at the ring's shoulder.
  const bx = cx + r * 0.72;
  const by = cy - r * 0.72;
  ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#1f7a4d'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#d8ffe9'; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx - 5, by + 0.5);
  ctx.lineTo(bx - 1.4, by + 4);
  ctx.lineTo(bx + 5.4, by - 4.2);
  ctx.lineWidth = 2.8; ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawPanels(pulse, nowMs) {
  PANELS.forEach((panel, i) => {
    let dx = 0;
    if (i === shakePanel && nowMs < shakeUntil) {
      dx = Math.sin(nowMs * 0.09) * 5 * ((shakeUntil - nowMs) / 320);
    }
    drawPanelFrame(ctx, panel.x + dx, panel.y, panel.w, panel.h, panel.caption);
    drawScene(ctx, state.scene, panel.variant, panel.x + dx, panel.y, panel.w, panel.h);

    // Hint pulse on both copies.
    if (state.hintId && state.mode === 'playing') {
      const diff = state.scene.differences.find((d) => d.id === state.hintId);
      if (diff) {
        const pt = panelPoint(panel, diff);
        for (let k = 0; k < 2; k++) {
          const phase = ((pulse * 0.9 + k * 0.5) % 1);
          ctx.beginPath();
          ctx.arc(pt.x + dx, pt.y, 26 + phase * 74, 0, Math.PI * 2);
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = `rgba(247,201,72,${0.85 * (1 - phase)})`;
          ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(pt.x + dx, pt.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(247,201,72,0.9)'; ctx.fill();
      }
    }

    // Found markers, mirrored on both panels.
    for (const diff of state.scene.differences) {
      if (!state.found.has(diff.id)) continue;
      const pt = panelPoint(panel, diff);
      const since = state.elapsed - (state.lastFoundAt.get(diff.id) ?? -10);
      const pop = Math.min(1, Math.max(0, since / 0.35));
      const ease = 1 - Math.pow(1 - pop, 3);
      drawMarker(pt.x + dx, pt.y, Math.max(diff.r * panel.w, 30), ease, pulse);
    }
  });

  // Wrong-click crosses.
  wrongMarks = wrongMarks.filter((m) => nowMs - m.at < 650);
  for (const m of wrongMarks) {
    const t = (nowMs - m.at) / 650;
    const s = 17 * (1 - t * 0.3);
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#e83a2e';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x - s, m.y - s); ctx.lineTo(m.x + s, m.y + s);
    ctx.moveTo(m.x + s, m.y - s); ctx.lineTo(m.x - s, m.y + s);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMagnifier() {
  if (!(magnifierOn || shiftHeld) || state.mode !== 'playing') return;
  const hovered = PANELS.findIndex((p) =>
    mouse.x >= p.x && mouse.x <= p.x + p.w && mouse.y >= p.y && mouse.y <= p.y + p.h);
  if (hovered < 0) return;
  const src = PANELS[hovered];
  const nx = (mouse.x - src.x) / src.w;
  const ny = (mouse.y - src.y) / src.h;
  const R = 96;
  const zoom = 1.9;
  for (const panel of PANELS) {
    const cx = panel.x + nx * panel.w;
    const cy = panel.y + ny * panel.h;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
    drawScene(ctx, state.scene, panel.variant, panel.x, panel.y, panel.w, panel.h);
    for (const diff of state.scene.differences) {
      if (!state.found.has(diff.id)) continue;
      const pt = panelPoint(panel, diff);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(diff.r * panel.w, 30), 0, Math.PI * 2);
      ctx.lineWidth = 3; ctx.strokeStyle = '#2ea86b'; ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.lineWidth = 7; ctx.strokeStyle = '#8a6a2f'; ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.beginPath(); ctx.arc(cx, cy, R - 5, 0, Math.PI * 2);
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,244,210,0.85)'; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + R * 0.68, cy + R * 0.68);
    ctx.lineTo(cx + R * 1.05, cy + R * 1.05);
    ctx.lineWidth = 13; ctx.strokeStyle = '#5b4632'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
  }
}

function drawHoverRing(pulse) {
  if (state.mode !== 'playing' || magnifierOn || shiftHeld) return;
  const hovered = PANELS.findIndex((p) =>
    mouse.x >= p.x && mouse.x <= p.x + p.w && mouse.y >= p.y && mouse.y <= p.y + p.h);
  if (hovered < 0) return;
  const src = PANELS[hovered];
  const nx = (mouse.x - src.x) / src.w;
  const ny = (mouse.y - src.y) / src.h;
  PANELS.forEach((panel, i) => {
    const cx = panel.x + nx * panel.w;
    const cy = panel.y + ny * panel.h;
    ctx.beginPath(); ctx.arc(cx, cy, 17 + Math.sin(pulse * 5) * 1.5, 0, Math.PI * 2);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = i === hovered ? 'rgba(255,248,225,0.95)' : 'rgba(255,248,225,0.45)';
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,248,225,0.9)'; ctx.fill();
  });
}

function drawEffects() {
  for (const pt of particles) {
    const t = pt.life / pt.max;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1 - t * 0.5), 0, Math.PI * 2);
    ctx.fillStyle = pt.col; ctx.fill();
    ctx.restore();
  }
  for (const f of floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.life / 1.15);
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 6;
    text(ctx, f.str, f.x, f.y - f.life * 44, 24, f.col);
    ctx.restore();
  }
}

function drawLevelDots() {
  text(ctx, 'Pictures', W / 2 + 56, H - 40, 15, MUTED, 'center', 'italic 400');
  for (const dot of levelDots()) {
    const cx = dot.x + dot.w / 2;
    const cy = dot.y + dot.h / 2;
    const isCurrent = dot.dot === state.levelIndex;
    const done = state.completed.has(dot.dot);
    const hovered = mouse.x >= dot.x && mouse.x <= dot.x + dot.w && mouse.y >= dot.y && mouse.y <= dot.y + dot.h;
    ctx.beginPath(); ctx.arc(cx, cy, hovered ? 19 : 17, 0, Math.PI * 2);
    ctx.fillStyle = isCurrent ? GOLD : done ? '#2e7d5b' : 'rgba(247,236,210,0.14)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = isCurrent ? GOLD_LIGHT : 'rgba(217,164,65,0.7)';
    ctx.stroke();
    text(ctx, done && !isCurrent ? '✓' : String(dot.dot + 1), cx, cy + 1, 16,
      isCurrent ? '#33240a' : INK);
    const stars = state.bestStars.get(dot.dot) || 0;
    for (let s = 0; s < stars; s++) {
      drawStar(ctx, cx - 11 + s * 11, cy + 21, 4.5, true);
    }
  }
}

function drawTitle(card) {
  const cx = W / 2;
  text(ctx, '✦  THE  ✦', cx, card.y + 52, 17, '#a87f36');
  text(ctx, 'Clockwork Conservatory', cx, card.y + 96, 47, '#3d2c10');
  text(ctx, 'a spot-the-difference gallery', cx, card.y + 132, 19, '#7a5f38', 'center', 'italic 400');
  const lines = [
    'Each picture hangs twice — an original and an altered copy.',
    'Click a difference in either one to ring it on both.',
    'Wrong clicks cost five seconds. Hints pulse where to look;',
    'hold Shift (or the Lens) to magnify both copies at once.',
  ];
  lines.forEach((line, i) => text(ctx, line, cx, card.y + 176 + i * 27, 18.5, '#5b4632', 'center', '400'));
  text(ctx, 'H hint · P pause · R restart · M lens · Enter next', cx, card.y + 292 - 14, 14.5, '#97805c', 'center', 'italic 400');
}

function drawWon(card) {
  const cx = W / 2;
  text(ctx, state.hasNext ? 'Picture complete!' : 'The whole gallery, solved!', cx, card.y + 58, 38, '#3d2c10');
  text(ctx, state.scene.name, cx, card.y + 96, 18, '#7a5f38', 'center', 'italic 400');
  const stars = state.stars();
  for (let i = 0; i < 3; i++) {
    drawStar(ctx, cx - 74 + i * 74, card.y + 152, i === 1 ? 40 : 32, i < stars);
  }
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  const rows = [
    ['Time', `${mins}:${String(secs).padStart(2, '0')}  (${Math.ceil(state.timeLeft)}s to spare)`],
    ['Misses', String(state.mistakes)],
    ['Hints used', String(state.hintsUsed)],
    ['Best streak', `×${state.bestStreak}`],
    ['Picture score', String(state.roundScore)],
    ['Gallery total', String(state.totalScore)],
  ];
  rows.forEach(([k, v], i) => {
    const ry = card.y + 212 + i * 30;
    text(ctx, k, cx - 24, ry, 17.5, '#7a5f38', 'right', '400');
    text(ctx, v, cx + 24, ry, 17.5, '#3d2c10', 'left');
  });
}

function drawLost(card) {
  const cx = W / 2;
  text(ctx, 'The gallery lights dim…', cx, card.y + 66, 36, '#3d2c10');
  text(ctx, `Time ran out with ${state.remaining} difference${state.remaining === 1 ? '' : 's'} still hiding.`,
    cx, card.y + 116, 19, '#5b4632', 'center', '400');
  text(ctx, `You found ${state.foundCount} of ${state.total} in ${state.scene.name}.`,
    cx, card.y + 150, 18, '#7a5f38', 'center', 'italic 400');
  text(ctx, 'The pictures will hang again — sharper eyes this time.',
    cx, card.y + 196, 17, '#5b4632', 'center', '400');
}

function drawPaused(card) {
  const cx = W / 2;
  text(ctx, 'Paused', cx, card.y + 70, 40, '#3d2c10');
  text(ctx, 'The clockwork holds its breath.', cx, card.y + 118, 18, '#7a5f38', 'center', 'italic 400');
  text(ctx, `${state.remaining} differences remain · ${Math.ceil(state.timeLeft)}s on the clock`,
    cx, card.y + 158, 17.5, '#5b4632', 'center', '400');
}

function render(pulse, nowMs) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#0b1a17';
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale,
    view.dpr * view.ox, view.dpr * view.oy);

  drawBackdrop(ctx, W, H);
  drawHUD(ctx, state, W, pulse);
  drawPanels(pulse, nowMs);
  drawHoverRing(pulse);
  drawMagnifier();
  drawEffects();
  drawBottomBar(ctx, W, H);

  buttons = [...bottomButtons(), ...levelDots()];
  for (const btn of buttons) {
    if (btn.dot !== undefined) continue;
    const hovered = mouse.x >= btn.x && mouse.x <= btn.x + btn.w && mouse.y >= btn.y && mouse.y <= btn.y + btn.h;
    drawButton(ctx, btn, hovered, btn.active);
  }
  drawLevelDots();

  if (state.mode !== 'playing') {
    const dims = {
      title: [760, 480],
      won: [620, 520],
      lost: [600, 380],
      paused: [560, 340],
    }[state.mode];
    const card = drawCard(ctx, W, H, dims[0], dims[1]);
    if (state.mode === 'title') drawTitle(card);
    else if (state.mode === 'won') drawWon(card);
    else if (state.mode === 'lost') drawLost(card);
    else if (state.mode === 'paused') drawPaused(card);
    const overlay = overlayButtons(card);
    buttons = [...buttons, ...overlay];
    for (const btn of overlay) {
      const hovered = mouse.x >= btn.x && mouse.x <= btn.x + btn.w && mouse.y >= btn.y && mouse.y <= btn.y + btn.h;
      // Level-choice cards on the title screen read as parchment plaques.
      if (state.mode === 'title' && btn.id.startsWith('level:')) {
        ctx.save();
        ctx.fillStyle = hovered ? '#f7e8c4' : '#f3e3bc';
        rr(ctx, btn.x, btn.y, btn.w, btn.h, 12); ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = '#b8862f';
        rr(ctx, btn.x, btn.y, btn.w, btn.h, 12); ctx.stroke();
        ctx.restore();
        text(ctx, btn.label, btn.x + btn.w / 2, btn.y + 20, 20, '#8a6a2f');
        // Wrap the scene name over two lines inside its plaque.
        const words = btn.sub.split(' ');
        const mid = Math.ceil(words.length / 2);
        text(ctx, words.slice(0, mid).join(' '), btn.x + btn.w / 2, btn.y + 41, 13.5, '#5b4632', 'center', '400');
        text(ctx, words.slice(mid).join(' '), btn.x + btn.w / 2, btn.y + 56, 13.5, '#5b4632', 'center', '400');
        const stars = state.bestStars.get(Number(btn.id.slice(6))) || 0;
        for (let s = 0; s < stars; s++) drawStar(ctx, btn.x + btn.w / 2 - 12 + s * 12, btn.y + btn.h - 2, 6, true);
      } else {
        drawButton(ctx, btn, hovered, btn.active);
      }
    }
  }
}

/* ------------------------------- loop ------------------------------------ */
let lastMs = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  if (!frozen) {
    const event = state.tick(dt);
    if (event === 'timeout') {
      sfx.lose();
      announce('Time up.');
    }
    if (state.mode === 'playing' && state.timeLeft <= 10.5) {
      const sec = Math.ceil(state.timeLeft);
      if (sec !== lastTickSecond) { lastTickSecond = sec; sfx.tick(); }
    }
    for (const pt of particles) {
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.vx *= 0.985;
    }
    particles = particles.filter((pt) => pt.life < pt.max);
    for (const f of floaters) f.life += dt;
    floaters = floaters.filter((f) => f.life < 1.15);
  }
  const pulse = frozen ? 1.35 : nowMs / 1000;
  render(pulse, frozen ? 1e12 : nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce('The Clockwork Conservatory. Press Begin the hunt, or choose a picture.');
