// ORBITUNE, recreated in the browser.
// A synthesised four-stem band orbits the listener through Web Audio PannerNodes (HRTF).
// v1/v2/v3 reproduce the three research versions; v3 uses the Dynamic Distance Variation
// equation d(θ) = d0 · (1.125 − 0.475 · cos θ).

import { heat, clamp, watchVisible, prefersReducedMotion, esc } from '../core/util.js?v=10';

const D0 = 2.4;
const STEMS = [
  { id: 'vocals', label: 'Vocals', off: 0, gain: 1 },
  { id: 'drums', label: 'Drums', off: Math.PI / 2, gain: 0.8 },
  { id: 'bass', label: 'Bass', off: Math.PI, gain: 0.78 },
  { id: 'keys', label: 'Keys', off: -Math.PI / 2, gain: 0.55 },
];
const VERSIONS = {
  v1: {
    name: 'v1 · Static pan',
    text: 'Rule-based stems panned left to right and fixed in place. Wide, but nothing moves around you.',
    model: 'equalpower',
    reverb: 0.1,
  },
  v2: {
    name: 'v2 · Constant orbit',
    text: 'The band revolves, with more reverb and positions from a dataset I built. At a fixed distance the vocals sit far away and blur.',
    model: 'HRTF',
    reverb: 0.42,
  },
  v3: {
    name: 'v3 · Dynamic distance',
    text: 'My equation pulls each source in as it passes in front of you and lets it fall back behind. The vocals stay present while the band keeps moving.',
    model: 'HRTF',
    reverb: 0.16,
  },
};
const V1 = { vocals: [0, -1.7], drums: [-2.7, -0.8], bass: [2.4, -0.9], keys: [-1.4, -1.5] };

const radius = (ver, th) => (ver === 'v3' ? D0 * (1.125 - 0.475 * Math.cos(th)) : D0 * 1.5);
const DMIN = D0 * 0.65;
const DMAX = D0 * 1.6;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const levelDb = (d) => 20 * Math.log10(1 / (1 + 1.2 * (Math.max(d, 1) - 1)));

/* ---------------- audio engine ---------------- */

const CHORDS = [
  { root: 45, notes: [57, 60, 64] },
  { root: 41, notes: [53, 57, 60] },
  { root: 48, notes: [55, 60, 64] },
  { root: 43, notes: [55, 59, 62] },
];
const MELODY = [
  [[0, 64, 4], [4, 60, 2], [6, 62, 2], [8, 64, 6], [14, 62, 2]],
  [[0, 60, 4], [4, 57, 4], [8, 60, 3], [11, 62, 1], [12, 60, 4]],
  [[0, 55, 2], [2, 57, 2], [4, 60, 4], [8, 64, 4], [12, 62, 4]],
  [[0, 62, 6], [6, 59, 2], [8, 55, 4], [12, 57, 4]],
];

class Engine {
  constructor() {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    this.out.connect(comp).connect(ctx.destination);

    this.rev = ctx.createConvolver();
    this.rev.buffer = this.#impulse(2.6, 2.4);
    this.rev.connect(this.out);

    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;

    this.stems = {};
    for (const s of STEMS) {
      const input = ctx.createGain();
      input.gain.value = s.gain;
      const air = ctx.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = 16000;
      air.Q.value = 0.5;
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      const pan = ctx.createPanner();
      pan.panningModel = 'HRTF';
      pan.distanceModel = 'inverse';
      pan.refDistance = 1;
      pan.rolloffFactor = 1.2;
      pan.maxDistance = 50;
      const send = ctx.createGain();
      send.gain.value = 0.16;
      input.connect(air);
      air.connect(an);
      air.connect(pan);
      pan.connect(this.out);
      air.connect(send);
      send.connect(this.rev);
      this.stems[s.id] = { input, air, an, pan, send, buf: new Uint8Array(an.fftSize) };
    }

    // a sung "aah": sawtooth through three vowel formants
    this.vocalIn = ctx.createGain();
    for (const [f, q, g] of [
      [730, 6, 1],
      [1090, 9, 0.7],
      [2440, 12, 0.35],
    ]) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      const gg = ctx.createGain();
      gg.gain.value = g * 2.4;
      this.vocalIn.connect(bp).connect(gg).connect(this.stems.vocals.input);
    }
    const body = ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.value = 900;
    const bg = ctx.createGain();
    bg.gain.value = 0.22;
    this.vocalIn.connect(body).connect(bg).connect(this.stems.vocals.input);

