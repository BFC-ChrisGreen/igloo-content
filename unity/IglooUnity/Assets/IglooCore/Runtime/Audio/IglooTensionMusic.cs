using UnityEngine;

namespace IglooCore
{
    /// <summary>
    /// Generative tense music, synthesised live. Set intensity (0 calm .. 1 frantic) as time runs down;
    /// Resolve(true) plays a calm major ending, Resolve(false) lets it sink away. Plays from four directions.
    /// </summary>
    public sealed class IglooTensionMusic : MonoBehaviour
    {
        [Range(0, 1)] public float intensity;
        public float volume = 0.7f;

        // Read on the audio thread.
        volatile float _intensity;
        volatile int _ending; // 0 playing, 1 won, 2 lost
        AudioSource[] _sources;

        public bool Playing => _sources != null;

        public void Begin()
        {
            if (_sources != null || IglooAudio.Instance == null) return;
            _ending = 0;
            _sources = new AudioSource[4];
            for (int i = 0; i < 4; i++)
            {
                var gen = new Generator(this);
                var clip = AudioClip.Create("music " + i, IglooSynth.Rate * 60, 1, IglooSynth.Rate, true, gen.Read);
                _sources[i] = IglooAudio.Instance.Loop(clip, 45f + 90f * i, IglooBus.Music, volume * 0.5f, 10f, 60f);
            }
        }

        public void Resolve(bool won) => _ending = won ? 1 : 2;

        public void Stop()
        {
            if (_sources == null) return;
            foreach (var s in _sources) if (IglooAudio.Instance != null && s != null) IglooAudio.Instance.StopAndRemove(s);
            _sources = null;
            _ending = 0;
        }

        void Update() => _intensity = intensity;

        void OnDestroy() => Stop();

        /// <summary>One synth per source. All four play the same notes, so the mix is centred and all round.</summary>
        sealed class Generator
        {
            readonly IglooTensionMusic _m;
            long _n;
            double _pd1, _pd2, _pb, _pp, _lp, _beatPhase, _endTime = -1;
            double _bassEnv, _tickEnv, _kickEnv, _kickPhase;
            int _lastStep = -1;
            uint _noise = 22222;
            static readonly double[] Roots = { 55.0, 43.65, 36.71, 41.2 }; // A1 F1 D1 E1
            static readonly double[] Chord = { 220.0, 277.18, 329.63, 440.0 }; // A major

            public Generator(IglooTensionMusic m) => _m = m;

            public void Read(float[] data)
            {
                const double sr = IglooSynth.Rate;
                for (int i = 0; i < data.Length; i++, _n++)
                {
                    double t = _n / sr;
                    double x = _m._intensity;
                    int ending = _m._ending;
                    if (ending != 0 && _endTime < 0) _endTime = t;
                    if (ending == 0) _endTime = -1;
                    double sinceEnd = _endTime < 0 ? 0 : t - _endTime;

                    double bpm = 70 + 58 * x;
                    _beatPhase += bpm / 60.0 / sr * 4; // sixteenth notes
                    int step = (int)_beatPhase;
                    int bar = step / 16;
                    double root = ending == 1 ? 55.0 : Roots[(bar / 2) % 4];
                    if (step != _lastStep)
                    {
                        _lastStep = step;
                        if (step % 2 == 0) _bassEnv = 1;
                        if (x > 0.35 && step % 2 == 1) _tickEnv = 0.6 + 0.4 * x;
                        if (x > 0.75 && step % 4 == 0) { _kickEnv = 1; _kickPhase = 0; }
                    }
                    double s = 0;
                    // Drone: two detuned saws, low-passed; the filter opens as it gets tense.
                    _pd1 += root * 2 / sr;
                    _pd2 += root * 2 * 1.006 / sr;
                    double saw = (_pd1 % 1) * 2 - 1 + (_pd2 % 1) * 2 - 1;
                    double cutoff = 220 + 900 * x + 120 * System.Math.Sin(t * 0.3);
                    double a = 1 - System.Math.Exp(-2 * System.Math.PI * cutoff / sr);
                    _lp += a * (saw - _lp);
                    s += _lp * 0.32;
                    // Pulse bass on eighths.
                    _pb += root / sr;
                    _bassEnv *= 1 - 9.0 / sr;
                    s += System.Math.Sin(2 * System.Math.PI * _pb) * _bassEnv * 0.45;
                    // A high, rubbing pad when time is short.
                    if (x > 0.6 && ending == 0)
                    {
                        _pp += 880 / sr;
                        double trem = 0.5 + 0.5 * System.Math.Sin(t * 2 * System.Math.PI * (2 + 4 * x));
                        s += (System.Math.Sin(2 * System.Math.PI * _pp) + System.Math.Sin(2 * System.Math.PI * _pp * 1.0595))
                             * 0.05 * (x - 0.6) / 0.4 * trem;
                    }
                    // Hi-hat ticks.
                    _noise = _noise * 1664525u + 1013904223u;
                    double white = (_noise >> 9) / 4194304.0 - 1.0;
                    _tickEnv *= 1 - 60.0 / sr;
                    s += white * _tickEnv * 0.08;
                    // Heartbeat kick in the last stretch.
                    _kickEnv *= 1 - 12.0 / sr;
                    _kickPhase += (45 + 90 * _kickEnv) / sr;
                    s += System.Math.Sin(2 * System.Math.PI * _kickPhase) * _kickEnv * 0.6;

                    if (ending == 1)
                    {
                        double k = System.Math.Min(1, sinceEnd / 1.5) * System.Math.Max(0, 1 - sinceEnd / 12.0);
                        double chord = 0;
                        foreach (var f in Chord) chord += System.Math.Sin(2 * System.Math.PI * f * t);
                        s = s * System.Math.Max(0, 1 - sinceEnd / 2.0) * 0.6 + chord * 0.07 * k;
                    }
                    else if (ending == 2)
                    {
                        s *= System.Math.Max(0, 1 - sinceEnd / 6.0);
                    }
                    data[i] = (float)System.Math.Tanh(s * 1.2);
                }
            }
        }
    }
}
