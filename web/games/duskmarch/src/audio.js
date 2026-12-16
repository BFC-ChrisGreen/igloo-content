// Duskmarch sound: a surround-aware mixer, regional ambience, a fantasy score, combat foley and voiced events.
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
const BASE = { music: 0.85, amb: 1.3, fx: 1.4, voice: 0.7 };
const MASTER = 1.8; // louder overall; a soft limiter after the master stops it clipping

export function createAudio(opts = {}) {
  const listener = opts.listener || (() => 0); // degrees to subtract from world azimuths
  const onSub = opts.subtitle || (() => {});
  let ctx = null, master = null, muted = false, layoutKey = 'auto', layout = LAYOUTS.stereo, maxCh = 2;
  const settings = { layout: 'auto', turn: 0, levels: { music: 2, amb: 3, fx: 3, voice: 3 } };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('duskmarch-audio') || '{}')); } catch (e) { /* storage unavailable */ }
  const save = () => { try { localStorage.setItem('duskmarch-audio', JSON.stringify(settings)); } catch (e) { /* ignore */ } };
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

  // ------------------------------------------------------------------ ambience by region, crossfaded (starts on first click)
  const amb = { region: 'valley', g: {}, next: {} };
  const REGIONS = ['valley', 'desert', 'coast', 'town'];
  // a looping noise bed with a slow swell, everywhere around the room
  function bed(into, kind, type, f, Q, vol, rate, depth) {
    const t = ctx.currentTime, n = src(kind, true), g = gain(vol);
    chain(n, filt(type, f, Q), g, into); n.start(t, Math.random() * 3);
    if (rate) { const l = ctx.createOscillator(), d = gain(vol * depth); l.frequency.value = rate; l.connect(d); d.connect(g.gain); l.start(t); }
    return g;
  }
  function startAmbience() {
    const t = ctx.currentTime;
    for (const r of REGIONS) { amb.g[r] = gain(r === amb.region ? 1 : 0); place(amb.g[r], 'amb', null); amb.next[r] = t + 1 + Math.random() * 2; }
    // valley: soft wind in the grass
    bed(amb.g.valley, 'pink', 'bandpass', 520, 0.5, 0.11, 0.07, 0.6);
    bed(amb.g.valley, 'pink', 'highpass', 3800, 0.4, 0.018, 0.11, 0.5);
    // desert: dry gusts and sand hiss
    bed(amb.g.desert, 'pink', 'bandpass', 340, 0.7, 0.16, 0.09, 0.85);
    bed(amb.g.desert, 'white', 'highpass', 5200, 0.5, 0.03, 0.13, 0.7);
    bed(amb.g.desert, 'brown', 'lowpass', 160, 0.7, 0.09, 0.05, 0.5);
    // coast: waves washing in and out, and the hiss of the foam
    bed(amb.g.coast, 'brown', 'lowpass', 520, 0.6, 0.28, 0.11, 0.9);
    bed(amb.g.coast, 'pink', 'highpass', 1600, 0.5, 0.05, 0.11, 0.95);
    // town: the murmur of a crowd
    bed(amb.g.town, 'pink', 'bandpass', 650, 1.4, 0.09, 0.3, 0.4);
    bed(amb.g.town, 'pink', 'bandpass', 1300, 1.8, 0.045, 0.43, 0.5);
    bed(amb.g.town, 'brown', 'lowpass', 220, 0.7, 0.05, 0, 0);
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function weighted(region) { return amb.g[region] ? amb.g[region].gain.value : 0; }
  function ambienceUpdate() {
    const t = ctx.currentTime, w = (r) => weighted(r);
    if (w('valley') > 0.2 && t > amb.next.valley) {
      amb.next.valley = t + rnd(0.8, 3);
      const a = rnd(0, 360), v = w('valley');
      if (Math.random() < 0.65) { const g = gain(v); const h = place(g, 'amb', a); later(h, 2); const base = rnd(2600, 4200), n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const o = ctx.createOscillator(), e = gain(0), tt = t + i * rnd(0.09, 0.16); o.frequency.setValueAtTime(base, tt); o.frequency.exponentialRampToValueAtTime(base * rnd(1.2, 1.6), tt + 0.06); env(e, tt, 0.005, 0.06, 0.08); chain(o, e, g); o.start(tt); o.stop(tt + 0.15); } }
      else { const g = gain(v); const h = place(g, 'amb', a); later(h, 1.5); for (let i = 0; i < 6; i++) { const o = ctx.createOscillator(), e = gain(0), tt = t + i * 0.055; o.frequency.value = 4600 + Math.random() * 200; env(e, tt, 0.003, 0.025, 0.035); chain(o, e, g); o.start(tt); o.stop(tt + 0.05); } }
    }
    if (w('desert') > 0.2 && t > amb.next.desert) { amb.next.desert = t + rnd(5, 11); burst('pink', rnd(2.5, 4.5), 'bandpass', rnd(250, 600), 0.6, 0.22 * w('desert'), 0, rnd(0, 360), 'amb', 1.2); }
    if (w('coast') > 0.2 && t > amb.next.coast) {
      amb.next.coast = t + rnd(3, 7);
      const az = rnd(0, 360), v = w('coast'), g = gain(v), h = place(g, 'amb', az); later(h, 2.5);
      const o = ctx.createOscillator(), e = gain(0); o.type = 'triangle'; o.frequency.setValueAtTime(1700, t); o.frequency.exponentialRampToValueAtTime(1100, t + 0.35); o.frequency.exponentialRampToValueAtTime(1500, t + 0.6);
      env(e, t, 0.03, 0.05, 0.6); chain(o, filt('bandpass', 1400, 2), e, g); o.start(t); o.stop(t + 0.8);
      burst('brown', 2.2, 'lowpass', 900, 0.7, 0.3 * v, 0, rnd(0, 360), 'amb', 0.6);
    }
    if (w('town') > 0.2 && t > amb.next.town) { // a smith's hammer somewhere in town
      amb.next.town = t + rnd(2.5, 6);
      const az = rnd(0, 360), v = w('town') * 0.6;
      for (let i = 0; i < 3; i++) { tone(rnd(1900, 2300), 0.35, 'triangle', 0.05 * v, i * 0.45, null, az, 'amb'); burst('white', 0.04, 'bandpass', 3200, 2, 0.12 * v, i * 0.45, az, 'amb'); }
    }
  }
  function setRegion(r) {
    if (!REGIONS.includes(r) || r === amb.region || !amb.g.valley) { if (REGIONS.includes(r)) amb.region = r; return; }
    amb.region = r;
    for (const k of REGIONS) amb.g[k].gain.setTargetAtTime(k === r ? 1 : 0, ctx.currentTime, 1.2);
  }

  // ------------------------------------------------------------------ music: a warm score in D dorian, with a combat layer
  const mus = { on: false, level: 0, nextBeat: 0, step: 0, oscs: [], riding: false };
  const BPM = [66, 72, 80, 104, 116];
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // chords (MIDI): Dm, C, G, Am, Dm, F, C, Am... dorian colour from the G major chord (B natural)
  const PROG = [[50, 57, 62, 65], [48, 55, 60, 64], [43, 50, 59, 62], [45, 52, 60, 64], [50, 57, 62, 65], [41, 53, 57, 60], [48, 55, 60, 67], [45, 52, 57, 64]];
  const SCALE = [62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81];
  function startMusic() {
    if (mus.on || !ensure()) return;
    mus.on = true; mus.ended = false;
    const t = ctx.currentTime;
    mus.out = gain(0); mus.out.gain.linearRampToValueAtTime(1, t + 4); mus.duck = gain(1); chain(mus.out, mus.duck); place(mus.duck, 'music', null);
    mus.explore = gain(1); mus.explore.connect(mus.out);
    mus.combat = gain(0); mus.combat.connect(mus.out);
    // pad strings: four voices, each two detuned saws, through a slowly breathing lowpass
    mus.padF = filt('lowpass', 900, 0.8); mus.padG = gain(0.05); chain(mus.padF, mus.padG, mus.out);
    mus.pad = PROG[0].map((m) => [-7, 7].map((d) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = d; o.connect(mus.padF); o.start(t); mus.oscs.push(o); return o; }));
    const lfo = ctx.createOscillator(), depth = gain(260); lfo.frequency.value = 0.05; lfo.connect(depth); depth.connect(mus.padF.frequency); lfo.start(t); mus.oscs.push(lfo);
    mus.nextBeat = t + 0.4; mus.step = 0; mus.flute = 8;
  }
  function pluck(f, t, vol, into) { // a harp-like pluck
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = gain(0), lp = filt('lowpass', 3200, 0.7);
    o.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2; const g2 = gain(0.3);
    lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.8);
    env(g, t, 0.003, vol, 1.4); chain(o, lp); chain(o2, g2, lp); chain(lp, g, into); o.start(t); o2.start(t); o.stop(t + 1.5); o2.stop(t + 1.5);
  }
  function flute(f, t, dur, vol) {
    const o = ctx.createOscillator(), vib = ctx.createOscillator(), vd = gain(f * 0.012), g = gain(0), br = src('white'), bg = gain(0);
    o.frequency.value = f; vib.frequency.value = 5.2; vib.connect(vd); vd.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.12); g.gain.setValueAtTime(vol, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    env(bg, t, 0.05, vol * 0.25, dur * 0.6);
    chain(o, filt('lowpass', 2600, 0.7), g, mus.explore); chain(br, filt('bandpass', f * 2, 3), bg, mus.explore);
    o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05); br.start(t, Math.random() * 3, dur + 0.1);
  }
  function taiko(t, vol, into) {
    const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    env(g, t, 0.003, vol, 0.45); chain(o, g, into); o.start(t); o.stop(t + 0.55);
    const n = src('brown'), ng = gain(0); env(ng, t, 0.002, vol * 0.8, 0.12); chain(n, filt('lowpass', 600, 0.7), ng, into); n.start(t, Math.random() * 3, 0.2);
  }
  function brass(f, t, dur, vol) {
    const g = gain(0), lp = filt('lowpass', 400, 2);
    lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(2200, t + 0.08); lp.frequency.exponentialRampToValueAtTime(600, t + dur);
    for (const d of [-6, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur + 0.1); }
    env(g, t, 0.02, vol, dur); chain(lp, g, mus.combat);
  }
  function bowed(f, t, dur, vol, into) {
    const o = ctx.createOscillator(), g = gain(0); o.type = 'sawtooth'; o.frequency.value = f;
    env(g, t, 0.01, vol, dur); chain(o, filt('lowpass', 1100, 1.2), g, into); o.start(t); o.stop(t + dur + 0.05);
  }
  function musicUpdate(state) {
    if (!mus.on || mus.ended) return;
    const L = Math.max(0, Math.min(4, state.level | 0));
    const t = ctx.currentTime;
    if (L !== mus.level) {
      mus.level = L;
      mus.combat.gain.setTargetAtTime(L >= 3 ? 1 : 0, t, L >= 3 ? 0.4 : 1.2);
      mus.explore.gain.setTargetAtTime(L >= 3 ? 0.45 : 1, t, 1);
      mus.padF.frequency.setTargetAtTime([700, 900, 1000, 1400, 1800][L], t, 1.5);
    }
    mus.riding = !!state.riding;
    mus.duck.gain.setTargetAtTime(speaking ? 0.4 : 1, t, 0.25);
    const eighth = 30 / BPM[L];
    while (mus.nextBeat < t + 0.25) {
      const b = mus.nextBeat, s = mus.step++, bar = Math.floor(s / 8), ch = PROG[Math.floor(bar / 2) % PROG.length], pos = s % 8;
      if (s % 16 === 0) mus.pad.forEach((pair, i) => pair.forEach((o) => o.frequency.setTargetAtTime(hz(ch[i]), b, 0.12)));
      // harp: arpeggio across the chord, sparse when idle
      const harpVol = L === 0 ? 0.05 : 0.065;
      if (L >= 1 || pos % 2 === 0) { const order = [0, 1, 2, 3, 2, 1, 2, 3], m = ch[order[pos]] + 12 + (pos >= 4 && L >= 2 ? 12 : 0); pluck(hz(m), b, harpVol, mus.explore); }
      // a soft bass on the bar
      if (pos === 0) bowed(hz(ch[0] - 12), b, eighth * 7.5, 0.06, mus.explore);
      // the flute: an occasional phrase while exploring
      if (L >= 1 && L <= 2 && pos === 0 && bar % 8 === 4) {
        let k = 4 + Math.floor(Math.random() * 3), tt = b;
        for (let i = 0; i < 5; i++) { const d = eighth * [2, 1, 1, 3, 4][i]; flute(hz(SCALE[k]), tt, d * 0.98, 0.05); tt += d; k = Math.max(0, Math.min(SCALE.length - 1, k + [1, -1, 2, -2, 1, -1][Math.floor(Math.random() * 6)])); }
      }
      // riding: a light frame drum at a canter
      if (mus.riding && L <= 2 && (pos === 0 || pos === 3 || pos === 6)) { const n = src('pink'), g = gain(0); env(g, b, 0.002, 0.08, 0.1); chain(n, filt('bandpass', 380, 1.2), g, mus.explore); n.start(b, Math.random() * 3, 0.15); }
      // danger: a low pulse
      if (L === 2 && pos % 4 === 0) taiko(b, 0.12, mus.explore);
      // combat layer: taiko, brass stabs, a driving ostinato
      if (L >= 3 || mus.combat.gain.value > 0.02) {
        if ([0, 3, 4, 6].includes(pos) || (L >= 4 && pos % 2 === 1)) taiko(b, pos === 0 ? 0.5 : 0.3, mus.combat);
        if (pos === 0 && bar % 2 === 0) { brass(hz(ch[0]), b, eighth * 3, 0.09); brass(hz(ch[1]), b, eighth * 3, 0.07); }
        if (pos === 6 && bar % 2 === 1) brass(hz(ch[2]), b, eighth * 1.8, 0.07);
        bowed(hz(ch[pos % 2 ? 1 : 0]), b, eighth * 0.8, 0.05, mus.combat);
        if (L >= 4) bowed(hz(ch[2] + 12), b, eighth * 0.6, 0.03, mus.combat);
      }
      mus.nextBeat += eighth;
    }
  }
  function endMusic() {
    if (!mus.on || mus.ended) return;
    mus.ended = true;
    const t = ctx.currentTime;
    mus.out.gain.setTargetAtTime(0, t, 0.8);
    setTimeout(() => { mus.oscs.forEach((o) => { try { o.stop(); } catch (e) { /* stopped */ } }); mus.on = false; }, 6000);
  }
  function fanfare() {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + 0.1;
    const out = gain(1); place(out, 'music', null);
    [[62, 0, 0.25], [66, 0.22, 0.25], [69, 0.44, 0.25], [74, 0.66, 1.6]].forEach(([m, d, dur]) => {
      const g = gain(0), lp = filt('lowpass', 2400, 1); env(g, t + d, 0.02, 0.16, dur);
      for (const dt of [-5, 5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = dt; o.connect(lp); o.start(t + d); o.stop(t + d + dur + 0.1); }
      chain(lp, g, out);
    });
    [50, 62, 66, 69].forEach((m) => { const o = ctx.createOscillator(), g = gain(0); o.type = 'triangle'; o.frequency.value = hz(m); g.gain.setValueAtTime(0, t + 0.66); g.gain.linearRampToValueAtTime(0.08, t + 1); g.gain.setTargetAtTime(0, t + 2.5, 0.8); chain(o, g, out); o.start(t + 0.66); o.stop(t + 6); });
    [74, 78, 81, 86].forEach((m, i) => pluck(hz(m), t + 0.7 + i * 0.08, 0.08, out));
    taiko(t + 0.66, 0.4, out);
    later({ dispose() { try { out.disconnect(); } catch (e) { /* gone */ } } }, 7);
  }
  function cadence() {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + 0.1, out = gain(1); place(out, 'music', null);
    [[[43, 55, 58, 62], 0], [[45, 52, 57, 61], 1.4], [[38, 50, 53, 57], 2.8]].forEach(([ch, d]) => ch.forEach((m) => {
      const o = ctx.createOscillator(), g = gain(0); o.type = 'sawtooth'; o.frequency.value = hz(m);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.linearRampToValueAtTime(0.05, t + d + 0.4); g.gain.setTargetAtTime(0, t + d + (d > 2 ? 2.5 : 1.3), 0.4);
      chain(o, filt('lowpass', 700, 0.7), g, out); o.start(t + d); o.stop(t + d + 5);
    }));
    taiko(t + 2.8, 0.25, out);
  }

  // ------------------------------------------------------------------ voices
  const vq = []; let speaking = null;
  function decodeVoices() {
    for (const [id, v] of Object.entries(VOICES)) {
      if (!v.src) continue; // caption only until the voice is synthesised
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
    if (style === 'guard') { const pre = chain(s, filt('highpass', 140), filt('lowpass', 5000)), out = gain(1.5); pre.connect(out); for (const [dt, v] of [[0.07, 0.25], [0.15, 0.15]]) { const d = ctx.createDelay(1); d.delayTime.value = dt; chain(pre, d, gain(v), out); } return out; }
    return s;
  }
  function pump() {
    if (speaking || !vq.length || !ctx) return;
    const v = vq[0];
    if (!VOICES[v.id] || !VOICES[v.id].src) { // no recording: a chime and the caption, timed for reading
      vq.shift();
      const meta = VOICES[v.id] || { who: '', text: '' }, dur = Math.max(2.5, meta.text.length / 14);
      chime(null, ctx.currentTime); onSub(meta.who, meta.text, null, dur);
      speaking = { id: v.id, s: { stop() {} }, h: null, end: ctx.currentTime + dur };
      setTimeout(() => { if (speaking && speaking.id === v.id) speaking = null; v.done && v.done(); pump(); }, dur * 1000 + 400);
      return;
    }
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
  // a shout plays straight away (not queued behind the handler), from where it happens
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

  // ------------------------------------------------------------------ foley: fx(name, az = 0, vol = 1)
  const FX = {
    swing: (az, v) => { burst('white', 0.18, 'bandpass', 1400, 0.9, 0.35 * v, 0, az, 'fx', 0.04); burst('pink', 0.14, 'bandpass', 700, 1.2, 0.2 * v, 0.02, az, 'fx', 0.03); },
    hit: (az, v) => { burst('brown', 0.16, 'lowpass', 900, 0.8, 1.1 * v, 0, az); burst('white', 0.07, 'bandpass', 2400, 1.1, 0.45 * v, 0, az); tone(130, 0.14, 'sine', 0.4 * v, 0, 60, az); },
    crit: (az, v) => { FX.hit(az, v * 1.2); tone(1568, 0.7, 'triangle', 0.1 * v, 0.02, null, az); tone(2349, 0.6, 'sine', 0.06 * v, 0.04, null, az); burst('white', 0.25, 'highpass', 4000, 0.7, 0.2 * v, 0, az); },
    hurt: (az, v) => { tone(160, 0.22, 'sawtooth', 0.22 * v, 0, 80, az); burst('brown', 0.25, 'lowpass', 500, 0.8, 1.0 * v, 0, az); tone(240, 0.12, 'square', 0.05 * v, 0.02, 120, az); },
    enemyDie: (az, v) => { tone(220, 0.6, 'sawtooth', 0.12 * v, 0, 55, az); burst('brown', 0.5, 'lowpass', 600, 0.7, 0.7 * v, 0.05, az, 'fx', 0.02); burst('white', 0.4, 'highpass', 3000, 0.6, 0.08 * v, 0.1, az, 'fx', 0.1); },
    wolf: (az, v) => {
      if (Math.random() < 0.4) { const g = gain(0), h = place(g, 'fx', az); later(h, 2.4); const t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(); o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(620, t + 0.5); o.frequency.linearRampToValueAtTime(540, t + 1.6); o.frequency.linearRampToValueAtTime(380, t + 2); o2.frequency.value = 5; const d = gain(8); o2.connect(d); d.connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13 * v, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + 2.1); chain(o, filt('lowpass', 1500), g); o.start(t); o2.start(t); o.stop(t + 2.2); o2.stop(t + 2.2); }
      else { const t = ctx.currentTime, g = gain(0), h = place(g, 'fx', az); later(h, 1.2); const n = src('brown'), am = ctx.createOscillator(), ad = gain(0.5); am.frequency.value = 28; am.connect(ad); ad.connect(g.gain); env(g, t, 0.05, 0.8 * v, 0.8); chain(n, filt('bandpass', 260, 2), g); n.start(t, Math.random() * 3, 1); am.start(t); am.stop(t + 1); }
    },
    imp: (az, v) => { for (let i = 0; i < 5; i++) tone(rnd(1400, 2600), 0.05, 'square', 0.05 * v, i * rnd(0.05, 0.09), rnd(900, 3200), az); },
    bandit: (az, v) => { burst('pink', 0.45, 'bandpass', 600, 2.5, 0.5 * v, 0, az, 'fx', 0.03); tone(180, 0.4, 'sawtooth', 0.08 * v, 0, 140, az); burst('pink', 0.3, 'bandpass', 1100, 3, 0.25 * v, 0.05, az, 'fx', 0.03); },
    dodge: (az, v) => { burst('pink', 0.22, 'bandpass', 900, 0.7, 0.3 * v, 0, az, 'fx', 0.06); burst('brown', 0.12, 'lowpass', 400, 0.7, 0.4 * v, 0.15, az); },
    skill: (az, v) => { burst('white', 0.5, 'bandpass', 2200, 0.6, 0.4 * v, 0, az, 'fx', 0.08); [880, 1175, 1568, 2093].forEach((f, i) => tone(f, 0.6, 'sine', 0.07 * v, i * 0.05, f * 1.5, az)); tone(110, 0.5, 'sawtooth', 0.12 * v, 0, 55, az); },
    step: (az, v) => { burst('brown', 0.1, 'lowpass', 420 + 400 * Math.min(1, v), 0.8, 0.6 * Math.min(1.2, v), 0, az); burst('white', 0.05, 'bandpass', 2200 + 2200 * Math.min(1, v), 1, 0.12 * v, 0.01, az); },
    hoof: (az, v) => { burst('brown', 0.08, 'lowpass', 700, 0.9, 0.9 * v, 0, az); tone(180, 0.06, 'sine', 0.2 * v, 0, 120, az); },
    neigh: (az, v) => { const t = ctx.currentTime, g = gain(0), h = place(g, 'fx', az); later(h, 1.6); const o = ctx.createOscillator(), vib = ctx.createOscillator(), vd = gain(60); o.type = 'sawtooth'; o.frequency.setValueAtTime(700, t); o.frequency.linearRampToValueAtTime(900, t + 0.3); o.frequency.exponentialRampToValueAtTime(300, t + 1.2); vib.frequency.value = 22; vib.connect(vd); vd.connect(o.frequency); env(g, t, 0.05, 0.12 * v, 1.2); chain(o, filt('bandpass', 1200, 1.5), g); o.start(t); vib.start(t); o.stop(t + 1.3); vib.stop(t + 1.3); },
    coin: (az, v) => { for (let i = 0; i < 5; i++) { const f = rnd(3200, 5200); tone(f, 0.18, 'triangle', 0.07 * v, i * rnd(0.03, 0.07), null, az); tone(f * 1.48, 0.1, 'sine', 0.03 * v, i * 0.05, null, az); } },
    buy: (az, v) => { FX.coin(az, v * 0.8); tone(660, 0.15, 'triangle', 0.1 * v, 0.1, null, az); tone(495, 0.3, 'triangle', 0.1 * v, 0.22, null, az); },
    sell: (az, v) => { FX.coin(az, v); tone(1046, 0.08, 'square', 0.04 * v, 0.05, null, az); [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1 * v, 0.12 + i * 0.07, null, az)); },
    gather: (az, v) => { burst('pink', 0.3, 'bandpass', 2200, 0.8, 0.3 * v, 0, az, 'fx', 0.04); tone(rnd(500, 700), 0.2, 'triangle', 0.1 * v, 0.2, null, az); tone(990, 0.25, 'sine', 0.06 * v, 0.28, null, az); },
    mine: (az, v) => { tone(rnd(2400, 2900), 0.4, 'triangle', 0.13 * v, 0, null, az); tone(rnd(3800, 4400), 0.25, 'sine', 0.05 * v, 0, null, az); burst('white', 0.05, 'bandpass', 3500, 1.5, 0.35 * v, 0, az); burst('brown', 0.18, 'lowpass', 700, 0.7, 0.4 * v, 0.02, az); },
    splash: (az, v) => { burst('white', 0.5, 'bandpass', 1800, 0.6, 0.35 * v, 0, az, 'fx', 0.01); burst('brown', 0.4, 'lowpass', 500, 0.7, 0.5 * v, 0.02, az, 'fx', 0.01); tone(600, 0.1, 'sine', 0.06 * v, 0, 1200, az); },
    reel: (az, v) => { FX.splash(az, v * 0.7); [1319, 1568, 1976, 2637].forEach((f, i) => tone(f, 0.5, 'sine', 0.08 * v, 0.15 + i * 0.07, null, az)); },
    levelup: (az, v) => { [587, 740, 880, 1175, 1480, 1760].forEach((f, i) => { tone(f, 0.8, 'triangle', 0.1 * v, i * 0.07, null, null); tone(f * 2, 0.4, 'sine', 0.03 * v, i * 0.07, null, null); }); burst('white', 1.2, 'highpass', 6000, 0.6, 0.08 * v, 0.1, null, 'fx', 0.3); },
    door: (az, v) => { tone(90, 0.5, 'sawtooth', 0.08 * v, 0, 60, az); burst('pink', 0.6, 'bandpass', 380, 2.5, 0.3 * v, 0, az, 'fx', 0.1); burst('brown', 0.2, 'lowpass', 500, 0.7, 0.6 * v, 0.55, az); },
    quest: (az, v) => { [[62, 0, 0.35], [69, 0.3, 0.35], [74, 0.6, 1.2]].forEach(([m, d, dur]) => { tone(hz(m), dur, 'sawtooth', 0.07 * v, d, null, null); tone(hz(m) * 1.5, dur, 'triangle', 0.05 * v, d, null, null); }); },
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

  // a moveable sound source: set(az, volume) every frame
  function emitter(busName = 'fx') {
    if (!ensure()) return null;
    const g = gain(0), h = place(g, busName, 0);
    return { input: g, h, set(az, v) { h.set(az); g.gain.setTargetAtTime(v, ctx.currentTime, 0.06); }, dispose() { h.dispose(); } };
  }

  // ------------------------------------------------------------------ public
  return {
    LAYOUTS,
    unlock: ensure,
    tap() { if (!ensure()) return null; const an = ctx.createAnalyser(); an.fftSize = 2048; master.connect(an); return an; },
    toggleMute() { muted = !muted; applyLevels(); return muted; },
    get muted() { return muted; },
    setPlaces(p) { Object.assign(places, p); },
    setFocus(az) { focus = az; },

    click() { tone(1400, 0.05, 'square', 0.05); },
    key() { tone(900, 0.06, 'sine', 0.1); burst('white', 0.025, 'bandpass', 3000, 1.5, 0.12); },
    open() { tone(520, 0.08, 'sine', 0.08); tone(780, 0.1, 'sine', 0.06, 0.05); burst('pink', 0.15, 'bandpass', 1800, 0.8, 0.1); },
    error() { tone(190, 0.35, 'square', 0.11); tone(140, 0.4, 'square', 0.09, 0.12); },
    good() { [660, 880, 1320].forEach((f, i) => tone(f, 0.25, 'sine', 0.13, i * 0.09)); },
    win: fanfare,
    lose: cadence,
    fx(name, az = 0, vol = 1) { if (!muted && ensure() && FX[name]) FX[name](az, vol == null ? 1 : vol); },
    emitter,
    siren() {}, // nothing to do in Duskmarch
    startMusic,
    endGame() { endMusic(); },
    update(state = {}) {
      if (!ctx) return;
      if (state.region) setRegion(state.region);
      ambienceUpdate(); musicUpdate(state);
      if (spatials.size) { const L = listener(); if (L !== this._L) { this._L = L; spatials.forEach((h) => pan(h, true)); } }
    },
    speak, bark, stopVoice, get speakingId() { return speaking ? speaking.id : null; }, voiceReady: (id) => !!buffers[id],
    speakerTest, directionPing,
    // facilitator settings
    info() { return { layout: layout.name, key: layoutKey, setting: settings.layout, channels: maxCh, turn: settings.turn, levels: settings.levels, started: !!ctx }; },
    cycleLayout() { const o = ['auto', 'stereo', '5.1', '7.1']; settings.layout = o[(o.indexOf(settings.layout) + 1) % o.length]; save(); applyLayout(); },
    turn(d) { settings.turn = ((settings.turn + d + 540) % 360) - 180; save(); spatials.forEach((h) => pan(h, true)); },
    cycleLevel(k) { settings.levels[k] = (settings.levels[k] + 1) % LEVELS.length; save(); applyLevels(); },
    levelPct: (k) => Math.round(LEVELS[settings.levels[k]] * 100),
  };
}
