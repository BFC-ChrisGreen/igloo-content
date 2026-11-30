// Small synthesised sound effects (no audio files needed).
export function createAudio() {
  let ac = null, muted = false, master = null;
  const ensure = () => {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 1.0; master.connect(ac.destination); } catch (e) { ac = null; }
    }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  };
  const tone = (f, dur, type = 'sine', vol = 0.2, delay = 0, f2 = null) => {
    if (muted || !ensure()) return;
    const t0 = ac.currentTime + delay, o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(Math.min(0.7, vol * 2.4), t0 + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  };
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    click() { tone(1400, 0.05, 'square', 0.05); },
    key() { tone(900, 0.06, 'sine', 0.12); },
    open() { tone(520, 0.08, 'sine', 0.08); tone(780, 0.1, 'sine', 0.06, 0.05); },
    error() { tone(190, 0.35, 'square', 0.12); tone(140, 0.4, 'square', 0.1, 0.12); },
    good() { [660, 880, 1320].forEach((f, i) => tone(f, 0.25, 'sine', 0.14, i * 0.09)); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.6, 'triangle', 0.16, i * 0.13)); },
    lose() { tone(300, 1.6, 'sawtooth', 0.12, 0, 60); },
    alarm() { tone(660, 0.35, 'square', 0.035); tone(495, 0.35, 'square', 0.035, 0.38); },
    tick() { tone(1800, 0.03, 'square', 0.04); },
  };
}
