// Small shared helpers.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = () => window.matchMedia('(hover: none)').matches;

/** Escape text before it goes into an HTML string. */
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/* magma colormap (matplotlib), polynomial fit — the same one the shaders use */
const C = [
  [-0.002136485053939582, -0.000749655052795221, -0.005386127855323933],
  [0.2516605407371642, 0.6775232436837668, 2.494026599312351],
  [8.353717279216625, -3.577719514958484, 0.3144679030132573],
  [-27.66873308576866, 14.26473078096533, -13.64921318813922],
  [52.17613981234068, -27.94360607168351, 12.94416944238394],
  [-50.76852536473588, 29.04658282127291, 4.23415299384598],
  [18.65570506591883, -11.48977351997711, -5.601961508734096],
];
export function magma(t) {
  t = clamp(t);
  const out = [0, 1, 2].map((ch) => {
    let v = C[6][ch];
    for (let k = 5; k >= 0; k--) v = C[k][ch] + t * v;
    return Math.round(clamp(v) * 255);
  });
  return `rgb(${out[0]}, ${out[1]}, ${out[2]})`;
}
/** Map a 0..1 value to the readable (bright) part of magma for data marks on black. */
export const heat = (v) => magma(0.38 + 0.6 * clamp(v));

/** Run cb once when el first enters the viewport. */
export function onVisible(el, cb, opts = { rootMargin: '0px 0px -12% 0px' }) {
  if (!el) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        io.disconnect();
        cb();
      }
    }
  }, opts);
  io.observe(el);
}

/** Track whether el is on screen; cb(bool) on change. */
export function watchVisible(el, cb, opts = { threshold: 0 }) {
  const io = new IntersectionObserver((entries) => entries.forEach((e) => cb(e.isIntersecting)), opts);
  io.observe(el);
  return io;
}

let toastTimer;
export function toast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 2200);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/** Store tiny per-visitor preferences; never required for the page to work. */
export const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      /* ignore */
    }
  },
};

export const arrowSVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
