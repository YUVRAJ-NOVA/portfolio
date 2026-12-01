// Opening sequence (~9 s) with its own score.
// One continuous shot in the particle field:
//   noise fills the frame → it winds into a galaxy as it "learns" → implodes to a point
//   → flash → the name is sampled out of the blast by reverse diffusion.
// The film starts by itself on every load. Browsers only let sound start after a click,
// tap or key press (unless the visitor has allowed the site to play sound), so the music
// starts at load where that's allowed, otherwise on the first click, tap or key press,
// joining the film at that moment. The audio clock then drives the picture.

import { $ } from '../core/util.js?v=10';

const T = {
  cap1: [0.9, 2.9],
  cap2: [3.25, 5.05],
  collapse: [5.1, 6.2],
  flash: 6.25,
  reveal: 7.55,
  total: 8.9,
};
const CAPTIONS = ['Every model begins as noise.', 'Then it learns what matters.'];
const GATE_ALPHA = 0.3;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeIn = (t) => Math.pow(clamp01(t), 2.4);

/* =====================================================================
   SCORE — drone, air, riser, impact and chimes, cued by the picture.
   Plays for everyone once the opening click has unlocked audio.
   ===================================================================== */
export class Score {
  constructor(ctx) {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 3;
    // transparent safety limiter: only touches the very top of the impact so speakers never clip
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.001;
    lim.release.value = 0.15;
    this.master.connect(comp).connect(lim).connect(ctx.destination);
    this.verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 3.5);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.verb.buffer = ir;
    const vg = ctx.createGain();
    vg.gain.value = 0.55;
    this.verb.connect(vg).connect(this.master);
    const nl = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, nl, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < nl; i++) {
      // brown-ish noise: smoother, more cinematic than white
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      nd[i] = last * 3.2;
    }
    this.nodes = [];
    this.t0 = ctx.currentTime;
  }
  get now() {
    return this.ctx.currentTime;
  }
  #track(...n) {
    this.nodes.push(...n);
  }
  time() {
    return this.ctx.currentTime - this.t0;
  }
  /** Drone and air from intro time t (seconds). */
  start(t = 0) {
    const ctx = this.ctx;
    const now = this.now;
    this.t0 = now - t;
    if (t < T.reveal) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.16, now + 1.4);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      lp.Q.value = 1.2;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.12;
      const lg = ctx.createGain();
      lg.gain.value = 90;
      lfo.connect(lg).connect(lp.frequency);
      lfo.start(now);
      for (const f of [55, 55.35, 82.4]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.connect(lp);
        o.start(now);
        this.#track(o);
      }
      const sub = ctx.createOscillator();
      sub.frequency.value = 41.2;
      const sg = ctx.createGain();
      sg.gain.value = 0.5;
      sub.connect(sg).connect(g);
      sub.start(now);
      lp.connect(g).connect(this.master);
      this.drone = g;
      this.#track(lfo, sub);
    }
    if (t < T.collapse[0]) {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      n.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(320, now);
      bp.frequency.exponentialRampToValueAtTime(1400, now + Math.max(0.5, T.collapse[0] - t));
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.09, now + 1.2);
      g.gain.setTargetAtTime(0.0001, now + Math.max(0.5, T.collapse[1] - t), 0.25);
      n.connect(bp).connect(g).connect(this.master);
      n.start(now);
      this.#track(n);
    }
  }
  riser(dur, when = this.now) {
    const ctx = this.ctx;
    const now = when;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(260, now);
    hp.frequency.exponentialRampToValueAtTime(5200, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.5, now + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.08);
    n.connect(hp).connect(g).connect(this.master);
    n.start(now);
    n.stop(now + dur + 0.1);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, now);
    o.frequency.exponentialRampToValueAtTime(1300, now + dur);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.exponentialRampToValueAtTime(0.09, now + dur);
    og.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.06);
    o.connect(og).connect(this.master);
    o.start(now);
    o.stop(now + dur + 0.1);
  }
  impact(when = this.now) {
    const ctx = this.ctx;
    const now = when;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(72, now);
    o.frequency.exponentialRampToValueAtTime(30, now + 1.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(1, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    o.connect(g).connect(this.master);
    g.connect(this.verb);
    o.start(now);
    o.stop(now + 2.3);
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(200, now + 0.9);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.9, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    n.connect(lp).connect(ng).connect(this.master);
    ng.connect(this.verb);
    n.start(now);
    n.stop(now + 1.2);
    // shimmer as the name crystallises
    [880, 1318.5, 1760, 2637].forEach((f, i) => {
      const t0 = now + 0.22 + i * 0.26;
      const b = ctx.createOscillator();
      b.type = 'sine';
      b.frequency.value = f;
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t0);
      bg.gain.exponentialRampToValueAtTime(0.07, t0 + 0.02);
      bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.6);
      b.connect(bg).connect(this.master);
      bg.connect(this.verb);
      b.start(t0);
      b.stop(t0 + 2.7);
    });
    if (this.drone) this.drone.gain.setTargetAtTime(0.0001, now + 0.6, 0.9);
  }
  stop() {
    const now = this.now;
    this.master.gain.setTargetAtTime(0.0001, now, 0.5);
    setTimeout(() => {
      this.nodes.forEach((n) => {
        try {
          n.stop();
        } catch (e) {
          /* already stopped */
        }
      });
      try {
        this.master.disconnect();
      } catch (e) {
        /* already gone */
      }
    }, 2600);
  }
}

