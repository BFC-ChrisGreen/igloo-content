// NEON SHIFT sound: a surround-aware mixer, rain on the glass and the city below, a synthwave
// soundtrack that builds with every shift, alarms and sirens placed where things happen in the city,
// and the City Control announcer (voices.js). Everything except the voice clips is generated in the
// browser, so the game stays one offline file.
//
// Directions are world azimuths in degrees, clockwise from the front of the scene (-z).
import { VOICES } from './voices.js';
import LINES from './lines.json';


const W = 8; // internal channel width; the destination keeps only what the layout uses
const LAYOUTS = {
  stereo: { n: 2, sp: [[0, 270], [1, 90]] },
  '5.1': { n: 6, sp: [[0, 330], [1, 30], [2, 0], [4, 250], [5, 110]] },
  '7.1': { n: 8, sp: [[0, 330], [1, 30], [2, 0], [6, 270], [7, 90], [4, 210], [5, 150]] },
};
function panGains(az, L, spread = 0) {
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
// bus levels: the room sits well under the voice; everything is pushed hot into a soft limiter (rooms were too quiet before)
const BASE = { music: 0.9, amb: 1.0, fx: 1.2, voice: 1.0 };
const MASTER = 1.7;

export function createAudio(opts = {}) {
  const listener = opts.listener || (() => 0); // degrees to subtract from world azimuths
  const onSub = opts.subtitle || (() => {});
  let ctx = null, master = null, muted = false, layout = LAYOUTS.stereo;
  const bus = {}, spatials = new Set(), noise = {}, buffers = {};
  const P = { main: 0, ops: 180 };

  // ------------------------------------------------------------------ graph
  const wide = (n) => { n.channelCount = W; n.channelCountMode = 'explicit'; n.channelInterpretation = 'discrete'; return n; };
  function applyLayout() {
    const max = ctx.destination.maxChannelCount || 2;
    const key = max >= 8 ? '7.1' : max >= 6 ? '5.1' : 'stereo';
    layout = LAYOUTS[key];
    try {
      ctx.destination.channelCount = layout.n;
      ctx.destination.channelCountMode = 'explicit';
      ctx.destination.channelInterpretation = 'discrete';
    } catch (e) { layout = LAYOUTS.stereo; }
  }
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = wide(ctx.createGain()); master.gain.value = muted ? 0 : MASTER;
        // soft limiter: linear up to 0.6, then a gentle tanh knee that never passes 1.0
        const pre = wide(ctx.createGain()), clip = wide(ctx.createWaveShaper()), N = 2048, curve = new Float32Array(N);
        pre.gain.value = 0.5;
        for (let i = 0; i < N; i++) { const s = ((i / (N - 1)) * 2 - 1) * 2, a = Math.abs(s); curve[i] = a < 0.6 ? s : Math.sign(s) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); }
        clip.curve = curve; clip.oversample = '2x';
        master.connect(pre); pre.connect(clip); clip.connect(ctx.destination);
        for (const k of Object.keys(BASE)) { bus[k] = wide(ctx.createGain()); bus[k].gain.value = BASE[k]; bus[k].connect(master); }
        applyLayout(); makeNoise(); decodeVoices(); startAmbience(); startMusic();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const rel = (az) => az - listener();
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
  const live = () => !muted && ensure();
  // one-shot tone at an azimuth
  function tone(f, dur, type = 'sine', vol = 0.2, delay = 0, f2 = null, az = null, busName = 'fx') {
    if (!live()) return;
    const t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = gain(0);
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    env(g, t0, 0.01, vol, dur); o.connect(g);
    later(place(g, busName, az), delay + dur);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // one-shot filtered noise burst at an azimuth
  function burst(kind, dur, type, f, Q, vol, delay = 0, az = null, busName = 'fx', a = 0.005) {
    if (!live()) return;
    const t0 = ctx.currentTime + delay, s = src(kind), g = gain(0);
    env(g, t0, a, vol, dur); chain(s, filt(type, f, Q), g);
    later(place(g, busName, az), delay + dur);
    s.start(t0, Math.random() * 3, dur + 0.1);
  }


  // ------------------------------------------------------------------ ambience: rain, the city's hum, flying cars, distant sirens
  const amb = { next: { car: 3, siren: 8 } };
  function startAmbience() {
    // rain on the glass all round: a wash of filtered noise plus individual drops
    const rain = src('pink', true), rg = gain(0.075);
    chain(rain, filt('highpass', 700), filt('lowpass', 7000), rg);
    place(rg, 'amb', null); rain.start();
    // the city far below: a low hum with a slow swell
    const hum = src('brown', true), hg = gain(0.11);
    chain(hum, filt('lowpass', 220), hg); place(hg, 'amb', null); hum.start();
    // the control room's electrics
    const o = ctx.createOscillator(), og = gain(0.012); o.frequency.value = 50; o.type = 'triangle'; chain(o, og); place(og, 'amb', null); o.start();
    amb.rain = rg;
  }
  function car() { // a flying car passing the glass from one side to the other
    if (!live()) return;
    const dir = Math.random() < 0.5 ? 1 : -1, az0 = Math.random() * 360, dur = 2.5 + Math.random() * 2;
    const s = src('pink'), f = filt('bandpass', 500, 1.2), g = gain(0);
    chain(s, f, g);
    const h = place(g, 'amb', az0), t0 = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.16, t0 + dur * 0.45); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    f.frequency.setValueAtTime(380, t0); f.frequency.linearRampToValueAtTime(1100, t0 + dur * 0.45); f.frequency.linearRampToValueAtTime(320, t0 + dur);
    s.start(t0, Math.random() * 2, dur + 0.2);
    let k = 0; const iv = setInterval(() => { k += 0.1; h.set(az0 + dir * k * 50); if (k > dur) clearInterval(iv); }, 100);
    later(h, dur);
  }
  function siren(az, vol = 0.05) { // a distant police siren in a failing district
    if (!live()) return;
    const o = ctx.createOscillator(), g = gain(0), t0 = ctx.currentTime, dur = 4;
    o.type = 'triangle';
    for (let i = 0; i < 8; i++) { o.frequency.setValueAtTime(i % 2 ? 640 : 860, t0 + i * 0.5); }
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 1); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    chain(o, filt('lowpass', 2000), g); later(place(g, 'amb', az), dur); o.start(t0); o.stop(t0 + dur + 0.1);
  }
  function thunder() {
    if (!live()) return;
    burst('brown', 3.5, 'lowpass', 160, 0.6, 1.1, 0.4, null, 'amb', 0.05);
    burst('white', 0.4, 'lowpass', 2000, 0.5, 0.3, 0.35, null, 'amb', 0.01);
  }

  // ------------------------------------------------------------------ music: a synthwave loop that builds with intensity (0 lobby .. 4 incident)
  const mus = { on: false, step: 0, next: 0, level: 0, target: 0.5, bus: null };
  const BPM = 112, S16 = 60 / BPM / 4;
  // A minor: Am F C G, two bars each
  const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function startMusic() {
    mus.bus = gain(0.0001);
    place(mus.bus, 'music', null); // spread over every speaker
    mus.on = true; mus.next = ctx.currentTime + 0.1;
  }
  function note(f, t, dur, type, vol, cutoff = 2400, attack = 0.005) {
    const o = ctx.createOscillator(), g = gain(0), lp = filt('lowpass', cutoff, 2);
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    chain(o, lp, g); g.connect(mus.bus); o.start(t); o.stop(t + dur + 0.05);
  }
  function hat(t, v) { const s = src('white'), g = gain(0), f = filt('highpass', 7000); env(g, t, 0.001, v, 0.05); chain(s, f, g); g.connect(mus.bus); s.start(t, Math.random(), 0.08); }
  function kick(t, v) { const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); env(g, t, 0.002, v, 0.3); chain(o, g); g.connect(mus.bus); o.start(t); o.stop(t + 0.35); }
  function snare(t, v) { const s = src('white'), g = gain(0); env(g, t, 0.001, v, 0.16); chain(s, filt('bandpass', 1800, 0.7), g); g.connect(mus.bus); s.start(t, Math.random(), 0.2); }
  function musicUpdate() {
    if (!mus.on) return;
    mus.level += (mus.target - mus.level) * 0.03;
    mus.bus.gain.setTargetAtTime(mus.level > 0.02 ? 0.55 : 0.0001, ctx.currentTime, 0.4);
    const L = mus.level;
    while (mus.next < ctx.currentTime + 0.2) {
      const t = mus.next, s = mus.step, bar = Math.floor(s / 16), chord = CH[Math.floor(bar / 2) % 4], beat = s % 16;
      // pad: always, soft
      if (beat === 0 && bar % 2 === 0) chord.forEach((m) => { note(hz(m), t, S16 * 32, 'sawtooth', 0.022, 900, 0.6); note(hz(m) * 1.005, t, S16 * 32, 'sawtooth', 0.016, 900, 0.6); });
      // bass: eighth notes from level 1
      if (L > 0.8 && beat % 2 === 0) note(hz(chord[0] - 24), t, S16 * 1.8, 'sawtooth', 0.09, 420 + L * 140);
      // arpeggio from level 2
      if (L > 1.6) { const m = chord[[0, 1, 2, 1][beat % 4]] + (beat >= 8 ? 12 : 0); note(hz(m + 12), t, S16 * 1.6, 'square', 0.03, 2600); }
      // drums from level 1.5, busier at 3
      if (L > 1.4) { if (beat % 4 === 0) kick(t, 0.5); if (beat === 4 || beat === 12) snare(t, 0.22); hat(t, beat % 2 ? 0.03 : 0.05); }
      if (L > 2.8 && beat % 2 === 1) hat(t, 0.05);
      // incident: an alarm stab on every bar
      if (L > 3.6 && beat === 0) { note(hz(81), t, 0.4, 'sawtooth', 0.05, 3000); note(hz(80), t + S16 * 4, 0.4, 'sawtooth', 0.05, 3000); }
      mus.step++; mus.next += S16;
    }
  }

  // ------------------------------------------------------------------ voices (the City Control announcer, over the room's PA)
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
  function pa(s) { // a PA: band-limited with a short slap echo off the glass
    const out = gain(1.6), d = ctx.createDelay(0.5), fb = gain(0.22);
    const x = chain(s, filt('highpass', 220), filt('lowpass', 5200), gain(1.2));
    x.connect(out); x.connect(d); d.delayTime.value = 0.13; d.connect(fb); fb.connect(out); fb.connect(d);
    return out;
  }
  function pump() {
    if (speaking || !vq.length || !ctx) return;
    const v = vq[0];
    if (!buffers[v.id]) return;
    vq.shift();
    if (muted) return pump();
    const s = ctx.createBufferSource(); s.buffer = buffers[v.id];
    const h = place(pa(s), 'voice', null);
    const t0 = ctx.currentTime + 0.5;
    [880, 1318.5].forEach((f, i) => tone(f, 0.3, 'sine', 0.08, i * 0.18, null, null, 'voice'));
    s.start(t0); speaking = { s, h };
    bus.music.gain.setTargetAtTime(BASE.music * 0.45, ctx.currentTime, 0.2);
    const meta = VOICES[v.id];
    setTimeout(() => { if (speaking && speaking.s === s) onSub(meta.who, meta.text, s.buffer.duration); }, 500);
    s.onended = () => { h.dispose(); if (speaking && speaking.s === s) { speaking = null; onSub(null); bus.music.gain.setTargetAtTime(BASE.music, ctx.currentTime, 0.5); } setTimeout(pump, 250); };
  }
  function speak(id, opt = {}) {
    // no clip yet (voices/make.py not run): show the line as a caption instead
    if (!VOICES[id]) { const t = LINES.lines[id]; if (t) onSub(LINES.who, t, Math.max(3, t.split(' ').length * 0.36)); return; }
    if (!ensure()) return; if (opt.now) stopVoice(); vq.push({ id }); pump();
  }
  function stopVoice() { vq.length = 0; if (speaking) { try { speaking.s.stop(); } catch (e) { /* stopped */ } } }

  // ------------------------------------------------------------------ public
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (ctx) master.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.05); return muted; },
    get muted() { return muted; },
    speak, stopVoice,
    click() { tone(1500, 0.05, 'square', 0.035); },
    join(az) { [523.25, 783.99].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, i * 0.09, null, az)); },
    hit(az) { [1046.5, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, i * 0.06, null, az)); burst('white', 0.08, 'highpass', 6000, 0.7, 0.08, 0, az); },
    miss(az) { tone(180, 0.45, 'sawtooth', 0.11, 0, 90, az); burst('brown', 0.5, 'lowpass', 300, 0.7, 0.5, 0, az, 'fx', 0.01); },
    press(az) { tone(700, 0.04, 'square', 0.03, 0, null, az); },
    order(az) { tone(1320, 0.06, 'sine', 0.05, 0, null, az); },
    step(az) { [659.25, 987.77].forEach((f, i) => tone(f, 0.3, 'square', 0.07, i * 0.07, null, az)); },
    early() { tone(240, 0.2, 'square', 0.09); tone(200, 0.25, 'square', 0.08, 0.12); },
    cheer(az) { burst('pink', 0.7, 'bandpass', 1400, 0.5, 0.12, 0, az, 'fx', 0.08); },
    alarm(az) { for (let i = 0; i < 4; i++) { tone(880, 0.32, 'sawtooth', 0.12, i * 0.7, 660, az); } siren(az, 0.12); },
    cleared() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.6, 'triangle', 0.1, i * 0.1)); },
    failed(az) { tone(220, 1.4, 'sawtooth', 0.12, 0, 55, az); burst('brown', 1.8, 'lowpass', 200, 0.6, 1, 0.1, az, 'fx', 0.02); },
    power(on, az) { if (on) tone(80, 1.2, 'sawtooth', 0.1, 0, 220, az); else tone(220, 1.4, 'sawtooth', 0.12, 0, 40, az); },
    tick() { tone(2000, 0.03, 'square', 0.03); },
    thunder,
    fanfare() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone(f, 0.9, 'sawtooth', 0.06, i * 0.15); tone(f / 2, 0.9, 'triangle', 0.08, i * 0.15); }); },
    // intensity: 0 lobby, 1 brief, 2..3 shifts, 4 incident
    setIntensity(v) { mus.target = v; },
    update({ failing }) {
      if (!ctx || muted) return;
      musicUpdate();
      const now = ctx.currentTime;
      if (now > amb.next.car) { car(); amb.next.car = now + 3 + Math.random() * 6; }
      if (failing && failing.length && now > amb.next.siren) { siren(failing[Math.floor(Math.random() * failing.length)] * 60 + 30); amb.next.siren = now + 5 + Math.random() * 6; }
    },
  };
}
