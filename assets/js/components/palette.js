// ⌘K command menu: jump to sections, open links, switch lens, or send a question to Ask.

import { profile, projects } from '../data/content.js?v=10';
import { $, esc, copyText, toast } from '../core/util.js?v=10';

export function mountPalette({ goto, setLens, ask, playOrbit, replayIntro }) {
  const dlg = $('#palette');
  const input = $('#paletteInput');
  const list = $('#paletteList');
  if (!dlg) return;

  const sections = [
    ['About', 'about'],
    ['Selected work', 'work'],
    ['Research', 'research'],
    ['Skills', 'skills'],
    ['Experience', 'experience'],
    ['Credentials', 'credentials'],
    ['Ask my portfolio', 'ask'],
    ['Contact', 'contact'],
  ];
  const base = [
    ...sections.map(([t, id]) => ({ g: 'Go to', t, hint: 'Section', run: () => goto(id) })),
    ...projects.map((p) => ({ g: 'Projects', t: p.name, hint: 'Model card', run: () => goto(`work-${p.id}`) })),
    { g: 'Actions', t: 'Play the ORBITUNE demo', hint: 'Sound on', run: () => { goto('work-orbitune'); setTimeout(playOrbit, 900); } },
    { g: 'Actions', t: 'Replay the opening', hint: '9 seconds', run: () => replayIntro?.() },
    { g: 'Actions', t: 'Read as an AI engineer', hint: 'Lens', run: () => setLens('ai') },
    { g: 'Actions', t: 'Read as a data scientist', hint: 'Lens', run: () => setLens('ds') },
    {
      g: 'Actions',
      t: 'Copy email address',
      hint: profile.email,
      run: async () => toast((await copyText(profile.email)) ? 'Email copied' : profile.email),
    },
    { g: 'Links', t: 'GitHub', hint: 'YUVRAJ-NOVA', href: profile.links.github },
    { g: 'Links', t: 'LinkedIn', hint: 'Profile', href: profile.links.linkedin },
    { g: 'Links', t: 'Kaggle', hint: 'achyutayuvraj', href: profile.links.kaggle },
  ];
  if (profile.resume) base.push({ g: 'Links', t: 'Résumé', hint: 'PDF', href: profile.resume });

  let items = [];
  let sel = 0;

  const score = (q, t) => {
    q = q.toLowerCase();
    t = t.toLowerCase();
    if (t.includes(q)) return 2 - t.indexOf(q) / 100;
    let i = 0;
    for (const ch of t) if (ch === q[i]) i++;
    return i === q.length ? 1 : 0;
  };

  const render = () => {
    const q = input.value.trim();
    items = q ? base.map((it) => ({ it, s: score(q, it.t) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.it) : base.slice();
    if (q) items.unshift({ g: 'Ask', t: `Ask: “${q}”`, hint: 'Retrieval', run: () => { goto('ask'); setTimeout(() => ask(q), 600); } });
    sel = 0;
    let lastG = '';
    list.innerHTML = items
      .map((it, i) => {
        const head = it.g !== lastG ? `<li class="palette__group" role="presentation">${esc(it.g)}</li>` : '';
        lastG = it.g;
        return `${head}<li role="option" id="pi-${i}" data-i="${i}" aria-selected="${i === sel}"><span>${esc(it.t)}</span><small>${esc(it.hint || '')}</small></li>`;
      })
      .join('');
    input.setAttribute('aria-activedescendant', 'pi-0');
  };

  const move = (d) => {
    if (!items.length) return;
    sel = (sel + d + items.length) % items.length;
    list.querySelectorAll('[role="option"]').forEach((li) => li.setAttribute('aria-selected', String(+li.dataset.i === sel)));
    const cur = list.querySelector(`[data-i="${sel}"]`);
    cur?.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', `pi-${sel}`);
  };

  const run = (i) => {
    const it = items[i];
    if (!it) return;
    close();
    if (it.href) window.open(it.href, '_blank', 'noopener');
    else it.run?.();
  };

  const open = () => {
    input.value = '';
    render();
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    input.focus();
  };
  const close = () => dlg.close?.();

  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(sel);
    }
  });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('[data-i]');
    if (li) run(+li.dataset.i);
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      dlg.open ? close() : open();
    } else if (e.key === '/' && !/input|textarea/i.test(document.activeElement?.tagName || '') && !dlg.open) {
      e.preventDefault();
      open();
    }
  });
  $('#openPalette')?.addEventListener('click', open);
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) {
    const kbd = $('#openPalette kbd');
    if (kbd) kbd.textContent = 'Ctrl K';
  }
}
