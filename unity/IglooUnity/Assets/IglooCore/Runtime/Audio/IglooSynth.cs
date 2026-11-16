using System;
using UnityEngine;

namespace IglooCore
{
    /// <summary>
    /// Tiny offline synth for placeholder and procedural sounds: builds float buffers, then AudioClips.
    /// Everything is deterministic for a given seed. Not real-time; build clips once at start.
    /// </summary>
    public static class IglooSynth
    {
        public const int Rate = 48000;

        public static int N(float seconds) => Mathf.Max(1, Mathf.RoundToInt(seconds * Rate));

        public static AudioClip Clip(string name, float[] samples, bool normalise = true, float peak = 0.9f)
        {
            if (normalise) Normalise(samples, peak);
            var clip = AudioClip.Create(name, samples.Length, 1, Rate, false);
            clip.SetData(samples, 0);
            return clip;
        }

        // ------------------------------------------------------------ sources

        public static float[] White(float seconds, int seed)
        {
            var r = new System.Random(seed);
            var b = new float[N(seconds)];
            for (int i = 0; i < b.Length; i++) b[i] = (float)(r.NextDouble() * 2 - 1);
            return b;
        }

        public static float[] Pink(float seconds, int seed)
        {
            var r = new System.Random(seed);
            var b = new float[N(seconds)];
            double b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
            for (int i = 0; i < b.Length; i++)
            {
                double w = r.NextDouble() * 2 - 1;
                b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
                b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
                b[i] = (float)((b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11);
                b6 = w * 0.115926;
            }
            return b;
        }

        public static float[] Brown(float seconds, int seed)
        {
            var r = new System.Random(seed);
            var b = new float[N(seconds)];
            double last = 0;
            for (int i = 0; i < b.Length; i++)
            {
                last = (last + 0.02 * (r.NextDouble() * 2 - 1)) / 1.02;
                b[i] = (float)(last * 3.5);
            }
            return b;
        }

        public enum Wave { Sine, Square, Saw, Triangle }

        /// <summary>Oscillator gliding from f0 to f1 (exponentially).</summary>
        public static float[] Tone(float seconds, float f0, float f1 = -1, Wave wave = Wave.Sine)
        {
            if (f1 <= 0) f1 = f0;
            var b = new float[N(seconds)];
            double phase = 0;
            for (int i = 0; i < b.Length; i++)
            {
                double t = (double)i / b.Length;
                double f = f0 * Math.Pow(f1 / f0, t);
                phase += f / Rate;
                double p = phase - Math.Floor(phase);
                b[i] = wave switch
                {
                    Wave.Sine => (float)Math.Sin(2 * Math.PI * p),
                    Wave.Square => p < 0.5 ? 0.7f : -0.7f,
                    Wave.Saw => (float)(2 * p - 1) * 0.7f,
                    _ => (float)(4 * Math.Abs(p - 0.5) - 1),
                };
            }
            return b;
        }

        // ------------------------------------------------------------ processing (in place, returns the buffer)

        /// <summary>Attack/decay envelope: linear attack, exponential decay to silence by the end.</summary>
        public static float[] Env(float[] b, float attack, float decayShape = 5f)
        {
            int a = N(attack);
            for (int i = 0; i < b.Length; i++)
            {
                float g = i < a ? (float)i / a : Mathf.Exp(-decayShape * (i - a) / (float)Mathf.Max(1, b.Length - a));
                b[i] *= g;
            }
            FadeEdges(b, 0.002f);
            return b;
        }

        public static float[] Gain(float[] b, float g)
        {
            for (int i = 0; i < b.Length; i++) b[i] *= g;
            return b;
        }

        public static float[] LowPass(float[] b, float cutoff) => Biquad(b, cutoff, 0.707f, 0);
        public static float[] HighPass(float[] b, float cutoff) => Biquad(b, cutoff, 0.707f, 1);
        public static float[] BandPass(float[] b, float centre, float q) => Biquad(b, centre, q, 2);

        static float[] Biquad(float[] b, float f, float q, int type)
        {
            double w0 = 2 * Math.PI * Mathf.Clamp(f, 10, Rate * 0.45f) / Rate;
            double cos = Math.Cos(w0), alpha = Math.Sin(w0) / (2 * q);
            double b0, b1, b2, a0 = 1 + alpha, a1 = -2 * cos, a2 = 1 - alpha;
            switch (type)
            {
                case 0: b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2; break;
                case 1: b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2; break;
                default: b0 = alpha; b1 = 0; b2 = -alpha; break;
            }
            double x1 = 0, x2 = 0, y1 = 0, y2 = 0;
            for (int i = 0; i < b.Length; i++)
            {
                double x = b[i];
                double y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
                x2 = x1; x1 = x; y2 = y1; y1 = y;
                b[i] = (float)y;
            }
            return b;
        }

        /// <summary>Soft saturation.</summary>
        public static float[] Drive(float[] b, float amount)
        {
            for (int i = 0; i < b.Length; i++) b[i] = (float)Math.Tanh(b[i] * amount);
            return b;
        }

        /// <summary>Adds src into dst starting at offset seconds, scaled by gain. dst grows if needed.</summary>
        public static float[] Mix(float[] dst, float[] src, float offsetSeconds = 0, float gain = 1)
        {
            int o = N(offsetSeconds);
            if (offsetSeconds <= 0) o = 0;
            if (o + src.Length > dst.Length) Array.Resize(ref dst, o + src.Length);
            for (int i = 0; i < src.Length; i++) dst[o + i] += src[i] * gain;
            return dst;
        }

        public static float[] Silence(float seconds) => new float[N(seconds)];

        public static void FadeEdges(float[] b, float seconds)
        {
            int n = Mathf.Min(N(seconds), b.Length / 2);
            for (int i = 0; i < n; i++)
            {
                float g = (float)i / n;
                b[i] *= g;
                b[b.Length - 1 - i] *= g;
            }
        }

        /// <summary>Makes a buffer loop seamlessly by crossfading its tail into its head. Result is shorter by fade.</summary>
        public static float[] Loopable(float[] b, float fadeSeconds)
        {
            int f = Mathf.Min(N(fadeSeconds), b.Length / 3);
            var o = new float[b.Length - f];
            Array.Copy(b, f, o, 0, o.Length);
            for (int i = 0; i < f; i++)
            {
                float t = (float)i / f;
                // equal-power crossfade: tail (fading out) over head (fading in)
                o[o.Length - f + i] = b[b.Length - f + i] * Mathf.Cos(t * Mathf.PI / 2) + b[i] * Mathf.Sin(t * Mathf.PI / 2);
            }
            return o;
        }

        public static void Normalise(float[] b, float peak)
        {
            float m = 0;
            foreach (var s in b) m = Mathf.Max(m, Mathf.Abs(s));
            if (m < 1e-6f) return;
            float g = peak / m;
            for (int i = 0; i < b.Length; i++) b[i] *= g;
        }
    }
}