    this.s16 = 60 / 92 / 4;
    this.step = 0;
    this.next = 0;
    this.timer = null;
  }

  #impulse(sec, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  async play() {
    await this.ctx.resume();
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(0.85, t, 0.25);
    this.next = t + 0.06;
    clearInterval(this.timer);
    this.timer = setInterval(() => this.#tick(), 25);
  }

  pause() {
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(0, t, 0.1);
    clearInterval(this.timer);
    this.timer = null;
    setTimeout(() => {
      if (!this.timer) this.ctx.suspend();
    }, 600);
  }

  setVersion(v) {
    const cfg = VERSIONS[v];
    for (const id in this.stems) {
      const s = this.stems[id];
      s.pan.panningModel = cfg.model;
      s.send.gain.setTargetAtTime(cfg.reverb, this.ctx.currentTime, 0.2);
    }
  }

  place(id, x, z, d) {
    const s = this.stems[id];
    const t = this.ctx.currentTime;
    const p = s.pan;
    if (p.positionX) {
      p.positionX.setTargetAtTime(x, t, 0.05);
      p.positionY.setTargetAtTime(0, t, 0.05);
      p.positionZ.setTargetAtTime(z, t, 0.05);
    } else {
      p.setPosition(x, 0, z);
    }
    // air absorption: highs fall away with distance
    s.air.frequency.setTargetAtTime(clamp(17000 / (1 + (d - 1) * 0.85), 2500, 17000), t, 0.08);
  }

  level(id) {
    const s = this.stems[id];
    s.an.getByteTimeDomainData(s.buf);
    let sum = 0;
    for (let i = 0; i < s.buf.length; i++) {
      const v = (s.buf[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / s.buf.length);
  }

  #tick() {
    while (this.next < this.ctx.currentTime + 0.12) {
      this.#playStep(this.step, this.next);
      this.next += this.s16;
      this.step = (this.step + 1) % 64;
    }
  }

  #playStep(step, t) {
    const bar = step >> 4;
    const s = step & 15;
    const ch = CHORDS[bar];
    if (s === 0 || s === 8 || s === 11) this.#kick(t, s === 11 ? 0.6 : 1);
    if (s === 4 || s === 12) this.#snare(t);
    if (s % 2 === 0) this.#hat(t, s % 4 === 2 ? 0.5 : 0.28);
    if ([0, 3, 6, 8, 11, 14].includes(s)) this.#bass(t, ch.root + (s === 14 ? 12 : 0), this.s16 * 1.8);
    if (s === 0) this.#pad(ch.notes, t, this.s16 * 16);
    for (const [st, note, len] of MELODY[bar]) if (st === s) this.#voice(t, note, len * this.s16);
  }

  #env(g, t, peak, attack, end, release) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, Math.max(t + attack, end));
    g.gain.exponentialRampToValueAtTime(0.0001, Math.max(t + attack, end) + release);
  }

  #kick(t, v) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    g.gain.setValueAtTime(0.95 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    o.connect(g).connect(this.stems.drums.input);
    o.start(t);
    o.stop(t + 0.36);
  }

  #snare(t) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    n.connect(hp).connect(g).connect(this.stems.drums.input);
    n.start(t, Math.random() * 0.5);
    n.stop(t + 0.2);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 185;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.25, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(g2).connect(this.stems.drums.input);
    o.start(t);
    o.stop(t + 0.1);
  }

  #hat(t, v) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(v * 0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    n.connect(hp).connect(g).connect(this.stems.drums.input);
    n.start(t, Math.random() * 0.5);
    n.stop(t + 0.06);
  }

  #bass(t, midi, dur) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = hz(midi);
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = hz(midi);
    const g2 = ctx.createGain();
    g2.gain.value = 0.12;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.Q.value = 2;
    const g = ctx.createGain();
    this.#env(g, t, 0.42, 0.012, t + dur * 0.7, 0.09);
    o.connect(lp);
    o2.connect(g2).connect(lp);
    lp.connect(g).connect(this.stems.bass.input);
    o.start(t);
    o2.start(t);
    o.stop(t + dur + 0.15);
    o2.stop(t + dur + 0.15);
  }

  #pad(notes, t, dur) {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    const g = ctx.createGain();
    this.#env(g, t, 0.07, 0.4, t + dur - 0.15, 0.55);
    lp.connect(g).connect(this.stems.keys.input);
    for (const m of notes) {
      for (const det of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = hz(m);
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.7);
      }
    }
  }

  #voice(t, midi, dur) {
    const ctx = this.ctx;
    const f = hz(midi);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 0.985, t);
    o.frequency.linearRampToValueAtTime(f, t + 0.06);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.3;
    const lg = ctx.createGain();
    lg.gain.value = f * 0.006;
    lfo.connect(lg).connect(o.frequency);
    const g = ctx.createGain();
    this.#env(g, t, 0.26, 0.05, t + dur - 0.05, 0.16);
    o.connect(g).connect(this.vocalIn);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.25);
    lfo.stop(t + dur + 0.25);
  }
}

