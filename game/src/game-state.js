// game-state.js — the rules of a round: timer, score, streak, hints,
// mistakes, and what counts as a win. Rendering lives elsewhere; this file
// only decides, so the same state can be posed for screenshots.

export class GameState {
  constructor(scenes) {
    this.scenes = scenes;
    this.levelIndex = 0;
    this.mode = 'title'; // title | playing | paused | won | lost
    this.totalScore = 0;
    this.completed = new Set();
    this.bestStars = new Map();
    this.resetRound(0);
  }

  get scene() { return this.scenes[this.levelIndex]; }
  get total() { return this.scene.differences.length; }
  get foundCount() { return this.found.size; }
  get remaining() { return this.total - this.found.size; }

  resetRound(levelIndex) {
    this.levelIndex = Math.max(0, Math.min(levelIndex, this.scenes.length - 1));
    this.found = new Set();
    this.mistakes = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.hintsLeft = this.scene.hints;
    this.hintsUsed = 0;
    this.timeLeft = this.scene.time;
    this.elapsed = 0;
    this.roundScore = 0;
    this.hintId = null;
    this.hintUntil = 0;
    this.lastFoundAt = new Map(); // diff id -> elapsed seconds, for ring pop-in
  }

  startLevel(levelIndex) {
    this.resetRound(levelIndex);
    this.mode = 'playing';
  }

  /** Advance the clock. Returns 'timeout' on the frame time runs out. */
  tick(dt) {
    if (this.mode !== 'playing') return null;
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.hintId && this.elapsed > this.hintUntil) this.hintId = null;
    if (this.timeLeft <= 0 && this.remaining > 0) {
      this.mode = 'lost';
      return 'timeout';
    }
    return null;
  }

  /**
   * Try a click at normalised panel coordinates. Returns
   * { kind: 'found', diff, points } | { kind: 'already', diff } |
   * { kind: 'miss' }.
   */
  tryClick(nx, ny, panelWidthPx) {
    let nearest = null;
    let nearestDist = Infinity;
    for (const diff of this.scene.differences) {
      const dx = (nx - diff.x) * panelWidthPx;
      const dy = (ny - diff.y) * panelWidthPx;
      const dist = Math.hypot(dx, dy);
      const reach = Math.max(diff.r * panelWidthPx, 26);
      if (dist <= reach && dist < nearestDist) {
        nearest = diff;
        nearestDist = dist;
      }
    }
    if (!nearest) {
      this.mistakes += 1;
      this.streak = 0;
      this.timeLeft = Math.max(0, this.timeLeft - 5);
      return { kind: 'miss' };
    }
    if (this.found.has(nearest.id)) return { kind: 'already', diff: nearest };

    this.found.add(nearest.id);
    this.lastFoundAt.set(nearest.id, this.elapsed);
    if (this.hintId === nearest.id) this.hintId = null;
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const points = 100 + (this.streak - 1) * 25;
    this.roundScore += points;
    if (this.remaining === 0) this.finishWin();
    return { kind: 'found', diff: nearest, points };
  }

  finishWin() {
    const timeBonus = Math.round(this.timeLeft) * 5;
    this.roundScore += timeBonus;
    this.totalScore += this.roundScore;
    this.completed.add(this.levelIndex);
    const stars = this.stars();
    if (stars > (this.bestStars.get(this.levelIndex) || 0)) {
      this.bestStars.set(this.levelIndex, stars);
    }
    this.mode = 'won';
    return timeBonus;
  }

  stars() {
    let stars = 3;
    if (this.mistakes >= 2 || this.hintsUsed >= 2) stars = 2;
    if (this.mistakes >= 5 || this.hintsUsed >= 3) stars = 1;
    return Math.max(1, stars);
  }

  /** Spend a hint: pulse one unfound difference for a few seconds. */
  useHint() {
    if (this.mode !== 'playing' || this.hintsLeft <= 0) return null;
    const open = this.scene.differences.filter((d) => !this.found.has(d.id));
    if (!open.length) return null;
    const pick = open[Math.floor(Math.random() * open.length)];
    this.hintsLeft -= 1;
    this.hintsUsed += 1;
    this.roundScore = Math.max(0, this.roundScore - 50);
    this.hintId = pick.id;
    this.hintUntil = this.elapsed + 2.6;
    return pick;
  }

  togglePause() {
    if (this.mode === 'playing') this.mode = 'paused';
    else if (this.mode === 'paused') this.mode = 'playing';
    return this.mode;
  }

  get hasNext() { return this.levelIndex < this.scenes.length - 1; }
}
