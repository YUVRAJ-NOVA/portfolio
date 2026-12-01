// Experience as a training log: a sticky learning curve that follows the active checkpoint.

import { checkpoints } from '../data/content.js?v=10';
import { $, esc, heat, clamp } from '../core/util.js?v=10';

const loss = (x) => 0.1 + 0.8 * Math.exp(-3.1 * x) + 0.035 * Math.sin(17 * x) * Math.exp(-1.6 * x);

export function mountTrainingLog() {
  const list = $('#logList');
  const fig = $('#logFig');
  const svg = fig?.querySelector('svg');
  if (!list) return;

  list.innerHTML = checkpoints
    .map(
      (c, i) => `<li class="ckpt" data-i="${i}" style="--heat:${heat(c.x)}">
        <time>${esc(c.when)}</time>
        <h3>${esc(c.title)}</h3>
        <p class="org">${esc(c.org)}</p>
        <p>${esc(c.body)}</p>
      </li>`,
    )
    .join('');
  const items = [...list.querySelectorAll('.ckpt')];

  let active = -1;
  let shown = 0; // animated x the curve is drawn to
  let target = 0;
  let raf = 0;

  const draw = () => {
    if (!svg) return;
    const W = fig.clientWidth;
    const H = fig.clientHeight;
    if (!W || !H) return;
    const pad = { l: 8, r: 8, t: 10, b: 28 };
    const X = (x) => pad.l + x * (W - pad.l - pad.r);
    const Y = (y) => pad.t + (1 - y / 0.95) * (H - pad.t - pad.b);
    let full = '';
    let done = '';
    for (let k = 0; k <= 160; k++) {
      const x = k / 160;
      const seg = `${k ? 'L' : 'M'}${X(x).toFixed(1)},${Y(loss(x)).toFixed(1)}`;
      full += seg;
      if (x <= shown + 1e-6) done += seg;
    }
    let dots = '';
    checkpoints.forEach((c, i) => {
      const on = c.x <= shown + 0.001;
      const cur = i === active;
      dots += `<circle cx="${X(c.x)}" cy="${Y(loss(c.x))}" r="${cur ? 7 : 4.5}" fill="${on ? heat(c.x) : '#232327'}" stroke="#000" stroke-width="2"/>`;
      if (cur) {
        const tx = clamp(X(c.x), 60, W - 60);
        dots += `<text x="${tx}" y="${Y(loss(c.x)) - 16}" fill="#f5f5f7" font-size="12" text-anchor="middle">${esc(c.when)}</text>`;
      }
    });
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `
      <defs><linearGradient id="lg" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="${heat(0)}"/><stop offset="1" stop-color="${heat(1)}"/>
      </linearGradient></defs>
      <line x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}" stroke="rgba(255,255,255,.1)"/>
      <text x="${pad.l}" y="${H - 8}" fill="#8e8e93" font-size="11">2023</text>
      <text x="${W - pad.r}" y="${H - 8}" fill="#8e8e93" font-size="11" text-anchor="end">Today</text>
      <path d="${full}" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="1.5" stroke-dasharray="3 5"/>
      <path d="${done || 'M0,0'}" fill="none" stroke="url(#lg)" stroke-width="2.5" stroke-linecap="round"/>
      ${dots}`;
  };

  const animate = () => {
    raf = 0;
    shown += (target - shown) * 0.12;
    if (Math.abs(target - shown) < 0.002) shown = target;
    draw();
    if (shown !== target) raf = requestAnimationFrame(animate);
  };

  const pick = () => {
    const mid = window.innerHeight * 0.45;
    let best = -1;
    items.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (r.top < mid) best = i;
    });
    if (best !== active) {
      active = best;
      items.forEach((el, i) => el.classList.toggle('is-on', i <= best));
      target = best >= 0 ? checkpoints[best].x : 0;
      if (!raf) raf = requestAnimationFrame(animate);
    }
  };
  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          pick();
        });
      }
    },
    { passive: true },
  );
  if (fig) new ResizeObserver(draw).observe(fig);
  pick();
  draw();
}