/* ---------------- UI + visual ---------------- */

export function mountOrbit(host) {
  host.innerHTML = `
  <div class="orbit">
    <div class="orbit__stage">
      <canvas aria-label="Top-down view of four instruments orbiting a listener" role="img"></canvas>
      <button class="btn btn--light orbit__play" type="button" data-state="idle">Play with sound</button>
    </div>
    <div class="orbit__panel">
      <div class="orbit__ver">
        <div class="seg" role="group" aria-label="Research version">
          ${Object.entries(VERSIONS)
            .map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${k === 'v3'}">${esc(v.name.split(' · ')[0])}</button>`)
            .join('')}
        </div>
        <p data-text></p>
      </div>
      <div class="orbit__eq" data-eq>
        <span class="math">d(θ) = d<sub>0</sub> · (1.125 − 0.475 cos θ)</span>
        <small>Dynamic Distance Variation, derived for v3. θ is the angle from straight ahead.</small>
      </div>
      <dl class="orbit__read">
        <div><dt>Vocals angle</dt><dd data-r="th">0°</dd></div>
        <div><dt>Distance</dt><dd data-r="d">0.00 m</dd></div>
        <div><dt>Level</dt><dd data-r="db">0 dB</dd></div>
      </dl>
      <label class="orbit__speed">Orbit speed
        <input type="range" min="0" max="100" value="40" data-speed aria-label="Orbit speed">
      </label>
      <p class="orbit__hint">Best with headphones. Drag an instrument to move it. Synthesised stems recreate the idea in your browser; ORBITUNE itself separates real songs with HTDemucs.</p>
    </div>
  </div>`;

  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const playBtn = host.querySelector('.orbit__play');
  const textEl = host.querySelector('[data-text]');
  const eqEl = host.querySelector('[data-eq]');
  const R = {
    th: host.querySelector('[data-r="th"]'),
    d: host.querySelector('[data-r="d"]'),
    db: host.querySelector('[data-r="db"]'),
  };
  const speedEl = host.querySelector('[data-speed]');
  const reduced = prefersReducedMotion();

  let ver = 'v3';
  let engine = null;
  let playing = false;
  let visible = false;
  let phase = 0;
  let omega = 0.34;
  let W = 0;
  let H = 0;
  let pr = 1;
  let drag = null;
  let lastRead = 0;
  const offs = Object.fromEntries(STEMS.map((s) => [s.id, s.off]));
  const v1 = JSON.parse(JSON.stringify(V1));
  const levels = Object.fromEntries(STEMS.map((s) => [s.id, 0]));

  const setVersion = (v) => {
    ver = v;
    host.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    textEl.textContent = VERSIONS[v].text;
    eqEl.classList.toggle('is-dim', v !== 'v3');
    if (engine) engine.setVersion(v);
  };
  host.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => setVersion(b.dataset.v)));
  setVersion('v3');

  speedEl.addEventListener('input', () => (omega = (speedEl.value / 100) * 0.85));

  playBtn.addEventListener('click', async () => {
    try {
      if (!engine) {
        engine = new Engine();
        engine.setVersion(ver);
      }
      if (playing) {
        engine.pause();
        playing = false;
        playBtn.textContent = 'Play with sound';
        playBtn.dataset.state = 'idle';
      } else {
        await engine.play();
        playing = true;
        playBtn.textContent = 'Pause';
        playBtn.dataset.state = 'playing';
      }
    } catch (e) {
      playBtn.textContent = 'Audio unavailable here';
      playBtn.disabled = true;
    }
  });

  const resize = () => {
    pr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * pr);
    canvas.height = Math.round(H * pr);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const geo = () => {
    const cx = W / 2;
    const cy = H * (W < 520 ? 0.43 : 0.47);
    const ppm = (Math.min(W, H * 1.05) * (W < 520 ? 0.37 : 0.4)) / DMAX;
    return { cx, cy, ppm };
  };

  const positions = () =>
    STEMS.map((s) => {
      let x;
      let z;
      let th;
      let d;
      if (ver === 'v1') {
        [x, z] = v1[s.id];
        d = Math.hypot(x, z);
        th = Math.atan2(x, -z);
      } else {
        th = offs[s.id] + phase;
        d = radius(ver, th);
        x = d * Math.sin(th);
        z = -d * Math.cos(th);
      }
      return { ...s, x, z, th, d };
    });

  // dragging instruments
  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  };
  canvas.addEventListener('pointerdown', (e) => {
    const { px, py } = toLocal(e);
    const { cx, cy, ppm } = geo();
    let best = null;
    let bd = 34;
    for (const p of positions()) {
      const sx = cx + p.x * ppm;
      const sy = cy + p.z * ppm;
      const dd = Math.hypot(sx - px, sy - py);
      if (dd < bd) {
        bd = dd;
        best = p.id;
      }
    }
    if (best) {
      drag = best;
      canvas.setPointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const { px, py } = toLocal(e);
    const { cx, cy, ppm } = geo();
    if (!drag) {
      canvas.style.cursor = positions().some((p) => Math.hypot(cx + p.x * ppm - px, cy + p.z * ppm - py) < 34) ? 'grab' : 'default';
      return;
    }
    const dx = (px - cx) / ppm;
    const dz = (py - cy) / ppm;
    if (ver === 'v1') {
      const r = Math.min(Math.hypot(dx, dz), DMAX);
      const a = Math.atan2(dx, dz);
      v1[drag] = [Math.sin(a) * Math.max(r, 0.6), Math.cos(a) * Math.max(r, 0.6)];
    } else {
      const ang = Math.atan2(dx, -dz);
      offs[drag] = ang - phase;
    }
  });
  const endDrag = () => (drag = null);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const draw = (now) => {
    const { cx, cy, ppm } = geo();
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // metre rings
    ctx.lineWidth = 1;
    for (let m = 1; m <= 4; m++) {
      ctx.beginPath();
      ctx.arc(cx, cy, m * ppm, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.font = '500 11px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'left';
    for (let m = 1; m <= 4; m++) ctx.fillText(`${m} m`, cx + m * ppm * 0.707 + 4, cy + m * ppm * 0.707 + 12);

    // orbit path
    ctx.beginPath();
    if (ver === 'v1') {
      ctx.moveTo(cx - DMAX * ppm, cy - 1.2 * ppm);
      ctx.lineTo(cx + DMAX * ppm, cy - 1.2 * ppm);
    } else {
      for (let i = 0; i <= 200; i++) {
        const th = (i / 200) * Math.PI * 2;
        const d = radius(ver, th);
        const x = cx + d * Math.sin(th) * ppm;
        const y = cy - d * Math.cos(th) * ppm;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
    }
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.stroke();
    ctx.setLineDash([]);

    const ps = positions();
    // lines to listener
    for (const p of ps) {
      const n = 1 - clamp((p.d - DMIN) / (DMAX - DMIN));
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + p.x * ppm, cy + p.z * ppm);
      ctx.strokeStyle = heat(n);
      ctx.globalAlpha = 0.25 + 0.35 * n;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // listener head, facing up (front)
    ctx.fillStyle = '#f5f5f7';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 22);
    ctx.lineTo(cx - 6, cy - 12);
    ctx.lineTo(cx + 6, cy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 18, cy - 5, 5, 10);
    ctx.fillRect(cx + 13, cy - 5, 5, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.textAlign = 'center';
    ctx.fillText('You', cx, cy + 30);

    // stems
    for (const p of ps) {
      const n = 1 - clamp((p.d - DMIN) / (DMAX - DMIN));
      const lv = playing && engine ? engine.level(p.id) : 0.05 + 0.04 * Math.sin(now / 300 + p.off * 3);
      levels[p.id] += (lv - levels[p.id]) * 0.3;
      const x = cx + p.x * ppm;
      const y = cy + p.z * ppm;
      const r = 9 + Math.min(26, levels[p.id] * 70);
      const col = heat(n);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5f5f7';
      ctx.font = '600 13px Manrope, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.label, x, y - 18);
      if (engine && playing) engine.place(p.id, p.x, p.z, p.d);
    }

    if (now - lastRead > 120) {
      lastRead = now;
      const v = ps[0];
      let deg = ((v.th * 180) / Math.PI) % 360;
      if (deg > 180) deg -= 360;
      if (deg < -180) deg += 360;
      R.th.textContent = `${Math.round(deg)}°`;
      R.d.textContent = `${v.d.toFixed(2)} m`;
      R.db.textContent = `${levelDb(v.d).toFixed(1)} dB`;
    }
  };

  let last = performance.now();
  let raf = 0;
  const loop = (now) => {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduced || playing) phase += omega * dt;
    draw(now);
    raf = requestAnimationFrame(loop);
  };

  // visible = on screen and not covered by the next card in the deck
  let onScreen = false;
  let buried = !!host.closest('.card')?.classList.contains('is-buried');
  const setVisible = () => {
    const v = onScreen && !buried;
    visible = v;
    if (v && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    if (!v && playing && engine) {
      engine.pause();
      playing = false;
      playBtn.textContent = 'Resume';
      playBtn.dataset.state = 'idle';
    }
  };
  watchVisible(host, (v) => {
    onScreen = v;
    setVisible();
  });
  host.closest('.card')?.addEventListener('stack:buried', (e) => {
    buried = !!e.detail;
    setVisible();
  });

  return { play: () => playBtn.click() };
}
