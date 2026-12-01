// Selected work as a deck of cards (stack.js pins them), plus the archive list.
// Each card shows the project at a glance: what it is, the numbers, the links and a live
// panel to play with. The full model card (task, approach, limits, stack) opens in a sheet.
// Specimens mount lazily.

import { projects, archive } from '../data/content.js?v=10';
import { $, esc, arrowSVG, onVisible, prefersReducedMotion } from '../core/util.js?v=10';
import { mountOrbit } from './orbit-audio.js?v=10';
import { mountLeakage, mountPricing, mountIRT, mountContra, mountScrap } from './specimens.js?v=10';

const MOUNTS = { orbit: mountOrbit, leakage: mountLeakage, pricing: mountPricing, irt: mountIRT, contra: mountContra, scrap: mountScrap };
export const orbitApi = { current: null };

/** Outbound links, shared by the card and the sheet. */
export function linksHTML(p) {
  return [
    p.live ? `<a class="btn btn--light" href="${p.live}" target="_blank" rel="noopener">Open live ${arrowSVG}</a>` : '',
    p.code ? `<a class="btn btn--ghost" href="${p.code}" target="_blank" rel="noopener">View code ${arrowSVG}</a>` : '',
  ].join('');
}

function cardHTML(p) {
  return `
  <article class="card" id="work-${p.id}" data-id="${p.id}" aria-labelledby="t-${p.id}">
    <div class="card__info">
      <div>
        <h3 class="card__name" id="t-${p.id}">${esc(p.name)}</h3>
        <p class="card__line">${esc(p.line)}</p>
      </div>
      <ul class="card__results">${p.results
        .map((r) => `<li><b class="${r.v.length > 8 ? 'is-long' : ''}">${esc(r.v)}</b><span>${esc(r.l)}</span></li>`)
        .join('')}</ul>
      ${p.role ? `<p class="card__role">${esc(p.role)}</p>` : ''}
      <div class="card__actions">
        ${linksHTML(p)}
        <button class="card__more" type="button" data-model="${p.id}" aria-haspopup="dialog">
          <span class="card__plus" aria-hidden="true"></span>Read the model card
        </button>
      </div>
    </div>
    <div class="card__specimen" data-specimen="${p.specimen}"></div>
    <span class="card__veil" aria-hidden="true"></span>
  </article>`;
}

export function mountCards(order) {
  const host = $('#cards');
  if (!host) return;
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));
  host.innerHTML = order.map((id) => cardHTML(byId[id])).join('');
  host.querySelectorAll('[data-specimen]').forEach((el) => {
    const key = el.dataset.specimen;
    onVisible(
      el,
      () => {
        try {
          const api = MOUNTS[key]?.(el);
          if (key === 'orbit') orbitApi.current = api;
        } catch (e) {
          console.warn('specimen failed', key, e);
          el.remove();
        }
      },
      // mount well ahead, so every card has its final height before the deck reaches it
      { rootMargin: '1500px 0px' },
    );
  });

  const arch = $('#archive');
  if (arch) {
    arch.innerHTML = archive
      .map(
        (a) => `<li><a href="${a.code}" target="_blank" rel="noopener">
          <strong>${esc(a.name)}</strong><span class="what">${esc(a.what)}</span><span class="stk">${esc(a.stack)}</span><span class="go">Code ${arrowSVG.replace('<svg', '<svg style="display:inline;width:12px;height:12px;vertical-align:-1px"')}</span>
        </a></li>`,
      )
      .join('');
  }
}

/** Re-order cards for a lens without re-mounting their specimens. */
export function reorderCards(order) {
  const host = $('#cards');
  if (!host) return;
  const apply = () => {
    order.forEach((id) => {
      const el = host.querySelector(`[data-id="${id}"]`);
      if (el) host.appendChild(el);
    });
  };
  if (prefersReducedMotion()) return apply();
  host.classList.add('is-sorting');
  setTimeout(() => {
    apply();
    requestAnimationFrame(() => host.classList.remove('is-sorting'));
  }, 320);
}
