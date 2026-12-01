// Skills as a rotatable 3D embedding space, drawn on a 2D canvas.
// Hover → nearest neighbours; query box → similarity search over skill tags.

import { skills, clusters } from '../data/content.js?v=10';
import { $, esc, heat, clamp, prefersReducedMotion, watchVisible } from '../core/util.js?v=10';
import { rng, gaussFactory } from '../webgl/shapes.js?v=10';

const SYN = {
  churn: ['xgboost', 'customers', 'segmentation'],
  agent: ['agents', 'tools', 'llm', 'gemini'],
  dashboard: ['bi', 'power', 'tableau', 'streamlit', 'excel'],
  ml: ['ml', 'boosting', 'regression', 'classification'],
  genai: ['llm', 'diffusion', 'ai', 'generation'],
  llm: ['llm', 'language', 'rag', 'gemini', 'llama'],
  audio: ['audio', 'spatial', 'signal', 'binaural'],
  sql: ['sql', 'database', 'postgresql'],
  data: ['data', 'pipelines', 'pandas'],
  deep: ['deep', 'neural', 'pytorch', 'cnn'],
  vision: ['vision', 'image', 'cnn', 'diffusion'],
  pm: ['product', 'users', 'hci'],
  leadership: ['leadership', 'team', 'communication'],
};
const stem = (w) => w.replace(/(ing|es|s)$/, '');
const tokenize = (s) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9+]+/)
    .filter((w) => w.length > 1)
    .map(stem);

