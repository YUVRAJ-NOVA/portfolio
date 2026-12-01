// The work deck. Cards are position: sticky; this module decides where each one pins and
// reads scroll position to push covered cards back into the deck (smaller, darker).
//
// - When the whole deck fits on screen, every card takes the tallest card's height and the
//   deck floats centred under the nav. Each card pins a few pixels lower than the one
//   before it, so the edges of the cards behind stay visible.
// - When it doesn't, every card reaches down to the same bottom line, and a card taller
//   than the screen scrolls through first, then pins by its bottom edge.
// Either way the card on top always covers the one behind completely; only its top edge
// shows.
//
// All of it is derived from scroll position, so wheel, touch, keyboard, Lenis and
// native scrolling behave the same.

import { clamp, prefersReducedMotion } from '../core/util.js?v=10';

export function mountStack(host, { goto, jump } = {}) {
  if (!host) return null;
  const root = document.documentElement;
  const reduced = prefersReducedMotion();

  // the small viewport height stays put while mobile toolbars slide in and out
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);

  let cards = [];
  let tops = []; // where each card pins (px from the top of the viewport)
  let homes = []; // each card's position in the page before it pins
  let cover = []; // how much of each card the next one covers, 0..1
  let shown = []; // last values written, to skip no-op style writes
  let vh = 0;
  let pinTop = 0;
  let raf = 0;

  const px = (v) => parseFloat(v) || 0;

  function layout() {
    cards = [...host.querySelectorAll(':scope > .card')];
    if (!cards.length) return;
    vh = probe.offsetHeight || window.innerHeight;
    const cs = getComputedStyle(host);
    const navH = px(getComputedStyle(root).getPropertyValue('--nav-h'));
    const gapT = px(cs.getPropertyValue('--stack-t'));
    const gapB = px(cs.getPropertyValue('--stack-b'));
    const peek = px(cs.getPropertyValue('--peek'));
    pinTop = navH + gapT;

    host.classList.add('is-measuring');
    const natural = cards.map((c) => c.offsetHeight);
    host.classList.remove('is-measuring');

    const n = cards.length;
    const tallest = Math.max(...natural);
    const free = vh - gapB - pinTop - (tallest + (n - 1) * peek);
    if (free >= 0) {
      // Everything fits: one card height for the whole deck (the tallest card's), and the
      // deck floats centred in the space under the nav.
      const off = Math.round(free / 2);
      cards.forEach((c, i) => {
        tops[i] = pinTop + off + i * peek;
        c.style.top = `${tops[i]}px`;
        c.style.minHeight = `${tallest}px`;
      });
    } else {
      // Not everything fits: every card reaches down to the same bottom line, so the one on
      // top always covers the one behind. A card taller than that scrolls through, then pins
      // by its bottom edge.
      cards.forEach((c, i) => {
        let top = pinTop + i * peek;
        const room = vh - gapB - top;
        if (natural[i] > room) top = vh - gapB - natural[i];
        tops[i] = top;
        c.style.top = `${top}px`;
        c.style.minHeight = `${Math.max(0, Math.round(room))}px`;
      });
    }

    // where each card sits in the page (the deck itself is never sticky)
    let y = host.getBoundingClientRect().top + window.scrollY + px(cs.paddingTop);
    cards.forEach((c, i) => {
      homes[i] = y;
      y += c.offsetHeight + px(getComputedStyle(c).marginBottom);
    });
    shown = cards.map(() => ({ scale: -1, veil: -1, buried: null }));
    update();
  }

  function update() {
    raf = 0;
    const n = cards.length;
    if (!n) return;
    const sy = window.scrollY;
    for (let i = 0; i < n - 1; i++) {
      const nextTop = Math.max(tops[i + 1], homes[i + 1] - sy);
      // fully covered once the next card's top reaches the pin line (a tall card keeps
      // travelling after that, but there's nothing of this one left to cover)
      const endTop = Math.max(tops[i + 1], pinTop);
      cover[i] = clamp((vh - nextTop) / Math.max(1, vh - endTop), 0, 1);
    }
    cover[n - 1] = 0;
    // depth: how many cards lie on top of this one (fractional while one slides in)
    let depth = 0;
    for (let i = n - 1; i >= 0; i--) {
      depth += cover[i];
      const c = cards[i];
      const s = shown[i];
      const scale = reduced ? 1 : Math.round((1 - Math.min(depth, 4) * 0.03) * 10000) / 10000;
      const veil = Math.round(Math.min(depth * 0.42, 0.62) * 1000) / 1000;
      if (scale !== s.scale) {
        c.style.scale = scale === 1 ? '' : String(scale);
        s.scale = scale;
      }
      if (veil !== s.veil) {
        const v = c.querySelector('.card__veil');
        if (v) v.style.opacity = String(veil);
        s.veil = veil;
      }
      // covered all but a sliver: hide its content so only the card's edge shows
      const buried = cover[i] > 0.97;
      if (buried !== s.buried) {
        s.buried = buried;
        c.classList.toggle('is-buried', buried);
        c.dispatchEvent(new CustomEvent('stack:buried', { detail: buried }));
      }
    }
  }

  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };

  /** Scroll position that brings a card to the front with its top in view. */
  function targetFor(el) {
    const card = el?.closest?.('.card');
    const i = cards.indexOf(card);
    if (i < 0) return null;
    return Math.max(0, homes[i] - Math.max(tops[i], pinTop));
  }

  // a click on the edge of a card in the deck brings it back to the front
  host.addEventListener('click', (e) => {
    const card = e.target.closest('.card.is-buried');
    if (card && goto) goto(card);
  });

  // keyboard: focus landing in a card that is covered (or still sliding in) brings it forward
  host.addEventListener('focusin', (e) => {
    const card = e.target.closest('.card');
    const i = cards.indexOf(card);
    if (i < 0) return;
    const settled = (i === 0 || cover[i - 1] > 0.98) && (i === n() - 1 || cover[i] < 0.02);
    if (settled) return;
    const y = targetFor(card);
    if (y == null) return;
    jump?.(y);
    // a control deep in a tall card may still be below the fold
    const r = e.target.getBoundingClientRect();
    const below = r.bottom - (vh - 24);
    if (below > 0) {
      const limit = i < cards.length - 1 ? homes[i + 1] - vh : Infinity;
      jump?.(Math.min(y + below, limit));
    }
  });
  const n = () => cards.length;

  let lastW = window.innerWidth;
  let lastH = 0;
  const onResize = () => {
    const h = probe.offsetHeight;
    if (window.innerWidth === lastW && h === lastH) return;
    lastW = window.innerWidth;
    lastH = h;
    layout();
  };
  let pending = 0;
  const relayout = () => {
    if (!pending) pending = requestAnimationFrame(() => {
      pending = 0;
      layout();
    });
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', onResize);
  // content changes (panels mounting, fonts arriving), lens re-ordering, and anything
  // above the deck changing height
  new ResizeObserver(relayout).observe(host);
  new ResizeObserver(relayout).observe(document.body);
  new MutationObserver(relayout).observe(host, { childList: true });

  layout();
  lastH = probe.offsetHeight;
  return { layout, targetFor };
}
