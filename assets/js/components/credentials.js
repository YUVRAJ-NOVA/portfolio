// Credentials as a leaderboard, Oracle badges with a light tilt, certificate lightbox.

import { evals, honours } from '../data/content.js?v=10';
import { $, esc, heat, onVisible, isTouch, prefersReducedMotion } from '../core/util.js?v=10';

const IMG = (n) => `assets/img/certs/${n}.webp`;

export function mountCredentials() {
  const badges = $('#badges');
  const board = $('#board');
  const tbody = board?.querySelector('tbody');
  const hon = $('#honours');
  const box = $('#lightbox');

  if (badges) {
    const oci = [
      { img: 'assets/img/badges/badge-oci-ai-foundations.webp', name: 'OCI 2025 AI Foundations Associate', score: '98%', cert: 'oci-ai-foundations' },
      { img: 'assets/img/badges/badge-oci-genai-professional.webp', name: 'OCI 2025 Generative AI Professional', score: '96%', cert: 'oci-genai-professional' },
    ];
    badges.innerHTML = oci
      .map(
        (b) => `<button class="badge" type="button" data-cert="${b.cert}" data-title="${esc(b.name)}">
          <img src="${b.img}" alt="" width="96" height="102" loading="lazy">
          <span><b>${esc(b.name)}</b><span>Oracle, valid until Oct 2027</span><span class="score">${b.score}</span></span>
        </button>`,
      )
      .join('');
    if (!isTouch() && !prefersReducedMotion()) {
      badges.querySelectorAll('.badge').forEach((el) => {
        el.addEventListener('pointermove', (e) => {
          const r = el.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width;
          const y = (e.clientY - r.top) / r.height;
          el.style.setProperty('--ry', `${(x - 0.5) * 8}deg`);
          el.style.setProperty('--rx', `${(0.5 - y) * 8}deg`);
          el.style.setProperty('--gx', `${x * 100}%`);
          el.style.setProperty('--gy', `${y * 100}%`);
        });
        el.addEventListener('pointerleave', () => {
          el.style.setProperty('--rx', '0deg');
          el.style.setProperty('--ry', '0deg');
        });
      });
    }
  }

  if (tbody) {
    tbody.innerHTML = evals
      .map((e) => {
        const score =
          e.score != null
            ? `<span class="bar"><i style="--v:${(e.score / 100).toFixed(2)};--heat:${heat((e.score - 80) / 20)}"></i><span>${e.display || `${e.score}%`}</span></span>`
            : `<span class="result">${esc(e.result)}</span>`;
        const view = e.img ? `<button class="view" type="button" data-cert="${e.img}" data-title="${esc(e.name)}">View</button>` : '';
        return `<tr><td>${esc(e.name)}</td><td class="by">${esc(e.by)}</td><td class="sc">${score}</td><td class="when">${esc(e.when)}</td><td>${view}</td></tr>`;
      })
      .join('');
    onVisible(board, () => board.classList.remove('is-pending'));
  }

  if (hon) hon.innerHTML = honours.map((h) => `<li class="chip">${esc(h)}</li>`).join('');

  const open = (cert, title) => {
    if (!box) return;
    $('#lightboxImg').src = IMG(cert);
    $('#lightboxImg').alt = `Certificate: ${title}`;
    $('#lightboxTitle').textContent = title;
    if (typeof box.showModal === 'function') box.showModal();
    else box.setAttribute('open', '');
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cert]');
    if (b) open(b.dataset.cert, b.dataset.title);
  });
  $('#lightboxClose')?.addEventListener('click', () => box.close());
  box?.addEventListener('click', (e) => {
    if (e.target === box) box.close();
  });
}
