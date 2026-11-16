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
  try { Object.assign(settings, JSON.parse(localStorage.getItem('torchlight-audio') || '{}')); } catch (e) { /* storage unavailable */ }
  const save = () => { try { localStorage.setItem('torchlight-audio', JSON.stringify(settings)); } catch (e) { /* ignore */ } };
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
    // a big cold room
    const room = src('brown', true); const roomOut = chain(room, filt('lowpass', 220), gain(0.05)); place(roomOut, 'amb', null); room.start(t);
    // wind moaning round the window
    const wind = src('pink', true), wbp = filt('bandpass', 500, 2.5), wg = gain(0.035);
    const wl = ctx.createOscillator(), wd = gain(260); wl.frequency.value = 0.09; wl.connect(wd); wd.connect(wbp.frequency); wl.start(t);
    const wl2 = ctx.createOscillator(), wd2 = gain(0.025); wl2.frequency.value = 0.13; wl2.connect(wd2); wd2.connect(wg.gain); wl2.start(t);
    chain(wind, wbp, wg); place(wg, 'amb', places.window ?? 90, 0.35); wind.start(t);
    // rain on the glass
    const rain = src('white', true), rg = gain(0.014); chain(rain, filt('highpass', 1800), filt('lowpass', 6500), rg); amb.rain = rg; place(rg, 'amb', places.window ?? 90, 0.2); rain.start(t);
    // the fire
    const fire = src('brown', true), fg = gain(0.03); chain(fire, filt('lowpass', 380), fg); amb.fire = fg; place(fg, 'amb', places.fire ?? 0); fire.start(t);
    amb.fireSpot = spot('amb', places.fire ?? 0); amb.clock = spot('amb', places.clock ?? 315);
    amb.nextTick = t + 0.5; amb.tock = 0; amb.nextCrackle = t; amb.nextCreak = t + 6;
  }
  function ambienceUpdate() {
    const t = ctx.currentTime;
    while (amb.nextTick < t + 0.3) { // grandfather clock: tick, tock
      const s = src('white'), g = gain(0); env(g, amb.nextTick, 0.002, 0.11, 0.06);
      chain(s, filt('bandpass', amb.tock++ % 2 ? 900 : 1250, 5), g, amb.clock.input); s.start(amb.nextTick, Math.random() * 3, 0.1);
      amb.nextTick += 1;
    }
    while (amb.nextCrackle < t + 0.3) { // fire crackles
      if (!amb.dead) { const s = src('white'), g = gain(0); env(g, amb.nextCrackle, 0.001, 0.04 + Math.random() * 0.08, 0.02 + Math.random() * 0.04); chain(s, filt('bandpass', 1500 + Math.random() * 3000, 2), g, amb.fireSpot.input); s.start(amb.nextCrackle, Math.random() * 3, 0.1); }
      amb.nextCrackle += 0.05 + Math.random() * 0.35;
    }
    if (t > amb.nextCreak) { amb.nextCreak = t + 9 + Math.random() * 14; creak(Math.random() * 360); }
  }
  function creak(az) { // a floorboard or old timber somewhere in the room
    if (muted || !ensure()) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = gain(0), bp = filt('bandpass', 700, 6);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(70 + Math.random() * 40, t); o.frequency.linearRampToValueAtTime(110 + Math.random() * 60, t + 0.7);
    g.gain.setValueAtTime(0, t); for (let i = 0; i < 7; i++) g.gain.linearRampToValueAtTime(Math.random() * 0.12, t + 0.05 + i * 0.1); g.gain.linearRampToValueAtTime(0, t + 0.8);
    chain(o, bp, g); later(place(g, 'amb', az), 1); o.start(t); o.stop(t + 0.85);
  }

  // ------------------------------------------------------------------ music: a low string drone that tightens towards midnight
  const mus = { on: false, level: 0, nextBeat: 0, oscs: [] };
  let IR = null;
  function reverb(seconds = 2.8) {
    if (!IR) { const n = ctx.sampleRate * seconds; IR = ctx.createBuffer(1, n, ctx.sampleRate); const d = IR.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    const c = ctx.createConvolver(); c.buffer = IR; c.normalize = true; return c;
  }
  function startMusic() {
    if (mus.on || !ensure()) return;
    mus.on = true;
    const t = ctx.currentTime;
    mus.out = gain(0); mus.out.gain.linearRampToValueAtTime(1, t + 6); place(mus.out, 'music', null);
    mus.padF = filt('lowpass', 300, 1.2); mus.padG = gain(0.05); chain(mus.padF, mus.padG, mus.out);
    for (const [f, d] of [[73.42, 0], [110, 4], [146.83, -5], [73.42, 7]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(mus.padF); o.start(t); mus.oscs.push(o); }
    mus.dis = gain(0); mus.dis.connect(mus.padF);
    for (const f of [77.78, 155.56]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(mus.dis); o.start(t); mus.oscs.push(o); }
    const trem = ctx.createOscillator(), td = gain(0); trem.frequency.value = 5.5; trem.connect(td); td.connect(mus.padG.gain); trem.start(t); mus.trem = td; mus.oscs.push(trem);
    mus.nextBeat = t + 1;
  }
  function musicUpdate(state) {
    if (!mus.on || mus.ended) return;
    const left = state.left, L = left <= 60 ? 4 : left <= 120 ? 3 : left <= 300 ? 2 : left <= 600 ? 1 : 0;
    if (L !== mus.level) {
      mus.level = L; const t = ctx.currentTime;
      mus.padF.frequency.setTargetAtTime([300, 380, 520, 700, 900][L], t, 3);
      mus.dis.gain.setTargetAtTime([0, 0, 0.25, 0.5, 0.7][L], t, 3);
      mus.trem.gain.setTargetAtTime([0, 0, 0.012, 0.02, 0.03][L], t, 3);
    }
    const t = ctx.currentTime;
    if (L >= 4) while (mus.nextBeat < t + 0.25) { // heartbeat
      const b = mus.nextBeat;
      for (const [dt, v] of [[0, 0.35], [0.22, 0.22]]) { const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(70, b + dt); o.frequency.exponentialRampToValueAtTime(38, b + dt + 0.18); env(g, b + dt, 0.005, v, 0.2); chain(o, g, mus.out); o.start(b + dt); o.stop(b + dt + 0.3); }
      mus.nextBeat += 0.75;
    } else mus.nextBeat = t + 0.1;
  }
  function endMusic(won) {
    if (!mus.on || mus.ended) return;
    mus.ended = true;
    const t = ctx.currentTime;
    if (won) mus.padG.gain.setTargetAtTime(0, t, 0.8);
    else {
      mus.oscs.forEach((o) => { try { o.frequency.exponentialRampToValueAtTime(Math.max(5, o.frequency.value * 0.3), t + 3); } catch (e) { /* lfo */ } });
      mus.padG.gain.setTargetAtTime(0, t + 2, 0.8);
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
    if (style === 'ghost') { s.playbackRate.value = 0.93; const pre = chain(s, filt('highpass', 260), filt('lowpass', 5000)), out = gain(1.3); pre.connect(out); chain(pre, reverb(), gain(1.1), out); return out; }
    if (style === 'keeper') { const pre = chain(s, filt('highpass', 120), filt('lowpass', 6000)), out = gain(1.1); pre.connect(out); chain(pre, reverb(), gain(0.3), out); return out; }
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
    const dur = s.buffer.duration / s.playbackRate.value;
    if (v.style === 'pa') chime(v.az ?? null, ctx.currentTime);
    s.start(t0);
    speaking = { id: v.id, s, h, end: t0 + dur };
    const meta = VOICES[v.id];
    setTimeout(() => onSub(meta.who, meta.text, v.az ?? null, dur), lead * 1000);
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
  const paper = (az) => { for (let i = 0; i < 4; i++) burst('white', 0.12 + Math.random() * 0.1, 'bandpass', 2500 + Math.random() * 2500, 0.9, 0.08, i * 0.07, az, 'fx', 0.03); };
  const FOLEY = {
    diary: (az) => { tone(110, 0.15, 'sine', 0.15, 0, 70, az); paper(az); },
    books: (az) => { burst('brown', 0.4, 'lowpass', 600, 0.7, 0.3, 0, az, 'fx', 0.05); paper(az); },
    cabinet: (az) => { for (let i = 0; i < 5; i++) tone(2400 + Math.random() * 1600, 0.25, 'sine', 0.025, i * 0.05, null, az); },
    window: (az) => burst('white', 1.2, 'highpass', 1500, 0.7, 0.05, 0, az, 'fx', 0.4),
    crystal: (az) => { [880, 1108.7, 1318.5, 1760].forEach((f, i) => tone(f, 1.4, 'sine', 0.05, i * 0.08, null, az)); },
    doors: (az) => { for (let i = 0; i < 3; i++) burst('brown', 0.12, 'lowpass', 400, 0.7, 0.5, i * 0.14, az); },
    piano: (az) => tone(90, 0.3, 'sine', 0.2, 0, 50, az),
    portrait: (az) => tone(220, 1.2, 'sine', 0.03, 0, 200, az), lord: (az) => tone(196, 1.2, 'sine', 0.03, 0, 180, az), mirror: (az) => tone(1400, 0.8, 'sine', 0.02, 0, 1300, az),
  };
  // ------------------------------------------------------------------ haunted-house sounds
  function ghostOut(az, wet = 0.7) { // a chain with long reverb, placed at az
    const inp = gain(1), rv = reverb(), out = gain(1);
    inp.connect(out); chain(inp, rv, gain(wet), out);
    const h = place(out, 'voice', az, 0.1);
    return { inp, h };
  }
  let singing = null;
  function singNote(f, az) { // Eleanor hums her note from where she stands
    if (!ensure()) return;
    stopSing();
    const t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(), vib = ctx.createOscillator(), vd = gain(f * 0.012), g = gain(0);
    o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f; vib.frequency.value = 5.2;
    vib.connect(vd); vd.connect(o.frequency); vd.connect(o2.frequency);
    const air = src('pink', true), ab = filt('bandpass', f * 2, 3), ag = gain(0.25);
    const mix = gain(1); o.connect(mix); chain(o2, gain(0.35), mix); chain(air, ab, ag, mix);
    const { inp, h } = ghostOut(az, 0.9);
    chain(mix, filt('lowpass', 2400), g, inp);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.8);
    const lfo = ctx.createOscillator(), ld = gain(0.05); lfo.frequency.value = 0.4; lfo.connect(ld); ld.connect(g.gain);
    [o, o2, vib, lfo].forEach((n) => n.start(t)); air.start(t);
    singing = { g, nodes: [o, o2, vib, lfo, air], h, set: (a) => h.set(a) };
    return singing;
  }
  function stopSing(fast = false) {
    if (!singing) return;
    const s = singing; singing = null;
    const t = ctx.currentTime; s.g.gain.cancelScheduledValues(t); s.g.gain.setTargetAtTime(0, t, fast ? 0.05 : 0.4);
    setTimeout(() => { s.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* stopped */ } }); s.h.dispose(); }, 4000);
  }
  function piano(f, az, delay = 0) { // an old upright, slightly out of tune
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay, out = gain(0.9), { inp, h } = ghostOut(az, 0.25);
    out.connect(inp);
    [[1, 0.5], [2, 0.22], [3, 0.1], [4, 0.05], [5.02, 0.03]].forEach(([k, a]) => {
      for (const det of [-4, 5]) { const o = ctx.createOscillator(), g = gain(0); o.frequency.value = f * k; o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * 0.5, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6 / k + 0.4); chain(o, g, out); o.start(t); o.stop(t + 3.2); }
    });
    burst('white', 0.03, 'bandpass', 2500, 1, 0.08, delay, az);
    setTimeout(() => h.dispose(), (delay + 6) * 1000);
  }
  function bell(f, az, delay = 0, vol = 0.25) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay, { inp, h } = ghostOut(az, 0.5);
    [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.93, 0.12], [0.5, 0.4]].forEach(([k, a]) => { const o = ctx.createOscillator(), g = gain(0); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 4 / Math.sqrt(k)); chain(o, g, inp); o.start(t); o.stop(t + 6); });
    setTimeout(() => h.dispose(), (delay + 8) * 1000);
  }
  function thunder(delay, az) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay, s = src('brown'), lp = filt('lowpass', 260), g = gain(0);
    lp.frequency.setValueAtTime(320, t); lp.frequency.exponentialRampToValueAtTime(80, t + 4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.15); g.gain.linearRampToValueAtTime(0.5, t + 0.6); g.gain.linearRampToValueAtTime(0.7, t + 1.0); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    chain(s, lp, g); later(place(g, 'fx', az, 0.45), delay + 5); s.start(t, Math.random() * 2, 4.8);
  }
  function whoosh(az0, dir = 1) { // something rushes right round the room
    if (muted || !ensure()) return;
    const t = ctx.currentTime, dur = 1.6, s = src('pink'), bp = filt('bandpass', 400, 1.2), g = gain(0);
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2200, t + dur * 0.5); bp.frequency.exponentialRampToValueAtTime(300, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6, t + dur * 0.4); g.gain.linearRampToValueAtTime(0, t + dur);
    chain(s, bp, g);
    const h = place(g, 'fx', az0), t0 = performance.now();
    const iv = setInterval(() => { const k = (performance.now() - t0) / (dur * 1000); h.set(az0 + dir * 360 * k); if (k >= 1) { clearInterval(iv); h.dispose(); } }, 40);
    s.start(t, 0, dur + 0.1);
  }
  function shriek(az) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime, { inp, h } = ghostOut(az, 0.8);
    for (const [f0, f1] of [[700, 1300], [940, 1700]]) { const o = ctx.createOscillator(), vib = ctx.createOscillator(), vd = gain(40), g = gain(0); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.5); o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t + 1.4); vib.frequency.value = 9; vib.connect(vd); vd.connect(o.frequency); env(g, t, 0.05, 0.05, 1.4); chain(o, filt('bandpass', 1400, 1), g, inp); o.start(t); vib.start(t); o.stop(t + 1.6); vib.stop(t + 1.6); }
    burst('white', 1.2, 'highpass', 3000, 0.7, 0.08, 0, az, 'fx', 0.1);
    setTimeout(() => h.dispose(), 5000);
  }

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
    creak, singNote, stopSing, piano, bell, thunder, whoosh, shriek,
    sparkle(az) { [1568, 2093, 2637].forEach((f, i) => tone(f, 0.5, 'sine', 0.06, i * 0.07, null, az)); },
    jingle(az) { for (let i = 0; i < 6; i++) tone(3000 + Math.random() * 2500, 0.18, 'sine', 0.05, i * 0.06, null, az); },
    torchClick() { burst('white', 0.02, 'bandpass', 2500, 2, 0.25, 0, null); },
    fireDie() { amb.dead = true; if (amb.fire) amb.fire.gain.setTargetAtTime(0.0001, ctx.currentTime, 1); },
    fireRoar() { if (amb.fire) amb.fire.gain.setTargetAtTime(0.09, ctx.currentTime, 1.5); },
    rainStop() { if (amb.rain) amb.rain.gain.setTargetAtTime(0.0001, ctx.currentTime, 2); },
    startMusic,
    endGame(won) {
      endMusic(won); stopRing(true); stopSing(true);
    },
    update(state) { if (!ctx) return; ambienceUpdate(); musicUpdate(state); ringUpdate(); if (spatials.size) { const L = listener(); if (L !== this._L) { this._L = L; spatials.forEach((h) => pan(h, true)); } } },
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
