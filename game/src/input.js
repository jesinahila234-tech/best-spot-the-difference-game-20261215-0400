// input.js — pointer and keyboard plumbing. The canvas is letterboxed to a
// 1280x800 logical space; main.js supplies the inverse transform so every
// handler here works in logical coordinates.

export function attachInput(canvas, { toLogical, onTap, onMove, onKey }) {
  const pos = (event) => {
    const rect = canvas.getBoundingClientRect();
    return toLogical(event.clientX - rect.left, event.clientY - rect.top);
  };

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const { x, y } = pos(event);
    onTap(x, y, event);
  });
  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = pos(event);
    onMove(x, y, event);
  });
  canvas.addEventListener('pointerleave', () => onMove(-9999, -9999, null));
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat && !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    onKey(event.key, event);
  });
  window.addEventListener('keyup', (event) => onKey(`up:${event.key}`, event));
}