/* ---------------- grain texture ---------------- */
function grainURL() {
  const c = document.createElement('canvas');
  c.width = c.height = 180;
  const x = c.getContext('2d');
  const img = x.createImageData(180, 180);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

/* ---------------- the sequence ---------------- */
export function createIntro({ field, lenis, onDone = () => {} }) {
  const root = $('#intro');
  const cap = $('#introCap');
  const flash = $('#introFlash');
  const bar = $('#introProgress');
  const html = document.documentElement;
  if (!root) return { arm() {}, play() {}, playing: () => false };
  root.style.setProperty('--grain', `url(${grainURL()})`);

  let state = 'idle'; // idle | gate | running
  let t = 0;
  let raf = 0;
  let last = 0;
  let flashed = false;
  let revealed = false;
  let capState = [0, 0];
  let riserOn = false;
  let score = null;
  const fx = {};

  const setCaption = (text) => {
    cap.classList.remove('is-in', 'is-out');
    cap.innerHTML = text
      .split(' ')
      .map((w, i) => `<span style="--i:${i}">${w}</span>`)
      .join(' ');
    void cap.offsetWidth;
    cap.classList.add('is-in');
  };
  const captionOut = () => {
    cap.classList.add('is-out');
    cap.classList.remove('is-in');
  };

  const doFlash = () => {
    flashed = true;
    captionOut();
    fx.swirlSpeed = 0;
    field.snapStage('name');
    field.swirl = 0;
    fx.noise = null;
    field.noise = 0.95;
    field.denoise(2.5);
    flash.classList.remove('is-on');
    void flash.offsetWidth;
    flash.classList.add('is-on');
    score?.impact();
    clearTimeout(cueTimer);
    root.classList.remove('wants-sound', 'is-nudge');
  };

  const reveal = () => {
    revealed = true;
    root.classList.add('is-ending');
    html.classList.add('is-revealing');
    html.classList.remove('is-intro');
    setTimeout(() => html.classList.remove('is-revealing'), 2400);
  };

  const finish = () => {
    state = 'idle';
    cancelAnimationFrame(raf);
    field.endFx();
    root.hidden = true;
    root.classList.remove('is-ending', 'is-playing', 'is-running', 'wants-sound', 'has-sound', 'is-nudge');
    clearTimeout(cueTimer);
    cap.innerHTML = '';
    if (!revealed) reveal();
    stopListening();
    score?.stop();
    score = null;
    lenis?.start();
    html.style.overflow = '';
    onDone();
  };

  const step = (now) => {
    if (state !== 'running') return;
    raf = requestAnimationFrame(step);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // the music is the clock when it is running; otherwise frames are
    if (score && score.ctx.state === 'running') t = Math.max(0, score.time());
    else t += dt;

    if (!flashed) {
      fx.alpha = GATE_ALPHA + (1.35 - GATE_ALPHA) * smooth(0.1, 1.5, t) - 0.3 * smooth(3.2, 5.0, t);
      fx.camZ = 2.5 + 2.5 * easeOut((t - 0.1) / 4.8) - 0.6 * smooth(T.collapse[0], T.collapse[1], t);
      fx.noise = 1 - 0.97 * smooth(2.9, 5.1, t);
      fx.spreadMul = 1 - 0.2 * smooth(2.9, 5.0, t);
      fx.swirlSpeed = 0.25 + 1.1 * smooth(2.6, 3.8, t) - 1.0 * smooth(4.0, 5.0, t) + 3.6 * easeIn((t - T.collapse[0]) / 1.1);
      fx.collapse = easeIn((t - T.collapse[0]) / (T.collapse[1] - T.collapse[0]));
      fx.heatAdd = 0.75 * smooth(T.collapse[0] + 0.2, T.collapse[1], t);
      if (!riserOn && t >= T.collapse[0]) {
        riserOn = true;
        score?.riser(Math.max(0.3, T.flash - t));
      }
      if (t >= T.flash) doFlash();
    } else {
      fx.collapse = 1 - easeOut((t - T.flash) / 0.45);
      fx.heatAdd = 0.55 * (1 - clamp01((t - T.flash) / 0.9));
      fx.camZ = 4.4 + 0.6 * easeOut((t - T.flash) / 1.2);
      fx.alpha = 1;
      fx.swirlSpeed = 0;
      fx.spreadMul = 1.1;
    }

    if (!capState[0] && t >= T.cap1[0]) {
      capState[0] = 1;
      setCaption(CAPTIONS[0]);
    }
    if (capState[0] === 1 && t >= T.cap1[1]) {
      capState[0] = 2;
      captionOut();
    }
    if (!capState[1] && t >= T.cap2[0]) {
      capState[1] = 1;
      setCaption(CAPTIONS[1]);
    }
    if (capState[1] === 1 && t >= T.cap2[1]) {
      capState[1] = 2;
      captionOut();
    }

    bar.style.width = `${clamp01(t / T.total) * 100}%`;
    if (!revealed && t >= T.reveal) reveal();
    if (t >= T.total) finish();
  };

  /** Common setup: hide the page, lock scroll, put the field in its waiting state. */
  const stage = () => {
    t = 0;
    flashed = false;
    revealed = false;
    riserOn = false;
    capState = [0, 0];
    Object.assign(fx, { alpha: GATE_ALPHA, noise: 1, spreadMul: 1, swirlSpeed: 0.12, collapse: 0, heatAdd: 0, camZ: 2.5 });
    field.snapStage('galaxy');
    field.swirl = 0;
    field.beginFx(fx);
    root.hidden = false;
    root.classList.remove('is-ending', 'is-running');
    root.classList.add('is-playing');
    html.classList.add('is-intro');
    bar.style.width = '0%';
    lenis?.stop();
    html.style.overflow = 'hidden';
    window.scrollTo(0, 0);
  };

  /** Start the music if the browser allows it right now; it joins the film at time t. */
  const tryAudio = () => {
    if (score || state !== 'running' || flashed) return;
    let ctx = window.__introAudio;
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = window.__introAudio = new AC({ latencyHint: 'playback' });
      } catch (e) {
        return;
      }
    }
    const go = () => {
      if (score || state !== 'running' || flashed || ctx.state !== 'running') return;
      try {
        score = new Score(ctx);
        score.start(t);
        if (riserOn) score.riser(Math.max(0.3, T.flash - t));
        stopListening();
        clearTimeout(cueTimer);
        if (root.classList.contains('wants-sound')) root.classList.add('has-sound');
        root.classList.remove('wants-sound', 'is-nudge');
      } catch (e) {
        score = null;
      }
    };
    if (ctx.state === 'running') go();
    else ctx.resume?.().then(go, () => {});
  };
  // The first click, tap, swipe or key press anywhere lets the music in. Every event that
  // browsers count as an interaction is listened for; a wheel or trackpad scroll is not one
  // of them, so trying to scroll only makes the sound cue pulse.
  const onGesture = () => {
    window.__unlockAudio?.();
    tryAudio();
  };
  const GESTURES = ['pointerdown', 'pointerup', 'mousedown', 'touchend', 'click', 'keydown'];
  let cueTimer = 0;
  let nudgeTimer = 0;
  const onWheel = () => {
    if (!root.classList.contains('wants-sound')) return;
    root.classList.add('is-nudge');
    clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(() => root.classList.remove('is-nudge'), 900);
  };
  const listen = () => {
    GESTURES.forEach((g) => window.addEventListener(g, onGesture, { capture: true, passive: true }));
    window.addEventListener('wheel', onWheel, { passive: true });
  };
  const stopListening = () => {
    GESTURES.forEach((g) => window.removeEventListener(g, onGesture, { capture: true }));
    window.removeEventListener('wheel', onWheel);
  };

  const begin = () => {
    if (state === 'running') return;
    state = 'running';
    root.classList.add('is-running');
    root.classList.remove('wants-sound', 'has-sound', 'is-nudge');
    score = null;
    last = performance.now();
    raf = requestAnimationFrame(step);
    tryAudio();
    if (!score) {
      listen();
      // if the browser hasn't let the music in by itself within a beat, ask for a tap
      cueTimer = setTimeout(() => {
        if (!score && state === 'running' && !flashed) root.classList.add('wants-sound');
      }, 450);
    }
  };

  /** Every load: the film starts straight away. */
  function arm() {
    if (state !== 'idle') return;
    stage();
    begin();
  }

  /** Replay from a click (footer or ⌘K): that click already allows sound. */
  function play() {
    if (state !== 'idle') return;
    window.__unlockAudio?.();
    stage();
    begin();
  }

  return { arm, play, playing: () => state !== 'idle' };
}
