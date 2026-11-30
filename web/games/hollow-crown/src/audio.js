// HOLLOW CROWN sound: a surround-aware mixer, procedural ambience and music, foley and voiced story events.
// Everything is generated in the browser except the voice clips (voices.js). No files needed.
//
// Directions are world azimuths in degrees, clockwise from the front of the scene (-z).
// Output is panned across the speakers of the chosen layout (stereo, 5.1 or 7.1), using
// constant-power panning between the two nearest speakers.
import { VOICES } from './voices.js';

const W = 8; // internal channel width; the destination keeps only what the layout uses
export const LAYOUTS = {
  stereo: { name: 'Stereo', n: 2, sp: [[0, 270, 'Left'], [1, 90, 'Right']] },
  '5.1': { name: '5.1 surround', n: 6, sp: [[0, 330, 'Front left'], [1, 30, 'Front right'], [2, 0, 'Centre'], [4, 250, 'Surround left'], [5, 110, 'Surround right']] },
  '7.1': { name: '7.1 surround', n: 8, sp: [[0, 330, 'Front left'], [1, 30, 'Front right'], [2, 0, 'Centre'], [6, 270, 'Side left'], [7, 90, 'Side right'], [4, 210, 'Back left'], [5, 150, 'Back right']] },
};
export function panGains(az, L, spread = 0) {
  const g = new Array(W).fill(0), sp = [...L.sp].sort((a, b) => a[1] - b[1]);
  az = ((az % 360) + 360) % 360;
  for (let i = 0; i < sp.length; i++) {
    const a = sp[i], b = sp[(i + 1) % sp.length];
    const span = (((b[1] - a[1]) % 360) + 360) % 360 || 360, d = (((az - a[1]) % 360) + 360) % 360;
    if (d <= span) { const t = d / span; g[a[0]] += Math.cos(t * Math.PI / 2); g[b[0]] += Math.sin(t * Math.PI / 2); break; }
  }
  if (spread) { const u = 1 / Math.sqrt(sp.length); sp.forEach(([c]) => { g[c] = (1 - spread) * g[c] + spread * u; }); }
  return g;
}
const LEVELS = [0, 0.35, 0.7, 1];
const BASE = { music: 0.6, amb: 1.25, fx: 2.8, voice: 0.8 };
const MASTER = 1.6; // louder overall; a soft limiter after the master stops it clipping

