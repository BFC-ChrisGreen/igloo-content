// FINAL DRAFT sound: a surround-aware mixer, café ambience, music that builds as time runs out,
// the owner's voice (voices.js) and foley for each station. Everything except the voice clips is
// generated in the browser, so the game stays one offline file.
//
// Directions are world azimuths in degrees, clockwise from the front of the scene (-z, the counter).
// Output is panned across the speakers of the detected layout (stereo, 5.1 or 7.1) with
// constant-power panning between the two nearest speakers, so in the Igloo each sound comes
// from where its object is on the wall.
import { VOICES } from './voices.js';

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
  // the kettle corner stands in for the café counter: counter, espresso (the kettle) and cups all come from there
  const P = { counter: 225, espresso: 225, fridge: 0, plan: 0, ethics: 60, phone: 104, pilot: 135, lit: 180, write: 225, method: 250, clock: 270, draft: 315, door: 165 };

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

  // ------------------------------------------------------------------ café ambience (starts on the first click)
  const amb = { next: {} };
  function startAmbience() {
    const t = ctx.currentTime;
    // room tone, everywhere
    const room = src('brown', true); place(chain(room, filt('lowpass', 220), gain(0.06)), 'amb', null); room.start(t);
    // the drinks fridge behind the counter: compressor hum and a little fan
    for (const [f, v] of [[50, 0.014], [100, 0.01], [150, 0.004]]) { const o = ctx.createOscillator(); o.frequency.value = f; place(chain(o, gain(v)), 'amb', P.fridge, 0.15); o.start(t); }
    const fan = src('pink', true); place(chain(fan, filt('bandpass', 700, 0.8), gain(0.018)), 'amb', P.fridge, 0.15); fan.start(t);
    // rain outside: a steady wash all round, a little heavier behind the group
    const rain = src('pink', true), rg = gain(0.05); place(chain(rain, filt('highpass', 900, 0.5), filt('lowpass', 7000), rg), 'amb', 270, 0.7); rain.start(t);
    const rumble = src('brown', true); place(chain(rumble, filt('lowpass', 160), gain(0.03)), 'amb', 270, 0.8); rumble.start(t);
    const now = ctx.currentTime;
    amb.next = { drop: now + 0.3, hiss: now + 6, cups: now + 3, tick: Math.ceil(now) + 0.02, car: now + 25 };
    // the storm layer, silent until the storm arrives: wind that gusts, heavy rain, and a deep sea roar
    const wind = src('pink', true), wf = filt('bandpass', 420, 0.7), wg = gain(0);
    const lfo = ctx.createOscillator(), lfoG = gain(260); lfo.frequency.value = 0.11; lfo.connect(lfoG); lfoG.connect(wf.frequency); lfo.start(t);
    place(chain(wind, wf, wg), 'amb', 180, 0.85); wind.start(t);
    const heavy = src('white', true), hg = gain(0); place(chain(heavy, filt('highpass', 1300, 0.5), filt('lowpass', 9000), hg), 'amb', null); heavy.start(t);
    const sea = src('brown', true), sg = gain(0); place(chain(sea, filt('lowpass', 260), sg), 'amb', 200, 0.6); sea.start(t);
    amb.storm = { wg, hg, sg, on: false };
    amb.next.thunder = now + 8;
  }
  function ambienceUpdate() {
    const t = ctx.currentTime, n = amb.next;
    // thunder in the storm: a crack, then a long rumble, from somewhere out to sea
    if (amb.storm && amb.storm.on && t > n.thunder) {
      n.thunder = t + 14 + Math.random() * 20;
      const az = 150 + Math.random() * 100;
      burst('white', 0.25, 'lowpass', 2500, 0.5, 0.35, 0, az, 'amb', 0.005);
      burst('brown', 3.5 + Math.random() * 2, 'lowpass', 160, 0.7, 1.6, 0.15, az, 'amb', 0.3);
    }
    // heavier drops on the glass, behind the group
    if (t > n.drop) { n.drop = t + 0.08 + Math.random() * 0.35; burst('white', 0.02, 'bandpass', 2500 + Math.random() * 3500, 2, 0.03 + Math.random() * 0.04, 0, 240 + Math.random() * 60, 'amb'); }
    // the espresso machine's boiler sighs now and then
    if (t > n.hiss) { n.hiss = t + 25 + Math.random() * 30; burst('white', 1.4 + Math.random(), 'highpass', 3000, 0.6, 0.1, 0, P.espresso, 'amb', 0.15); tone(120, 0.6, 'sine', 0.05, 0, 90, P.espresso, 'amb'); }
    // cups and spoons being tidied at the counter
    if (t > n.cups) { n.cups = t + 9 + Math.random() * 14; cups(P.counter + (Math.random() - 0.5) * 20); }
    // the wall clock, quietly
    if (t > n.tick) { n.tick += 1; const tk = Math.round(t) % 2; burst('white', 0.012, 'bandpass', tk ? 3200 : 2600, 6, 0.06, 0, P.clock, 'amb'); }
    // the odd car swishing past on the wet road
    if (t > n.car) { n.car = t + 40 + Math.random() * 50; car(); }
  }
  function cups(az) {
    for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) {
      const d = i * (0.08 + Math.random() * 0.15), f = 2800 + Math.random() * 1800;
      tone(f, 0.25, 'sine', 0.035, d, null, az, 'amb'); tone(f * 2.76, 0.12, 'sine', 0.015, d, null, az, 'amb');
      burst('white', 0.02, 'bandpass', 5000, 3, 0.05, d, az, 'amb');
    }
  }
  function car() {
    if (!live()) return;
    const t = ctx.currentTime, dur = 5, s = src('pink', true), f = filt('lowpass', 500, 0.6), g = gain(0);
    f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(2200, t + dur / 2); f.frequency.linearRampToValueAtTime(400, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + dur / 2); g.gain.linearRampToValueAtTime(0, t + dur);
    chain(s, f, g); const dir = Math.random() < 0.5 ? 1 : -1, h = place(g, 'amb', 270 - 50 * dir, 0.2);
    s.start(t, Math.random() * 3); s.stop(t + dur + 0.1);
    const t0 = performance.now(), mv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / (dur * 1000)); h.set(270 - 50 * dir + 100 * dir * k); if (k >= 1) clearInterval(mv); }, 100);
    later(h, dur);
  }

  // ------------------------------------------------------------------ music: soft café keys that build as time runs out
  // D major lo-fi loop: Dmaj7, Bm7, Em7, A7 (two bars each)
  const CHORDS = [[146.83, 185.0, 220.0, 277.18], [123.47, 146.83, 185.0, 220.0], [164.81, 196.0, 246.94, 293.66], [110.0, 138.59, 164.81, 196.0]];
  const ROOTS = [73.42, 61.74, 82.41, 55.0];
  const MEL = [587.33, 659.25, 739.99, 880.0, 739.99, 659.25, 587.33, 493.88];
  const BPM = [72, 78, 88, 100];
  const mus = { on: false, level: 0, next: 0, step: 0, duck: 1, ended: false, count: {} };
  function startMusic() {
    if (mus.on) return;
    mus.on = true;
    mus.out = gain(0); mus.duckG = gain(1); chain(mus.out, mus.duckG); place(mus.duckG, 'music', null);
    mus.out.gain.linearRampToValueAtTime(1, ctx.currentTime + 4);
    mus.next = ctx.currentTime + 0.4; mus.step = 0;
  }
  function ep(f, t, dur, vol) { // a soft electric-piano note: sine with a quick bell partial and gentle tremolo
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = gain(0), g2 = gain(0), lp = filt('lowpass', 2600);
    o.frequency.value = f; o2.frequency.value = f * 4.01;
    env(g, t, 0.006, vol, dur); env(g2, t, 0.002, vol * 0.25, 0.25);
    chain(o, g, lp); chain(o2, g2, lp); lp.connect(mus.out);
    o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + 0.4);
  }
  function pad(fs, t, dur) { // a soft sustained bed under the keys, so the music never drops right out
    const g = gain(0), lp = filt('lowpass', 900, 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 1.2); g.gain.setValueAtTime(0.03, t + dur - 1); g.gain.linearRampToValueAtTime(0, t + dur + 0.6);
    chain(lp, g, mus.out);
    fs.forEach((f, i) => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = (i % 2 ? 6 : -6); o.connect(lp); o.start(t); o.stop(t + dur + 0.7); });
  }
  function drum(kind, t, v) {
    mus.count[kind] = (mus.count[kind] || 0) + 1;
    if (kind === 'kick') { const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15); env(g, t, 0.003, v, 0.22); chain(o, g, mus.out); o.start(t); o.stop(t + 0.3); }
    else { const n = src('white'), g = gain(0); env(g, t, 0.002, v, kind === 'hat' ? 0.035 : 0.12); chain(n, filt(kind === 'hat' ? 'highpass' : 'bandpass', kind === 'hat' ? 7500 : 1800, kind === 'hat' ? 0.7 : 0.9), g, mus.out); n.start(t, Math.random() * 3, 0.2); }
  }
  function musicUpdate(state) {
    if (!mus.on || mus.ended) return;
    const left = state.left;
    mus.level = !state.started ? 0 : left <= 60 ? 3 : left <= 300 ? 2 : left <= 600 ? 1 : 0;
    // duck under the owner's voice, and right down while paused
    const duck = state.paused ? 0.2 : speaking ? 0.35 : 1;
    if (duck !== mus.duck) { mus.duck = duck; mus.duckG.gain.setTargetAtTime(duck, ctx.currentTime, 0.25); }
    const L = mus.level, t = ctx.currentTime, eighth = 30 / BPM[L];
    while (mus.next < t + 0.3) {
      const b = mus.next, s = mus.step++, bar = Math.floor(s / 8), ci = Math.floor(bar / 2) % 4, pos = s % 8;
      const swing = pos % 2 ? eighth * 0.12 : 0, at = b + swing;
      if (pos === 0) { CHORDS[ci].forEach((f, i) => ep(f, at + i * 0.012, eighth * 5, 0.13)); if (bar % 2 === 0) pad(CHORDS[ci], at, eighth * 16); }
      if (pos === 3) CHORDS[ci].slice(1).forEach((f) => ep(f, at, eighth * 2, 0.07));
      if (pos === 6 && bar % 2) ep(MEL[(bar * 3) % MEL.length], at, eighth * 3, 0.08);
      if (L >= 1) {
        if (pos === 0 || pos === 5) { ep(ROOTS[ci], at, eighth * 2.5, 0.12); mus.count.bass = (mus.count.bass || 0) + 1; }
        drum('hat', at, pos % 2 ? 0.03 : 0.018);
      }
      if (L >= 2) { if (pos === 0 || pos === 4 || (pos === 7 && bar % 2)) drum('kick', at, 0.35); if (pos === 2 || pos === 6) drum('snare', at, 0.07); }
      if (L >= 3 && pos % 4 === 0) { // heartbeat in the last minute
        mus.count.heart = (mus.count.heart || 0) + 1;
        for (const [dt, v] of [[0, 0.32], [0.22, 0.2]]) { const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(70, at + dt); o.frequency.exponentialRampToValueAtTime(38, at + dt + 0.18); env(g, at + dt, 0.005, v, 0.2); chain(o, g, mus.out); o.start(at + dt); o.stop(at + dt + 0.3); }
      }
      mus.next += eighth;
    }
  }
  function endMusic(won) {
    if (!mus.on || mus.ended) return;
    mus.ended = true;
    const t = ctx.currentTime;
    mus.out.gain.setTargetAtTime(0, t, 0.4);
    const g = gain(1); place(g, 'music', null);
    const notes = won ? [146.83, 185.0, 220.0, 277.18, 329.63, 440.0] : [146.83, 174.61, 220.0, 261.63];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), e = gain(0), tt = t + 0.3 + i * (won ? 0.14 : 0.3);
      o.type = won ? 'triangle' : 'sine'; o.frequency.value = f; env(e, tt, 0.01, 0.07, won ? 4 : 3);
      chain(o, filt('lowpass', 2200), e, g); o.start(tt); o.stop(tt + 4.5);
    });
  }

  // ------------------------------------------------------------------ the owner's voice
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
  // a phone line: band-limited and lightly driven, as if she's on the café phone or leaving a voice note
  function phoneChain(s, light) {
    const ws = ctx.createWaveShaper(), c = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * (light ? 1.3 : 1.8)); }
    ws.curve = c;
    return chain(s, filt('highpass', light ? 260 : 360), filt('lowpass', light ? 4200 : 3400), gain(1.5), ws, gain(1.6));
  }
  function pump() {
    if (speaking || !vq.length || !ctx) return;
    const v = vq[0];
    if (!buffers[v.id]) return; // still decoding: tried again when it's ready
    vq.shift();
    if (muted && !v.always) { v.done && v.done(); return pump(); }
    const s = ctx.createBufferSource(); s.buffer = buffers[v.id];
    const h = place(phoneChain(s, v.light), 'voice', v.az ?? P.phone, 0.15);
    const lead = v.ring ? 1.4 : 0.15, t0 = ctx.currentTime + lead;
    if (v.ring) notify(v.az ?? P.phone);
    s.start(t0);
    speaking = { id: v.id, s, h };
    const meta = VOICES[v.id];
    setTimeout(() => { if (speaking && speaking.s === s) onSub(meta.who, meta.text, s.buffer.duration); }, lead * 1000);
    s.onended = () => { h.dispose(); if (speaking && speaking.s === s) { speaking = null; onSub(null); } v.done && v.done(); setTimeout(pump, 600); };
  }
  // a message alert from the phone before she speaks
  function notify(az) { [[880, 0], [1174.66, 0.16], [1318.5, 0.32]].forEach(([f, d]) => tone(f, 0.35, 'sine', 0.12, d, null, az, 'voice')); }
  function speak(id, opt = {}) { if (!VOICES[id] || !ensure()) return; vq.push({ id, ...opt }); pump(); }
  function stopVoice() { vq.length = 0; if (speaking) { try { speaking.s.stop(); } catch (e) { /* stopped */ } } }

  // ------------------------------------------------------------------ foley for each station (played where the object is)
  const STATION = {
    till(az) { // the cash drawer: a beep, a bell and the drawer sliding out
      tone(2400, 0.08, 'square', 0.04, 0, null, az);
      tone(2093, 0.9, 'sine', 0.11, 0.08, null, az); tone(2093 * 2.4, 0.5, 'sine', 0.04, 0.08, null, az);
      burst('brown', 0.35, 'lowpass', 900, 0.8, 0.5, 0.12, az, 'fx', 0.02); burst('white', 0.05, 'bandpass', 2000, 1.5, 0.25, 0.42, az);
    },
    paper(az) { for (let i = 0; i < 5; i++) burst('white', 0.08 + Math.random() * 0.12, 'bandpass', 2500 + Math.random() * 3000, 0.9, 0.12 + Math.random() * 0.08, i * 0.09 + Math.random() * 0.05, az); },
    shoebox(az) { burst('brown', 0.25, 'lowpass', 500, 0.7, 0.5, 0, az, 'fx', 0.01); STATION.paper(az); },
    cork(az) { STATION.paper(az); burst('white', 0.015, 'bandpass', 4200, 3, 0.2, 0.35, az); },
    typing(az) { for (let i = 0; i < 9; i++) { const d = i * (0.07 + Math.random() * 0.06); burst('white', 0.02, 'bandpass', 2400 + Math.random() * 1500, 2.5, 0.22, d, az); burst('brown', 0.03, 'lowpass', 400, 0.7, 0.18, d, az); } },
    tv(az) { // an old telly clicking on: a thunk, a whine and a puff of static
      burst('brown', 0.12, 'lowpass', 300, 0.7, 0.6, 0, az); tone(15600, 1.2, 'sine', 0.01, 0.05, null, az);
      burst('white', 0.5, 'bandpass', 3000, 0.4, 0.14, 0.08, az, 'fx', 0.05); tone(60, 0.4, 'sine', 0.06, 0.08, null, az);
    },
    phone(az) { burst('brown', 0.08, 'lowpass', 600, 0.7, 0.5, 0, az); tone(425, 0.25, 'sine', 0.04, 0.12, null, az); },
    banner(az) { burst('pink', 0.35, 'bandpass', 900, 0.6, 0.18, 0, az, 'fx', 0.05); burst('pink', 0.25, 'bandpass', 1400, 0.6, 0.12, 0.2, az, 'fx', 0.04); },
    ring(az) { // a UK double ring, three times, to send the group to the voicemail
      for (let r = 0; r < 3; r++) for (const d of [0, 0.6]) for (const f of [400, 450]) tone(f, 0.4, 'sine', 0.07, r * 3 + d, null, az);
    },
    clock(az) { burst('white', 0.015, 'bandpass', 3000, 6, 0.25, 0, az); burst('white', 0.015, 'bandpass', 2400, 6, 0.25, 0.5, az); },
  };
  const OPEN = { plan: 'paper', ethics: 'shoebox', method: 'typing', lit: 'cork', pilot: 'paper', write: 'paper', draft: 'typing', phone: 'phone', clock: 'clock' };
  function stamp(az) { // a rubber stamp coming down on a completed station
    burst('brown', 0.18, 'lowpass', 400, 0.8, 0.9, 0, az, 'fx', 0.003); tone(110, 0.2, 'sine', 0.35, 0, 55, az);
    burst('white', 0.04, 'bandpass', 1500, 1, 0.3, 0, az);
    [880, 1108.73, 1318.5].forEach((f, i) => tone(f, 0.45, 'sine', 0.08, 0.2 + i * 0.08, null, az));
  }

  // ------------------------------------------------------------------ public
  return {
    unlock: ensure,
    toggleMute() {
      muted = !muted;
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.05);
      return muted;
    },
    get muted() { return muted; },
    setPlaces(p) { Object.assign(P, p); },
    place: (k) => P[k],

    click() { tone(1400, 0.05, 'square', 0.035); },
    key() { tone(900, 0.06, 'sine', 0.09); burst('white', 0.025, 'bandpass', 3000, 1.5, 0.1); },
    open() { tone(520, 0.08, 'sine', 0.05); tone(780, 0.1, 'sine', 0.04, 0.05); },
    error() { tone(190, 0.35, 'square', 0.1); tone(140, 0.4, 'square', 0.08, 0.12); },
    good() { [660, 880, 1320].forEach((f, i) => tone(f, 0.25, 'sine', 0.11, i * 0.09)); },
    win() { [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => tone(f, 0.7, 'triangle', 0.12, i * 0.13)); },
    lose() { tone(300, 1.6, 'sawtooth', 0.08, 0, 60); },
    tick() { tone(1800, 0.03, 'square', 0.035, 0, null, P.clock); },
    // the object the group just clicked, from where it is in the room
    station(id) {
      if (id.startsWith('site:')) return STATION.banner(P[id] ?? null);
      const k = OPEN[id]; if (k) STATION[k](P[id] ?? null);
    },
    stamp(k) { stamp(P[k] ?? null); },
    ring() { STATION.ring(P.phone); },
    // the storm arriving (and passing): fades the wind, the heavy rain and the sea in or out
    storm(on) {
      if (!ensure() || !amb.storm) return;
      amb.storm.on = on;
      const t = ctx.currentTime, k = on ? 1 : 0;
      amb.storm.wg.gain.setTargetAtTime(0.16 * k, t, on ? 1.5 : 3);
      amb.storm.hg.gain.setTargetAtTime(0.06 * k, t, on ? 1.5 : 3);
      amb.storm.sg.gain.setTargetAtTime(0.12 * k, t, on ? 2 : 3);
      if (on) { amb.next.thunder = t + 1.5; burst('brown', 1.2, 'lowpass', 120, 0.7, 1.2, 0, null, 'amb', 0.01); }
    },
    speak, stopVoice,
    get music() { return { level: mus.level, count: { ...mus.count } }; },
    get speakingId() { return speaking ? speaking.id : null; },
    voiceReady: (id) => !!buffers[id],
    endGame(won) { endMusic(won); },
    update(state) {
      if (!ctx) return;
      if (!muted) ambienceUpdate();
      musicUpdate(state);
      const L = listener(); if (L !== this._L) { this._L = L; spatials.forEach((h) => pan(h, true)); }
    },
    // test hook: a meter on the master output
    tap() { if (!ensure()) return null; const an = ctx.createAnalyser(); an.fftSize = 2048; master.connect(an); return an; },
    tapBus(k) { if (!ensure()) return null; const an = ctx.createAnalyser(); an.fftSize = 2048; bus[k].connect(an); return an; },
  };
}
