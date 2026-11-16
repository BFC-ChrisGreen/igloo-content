using UnityEngine;

namespace IglooCore
{
    /// <summary>
    /// Master limiter on the AudioListener: pushes the whole mix up (rooms were too quiet before) and stops it clipping.
    /// Instant attack, smooth release, hard ceiling.
    /// </summary>
    public sealed class IglooLimiter : MonoBehaviour
    {
        [Tooltip("Gain before limiting, dB. Raise if the room is still quiet.")]
        public float inputGainDb = 6f;
        [Tooltip("Output ceiling, dBFS.")]
        public float ceilingDb = -0.8f;
        public float releaseSeconds = 0.25f;

        /// <summary>Gain reduction in the last block, dB (0 = not limiting). For a meter.</summary>
        public float ReductionDb { get; private set; }

        float _env = 1f;
        int _rate;

        void Awake() => _rate = AudioSettings.outputSampleRate;

        void OnAudioFilterRead(float[] data, int channels)
        {
            float gIn = Mathf.Pow(10f, inputGainDb / 20f);
            float ceil = Mathf.Pow(10f, ceilingDb / 20f);
            float rel = Mathf.Exp(-1f / (Mathf.Max(0.01f, releaseSeconds) * Mathf.Max(8000, _rate)));
            float minEnv = 1f;
            for (int i = 0; i < data.Length; i += channels)
            {
                float peak = 0f;
                for (int c = 0; c < channels; c++) peak = Mathf.Max(peak, Mathf.Abs(data[i + c]));
                peak *= gIn;
                float target = peak > ceil ? ceil / peak : 1f;
                _env = target < _env ? target : target + (_env - target) * rel;
                if (_env < minEnv) minEnv = _env;
                float g = gIn * _env;
                for (int c = 0; c < channels; c++) data[i + c] = Mathf.Clamp(data[i + c] * g, -ceil, ceil);
            }
            ReductionDb = 20f * Mathf.Log10(Mathf.Max(1e-4f, minEnv));
        }
    }
}
