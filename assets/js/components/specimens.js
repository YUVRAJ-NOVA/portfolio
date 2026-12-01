// Interactive panels inside the model cards. Each mount function owns its host element.

import { specimens } from '../data/content.js?v=10';
import { esc, heat, clamp, onVisible, prefersReducedMotion } from '../core/util.js?v=10';

/* ---------------- RetailIQ: catching target leakage ---------------- */
export function mountLeakage(host) {
  const d = specimens.leakage;
  const maxShap = d.shap[0][1];
  host.innerHTML = `
  <div class="sp">
    <div class="sp__main">
      <h4>Train versus cross-validation ROC-AUC</h4>
      <p class="sp__note">Bars start at 0.5, a coin flip. A large gap between train and CV means the model memorised something it shouldn’t have.</p>
      <div class="seg" role="group" aria-label="Model version" style="margin-top:18px">
        <button type="button" data-v="v1" aria-pressed="true">v1: ${esc(d.v1.label)}</button>
        <button type="button" data-v="v2" aria-pressed="false">v2: ${esc(d.v2.label)}</button>
      </div>
      <div class="leak__auc">
        <div class="leak__row"><span>Train</span><span class="t"><i data-b="train"></i></span><span class="n" data-n="train"></span></div>
        <div class="leak__row"><span>5-fold CV</span><span class="t"><i data-b="cv"></i></span><span class="n" data-n="cv"></span></div>
        <div class="leak__row"><span>Test</span><span class="t"><i data-b="test"></i></span><span class="n" data-n="test"></span></div>
        <div class="leak__axis"><span></span><span><span>0.5</span><span>0.75</span><span>1.0</span></span><span></span></div>
      </div>
      <p class="leak__verdict" data-verdict></p>
    </div>
    <div class="sp__side">
      <h4>What drives churn</h4>
      <p class="sp__note">Mean |SHAP| per feature in the rebuilt model.</p>
      <ul class="hbars">
        ${d.shap
          .map(([k, v]) => `<li><span class="k mono">${esc(k)}</span><i style="--v:0;--heat:${heat(v / maxShap)}" data-v="${(v / maxShap).toFixed(3)}"></i><span class="v">${v.toFixed(3)}</span></li>`)
          .join('')}
      </ul>
      <p class="sp__note" style="margin-top:20px">Freight cost predicts churn better than the review score, and a single day of late delivery drops the average rating from 4.3 to 2.6.</p>
    </div>
  </div>`;

  const verdicts = {
    v1: `<b>Too good to be true.</b> Train AUC 0.99 against 0.56 in cross-validation, a gap of 0.43. <span class="mono">recency_days</span> was defining the churn label and feeding the model at the same time.`,
    v2: `<b>Rebuilt on first-order signals only.</b> The gap shrinks to 0.11, CV is stable at 0.760 ± 0.009, and the held-out test set scores 0.777.`,
  };
  const set = (v) => {
    host.querySelectorAll('[data-v^="v"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    const m = d[v];
    for (const k of ['train', 'cv', 'test']) {
      const bar = host.querySelector(`[data-b="${k}"]`);
      const num = host.querySelector(`[data-n="${k}"]`);
      const val = m[k];
      const n = val ? clamp((val - 0.5) / 0.5) : 0;
      bar.style.setProperty('--v', n);
      bar.style.setProperty('--heat', heat(n));
      num.textContent = val ? val.toFixed(3) : 'n/a';
    }
    host.querySelector('[data-verdict]').innerHTML = verdicts[v];
  };
  host.querySelectorAll('button[data-v]').forEach((b) => b.addEventListener('click', () => set(b.dataset.v)));
  set('v1');
  onVisible(host, () => host.querySelectorAll('.hbars i').forEach((i) => i.style.setProperty('--v', i.dataset.v)));
}

/* ---------------- Price engine: regex feature extraction ---------------- */
const RX = {
  pack: [/\b(?:pack|set|case|box|bundle)\s+of\s+(\d+)\b/i, /\b(\d+)\s*-?\s*(?:pack|pk)\b/i, /\((\d+)\s*-?\s*pack\)/i],
  qty: /\b(\d+(?:\.\d+)?)\s*(fl\.?\s*oz|oz|ounces?|lbs?|pounds?|kg|grams?|g|ml|litres?|liters?|l|count|ct)\b/i,
  premium: /\b(organic|gourmet|natural|premium|artisan|handmade|luxury)\b/gi,
};

export function extractFeatures(text) {
  const marks = [];
  let pack = null;
  for (const r of RX.pack) {
    const m = r.exec(text);
    if (m) {
      pack = +m[1];
      marks.push({ s: m.index, e: m.index + m[0].length, f: 0.95 });
      break;
    }
  }
  let value = null;
  let unit = null;
  const q = RX.qty.exec(text);
  if (q) {
    value = +q[1];
    unit = q[2].toLowerCase().replace(/\s+/g, ' ');
    const overlaps = marks.some((m) => q.index < m.e && q.index + q[0].length > m.s);
    if (!overlaps) marks.push({ s: q.index, e: q.index + q[0].length, f: 0.6 });
  }
  const prem = [];
  let p;
  RX.premium.lastIndex = 0;
  while ((p = RX.premium.exec(text))) {
    prem.push(p[1].toLowerCase());
    const overlaps = marks.some((m) => p.index < m.e && p.index + p[0].length > m.s);
    if (!overlaps) marks.push({ s: p.index, e: p.index + p[0].length, f: 0.3 });
  }
  marks.sort((a, b) => a.s - b.s);
  return { pack, value, unit, premium: prem, length: text.length, marks };
}

export function mountPricing(host) {
  const d = specimens.pricing;
  const maxArena = 75;
  host.innerHTML = `
  <div class="sp">
    <div class="sp__main">
      <h4>Try the feature extractor</h4>
      <p class="sp__note">The same kind of regex rules the model uses. Type any product title.</p>
      <label class="sr-only" for="priceInput">Product title</label>
      <input class="field-input" id="priceInput" style="margin-top:16px" value="${esc(d.examples[0])}" maxlength="140" autocomplete="off">
      <div class="price__examples">${d.examples.map((e, i) => `<button class="chip" type="button" data-ex="${i}">${esc(e)}</button>`).join('')}</div>
      <div class="price__hl" data-hl aria-live="polite"></div>
      <dl class="price__feats" data-feats></dl>
    </div>
    <div class="sp__side">
      <h4>Share of price variance explained</h4>
      <ul class="hbars">
        ${d.importance.map(([k, v]) => `<li><span class="k mono">${esc(k)}</span><i style="--v:0;--heat:${heat(v / 35)}" data-v="${(v / 35).toFixed(3)}"></i><span class="v">${v}%</span></li>`).join('')}
      </ul>
      <h4 style="margin-top:28px">Model arena, SMAPE</h4>
      <p class="sp__note">Lower is better. Lightweight seven-feature setting.</p>
      <ul class="hbars">
        ${d.arena
          .map(([k, v]) => {
            const best = k === 'Ensemble';
            const n = v / maxArena;
            return `<li><span class="k">${esc(k)}</span><i style="--v:0;--heat:${best ? heat(1) : '#5b5b62'}" data-v="${n.toFixed(3)}"></i><span class="v">${v.toFixed(2)}%</span></li>`;
          })
          .join('')}
      </ul>
    </div>
  </div>`;

  const input = host.querySelector('#priceInput');
  const hl = host.querySelector('[data-hl]');
  const feats = host.querySelector('[data-feats]');
  const render = () => {
    const text = input.value;
    const f = extractFeatures(text);
    let html = '';
    let i = 0;
    for (const m of f.marks) {
      html += esc(text.slice(i, m.s));
      html += `<mark style="--heat:${heat(m.f)}">${esc(text.slice(m.s, m.e))}</mark>`;
      i = m.e;
    }
    html += esc(text.slice(i));
    hl.innerHTML = html || '<span style="color:var(--mute)">Type a product title above.</span>';
    const cell = (k, v) => `<div><dt>${k}</dt><dd class="${v === null || v === '' ? 'none' : ''}">${v === null || v === '' ? 'not found' : esc(v)}</dd></div>`;
    feats.innerHTML =
      cell('pack_quantity', f.pack) +
      cell('value', f.value) +
      cell('unit', f.unit) +
      cell('premium_keywords', f.premium.join(', ')) +
      cell('text_length', f.length);
  };
  input.addEventListener('input', render);
  host.querySelectorAll('[data-ex]').forEach((b) =>
    b.addEventListener('click', () => {
      input.value = d.examples[+b.dataset.ex];
      render();
    }),
  );
  render();
  onVisible(host, () => host.querySelectorAll('.hbars i').forEach((i) => i.style.setProperty('--v', i.dataset.v)));
}

/* ---------------- QUIZ'A: item response theory ---------------- */
export function mountIRT(host) {
  const items = [
    { name: 'Very easy', b: -2 },
    { name: 'Easy', b: -1 },
    { name: 'Medium', b: 0 },
    { name: 'Hard', b: 1 },
    { name: 'Very hard', b: 2 },
  ];
  const a = 1.5;
  const c = 0.2;
  const P = (th, b) => c + (1 - c) / (1 + Math.exp(-a * (th - b)));
  host.innerHTML = `
  <div class="sp">
    <div class="sp__main">
      <h4>Item characteristic curves (3PL)</h4>
      <p class="sp__note">Each curve is one question: the chance a learner of ability θ answers it correctly, with a 20% guessing floor.</p>
      <div class="irt__fig" data-fig><svg role="img" aria-label="Five logistic curves for questions of increasing difficulty"></svg></div>
      <div class="irt__ctrl">
        <label for="irtTheta"><span>Learner ability θ</span><span class="mono" data-th></span></label>
        <input type="range" id="irtTheta" min="-3" max="3" step="0.01" value="-0.6">
      </div>
    </div>
    <div class="sp__side">
      <h4>Be the learner</h4>
      <p class="sp__note">QUIZ’A asks the question whose difficulty is closest to your ability, then updates θ from your answer.</p>
      <div class="irt__next" data-next></div>
      <div class="irt__btns">
        <button class="btn btn--light" type="button" data-ans="1">Answer correctly</button>
        <button class="btn btn--ghost" type="button" data-ans="0">Answer wrong</button>
      </div>
      <p class="sp__note" style="margin-top:16px" data-hist></p>
    </div>
  </div>`;
  const svg = host.querySelector('svg');
  const fig = host.querySelector('[data-fig]');
  const slider = host.querySelector('#irtTheta');
  const thEl = host.querySelector('[data-th]');
  const nextEl = host.querySelector('[data-next]');
  const histEl = host.querySelector('[data-hist]');
  let theta = +slider.value;
  let answered = 0;
  const nearest = () => items.reduce((best, it) => (Math.abs(it.b - theta) < Math.abs(best.b - theta) ? it : best), items[0]);

  const draw = () => {
    const W = fig.clientWidth;
    const H = fig.clientHeight;
    const pad = { l: 34, r: 10, t: 10, b: 26 };
    const x = (t) => pad.l + ((t + 3) / 6) * (W - pad.l - pad.r);
    const y = (p) => pad.t + (1 - p) * (H - pad.t - pad.b);
    const nx = nearest();
    let s = '';
    for (const p of [0, 0.5, 1]) s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(p)}" y2="${y(p)}" stroke="rgba(255,255,255,.08)"/><text x="${pad.l - 8}" y="${y(p) + 4}" fill="#8e8e93" font-size="11" text-anchor="end">${p}</text>`;
    for (const t of [-3, -2, -1, 0, 1, 2, 3]) s += `<text x="${x(t)}" y="${H - 6}" fill="#8e8e93" font-size="11" text-anchor="middle">${t}</text>`;
    items.forEach((it, i) => {
      let dpath = '';
      for (let k = 0; k <= 80; k++) {
        const t = -3 + (k / 80) * 6;
        dpath += `${k ? 'L' : 'M'}${x(t).toFixed(1)},${y(P(t, it.b)).toFixed(1)}`;
      }
      const on = it === nx;
      s += `<path d="${dpath}" fill="none" stroke="${on ? heat(0.95) : heat(0.15 + i * 0.12)}" stroke-width="${on ? 3 : 1.4}" opacity="${on ? 1 : 0.55}"/>`;
    });
    const p = P(theta, nx.b);
    s += `<line x1="${x(theta)}" x2="${x(theta)}" y1="${pad.t}" y2="${H - pad.b}" stroke="#f5f5f7" stroke-dasharray="3 4"/>`;
    s += `<circle cx="${x(theta)}" cy="${y(p)}" r="6" fill="#f5f5f7"/>`;
    s += `<text x="${clamp(x(theta) + 10, pad.l, W - 90)}" y="${y(p) - 12}" fill="#f5f5f7" font-size="12">P = ${p.toFixed(2)}</text>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s;
    thEl.textContent = theta.toFixed(2);
    nextEl.innerHTML = `Next question: <b>${nx.name}</b> (difficulty ${nx.b}). Chance you get it right: <b>${Math.round(p * 100)}%</b>.`;
  };
  slider.addEventListener('input', () => {
    theta = +slider.value;
    draw();
  });
  host.querySelectorAll('[data-ans]').forEach((b) =>
    b.addEventListener('click', () => {
      const nx = nearest();
      const r = +b.dataset.ans;
      const p = P(theta, nx.b);
      theta = clamp(theta + 1.1 * (r - p), -3, 3);
      slider.value = theta;
      answered++;
      histEl.textContent = `${answered} answer${answered === 1 ? '' : 's'} so far. θ moves more when an answer surprises the model.`;
      draw();
    }),
  );
  new ResizeObserver(draw).observe(fig);
}

/* ---------------- CONTRA: grounded generation flow ---------------- */
export function mountContra(host) {
  const topics = ['Black holes', 'The Mughal Empire', 'Photosynthesis'];
  const cols = [
    { h: 'You type', nodes: [['topic', 'Topic', '']] },
    {
      h: 'Retrieve',
      nodes: [
        ['wiki', 'Wikipedia', 'facts and summary'],
        ['dbp', 'DBpedia', 'SPARQL entities'],
        ['news', 'Live news', 'GNews'],
      ],
    },
    {
      h: 'Generate',
      nodes: [
        ['llama', 'LLaMA on Groq', 'narrative'],
        ['sd', 'Stable Diffusion 3.5', 'artwork'],
        ['viz', 'Visualiser', 'timeline, concept map'],
        ['senti', 'Sentiment', 'reads the news'],
      ],
    },
    {
      h: 'You get',
      nodes: [
        ['story', 'A grounded story', ''],
        ['art', 'Artwork', ''],
        ['maps', 'Visual maps', ''],
        ['chat', 'A chat to question it', ''],
      ],
    },
  ];
  const edges = [
    ['topic', 'wiki'], ['topic', 'dbp'], ['topic', 'news'],
    ['wiki', 'llama'], ['dbp', 'llama'], ['news', 'llama'], ['wiki', 'sd'], ['dbp', 'viz'], ['news', 'senti'], ['wiki', 'viz'],
    ['llama', 'story'], ['sd', 'art'], ['viz', 'maps'], ['senti', 'story'], ['llama', 'chat'],
  ];
  host.innerHTML = `
  <div class="flow">
    <div class="flow__top">
      <div>
        <h4 style="font-size:15px;font-weight:600">How a request flows through CONTRA</h4>
        <p class="sp__note">Pick a topic and run it. Retrieval happens before any generation, which is what keeps the output grounded.</p>
      </div>
      <div class="flow__topics" role="group" aria-label="Topic">
        ${topics.map((t, i) => `<button class="chip" type="button" data-t="${i}" aria-pressed="${i === 0}">${esc(t)}</button>`).join('')}
        <button class="btn btn--light" type="button" data-run>Run</button>
      </div>
    </div>
    <div class="flow__heads" aria-hidden="true">${cols.map((c) => `<h5>${c.h}</h5>`).join('')}</div>
    <div class="flow__grid">
      <svg class="flow__wires" aria-hidden="true"></svg>
      ${cols
        .map(
          (c) => `<div class="flow__col" aria-label="${c.h}">${c.nodes
            .map(([id, name, sub]) => `<div class="node" data-n="${id}">${id === 'topic' ? `<span data-topic>${esc(topics[0])}</span>` : esc(name)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>`)
            .join('')}</div>`,
        )
        .join('')}
    </div>
    <p class="flow__status" data-status aria-live="polite">Ready.</p>
  </div>`;
  const grid = host.querySelector('.flow__grid');
  const svg = host.querySelector('.flow__wires');
  const status = host.querySelector('[data-status]');
  const node = (id) => host.querySelector(`[data-n="${id}"]`);
  let lit = new Set();

  const wires = () => {
    const g = grid.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${g.width} ${g.height}`);
    svg.innerHTML = edges
      .map(([a, b]) => {
        const ra = node(a).getBoundingClientRect();
        const rb = node(b).getBoundingClientRect();
        const x1 = ra.right - g.left;
        const y1 = ra.top + ra.height / 2 - g.top;
        const x2 = rb.left - g.left;
        const y2 = rb.top + rb.height / 2 - g.top;
        const mx = (x1 + x2) / 2;
        const on = lit.has(a) && lit.has(b);
        return `<path d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" fill="none" stroke="${on ? heat(0.85) : 'rgba(255,255,255,.12)'}" stroke-width="${on ? 1.8 : 1}"/>`;
      })
      .join('');
  };
  new ResizeObserver(wires).observe(grid);

  let topic = 0;
  host.querySelectorAll('[data-t]').forEach((b) =>
    b.addEventListener('click', () => {
      topic = +b.dataset.t;
      host.querySelectorAll('[data-t]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      host.querySelector('[data-topic]').textContent = topics[topic];
      reset();
    }),
  );
  const reset = () => {
    lit = new Set();
    host.querySelectorAll('.node').forEach((n) => n.classList.remove('is-lit'));
    status.textContent = 'Ready.';
    wires();
  };
  const steps = [
    [['topic'], 0.15, 'Topic received.'],
    [['wiki', 'dbp', 'news'], 0.45, 'Retrieving context from three sources…'],
    [['llama', 'sd', 'viz', 'senti'], 0.7, 'Generating from the retrieved context…'],
    [['story', 'art', 'maps', 'chat'], 0.95, 'Done. Every claim in the story traces back to a retrieved source.'],
  ];
  let running = false;
  host.querySelector('[data-run]').addEventListener('click', async () => {
    if (running) return;
    running = true;
    reset();
    const wait = (ms) => new Promise((r) => setTimeout(r, prefersReducedMotion() ? 0 : ms));
    for (const [ids, h, msg] of steps) {
      ids.forEach((id) => {
        lit.add(id);
        const n = node(id);
        n.style.setProperty('--heat', heat(h));
        n.classList.add('is-lit');
      });
      status.textContent = msg;
      wires();
      await wait(650);
    }
    running = false;
  });
  wires();
}

/* ---------------- Scrap to Savings ---------------- */
export function mountScrap(host) {
  const d = specimens.scrap;
  const total = d.defects.reduce((a, [, v]) => a + v, 0);
  const max = d.defects[0][1];
  host.innerHTML = `
  <div class="sp">
    <div class="sp__main">
      <h4>Which defects show up most</h4>
      <p class="sp__note">${total.toLocaleString('en-IN')} defective batches out of 5,000 logs, by recorded cause.</p>
      <ul class="hbars">
        ${d.defects
          .map(([k, v]) => `<li><span class="k">${esc(k)}</span><i style="--v:0;--heat:${heat(v / max)}" data-v="${(v / max).toFixed(3)}"></i><span class="v">${((v / total) * 100).toFixed(1)}%</span></li>`)
          .join('')}
      </ul>
    </div>
    <div class="sp__side">
      <h4>Where the scrap cost comes from</h4>
      <p class="sp__note">Scrap kilograms priced at market rates per material.</p>
      <div class="split" role="img" aria-label="Copper ${Math.round(d.copperShare * 100)} percent, board ${Math.round((1 - d.copperShare) * 100)} percent">
        <span style="width:${d.copperShare * 100}%;background:${heat(0.95)}">Copper ${Math.round(d.copperShare * 100)}%</span>
        <span style="width:${(1 - d.copperShare) * 100}%;background:${heat(0.35)}">Board</span>
      </div>
      <div class="mini-stats">
        <div><b>${d.meanScrap.copper}%</b><span>average copper scrap rate</span></div>
        <div><b>${d.meanScrap.board}%</b><span>average board scrap rate</span></div>
      </div>
      <p class="sp__note" style="margin-top:18px">Board wastes a larger share of what’s issued, but copper’s price makes it the costlier problem. That’s the kind of trade-off the dashboard puts in front of the director.</p>
    </div>
  </div>`;
  onVisible(host, () => host.querySelectorAll('.hbars i').forEach((i) => i.style.setProperty('--v', i.dataset.v)));
}