export function createAudio(opts = {}) {
  const listener = opts.listener || (() => 0); // degrees to subtract from world azimuths
  const onSub = opts.subtitle || (() => {});
  let ctx = null, master = null, muted = false, layoutKey = 'auto', layout = LAYOUTS.stereo, maxCh = 2;
  const settings = { layout: 'auto', turn: 0, levels: { music: 2, amb: 3, fx: 3, voice: 3 } };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('hollow-audio') || '{}')); } catch (e) { /* storage unavailable */ }
  const save = () => { try { localStorage.setItem('hollow-audio', JSON.stringify(settings)); } catch (e) { /* ignore */ } };
  const bus = {}, spatials = new Set(), places = {}, buffers = {}, noise = {};
  let focus = null;

  // ------------------------------------------------------------------ graph
  const wide = (n) => { n.channelCount = W; n.channelCountMode = 'explicit'; n.channelInterpretation = 'discrete'; return n; };
  function applyLayout() {
    if (!ctx) return;
    maxCh = ctx.destination.maxChannelCount || 2;
    const want = settings.layout === 'auto' ? (maxCh >= 8 ? '7.1' : maxCh >= 6 ? '5.1' : 'stereo') : settings.layout;
    layoutKey = LAYOUTS[want].n <= maxCh ? want : 'stereo';
    layout = LAYOUTS[layoutKey];
    try {
      ctx.destination.channelCount = layout.n;
      ctx.destination.channelCountMode = 'explicit';
      ctx.destination.channelInterpretation = 'discrete';
    } catch (e) { layoutKey = 'stereo'; layout = LAYOUTS.stereo; }
    spatials.forEach((h) => pan(h, false));
  }
  function applyLevels() {
    if (!ctx) return;
    for (const k of Object.keys(BASE)) bus[k].gain.setTargetAtTime(BASE[k] * LEVELS[settings.levels[k]], ctx.currentTime, 0.1);
    master.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.05);
  }
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = wide(ctx.createGain());
        // soft limiter: linear up to 0.6, then a gentle tanh knee that never passes 1.0
        const pre = wide(ctx.createGain()), clip = wide(ctx.createWaveShaper()), N = 2048, curve = new Float32Array(N);
        pre.gain.value = 0.5;
        for (let i = 0; i < N; i++) { const s2 = ((i / (N - 1)) * 2 - 1) * 2, a = Math.abs(s2); curve[i] = a < 0.6 ? s2 : Math.sign(s2) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); }
        clip.curve = curve; clip.oversample = '2x';
        master.connect(pre); pre.connect(clip); clip.connect(ctx.destination);
        for (const k of Object.keys(BASE)) { bus[k] = wide(ctx.createGain()); bus[k].connect(master); }
        applyLayout(); applyLevels(); makeNoise(); decodeVoices(); startAmbience();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const rel = (az) => az - listener() + settings.turn;
  function pan(h, smooth) {
    const g = panGains(h.az == null ? 0 : rel(h.az), layout, h.az == null ? 1 : h.spread);
    const t = ctx.currentTime;
    h.gs.forEach((n, c) => (smooth ? n.gain.setTargetAtTime(g[c], t, 0.05) : n.gain.setValueAtTime(g[c], t)));
  }
  // place a mono node at an azimuth (null = everywhere) on a bus; returns a handle that can move
  function place(node, busName, az, spread = 0) {
    const m = ctx.createChannelMerger(W), gs = [];
    for (let c = 0; c < W; c++) { const g = ctx.createGain(); g.gain.value = 0; node.connect(g); g.connect(m, 0, c); gs.push(g); }
    m.connect(bus[busName]);
    const h = { az, spread, gs, set(a) { h.az = a; pan(h, true); }, dispose() { try { node.disconnect(); m.disconnect(); } catch (e) { /* gone */ } spatials.delete(h); } };
    pan(h, false); spatials.add(h);
    return h;
  }
  const spot = (busName, az, spread = 0) => { const input = ctx.createGain(); return { input, h: place(input, busName, az, spread) }; };
  const later = (h, secs) => setTimeout(() => h.dispose(), secs * 1000 + 300);

  // ------------------------------------------------------------------ building blocks
  function makeNoise() {
    const len = ctx.sampleRate * 4;
    for (const kind of ['white', 'pink', 'brown']) {
      const b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w;
        else if (kind === 'pink') { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.05) * 2.2; }
        else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      }
      noise[kind] = b;
    }
  }
  const src = (kind, loop = false) => { const s = ctx.createBufferSource(); s.buffer = noise[kind]; s.loop = loop; return s; };
  const filt = (type, f, Q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; return n; };
  const gain = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; };
  function env(g, t0, a, peak, d) { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
  // one-shot tone at an azimuth
  function tone(f, dur, type = 'sine', vol = 0.2, delay = 0, f2 = null, az = focus, busName = 'fx', into = null) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = gain(0);
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    env(g, t0, 0.01, vol, dur); o.connect(g);
    if (into) g.connect(into); else later(place(g, busName, az), delay + dur);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // one-shot filtered noise burst at an azimuth
  function burst(kind, dur, type, f, Q, vol, delay = 0, az = focus, busName = 'fx', a = 0.005, into = null) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay, s = src(kind), g = gain(0);
    env(g, t0, a, vol, dur); chain(s, filt(type, f, Q), g);
    if (into) g.connect(into); else later(place(g, busName, az), delay + dur);
    s.start(t0, Math.random() * 3, dur + 0.1);
  }

  // ------------------------------------------------------------------ ambience (starts on first click)
  const amb = {};
  function startAmbience() {
    const t = ctx.currentTime;
    // a crypt: deep stone rumble, cold wind through cracks, water dripping somewhere in the dark
    const room = src('brown', true); const roomOut = chain(room, filt('lowpass', 140), gain(0.11)); place(roomOut, 'amb', null); room.start(t);
    const wind = src('pink', true), wf = filt('bandpass', 420, 1.2), wg = gain(0.035); chain(wind, wf, wg); place(wg, 'amb', 180, 0.6); wind.start(t);
    const wl = ctx.createOscillator(), wd = gain(160); wl.frequency.value = 0.07; wl.connect(wd); wd.connect(wf.frequency); wl.start(t);
    amb.engine = wg; amb.nextHiss = t + 3; amb.nextDrip = t + 1;
  }
  function ambienceUpdate() {
    const t = ctx.currentTime;
    if (t > amb.nextDrip) { amb.nextDrip = t + 0.7 + Math.random() * 2.6; const az = Math.random() * 360, f = 900 + Math.random() * 900; tone(f, 0.05, 'sine', 0.05 * amb.k, 0, f * 1.8, az, 'amb'); tone(f * 0.7, 0.18, 'sine', 0.02 * amb.k, 0.07, null, az, 'amb'); }
    if (t > amb.nextHiss) { amb.nextHiss = t + 9 + Math.random() * 14; burst('brown', 2.2, 'lowpass', 160, 0.7, 0.3 * amb.k, 0, Math.random() * 360, 'amb', 0.5); burst('white', 1.4, 'bandpass', 2800, 2, 0.02 * amb.k, 0.3, Math.random() * 360, 'amb', 0.6); }
  }
  amb.k = 1;

  // ------------------------------------------------------------------ music: moods the DM picks (0 explore, 1 combat, 2 boss, 3 dawn, -1 off)
  const mus = { on: false, level: -1, nextBeat: 0, step: 0, oscs: [] };
  const BPM = [60, 104, 128, 66];
  const PADS = [[55, 82.41, 110, 130.81], [55, 82.41, 110, 130.81], [49, 73.42, 98, 116.54], [65.41, 98, 130.81, 164.81]];
  const BASS = [[55, 55, 65.41, 55, 49, 55, 41.2, 49], [49, 49, 58.27, 49, 46.25, 49, 43.65, 46.25]];
  function startMusic() {
    if (mus.on || !ensure()) return;
    mus.on = true;
    const t = ctx.currentTime;
    mus.out = gain(0); mus.out.gain.linearRampToValueAtTime(1, t + 4); place(mus.out, 'music', null);
    mus.padF = filt('lowpass', 300, 1.2); mus.padG = gain(0.0); chain(mus.padF, mus.padG, mus.out);
    for (let i = 0; i < 4; i++) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = PADS[0][i]; o.detune.value = [0, 4, -5, 3][i]; o.connect(mus.padF); o.start(t); mus.oscs.push(o); }
    const lfo = ctx.createOscillator(), depth = gain(80); lfo.frequency.value = 0.05; lfo.connect(depth); depth.connect(mus.padF.frequency); lfo.start(t); mus.oscs.push(lfo);
    mus.nextBeat = t + 0.5; mus.step = 0;
  }
  function note(f, t, dur, type, vol, cutoff) {
    const o = ctx.createOscillator(), g = gain(0); o.type = type; o.frequency.value = f;
    env(g, t, 0.01, vol, dur); chain(o, filt('lowpass', cutoff, 2), g, mus.out); o.start(t); o.stop(t + dur + 0.05);
  }
  function drum(t, f0, f1, v, d) { const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, 0.003, v, d); chain(o, g, mus.out); o.start(t); o.stop(t + d + 0.05); }
  function bell(f, t, v) { for (const [m, a] of [[1, 1], [2.76, 0.4], [5.4, 0.2]]) { const o = ctx.createOscillator(), g = gain(0); o.frequency.value = f * m; env(g, t, 0.004, v * a, 3.5 / m); chain(o, g, mus.out); o.start(t); o.stop(t + 4); } }
  function musicUpdate(state) {
    if (!mus.on || mus.ended) return;
    const L = state.level == null ? 0 : state.level;
    const t = ctx.currentTime;
    if (L !== mus.level) {
      mus.level = L;
      mus.padG.gain.setTargetAtTime(L < 0 ? 0 : [0.05, 0.045, 0.055, 0.05][L], t, 1.5);
      if (L >= 0) { mus.padF.frequency.setTargetAtTime([260, 380, 520, 900][L], t, 2); mus.oscs.slice(0, 4).forEach((o, i) => o.frequency.setTargetAtTime(PADS[L][i], t, 0.8)); }
    }
    if (L < 0) { mus.nextBeat = t + 0.2; return; }
    const eighth = 30 / BPM[L];
    while (mus.nextBeat < t + 0.25) {
      const b = mus.nextBeat, s = mus.step++;
      if (L === 0) { if (s % 16 === 0 && Math.random() < 0.7) bell([220, 196, 261.63, 174.61][(s / 16) % 4], b, 0.03); }
      if (L === 1 || L === 2) {
        const bass = BASS[L - 1];
        if (s % 2 === 0) note(bass[(s / 2) % 8], b, eighth * 1.7, 'sawtooth', 0.12, 380 + L * 120);
        if (s % 8 === 0 || s % 8 === 3 || (L === 2 && s % 8 === 6)) drum(b, 120, 40, 0.5, 0.35);
        if (s % 8 === 4) { const n = src('white'), g = gain(0); env(g, b, 0.002, 0.07, 0.12); chain(n, filt('bandpass', 1800, 0.8), g, mus.out); n.start(b, Math.random() * 3, 0.2); }
        if (L === 2 && s % 32 === 0) bell(110, b, 0.05);
      }
      if (L === 3 && s % 8 === 0) bell([523.25, 659.25, 783.99, 659.25][(s / 8) % 4], b, 0.025);
      mus.nextBeat += eighth;
    }
  }
  function endMusic() { /* the one-shot never ends the music by itself */ }

  // ------------------------------------------------------------------ voices
  const vq = []; let speaking = null;
  function decodeVoices() {
    for (const [id, v] of Object.entries(VOICES)) {
      try {
        const bin = atob(v.src.split(',')[1]), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        ctx.decodeAudioData(u8.buffer).then((b) => { buffers[id] = b; pump(); }, () => {});
      } catch (e) { /* skip clip */ }
    }
  }
  function chime(az, t) { [[659.25, 0], [523.25, 0.42]].forEach(([f, d]) => { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = gain(0); o.frequency.value = f; o2.frequency.value = f * 2.01; const g2 = gain(0.25); o2.connect(g2); g2.connect(g); env(g, t + d, 0.005, 0.22, 1.3); o.connect(g); later(place(g, 'voice', az), 2.5); o.start(t + d); o2.start(t + d); o.stop(t + d + 1.4); o2.stop(t + d + 1.4); }); }
  function voiceChain(style, s) {
    if (style === 'phone') { const ws = ctx.createWaveShaper(), c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 1.8); } ws.curve = c; return chain(s, filt('highpass', 380), filt('lowpass', 3300), gain(1.6), ws, gain(1.5)); }
    if (style === 'pa') {
      const pre = chain(s, filt('highpass', 220), filt('lowpass', 5200)), out = gain(1);
      pre.connect(out);
      for (const [dt, v] of [[0.11, 0.3], [0.23, 0.18], [0.37, 0.1]]) { const d = ctx.createDelay(1); d.delayTime.value = dt; chain(pre, d, gain(v), out); }
      return out;
    }
    if (style === 'system') { const pre = chain(s, filt('highpass', 300), filt('lowpass', 6000)), out = gain(1.2); pre.connect(out); const d = ctx.createDelay(1); d.delayTime.value = 0.09; chain(pre, d, gain(0.25), out); return out; }
    if (style === 'evil') {
      const pre = chain(s, filt('highpass', 120)), rm = gain(0), mod = ctx.createOscillator(), out = gain(1.2);
      mod.frequency.value = 38; mod.connect(rm.gain); pre.connect(rm); rm.connect(out); chain(pre, gain(0.45), out); mod.start(); s.addEventListener('ended', () => mod.stop());
      const d = ctx.createDelay(1); d.delayTime.value = 0.16; chain(out, d, gain(0.25), out);
      return chain(out, filt('lowpass', 4200));
    }
    if (style === 'radio') { const pre = chain(s, filt('highpass', 400), filt('lowpass', 3200)), ws = ctx.createWaveShaper(), c = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 128 - 1; c[i] = Math.tanh(v * 2.2); } ws.curve = c; const out = gain(1.1); chain(pre, ws, out); const hiss = src('white', true), hg = gain(0.012); chain(hiss, filt('bandpass', 2600, 0.7), hg, out); hiss.start(); s.addEventListener('ended', () => hiss.stop()); return out; }
    if (style === 'guard') { const pre = chain(s, filt('highpass', 140), filt('lowpass', 5000)), out = gain(1.5); pre.connect(out); for (const [dt, v] of [[0.07, 0.25], [0.15, 0.15]]) { const d = ctx.createDelay(1); d.delayTime.value = dt; chain(pre, d, gain(v), out); } return out; }
    return s;
  }
  function pump() {
    if (speaking || !vq.length || !ctx) return;
    const v = vq[0];
    if (!buffers[v.id]) return; // still decoding: try again when it's ready
    vq.shift();
    const s = ctx.createBufferSource(); s.buffer = buffers[v.id];
    const out = voiceChain(v.style, s), h = place(out, 'voice', v.az ?? null);
    const lead = v.style === 'pa' ? 1.5 : 0.15, t0 = ctx.currentTime + lead;
    if (v.style === 'pa') chime(v.az ?? null, ctx.currentTime);
    s.start(t0);
    speaking = { id: v.id, s, h, end: t0 + s.buffer.duration };
    const meta = VOICES[v.id];
    setTimeout(() => onSub(meta.who, meta.text, v.az ?? null, s.buffer.duration), lead * 1000);
    s.onended = () => { h.dispose(); if (speaking && speaking.s === s) speaking = null; v.done && v.done(); setTimeout(pump, 500); };
  }
  function speak(id, opt = {}) { if (!ensure()) return; vq.push({ id, ...opt }); pump(); }
  // a guard's shout plays straight away (not queued behind the handler), from where the guard is
  let barking = null;
  function bark(id, az, rate = 1) {
    if (muted || !ensure() || !buffers[id] || barking) return false;
    const s = ctx.createBufferSource(); s.buffer = buffers[id]; s.playbackRate.value = rate;
    const h = place(voiceChain('guard', s), 'voice', az);
    s.start(); barking = s;
    onSub(VOICES[id].who, VOICES[id].text, 0, s.buffer.duration / rate, true);
    s.onended = () => { h.dispose(); barking = null; };
    return true;
  }
  function stopVoice() { if (speaking) { try { speaking.s.stop(); } catch (e) { /* stopped */ } onSub(null); } }

  // ------------------------------------------------------------------ the desk phone ringing
  let ringing = null;
  function ring(az, rings, onDone) {
    if (!ensure()) return;
    stopRing();
    const sp = spot('fx', az);
    ringing = { sp, left: rings, next: ctx.currentTime + 0.2, onDone };
  }
  function stopRing(answered = true) { if (ringing) { const r = ringing; ringing = null; later(r.sp.h, 1); if (!answered && r.onDone) r.onDone(); } }
  function ringUpdate() {
    if (!ringing) return;
    const t = ctx.currentTime;
    if (ringing.next < t + 0.3) {
      if (ringing.left-- <= 0) { stopRing(false); return; }
      for (const d of [0, 0.6]) for (const f of [400, 450]) { const o = ctx.createOscillator(), g = gain(0); o.frequency.value = f; g.gain.setValueAtTime(0, ringing.next + d); g.gain.linearRampToValueAtTime(0.09, ringing.next + d + 0.01); g.gain.setValueAtTime(0.09, ringing.next + d + 0.39); g.gain.linearRampToValueAtTime(0, ringing.next + d + 0.4); o.connect(g); g.connect(ringing.sp.input); o.start(ringing.next + d); o.stop(ringing.next + d + 0.45); }
      ringing.next += 3;
    }
  }

  // ------------------------------------------------------------------ heist sounds
  // a moveable sound source: set(az, volume) every frame
  function emitter(busName = 'fx') {
    if (!ensure()) return null;
    const g = gain(0), h = place(g, busName, 0);
    return { input: g, h, set(az, v) { h.set(az); g.gain.setTargetAtTime(v, ctx.currentTime, 0.06); }, dispose() { h.dispose(); } };
  }
  function laserHum() {
    const em = emitter('amb'); if (!em) return null;
    const t = ctx.currentTime, bp = filt('bandpass', 420, 2.5), g = gain(0.06);
    for (const [f, ty] of [[98, 'sawtooth'], [196.4, 'square']]) { const o = ctx.createOscillator(); o.type = ty; o.frequency.value = f; o.connect(bp); o.start(t); }
    const am = ctx.createOscillator(), ad = gain(0.025); am.frequency.value = 7; am.connect(ad); ad.connect(g.gain); am.start(t);
    chain(bp, g, em.input);
    return em;
  }
  const phones = [];
  function makePhone() {
    const em = emitter('fx'); if (!em) return null;
    const p = { em, until: 0, next: 0, set: (az, v) => em.set(az, v), ring(secs) { p.until = ctx.currentTime + secs; p.next = Math.max(p.next, ctx.currentTime + 0.05); }, stop() { p.until = 0; }, get ringing() { return ctx.currentTime < p.until; } };
    phones.push(p); return p;
  }
  function phoneUpdate() {
    const t = ctx.currentTime;
    for (const p of phones) {
      if (t >= p.until || p.next > t + 0.3) continue;
      for (const d of [0, 0.6]) for (const f of [400, 450]) { const o = ctx.createOscillator(), g = gain(0), at0 = p.next + d; o.frequency.value = f; g.gain.setValueAtTime(0, at0); g.gain.linearRampToValueAtTime(0.16, at0 + 0.01); g.gain.setValueAtTime(0.16, at0 + 0.39); g.gain.linearRampToValueAtTime(0, at0 + 0.4); o.connect(g); g.connect(p.em.input); o.start(at0); o.stop(at0 + 0.45); }
      p.next += 3;
    }
  }
  let siren = null;
  function motor(kind) {
    const em = emitter('fx'); if (!em) return null;
    const t = ctx.currentTime;
    if (kind === 'traverse') { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 74; const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 148.5; const f = filt('lowpass', 600, 2), g = gain(0.08); o.connect(f); o2.connect(f); chain(f, g, em.input); o.start(t); o2.start(t); const n = src('brown', true); chain(n, filt('lowpass', 400), gain(0.3), em.input); n.start(t); }
    else { const n = src('pink', true); chain(n, filt('bandpass', 1400, 1.2), gain(0.25), em.input); n.start(t); const o = ctx.createOscillator(); o.frequency.value = 220; chain(o, gain(0.02), em.input); o.start(t); }
    return em;
  }
  function setSiren(on) {
    if (!ensure()) return;
    if (on && !siren) {
      const t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator(), dep = gain(220), g = gain(0);
      o.type = 'sawtooth'; o.frequency.value = 760; o2.type = 'square'; o2.frequency.value = 763;
      lfo.type = 'triangle'; lfo.frequency.value = 0.55; lfo.connect(dep); dep.connect(o.frequency); dep.connect(o2.frequency);
      const out = chain(g, filt('bandpass', 1100, 0.8), gain(1));
      o.connect(g); o2.connect(g); g.gain.linearRampToValueAtTime(0.09, t + 0.4);
      siren = { nodes: [o, o2, lfo], g, h: place(out, 'fx', null, 1) };
      [o, o2, lfo].forEach((n) => n.start(t));
    } else if (!on && siren) {
      const s = siren; siren = null; s.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      setTimeout(() => { s.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* stopped */ } }); s.h.dispose(); }, 1500);
    }
  }
  const HEIST = {
    step: (az, v, soft) => { burst('brown', 0.11, 'lowpass', soft ? 380 : 700, 0.8, 0.55 * v, 0, az); burst('white', 0.03, 'bandpass', soft ? 1800 : 2800, 1.2, 0.12 * v, 0.01, az); },
    zap: (az) => { tone(1800, 0.5, 'sawtooth', 0.22, 0, 120, az); burst('white', 0.3, 'bandpass', 2400, 1, 0.35, 0, az); },
    door: (az) => { tone(95, 0.2, 'sine', 0.5, 0, 55, az); burst('white', 0.05, 'bandpass', 1600, 1.5, 0.3, 0, az); tone(70, 1.1, 'sawtooth', 0.09, 0.15, 150, az); burst('pink', 1.1, 'bandpass', 500, 1, 0.12, 0.15, az, 'fx', 0.2); },
    slam: (az) => { tone(70, 0.35, 'sine', 0.6, 0, 40, az); burst('brown', 0.4, 'lowpass', 900, 0.7, 1.0, 0, az); },
    grab: () => { [1318.5, 1567.98, 2093, 2637].forEach((f, i) => tone(f, 0.9, 'sine', 0.08, i * 0.07, null, null)); },
    static: (az) => { burst('white', 0.35, 'bandpass', 3000, 0.4, 0.22, 0, az); tone(60, 0.3, 'square', 0.04, 0, null, az); },
    seen: () => { tone(98, 0.9, 'sawtooth', 0.16, 0, null, null); tone(146.8, 0.9, 'sawtooth', 0.12, 0, null, null); burst('brown', 0.6, 'lowpass', 300, 0.7, 0.6, 0, null); },
    caught: () => { tone(55, 1.4, 'sawtooth', 0.22, 0, 30, null); burst('white', 0.5, 'lowpass', 1500, 0.7, 0.5, 0, null); tone(880, 0.15, 'square', 0.08, 0.1, null, null); tone(660, 0.3, 'square', 0.08, 0.28, null, null); },
    beep: (az) => tone(1760, 0.08, 'square', 0.06, 0, null, az),
    card: (az) => { burst('white', 0.07, 'bandpass', 4200, 1.4, 0.12, 0, az); },
    dice: (az) => { for (let i = 0; i < 7; i++) { const d = i * 0.07 + Math.random() * 0.05; burst('white', 0.025, 'bandpass', 2600 + Math.random() * 2400, 3, 0.25 - i * 0.025, d, az); tone(900 + Math.random() * 700, 0.03, 'triangle', 0.04, d, null, az); } },
    gong: () => { for (const [f, v] of [[98, 0.28], [196.5, 0.12], [294, 0.06], [131, 0.1]]) tone(f, 4.5, 'sine', v, 0, f * 0.985, null); burst('white', 0.3, 'bandpass', 600, 0.8, 0.2, 0, null); },
    crit: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.9, 'triangle', 0.1, i * 0.07, null, null)); },
    fumble: () => { tone(220, 0.5, 'sawtooth', 0.08, 0, 110, null); tone(165, 0.7, 'sawtooth', 0.08, 0.25, 80, null); },
    grind: (az) => { burst('brown', 2.2, 'lowpass', 220, 0.8, 0.5, 0, az, 'fx', 0.3); burst('white', 2.0, 'bandpass', 700, 3, 0.04, 0.1, az, 'fx', 0.3); },
    rumble: () => { burst('brown', 3.5, 'lowpass', 90, 0.7, 1.2, 0, null, 'fx', 0.4); for (let i = 0; i < 6; i++) burst('white', 0.15, 'bandpass', 900 + Math.random() * 1500, 1, 0.12, 0.4 + Math.random() * 2.5, Math.random() * 360); },
    crash: (az) => { burst('brown', 1.6, 'lowpass', 300, 0.7, 1.4, 0, az); burst('white', 0.8, 'bandpass', 1400, 0.6, 0.35, 0.02, az); for (let i = 0; i < 8; i++) burst('white', 0.06, 'bandpass', 2000 + Math.random() * 3000, 2, 0.1, 0.2 + Math.random() * 1.2, az); },
    ignite: (az) => { burst('pink', 0.5, 'bandpass', 900, 0.7, 0.18, 0, az); tone(70, 0.6, 'sine', 0.12, 0, 45, az); },
    whisper: () => { for (let i = 0; i < 10; i++) burst('white', 0.6 + Math.random(), 'bandpass', 2400 + Math.random() * 2400, 6, 0.05, Math.random() * 3, Math.random() * 360, 'fx', 0.2); },
    roar: (az) => { const o = src('brown'); const g = gain(0); env(g, ctx.currentTime, 0.2, 1.4, 2.6); chain(o, filt('bandpass', 180, 1.5), g); later(place(g, 'fx', az, 1), 3); o.start(); o.stop(ctx.currentTime + 3); tone(62, 2.4, 'sawtooth', 0.12, 0, 41, az); },
    heartbeat: (az) => { for (const [dt, v] of [[0, 0.5], [0.24, 0.35]]) tone(68, 0.22, 'sine', v, dt, 34, az); },
    birds: () => { for (let i = 0; i < 9; i++) { const d = Math.random() * 6, f = 2600 + Math.random() * 1600, az = Math.random() * 360; for (let k = 0; k < 3; k++) tone(f * (1 + k * 0.08), 0.08, 'sine', 0.04, d + k * 0.11, f * 1.3, az); } },
    cheer: () => { for (let i = 0; i < 26; i++) { const az = 130 + Math.random() * 100; burst('pink', 0.35 + Math.random() * 0.5, 'bandpass', 900 + Math.random() * 1400, 1.2, 0.18, i * 0.11, az); if (i % 2) burst('white', 0.06, 'highpass', 2000, 0.7, 0.25, 0.5 + i * 0.13, az); } },
    whoosh: () => { const t = ctx.currentTime, n = src('pink'), f = filt('bandpass', 200, 1.2), g = gain(0); f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(2600, t + 1.4); f.frequency.exponentialRampToValueAtTime(500, t + 2.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.6); g.gain.linearRampToValueAtTime(0, t + 2.8); chain(n, f, g); later(place(g, 'fx', null, 1), 3); n.start(t, 0, 3); tone(220, 2.4, 'sawtooth', 0.04, 0, 880, null); },
    arrive: () => { tone(1320, 0.12, 'sine', 0.12, 0, null, null); tone(1760, 0.2, 'sine', 0.1, 0.1, null, null); burst('white', 0.4, 'highpass', 3000, 0.7, 0.08, 0, null); },
    send: () => { for (let i = 0; i < 8; i++) tone(900 + i * 140, 0.05, 'square', 0.05, i * 0.04, null, 0); },
    dns: () => { for (let i = 0; i < 3; i++) { tone(1200, 0.06, 'sine', 0.1, i * 0.18, null, 220); tone(1600, 0.06, 'sine', 0.1, 0.7 + i * 0.12, null, 220); } },
    torch: () => { burst('white', 0.03, 'bandpass', 4000, 2, 0.18, 0, 0); tone(2600, 0.02, 'square', 0.03, 0, null, 0); },
  };

  // ------------------------------------------------------------------ tests for the facilitator
  function speakerTest(onStep) {
    if (!ensure()) return;
    const list = layout.sp, step = 1.2;
    list.forEach(([c, , name], i) => {
      setTimeout(() => onStep(`${name} (channel ${c + 1})`, i, list.length), i * step * 1000);
      const t = ctx.currentTime + i * step, s = src('pink'), g = gain(0), m = ctx.createChannelMerger(W);
      env(g, t, 0.02, 0.35, 0.8); chain(s, g); g.connect(m, 0, c); m.connect(bus.fx);
      s.start(t, 0, 1); setTimeout(() => { try { m.disconnect(); } catch (e) { /* gone */ } }, (i + 1) * step * 1000 + 500);
    });
    setTimeout(() => onStep(null), list.length * step * 1000 + 200);
  }
  function directionPing(az) { burst('pink', 0.35, 'bandpass', 1500, 0.4, 0.4, 0, az, 'fx', 0.01); tone(1046, 0.25, 'sine', 0.06, 0, null, az); }

  // ------------------------------------------------------------------ public
  return {
    LAYOUTS,
    unlock: ensure,
    tap() { if (!ensure()) return null; const an = ctx.createAnalyser(); an.fftSize = 2048; master.connect(an); return an; },
    toggleMute() { muted = !muted; applyLevels(); return muted; },
    get muted() { return muted; },
    setPlaces(p) { Object.assign(places, p); },
    setFocus(az) { focus = az; },

    click() { tone(1400, 0.05, 'square', 0.04); },
    key() { tone(900, 0.06, 'sine', 0.1); burst('white', 0.025, 'bandpass', 3000, 1.5, 0.12); },
    open() { tone(520, 0.08, 'sine', 0.07); tone(780, 0.1, 'sine', 0.05, 0.05); },
    error() { tone(190, 0.35, 'square', 0.11); tone(140, 0.4, 'square', 0.09, 0.12); },
    good() { [660, 880, 1320].forEach((f, i) => tone(f, 0.25, 'sine', 0.13, i * 0.09)); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.6, 'triangle', 0.14, i * 0.13, null, null)); },
    lose() { tone(300, 1.6, 'sawtooth', 0.1, 0, 60, null); },
    fx(name, ...args) { if (!muted && ensure() && HEIST[name]) HEIST[name](...args); },
    emitter, laserHum, makePhone, siren: setSiren, motor,
    engine(k) { if (amb && amb.engine) amb.engine.gain.setTargetAtTime(0.035 * k, ctx.currentTime, 0.8); amb.k = k; },
    startMusic,
    endGame(won) {
      endMusic(won); stopRing(true); setSiren(false); phones.forEach((p) => p.stop());
    },
    update(state) { if (!ctx) return; ambienceUpdate(); musicUpdate(state); ringUpdate(); phoneUpdate(); if (spatials.size) { const L = listener(); if (L !== this._L) { this._L = L; spatials.forEach((h) => pan(h, true)); } } },
    speak, bark, stopVoice, get speakingId() { return speaking ? speaking.id : null; }, voiceReady: (id) => !!buffers[id],
    ring, stopRing, get ringing() { return !!ringing; },
    speakerTest, directionPing,
    // facilitator settings
    info() { return { layout: layout.name, key: layoutKey, setting: settings.layout, channels: maxCh, turn: settings.turn, levels: settings.levels, started: !!ctx }; },
    cycleLayout() { const o = ['auto', 'stereo', '5.1', '7.1']; settings.layout = o[(o.indexOf(settings.layout) + 1) % o.length]; save(); applyLayout(); },
    turn(d) { settings.turn = ((settings.turn + d + 540) % 360) - 180; save(); spatials.forEach((h) => pan(h, true)); },
    cycleLevel(k) { settings.levels[k] = (settings.levels[k] + 1) % LEVELS.length; save(); applyLevels(); },
    levelPct: (k) => Math.round(LEVELS[settings.levels[k]] * 100),
  };
}
