// CONTINUE? sound: a surround-aware mixer, a game-show soundtrack with six moods, stings, a studio crowd
// behind the players, and MAXX: a gibberish robot presenter voice that glitches as the show falls apart.
// Everything is synthesised in the browser, so the game stays one offline file.
//
// Directions are world azimuths in degrees, clockwise from the front of the scene (-z).
// Output is panned across the speakers of the chosen layout (stereo, 5.1 or 7.1), using
// constant-power panning between the two nearest speakers.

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
// hot mix: everything is pushed into a soft limiter (rooms were too quiet before)
const BASE = { music: 0.8, amb: 1.25, fx: 1.35, voice: 1.1 };
const MASTER = 1.75;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function createAudio(opts = {}) {
  const listener = opts.listener || (() => 0); // degrees to subtract from world azimuths
  const onSub = opts.subtitle || (() => {});
  let ctx = null, master = null, muted = false, layoutKey = 'auto', layout = LAYOUTS.stereo, maxCh = 2;
  const settings = { layout: 'auto', turn: 0, levels: { music: 2, amb: 3, fx: 3, voice: 3 } };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('continue-audio') || '{}')); } catch (e) { /* storage unavailable */ }
  const save = () => { try { localStorage.setItem('continue-audio', JSON.stringify(settings)); } catch (e) { /* ignore */ } };
  const bus = {}, spatials = new Set(), noise = {};
  let focus = null, ticker = null;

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
        applyLayout(); applyLevels(); makeNoise(); buildMusicChain(); buildCrowd();
        ticker = setInterval(clock, 40);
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
  function shaper(fn, n = 1024) { const s = ctx.createWaveShaper(), c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = fn((i / (n - 1)) * 2 - 1); s.curve = c; return s; }
  const live = () => !muted && ensure();
  // one-shot tone at an azimuth (or into a node)
  function tone(f, dur, type = 'sine', vol = 0.2, delay = 0, f2 = null, az = focus, busName = 'fx', into = null, attack = 0.01) {
    if (!live()) return;
    const t0 = ctx.currentTime + delay, o = ctx.createOscillator(), g = gain(0);
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    env(g, t0, attack, vol, dur); o.connect(g);
    if (into) g.connect(into); else later(place(g, busName, az), delay + dur);
    o.start(t0); o.stop(t0 + dur + attack + 0.05);
  }
  // one-shot filtered noise burst at an azimuth (or into a node)
  function burst(kind, dur, type, f, Q, vol, delay = 0, az = focus, busName = 'fx', a = 0.005, into = null, f2 = null) {
    if (!live()) return;
    const t0 = ctx.currentTime + delay, s = src(kind), g = gain(0), fl = filt(type, f, Q);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + a + dur);
    env(g, t0, a, vol, dur); chain(s, fl, g);
    if (into) g.connect(into); else later(place(g, busName, az), delay + dur + a);
    s.start(t0, Math.random() * 3, dur + a + 0.1);
  }
  // a short-lived output at an azimuth that several voices can feed
  function spot(busName, az, secs, spread = 0) { const input = gain(1); later(place(input, busName, az, spread), secs); return input; }

  // ------------------------------------------------------------------ the music chain: states -> duck -> corruption (crush + wow) -> music bus
  const M = { in: null, duck: null, dry: null, wet: null, crush: null, wow: null, lfo: null, lfoGain: null, steps: 0, drift: 0, driftTarget: 0 };
  let corruption = 0;
  function crushCurve(steps) { return shaper((x) => Math.round(x * steps) / steps, 2048).curve; }
  function buildMusicChain() {
    M.in = gain(1); M.duck = gain(1);
    M.wow = ctx.createDelay(0.1); M.wow.delayTime.value = 0.02;
    M.lfo = ctx.createOscillator(); M.lfo.frequency.value = 0.7; M.lfoGain = gain(0); chain(M.lfo, M.lfoGain, M.wow.delayTime); M.lfo.start();
    M.dry = gain(1); M.wet = gain(0); M.crush = ctx.createWaveShaper(); M.steps = 64; M.crush.curve = crushCurve(64);
    const out = gain(1);
    chain(M.in, M.duck, M.wow);
    chain(M.wow, M.dry, out); chain(M.wow, M.crush, M.wet, out);
    place(out, 'music', null);
  }
  function applyCorruption() {
    if (!ctx) return;
    const v = corruption, t = ctx.currentTime;
    M.dry.gain.setTargetAtTime(1 - v * 0.55, t, 0.2);
    M.wet.gain.setTargetAtTime(v * 0.85, t, 0.2);
    const steps = Math.max(4, Math.round(64 - v * 58));
    if (Math.abs(steps - M.steps) >= 2) { M.steps = steps; M.crush.curve = crushCurve(steps); }
    M.lfoGain.gain.setTargetAtTime(v * 0.0065, t, 0.3);
    M.lfo.frequency.setTargetAtTime(0.6 + v * 3.2, t, 0.3);
  }
  const detune = () => Math.pow(2, (M.drift * corruption) / 1200);

  // ------------------------------------------------------------------ music states
  const active = {}; // name -> { g, next, step, dying, extra }
  let current = 'none';
  function nt(a, f, t, dur, type, vol, cutoff = 2400, attack = 0.005, dest = null, Q = 1) {
    const o = ctx.createOscillator(), g = gain(0), lp = filt('lowpass', cutoff, Q);
    o.type = type; o.frequency.setValueAtTime(f * detune(), t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    chain(o, lp, g); g.connect(dest || a.g); o.start(t); o.stop(t + attack + dur + 0.05);
  }
  function kick(a, t, v, f0 = 150, f1 = 45, d = 0.32) { const o = ctx.createOscillator(), g = gain(0); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.16); env(g, t, 0.002, v, d); chain(o, g); g.connect(a.g); o.start(t); o.stop(t + d + 0.05); }
  function snare(a, t, v) { const s = src('white'), g = gain(0); env(g, t, 0.001, v, 0.17); chain(s, filt('bandpass', 1900, 0.7), g); g.connect(a.g); s.start(t, Math.random() * 3, 0.22); const o = ctx.createOscillator(), og = gain(0); o.frequency.value = 190; env(og, t, 0.001, v * 0.6, 0.08); chain(o, og); og.connect(a.g); o.start(t); o.stop(t + 0.12); }
  function clap(a, t, v) { for (let k = 0; k < 3; k++) { const s = src('white'), g = gain(0); env(g, t + k * 0.011, 0.001, v, k === 2 ? 0.14 : 0.02); chain(s, filt('bandpass', 1400, 1.2), g); g.connect(a.g); s.start(t + k * 0.011, Math.random() * 3, 0.2); } }
  function hat(a, t, v, open = false) { const s = src('white'), g = gain(0); env(g, t, 0.001, v, open ? 0.22 : 0.045); chain(s, filt('highpass', 7500), g); g.connect(a.g); s.start(t, Math.random() * 3, 0.3); }
  function crash(a, t, v) { const s = src('white'), g = gain(0); env(g, t, 0.002, v, 1.8); chain(s, filt('highpass', 4500), g); g.connect(a.g); s.start(t, Math.random() * 2, 2); }
  function clk(a, t, v, f = 3200) { const o = ctx.createOscillator(), g = gain(0); o.type = 'square'; o.frequency.value = f; env(g, t, 0.001, v, 0.025); chain(o, filt('highpass', 2000), g); g.connect(a.g); o.start(t); o.stop(t + 0.05); }
  function choir(a, m, t, dur, vol) { // two detuned saws through 'ah' formants
    const g = gain(0); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.9); g.gain.setValueAtTime(vol, t + dur - 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    const f1 = filt('bandpass', 750, 5), f2 = filt('bandpass', 1150, 6), sum = gain(1);
    sum.connect(f1); sum.connect(f2); f1.connect(g); f2.connect(g); g.connect(a.g);
    for (const d of [-7, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m) * detune(); o.detune.value = d; const vib = ctx.createOscillator(), vg = gain(6); vib.frequency.value = 5; chain(vib, vg, o.detune); o.connect(sum); o.start(t); o.stop(t + dur + 0.8); vib.start(t); vib.stop(t + dur + 0.8); }
  }
  // lobby: funky game-show waiting loop (E minor 9 / A 13)
  const LOBBY_BASS = [0, null, 12, null, null, 0, null, 10, 0, null, null, 12, null, 7, 10, null];
  function lobbyStep(a, t, s, S16) {
    const beat = s % 16, bar = Math.floor(s / 16), root = bar % 4 < 2 ? 40 : 45;
    const chord = root === 40 ? [64, 67, 71, 74] : [61, 64, 67, 71];
    const b = LOBBY_BASS[beat]; if (b != null) nt(a, hz(root + b), t, S16 * 1.4, 'sawtooth', 0.16, 650, 0.004, null, 4);
    if (beat === 0 || beat === 8 || (beat === 10 && bar % 2)) kick(a, t, 0.55);
    if (beat === 4 || beat === 12) clap(a, t, 0.3);
    if (beat % 2) hat(a, t, 0.05); if (beat % 4 === 2) hat(a, t, 0.06, true);
    if (beat === 3 || beat === 11 || (beat === 14 && bar % 2)) chord.forEach((m) => nt(a, hz(m), t, 0.13, 'square', 0.028, 2400));
    if ((beat === 6 || beat === 15) && Math.random() < 0.45) nt(a, hz(pick([76, 79, 81, 83, 86])), t, S16 * 2, 'triangle', 0.06, 5000);
  }
  // question: a ticking clock with a heartbeat and a tense pad
  function questionStep(a, t, s, S16) {
    const beat = s % 16, bar = Math.floor(s / 16);
    if (beat % 2 === 0) clk(a, t, beat % 4 === 0 ? 0.09 : 0.05, beat % 4 === 0 ? 2600 : 3400);
    if (beat === 0 || beat === 3) kick(a, t, beat ? 0.3 : 0.45, 90, 40, 0.25);
    if (beat % 4 === 0) nt(a, 55, t, S16 * 3, 'sine', 0.18, 400);
    if (beat === 0 && bar % 2 === 0) [50, 57, 62, 63].forEach((m) => nt(a, hz(m), t, S16 * 30, 'sawtooth', 0.016, 800, 0.8));
    if (bar % 4 === 3 && beat === 8) { const o = ctx.createOscillator(), g = gain(0); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(880, t + S16 * 8); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.04, t + S16 * 7); g.gain.exponentialRampToValueAtTime(0.0001, t + S16 * 8); chain(o, filt('lowpass', 1800), g); g.connect(a.g); o.start(t); o.stop(t + S16 * 8 + 0.05); }
  }
  // speed: the same tension, faster and driving (Dm Bb C A)
  const SPEED_ROOTS = [38, 34, 36, 33];
  function speedStep(a, t, s, S16) {
    const beat = s % 16, bar = Math.floor(s / 16), root = SPEED_ROOTS[bar % 4], minor = bar % 4 === 0;
    nt(a, hz(root + (beat % 2 ? 12 : 0)), t, S16 * 0.9, 'sawtooth', 0.13, 900, 0.003, null, 3);
    if (beat % 4 === 0) kick(a, t, 0.55); if (beat === 4 || beat === 12) snare(a, t, 0.32);
    hat(a, t, beat % 2 ? 0.035 : 0.06); if (beat % 2 === 0) clk(a, t, 0.04);
    const tri = [0, minor ? 3 : 4, 7, 12], m = root + 24 + tri[beat % 4];
    nt(a, hz(m), t, S16 * 0.8, 'square', 0.035, 3000);
  }
  // boss: chiptune metal on E
  const RIFFS = [[0, 0, 12, 0, 0, 0, 10, 0, 0, 0, 7, 0, 5, 0, 3, 0], [0, 0, 0, 3, 0, 0, 5, 0, 0, 7, 0, 6, 5, 0, 3, 2]];
  const LEAD = [64, 67, 69, 70, 69, 67, 64, 62];
  function bossStep(a, t, s, S16) {
    const beat = s % 16, bar = Math.floor(s / 16), riff = RIFFS[bar % 2];
    if (!a.extra) { a.extra = shaper((x) => Math.tanh(x * 6), 1024); const lp = filt('lowpass', 3200); chain(a.extra, lp, a.g); }
    nt(a, hz(28 + riff[beat]), t, S16 * 0.85, 'square', 0.1, 1400, 0.002, a.extra);
    nt(a, hz(40 + riff[beat]), t, S16 * 0.7, 'sawtooth', 0.05, 2000, 0.002, a.extra);
    if (beat % 4 === 0 || (bar % 2 && beat >= 8 && beat % 2 === 0)) kick(a, t, 0.65, 160, 40, 0.22);
    if (beat === 4 || beat === 12) snare(a, t, 0.42);
    if (beat % 2 === 0) hat(a, t, 0.045);
    if (beat === 0 && bar % 4 === 0) crash(a, t, 0.22);
    if (bar % 4 >= 2 && beat % 2 === 0) nt(a, hz(LEAD[beat / 2] + 12), t, S16 * 1.8, 'square', 0.05, 4000, 0.004, a.extra);
  }
  // final: slow and ominous: choir pads (Dm Bb Gm A), drone, timpani, a bell
  const FINAL = [[50, 53, 57, 62], [46, 50, 53, 58], [43, 50, 55, 58], [45, 49, 52, 57]];
  function finalStep(a, t, s, S16) {
    const beat = s % 16, bar = Math.floor(s / 16), ch = FINAL[bar % 4];
    if (beat === 0) { ch.forEach((m) => choir(a, m, t, S16 * 16, 0.05)); nt(a, hz(26), t, S16 * 16, 'sine', 0.22, 300, 0.4); }
    if (beat === 0 || beat === 12) { kick(a, t, 0.6, 95, 55, 0.9); const s2 = src('brown'), g = gain(0); env(g, t, 0.003, 0.5, 0.6); chain(s2, filt('lowpass', 400), g); g.connect(a.g); s2.start(t, Math.random(), 0.7); }
    if (beat === 8 && bar % 2) { const m = ch[3] + 24; nt(a, hz(m), t, 2.2, 'sine', 0.07, 8000); nt(a, hz(m) * 2.76, t, 1.2, 'sine', 0.025, 9000); }
  }
  // results: bright and celebratory (C G Am F)
  const RES = [48, 55, 57, 53];
  function resultsStep(a, t, s, S16) {
    const beat = s % 16, bar = Math.floor(s / 16), root = RES[bar % 4], minor = bar % 4 === 2;
    if (beat % 2 === 0) nt(a, hz(root - 12), t, S16 * 1.6, 'sawtooth', 0.12, 800, 0.004, null, 3);
    if (beat % 4 === 0) kick(a, t, 0.55); if (beat === 4 || beat === 12) clap(a, t, 0.32);
    if (beat % 4 === 2) hat(a, t, 0.06, true); else hat(a, t, 0.035);
    const tri = [0, minor ? 3 : 4, 7, 12, 16, 12, 7, minor ? 3 : 4];
    nt(a, hz(root + 24 + tri[beat % 8]), t, S16 * 0.9, 'square', 0.035, 4000);
    if (beat === 0 && bar % 4 === 0) crash(a, t, 0.15);
    if ((beat === 6 || beat === 10) && bar % 2 === 1) nt(a, hz(root + 36 + (minor ? 3 : 4)), t, S16 * 3, 'triangle', 0.07, 6000);
  }
  const STATES = {
    lobby: { bpm: 112, fn: lobbyStep, vol: 0.9 }, question: { bpm: 96, fn: questionStep, vol: 1 }, speed: { bpm: 140, fn: speedStep, vol: 0.85 },
    boss: { bpm: 152, fn: bossStep, vol: 0.8 }, final: { bpm: 66, fn: finalStep, vol: 1 }, results: { bpm: 124, fn: resultsStep, vol: 0.9 },
  };
  function music(name) {
    if (!ensure()) return;
    if (name === current) return;
    const t = ctx.currentTime;
    if (active[current]) { active[current].g.gain.setTargetAtTime(0.0001, t, 0.4); active[current].dying = t + 2.2; }
    current = STATES[name] ? name : 'none';
    if (current === 'none') return;
    let a = active[current];
    if (!a) { a = active[current] = { g: gain(0.0001), next: t + 0.08, step: 0, dying: 0, extra: null }; a.g.connect(M.in); }
    a.dying = 0; a.g.gain.setTargetAtTime(STATES[current].vol, t, 0.35);
  }
  function schedule() {
    const now = ctx.currentTime;
    for (const [name, a] of Object.entries(active)) {
      if (a.dying && now > a.dying) { try { a.g.disconnect(); } catch (e) { /* gone */ } delete active[name]; continue; }
      const def = STATES[name], S16 = 60 / def.bpm / 4;
      if (a.next < now - 0.5) a.next = now + 0.05; // tab was asleep: don't burst through the backlog
      while (a.next < now + 0.25) { def.fn(a, a.next, a.step, S16); a.step++; a.next += S16; }
    }
  }

  // ------------------------------------------------------------------ the crowd, behind the players
  const CROWD_AZ = 180, CROWD_SPREAD = 0.6;
  let murmur = null;
  function buildCrowd() {
    // a babbling bed: band-passed noise with a slow, uneven swell
    const s = src('pink', true), f = filt('bandpass', 520, 0.9), f2 = filt('lowpass', 1600), g = gain(0), am = gain(0.6);
    const lfo = ctx.createOscillator(), lg = gain(0.25); lfo.frequency.value = 0.37; chain(lfo, lg, am.gain); lfo.start();
    const lfo2 = ctx.createOscillator(), lg2 = gain(0.15); lfo2.frequency.value = 1.9; chain(lfo2, lg2, am.gain); lfo2.start();
    chain(s, f, f2, am, g); place(g, 'amb', CROWD_AZ, CROWD_SPREAD); s.start();
    murmur = g;
  }
  function voices(out, n, dur, f0, f1, vol, shape = 'sawtooth', formant = 900, jitter = 0.3) {
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + Math.random() * jitter, o = ctx.createOscillator(), g = gain(0), bp = filt('bandpass', formant * rand(0.8, 1.25), 3);
      const a = rand(0.6, 1.4), d = dur * rand(0.7, 1.1);
      o.type = shape; o.frequency.setValueAtTime(f0 * a, t); o.frequency.linearRampToValueAtTime(f1 * a, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + d * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      chain(o, bp, g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
    }
  }
  function crowd(kind, level = 1) {
    if (!ensure()) return;
    level = Math.max(0, Math.min(1, level));
    if (kind === 'murmur') { murmur.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.6); return; }
    if (muted || level <= 0) return;
    const L = level, out = spot('amb', CROWD_AZ, 5, CROWD_SPREAD);
    if (kind === 'cheer') {
      burst('pink', 2.6, 'bandpass', 1600, 0.5, 0.5 * L, 0, null, 'amb', 0.25, out);
      voices(out, Math.round(6 + 10 * L), 1.6, 330, 560, 0.05 * L, 'sawtooth', 1100, 0.5);
      clapsInto(out, 2.6, 60 * L, 0.18 * L);
    } else if (kind === 'applause') {
      clapsInto(out, 3.2, 110 * L, 0.2 * L);
      burst('pink', 3.2, 'bandpass', 2600, 0.5, 0.12 * L, 0, null, 'amb', 0.3, out);
    } else if (kind === 'boo') {
      voices(out, Math.round(6 + 8 * L), 1.9, 165, 120, 0.06 * L, 'sawtooth', 420, 0.35);
      burst('brown', 1.8, 'lowpass', 500, 0.6, 0.35 * L, 0, null, 'amb', 0.3, out);
    } else if (kind === 'gasp') {
      burst('pink', 0.45, 'bandpass', 1400, 1.2, 0.6 * L, 0, null, 'amb', 0.12, out, 2600);
      voices(out, Math.round(4 + 6 * L), 0.4, 300, 420, 0.03 * L, 'triangle', 1600, 0.12);
    } else if (kind === 'laugh') {
      for (let i = 0; i < Math.round(5 + 8 * L); i++) {
        const base = rand(160, 380), t0 = Math.random() * 0.4;
        for (let k = 0; k < 5; k++) tone(base * (1 - k * 0.03), 0.11, 'sawtooth', 0.025 * L, t0 + k * rand(0.17, 0.23), base * 0.85, null, 'amb', out, 0.015);
      }
      burst('pink', 1.6, 'bandpass', 900, 0.6, 0.15 * L, 0, null, 'amb', 0.1, out);
    }
  }
  function clapsInto(out, dur, n, vol) {
    for (let i = 0; i < n; i++) { const d = Math.pow(Math.random(), 0.8) * dur; burst('white', 0.03, 'bandpass', rand(1000, 2600), 1.5, vol * (1 - d / dur * 0.7), d, null, 'amb', 0.001, out); }
  }

  // ------------------------------------------------------------------ stings
  const STINGS = {
    correct: () => { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => { tone(f, 0.55, 'triangle', 0.13, i * 0.045); tone(f * 2, 0.3, 'sine', 0.04, i * 0.045); }); tone(2637, 0.8, 'sine', 0.05, 0.2); },
    wrong: () => { tone(150, 0.7, 'square', 0.16, 0, 140); tone(156, 0.7, 'sawtooth', 0.12, 0, 146); burst('brown', 0.6, 'lowpass', 400, 0.7, 0.3); },
    timeup: () => { [880, 660, 440].forEach((f, i) => tone(f, 0.14, 'square', 0.1, i * 0.15)); tone(130, 0.55, 'sawtooth', 0.14, 0.45, 120); },
    buzz: () => { tone(880, 0.12, 'square', 0.12); tone(1320, 0.18, 'square', 0.1, 0.08); burst('white', 0.05, 'highpass', 5000, 0.7, 0.15); },
    reveal: () => { burst('pink', 0.6, 'bandpass', 300, 1.2, 0.5, 0, null, 'fx', 0.5, null, 4500); tone(120, 0.5, 'sine', 0.4, 0.6, 45); burst('white', 0.35, 'lowpass', 3000, 0.7, 0.4, 0.6); tone(523.25, 0.6, 'sawtooth', 0.06, 0.6); },
    drumroll: () => {
      if (!live()) return;
      const out = spot('fx', null, 5);
      for (let k = 0, t = 0; t < 2.5; k++, t += 1 / (18 + t * 6)) burst('white', 0.05, 'bandpass', 1900, 0.8, 0.05 + 0.25 * (t / 2.5), t, null, 'fx', 0.001, out);
      burst('white', 2.2, 'highpass', 4500, 0.7, 0.5, 2.5, null, 'fx', 0.002, out);
      tone(70, 1, 'sine', 0.5, 2.5, 40, null, 'fx', out);
    },
    twist: () => {
      if (!live()) return;
      const out = spot('fx', null, 4);
      // record scratch: noise through a wobbling band-pass plus a falling saw
      const t0 = ctx.currentTime, s = src('white'), f = filt('bandpass', 1200, 4), g = gain(0);
      [1200, 3200, 700, 2800, 500].forEach((v, i) => f.frequency.setValueAtTime(v, t0 + i * 0.07));
      env(g, t0, 0.01, 0.55, 0.4); chain(s, f, g, out); s.start(t0, 0, 0.5);
      tone(900, 0.45, 'sawtooth', 0.1, 0, 90, null, 'fx', out);
      // stutter
      for (let i = 0; i < 9; i++) tone(rand(200, 1800), 0.035, 'square', 0.09, 0.45 + i * 0.05, null, null, 'fx', out, 0.002);
      // low boom
      tone(62, 1.6, 'sine', 0.6, 0.95, 28, null, 'fx', out);
      burst('brown', 1.4, 'lowpass', 220, 0.6, 0.8, 0.95, null, 'fx', 0.01, out);
    },
    eliminate: () => { [784, 740, 698, 659, 622, 587, 554, 523].forEach((f, i) => tone(f, 0.09, 'square', 0.09, i * 0.07, f * 0.92)); [392, 330, 262, 196].forEach((f, i) => tone(f, 0.2, 'square', 0.1, 0.6 + i * 0.18, f * 0.8)); tone(98, 0.6, 'triangle', 0.18, 1.35, 60); },
    levelup: () => { [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, 0.12, 'square', 0.07, i * 0.06)); tone(2093, 0.5, 'triangle', 0.08, 0.45); },
    fanfare: () => {
      const brass = (m, d, dur) => { [0, 4, 7].forEach((iv) => { tone(hz(m + iv), dur, 'sawtooth', 0.06, d, null, null); tone(hz(m + iv) * 1.004, dur, 'sawtooth', 0.04, d, null, null); }); };
      brass(60, 0, 0.18); brass(60, 0.2, 0.18); brass(60, 0.4, 0.18); brass(67, 0.6, 0.5); brass(65, 1.15, 0.25); brass(67, 1.45, 0.25); brass(72, 1.75, 1.6);
      [0, 0.6, 1.75].forEach((d) => tone(80, 0.5, 'sine', 0.35, d, 45));
      burst('white', 2, 'highpass', 4500, 0.7, 0.35, 1.75, null, 'fx', 0.002);
    },
    countdown: () => { tone(1000, 0.06, 'sine', 0.14); burst('white', 0.015, 'highpass', 4000, 0.7, 0.12); },
    lastsec: () => { tone(1600, 0.09, 'square', 0.14); tone(1600, 0.09, 'square', 0.12, 0.13); },
    start: () => {
      burst('pink', 1.3, 'bandpass', 300, 1, 0.5, 0, null, 'fx', 1.2, null, 6000);
      const hit = (m, d, dur) => { [0, 4, 7, 12].forEach((iv) => { tone(hz(m + iv), dur, 'sawtooth', 0.05, d); tone(hz(m + iv) * 2, dur, 'square', 0.02, d); }); tone(hz(m - 12), dur, 'triangle', 0.15, d); tone(90, 0.35, 'sine', 0.4, d, 45); };
      hit(56, 1.3, 0.22); hit(58, 1.6, 0.22); hit(60, 1.95, 1.2);
      burst('white', 1.6, 'highpass', 5000, 0.7, 0.35, 1.95, null, 'fx', 0.002);
      [72, 76, 79, 84].forEach((m, i) => tone(hz(m), 0.5, 'triangle', 0.07, 2.0 + i * 0.07));
    },
    roundStart: () => { burst('pink', 0.4, 'bandpass', 600, 1, 0.4, 0, null, 'fx', 0.3, null, 5000); tone(783.99, 0.18, 'square', 0.08, 0.35); tone(1046.5, 0.4, 'square', 0.09, 0.53); tone(90, 0.3, 'sine', 0.3, 0.35, 50); },
    damage: () => { tone(130, 0.6, 'sine', 0.7, 0, 38); burst('white', 0.4, 'lowpass', 2500, 0.7, 0.7, 0, null, 'fx', 0.002); [1760, 1863].forEach((f) => tone(f, 0.35, 'square', 0.04, 0.01, f * 0.9)); burst('brown', 0.6, 'lowpass', 300, 0.6, 0.8, 0.02); },
    bossRoar: () => {
      if (!live()) return;
      const out = spot('fx', null, 4), dist = shaper((x) => Math.tanh(x * 5)), lp = filt('lowpass', 900), g = gain(0.9); chain(dist, lp, g, out);
      [55, 58, 62, 69].forEach((f) => tone(f, 2.1, 'sawtooth', 0.2, 0, f * 0.6, null, 'fx', dist, 0.15));
      const t0 = ctx.currentTime, s = src('brown'), am = gain(0), lfo = ctx.createOscillator(), lg = gain(0.5);
      lfo.frequency.value = 23; chain(lfo, lg, am.gain); env(am, t0, 0.2, 0.9, 1.9); chain(s, filt('lowpass', 600), am, out); s.start(t0, 0, 2.3); lfo.start(t0); lfo.stop(t0 + 2.3);
    },
    glitch: () => { for (let i = 0; i < 10; i++) tone(rand(120, 3200), 0.025, pick(['square', 'sawtooth']), 0.08, i * rand(0.025, 0.05), null, null, 'fx', null, 0.001); burst('white', 0.35, 'bandpass', rand(800, 4000), 3, 0.3, 0.05, null, 'fx', 0.002); tone(55, 0.3, 'square', 0.12, 0.1, 40); },
    continueTick: () => { tone(880, 0.09, 'square', 0.12); tone(440, 0.1, 'square', 0.1, 0.02); },
    coin: () => { tone(987.77, 0.08, 'square', 0.1); tone(1318.5, 0.35, 'square', 0.1, 0.08); },
    join: () => { tone(660, 0.12, 'triangle', 0.12, 0, 990); tone(1320, 0.12, 'sine', 0.05, 0.08); },
  };
  function sting(name, az) { if (!live() || !STINGS[name]) return; const f = focus; if (az !== undefined) focus = az; try { STINGS[name](); } finally { focus = f; } }

  // ------------------------------------------------------------------ MAXX, the robot presenter: expressive gibberish
  const VOWELS = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870], [660, 1720]];
  const MOODS = {
    happy: { rate: 8, pitch: 250, range: 5, wave: 'square' },
    neutral: { rate: 6.8, pitch: 205, range: 3.5, wave: 'sawtooth' },
    smug: { rate: 6.2, pitch: 190, range: 6, wave: 'sawtooth' },
    angry: { rate: 7, pitch: 150, range: 4, wave: 'sawtooth' },
    evil: { rate: 4.3, pitch: 98, range: 3, wave: 'sawtooth' },
    glitch: { rate: 7.5, pitch: 200, range: 9, wave: 'square' },
  };
  let speech = null;
  function stopSpeech() {
    if (!speech) return;
    speech.oscs.forEach((o) => { try { o.stop(); } catch (e) { /* done */ } });
    clearTimeout(speech.timer); try { speech.h.dispose(); } catch (e) { /* gone */ }
    speech = null; onSub(null);
    if (ctx) M.duck.gain.setTargetAtTime(1, ctx.currentTime, 0.3);
  }
  function hostSay(text, mood = 'happy') {
    text = String(text || '');
    const dur = Math.max(0.8, text.length / 14);
    stopSpeech();
    onSub('MAXX', text, 0, dur);
    if (!ensure()) return dur;
    const P = MOODS[mood] || MOODS.neutral, t0 = ctx.currentTime + 0.05;
    const out = gain(1), oscs = [];
    let into = out;
    if (mood === 'glitch' || corruption > 0.6) { const cr = shaper((x) => Math.round(x * 6) / 6, 1024), g2 = gain(0.9); chain(cr, g2, out); into = cr; }
    // a little "presenter mic" colour
    const voiceOut = chain(out, filt('highpass', 140), (() => { const pk = filt('peaking', 2500, 1); pk.gain.value = 4; return pk; })());
    const h = place(voiceOut, 'voice', 0);
    // plan the syllables word by word, then stretch the plan to fill the duration
    const words = text.split(/\s+/).filter(Boolean), plan = [];
    let tt = 0;
    for (const w of words) {
      const n = Math.max(1, Math.round(w.replace(/[^A-Za-z0-9]/g, '').length / 2.6 * (P.rate / 6.8)));
      for (let k = 0; k < n; k++) { plan.push({ t: tt, len: 1, end: false }); tt += 1; }
      const p = /[.!?]$/.test(w) ? 2.4 : /[,:;]$/.test(w) ? 1.3 : 0.45;
      plan[plan.length - 1].end = /[.!?]$/.test(w); plan[plan.length - 1].q = /\?$/.test(w); plan[plan.length - 1].ex = /!$/.test(w);
      tt += p;
    }
    if (!plan.length) plan.push({ t: 0, len: 1 });
    const unit = (dur * 0.96) / tt, last = plan.length - 1;
    let prev = null;
    plan.forEach((s, i) => {
      const p = i / Math.max(1, last), sentenceEnd = plan.slice(i).find((x) => x.end) || plan[last];
      let semi = 2 - p * 4 + rand(-P.range, P.range) * 0.5;
      if (sentenceEnd.q && sentenceEnd === s) semi += 7; else if (sentenceEnd.q && plan.indexOf(sentenceEnd) - i < 3) semi += 3;
      if (sentenceEnd.ex) semi += 2;
      if (mood === 'glitch' && Math.random() < 0.2) semi += pick([-12, 12, 7]);
      const t = t0 + s.t * unit, len = unit * 0.85, f = P.pitch * Math.pow(2, semi / 12);
      const reps = mood === 'glitch' && Math.random() < 0.25 ? 3 : 1;
      for (let r = 0; r < reps; r++) {
        const tr = t + (reps > 1 ? r * len / 3 : 0), lr = reps > 1 ? len / 3.2 : len;
        const vw = reps > 1 && prev ? prev : pick(VOWELS); prev = vw;
        const o = ctx.createOscillator(), g = gain(0), f1 = filt('bandpass', vw[0], 5), f2 = filt('bandpass', vw[1], 7), sum = gain(1);
        o.type = P.wave; o.frequency.setValueAtTime(f, tr); o.frequency.linearRampToValueAtTime(f * Math.pow(2, rand(-1.2, 1.2) / 12), tr + lr);
        if (mood === 'evil') { const sub = ctx.createOscillator(); sub.type = 'sawtooth'; sub.frequency.setValueAtTime(f / 2, tr); const sg = gain(0.5); chain(sub, sg, sum); sub.start(tr); sub.stop(tr + lr + 0.05); oscs.push(sub); }
        o.connect(sum); sum.connect(f1); sum.connect(f2); f1.connect(g); f2.connect(g); const dry = gain(0.12); sum.connect(dry); dry.connect(g);
        g.gain.setValueAtTime(0.0001, tr); g.gain.linearRampToValueAtTime(0.5, tr + Math.min(0.02, lr * 0.2)); g.gain.setValueAtTime(0.45, tr + lr * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, tr + lr);
        g.connect(into); o.start(tr); o.stop(tr + lr + 0.05); oscs.push(o);
        // a consonant tick on some syllables
        if (Math.random() < 0.35) { const s2 = src('white'), cg = gain(0); env(cg, tr, 0.002, 0.18, 0.025); chain(s2, filt('highpass', 3500), cg, into); s2.start(tr, Math.random() * 3, 0.05); oscs.push(s2); }
      }
    });
    // duck the music under him
    M.duck.gain.setTargetAtTime(0.4, t0, 0.08);
    const me = { oscs, h, timer: 0 };
    me.timer = setTimeout(() => { if (speech === me) { speech = null; M.duck.gain.setTargetAtTime(1, ctx.currentTime, 0.4); } setTimeout(() => h.dispose(), 400); }, dur * 1000 + 100);
    speech = me;
    return dur;
  }

  // ------------------------------------------------------------------ the clock: music, glitches as the show breaks
  let nextGlitch = 0;
  function clock() {
    if (!ctx) return;
    schedule();
    const now = ctx.currentTime;
    M.drift += (M.driftTarget - M.drift) * 0.08;
    if (Math.random() < 0.02) M.driftTarget = rand(-45, 45);
    if (corruption > 0.05 && now > nextGlitch && !muted) {
      nextGlitch = now + rand(0.4, 3.5) / (0.3 + corruption * 2);
      const n = 1 + Math.floor(corruption * 5);
      for (let i = 0; i < n; i++) tone(rand(150, 2800), 0.03, pick(['square', 'sawtooth']), 0.05 * corruption, i * 0.03, null, null, 'music', M.in, 0.001);
      if (corruption > 0.5 && Math.random() < 0.3) { M.duck.gain.setValueAtTime(0.0001, now); M.duck.gain.setValueAtTime(speech ? 0.4 : 1, now + rand(0.05, 0.18)); }
    }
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
    toggleMute() { muted = !muted; applyLevels(); if (muted) stopSpeech(); return muted; },
    get muted() { return muted; },
    setFocus(az) { focus = az; },
    click() { tone(1400, 0.05, 'square', 0.04); },
    key() { tone(900, 0.06, 'sine', 0.1); burst('white', 0.025, 'bandpass', 3000, 1.5, 0.12); },
    open() { tone(520, 0.08, 'sine', 0.07); tone(780, 0.1, 'sine', 0.05, 0.05); },
    error() { tone(190, 0.35, 'square', 0.11); tone(140, 0.4, 'square', 0.09, 0.12); },
    good() { [660, 880, 1320].forEach((f, i) => tone(f, 0.25, 'sine', 0.13, i * 0.09)); },
    music, get musicState() { return current; },
    sting, crowd,
    hostSay, stopSpeech, get speaking() { return !!speech; },
    setCorruption(v) { corruption = Math.max(0, Math.min(1, +v || 0)); applyCorruption(); },
    get corruption() { return corruption; },
    update() { if (!ctx) return; if (spatials.size) { const L = listener(); if (L !== this._L) { this._L = L; spatials.forEach((h) => pan(h, true)); } } },
    speakerTest, directionPing,
    // facilitator settings
    info() { return { layout: layout.name, key: layoutKey, setting: settings.layout, channels: maxCh, turn: settings.turn, levels: settings.levels, started: !!ctx }; },
    cycleLayout() { const o = ['auto', 'stereo', '5.1', '7.1']; settings.layout = o[(o.indexOf(settings.layout) + 1) % o.length]; save(); applyLayout(); },
    turn(d) { settings.turn = ((settings.turn + d + 540) % 360) - 180; save(); spatials.forEach((h) => pan(h, true)); },
    cycleLevel(k) { settings.levels[k] = (settings.levels[k] + 1) % LEVELS.length; save(); applyLevels(); },
    levelPct: (k) => Math.round(LEVELS[settings.levels[k]] * 100),
    dispose() { clearInterval(ticker); stopSpeech(); if (ctx) ctx.close(); ctx = null; },
  };
}
