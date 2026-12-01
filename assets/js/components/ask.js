// "Ask my portfolio": BM25 retrieval over hand-written passages, entirely client-side.
// It answers only from what it retrieves and declines when nothing scores high enough.

import { knowledge, profile } from '../data/content.js?v=10';
import { $, esc, heat, prefersReducedMotion } from '../core/util.js?v=10';

const STOP = new Set(
  'a an the and or but if of to in on at for from by with about as is are was were be been being do does did have has had i you your yours me my mine we our he she it its they them their this that these those what which who whom whose how why when where can could would should will shall may might must tell please any some there here than then so just also into over under more most very much many'.split(' '),
);
const SYN = {
  job: ['experience', 'work', 'role', 'intern'],
  work: ['experience', 'role'],
  worked: ['experience', 'role'],
  company: ['experience', 'work'],
  hire: ['available', 'join', 'roles'],
  hiring: ['available', 'join', 'roles'],
  available: ['join', 'immediately'],
  relocate: ['relocation'],
  cert: ['certification', 'certified'],
  certificate: ['certification', 'certified'],
  certificates: ['certification', 'certified'],
  ml: ['machine', 'learning', 'model'],
  ai: ['ai', 'llm'],
  llm: ['llm', 'gemini', 'llama', 'language'],
  formula: ['equation'],
  maths: ['equation', 'math'],
  math: ['equation'],
  study: ['education', 'degree'],
  college: ['education', 'university'],
  gpa: ['cgpa'],
  marks: ['cgpa', 'score'],
  internship: ['intern', 'gaurav'],
  leak: ['leakage'],
  mistake: ['leakage', 'bug'],
  grounded: ['grounding', 'retrieval'],
  rag: ['retrieval', 'grounded'],
  sql: ['sql', 'postgresql', 'database'],
  bi: ['power', 'tableau', 'dashboard'],
  tools: ['tools', 'stack'],
  email: ['email', 'contact'],
  phone: ['contact'],
  linkedin: ['linkedin', 'contact'],
  strengths: ['strengths', 'approach'],
  weakness: ['limits'],
};
const stem = (w) => (w.length > 4 ? w.replace(/(ing|ies|es|ed|s)$/, '') : w);
const tokens = (s) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[^a-z0-9₹θ.]+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter((w) => w && !STOP.has(w));

class BM25 {
  constructor(docs, k1 = 1.4, b = 0.72) {
    this.k1 = k1;
    this.b = b;
    this.docs = docs.map((d) => {
      const toks = [...tokens(d.t), ...tokens(d.t), ...tokens(d.k), ...tokens(d.x)].map(stem);
      const tf = new Map();
      toks.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
      return { ...d, tf, len: toks.length };
    });
    this.avg = this.docs.reduce((a, d) => a + d.len, 0) / this.docs.length;
    this.df = new Map();
    this.docs.forEach((d) => d.tf.forEach((_, t) => this.df.set(t, (this.df.get(t) || 0) + 1)));
    this.N = this.docs.length;
  }
  idf(t) {
    const n = this.df.get(t) || 0;
    return Math.log(1 + (this.N - n + 0.5) / (n + 0.5));
  }
  search(q) {
    const raw = tokens(q);
    const expanded = [...new Set(raw.flatMap((t) => [t, ...(SYN[t] || SYN[stem(t)] || [])]).map(stem))];
    const known = expanded.filter((t) => this.df.has(t));
    const scored = this.docs.map((d) => {
      let s = 0;
      for (const t of known) {
        const f = d.tf.get(t) || 0;
        if (!f) continue;
        const w = raw.map(stem).includes(t) ? 1 : 0.6; // synonyms count a bit less
        s += w * this.idf(t) * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * d.len) / this.avg)));
      }
      return { d, s };
    });
    scored.sort((a, b) => b.s - a.s);
    return { raw, expanded, known: new Set(known), results: scored };
  }
}

export function mountAsk(getAsks) {
  const log = $('#askLog');
  const form = $('#askForm');
  const input = $('#askInput');
  const chips = $('#askChips');
  const traceQ = $('#traceQ');
  const traceList = $('#traceList');
  const traceEmpty = $('#traceEmpty');
  if (!form) return { ask() {}, setChips() {} };
  const engine = new BM25(knowledge);
  const THRESH = 2.2;
  let busy = false;

  const add = (cls, html) => {
    const el = document.createElement('div');
    el.className = `msg ${cls}`;
    el.innerHTML = html;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  };

  add('msg--a', esc(knowledge.find((k) => k.t === 'Greeting').x));

  const typeOut = async (el, text) => {
    if (prefersReducedMotion()) {
      el.textContent = text;
      return;
    }
    const words = text.split(' ');
    for (let i = 0; i < words.length; i++) {
      el.textContent = words.slice(0, i + 1).join(' ');
      if (i % 3 === 0) log.scrollTop = log.scrollHeight;
      await new Promise((r) => setTimeout(r, 14));
    }
  };

  const trace = (res) => {
    traceEmpty.hidden = true;
    traceQ.innerHTML = res.expanded.length
      ? res.expanded.map((t) => `<span class="${res.known.has(t) ? '' : 'x'}" title="${res.known.has(t) ? 'in index' : 'not in index'}">${esc(t)}</span>`).join('')
      : '<span class="x">no searchable words</span>';
    const top = res.results.filter((r) => r.s > 0).slice(0, 5);
    const max = Math.max(THRESH * 1.6, top[0]?.s || 0);
    traceList.innerHTML = top
      .map((r, i) => {
        const n = r.s / max;
        const used = r.s >= THRESH && (i === 0 || r.s >= top[0].s * 0.72);
        return `<li class="${used ? 'is-used' : ''}"><span>${esc(r.d.t)}</span><span>${r.s.toFixed(2)}</span><i style="--w:${Math.max(0.02, n).toFixed(3)};--heat:${heat(n)}"></i></li>`;
      })
      .join('') || '<li><span>No passage matched any search term.</span></li>';
  };

  async function ask(q) {
    q = q.trim();
    if (!q || busy) return;
    busy = true;
    add('msg--q', esc(q));
    input.value = '';
    const res = engine.search(q);
    trace(res);
    const top = res.results;
    const a = add('msg--a', '');
    if (!top[0] || top[0].s < THRESH) {
      a.classList.add('is-refusal');
      await typeOut(a, `I couldn’t find that in my sources, so I won’t guess. Ask Yuvraj directly at ${profile.email}.`);
      busy = false;
      return;
    }
    const picks = [top[0]];
    if (top[1] && top[1].s >= top[0].s * 0.72 && top[1].d.go !== top[0].d.go) picks.push(top[1]);
    const body = document.createElement('span');
    a.appendChild(body);
    await typeOut(body, picks.map((p) => p.d.x).join(' '));
    const src = document.createElement('div');
    src.className = 'src';
    src.innerHTML = picks
      .map((p) => `<button class="chip" type="button" data-go="${p.d.go}">Source: ${esc(p.d.t)}</button>`)
      .join('');
    a.appendChild(src);
    log.scrollTop = log.scrollHeight;
    busy = false;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    ask(input.value);
  });
  log.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    const el = document.getElementById(b.dataset.go);
    if (el) window.dispatchEvent(new CustomEvent('goto', { detail: el }));
  });

  const setChips = (asks) => {
    chips.innerHTML = asks.map((q) => `<button class="chip" type="button">${esc(q)}</button>`).join('');
  };
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) ask(b.textContent);
  });
  setChips(getAsks());
  return { ask, setChips };
}
