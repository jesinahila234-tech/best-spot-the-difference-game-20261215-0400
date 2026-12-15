// draw-scene.js — procedural paintings for the four picture panels.
//
// Every scene is painted from scratch on Canvas 2D: gradients, layered
// silhouettes and hundreds of small seeded details (leaves, books, bulbs,
// stars) so the differences have somewhere to hide. The same painter draws
// both panels; `variant` is 'original' for the left picture and 'altered'
// for the right, and each difference id from scenes.js flips exactly one
// detail when the altered panel is painted. A seeded RNG is reset on every
// call, so the two panels are identical except for those flips.

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Painter {
  constructor(ctx, x, y, w, h, altered, seed) {
    this.c = ctx;
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.alt = altered;
    this.rng = mulberry32(seed);
  }
  X(nx) { return this.x + nx * this.w; }
  Y(ny) { return this.y + ny * this.h; }
  S(n) { return n * this.w; } // size in panel-width units

  grad(y0, y1, stops) {
    const g = this.c.createLinearGradient(0, this.Y(y0), 0, this.Y(y1));
    for (const [at, col] of stops) g.addColorStop(at, col);
    return g;
  }
  fill(col) { this.c.fillStyle = col; }
  rect(nx, ny, nw, nh, col) {
    this.fill(col);
    this.c.fillRect(this.X(nx), this.Y(ny), this.S(nw), nh * this.h);
  }
  rrect(nx, ny, nw, nh, r, col) {
    const c = this.c;
    c.beginPath();
    c.roundRect(this.X(nx), this.Y(ny), this.S(nw), nh * this.h, this.S(r));
    this.fill(col); c.fill();
  }
  circle(nx, ny, r, col) {
    const c = this.c;
    c.beginPath(); c.arc(this.X(nx), this.Y(ny), this.S(r), 0, Math.PI * 2);
    this.fill(col); c.fill();
  }
  ring(nx, ny, r, width, col) {
    const c = this.c;
    c.beginPath(); c.arc(this.X(nx), this.Y(ny), this.S(r), 0, Math.PI * 2);
    c.lineWidth = this.S(width); c.strokeStyle = col; c.stroke();
  }
  ellipse(nx, ny, rx, ry, col, rot = 0) {
    const c = this.c;
    c.beginPath();
    c.ellipse(this.X(nx), this.Y(ny), this.S(rx), ry * this.h, rot, 0, Math.PI * 2);
    this.fill(col); c.fill();
  }
  line(x0, y0, x1, y1, width, col) {
    const c = this.c;
    c.beginPath(); c.moveTo(this.X(x0), this.Y(y0)); c.lineTo(this.X(x1), this.Y(y1));
    c.lineWidth = Math.max(1, this.S(width)); c.strokeStyle = col;
    c.lineCap = 'round'; c.stroke();
  }
  poly(points, col) {
    const c = this.c;
    c.beginPath();
    points.forEach(([px, py], i) => (i ? c.lineTo(this.X(px), this.Y(py)) : c.moveTo(this.X(px), this.Y(py))));
    c.closePath(); this.fill(col); c.fill();
  }
  curve(points, width, col) {
    const c = this.c;
    c.beginPath();
    c.moveTo(this.X(points[0][0]), this.Y(points[0][1]));
    for (let i = 1; i + 1 < points.length; i += 2) {
      c.quadraticCurveTo(this.X(points[i][0]), this.Y(points[i][1]), this.X(points[i + 1][0]), this.Y(points[i + 1][1]));
    }
    c.lineWidth = Math.max(1, this.S(width)); c.strokeStyle = col;
    c.lineCap = 'round'; c.stroke();
  }
  glow(nx, ny, r, col) {
    const c = this.c;
    const g = c.createRadialGradient(this.X(nx), this.Y(ny), 0, this.X(nx), this.Y(ny), this.S(r));
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(this.X(nx - r), this.Y(ny - r), this.S(r * 2), this.S(r * 2));
  }
  shadow(nx, ny, rx, ry, alpha = 0.22) {
    this.ellipse(nx, ny, rx, ry, `rgba(20,16,10,${alpha})`);
  }
  text(str, nx, ny, size, col, align = 'center', weight = '700') {
    const c = this.c;
    c.font = `${weight} ${this.S(size)}px Georgia, 'Times New Roman', serif`;
    c.textAlign = align; c.textBaseline = 'middle';
    c.fillStyle = col;
    c.fillText(str, this.X(nx), this.Y(ny));
  }
  /** A leaf: a rotated pointed ellipse with a centre vein. */
  leaf(nx, ny, len, angle, col) {
    const c = this.c;
    c.save();
    c.translate(this.X(nx), this.Y(ny));
    c.rotate(angle);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(this.S(len * 0.32), -this.S(len * 0.42), 0, -this.S(len));
    c.quadraticCurveTo(-this.S(len * 0.32), -this.S(len * 0.42), 0, 0);
    c.fillStyle = col; c.fill();
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -this.S(len * 0.92));
    c.lineWidth = Math.max(1, this.S(0.003)); c.strokeStyle = 'rgba(0,0,0,0.18)'; c.stroke();
    c.restore();
  }
  /** A spray of leaves fanning from one point. */
  plant(nx, ny, scale, palette, count = 9) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const angle = -1.15 + t * 2.3 + (this.rng() - 0.5) * 0.25;
      const len = scale * (0.75 + this.rng() * 0.5) * (1 - Math.abs(t - 0.5) * 0.35);
      this.leaf(nx, ny, len, angle, palette[i % palette.length]);
    }
  }
  pot(nx, ny, w, col, rim) {
    this.poly([[nx - w / 2, ny], [nx + w / 2, ny], [nx + w * 0.36, ny + w * 0.78], [nx - w * 0.36, ny + w * 0.78]], col);
    this.rrect(nx - w * 0.56, ny - w * 0.14, w * 1.12, w * 0.2, 0.008, rim);
  }
  flower(nx, ny, r, petal, centre) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      this.circle(nx + Math.cos(a) * r * 0.72, ny + Math.sin(a) * r * 0.72, r * 0.62, petal);
    }
    this.circle(nx, ny, r * 0.45, centre);
  }
  vignette(alpha = 0.16) {
    const c = this.c;
    const g = c.createRadialGradient(
      this.X(0.5), this.Y(0.46), this.S(0.42),
      this.X(0.5), this.Y(0.5), this.S(0.78),
    );
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(12,8,4,${alpha})`);
    c.fillStyle = g;
    c.fillRect(this.x, this.y, this.w, this.h);
  }
  speckle(count, alpha = 0.05) {
    for (let i = 0; i < count; i++) {
      const nx = this.rng(); const ny = this.rng();
      this.circle(nx, ny, 0.0016 + this.rng() * 0.0022,
        this.rng() > 0.5 ? `rgba(255,250,235,${alpha})` : `rgba(10,10,10,${alpha})`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* I · The Clockwork Conservatory                                      */
/* ------------------------------------------------------------------ */
function paintConservatory(p) {
  const c = p.c;
  p.rect(0, 0, 1, 1, p.grad(0, 1, [[0, '#ffe3b3'], [0.38, '#f7c98b'], [0.62, '#9fc6a4'], [1, '#5d8a68']]));

  // Distant hills and a misty tree line seen through the glass.
  p.poly([[0, 0.52], [0.16, 0.4], [0.34, 0.48], [0.52, 0.38], [0.7, 0.47], [0.86, 0.4], [1, 0.5], [1, 0.68], [0, 0.68]], 'rgba(90,130,96,0.55)');
  p.poly([[0, 0.6], [0.22, 0.5], [0.45, 0.58], [0.68, 0.5], [1, 0.6], [1, 0.7], [0, 0.7]], 'rgba(62,102,74,0.65)');
  for (let i = 0; i < 26; i++) {
    const nx = p.rng(); const ny = 0.56 + p.rng() * 0.1;
    p.circle(nx, ny, 0.018 + p.rng() * 0.03, `rgba(${40 + p.rng() * 30},${95 + p.rng() * 40},60,0.5)`);
  }

  // The rising sun — golden in the original, a smaller rose disc altered.
  if (p.alt) {
    p.glow(0.815, 0.155, 0.16, 'rgba(255,150,170,0.55)');
    p.circle(0.815, 0.155, 0.042, '#f28bb4');
    p.circle(0.815, 0.155, 0.032, '#f7a8c4');
  } else {
    p.glow(0.815, 0.155, 0.2, 'rgba(255,205,110,0.75)');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.line(0.815 + Math.cos(a) * 0.062, 0.155 + Math.sin(a) * 0.062,
        0.815 + Math.cos(a) * 0.088, 0.155 + Math.sin(a) * 0.088, 0.007, 'rgba(244,164,60,0.85)');
    }
    p.circle(0.815, 0.155, 0.055, '#ffb340');
    p.circle(0.815, 0.155, 0.044, '#ffd166');
  }
  // Clouds.
  for (const [cx, cy, s] of [[0.18, 0.13, 1], [0.42, 0.09, 0.7], [0.64, 0.2, 0.55], [0.08, 0.3, 0.5]]) {
    for (let i = 0; i < 5; i++) {
      p.ellipse(cx + (i - 2) * 0.035 * s, cy + Math.sin(i * 1.7) * 0.008, 0.045 * s, 0.02 * s, 'rgba(255,244,220,0.8)');
    }
  }
  // Birds.
  for (const [bx, by, s] of [[0.3, 0.18, 1], [0.36, 0.14, 0.7], [0.58, 0.12, 0.8]]) {
    p.curve([[bx - 0.02 * s, by], [bx - 0.008 * s, by - 0.012 * s], [bx, by]], 0.004, 'rgba(70,60,50,0.8)');
    p.curve([[bx, by], [bx + 0.008 * s, by - 0.012 * s], [bx + 0.02 * s, by]], 0.004, 'rgba(70,60,50,0.8)');
  }

  // Glass dome: ribs, arcs and a soft sheen.
  c.save();
  c.beginPath(); c.rect(p.x, p.y, p.w, p.h); c.clip();
  for (let i = -4; i <= 4; i++) {
    p.curve([[0.5 + i * 0.055, -0.04], [0.5 + i * 0.17, 0.3], [0.5 + i * 0.24, 0.72]], 0.006, 'rgba(70,95,80,0.55)');
  }
  for (const ry of [0.12, 0.28, 0.45, 0.62]) {
    p.curve([[-0.05, ry + 0.1], [0.5, ry - 0.09], [1.05, ry + 0.1]], 0.005, 'rgba(70,95,80,0.45)');
  }
  p.poly([[0.06, 0], [0.3, 0], [0.12, 0.7], [0, 0.7]], 'rgba(255,255,255,0.10)');
  p.poly([[0.72, 0], [0.82, 0], [0.66, 0.66], [0.58, 0.66]], 'rgba(255,255,255,0.08)');
  c.restore();

  // The dome clock — hands tell a different hour in the altered picture.
  p.line(0.5, 0.02, 0.5, 0.115, 0.008, '#5b4632');
  p.circle(0.5, 0.175, 0.062, '#7a5a36');
  p.circle(0.5, 0.175, 0.053, '#fdf3d8');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    p.circle(0.5 + Math.cos(a) * 0.044, 0.175 + Math.sin(a) * 0.044, i % 3 ? 0.0035 : 0.0055, '#7a5a36');
  }
  const hourA = p.alt ? -0.6 : 2.35;
  const minA = p.alt ? 0.9 : -1.35;
  p.line(0.5, 0.175, 0.5 + Math.cos(hourA) * 0.03, 0.175 + Math.sin(hourA) * 0.03, 0.008, '#3d2c1c');
  p.line(0.5, 0.175, 0.5 + Math.cos(minA) * 0.044, 0.175 + Math.sin(minA) * 0.044, 0.006, '#3d2c1c');
  p.circle(0.5, 0.175, 0.007, '#b8862f');

  // Hanging lanterns; the leftmost is missing in the altered picture.
  const lantern = (nx, ny, present, hue) => {
    p.line(nx, ny - 0.16, nx, ny - 0.045, 0.004, 'rgba(60,50,35,0.8)');
    if (!present) { p.ring(nx, ny - 0.038, 0.009, 0.004, '#5b4632'); return; }
    p.glow(nx, ny, 0.075, 'rgba(255,190,90,0.5)');
    p.rrect(nx - 0.026, ny - 0.045, 0.052, 0.09, 0.014, hue);
    p.rrect(nx - 0.026, ny - 0.045, 0.052, 0.014, 0.006, '#5b4632');
    p.rrect(nx - 0.026, ny + 0.031, 0.052, 0.014, 0.006, '#5b4632');
    p.ellipse(nx, ny, 0.013, 0.026, '#ffe9a8');
    p.line(nx, ny + 0.045, nx, ny + 0.075, 0.004, '#b8862f');
    p.circle(nx, ny + 0.08, 0.006, '#d94f30');
  };
  lantern(0.145, 0.285, !p.alt, '#e8873a');
  lantern(0.315, 0.225, true, '#d94f30');
  lantern(0.685, 0.225, true, '#e8b13a');
  lantern(0.89, 0.32, true, '#c95d8f');

  // Trailing vines from the dome ribs.
  for (const vx of [0.06, 0.24, 0.76, 0.94]) {
    p.curve([[vx, 0.02], [vx + 0.02, 0.16], [vx - 0.01, 0.3]], 0.004, 'rgba(52,96,58,0.8)');
    for (let i = 0; i < 7; i++) {
      p.leaf(vx + (p.rng() - 0.5) * 0.035, 0.05 + i * 0.04, 0.035 + p.rng() * 0.02,
        (p.rng() - 0.5) * 2.4, ['#3e7d4a', '#57a05e', '#2f6b3e'][i % 3]);
    }
  }

  // Tiled floor in perspective.
  p.rect(0, 0.68, 1, 0.32, p.grad(0.68, 1, [[0, '#c9a877'], [1, '#9a7a52']]));
  for (let i = 0; i <= 8; i++) {
    const tx = i / 8;
    p.line(0.5 + (tx - 0.5) * 0.55, 0.68, tx, 1, 0.004, 'rgba(90,64,38,0.5)');
  }
  for (const ty of [0.725, 0.79, 0.87, 0.96]) p.line(0, ty, 1, ty, 0.004, 'rgba(90,64,38,0.45)');
  p.poly([[0.42, 0.68], [0.58, 0.68], [0.66, 1], [0.34, 1]], 'rgba(146,64,52,0.55)');
  p.poly([[0.455, 0.68], [0.545, 0.68], [0.6, 1], [0.4, 1]], 'rgba(176,84,64,0.55)');

  // Back planters and tall palms.
  const greens = ['#2f6b3e', '#3e7d4a', '#57a05e', '#7ab648'];
  for (const [px, py, s] of [[0.07, 0.7, 0.24], [0.93, 0.7, 0.24], [0.17, 0.66, 0.17], [0.83, 0.66, 0.17]]) {
    p.line(px, py, px, py - s * 0.55, 0.012, '#6b4a2f');
    p.plant(px, py - s * 0.55, s, greens, 11);
    p.pot(px, py, 0.09, '#a85f3d', '#c47a4e');
  }

  // Fountain: the jet plays in the original, still water in the altered.
  p.shadow(0.5, 0.755, 0.16, 0.028);
  p.ellipse(0.5, 0.715, 0.145, 0.038, '#8a97a3');
  p.ellipse(0.5, 0.705, 0.135, 0.033, '#b9c8cf');
  p.ellipse(0.5, 0.703, 0.12, 0.027, '#7fc4d8');
  p.rrect(0.488, 0.6, 0.024, 0.105, 0.008, '#93a5ae');
  p.ellipse(0.5, 0.605, 0.055, 0.016, '#aebfc7');
  p.ellipse(0.5, 0.6, 0.046, 0.013, '#8fd0e2');
  p.circle(0.5, 0.578, 0.011, '#b8862f');
  if (!p.alt) {
    for (const dir of [-1, -0.55, 0, 0.55, 1]) {
      p.curve([[0.5, 0.575], [0.5 + dir * 0.045, 0.5], [0.5 + dir * 0.085, 0.6]], 0.005, 'rgba(190,235,250,0.9)');
      for (let i = 0; i < 4; i++) {
        p.circle(0.5 + dir * (0.05 + p.rng() * 0.05), 0.53 + p.rng() * 0.09, 0.0045, 'rgba(220,245,255,0.95)');
      }
    }
    p.ellipse(0.5, 0.702, 0.07, 0.014, 'rgba(255,255,255,0.35)');
  } else {
    // Consume the same RNG draws the jet's droplets would have used, so
    // every seeded detail after the fountain lands identically in both
    // panels and only the listed differences differ.
    for (let i = 0; i < 20; i++) p.rng();
  }

  // Side benches with books and a teapot.
  for (const bx of [0.315, 0.685]) {
    p.shadow(bx, 0.8, 0.085, 0.016);
    p.rrect(bx - 0.08, 0.745, 0.16, 0.022, 0.006, '#7a5230');
    p.rrect(bx - 0.08, 0.7, 0.16, 0.018, 0.006, '#8a5f38');
    p.rect(bx - 0.07, 0.767, 0.014, 0.035, '#5b3d22');
    p.rect(bx + 0.056, 0.767, 0.014, 0.035, '#5b3d22');
  }
  p.rrect(0.262, 0.722, 0.045, 0.024, 0.004, '#b03a3a');
  p.rrect(0.268, 0.7, 0.038, 0.022, 0.004, '#2e6f8e');
  p.ellipse(0.715, 0.728, 0.026, 0.02, '#c95d8f');
  p.circle(0.715, 0.706, 0.008, '#a8436f');
  p.curve([[0.738, 0.72], [0.758, 0.712], [0.762, 0.728]], 0.006, '#a8436f');

  // Rose pot (left) — crimson blooms, or blue ones in the altered picture.
  p.shadow(0.215, 0.845, 0.085, 0.018);
  p.plant(0.215, 0.79, 0.11, greens, 9);
  const roseCols = p.alt ? ['#4a6fd4', '#7a5fd0', '#5b8fe8'] : ['#d43a4a', '#e86a7a', '#c22e3e'];
  for (let i = 0; i < 9; i++) {
    const a = p.rng() * Math.PI * 2; const rr = p.rng() * 0.055;
    p.flower(0.215 + Math.cos(a) * rr, 0.745 + Math.sin(a) * rr * 0.8, 0.016, roseCols[i % 3], '#ffd166');
  }
  p.pot(0.215, 0.8, 0.105, '#b06a42', '#cf8858');

  // Matching pot on the right with marigolds (never changes).
  p.shadow(0.845, 0.845, 0.08, 0.018);
  p.plant(0.845, 0.79, 0.1, greens, 9);
  for (let i = 0; i < 8; i++) {
    const a = p.rng() * Math.PI * 2; const rr = p.rng() * 0.05;
    p.flower(0.845 + Math.cos(a) * rr, 0.75 + Math.sin(a) * rr * 0.8, 0.015,
      ['#f2a03d', '#f7c948', '#e8873a'][i % 3], '#a85f1d');
  }
  p.pot(0.845, 0.8, 0.1, '#9a5f6e', '#b87a8a');

  // Small pots along the front edge.
  for (const [px, col] of [[0.07, '#c95d8f'], [0.13, '#f2a03d'], [0.6, '#e86a7a'], [0.93, '#7ab648']]) {
    p.plant(px, 0.93, 0.055, greens, 7);
    for (let i = 0; i < 4; i++) p.flower(px + (p.rng() - 0.5) * 0.05, 0.9 + (p.rng() - 0.5) * 0.03, 0.011, col, '#fff3c4');
    p.pot(px, 0.935, 0.06, '#a85f3d', '#c47a4e');
  }

  // The sleeping cat on its cushion — gone (leaving yarn) when altered.
  p.shadow(0.755, 0.89, 0.09, 0.018);
  p.ellipse(0.755, 0.862, 0.085, 0.03, '#8e4a6e');
  p.ellipse(0.755, 0.852, 0.078, 0.026, '#b05d87');
  if (!p.alt) {
    p.ellipse(0.75, 0.83, 0.058, 0.03, '#e8873a');
    p.circle(0.7, 0.822, 0.027, '#f09a4d');
    p.poly([[0.682, 0.802], [0.688, 0.78], [0.7, 0.798]], '#e8873a');
    p.poly([[0.706, 0.796], [0.72, 0.778], [0.724, 0.8]], '#e8873a');
    p.curve([[0.805, 0.845], [0.845, 0.84], [0.838, 0.812]], 0.011, '#e8873a');
    for (const sx of [0.735, 0.755, 0.775]) p.line(sx, 0.806, sx - 0.004, 0.826, 0.006, '#c96a28');
    p.curve([[0.688, 0.824], [0.694, 0.828], [0.7, 0.824]], 0.0035, '#7a4a20');
    p.text('z', 0.665, 0.775, 0.026, 'rgba(90,70,90,0.75)');
    p.text('z', 0.645, 0.745, 0.02, 'rgba(90,70,90,0.55)');
  } else {
    p.circle(0.75, 0.835, 0.024, '#4a6fd4');
    p.curve([[0.73, 0.822], [0.75, 0.838], [0.772, 0.824]], 0.004, '#33509e');
    p.curve([[0.772, 0.845], [0.81, 0.862], [0.845, 0.85]], 0.004, '#4a6fd4');
  }

  // Watering can — teal, or violet in the altered picture.
  const canCol = p.alt ? '#7a4fd0' : '#2e8e8a';
  const canDark = p.alt ? '#5b38a8' : '#1f6b68';
  p.shadow(0.375, 0.925, 0.06, 0.014);
  p.rrect(0.34, 0.845, 0.07, 0.062, 0.012, canCol);
  p.rrect(0.34, 0.845, 0.07, 0.016, 0.008, canDark);
  p.curve([[0.41, 0.862], [0.445, 0.845], [0.452, 0.872]], 0.009, canDark);
  p.line(0.342, 0.888, 0.3, 0.845, 0.011, canCol);
  p.ellipse(0.297, 0.84, 0.014, 0.009, canDark, -0.7);
  p.curve([[0.352, 0.845], [0.375, 0.818], [0.4, 0.845]], 0.007, canDark);

  // A butterfly appears only in the altered picture.
  if (p.alt) {
    const bx = 0.625; const by = 0.345;
    p.ellipse(bx - 0.024, by - 0.014, 0.026, 0.017, '#7a5fd0', -0.6);
    p.ellipse(bx + 0.024, by - 0.014, 0.026, 0.017, '#7a5fd0', 0.6);
    p.ellipse(bx - 0.018, by + 0.016, 0.019, 0.013, '#a88fe8', 0.5);
    p.ellipse(bx + 0.018, by + 0.016, 0.019, 0.013, '#a88fe8', -0.5);
    p.ellipse(bx, by, 0.006, 0.026, '#3d2c5a');
    p.curve([[bx, by - 0.024], [bx - 0.014, by - 0.045], [bx - 0.024, by - 0.048]], 0.003, '#3d2c5a');
    p.curve([[bx, by - 0.024], [bx + 0.014, by - 0.045], [bx + 0.024, by - 0.048]], 0.003, '#3d2c5a');
    p.circle(bx - 0.026, by - 0.016, 0.006, '#ffd166');
    p.circle(bx + 0.026, by - 0.016, 0.006, '#ffd166');
  }
  // In the original this patch of sky stays empty — the butterfly's
  // absence is the difference, so nothing may fill the spot.

  // Foreground grass tufts and scattered petals.
  for (let i = 0; i < 40; i++) {
    const nx = p.rng(); const ny = 0.94 + p.rng() * 0.055;
    p.leaf(nx, ny, 0.025 + p.rng() * 0.02, (p.rng() - 0.5) * 1.2, greens[i % 4]);
  }
  for (let i = 0; i < 22; i++) {
    p.ellipse(p.rng(), 0.72 + p.rng() * 0.26, 0.008, 0.004,
      ['rgba(232,106,122,0.7)', 'rgba(255,209,102,0.7)', 'rgba(255,255,255,0.6)'][i % 3], p.rng() * 3);
  }
  p.speckle(160, 0.04);
  p.vignette(0.14);
}

/* ------------------------------------------------------------------ */
/* II · Harbor Market at Noon                                          */
/* ------------------------------------------------------------------ */
function paintHarbor(p) {
  p.rect(0, 0, 1, 1, p.grad(0, 1, [[0, '#8fd3f4'], [0.4, '#cdeffb'], [0.62, '#fdf0d0'], [1, '#e8d5ae']]));
  p.glow(0.12, 0.1, 0.18, 'rgba(255,230,150,0.8)');
  p.circle(0.12, 0.1, 0.042, '#ffd94d');
  p.circle(0.12, 0.1, 0.034, '#ffe98a');
  for (const [cx, cy, s] of [[0.34, 0.09, 1], [0.62, 0.13, 0.8], [0.88, 0.07, 0.65]]) {
    for (let i = 0; i < 5; i++) {
      p.ellipse(cx + (i - 2) * 0.04 * s, cy + Math.sin(i * 1.9) * 0.009, 0.05 * s, 0.021 * s, 'rgba(255,255,255,0.92)');
    }
  }

  // Gulls — one is missing in the altered picture.
  const gull = (nx, ny, s) => {
    p.ellipse(nx, ny, 0.026 * s, 0.011 * s, '#ffffff');
    p.circle(nx + 0.026 * s, ny - 0.008 * s, 0.009 * s, '#ffffff');
    p.poly([[nx + 0.034 * s, ny - 0.008 * s], [nx + 0.05 * s, ny - 0.004 * s], [nx + 0.034 * s, ny - 0.001 * s]], '#f2a03d');
    p.curve([[nx - 0.005 * s, ny - 0.006 * s], [nx - 0.035 * s, ny - 0.03 * s], [nx - 0.058 * s, ny - 0.026 * s]], 0.007 * s, '#e8f2f8');
    p.curve([[nx + 0.008 * s, ny - 0.006 * s], [nx + 0.03 * s, ny - 0.034 * s], [nx + 0.055 * s, ny - 0.03 * s]], 0.007 * s, '#ffffff');
    p.circle(nx + 0.028 * s, ny - 0.01 * s, 0.0028 * s, '#22303a');
  };
  if (!p.alt) gull(0.3, 0.145, 1);
  gull(0.48, 0.1, 0.75);
  gull(0.7, 0.17, 0.85);
  gull(0.18, 0.22, 0.6);

  // Far headland and sea.
  p.poly([[0, 0.44], [0.14, 0.36], [0.3, 0.42], [0.42, 0.44], [0, 0.46]], 'rgba(96,140,130,0.8)');
  p.rect(0, 0.44, 1, 0.3, p.grad(0.44, 0.74, [[0, '#3d9db8'], [1, '#1f6f8e']]));
  for (let i = 0; i < 70; i++) {
    const nx = p.rng(); const ny = 0.455 + p.rng() * 0.26;
    const len = 0.012 + p.rng() * 0.03;
    p.curve([[nx, ny], [nx + len / 2, ny - 0.004], [nx + len, ny]], 0.0035,
      `rgba(255,255,255,${0.25 + p.rng() * 0.4})`);
  }
  p.ellipse(0.12, 0.55, 0.05, 0.1, 'rgba(255,225,140,0.25)');

  // Lighthouse on its rocks — red stripes, or teal ones when altered.
  p.poly([[0.76, 0.62], [0.8, 0.55], [0.9, 0.55], [0.95, 0.62], [0.93, 0.68], [0.78, 0.68]], '#6e6258');
  p.poly([[0.79, 0.62], [0.83, 0.57], [0.89, 0.6], [0.9, 0.66], [0.8, 0.66]], '#857768');
  const stripe = p.alt ? '#1f8a8a' : '#d43a3a';
  const tower = [[0.815, 0.565], [0.83, 0.3], [0.86, 0.3], [0.875, 0.565]];
  p.poly(tower, '#fdf6e8');
  for (let i = 0; i < 3; i++) {
    const ty = 0.335 + i * 0.082;
    const inset = (ty - 0.3) * 0.057;
    p.poly([[0.83 - inset, ty], [0.86 + inset, ty], [0.862 + inset, ty + 0.042], [0.828 - inset, ty + 0.042]], stripe);
  }
  p.rrect(0.822, 0.272, 0.046, 0.03, 0.004, '#37424c');
  p.rrect(0.832, 0.24, 0.026, 0.034, 0.004, '#ffe9a8');
  p.glow(0.845, 0.257, 0.06, 'rgba(255,220,130,0.55)');
  p.poly([[0.824, 0.242], [0.845, 0.21], [0.866, 0.242]], '#37424c');
  p.rrect(0.837, 0.5, 0.016, 0.032, 0.006, '#37424c');
  p.rrect(0.838, 0.42, 0.014, 0.024, 0.005, '#9fd8e8');

  // Boats. The big sail changes colour; small boats bob around it.
  const boat = (nx, ny, s, hull, sailCol, stripeCol) => {
    p.line(nx, ny - 0.16 * s, nx, ny, 0.006 * s, '#5b4632');
    p.poly([[nx + 0.008 * s, ny - 0.155 * s], [nx + 0.008 * s, ny - 0.015 * s], [nx + 0.085 * s, ny - 0.015 * s]], sailCol);
    p.poly([[nx - 0.008 * s, ny - 0.14 * s], [nx - 0.008 * s, ny - 0.015 * s], [nx - 0.06 * s, ny - 0.015 * s]], '#ffffff');
    if (stripeCol) {
      p.poly([[nx + 0.008 * s, ny - 0.1 * s], [nx + 0.008 * s, ny - 0.062 * s], [nx + 0.052 * s, ny - 0.062 * s]], stripeCol);
    }
    p.poly([[nx - 0.085 * s, ny], [nx + 0.095 * s, ny], [nx + 0.065 * s, ny + 0.038 * s], [nx - 0.055 * s, ny + 0.038 * s]], hull);
    p.rrect(nx - 0.085 * s, ny - 0.008 * s, 0.18 * s, 0.012 * s, 0.004, '#7a5230');
    p.ellipse(nx, ny + 0.052 * s, 0.09 * s, 0.01 * s, 'rgba(255,255,255,0.35)');
  };
  boat(0.16, 0.56, 0.72, '#2e6f8e', '#ffffff', '#f2a03d');
  boat(0.73, 0.53, 0.6, '#8e4a6e', '#fdf0d0', null);
  boat(0.52, 0.585, 1.25, '#b03a3a', p.alt ? '#3d6fd4' : '#fdf3d8', p.alt ? '#fdf3d8' : '#d43a3a');
  p.poly([[0.52, 0.585 - 0.2], [0.52, 0.585 - 0.168], [0.565, 0.585 - 0.184]], '#f2a03d');
  // Rowboat with crates.
  p.poly([[0.3, 0.66], [0.42, 0.66], [0.4, 0.695], [0.325, 0.695]], '#3e7d4a');
  p.rrect(0.335, 0.63, 0.045, 0.032, 0.004, '#c9a877');
  p.rrect(0.345, 0.602, 0.04, 0.03, 0.004, '#b08d5a');

  // Bunting strung over the quay — one flag missing when altered.
  const flagCols = ['#d43a4a', '#f2a03d', '#3e9db8', '#57a05e', '#c95d8f', '#f7c948'];
  const bunting = (x0, y0, x1, y1, sag, count, skipAt) => {
    p.curve([[x0, y0], [(x0 + x1) / 2, Math.max(y0, y1) + sag], [x1, y1]], 0.0035, 'rgba(70,55,40,0.8)');
    for (let i = 0; i < count; i++) {
      if (i === skipAt) continue;
      const t = (i + 0.5) / count;
      const fx = x0 + (x1 - x0) * t;
      const fy = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag * 0.92;
      p.poly([[fx - 0.016, fy], [fx + 0.016, fy], [fx, fy + 0.042]], flagCols[i % flagCols.length]);
    }
  };
  // Flag index 6 of this string sits at about (0.455, 0.21), matching the
  // difference data; it is the one that vanishes in the altered picture.
  bunting(0.06, 0.16, 0.72, 0.13, 0.075, 11, p.alt ? 6 : -1);
  bunting(0.72, 0.13, 0.98, 0.2, 0.05, 5, -1);

  // Quay.
  p.rect(0, 0.72, 1, 0.28, p.grad(0.72, 1, [[0, '#d8c49c'], [1, '#b39a6e']]));
  for (let i = 0; i < 9; i++) p.line(i / 8, 0.72, i / 8 - 0.03, 1, 0.0035, 'rgba(120,95,60,0.45)');
  for (const ty of [0.79, 0.87, 0.95]) p.line(0, ty, 1, ty, 0.0035, 'rgba(120,95,60,0.4)');
  p.rect(0, 0.715, 1, 0.014, '#8a7350');

  // Quay lamp — warm gold, or green glass when altered.
  p.line(0.115, 0.72, 0.115, 0.455, 0.009, '#37424c');
  p.rrect(0.1, 0.7, 0.03, 0.025, 0.005, '#37424c');
  p.glow(0.115, 0.43, 0.07, p.alt ? 'rgba(90,230,160,0.5)' : 'rgba(255,215,130,0.55)');
  p.poly([[0.092, 0.452], [0.138, 0.452], [0.128, 0.408], [0.102, 0.408]], p.alt ? '#3ddc84' : '#ffd166');
  p.poly([[0.088, 0.41], [0.115, 0.385], [0.142, 0.41]], '#37424c');
  p.circle(0.115, 0.382, 0.006, '#37424c');

  // Market stalls. The left awning loses its stripes when altered.
  const stall = (nx, awningCols, goods) => {
    p.shadow(nx, 0.845, 0.13, 0.018);
    p.rect(nx - 0.105, 0.655, 0.012, 0.17, '#6b4a2f');
    p.rect(nx + 0.093, 0.655, 0.012, 0.17, '#6b4a2f');
    p.rrect(nx - 0.115, 0.745, 0.23, 0.075, 0.006, '#8a5f38');
    p.rrect(nx - 0.115, 0.745, 0.23, 0.018, 0.006, '#a8763e');
    for (let i = 0; i < 6; i++) {
      const sx = nx - 0.13 + i * (0.26 / 6);
      p.poly([[sx, 0.655], [sx + 0.26 / 6, 0.655], [sx + 0.26 / 6 - 0.008, 0.565], [sx + 0.008, 0.565]],
        awningCols[i % awningCols.length]);
      p.ellipse(sx + 0.26 / 12, 0.657, 0.021, 0.011, awningCols[i % awningCols.length]);
    }
    goods(nx);
  };
  stall(0.205, p.alt ? ['#1f8a8a', '#1f8a8a'] : ['#d43a4a', '#fdf6e8'], (nx) => {
    // Fruit piles.
    const fruits = ['#f28c28', '#d43a4a', '#f7c948'];
    for (let pile = 0; pile < 3; pile++) {
      const px = nx - 0.07 + pile * 0.07;
      for (let i = 0; i < 7; i++) {
        p.circle(px + (p.rng() - 0.5) * 0.045, 0.728 - p.rng() * 0.02, 0.011, fruits[pile]);
      }
      p.rrect(px - 0.032, 0.728, 0.064, 0.02, 0.004, '#6b4a2f');
    }
  });
  stall(0.855, ['#2e6f8e', '#fdf6e8'], (nx) => {
    for (let i = 0; i < 5; i++) {
      const px = nx - 0.08 + i * 0.04;
      p.rrect(px, 0.7, 0.03, 0.045, 0.005, ['#c95d8f', '#57a05e', '#f2a03d', '#7a5fd0', '#3d9db8'][i]);
      p.circle(px + 0.015, 0.712, 0.007, 'rgba(255,255,255,0.75)');
    }
  });

  // Fish crate — five fish, or three when altered.
  p.shadow(0.345, 0.875, 0.075, 0.015);
  p.rrect(0.28, 0.8, 0.13, 0.062, 0.006, '#a8763e');
  for (const ly of [0.818, 0.838]) p.line(0.28, ly, 0.41, ly, 0.004, 'rgba(90,60,30,0.6)');
  const fishCount = p.alt ? 3 : 5;
  for (let i = 0; i < fishCount; i++) {
    const fx = 0.305 + i * 0.024;
    const fy = 0.8 - (i % 2) * 0.012;
    p.ellipse(fx, fy, 0.02, 0.009, i % 2 ? '#9fd8e8' : '#c7e8f2', -0.25);
    p.poly([[fx - 0.018, fy + 0.004], [fx - 0.03, fy - 0.006], [fx - 0.03, fy + 0.014]], '#5b9db8');
    p.circle(fx + 0.012, fy - 0.003, 0.003, '#22303a');
  }

  // Barrels — an extra one appears when altered.
  const barrel = (nx, ny) => {
    p.shadow(nx, ny + 0.055, 0.04, 0.011);
    p.rrect(nx - 0.032, ny - 0.05, 0.064, 0.105, 0.014, '#9a6a3d');
    p.ellipse(nx, ny - 0.05, 0.032, 0.009, '#b98a52');
    for (const by of [-0.028, 0.005, 0.038]) p.line(nx - 0.032, ny + by, nx + 0.032, ny + by, 0.006, '#5b4632');
  };
  barrel(0.605, 0.83);
  barrel(0.775, 0.845);
  if (p.alt) barrel(0.69, 0.83);

  // Anchor leaning on a crate — shifted sideways when altered.
  p.rrect(0.455, 0.845, 0.075, 0.06, 0.005, '#b08d5a');
  p.line(0.455, 0.865, 0.53, 0.865, 0.004, 'rgba(90,60,30,0.55)');
  const ax = p.alt ? 0.565 : 0.52;
  p.ring(ax, 0.838, 0.013, 0.006, '#37424c');
  p.line(ax, 0.85, ax, 0.918, 0.009, '#37424c');
  p.line(ax - 0.026, 0.868, ax + 0.026, 0.868, 0.007, '#37424c');
  p.curve([[ax - 0.034, 0.885], [ax - 0.03, 0.92], [ax, 0.922]], 0.008, '#37424c');
  p.curve([[ax + 0.034, 0.885], [ax + 0.03, 0.92], [ax, 0.922]], 0.008, '#37424c');
  p.poly([[ax - 0.04, 0.878], [ax - 0.024, 0.878], [ax - 0.032, 0.896]], '#37424c');
  p.poly([[ax + 0.04, 0.878], [ax + 0.024, 0.878], [ax + 0.032, 0.896]], '#37424c');

  // Shoppers, rope coils, crates and a cat on a bollard for density.
  const person = (nx, ny, s, coat, hat) => {
    p.shadow(nx, ny + 0.005, 0.03 * s, 0.008 * s);
    p.poly([[nx - 0.022 * s, ny], [nx + 0.022 * s, ny], [nx + 0.015 * s, ny - 0.085 * s], [nx - 0.015 * s, ny - 0.085 * s]], coat);
    p.circle(nx, ny - 0.1 * s, 0.016 * s, '#f2c49b');
    p.ellipse(nx, ny - 0.112 * s, 0.026 * s, 0.008 * s, hat);
    p.rrect(nx - 0.014 * s, ny - 0.135 * s, 0.028 * s, 0.026 * s, 0.006, hat);
  };
  person(0.45, 0.83, 1, '#2e6f8e', '#f2a03d');
  person(0.505, 0.845, 0.82, '#c95d8f', '#fdf6e8');
  person(0.13, 0.9, 0.95, '#57a05e', '#d43a4a');
  for (let i = 0; i < 3; i++) p.ring(0.945, 0.9, 0.032 - i * 0.009, 0.006, '#c9a877');
  p.rrect(0.06, 0.83, 0.06, 0.05, 0.005, '#b08d5a');
  p.rrect(0.075, 0.788, 0.05, 0.045, 0.005, '#c9a877');
  p.rrect(0.885, 0.9, 0.07, 0.055, 0.005, '#a8763e');
  p.rrect(0.905, 0.855, 0.055, 0.048, 0.005, '#c9a877');
  p.rrect(0.645, 0.9, 0.035, 0.06, 0.008, '#37424c');
  p.ellipse(0.662, 0.888, 0.028, 0.016, '#4a4a55');
  p.circle(0.64, 0.88, 0.014, '#55555f');
  p.poly([[0.63, 0.87], [0.632, 0.856], [0.64, 0.866]], '#4a4a55');
  p.poly([[0.644, 0.866], [0.652, 0.854], [0.654, 0.87]], '#4a4a55');
  p.curve([[0.688, 0.892], [0.705, 0.9], [0.7, 0.918]], 0.007, '#4a4a55');
  // Nets and buoys along the edge.
  for (const [bx, col] of [[0.25, '#d43a4a'], [0.55, '#f2a03d'], [0.82, '#3d9db8']]) {
    p.circle(bx, 0.735, 0.014, col);
    p.line(bx - 0.014, 0.735, bx + 0.014, 0.735, 0.005, '#fdf6e8');
  }
  p.speckle(120, 0.035);
  p.vignette(0.12);
}

/* ------------------------------------------------------------------ */
/* III · The Observatory Library                                       */
/* ------------------------------------------------------------------ */
function paintObservatory(p) {
  p.rect(0, 0, 1, 1, p.grad(0, 1, [[0, '#2c2440'], [0.6, '#3a2f4a'], [1, '#241c30']]));
  // Wall panelling.
  for (let i = 0; i < 6; i++) {
    p.rrect(0.03 + i * 0.165, 0.04, 0.135, 0.62, 0.01, 'rgba(255,235,200,0.045)');
  }
  // Floorboards and a big rug.
  p.rect(0, 0.78, 1, 0.22, p.grad(0.78, 1, [[0, '#6b4a30'], [1, '#4a3018']]));
  for (let i = 0; i < 10; i++) p.line(i / 9, 0.78, i / 9 - 0.04, 1, 0.004, 'rgba(30,18,8,0.55)');
  for (const fy of [0.83, 0.9, 0.97]) p.line(0, fy, 1, fy, 0.004, 'rgba(30,18,8,0.45)');
  p.poly([[0.3, 0.8], [0.82, 0.8], [0.9, 0.985], [0.22, 0.985]], '#6e2f42');
  p.poly([[0.33, 0.815], [0.79, 0.815], [0.86, 0.97], [0.26, 0.97]], '#83384e');
  // Rug medallion — a gold diamond, or a plain circle when altered.
  if (p.alt) {
    p.ring(0.555, 0.885, 0.045, 0.008, '#c9a877');
    p.circle(0.555, 0.885, 0.014, '#c9a877');
  } else {
    p.poly([[0.555, 0.815], [0.625, 0.885], [0.555, 0.955], [0.485, 0.885]], '#d9a441');
    p.poly([[0.555, 0.845], [0.595, 0.885], [0.555, 0.925], [0.515, 0.885]], '#6e2f42');
    p.circle(0.555, 0.885, 0.013, '#f7c948');
  }
  for (const [dx, dy] of [[0.38, 0.885], [0.73, 0.885], [0.555, 0.835]]) {
    p.poly([[dx, dy - 0.02], [dx + 0.02, dy], [dx, dy + 0.02], [dx - 0.02, dy]], 'rgba(217,164,65,0.7)');
  }

  // Arched window with the night sky.
  const win = () => {
    const c = p.c;
    c.beginPath();
    c.moveTo(p.X(0.56), p.Y(0.52));
    c.lineTo(p.X(0.56), p.Y(0.22));
    c.quadraticCurveTo(p.X(0.56), p.Y(0.045), p.X(0.73), p.Y(0.045));
    c.quadraticCurveTo(p.X(0.9), p.Y(0.045), p.X(0.9), p.Y(0.22));
    c.lineTo(p.X(0.9), p.Y(0.52));
    c.closePath();
  };
  win(); p.c.fillStyle = p.grad(0.04, 0.52, [[0, '#101a3a'], [1, '#2c3a6e']]); p.c.fill();
  p.c.save(); win(); p.c.clip();
  for (let i = 0; i < 90; i++) {
    const sx = 0.56 + p.rng() * 0.34; const sy = 0.05 + p.rng() * 0.46;
    p.circle(sx, sy, 0.0018 + p.rng() * 0.0028, `rgba(255,255,240,${0.4 + p.rng() * 0.6})`);
  }
  // Moon — full in the original, a crescent when altered.
  p.glow(0.79, 0.18, 0.11, 'rgba(240,240,210,0.5)');
  p.circle(0.79, 0.18, 0.045, '#f5efce');
  p.circle(0.775, 0.165, 0.009, 'rgba(200,190,150,0.7)');
  p.circle(0.8, 0.195, 0.007, 'rgba(200,190,150,0.7)');
  if (p.alt) p.circle(0.812, 0.168, 0.04, '#1a2650');
  // A bright extra star appears when altered.
  if (p.alt) {
    const sx = 0.64; const sy = 0.11;
    p.glow(sx, sy, 0.05, 'rgba(255,240,180,0.8)');
    p.poly([[sx, sy - 0.032], [sx + 0.008, sy - 0.008], [sx + 0.032, sy], [sx + 0.008, sy + 0.008],
      [sx, sy + 0.032], [sx - 0.008, sy + 0.008], [sx - 0.032, sy], [sx - 0.008, sy - 0.008]], '#fff3b0');
    p.circle(sx, sy, 0.007, '#ffffff');
  }
  p.poly([[0.56, 0.52], [0.64, 0.44], [0.74, 0.5], [0.82, 0.43], [0.9, 0.5], [0.9, 0.52]], '#141c36');
  p.c.restore();
  win(); p.c.lineWidth = p.S(0.012); p.c.strokeStyle = '#5b4632'; p.c.stroke();
  p.line(0.73, 0.05, 0.73, 0.52, 0.008, '#5b4632');
  p.line(0.56, 0.3, 0.9, 0.3, 0.008, '#5b4632');
  p.rrect(0.545, 0.515, 0.37, 0.02, 0.006, '#6b4a30');
  // Curtains.
  for (const side of [0, 1]) {
    const cx = side ? 0.885 : 0.575;
    for (let i = 0; i < 4; i++) {
      p.curve([[cx + (side ? -1 : 1) * i * 0.012, 0.06], [cx + (side ? -1 : 1) * (0.02 + i * 0.01), 0.3],
        [cx + (side ? -1 : 1) * i * 0.014, 0.52]], 0.011, i % 2 ? '#5e2a3e' : '#74354c');
    }
  }

  // Bookshelves. One row changes its palette when altered.
  const bookCols = ['#b03a3a', '#2e6f8e', '#3e7d4a', '#d9a441', '#7a4a8e', '#c96a28', '#4a6fd4', '#8e4a6e'];
  const shelf = (nx, ny, w, rows, specialRow) => {
    p.rrect(nx, ny, w, rows * 0.115 + 0.02, 0.008, '#4a3018');
    for (let row = 0; row < rows; row++) {
      const ry = ny + 0.015 + row * 0.115;
      p.rrect(nx + 0.012, ry, w - 0.024, 0.095, 0.004, '#2e1e10');
      let bx = nx + 0.02;
      while (bx < nx + w - 0.045) {
        const bw = 0.016 + p.rng() * 0.016;
        const bh = 0.062 + p.rng() * 0.026;
        let col = bookCols[Math.floor(p.rng() * bookCols.length)];
        if (row === specialRow) {
          col = p.alt
            ? ['#2e8e8a', '#3d6fd4', '#57a0c8', '#2e6f8e'][Math.floor(p.rng() * 4)]
            : ['#b03a3a', '#d43a4a', '#d9a441', '#c96a28'][Math.floor(p.rng() * 4)];
        }
        const lean = p.rng() > 0.92 ? 0.012 : 0;
        p.poly([[bx, ry + 0.095], [bx + bw, ry + 0.095], [bx + bw + lean, ry + 0.095 - bh], [bx + lean, ry + 0.095 - bh]], col);
        p.line(bx + 0.003, ry + 0.095 - bh + 0.012, bx + bw - 0.003, ry + 0.095 - bh + 0.012, 0.003, 'rgba(255,235,190,0.65)');
        bx += bw + 0.0035;
        if (p.rng() > 0.94) bx += 0.02; // a gap with a trinket
      }
      p.rrect(nx + 0.008, ry + 0.095, w - 0.016, 0.012, 0.003, '#6b4a30');
    }
  };
  shelf(0.035, 0.07, 0.3, 4, 2);   // special row centre ≈ (0.185, 0.36)
  shelf(0.365, 0.07, 0.165, 3, -1);
  shelf(0.845, 0.56, 0.13, 2, -1);

  // Ladder against the left shelves — rungs go missing when altered.
  p.line(0.055, 0.52, 0.075, 0.79, 0.011, '#8a5f38');
  p.line(0.115, 0.52, 0.135, 0.79, 0.011, '#8a5f38');
  const rungs = p.alt ? 4 : 6;
  for (let i = 0; i < rungs; i++) {
    const t = (i + 0.5) / 6;
    const ry = 0.52 + t * 0.27;
    p.line(0.055 + t * 0.02, ry, 0.115 + t * 0.02, ry, 0.008, '#a8763e');
  }

  // Globe on its stand — oceans and continents swap colours when altered.
  p.shadow(0.315, 0.79, 0.07, 0.014);
  p.line(0.315, 0.72, 0.315, 0.775, 0.01, '#5b4632');
  p.ellipse(0.315, 0.782, 0.045, 0.011, '#5b4632');
  p.glow(0.315, 0.665, 0.085, 'rgba(140,200,230,0.25)');
  p.circle(0.315, 0.665, 0.058, p.alt ? '#5b38a8' : '#2e7fa8');
  const land = p.alt ? '#f28c28' : '#57a05e';
  p.ellipse(0.295, 0.64, 0.026, 0.018, land, -0.4);
  p.ellipse(0.335, 0.685, 0.02, 0.026, land, 0.3);
  p.ellipse(0.345, 0.632, 0.014, 0.01, land, 0.2);
  p.ellipse(0.288, 0.692, 0.012, 0.009, land, 0);
  p.c.save();
  p.c.beginPath(); p.c.arc(p.X(0.315), p.Y(0.665), p.S(0.058), 0, Math.PI * 2); p.c.clip();
  for (const off of [-0.035, 0, 0.035]) {
    p.c.beginPath();
    p.c.ellipse(p.X(0.315 + off), p.Y(0.665), p.S(0.02), p.S(0.058), 0, 0, Math.PI * 2);
    p.c.lineWidth = p.S(0.0025); p.c.strokeStyle = 'rgba(255,255,255,0.35)'; p.c.stroke();
  }
  p.ellipse(0.295, 0.64, 0.02, 0.012, 'rgba(255,255,255,0.28)', -0.5);
  p.c.restore();
  p.ring(0.315, 0.665, 0.058, 0.004, '#8a6a3a');

  // Telescope on a tripod — it slews to a lower angle when altered.
  p.shadow(0.61, 0.79, 0.09, 0.015);
  for (const [lx, ly] of [[0.555, 0.785], [0.615, 0.79], [0.665, 0.78]]) {
    p.line(0.61, 0.64, lx, ly, 0.009, '#5b4632');
  }
  const ang = p.alt ? -0.18 : -0.62;
  const tx = 0.61; const ty = 0.6;
  const tipX = tx + Math.cos(ang) * 0.13; const tipY = ty + Math.sin(ang) * 0.13;
  const tailX = tx - Math.cos(ang) * 0.055; const tailY = ty - Math.sin(ang) * 0.055;
  p.line(tailX, tailY, tipX, tipY, 0.034, '#8a6a3a');
  p.line(tailX, tailY, tx + Math.cos(ang) * 0.05, ty + Math.sin(ang) * 0.05, 0.04, '#6e5228');
  p.line(tx + Math.cos(ang) * 0.095, ty + Math.sin(ang) * 0.095, tipX, tipY, 0.042, '#b8862f');
  p.circle(tipX, tipY, 0.02, '#9fd8e8');
  p.circle(tipX, tipY, 0.013, '#d8f4fc');
  p.line(tailX, tailY, tailX - Math.cos(ang) * 0.025, tailY - Math.sin(ang) * 0.025, 0.014, '#37424c');
  p.circle(tx, ty + 0.035, 0.016, '#5b4632');

  // Desk with the reading lamp — amber shade, or magenta when altered.
  p.shadow(0.475, 0.845, 0.11, 0.016);
  p.rrect(0.375, 0.775, 0.2, 0.02, 0.005, '#6b4a30');
  p.rect(0.39, 0.795, 0.016, 0.05, '#4a3018');
  p.rect(0.545, 0.795, 0.016, 0.05, '#4a3018');
  p.rrect(0.5, 0.752, 0.062, 0.024, 0.003, '#fdf3d8');
  p.line(0.508, 0.76, 0.554, 0.76, 0.003, 'rgba(90,70,50,0.6)');
  p.line(0.508, 0.768, 0.545, 0.768, 0.003, 'rgba(90,70,50,0.6)');
  p.rrect(0.405, 0.748, 0.04, 0.028, 0.004, '#2e6f8e');
  p.rrect(0.41, 0.726, 0.034, 0.024, 0.004, '#b03a3a');
  const shade = p.alt ? '#c93a8e' : '#e8a13a';
  p.glow(0.475, 0.72, 0.09, p.alt ? 'rgba(230,110,190,0.45)' : 'rgba(255,205,120,0.55)');
  p.line(0.475, 0.775, 0.475, 0.735, 0.008, '#37424c');
  p.ellipse(0.475, 0.778, 0.026, 0.008, '#37424c');
  p.poly([[0.44, 0.735], [0.51, 0.735], [0.495, 0.695], [0.455, 0.695]], shade);
  p.ellipse(0.475, 0.735, 0.035, 0.007, p.alt ? '#f2a8d8' : '#ffe9a8');

  // The owl on its perch — absent when altered.
  p.line(0.845, 0.52, 0.955, 0.52, 0.01, '#5b4632');
  p.line(0.885, 0.52, 0.885, 0.545, 0.008, '#5b4632');
  if (!p.alt) {
    p.ellipse(0.885, 0.478, 0.03, 0.04, '#8a5f38');
    p.ellipse(0.885, 0.492, 0.02, 0.028, '#d8b98a');
    p.circle(0.885, 0.442, 0.026, '#9a6a3d');
    p.poly([[0.864, 0.428], [0.86, 0.408], [0.876, 0.42]], '#8a5f38');
    p.poly([[0.906, 0.428], [0.91, 0.408], [0.894, 0.42]], '#8a5f38');
    p.circle(0.875, 0.442, 0.0095, '#fdf3d8');
    p.circle(0.895, 0.442, 0.0095, '#fdf3d8');
    p.circle(0.875, 0.442, 0.0045, '#241c30');
    p.circle(0.895, 0.442, 0.0045, '#241c30');
    p.poly([[0.88, 0.452], [0.89, 0.452], [0.885, 0.46]], '#e8a13a');
    p.ellipse(0.858, 0.482, 0.011, 0.03, '#75502c', 0.25);
    p.ellipse(0.912, 0.482, 0.011, 0.03, '#75502c', -0.25);
  } else {
    p.rrect(0.862, 0.485, 0.046, 0.035, 0.004, '#2e6f8e');
    p.rrect(0.868, 0.462, 0.036, 0.026, 0.004, '#d9a441');
  }

  // Armchair, side table with candles, plant, orrery, scrolls, cat basket.
  p.shadow(0.185, 0.86, 0.09, 0.016);
  p.rrect(0.115, 0.68, 0.14, 0.15, 0.03, '#5e3a5e');
  p.rrect(0.135, 0.7, 0.1, 0.09, 0.025, '#744a74');
  p.rrect(0.105, 0.76, 0.04, 0.075, 0.018, '#5e3a5e');
  p.rrect(0.225, 0.76, 0.04, 0.075, 0.018, '#5e3a5e');
  p.rrect(0.14, 0.79, 0.09, 0.04, 0.015, '#8e5a8e');
  p.rrect(0.165, 0.735, 0.045, 0.045, 0.01, '#d9a441');
  p.rrect(0.705, 0.74, 0.09, 0.016, 0.005, '#6b4a30');
  p.line(0.75, 0.756, 0.75, 0.83, 0.01, '#4a3018');
  p.ellipse(0.75, 0.835, 0.035, 0.009, '#4a3018');
  for (const cx of [0.725, 0.75, 0.775]) {
    p.rrect(cx - 0.007, 0.7, 0.014, 0.042, 0.004, '#fdf3d8');
    p.glow(cx, 0.69, 0.035, 'rgba(255,200,110,0.6)');
    p.ellipse(cx, 0.69, 0.005, 0.011, '#ffb340');
  }
  p.plant(0.945, 0.83, 0.09, ['#2f6b3e', '#3e7d4a', '#57a05e'], 9);
  p.pot(0.945, 0.835, 0.07, '#7a4a5e', '#96617a');
  // Hanging orrery.
  p.line(0.45, 0, 0.45, 0.09, 0.004, 'rgba(220,200,160,0.7)');
  p.circle(0.45, 0.115, 0.02, '#f7c948');
  p.ring(0.45, 0.115, 0.055, 0.003, 'rgba(220,200,160,0.55)');
  p.ring(0.45, 0.115, 0.085, 0.003, 'rgba(220,200,160,0.4)');
  p.circle(0.505, 0.115, 0.011, '#3d9db8');
  p.circle(0.38, 0.085, 0.014, '#d43a4a');
  p.circle(0.52, 0.165, 0.009, '#c95d8f');
  // Scrolls in a jar.
  p.rrect(0.83, 0.79, 0.055, 0.07, 0.008, '#4a5e7a');
  for (const [sx, tilt] of [[0.845, -0.02], [0.86, 0], [0.875, 0.02]]) {
    p.line(sx, 0.795, sx + tilt, 0.715, 0.013, '#e8d9b8');
    p.circle(sx + tilt, 0.713, 0.008, '#c9b088');
  }
  // Framed star chart.
  p.rrect(0.375, 0.44, 0.15, 0.11, 0.006, '#5b4632');
  p.rrect(0.385, 0.45, 0.13, 0.09, 0.004, '#1c2a52');
  for (let i = 0; i < 26; i++) p.circle(0.39 + p.rng() * 0.12, 0.455 + p.rng() * 0.08, 0.0022, 'rgba(255,255,240,0.9)');
  p.ring(0.45, 0.495, 0.032, 0.003, 'rgba(217,164,65,0.8)');
  p.line(0.405, 0.47, 0.45, 0.495, 0.0025, 'rgba(217,164,65,0.7)');
  p.line(0.45, 0.495, 0.495, 0.52, 0.0025, 'rgba(217,164,65,0.7)');
  p.speckle(130, 0.04);
  p.vignette(0.2);
}

/* ------------------------------------------------------------------ */
/* IV · Night Festival Street                                          */
/* ------------------------------------------------------------------ */
function paintFestival(p) {
  p.rect(0, 0, 1, 1, p.grad(0, 1, [[0, '#141b3d'], [0.45, '#2a2a5e'], [0.75, '#4a2f5e'], [1, '#2c1e3a']]));
  for (let i = 0; i < 130; i++) {
    p.circle(p.rng(), p.rng() * 0.5, 0.0016 + p.rng() * 0.0026, `rgba(255,255,240,${0.35 + p.rng() * 0.6})`);
  }
  // Moon and the extra star.
  p.glow(0.5, 0.085, 0.09, 'rgba(240,240,210,0.45)');
  p.circle(0.5, 0.085, 0.034, '#f5efce');
  p.circle(0.512, 0.078, 0.03, '#1b2150');
  if (p.alt) {
    const sx = 0.92; const sy = 0.09;
    p.glow(sx, sy, 0.045, 'rgba(255,240,180,0.85)');
    p.poly([[sx, sy - 0.03], [sx + 0.007, sy - 0.007], [sx + 0.03, sy], [sx + 0.007, sy + 0.007],
      [sx, sy + 0.03], [sx - 0.007, sy + 0.007], [sx - 0.03, sy], [sx - 0.007, sy - 0.007]], '#fff3b0');
    p.circle(sx, sy, 0.006, '#ffffff');
  }

  // Firework — gold and crimson, or cyan and violet when altered.
  const fwCols = p.alt ? ['#3ddce8', '#a88fe8', '#5b8fe8'] : ['#f7c948', '#e86a7a', '#ffb340'];
  p.glow(0.175, 0.15, 0.13, p.alt ? 'rgba(90,200,240,0.4)' : 'rgba(255,190,90,0.45)');
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + p.rng() * 0.12;
    const r0 = 0.02 + p.rng() * 0.02;
    const r1 = 0.075 + p.rng() * 0.045;
    p.line(0.175 + Math.cos(a) * r0, 0.15 + Math.sin(a) * r0,
      0.175 + Math.cos(a) * r1, 0.15 + Math.sin(a) * r1, 0.005, fwCols[i % 3]);
    p.circle(0.175 + Math.cos(a) * r1, 0.15 + Math.sin(a) * r1, 0.005, fwCols[(i + 1) % 3]);
  }
  p.circle(0.175, 0.15, 0.011, '#ffffff');
  // A smaller distant firework.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    p.line(0.66 + Math.cos(a) * 0.012, 0.1 + Math.sin(a) * 0.012,
      0.66 + Math.cos(a) * 0.045, 0.1 + Math.sin(a) * 0.045, 0.0035, 'rgba(201,93,143,0.85)');
  }

  // Ferris wheel; the top cabin changes colour when altered.
  const fx = 0.8; const fy = 0.375; const fr = 0.155;
  p.line(fx, fy, fx - 0.09, 0.66, 0.011, '#3a3a5e');
  p.line(fx, fy, fx + 0.09, 0.66, 0.011, '#3a3a5e');
  p.ring(fx, fy, fr, 0.008, '#8a8ab8');
  p.ring(fx, fy, fr * 0.72, 0.005, 'rgba(160,160,210,0.7)');
  const cabinCols = ['#d43a4a', '#f2a03d', '#3d9db8', '#57a05e', '#c95d8f', '#f7c948', '#7a5fd0', '#e8873a'];
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * Math.PI * 2;
    const cx = fx + Math.cos(a) * fr;
    const cy = fy + Math.sin(a) * fr;
    p.line(fx, fy, cx, cy, 0.004, 'rgba(160,160,210,0.75)');
    for (let b = 0; b < 4; b++) {
      const ba = a + (b / 4) * (Math.PI / 4);
      p.circle(fx + Math.cos(ba) * fr, fy + Math.sin(ba) * fr, 0.004, '#ffe9a8');
    }
    const col = i === 0 && p.alt ? '#3ddc84' : cabinCols[i];
    p.line(cx, cy, cx, cy + 0.014, 0.004, '#8a8ab8');
    p.rrect(cx - 0.021, cy + 0.014, 0.042, 0.034, 0.009, col);
    p.rrect(cx - 0.015, cy + 0.02, 0.03, 0.014, 0.004, 'rgba(255,240,200,0.9)');
  }
  p.circle(fx, fy, 0.018, '#f7c948');
  p.glow(fx, fy, 0.06, 'rgba(255,220,130,0.5)');

  // Rooftops and buildings.
  const building = (nx, nw, top, col) => {
    p.rect(nx, top, nw, 0.78 - top, col);
    p.poly([[nx - 0.012, top], [nx + nw / 2, top - 0.055], [nx + nw + 0.012, top]], '#241c38');
  };
  building(0.0, 0.19, 0.34, '#33284e');
  building(0.19, 0.15, 0.42, '#2c2244');
  building(0.52, 0.17, 0.46, '#33284e');
  building(0.9, 0.12, 0.5, '#2c2244');
  // Windows; one particular window goes dark when altered.
  const winCols = ['#ffd166', '#ffe9a8', '#ffb340'];
  for (const [bx, bw, top] of [[0.0, 0.19, 0.34], [0.19, 0.15, 0.42], [0.52, 0.17, 0.46], [0.9, 0.12, 0.5]]) {
    for (let row = 0; row < 4; row++) {
      for (let colI = 0; colI < Math.floor(bw / 0.045); colI++) {
        const wx = bx + 0.022 + colI * 0.045;
        const wy = top + 0.045 + row * 0.085;
        if (wy > 0.72) continue;
        const isDiff = Math.abs(wx + 0.013 - 0.09) < 0.02 && Math.abs(wy + 0.018 - 0.395) < 0.03;
        const lit = p.rng() > 0.3;
        if (isDiff) {
          p.rrect(wx, wy, 0.026, 0.036, 0.003, p.alt ? '#1c1830' : '#ffd166');
          if (!p.alt) p.glow(wx + 0.013, wy + 0.018, 0.045, 'rgba(255,205,110,0.55)');
        } else {
          p.rrect(wx, wy, 0.026, 0.036, 0.003, lit ? winCols[Math.floor(p.rng() * 3)] : '#1c1830');
        }
        p.line(wx + 0.013, wy, wx + 0.013, wy + 0.036, 0.0025, 'rgba(40,30,50,0.7)');
      }
    }
  }
  // Chimneys with smoke.
  for (const cx of [0.05, 0.6]) {
    p.rect(cx, 0.26, 0.03, 0.06, '#241c38');
    for (let i = 0; i < 4; i++) {
      p.circle(cx + 0.015 + i * 0.012, 0.245 - i * 0.028, 0.014 + i * 0.006, 'rgba(200,200,225,0.28)');
    }
  }

  // The roof cat appears only in the altered picture.
  if (p.alt) {
    const cx = 0.615; const cy = 0.43;
    p.ellipse(cx, cy, 0.026, 0.016, '#17122a');
    p.circle(cx - 0.026, cy - 0.014, 0.014, '#17122a');
    p.poly([[cx - 0.036, cy - 0.024], [cx - 0.034, cy - 0.04], [cx - 0.026, cy - 0.028]], '#17122a');
    p.poly([[cx - 0.02, cy - 0.028], [cx - 0.014, cy - 0.042], [cx - 0.01, cy - 0.026]], '#17122a');
    p.curve([[cx + 0.024, cy - 0.004], [cx + 0.042, cy - 0.02], [cx + 0.038, cy - 0.04]], 0.007, '#17122a');
    p.circle(cx - 0.03, cy - 0.015, 0.0028, '#ffe98a');
    p.circle(cx - 0.021, cy - 0.015, 0.0028, '#ffe98a');
  }

  // Street.
  p.rect(0, 0.78, 1, 0.22, p.grad(0.78, 1, [[0, '#3a2c50'], [1, '#241a36']]));
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 3; j++) {
      p.ellipse(0.06 + i * 0.125 + (j % 2) * 0.04, 0.815 + j * 0.065, 0.05, 0.016, 'rgba(255,235,200,0.06)');
    }
  }
  for (const [rx, col] of [[0.2, 'rgba(255,180,90,0.18)'], [0.5, 'rgba(255,140,170,0.16)'], [0.8, 'rgba(140,200,255,0.16)']]) {
    p.ellipse(rx, 0.9, 0.09, 0.05, col);
  }

  // String lights in three swags; one bulb turns magenta when altered.
  const bulbCols = ['#ffd166', '#ff8fab', '#8fd3f4', '#b8f28a', '#ffb340'];
  const swag = (x0, y0, x1, y1, sag, count, diffIndex) => {
    p.curve([[x0, y0], [(x0 + x1) / 2, Math.max(y0, y1) + sag], [x1, y1]], 0.0035, 'rgba(20,16,36,0.9)');
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const bx = x0 + (x1 - x0) * t;
      const by = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag * 0.94;
      const isDiff = i === diffIndex;
      const col = isDiff && p.alt ? '#ff2fb3' : bulbCols[i % bulbCols.length];
      p.line(bx, by, bx, by + 0.014, 0.003, 'rgba(20,16,36,0.9)');
      p.glow(bx, by + 0.026, isDiff && p.alt ? 0.055 : 0.034,
        isDiff && p.alt ? 'rgba(255,47,179,0.65)' : 'rgba(255,215,140,0.4)');
      p.circle(bx, by + 0.026, isDiff && p.alt ? 0.013 : 0.0095, col);
      p.circle(bx - 0.003, by + 0.022, 0.003, 'rgba(255,255,255,0.85)');
    }
  };
  swag(0.02, 0.3, 0.42, 0.26, 0.07, 9, -1);
  // Bulb index 3 of this swag sits at about (0.56, 0.377), matching the
  // difference data; it turns magenta in the altered picture.
  swag(0.42, 0.26, 0.78, 0.3, 0.085, 9, 3);
  swag(0.1, 0.47, 0.55, 0.44, 0.06, 10, -1);

  // Balloon bunch — the red balloon is missing when altered.
  p.line(0.39, 0.62, 0.39, 0.36, 0.003, 'rgba(230,225,240,0.7)');
  p.line(0.39, 0.62, 0.345, 0.4, 0.003, 'rgba(230,225,240,0.6)');
  p.line(0.39, 0.62, 0.435, 0.42, 0.003, 'rgba(230,225,240,0.6)');
  const balloon = (nx, ny, col) => {
    p.ellipse(nx, ny, 0.03, 0.038, col);
    p.ellipse(nx - 0.01, ny - 0.014, 0.01, 0.016, 'rgba(255,255,255,0.45)', -0.4);
    p.poly([[nx - 0.006, ny + 0.04], [nx + 0.006, ny + 0.04], [nx, ny + 0.052]], col);
  };
  if (!p.alt) balloon(0.39, 0.3, '#e83a4a');
  balloon(0.345, 0.355, '#3d9db8');
  balloon(0.435, 0.375, '#f7c948');

  // Banner — star emblem, or a moon when altered.
  p.line(0.215, 0.42, 0.295, 0.42, 0.006, '#8a6a3a');
  p.rrect(0.222, 0.42, 0.066, 0.19, 0.006, '#7a2a4a');
  p.rrect(0.228, 0.428, 0.054, 0.174, 0.004, '#93355c');
  p.poly([[0.222, 0.61], [0.255, 0.575], [0.288, 0.61]], '#2c2244');
  if (p.alt) {
    p.circle(0.255, 0.52, 0.024, '#f5efce');
    p.circle(0.266, 0.512, 0.02, '#93355c');
  } else {
    const sx = 0.255; const sy = 0.52;
    p.poly([[sx, sy - 0.03], [sx + 0.008, sy - 0.009], [sx + 0.029, sy - 0.008], [sx + 0.013, sy + 0.004],
      [sx + 0.018, sy + 0.026], [sx, sy + 0.013], [sx - 0.018, sy + 0.026], [sx - 0.013, sy + 0.004],
      [sx - 0.029, sy - 0.008], [sx - 0.008, sy - 0.009]], '#f7c948');
  }
  p.circle(0.255, 0.455, 0.007, '#f7c948');
  p.line(0.255, 0.565, 0.255, 0.585, 0.004, '#f7c948');

  // Paper lanterns on poles; one changes its pattern when altered.
  const lantern = (nx, ny, col, patterned) => {
    p.line(nx, 0.82, nx, ny + 0.045, 0.007, '#241c38');
    p.glow(nx, ny, 0.07, 'rgba(255,190,110,0.45)');
    p.ellipse(nx, ny, 0.034, 0.042, col);
    if (patterned === 'stripes') {
      for (const off of [-0.02, 0, 0.02]) {
        p.c.beginPath();
        p.c.ellipse(p.X(nx + off), p.Y(ny), p.S(0.012), p.S(0.042), 0, 0, Math.PI * 2);
        p.c.lineWidth = p.S(0.004); p.c.strokeStyle = 'rgba(140,40,40,0.65)'; p.c.stroke();
      }
    } else if (patterned === 'dots') {
      for (const [dx, dy] of [[-0.015, -0.018], [0.014, -0.01], [-0.008, 0.012], [0.016, 0.02], [0, -0.03]]) {
        p.circle(nx + dx, ny + dy, 0.006, '#fdf3d8');
      }
    }
    p.rrect(nx - 0.014, ny - 0.05, 0.028, 0.012, 0.003, '#8a6a3a');
    p.line(nx, ny + 0.042, nx, ny + 0.07, 0.004, '#d43a4a');
    p.circle(nx, ny + 0.075, 0.006, '#f7c948');
  };
  lantern(0.12, 0.6, '#f28c28', 'stripes');
  lantern(0.66, 0.545, '#e84a5a', p.alt ? 'dots' : 'stripes');
  lantern(0.92, 0.62, '#f7c948', 'dots');

  // Food stall with its sign — teal, or orange when altered.
  p.shadow(0.465, 0.845, 0.13, 0.018);
  p.rect(0.365, 0.66, 0.012, 0.17, '#4a3018');
  p.rect(0.555, 0.66, 0.012, 0.17, '#4a3018');
  for (let i = 0; i < 6; i++) {
    const sx = 0.35 + i * (0.23 / 6);
    p.poly([[sx, 0.66], [sx + 0.23 / 6, 0.66], [sx + 0.23 / 6 - 0.007, 0.585], [sx + 0.007, 0.585]],
      i % 2 ? '#fdf0d0' : '#c93a5e');
    p.ellipse(sx + 0.23 / 12, 0.662, 0.019, 0.01, i % 2 ? '#fdf0d0' : '#c93a5e');
  }
  p.rrect(0.405, 0.675, 0.12, 0.05, 0.008, p.alt ? '#f28c28' : '#1f8a8a');
  p.rrect(0.405, 0.675, 0.12, 0.05, 0.008, 'rgba(0,0,0,0)');
  p.text('NOODLES', 0.465, 0.701, 0.026, '#fff8e8');
  p.rrect(0.36, 0.76, 0.21, 0.07, 0.006, '#6e4a2c');
  p.rrect(0.36, 0.76, 0.21, 0.016, 0.006, '#8a5f38');
  for (let i = 0; i < 4; i++) {
    const px = 0.395 + i * 0.048;
    p.ellipse(px, 0.748, 0.02, 0.009, '#fdf6e8');
    p.ellipse(px, 0.744, 0.015, 0.006, '#f2c49b');
    p.curve([[px - 0.006, 0.738], [px - 0.01, 0.722], [px - 0.004, 0.71]], 0.003, 'rgba(255,255,255,0.65)');
    p.curve([[px + 0.007, 0.738], [px + 0.003, 0.722], [px + 0.009, 0.71]], 0.003, 'rgba(255,255,255,0.65)');
  }
  // Side stall with toys and masks.
  p.shadow(0.82, 0.86, 0.11, 0.016);
  p.rect(0.735, 0.7, 0.011, 0.15, '#4a3018');
  p.rect(0.9, 0.7, 0.011, 0.15, '#4a3018');
  for (let i = 0; i < 5; i++) {
    const sx = 0.72 + i * (0.2 / 5);
    p.poly([[sx, 0.7], [sx + 0.04, 0.7], [sx + 0.034, 0.635], [sx + 0.006, 0.635]],
      i % 2 ? '#fdf0d0' : '#2e6f8e');
  }
  p.rrect(0.73, 0.785, 0.185, 0.065, 0.006, '#5e3d24');
  for (let i = 0; i < 4; i++) {
    const mx = 0.765 + i * 0.045;
    p.ellipse(mx, 0.75, 0.017, 0.023, ['#f5efce', '#e84a5a', '#3ddce8', '#f7c948'][i]);
    p.circle(mx - 0.006, 0.745, 0.0032, '#241c38');
    p.circle(mx + 0.006, 0.745, 0.0032, '#241c38');
    p.curve([[mx - 0.007, 0.758], [mx, 0.764], [mx + 0.007, 0.758]], 0.003, '#241c38');
  }

  // Crowd silhouettes with hats and sparklers.
  const crowd = (nx, ny, s, col, hatCol) => {
    p.poly([[nx - 0.026 * s, ny], [nx + 0.026 * s, ny], [nx + 0.017 * s, ny - 0.075 * s], [nx - 0.017 * s, ny - 0.075 * s]], col);
    p.circle(nx, ny - 0.09 * s, 0.017 * s, '#e8b48c');
    p.ellipse(nx, ny - 0.102 * s, 0.027 * s, 0.008 * s, hatCol);
    p.rrect(nx - 0.014 * s, ny - 0.126 * s, 0.028 * s, 0.026 * s, 0.006, hatCol);
  };
  crowd(0.16, 0.94, 1.15, '#2e4a6e', '#d43a4a');
  crowd(0.26, 0.965, 1.3, '#5e2a4a', '#f7c948');
  crowd(0.62, 0.95, 1.2, '#2a5e4a', '#fdf0d0');
  crowd(0.72, 0.975, 1.35, '#4a2f6e', '#3ddce8');
  crowd(0.06, 0.97, 1.25, '#6e3a2a', '#57a05e');
  crowd(0.95, 0.96, 1.2, '#2c3a6e', '#ff8fab');
  for (const [sx, sy] of [[0.31, 0.84], [0.675, 0.83], [0.11, 0.85]]) {
    p.line(sx, sy + 0.05, sx, sy, 0.003, '#c9c9d8');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + p.rng() * 0.4;
      p.line(sx, sy, sx + Math.cos(a) * 0.022, sy + Math.sin(a) * 0.022, 0.0028, '#ffe98a');
    }
    p.circle(sx, sy, 0.004, '#ffffff');
  }
  // Confetti in the air.
  for (let i = 0; i < 46; i++) {
    p.rrect(p.rng(), 0.35 + p.rng() * 0.55, 0.009, 0.005, 0.002,
      ['rgba(247,201,72,0.85)', 'rgba(232,74,90,0.85)', 'rgba(61,220,232,0.85)', 'rgba(184,242,138,0.85)'][i % 4]);
  }
  p.speckle(110, 0.035);
  p.vignette(0.18);
}

const PAINTERS = {
  conservatory: paintConservatory,
  harbor: paintHarbor,
  observatory: paintObservatory,
  festival: paintFestival,
};
const SEEDS = { conservatory: 1201, harbor: 2402, observatory: 3603, festival: 4804 };

/**
 * Paint one panel. `variant` is 'original' or 'altered'; the altered panel
 * flips every difference listed for the scene.
 */
export function drawScene(ctx, scene, variant, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const painter = new Painter(ctx, x, y, w, h, variant === 'altered', SEEDS[scene.id] || 1);
  PAINTERS[scene.id](painter);
  ctx.restore();
}