export function mountEmbedding(getLens) {
  const fig = $('#spaceFig');
  const canvas = fig?.querySelector('canvas');
  const side = $('#spaceSide');
  const input = $('#spaceQuery');
  const legend = $('#spaceLegend');
  if (!canvas) return { setLens() {} };
  const ctx = canvas.getContext('2d');

  const rand = rng(42);
  const gauss = gaussFactory(rand);
  // cluster centres on a fibonacci sphere
  const centres = clusters.map((c, i) => {
    const th = (i / clusters.length) * Math.PI * 2;
    return [Math.cos(th) * 1.45, (i % 2 ? 0.42 : -0.42), Math.sin(th) * 1.45];
  });
  const cIndex = Object.fromEntries(clusters.map((c, i) => [c.id, i]));
  const pts = skills.map(([name, cl, tags]) => {
    const c = centres[cIndex[cl]];
    return {
      name,
      cl,
      p: [c[0] + gauss() * 0.27, c[1] + gauss() * 0.27, c[2] + gauss() * 0.27],
      tok: new Set([...tokenize(name), ...tokenize(tags), stem(cl)]),
      s: [0, 0, 0, 1],
    };
  });

  let yaw = 0.4;
  let pitch = -0.25;
  let vy = 0;
  let auto = !prefersReducedMotion();
  let hover = -1;
  let focusCl = null;
  let scores = null;
  let lensCl = getLens();
  let W = 0;
  let H = 0;
  let pr = 1;
  let visible = false;
  let raf = 0;
  let dragging = false;
  let lx = 0;
  let ly = 0;

  legend.innerHTML = clusters.map((c) => `<button class="chip" type="button" data-cl="${c.id}" aria-pressed="false">${esc(c.name)}</button>`).join('');
  legend.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cl]');
    if (!b) return;
    focusCl = focusCl === b.dataset.cl ? null : b.dataset.cl;
    legend.querySelectorAll('[data-cl]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.cl === focusCl)));
    panel();
    kick();
  });

  const resize = () => {
    pr = Math.min(window.devicePixelRatio || 1, 2);
    W = fig.clientWidth;
    H = fig.clientHeight;
    canvas.width = Math.round(W * pr);
    canvas.height = Math.round(H * pr);
    kick();
  };
  new ResizeObserver(resize).observe(fig);

  const project = () => {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const scale = Math.min(W * 0.26, H * 0.36);
    const D = 4.2;
    for (const q of pts) {
      const [x, y, z] = q.p;
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y1 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const f = D / (D - z2);
      q.s = [W / 2 + x1 * f * scale, H / 2 - y1 * f * scale, z2, f];
    }
    return { cy, sy, cp, sp, scale, D };
  };

  const neighbours = (i, k = 4) =>
    pts
      .map((q, j) => [j, Math.hypot(q.p[0] - pts[i].p[0], q.p[1] - pts[i].p[1], q.p[2] - pts[i].p[2])])
      .filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, k)
      .map(([j, d]) => [j, Math.exp(-(d * d) / 0.9)]);

  function draw() {
    const g = project();
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const order = pts.map((_, i) => i).sort((a, b) => pts[a].s[2] - pts[b].s[2]);
    const lensSet = new Set(lensCl);

    // cluster names
    ctx.textAlign = 'center';
    centres.forEach((c, i) => {
      const x1 = c[0] * g.cy + c[2] * g.sy;
      const z1 = -c[0] * g.sy + c[2] * g.cy;
      const y1 = c[1] * g.cp - z1 * g.sp;
      const z2 = c[1] * g.sp + z1 * g.cp;
      const f = g.D / (g.D - z2);
      const on = focusCl ? clusters[i].id === focusCl : lensSet.has(clusters[i].id);
      ctx.font = `600 ${Math.round(12 + 4 * f)}px Manrope, system-ui, sans-serif`;
      ctx.fillStyle = on ? 'rgba(245,245,247,0.75)' : 'rgba(245,245,247,0.22)';
      const half = ctx.measureText(clusters[i].name).width / 2 + 10;
      const lx = clamp(W / 2 + x1 * f * g.scale, half, W - half);
      ctx.fillText(clusters[i].name, lx, Math.max(20, H / 2 - y1 * f * g.scale - 62 * f));
    });

    // neighbour lines
    const nb = hover >= 0 ? neighbours(hover) : [];
    for (const [j, sim] of nb) {
      ctx.beginPath();
      ctx.moveTo(pts[hover].s[0], pts[hover].s[1]);
      ctx.lineTo(pts[j].s[0], pts[j].s[1]);
      ctx.strokeStyle = heat(sim);
      ctx.lineWidth = 1 + sim * 2;
      ctx.stroke();
    }
    const nbSet = new Set(nb.map(([j]) => j));

    for (const i of order) {
      const q = pts[i];
      const [x, y, z, f] = q.s;
      const depth = clamp((z + 1.6) / 3.2);
      let col = '#f5f5f7';
      let alpha = 0.3 + 0.7 * depth;
      let r = 2.5 + 2.5 * f;
      let label = depth > 0.6;
      if (scores) {
        const sc = scores[i];
        if (sc > 0) {
          col = heat(sc);
          r += 3 * sc;
          label = true;
          alpha = 1;
        } else alpha *= 0.25;
      } else if (focusCl) {
        if (q.cl !== focusCl) alpha *= 0.15;
        else label = true;
      } else if (!lensSet.has(q.cl)) alpha *= 0.4;
      if (i === hover || nbSet.has(i)) {
        alpha = 1;
        label = true;
        if (i === hover) col = heat(1);
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (label) {
        ctx.font = `${i === hover ? 600 : 400} ${i === hover ? 14 : 12}px Manrope, system-ui, sans-serif`;
        ctx.textAlign = x > W - 140 ? 'right' : 'left';
        ctx.fillStyle = '#f5f5f7';
        ctx.globalAlpha = Math.min(1, alpha + 0.1);
        ctx.fillText(q.name, x + (x > W - 140 ? -r - 6 : r + 6), y + 4);
      }
      ctx.globalAlpha = 1;
    }
  }

  function loop() {
    raf = 0;
    if (!visible) return;
    if (auto && hover < 0 && !dragging) yaw += 0.0026;
    yaw += vy;
    vy *= 0.92;
    draw();
    if (auto || Math.abs(vy) > 1e-4 || dragging) raf = requestAnimationFrame(loop);
  }
  const kick = () => {
    if (!raf && visible) raf = requestAnimationFrame(loop);
  };

  // pointer
  fig.addEventListener('pointerdown', (e) => {
    dragging = true;
    lx = e.clientX;
    ly = e.clientY;
    fig.setPointerCapture(e.pointerId);
    kick();
  });
  fig.addEventListener('pointermove', (e) => {
    const r = fig.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    if (dragging) {
      vy = (e.clientX - lx) * 0.0006;
      yaw += (e.clientX - lx) * 0.006;
      pitch = clamp(pitch + (e.clientY - ly) * 0.004, -1.1, 1.1);
      lx = e.clientX;
      ly = e.clientY;
    }
    let best = -1;
    let bd = 20;
    pts.forEach((q, i) => {
      const d = Math.hypot(q.s[0] - mx, q.s[1] - my);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best !== hover) {
      hover = best;
      panel();
    }
    kick();
    if (!auto) draw();
  });
  const up = () => (dragging = false);
  fig.addEventListener('pointerup', up);
  fig.addEventListener('pointercancel', up);
  fig.addEventListener('pointerleave', () => {
    if (hover >= 0) {
      hover = -1;
      panel();
      kick();
      if (!auto) draw();
    }
  });

  // query
  const runQuery = () => {
    const q = input.value.trim();
    if (!q) {
      scores = null;
      panel();
      kick();
      if (!auto) draw();
      return;
    }
    let toks = tokenize(q);
    toks = toks.flatMap((t) => [t, ...(SYN[t] || []).map(stem)]);
    const raw = pts.map((p) => {
      let s = 0;
      for (const t of toks) {
        if (p.tok.has(t)) s += 1;
        else if (t.length > 3 && [...p.tok].some((x) => x.startsWith(t) || t.startsWith(x))) s += 0.5;
      }
      return s;
    });
    const max = Math.max(...raw);
    scores = max > 0 ? raw.map((s) => s / max) : raw.map(() => 0);
    panel();
    kick();
    if (!auto) draw();
  };
  input.addEventListener('input', runQuery);

  function panel() {
    if (scores) {
      const top = scores
        .map((s, i) => [i, s])
        .filter(([, s]) => s > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);
      side.innerHTML = top.length
        ? `<h4>Closest matches</h4><ol>${top
            .map(([i, s]) => `<li><span>${esc(pts[i].name)}</span><span>${s.toFixed(2)}</span><i style="--w:${s};--heat:${heat(s)}"></i></li>`)
            .join('')}</ol><p class="space__hint">Scores are tag overlap, normalised to the best match.</p>`
        : `<h4>No close match</h4><p>Nothing in the space is near “${esc(input.value)}”. Try a tool or a task, like “SQL” or “evaluation”.</p>`;
      return;
    }
    if (hover >= 0) {
      const q = pts[hover];
      const nb = neighbours(hover);
      side.innerHTML = `<h4>${esc(q.name)}</h4><p>${esc(clusters[cIndex[q.cl]].name)}</p><p class="space__hint" style="margin-top:14px">Nearest neighbours</p><ol style="margin-top:8px">${nb
        .map(([j, s]) => `<li><span>${esc(pts[j].name)}</span><span>${s.toFixed(2)}</span><i style="--w:${s};--heat:${heat(s)}"></i></li>`)
        .join('')}</ol>`;
      return;
    }
    const list = focusCl ? [focusCl] : lensCl;
    side.innerHTML = `<h4>${focusCl ? esc(clusters[cIndex[focusCl]].name) : 'Highlighted for this lens'}</h4><ol>${pts
      .filter((p) => list.includes(p.cl))
      .slice(0, 10)
      .map((p) => `<li><span>${esc(p.name)}</span><span></span></li>`)
      .join('')}</ol><p class="space__hint">${pts.length} skills in ${clusters.length} clusters. Drag to rotate.</p>`;
  }

  watchVisible(fig, (v) => {
    visible = v;
    if (v) {
      resize();
      kick();
    }
  });
  panel();
  return {
    setLens(cl) {
      lensCl = cl;
      panel();
      kick();
      if (!auto && visible) draw();
    },
  };
}
