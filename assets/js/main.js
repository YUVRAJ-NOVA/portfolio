// Entry point: boots the field, smooth scroll, lens, and every component.
// Each component is isolated so one failure never blanks the page.

import Lenis from '../../vendor/lenis.js?v=10';
import { profile, lenses, facts, research } from './data/content.js?v=10';
import { $, $$, esc, arrowSVG, prefersReducedMotion, store, copyText, toast } from './core/util.js?v=10';
import { LatentField } from './webgl/latent-field.js?v=10';
import { mountAttention } from './components/attention.js?v=10';
import { mountPortrait } from './components/portrait.js?v=10';
import { mountCards, reorderCards, orbitApi } from './components/cards.js?v=10';
import { mountEmbedding } from './components/embedding.js?v=10';
import { mountTrainingLog } from './components/training-log.js?v=10';
import { mountCredentials } from './components/credentials.js?v=10';
import { mountAsk } from './components/ask.js?v=10';
import { mountPalette } from './components/palette.js?v=10';
import { createIntro } from './components/intro.js?v=10';
import { mountStack } from './components/stack.js?v=10';
import { mountModelCard } from './components/model-card.js?v=10';

const reduced = prefersReducedMotion();
const html = document.documentElement;
// The <head> script decided whether the opening plays; confirm the page agrees.
const wantIntro = html.classList.contains('is-intro') && !reduced;
if (!wantIntro) html.classList.remove('is-intro');
let intro = null;
const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const safe = (name, fn) => {
  try {
    return fn();
  } catch (e) {
    console.warn(`[${name}]`, e);
    return null;
  }
};

