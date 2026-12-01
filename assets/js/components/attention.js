// "Self-attention over my bio": hover a word to see which words it attends to.
// Weights are a softmax over shared concepts + positional proximity — a toy, but an honest one.

import { bio, concepts } from '../data/content.js?v=10';
import { $, esc, heat, clamp, prefersReducedMotion, isTouch } from '../core/util.js?v=10';

const norm = (w) => w.toLowerCase().replace(/[^a-z0-9'’]/g, '').replace('’', "'");

export function mountAttention() {
  const host = $('#attn');
  const textEl = $('#attnText');
  const svg = $('#attnArcs');
  const tip = $('#attnTip');
  if (!host || !textEl) return;

  const words = bio.split(/\s+/);
  const toks = words.map((raw, i) => {
    const key = norm(raw);
    const cs = Object.keys(concepts).filter((c) => concepts[c].includes(key));
    return { raw, key, cs, i };
  });

  textEl.innerHTML = toks
    .map((t) =>
      t.cs.length
        ? `<span class="tok" data-i="${t.i}" data-c tabindex="0">${esc(t.raw)}</span>`
        : `<span class="tok" data-i="${t.i}">${esc(t.raw)}</span>`,
    )
    .join(' ');
  const spans = [...textEl.querySelectorAll('.tok')];

  // tiny deterministic jitter so ties don't look synthetic
  const jitter = (a, b) => (Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1;

  function weights(q) {
    const tq = toks[q];
    const scores = toks.map((tk, j) => {
      if (j === q) return -Infinity;
      const shared = tk.cs.filter((c) => tq.cs.includes(c)).length;
      let s = 2.3 * shared + 0.8 * Math.exp(-Math.abs(j - q) / 2.2) + 0.25 * Math.abs(jitter(q, j));
      if (!tk.cs.length) s -= 1.4;
      return s;
    });
    const tau = 0.55;
    const max = Math.max(...scores.filter(Number.isFinite));
    const ex = scores.map((s) => (Number.isFinite(s) ? Math.exp((s - max) / tau) : 0));
    const sum = ex.reduce((a, b) => a + b, 0);
    return ex.map((e) => e / sum);
  }

  let active = -1;
  function show(q) {
    if (q === active) return;
    clear();
    active = q;
    const w = weights(q);
    const top = w
      .map((v, j) => [j, v])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const maxW = top[0][1];
    host.classList.add('is-active');
    spans[q].classList.add('is-query');

    const hr = host.getBoundingClientRect();
    const qr = spans[q].getBoundingClientRect();
    const qx = qr.left + qr.width / 2 - hr.left;
    const qy = qr.top - hr.top + 4;
    let paths = '';
    top.forEach(([j, v]) => {
      const n = v / maxW;
      const col = heat(n);
      spans[j].classList.add('is-key');
      spans[j].style.setProperty('--heat', col);
      const kr = spans[j].getBoundingClientRect();
      const kx = kr.left + kr.width / 2 - hr.left;
      const ky = kr.top - hr.top + 4;
      const lift = 26 + Math.min(140, Math.abs(kx - qx) * 0.22 + Math.abs(ky - qy) * 0.35);
      const mx = (qx + kx) / 2;
      const my = Math.min(qy, ky) - lift;
      paths += `<path d="M${qx},${qy} Q${mx},${my} ${kx},${ky}" fill="none" stroke="${col}" stroke-width="${1 + 3.5 * n}" stroke-linecap="round" opacity="${0.35 + 0.6 * n}"/>`;
      paths += `<circle cx="${kx}" cy="${ky}" r="${2 + 2 * n}" fill="${col}"/>`;
    });
    svg.innerHTML = paths;

    tip.innerHTML = `<b>“${esc(toks[q].raw.replace(/[.,]$/, ''))}”</b> attends to
      <ol>${top
        .map(([j, v]) => {
          const n = v / maxW;
          return `<li><span>${esc(toks[j].raw.replace(/[.,]$/, ''))}</span><i style="--w:${n.toFixed(3)};--heat:${heat(n)}"></i><span>${v.toFixed(2)}</span></li>`;
        })
        .join('')}</ol>`;
    const tipW = 260;
    let left = clamp(qx - tipW / 2, 0, Math.max(0, hr.width - tipW));
    let topPx = qr.bottom - hr.top + 12;
    if (qr.bottom + 190 > window.innerHeight) topPx = qr.top - hr.top - 190;
    tip.style.left = `${left}px`;
    tip.style.top = `${topPx}px`;
    tip.classList.add('is-on');
  }

  function clear() {
    if (active < 0) return;
    host.classList.remove('is-active');
    spans.forEach((s) => s.classList.remove('is-key', 'is-query'));
    svg.innerHTML = '';
    tip.classList.remove('is-on');
    active = -1;
  }

  const target = (e) => e.target.closest && e.target.closest('.tok[data-c]');
  if (!isTouch()) {
    textEl.addEventListener('pointerover', (e) => {
      const t = target(e);
      if (t) show(+t.dataset.i);
    });
    textEl.addEventListener('pointerleave', clear);
  }
  textEl.addEventListener('click', (e) => {
    const t = target(e);
    if (!t) return clear();
    const i = +t.dataset.i;
    if (i === active && isTouch()) clear();
    else show(i);
  });
  textEl.addEventListener('focusin', (e) => {
    const t = target(e);
    if (t) show(+t.dataset.i);
  });
  textEl.addEventListener('focusout', clear);
  document.addEventListener('click', (e) => {
    if (!host.contains(e.target)) clear();
  });
  window.addEventListener('resize', clear, { passive: true });

  // Apple-style reveal: words brighten as the paragraph scrolls through the viewport.
  if (prefersReducedMotion()) {
    spans.forEach((s) => s.style.setProperty('--o', 1));
    return;
  }
  let maxP = 0;
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = textEl.getBoundingClientRect();
    const H = window.innerHeight;
    const p = clamp((H * 0.88 - r.top) / (H * 0.42 + r.height * 0.55));
    maxP = Math.max(maxP, p);
    const n = spans.length;
    const revealed = maxP * (n + 6);
    spans.forEach((s, i) => s.style.setProperty('--o', (0.16 + 0.84 * clamp(revealed - i)).toFixed(3)));
  };
  const onScroll = () => {
    if (!ticking && maxP < 1) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  update();
}
