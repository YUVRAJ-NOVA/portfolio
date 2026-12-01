// The full model card for a project, in a sheet over the deck: task, how it works, the
// story behind it, known limits, results, role and stack. Opened by "Read the model card".

import { projects } from '../data/content.js?v=10';
import { $, esc, prefersReducedMotion } from '../core/util.js?v=10';
import { linksHTML } from './cards.js?v=10';

function sheetHTML(p) {
  const links = linksHTML(p);
  return `
    <header class="sheet__head">
      <h2 class="sheet__title" id="sheetTitle">${esc(p.name)}</h2>
      <p class="sheet__line">${esc(p.line)}</p>
      ${links ? `<div class="card__links">${links}</div>` : ''}
    </header>
    <div class="card__body">
      <dl class="spec">
        <div><dt>Task</dt><dd>${esc(p.task)}</dd></div>
        <div><dt>How it works</dt><dd>${esc(p.approach)}</dd>${p.story ? `<dd class="story">${esc(p.story)}</dd>` : ''}</div>
        <div><dt>Known limits</dt><dd>${esc(p.limits)}</dd></div>
      </dl>
      <div>
        <ul class="results">${p.results.map((r) => `<li><b class="${r.v.length > 8 ? 'is-long' : ''}">${esc(r.v)}</b><span>${esc(r.l)}</span></li>`).join('')}</ul>
        ${p.role ? `<p class="card__role">${esc(p.role)}</p>` : ''}
      </div>
    </div>
    <ul class="card__stack" aria-label="Stack">${p.stack.map((s) => `<li class="chip">${esc(s)}</li>`).join('')}</ul>
    ${p.codeNote ? `<p class="card__note">${esc(p.codeNote)}</p>` : ''}`;
}

export function mountModelCard({ lenis } = {}) {
  const box = $('#sheet');
  const body = $('#sheetBody');
  const panel = $('#sheetPanel');
  if (!box || !body || !panel) return null;
  const html = document.documentElement;
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));
  let opener = null;
  let closing = false;

  function open(id, from) {
    const p = byId[id];
    if (!p) return;
    opener = from || document.activeElement;
    body.innerHTML = sheetHTML(p);
    panel.scrollTop = 0;
    box.classList.remove('is-closing');
    lenis?.stop();
    html.classList.add('has-sheet');
    if (typeof box.showModal === 'function') box.showModal();
    else box.setAttribute('open', '');
    $('#sheetClose')?.focus({ preventScroll: true });
  }

  function done() {
    closing = false;
    box.classList.remove('is-closing');
    if (box.open) box.close();
    html.classList.remove('has-sheet');
    lenis?.start();
    opener?.focus?.({ preventScroll: true });
    opener = null;
  }

  function close() {
    if (!box.open || closing) return;
    if (prefersReducedMotion()) return done();
    closing = true;
    box.classList.add('is-closing');
    setTimeout(done, 260);
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-model]');
    if (b) open(b.dataset.model, b);
  });
  $('#sheetClose')?.addEventListener('click', close);
  // a click on the backdrop (outside the panel) closes it
  box.addEventListener('click', (e) => {
    if (e.target === box) close();
  });
  // Esc: animate out instead of the instant native close
  box.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });

  return { open, close };
}
