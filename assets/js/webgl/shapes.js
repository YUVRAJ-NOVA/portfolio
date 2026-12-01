// Point sets the field morphs between. Every shape is normalised to width ≈ 1
// (cloud: radius 1) so the renderer can scale it to whatever layout anchor it follows.

export function rng(seed = 7) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussFactory(rand) {
  let spare = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    let v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    const m = Math.sqrt(-2 * Math.log(u));
    spare = m * Math.sin(2 * Math.PI * v);
    return m * Math.cos(2 * Math.PI * v);
  };
}

/** Rasterise text and sample N points from its pixels. Returns { pts, aspect }. */
export function nameShape(text, n, family, rand) {
  const W = 1600;
  const H = 640;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  let size = 420;
  const setFont = () => {
    ctx.font = `600 ${size}px ${family}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${-0.03 * size}px`;
  };
  setFont();
  const w = ctx.measureText(text).width;
  size = Math.floor(size * Math.min(1, (W * 0.94) / w));
  setFont();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2);
  const data = ctx.getImageData(0, 0, W, H).data;
  const cand = [];
  let minX = W;
  let maxX = 0;
  let minY = H;
  let maxY = 0;
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) {
      if (data[(y * W + x) * 4 + 3] > 140) {
        cand.push(x, y);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const pts = new Float32Array(n * 3);
  const bw = Math.max(1, maxX - minX);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const count = cand.length / 2;
  for (let i = 0; i < n; i++) {
    const j = Math.floor(rand() * count) * 2;
    const px = cand[j] + (rand() - 0.5) * 2.2;
    const py = cand[j + 1] + (rand() - 0.5) * 2.2;
    pts[i * 3] = (px - cx) / bw;
    pts[i * 3 + 1] = -(py - cy) / bw;
    pts[i * 3 + 2] = (rand() - 0.5) * 0.025;
  }
  return { pts, aspect: (maxY - minY) / bw };
}

/** A fuzzy planet with a tilted ring — the ambient "latent" object. Radius 1. */
export function cloudShape(n, rand, gauss) {
  const pts = new Float32Array(n * 3);
  const tilt = 0.38;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  for (let i = 0; i < n; i++) {
    let x;
    let y;
    let z;
    if (rand() < 0.68) {
      // shell
      const u = gauss();
      const v = gauss();
      const w = gauss();
      const l = Math.hypot(u, v, w) || 1;
      const r = 1 + gauss() * 0.05;
      x = (u / l) * r;
      y = (v / l) * r;
      z = (w / l) * r;
    } else {
      // ring
      const a = rand() * Math.PI * 2;
      const r = 1.35 + Math.pow(rand(), 1.6) * 0.65;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      y = gauss() * 0.015;
      const y2 = y * ct - z * st;
      z = y * st + z * ct;
      y = y2;
    }
    pts[i * 3] = x;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = z;
  }
  return pts;
}

/** Loss landscape with a momentum-descent trail (kind = 1). Width 1 in x and z. */
export function surfaceShape(n, rand, gauss) {
  const pts = new Float32Array(n * 3);
  const kind = new Float32Array(n);
  const h = (x, z) =>
    0.08 * Math.sin(9 * x) * Math.cos(7 * z) +
    0.05 * Math.sin(13 * x + 3 * z) -
    0.3 * Math.exp(-((x - 0.17) ** 2 + (z + 0.08) ** 2) / 0.02) -
    0.15 * Math.exp(-((x + 0.24) ** 2 + (z - 0.2) ** 2) / 0.012) +
    0.55 * (x * x + z * z);
  const H = 0.5; // height scale

  const trailN = Math.round(n * 0.035);
  const side = Math.floor(Math.sqrt(n - trailN));
  const gridN = side * side;
  let i = 0;
  for (let a = 0; a < side; a++) {
    for (let b = 0; b < side; b++) {
      const x = a / (side - 1) - 0.5 + (rand() - 0.5) * 0.002;
      const z = b / (side - 1) - 0.5 + (rand() - 0.5) * 0.002;
      pts[i * 3] = x;
      pts[i * 3 + 1] = h(x, z) * H;
      pts[i * 3 + 2] = z;
      i++;
    }
  }
  // momentum gradient descent from a far corner
  const path = [];
  let x = -0.42;
  let z = -0.38;
  let vx = 0;
  let vz = 0;
  const e = 1e-3;
  for (let s = 0; s < 520; s++) {
    const gx = (h(x + e, z) - h(x - e, z)) / (2 * e);
    const gz = (h(x, z + e) - h(x, z - e)) / (2 * e);
    vx = 0.9 * vx - 0.0016 * gx;
    vz = 0.9 * vz - 0.0016 * gz;
    x += vx;
    z += vz;
    path.push([x, z]);
  }
  const cum = [0];
  for (let s = 1; s < path.length; s++) cum.push(cum[s - 1] + Math.hypot(path[s][0] - path[s - 1][0], path[s][1] - path[s - 1][1]));
  const L = cum[cum.length - 1] || 1;
  const at = (u) => {
    const target = u * L;
    let lo = 0;
    while (lo < cum.length - 1 && cum[lo + 1] < target) lo++;
    return path[lo];
  };
  const rest = n - gridN;
  const pool = Math.floor(rest * 0.82);
  for (let k = 0; k < rest; k++) {
    const [px, pz] = k < pool ? at(k / Math.max(1, pool - 1)) : path[path.length - 1];
    const spread = k < pool ? 0.0035 : 0.012;
    const jx = px + gauss() * spread;
    const jz = pz + gauss() * spread;
    pts[i * 3] = jx;
    pts[i * 3 + 1] = h(jx, jz) * H + 0.012;
    pts[i * 3 + 2] = jz;
    kind[i] = 1;
    i++;
  }
  return { pts, kind };
}

/** Concentric limaçons — ORBITUNE's distance curve d(θ) = d0 (1.125 − 0.475 cos θ). */
export function ringShape(n, rand, gauss) {
  const pts = new Float32Array(n * 3);
  const scales = [0.28, 0.4, 0.53, 0.66, 0.8, 1];
  const total = scales.reduce((a, b) => a + b, 0);
  const coreN = Math.round(n * 0.05);
  let i = 0;
  for (; i < coreN; i++) {
    pts[i * 3] = gauss() * 0.018;
    pts[i * 3 + 1] = gauss() * 0.018;
    pts[i * 3 + 2] = gauss() * 0.018;
  }
  const norm = 1 / (2 * 0.703);
  scales.forEach((s, ri) => {
    const count = ri === scales.length - 1 ? n - i : Math.round(((n - coreN) * s) / total);
    const rx = (ri - 2.5) * 0.06;
    const rz = (ri % 2 ? 1 : -1) * 0.05 * ri;
    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    const cz = Math.cos(rz);
    const sz = Math.sin(rz);
    for (let k = 0; k < count && i < n; k++, i++) {
      const th = rand() * Math.PI * 2;
      const r = (s * (1.125 - 0.475 * Math.cos(th))) / 1.6;
      let x = r * Math.sin(th) + gauss() * 0.004;
      let y = gauss() * 0.004;
      let z = -r * Math.cos(th) + gauss() * 0.004;
      // tilt
      let y2 = y * cx - z * sx;
      z = y * sx + z * cx;
      y = y2;
      const x2 = x * cz - y * sz;
      y = x * sz + y * cz;
      x = x2;
      pts[i * 3] = x * norm;
      pts[i * 3 + 1] = y * norm;
      pts[i * 3 + 2] = z * norm;
    }
  });
  return pts;
}

/** A two-arm logarithmic spiral galaxy with a bright bulge. Radius 1, in the xz plane. */
export function galaxyShape(n, rand, gauss) {
  const pts = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = rand();
    let x;
    let y;
    let z;
    if (u < 0.2) {
      // bulge
      x = gauss() * 0.11;
      y = gauss() * 0.06;
      z = gauss() * 0.11;
    } else if (u < 0.9) {
      // arms
      const arm = rand() < 0.5 ? 0 : Math.PI;
      const r = 0.07 + 0.93 * Math.pow(rand(), 0.85);
      const th = arm + Math.log(r / 0.07) * 2.35 + gauss() * (0.16 + 0.1 * r);
      const sc = 0.025 + 0.05 * r;
      x = r * Math.cos(th) + gauss() * sc;
      z = r * Math.sin(th) + gauss() * sc;
      y = gauss() * 0.02;
    } else {
      // dust between the arms
      const r = Math.sqrt(rand()) * 1.05;
      const th = rand() * Math.PI * 2;
      x = r * Math.cos(th);
      z = r * Math.sin(th);
      y = gauss() * 0.03;
    }
    pts[i * 3] = x;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = z;
  }
  return pts;
}
