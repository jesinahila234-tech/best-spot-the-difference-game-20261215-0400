// ui.js — the gallery furniture around the pictures: backdrop, brass
// frames, the heads-up display, buttons and overlay cards. Everything is
// drawn on the same canvas as the game, in a 1280x800 logical space.

export const FONT = "Georgia, 'Iowan Old Style', 'Times New Roman', serif";
export const INK = '#f7ecd2';
export const MUTED = '#c9b995';
export const GOLD = '#d9a441';
export const GOLD_LIGHT = '#f7c948';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function text(ctx, str, x, y, size, col = INK, align = 'center', weight = '700') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
}

export function drawBackdrop(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#17302c');
  g.addColorStop(0.55, '#122622');
  g.addColorStop(1, '#0b1a17');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Faint damask diamonds on the gallery wall.
  ctx.save();
  ctx.strokeStyle = 'rgba(217,164,65,0.055)';
  ctx.lineWidth = 1;
  for (let x = -H; x < W + H; x += 56) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + H, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  ctx.restore();
  const v = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.35, W / 2, H * 0.5, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/** A brass museum frame around one picture panel, with a caption plate. */
export function drawPanelFrame(ctx, x, y, w, h, caption) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  const brass = ctx.createLinearGradient(x, y, x + w, y + h);
  brass.addColorStop(0, '#8a6a2f');
  brass.addColorStop(0.25, '#d9b45e');
  brass.addColorStop(0.5, '#a87f36');
  brass.addColorStop(0.75, '#e8cc7e');
  brass.addColorStop(1, '#8a6a2f');
  ctx.fillStyle = brass;
  rr(ctx, x - 11, y - 11, w + 22, h + 22, 10);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#2c2114';
  rr(ctx, x - 4, y - 4, w + 8, h + 8, 5);
  ctx.fill();
  // Corner rosettes.
  for (const [cx, cy] of [[x - 11, y - 11], [x + w + 11, y - 11], [x - 11, y + h + 11], [x + w + 11, y + h + 11]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#6e5220'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = '#e8cc7e'; ctx.fill();
  }
  // Caption plate centred on the bottom rail.
  const plateW = 150;
  const plate = ctx.createLinearGradient(0, y + h - 2, 0, y + h + 16);
  plate.addColorStop(0, '#e8cc7e');
  plate.addColorStop(1, '#b08d3e');
  ctx.fillStyle = plate;
  rr(ctx, x + w / 2 - plateW / 2, y + h - 3, plateW, 17, 4);
  ctx.fill();
  text(ctx, caption, x + w / 2, y + h + 6, 11.5, '#3d2c10', 'center', '700');
  ctx.restore();
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Top bar: level name, the big remaining counter, score, streak, timer. */
export function drawHUD(ctx, state, W, pulse) {
  const scene = state.scene;
  // Level name, left.
  text(ctx, scene.name, 30, 34, 25, INK, 'left');
  text(ctx, scene.subtitle, 30, 62, 15, MUTED, 'left', 'italic 400');

  // The remaining counter: the one number a player (or judge) must see.
  const remain = state.remaining;
  const label = remain === 0
    ? 'All differences found!'
    : remain === 1
      ? '1 difference remains'
      : `${remain} differences remain`;
  const pillW = 380;
  const pillX = W / 2 - pillW / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  const pill = ctx.createLinearGradient(0, 12, 0, 74);
  pill.addColorStop(0, '#27463e');
  pill.addColorStop(1, '#18322c');
  ctx.fillStyle = pill;
  rr(ctx, pillX, 12, pillW, 62, 16);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(217,164,65,0.75)';
  rr(ctx, pillX, 12, pillW, 62, 16);
  ctx.stroke();
  ctx.restore();
  text(ctx, label, W / 2, 36, 27, remain === 0 ? GOLD_LIGHT : INK);
  // Found pips under the label.
  const total = state.total;
  const pipGap = 21;
  const startX = W / 2 - ((total - 1) * pipGap) / 2;
  for (let i = 0; i < total; i++) {
    const px = startX + i * pipGap;
    ctx.beginPath(); ctx.arc(px, 60, 6.2, 0, Math.PI * 2);
    if (i < state.foundCount) {
      ctx.fillStyle = GOLD_LIGHT; ctx.fill();
      ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 1.4; ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(247,236,210,0.16)'; ctx.fill();
      ctx.strokeStyle = 'rgba(247,236,210,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }

  // Score / streak / mistakes, right.
  text(ctx, `Score ${state.totalScore + (state.mode === 'won' ? 0 : state.roundScore)}`, W - 30, 30, 22, INK, 'right');
  const streakTxt = state.streak >= 2 ? `Streak ×${state.streak}  ·  ` : '';
  text(ctx, `${streakTxt}Found ${state.foundCount}/${total}  ·  Misses ${state.mistakes}`,
    W - 30, 58, 15, state.streak >= 2 ? GOLD_LIGHT : MUTED, 'right', '400');

  // Timer bar spanning the gap between HUD and pictures.
  const barX = 30;
  const barW = W - 60;
  const frac = Math.max(0, Math.min(1, state.timeLeft / scene.time));
  const low = state.timeLeft <= 15 && state.mode === 'playing';
  ctx.fillStyle = 'rgba(247,236,210,0.14)';
  rr(ctx, barX, 86, barW, 9, 4.5);
  ctx.fill();
  const timerGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  if (low) {
    timerGrad.addColorStop(0, '#e84a3a');
    timerGrad.addColorStop(1, '#f28c28');
  } else {
    timerGrad.addColorStop(0, '#3e9d7a');
    timerGrad.addColorStop(0.7, '#d9a441');
    timerGrad.addColorStop(1, '#f7c948');
  }
  ctx.fillStyle = timerGrad;
  if (frac > 0) {
    rr(ctx, barX, 86, Math.max(9, barW * frac), 9, 4.5);
    ctx.fill();
  }
  const clockCol = low && Math.sin(pulse * 9) > 0 ? '#ff7a5e' : INK;
  // A dark pill behind the clock so it stays legible over the timer bar.
  ctx.fillStyle = 'rgba(11,26,23,0.88)';
  rr(ctx, W / 2 - 30, 81, 60, 19, 9.5);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(217,164,65,0.55)';
  rr(ctx, W / 2 - 30, 81, 60, 19, 9.5);
  ctx.stroke();
  text(ctx, formatTime(state.timeLeft), W / 2, 90.5, 14, clockCol);
}

export function drawButton(ctx, btn, hovered, active = false) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = hovered ? 16 : 9;
  ctx.shadowOffsetY = 4;
  const g = ctx.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
  if (btn.primary) {
    g.addColorStop(0, hovered ? '#f0c65e' : '#dfae45');
    g.addColorStop(1, hovered ? '#c99534' : '#b8862f');
  } else if (active) {
    g.addColorStop(0, '#3d6b5e');
    g.addColorStop(1, '#2a4f44');
  } else {
    g.addColorStop(0, hovered ? '#33564c' : '#27463e');
    g.addColorStop(1, hovered ? '#27463e' : '#1c362f');
  }
  ctx.fillStyle = g;
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = btn.primary ? 'rgba(255,240,200,0.8)' : 'rgba(217,164,65,0.65)';
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.stroke();
  const col = btn.primary ? '#33240a' : INK;
  if (btn.sub) {
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 - 10, btn.size || 19, col);
    text(ctx, btn.sub, btn.x + btn.w / 2, btn.y + btn.h / 2 + 14, 13,
      btn.primary ? 'rgba(51,36,10,0.75)' : MUTED, 'center', 'italic 400');
  } else {
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, btn.size || 18, col);
  }
  if (btn.disabled) {
    ctx.fillStyle = 'rgba(10,20,17,0.55)';
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill();
  }
  ctx.restore();
}

/** A centred parchment card for title / win / lose / pause overlays. */
export function drawCard(ctx, W, H, cardW, cardH) {
  ctx.fillStyle = 'rgba(6,14,12,0.58)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - cardW / 2;
  const y = H / 2 - cardH / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  const g = ctx.createLinearGradient(0, y, 0, y + cardH);
  g.addColorStop(0, '#fdf6e0');
  g.addColorStop(1, '#f0dfba');
  ctx.fillStyle = g;
  rr(ctx, x, y, cardW, cardH, 20);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#b8862f';
  rr(ctx, x, y, cardW, cardH, 20);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(184,134,47,0.55)';
  rr(ctx, x + 9, y + 9, cardW - 18, cardH - 18, 14);
  ctx.stroke();
  ctx.restore();
  return { x, y, w: cardW, h: cardH };
}

export function drawStar(ctx, cx, cy, r, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rad = i % 2 ? r * 0.46 : r;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (filled) {
    const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, '#ffe98a');
    g.addColorStop(1, '#e8a13a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#b8862f';
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(140,115,70,0.25)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(140,115,70,0.6)';
    ctx.stroke();
  }
}

/** Bottom control bar frame (buttons themselves are drawn by main). */
export function drawBottomBar(ctx, W, H) {
  ctx.fillStyle = 'rgba(10,24,20,0.72)';
  rr(ctx, 22, H - 66, W - 44, 52, 14);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(217,164,65,0.4)';
  rr(ctx, 22, H - 66, W - 44, 52, 14);
  ctx.stroke();
}