/* ---------------- smooth scroll ---------------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.11, smoothWheel: true, anchors: false });
  const raf = (t) => {
    lenis.raf(t);
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);
}
let stack = null;
const goto = (target) => {
  const el = typeof target === 'string' ? document.getElementById(target) : target;
  if (!el) return;
  // a project card lives in the pinned deck: go to where it comes to the front
  const y = stack?.targetFor(el);
  if (y != null) {
    // panels can still be settling in on the way; land exactly where the card comes forward
    const settle = () => {
      const y2 = stack.targetFor(el);
      if (y2 != null && Math.abs(y2 - window.scrollY) > 4) {
        if (lenis) lenis.scrollTo(y2, { duration: 0.5 });
        else window.scrollTo(0, y2);
      }
    };
    if (lenis) lenis.scrollTo(y, { duration: 1.2, onComplete: settle });
    else {
      window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
      setTimeout(settle, reduced ? 50 : 900);
    }
    return;
  }
  const offset = el.id === 'top' ? 0 : -64;
  if (lenis) lenis.scrollTo(el, { offset, duration: 1.2 });
  else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
};
window.addEventListener('goto', (e) => goto(e.detail));
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href').slice(1);
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  closeMenu();
  goto(el);
});

/* ---------------- nav ---------------- */
const nav = $('#nav');
const menuBtn = $('#navMenu');
function closeMenu() {
  nav.classList.remove('is-open');
  menuBtn?.setAttribute('aria-expanded', 'false');
}
menuBtn?.addEventListener('click', () => {
  const open = !nav.classList.contains('is-open');
  nav.classList.toggle('is-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
});

/* ---------------- static content ---------------- */
safe('facts', () => {
  $('#facts').innerHTML = facts.map((f) => `<div><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join('');
  const links = [
    `<a class="btn btn--ghost" href="${profile.links.github}" target="_blank" rel="noopener">GitHub ${arrowSVG}</a>`,
    `<a class="btn btn--ghost" href="${profile.links.linkedin}" target="_blank" rel="noopener">LinkedIn ${arrowSVG}</a>`,
    profile.resume ? `<a class="btn btn--light" href="${profile.resume}" target="_blank" rel="noopener">Résumé ${arrowSVG}</a>` : '',
  ];
  $('#aboutLinks').innerHTML = links.join('');
  $('#questions').innerHTML = research.map((r) => `<div><h3>${esc(r.q)}</h3><p>${esc(r.a)}</p></div>`).join('');
  $('#contactLinks').innerHTML = [
    ['GitHub', profile.links.github],
    ['LinkedIn', profile.links.linkedin],
    ['Kaggle', profile.links.kaggle],
    ...(profile.resume ? [['Résumé', profile.resume]] : []),
  ]
    .map(([t, h]) => `<a class="btn btn--ghost" href="${h}" target="_blank" rel="noopener">${t} ${arrowSVG}</a>`)
    .join('');
  $('#year').textContent = new Date().getFullYear();
});

/* ---------------- lens ---------------- */
let lens = store.get('lens') === 'ds' ? 'ds' : 'ai';
const lensButtons = $$('#lens [data-lens]');
let embeddingApi = null;
let askApi = null;

function swapHeadline(text) {
  const el = $('#heroLine');
  if (!el || el.textContent === text) return;
  if (reduced) {
    el.textContent = text;
    return;
  }
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  const from = el.textContent;
  const len = Math.max(from.length, text.length);
  let frame = 0;
  const total = 22;
  const tick = () => {
    frame++;
    let out = '';
    for (let i = 0; i < len; i++) {
      const p = frame / total - i / len / 1.6;
      if (p >= 0.45) out += text[i] || '';
      else if (p > 0) out += text[i] === ' ' ? ' ' : chars[(i * 7 + frame) % 26];
      else out += from[i] || '';
    }
    el.textContent = out;
    if (frame < total + 18) requestAnimationFrame(tick);
    else el.textContent = text;
  };
  requestAnimationFrame(tick);
}

function setLens(next, { initial = false } = {}) {
  lens = next;
  store.set('lens', next);
  const L = lenses[next];
  lensButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lens === next)));
  if (initial) $('#heroLine').textContent = L.headline;
  else {
    swapHeadline(L.headline);
    reorderCards(L.order);
  }
  embeddingApi?.setLens(L.clusters);
  askApi?.setChips(L.asks);
}
lensButtons.forEach((b) => b.addEventListener('click', () => setLens(b.dataset.lens)));

/* ---------------- components ---------------- */
safe('cards', () => mountCards(lenses[lens].order));
stack = safe('stack', () =>
  mountStack($('#cards'), {
    goto,
    jump: (y) => (lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y)),
  }),
);
safe('model card', () => mountModelCard({ lenis }));
safe('attention', mountAttention);
safe('portrait', mountPortrait);
embeddingApi = safe('embedding', () => mountEmbedding(() => lenses[lens].clusters));
safe('log', mountTrainingLog);
safe('credentials', mountCredentials);
askApi = safe('ask', () => mountAsk(() => lenses[lens].asks));
safe('palette', () =>
  mountPalette({
    goto,
    setLens: (l) => {
      setLens(l);
      goto('work');
    },
    ask: (q) => askApi?.ask(q),
    playOrbit: () => orbitApi.current?.play(),
    replayIntro: () => replayIntro(),
  }),
);
function replayIntro() {
  if (!intro || intro.playing()) return;
  closeMenu();
  if (lenis) lenis.scrollTo(0, { immediate: true });
  else window.scrollTo(0, 0);
  updateDive();
  intro.play();
}
$('#replayIntro')?.addEventListener('click', replayIntro);
setLens(lens, { initial: true });

/* ---------------- contact ---------------- */
safe('contact', () => {
  $('#copyMail').addEventListener('click', async () => {
    const ok = await copyText(profile.email);
    toast(ok ? 'Email copied' : profile.email);
  });
  const clock = $('#clock');
  const fmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: profile.timezone });
  const tick = () => (clock.textContent = `It’s ${fmt.format(new Date())} in ${profile.city} right now.`);
  tick();
  setInterval(tick, 30000);
});

/* ---------------- the field ---------------- */
const readoutSteps = $('#readoutSteps');
const readoutBar = $('#readoutBar');
const readoutHint = $('#readoutHint');
const onNoise = (n) => {
  const step = Math.round(n * 50);
  readoutSteps.textContent = step > 0 ? `Denoising, step ${50 - step} of 50` : 'Sampled in 50 steps';
  readoutBar.parentElement.style.setProperty('--p', (1 - n).toFixed(3));
  readoutBar.style.width = `${(1 - n) * 100}%`;
};

const sections = $$('[data-field]');
const navLinks = $$('#navLinks a');
let field = null;

async function bootField() {
  const canvas = $('#field');
  const small = window.innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4;
  if (wantIntro) {
    window.__introStarted = true;
    readoutSteps.textContent = 'Sampling…';
  }
  field = new LatentField(canvas, { count: small ? 9000 : 18000, reducedMotion: reduced, autoDenoise: !wantIntro, onNoise });
  const ok = await field.init('Yuvraj').catch(() => false);
  if (!ok) {
    html.classList.remove('is-intro');
    document.documentElement.classList.add('no-webgl');
    readoutSteps.textContent = 'WebGL2 unavailable';
    readoutHint.textContent = '';
    field = null;
    return;
  }
  field.setAnchors({ name: $('#heroStage'), surface: $('#researchStage'), rings: $('#contactStage') });
  if (reduced) onNoise(0);
  field.start();
  if (!reduced) {
    intro = createIntro({
      field,
      lenis,
      // a shared #link still gets the film first, then lands where it pointed
      onDone: () => {
        const target = location.hash && document.getElementById(location.hash.slice(1));
        if (target && target.id !== 'top') setTimeout(() => goto(target), 350);
      },
    });
    if (wantIntro) intro.arm();
  }
  $('#top').addEventListener('click', (e) => {
    if (e.target.closest('a, button, input, label')) return;
    if (intro?.playing() || diveP > 0.1) return;
    field.resample();
  });
}

/* ---------------- scroll dive: fly the camera through the name ---------------- */
const hero = $('#top');
const heroPin = $('#heroPin');
let diveP = 0;
function updateDive() {
  if (reduced || !hero) return;
  const r = hero.getBoundingClientRect();
  const span = r.height - window.innerHeight;
  const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
  diveP = p;
  field?.setDive(smoothstep(0.03, 0.92, p));
  heroPin.style.setProperty('--ui-o', (1 - smoothstep(0, 0.18, p)).toFixed(3));
  heroPin.style.setProperty('--ui-y', `${(-60 * smoothstep(0, 0.3, p)).toFixed(1)}px`);
  heroPin.style.setProperty('--ui-pe', p > 0.1 ? 'none' : 'auto');
  heroPin.style.setProperty('--cap-o', (smoothstep(0.4, 0.56, p) * (1 - smoothstep(0.8, 0.94, p))).toFixed(3));
  heroPin.style.setProperty('--cap-s', (0.9 + 0.2 * p).toFixed(3));
}

let current = null;
function updateStage() {
  const mid = window.innerHeight * 0.55;
  let hit = sections[0];
  for (const s of sections) {
    const r = s.getBoundingClientRect();
    if (r.top <= mid && r.bottom > mid) hit = s;
  }
  // once the camera has flown through the name, hand over to the About planet
  if (hit === sections[0] && diveP > 0.97) hit = sections[1];
  nav.classList.toggle('is-scrolled', window.scrollY > 10);
  if (hit === current) return;
  current = hit;
  field?.setStage(hit.dataset.field, parseFloat(hit.dataset.alpha || '1'));
  navLinks.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === `#${hit.id}`)));
}
let ticking = false;
window.addEventListener(
  'scroll',
  () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        updateDive();
        updateStage();
      });
    }
  },
  { passive: true },
);

bootField().then(() => {
  current = null;
  updateDive();
  updateStage();
});
updateDive();
updateStage();
