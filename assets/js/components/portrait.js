// Portrait lens: the photo underneath, an illustrated version revealed inside a circular lens
// that follows the cursor. When idle, the lens drifts on its own.

import { $, prefersReducedMotion, watchVisible } from '../core/util.js?v=10';

export function mountPortrait() {
  const fig = $('#portrait');
  if (!fig) return;
  const set = (x, y, r) => {
    fig.style.setProperty('--lx', `${x}%`);
    fig.style.setProperty('--ly', `${y}%`);
    fig.style.setProperty('--lr', `${r}%`);
  };
  let hovering = false;
  let visible = false;
  let raf = 0;
  let t = 0;
  let cur = { x: 50, y: 30, r: 15 };

  const drift = () => {
    raf = 0;
    if (hovering || !visible) return;
    t += 0.008;
    const tx = 50 + Math.sin(t * 1.3) * 18;
    const ty = 36 + Math.sin(t * 0.9 + 1) * 16;
    cur.x += (tx - cur.x) * 0.08;
    cur.y += (ty - cur.y) * 0.08;
    cur.r += (15 - cur.r) * 0.08;
    set(cur.x, cur.y, cur.r);
    raf = requestAnimationFrame(drift);
  };

  fig.addEventListener('pointermove', (e) => {
    hovering = true;
    const r = fig.getBoundingClientRect();
    cur = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, r: 19 };
    set(cur.x, cur.y, cur.r);
  });
  fig.addEventListener('pointerleave', () => {
    hovering = false;
    if (!raf && !prefersReducedMotion()) raf = requestAnimationFrame(drift);
  });

  set(cur.x, cur.y, cur.r);
  if (prefersReducedMotion()) return;
  watchVisible(fig, (v) => {
    visible = v;
    if (v && !raf) raf = requestAnimationFrame(drift);
  });
}
