// Lockdown sound: a surround-aware mixer, procedural ambience and music, foley and voiced story events.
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
const BASE = { music: 0.7, amb: 1.25, fx: 1.25, voice: 0.65 };
const MASTER = 1.6; // louder overall; a soft limiter after the master stops it clipping

export function createAudio(opts = {}) {
  const listener = opts.listener || (() => 0); // degrees to subtract from world azimuths
  const onSub = opts.subtitle || (() => {});
  let ctx = null, master = null, muted = false, layoutKey = 'auto', layout = LAYOUTS.stereo, maxCh = 2;
  const settings = { layout: 'auto', turn: 0, levels: { music: 2, amb: 3, fx: 3, voice: 3 } };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('lockdown-audio') || '{}')); } catch (e) { /* storage unavailable */ }
  const save = () => { try { localStorage.setItem('lockdown-audio', JSON.stringify(settings)); } catch (e) { /* ignore */ } };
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
    // air conditioning and mains hum, everywhere
    const room = src('brown', true);
    const roomOut = chain(room, filt('lowpass', 260), gain(0.06)); place(roomOut, 'amb', null); room.start(t);
    const hum = ctx.createOscillator(); hum.frequency.value = 100; const hg = gain(0.004); hum.connect(hg); place(hg, 'amb', null); hum.start(t);
    // server room behind the door: muffled fans that open up when the door opens
    const fans = src('pink', true), fLow = filt('lowpass', 700), fGain = gain(0.05);
    chain(fans, filt('bandpass', 1300, 0.5), fLow, fGain); amb.server = place(fGain, 'amb', places.door ?? 0, 0.1); fans.start(t);
    const whine = ctx.createOscillator(); whine.type = 'triangle'; whine.frequency.value = 237; const wg = gain(0.003); whine.connect(wg); wg.connect(fLow); whine.start(t);
    amb.fLow = fLow; amb.fGain = fGain;
    // rain against the window
    const rain = src('white', true), rg = gain(0.012), rainLfo = ctx.createOscillator(), rainDepth = gain(0.005);
    rainLfo.frequency.value = 0.07; rainLfo.connect(rainDepth); rainDepth.connect(rg.gain);
    chain(rain, filt('highpass', 1800), filt('lowpass', 7000), rg); amb.rain = place(rg, 'amb', places.window ?? 153, 0.15); rain.start(t); rainLfo.start(t);
    amb.clock = spot('amb', places.clock ?? 247);
    amb.nextTick = t + 0.5; amb.nextCar = t + 6;
  }
  // the players walk round, so the fixed sounds move round them
  let repanAt = 0;
  function repanAmbience() {
    const now = ctx.currentTime; if (now < repanAt) return; repanAt = now + 0.1;
    if (amb.server) amb.server.set(places.door ?? 0);
    if (amb.rain) amb.rain.set(places.window ?? 153);
    if (amb.clock && amb.clock.h) amb.clock.h.set(places.clock ?? 247);
  }
  function ambienceUpdate() {
    const t = ctx.currentTime;
    while (amb.nextTick < t + 0.3) { // wall clock
      const s = src('white'), g = gain(0); env(g, amb.nextTick, 0.002, 0.05, 0.03);
      chain(s, filt('bandpass', 3800, 3), g, amb.clock.input); s.start(amb.nextTick, Math.random() * 3, 0.05);
      amb.nextTick += 1;
    }
    if (t > amb.nextCar) { // a car passing outside the window
      amb.nextCar = t + 14 + Math.random() * 22;
      const s = src('pink'), bp = filt('bandpass', 300, 0.8), g = gain(0), dur = 6;
      bp.frequency.setValueAtTime(260, t); bp.frequency.linearRampToValueAtTime(700, t + dur * 0.5); bp.frequency.linearRampToValueAtTime(240, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + dur * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      chain(s, bp, g);
      const w = places.window ?? 153, dir = Math.random() < 0.5 ? 1 : -1, h = place(g, 'amb', w - 35 * dir);
      const t0 = performance.now(), iv = setInterval(() => { const k = (performance.now() - t0) / (dur * 1000); h.set(w + (k - 0.5) * 70 * dir); if (k >= 1) { clearInterval(iv); h.dispose(); } }, 60);
      s.start(t, Math.random() * 3, dur + 0.1);
    }
  }

  // ------------------------------------------------------------------ music (A minor, builds as time runs out)
  const mus = { on: false, level: 0, nextBeat: 0, step: 0, oscs: [] };
  const BPM = [76, 84, 100, 116, 128];
  const BASS = [55, 55, 55, 65.41, 55, 55, 49, 41.2];
  const ARP = [220, 261.63, 329.63, 440, 329.63, 261.63];
  function startMusic() {
    if (mus.on || !ensure()) return;
    mus.on = true;
    const t = ctx.currentTime;
    mus.out = gain(0); mus.out.gain.linearRampToValueAtTime(1, t + 5); place(mus.out, 'music', null);
    mus.padF = filt('lowpass', 320, 1.5); mus.padG = gain(0.05); chain(mus.padF, mus.padG, mus.out);
    for (const [f, d] of [[55, 0], [82.41, 3], [110, -4], [130.81, 2]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(mus.padF); o.start(t); mus.oscs.push(o);
    }
    const lfo = ctx.createOscillator(), depth = gain(90); lfo.frequency.value = 0.06; lfo.connect(depth); depth.connect(mus.padF.frequency); lfo.start(t); mus.oscs.push(lfo);
    mus.nextBeat = t + 0.5; mus.step = 0;
  }
  function note(f, t, dur, type, vol, cutoff) {
    const o = ctx.createOscillator(), g = gain(0); o.type = type; o.frequency.value = f;
    env(g, t, 0.01, vol, dur); chain(o, filt('lowpass', cutoff, 2), g, mus.out); o.start(t); o.stop(t + dur + 0.05);
  }
  function musicUpdate(state) {
    if (!mus.on || mus.ended) return;
    const left = state.left, L = left <= 60 ? 4 : left <= 120 ? 3 : left <= 300 ? 2 : (left <= 600 || state.elapsed > 240) ? 1 : 0;
    if (L !== mus.level) { mus.level = L; mus.padF.frequency.setTargetAtTime([320, 420, 650, 900, 1200][L], ctx.currentTime, 2); }
    const t = ctx.currentTime, eighth = 30 / BPM[L];
    while (mus.nextBeat < t + 0.25) {
      const b = mus.nextBeat, s = mus.step++;
      if (L >= 1 && s % 2 === 0) note(BASS[(s / 2) % 8], b, eighth * 1.6, 'sawtooth', 0.11, 420 + L * 120);
      if (L >= 2) { const n = src('white'), g = gain(0); env(g, b, 0.002, s % 2 ? 0.035 : 0.015, 0.04); chain(n, filt('highpass', 7000), g, mus.out); n.start(b, Math.random() * 3, 0.08); }
      if (L >= 3) note(ARP[s % ARP.length] * (s % 16 >= 12 ? 1.5 : 1), b, eighth * 0.9, 'triangle', 0.035, 2400);
      if (L >= 4 && s % 2 === 0) { // heartbeat
        for (const [dt, v] of [[0, 0.32], [0.22, 0.2]]) { const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(70, b + dt); o.frequency.exponentialRampToValueAtTime(38, b + dt + 0.18); env(g, b + dt, 0.005, v, 0.2); chain(o, g, mus.out); o.start(b + dt); o.stop(b + dt + 0.3); }
      }
      mus.nextBeat += eighth;
    }
  }
  function endMusic(won) {
    if (!mus.on || mus.ended) return;
    mus.ended = true;
    const t = ctx.currentTime;
    if (won) {
      mus.padG.gain.setTargetAtTime(0, t, 0.6);
      [110, 138.59, 164.81, 220, 277.18].forEach((f, i) => { const o = ctx.createOscillator(), g = gain(0); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t + i * 0.12); g.gain.linearRampToValueAtTime(0.06, t + 1.5); g.gain.setTargetAtTime(0, t + 6, 1.5); chain(o, filt('lowpass', 1800), g, mus.out); o.start(t + i * 0.12); o.stop(t + 14); });
    } else {
      mus.oscs.forEach((o) => { try { o.frequency.exponentialRampToValueAtTime(Math.max(5, o.frequency.value * 0.25), t + 3); } catch (e) { /* lfo */ } });
      mus.padG.gain.setTargetAtTime(0, t + 1.5, 0.8);
      const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(60, t); o.frequency.exponentialRampToValueAtTime(25, t + 2.5); env(g, t, 0.02, 0.5, 2.5); chain(o, g, mus.out); o.start(t); o.stop(t + 3);
    }
  }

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
    if (style === 'evil') {
      const pre = chain(s, filt('highpass', 120)), rm = gain(0), mod = ctx.createOscillator(), out = gain(1.2);
      mod.frequency.value = 38; mod.connect(rm.gain); pre.connect(rm); rm.connect(out); chain(pre, gain(0.45), out); mod.start(); s.addEventListener('ended', () => mod.stop());
      const d = ctx.createDelay(1); d.delayTime.value = 0.16; chain(out, d, gain(0.25), out);
      return chain(out, filt('lowpass', 4200));
    }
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

  // ------------------------------------------------------------------ foley for things people touch
  const typing = (az) => { for (let i = 0; i < 5; i++) burst('white', 0.03, 'bandpass', 2200 + Math.random() * 1800, 1.2, 0.18, i * (0.07 + Math.random() * 0.06), az); };
  const paper = (az) => { for (let i = 0; i < 4; i++) burst('white', 0.12 + Math.random() * 0.1, 'bandpass', 2500 + Math.random() * 2500, 0.9, 0.08, i * 0.07, az, 'fx', 0.03); };
  const FOLEY = {
    alexPC: typing, samPC: typing,
    phone: (az) => { tone(140, 0.12, 'sine', 0.25, 0, 80, az); burst('white', 0.02, 'bandpass', 3000, 2, 0.15, 0.05, az); },
    notice: paper, photo: paper, cert: paper,
    printer: (az) => { burst('pink', 1.3, 'bandpass', 900, 1.5, 0.12, 0, az, 'fx', 0.15); tone(70, 1.2, 'sawtooth', 0.04, 0, 72, az); paper(az); },
    whiteboard: (az) => { tone(2600, 0.15, 'sine', 0.025, 0, 3100, az); tone(2900, 0.1, 'sine', 0.02, 0.2, 2500, az); },
    wheel: (az) => { for (let i = 0; i < 4; i++) burst('white', 0.015, 'bandpass', 1800, 4, 0.2, i * 0.06, az); },
    keypad: (az) => tone(1200, 0.08, 'square', 0.04, 0, null, az),
    door: (az) => { tone(110, 0.15, 'sine', 0.2, 0, 70, az); },
    rack: (az) => { burst('pink', 0.8, 'bandpass', 800, 0.6, 0.15, 0, az, 'fx', 0.25); },
    tv: (az) => { burst('white', 0.25, 'highpass', 3000, 0.7, 0.06, 0, az); tone(15600, 0.3, 'sine', 0.01, 0, null, az); },
    usb: (az) => burst('white', 0.03, 'bandpass', 4000, 3, 0.2, 0, az),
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
    foley(id, az) { if (!muted && ensure() && FOLEY[id]) FOLEY[id](az); },
    click() { tone(1400, 0.05, 'square', 0.04); },
    key() { tone(900, 0.06, 'sine', 0.1); burst('white', 0.025, 'bandpass', 3000, 1.5, 0.12); },
    open() { tone(520, 0.08, 'sine', 0.07); tone(780, 0.1, 'sine', 0.05, 0.05); },
    error() { tone(190, 0.35, 'square', 0.11); tone(140, 0.4, 'square', 0.09, 0.12); },
    good() { [660, 880, 1320].forEach((f, i) => tone(f, 0.25, 'sine', 0.13, i * 0.09)); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.6, 'triangle', 0.14, i * 0.13, null, null)); },
    lose() { tone(300, 1.6, 'sawtooth', 0.1, 0, 60, null); },
    alarm(loud) { const az = places.door ?? 0; tone(660, 0.35, 'square', loud ? 0.05 : 0.03, 0, null, az); tone(495, 0.35, 'square', loud ? 0.05 : 0.03, 0.38, null, az); },
    tick() { tone(1800, 0.03, 'square', 0.035, 0, null, places.door ?? 0); },
    usbPlug() { const az = places.usb; tone(659, 0.18, 'sine', 0.12, 0, null, az); tone(880, 0.25, 'sine', 0.12, 0.17, null, az); },
    door() { // the lock clunks, air hisses and the server room roars
      const az = places.door ?? 0;
      tone(80, 0.25, 'sine', 0.35, 0, 45, az); burst('white', 0.04, 'bandpass', 2500, 2, 0.25, 0.02, az);
      burst('white', 2.2, 'highpass', 3000, 0.5, 0.06, 0.3, az, 'fx', 0.8);
      if (amb.fLow) { const t = ctx.currentTime; amb.fLow.frequency.setTargetAtTime(5000, t + 0.4, 0.8); amb.fGain.gain.setTargetAtTime(0.14, t + 0.4, 0.8); }
    },
    startMusic,
    endGame(won) {
      endMusic(won); stopRing(true);
      if (amb.fGain && !won) amb.fGain.gain.setTargetAtTime(0.0001, ctx.currentTime + 2, 1); // the servers die
    },
    update(state) { if (!ctx) return; ambienceUpdate(); repanAmbience(); musicUpdate(state); ringUpdate(); if (spatials.size) { const L = listener(); if (L !== this._L) { this._L = L; spatials.forEach((h) => pan(h, true)); } } },
    speak, stopVoice, get speakingId() { return speaking ? speaking.id : null; }, voiceReady: (id) => !!buffers[id],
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
