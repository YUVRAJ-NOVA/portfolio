import { VERT, FRAG } from './shaders.js?v=10';
import { rng, gaussFactory, nameShape, cloudShape, surfaceShape, ringShape, galaxyShape } from './shapes.js?v=10';

const SHAPES = ['name', 'cloud', 'surface', 'rings', 'galaxy'];
const SIZES = [2.6, 2.5, 2.2, 2.0, 2.3];
const FOV = (38 * Math.PI) / 180;
const CAM_Z = 5;

/* ---------- tiny matrix helpers (column-major) ---------- */
function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  const nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function rot3(pitch, yaw) {
  // Rx(pitch) * Ry(yaw), column-major
  const cx = Math.cos(pitch);
  const sx = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return new Float32Array([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
}
function view4(pitch, yaw, cx = 0, cy = 0, cz = CAM_Z) {
  const r = rot3(pitch, yaw);
  return new Float32Array([r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, -cx, -cy, -cz, 1]);
}
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class LatentField {
  constructor(canvas, { count = 16000, reducedMotion = false, autoDenoise = true, onNoise = () => {} } = {}) {
    this.canvas = canvas;
    this.count = count;
    this.reduced = reducedMotion;
    this.onNoise = onNoise;
    this.w = [1, 0, 0, 0, 0];
    this.wt = [1, 0, 0, 0, 0];
    this.alpha = 1;
    this.alphaT = 1;
    this.noise = reducedMotion ? 0 : 1;
    this.shift = 0;
    this.anim = null;
    this.anchors = {};
    this.mouse = { x: 0, y: 0, tx: 0, ty: 0, f: 0, ft: 0, px: -1, py: -1, last: 0 };
    this.par = { x: 0, y: 0 };
    this.time = 0;
    this.running = false;
    this.autoDenoise = autoDenoise;
    this.fx = null; // set by the intro: { alpha, noise, spreadMul, swirlSpeed, collapse, heatAdd, camZ }
    this.swirl = 0;
    this.dive = 0; // 0..1, scroll fly-through of the name
    this.pending = null;
  }

  async init(text = 'Yuvraj') {
    const gl = this.canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    this.gl = gl;
    const prog = this.#program(VERT, FRAG);
    if (!prog) return false;
    this.prog = prog;
    this.u = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      this.u[info.name] = gl.getUniformLocation(prog, info.name);
    }

    try {
      // the name is drawn in the display face; give the web font a moment to arrive
      await Promise.race([document.fonts.load('600 200px Unbounded'), new Promise((r) => setTimeout(r, 3500))]);
    } catch (e) {
      /* fall back to system font */
    }
    this.#build(text);
    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });
    window.addEventListener('pointermove', (e) => this.#pointer(e), { passive: true });
    window.addEventListener('pointerdown', (e) => this.#pointer(e), { passive: true });
    document.addEventListener('pointerleave', () => (this.mouse.ft = 0));
    if (!this.reduced && this.autoDenoise) this.denoise(3.4);
    return true;
  }

  #program(vs, fs) {
    const gl = this.gl;
    const mk = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn(gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const v = mk(gl.VERTEX_SHADER, vs);
    const f = mk(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    const p = gl.createProgram();
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn(gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }

  #build(text) {
    const gl = this.gl;
    const N = this.count;
    const rand = rng(1907);
    const gauss = gaussFactory(rand);
    const name = nameShape(text, N, 'Unbounded, Manrope, system-ui, sans-serif', rand);
    this.nameAspect = name.aspect;
    const cloud = cloudShape(N, rand, gauss);
    const surf = surfaceShape(N, rand, gauss);
    const rings = ringShape(N, rand, gauss);
    const gal = galaxyShape(N, rand, gauss);

    const STRIDE = 20;
    const buf = new Float32Array(N * STRIDE);
    for (let i = 0; i < N; i++) {
      const o = i * STRIDE;
      buf.set(name.pts.subarray(i * 3, i * 3 + 3), o);
      buf.set(cloud.subarray(i * 3, i * 3 + 3), o + 3);
      buf.set(surf.pts.subarray(i * 3, i * 3 + 3), o + 6);
      buf.set(rings.subarray(i * 3, i * 3 + 3), o + 9);
      buf[o + 12] = gauss();
      buf[o + 13] = gauss();
      buf[o + 14] = gauss();
      buf[o + 15] = rand();
      buf[o + 16] = surf.kind[i];
      buf.set(gal.subarray(i * 3, i * 3 + 3), o + 17);
    }
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    const B = 4;
    for (let a = 0; a < 5; a++) {
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 3, gl.FLOAT, false, STRIDE * B, a * 3 * B);
    }
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 2, gl.FLOAT, false, STRIDE * B, 15 * B);
    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 3, gl.FLOAT, false, STRIDE * B, 17 * B);
    gl.bindVertexArray(null);
  }

  resize() {
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    const W = this.canvas.clientWidth || window.innerWidth;
    const H = this.canvas.clientHeight || window.innerHeight;
    this.W = W;
    this.H = H;
    this.pr = pr;
    this.canvas.width = Math.round(W * pr);
    this.canvas.height = Math.round(H * pr);
    this.visH = 2 * CAM_Z * Math.tan(FOV / 2);
    this.visW = this.visH * (W / H);
    this.k = this.visH / H; // world units per CSS pixel at z = 0
    this.proj = perspective(FOV, W / H, 0.1, 60);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  #pointer(e) {
    const m = this.mouse;
    m.px = e.clientX;
    m.py = e.clientY;
    m.tx = (e.clientX - this.W / 2) * this.k;
    m.ty = -(e.clientY - this.H / 2) * this.k;
    m.ft = 1;
    m.last = performance.now();
    this.par.x = e.clientX / this.W - 0.5;
    this.par.y = e.clientY / this.H - 0.5;
  }

  /** Anchor elements whose on-screen rect a shape should occupy. */
  setAnchors(map) {
    this.anchors = map;
  }

  setStage(shape, alpha = 1) {
    if (this.fx) {
      this.pending = [shape, alpha];
      return;
    }
    const i = Math.max(0, SHAPES.indexOf(shape));
    this.wt = SHAPES.map((_, j) => (j === i ? 1 : 0));
    this.alphaT = alpha;
  }

  /** Jump to a shape with no morph (used behind the intro's flash). */
  snapStage(shape) {
    const i = Math.max(0, SHAPES.indexOf(shape));
    this.wt = SHAPES.map((_, j) => (j === i ? 1 : 0));
    this.w = this.wt.slice();
  }

  /** Hand control to the intro. */
  beginFx(fx) {
    this.fx = fx;
    this.anim = null;
  }

  /** Return control to the page; apply the stage the page asked for meanwhile. */
  endFx() {
    this.fx = null;
    this.swirl = 0;
    if (this.pending) {
      const [s, a] = this.pending;
      this.pending = null;
      const i = Math.max(0, SHAPES.indexOf(s));
      this.wt = SHAPES.map((_, j) => (j === i ? 1 : 0));
      this.alphaT = a;
    }
  }

  setDive(p) {
    this.dive = p;
  }

  /** Run the reverse process from the current noise level down to zero. */
  denoise(dur = 2.6) {
    this.anim = { kind: 'down', from: this.noise, t: 0, dur };
  }

  /** Add noise back, then sample again with a new seed. */
  resample() {
    if (this.reduced) return;
    this.shift += 1.7;
    this.anim = { kind: 'up', from: this.noise, t: 0, dur: 0.45 };
  }

  #rect(el) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      x: (r.left + r.width / 2 - this.W / 2) * this.k,
      y: -(r.top + r.height / 2 - this.H / 2) * this.k,
      w: r.width * this.k,
      h: r.height * this.k,
    };
  }

  start() {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.#frame(dt, now);
    };
    requestAnimationFrame(loop);
  }

  #frame(dt, now) {
    const gl = this.gl;
    this.time += this.reduced ? 0 : dt;

    // diffusion schedule
    if (this.anim) {
      const a = this.anim;
      a.t += dt;
      const u = Math.min(1, a.t / a.dur);
      if (a.kind === 'down') this.noise = a.from * Math.pow(1 - easeInOut(u), 1.4);
      else this.noise = a.from + (0.9 - a.from) * easeInOut(u);
      if (u >= 1) this.anim = a.kind === 'up' ? { kind: 'down', from: this.noise, t: 0, dur: 2.6 } : null;
      this.onNoise(this.noise);
    }

    for (let i = 0; i < SHAPES.length; i++) this.w[i] = damp(this.w[i], this.wt[i], 2.4, dt);
    this.alpha = damp(this.alpha, this.alphaT, 2.4, dt);
    const fx = this.fx;
    if (fx) {
      if (fx.swirlSpeed) this.swirl += fx.swirlSpeed * dt;
      else this.swirl = damp(this.swirl, 0, 8, dt);
      if (fx.noise != null) this.noise = fx.noise;
    }

    const m = this.mouse;
    if (now - m.last > 1600) m.ft = 0;
    m.x = damp(m.x, m.tx, 10, dt);
    m.y = damp(m.y, m.ty, 10, dt);
    m.f = damp(m.f, m.ft, 4, dt);

    // anchors → centres and scales
    const A = this.anchors;
    const nr = this.#rect(A.name);
    const sr = this.#rect(A.surface);
    const rr = this.#rect(A.rings);
    const c0 = nr ? [nr.x, nr.y, 0] : [0, this.visH * 0.15, 0];
    const s0 = nr ? Math.min(nr.w, nr.h / (this.nameAspect || 0.34)) : this.visW * 0.6;
    const c1 = [0, 0, 0];
    const s1 = Math.min(this.visW, this.visH) * 0.36;
    const c2 = sr ? [sr.x, sr.y, 0] : [0, 0, 0];
    const s2 = sr ? Math.min(sr.w * 0.86, sr.h * 1.25) : this.visW * 0.5;
    const c3 = rr ? [rr.x, rr.y, 0] : [0, 0, 0];
    const s3 = rr ? Math.min(rr.w * 0.62, rr.h * 1.15) : this.visW * 0.5;

    const t = this.time;
    const rc = rot3(0.32, t * 0.06);
    const rs = rot3(0.62, -0.5 + Math.sin(t * 0.12) * 0.35);
    const rrm = rot3(0.5, t * 0.1);
    const rg = rot3(1.02, this.time * 0.22);
    const sg = Math.min(this.visW, this.visH) * 0.5;
    // camera: the intro drives it directly; otherwise the scroll dive flies it through the name
    let camX = 0;
    let camY = 0;
    let camZ = CAM_Z;
    let depth = 0;
    if (fx) {
      camZ = fx.camZ ?? CAM_Z;
    } else if (this.dive > 0) {
      const d = this.dive * this.w[0];
      const e = d * d * (3 - 2 * d);
      camX = c0[0] * e * 0.92;
      camY = c0[1] * e * 0.92;
      camZ = CAM_Z - e * 6.6;
      depth = smooth(0.08, 0.7, d) * s0 * 0.8;
    }
    const view = view4(this.par.y * 0.06, this.par.x * 0.1, camX, camY, camZ);

    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.prog);
    const u = this.u;
    gl.uniformMatrix4fv(u.uProj, false, this.proj);
    gl.uniformMatrix4fv(u.uView, false, view);
    gl.uniform4f(u.uW, this.w[0], this.w[1], this.w[2], this.w[3]);
    gl.uniform1f(u.uWg, this.w[4]);
    gl.uniform1f(u.uSg, sg);
    gl.uniformMatrix3fv(u.uRg, false, rg);
    gl.uniform4f(u.uS, s0, s1, s2, s3);
    gl.uniform3fv(u.uC0, c0);
    gl.uniform3fv(u.uC1, c1);
    gl.uniform3fv(u.uC2, c2);
    gl.uniform3fv(u.uC3, c3);
    gl.uniformMatrix3fv(u.uRc, false, rc);
    gl.uniformMatrix3fv(u.uRs, false, rs);
    gl.uniformMatrix3fv(u.uRr, false, rrm);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uNoise, this.noise);
    gl.uniform1f(u.uSpread, this.visH * 0.55 * (fx?.spreadMul ?? 1));
    gl.uniform1f(u.uSwirl, this.swirl);
    gl.uniform1f(u.uCollapse, fx?.collapse ?? 0);
    gl.uniform2f(u.uCC, 0, 0);
    gl.uniform1f(u.uHeatAdd, fx?.heatAdd ?? 0);
    gl.uniform1f(u.uDepth, depth);
    gl.uniform1f(u.uShift, this.shift);
    gl.uniform2f(u.uMouse, m.x, m.y);
    gl.uniform1f(u.uMouseF, m.f);
    gl.uniform1f(u.uMouseR, this.k * 95);
    gl.uniform1f(u.uPR, this.pr);
    gl.uniform1f(u.uSize, SIZES.reduce((acc, s, i) => acc + s * this.w[i], 0));
    gl.uniform1f(u.uAlpha, fx ? fx.alpha ?? 1 : this.alpha);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.bindVertexArray(null);
  }
}
