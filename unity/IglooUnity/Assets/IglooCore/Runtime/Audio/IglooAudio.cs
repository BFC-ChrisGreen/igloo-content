using System;
using System.Collections.Generic;
using UnityEngine;

namespace IglooCore
{
    public enum IglooBus { Music = 0, Ambience = 1, Effects = 2, Voice = 3 }

    /// <summary>How a voice line is processed. PA comes from all round; the others from a bearing.</summary>
    public enum VoiceStyle { Plain, Phone, PA, Evil }

    public enum SpeakerLayout { Auto, Stereo, Quad, Surround51, Surround71 }

    /// <summary>One voice line: audio plus who says it and the words (for subtitles).</summary>
    [Serializable]
    public class VoiceLine
    {
        public string id;
        public string who;
        [TextArea] public string text;
        public AudioClip clip;
    }

    /// <summary>
    /// Surround sound for the Igloo. Sounds are placed by bearing round the listener with Unity's panner,
    /// which follows the output's speaker layout (stereo, quad, 5.1, 7.1; chosen automatically).
    /// Four buses with level steps, a master limiter, voice lines with subtitles, speaker and direction tests.
    /// </summary>
    [DefaultExecutionOrder(-150)]
    public sealed class IglooAudio : MonoBehaviour
    {
        public static IglooAudio Instance { get; private set; }

        public static readonly float[] LevelSteps = { 0f, 0.25f, 0.5f, 0.75f, 1f, 1.25f, 1.5f };

        [Tooltip("Bus levels: Music, Ambience, Effects, Voice.")]
        public float[] levels = { 0.8f, 1f, 1f, 1f };
        public SpeakerLayout layout = SpeakerLayout.Auto;
        [Tooltip("Degrees added to every sound's bearing, to line the sound up with the room's speakers.")]
        public float turn;
        public float sourceDistance = 3f;

        public bool Muted { get; private set; }
        public bool IsSpeaking => _speaking != null;
        public string SpeakingId => _speaking?.line.id;

        /// <summary>Subtitles: who, text, duration in seconds. who == null clears.</summary>
        public event Action<string, string, float> Subtitle;
        /// <summary>Direction-test marker: a bearing to show, or null to hide.</summary>
        public event Action<float?> Marker;

        class Placed
        {
            public AudioSource src;
            public IglooBus bus;
            public float baseVolume;
            public float bearing, elevation;
            public bool owned; // pooled one-shot (returns to pool when done)
        }

        readonly List<Placed> _placed = new List<Placed>();
        readonly Stack<AudioSource> _pool = new Stack<AudioSource>();
        Transform _ears;
        Transform _sources;
        AudioClip _ping, _chime;

        void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            ApplyLayout();
            var listener = FindAnyObjectByType<AudioListener>();
            _ears = listener != null ? listener.transform : transform;
            if (listener != null && listener.GetComponent<IglooLimiter>() == null) listener.gameObject.AddComponent<IglooLimiter>();
            _sources = new GameObject("Igloo Sounds").transform;
            _sources.SetParent(transform, false);
            _ping = IglooSynth.Clip("ping", IglooSynth.Mix(
                IglooSynth.Env(IglooSynth.BandPass(IglooSynth.Pink(0.35f, 7), 1500, 0.6f), 0.01f, 6),
                IglooSynth.Env(IglooSynth.Tone(0.25f, 1046), 0.005f, 5), 0, 0.5f));
            _chime = IglooSynth.Clip("chime", IglooSynth.Mix(
                IglooSynth.Env(IglooSynth.Mix(IglooSynth.Tone(1.4f, 659.25f), IglooSynth.Tone(1.4f, 1325f), 0, 0.25f), 0.005f, 4),
                IglooSynth.Env(IglooSynth.Mix(IglooSynth.Tone(1.4f, 523.25f), IglooSynth.Tone(1.4f, 1052f), 0, 0.25f), 0.005f, 4), 0.42f), true, 0.6f);
        }

        void OnDestroy()
        {
            if (Instance == this) Instance = null;
        }

        // ------------------------------------------------------------ layout and levels

        public SpeakerLayout ActiveLayout => AudioSettings.speakerMode switch
        {
            AudioSpeakerMode.Mono or AudioSpeakerMode.Stereo => SpeakerLayout.Stereo,
            AudioSpeakerMode.Quad => SpeakerLayout.Quad,
            AudioSpeakerMode.Mode5point1 or AudioSpeakerMode.Surround => SpeakerLayout.Surround51,
            AudioSpeakerMode.Mode7point1 => SpeakerLayout.Surround71,
            _ => SpeakerLayout.Stereo,
        };

        public static string LayoutName(SpeakerLayout l) => l switch
        {
            SpeakerLayout.Stereo => "Stereo", SpeakerLayout.Quad => "Quad", SpeakerLayout.Surround51 => "5.1",
            SpeakerLayout.Surround71 => "7.1", _ => "Auto",
        };

        /// <summary>Picks the speaker mode: Auto uses what the sound card reports.</summary>
        public void ApplyLayout()
        {
            var want = layout switch
            {
                SpeakerLayout.Stereo => AudioSpeakerMode.Stereo,
                SpeakerLayout.Quad => AudioSpeakerMode.Quad,
                SpeakerLayout.Surround51 => AudioSpeakerMode.Mode5point1,
                SpeakerLayout.Surround71 => AudioSpeakerMode.Mode7point1,
                _ => AudioSettings.driverCapabilities,
            };
            var cfg = AudioSettings.GetConfiguration();
            if (cfg.speakerMode == want) return;
            cfg.speakerMode = want;
            // Reset stops everything that is playing, so loops are restarted below.
            if (AudioSettings.Reset(cfg))
                foreach (var p in _placed) if (p.src != null && p.src.loop) p.src.Play();
        }

        public void CycleLayout()
        {
            layout = (SpeakerLayout)(((int)layout + 1) % 5);
            ApplyLayout();
        }

        public void SetMuted(bool muted)
        {
            Muted = muted;
            AudioListener.volume = muted ? 0f : 1f;
        }

        public void ToggleMute() => SetMuted(!Muted);

        public float Level(IglooBus bus) => levels[(int)bus];

        public void CycleLevel(IglooBus bus)
        {
            float cur = levels[(int)bus];
            int i = Array.FindIndex(LevelSteps, s => s > cur + 0.01f);
            levels[(int)bus] = i < 0 ? LevelSteps[0] : LevelSteps[i];
        }

        public void Turn(float degrees) => turn = Mathf.Repeat(turn + degrees + 180f, 360f) - 180f;

        // ------------------------------------------------------------ playing

        /// <summary>Play a clip once from a bearing (degrees clockwise from the front).</summary>
        public AudioSource Play(AudioClip clip, float bearing, IglooBus bus = IglooBus.Effects, float volume = 1f, float pitch = 1f, float elevation = 0f, float spread = 0f)
        {
            if (clip == null) return null;
            var src = _pool.Count > 0 ? _pool.Pop() : NewSource("one-shot");
            src.gameObject.SetActive(true);
            Setup(src, clip, false, pitch, spread);
            var p = new Placed { src = src, bus = bus, baseVolume = volume, bearing = bearing, elevation = elevation, owned = true };
            _placed.Add(p);
            Apply(p);
            src.Play();
            return src;
        }

        /// <summary>A looping sound at a bearing. Keep the source to change its volume with SetVolume.</summary>
        public AudioSource Loop(AudioClip clip, float bearing, IglooBus bus, float volume = 1f, float elevation = 0f, float spread = 0f)
        {
            var src = NewSource("loop " + (clip != null ? clip.name : ""));
            Setup(src, clip, true, 1f, spread);
            src.time = clip != null ? UnityEngine.Random.Range(0f, clip.length) : 0f;
            var p = new Placed { src = src, bus = bus, baseVolume = volume, bearing = bearing, elevation = elevation };
            _placed.Add(p);
            Apply(p);
            src.Play();
            return src;
        }

        /// <summary>The same loop from four directions, so it fills the room (room tone, music, PA).</summary>
        public AudioSource[] LoopAllRound(AudioClip clip, IglooBus bus, float volume = 1f)
        {
            var arr = new AudioSource[4];
            for (int i = 0; i < 4; i++)
            {
                arr[i] = Loop(clip, 45f + 90f * i, bus, volume * 0.5f, 0f, 60f);
                arr[i].timeSamples = 0;
            }
            return arr;
        }

        public void SetVolume(AudioSource src, float volume)
        {
            foreach (var p in _placed) if (p.src == src) { p.baseVolume = volume; Apply(p); return; }
        }

        public void SetBearing(AudioSource src, float bearing)
        {
            foreach (var p in _placed) if (p.src == src) { p.bearing = bearing; Apply(p); return; }
        }

        public void StopAndRemove(AudioSource src)
        {
            for (int i = _placed.Count - 1; i >= 0; i--)
            {
                if (_placed[i].src != src) continue;
                var p = _placed[i];
                _placed.RemoveAt(i);
                if (p.src == null) continue;
                p.src.Stop();
                if (p.owned) Recycle(p.src); else Destroy(p.src.gameObject);
            }
        }

        AudioSource NewSource(string name)
        {
            var go = new GameObject(name);
            go.transform.SetParent(_sources, false);
            return go.AddComponent<AudioSource>();
        }

        void Recycle(AudioSource src)
        {
            src.clip = null;
            src.gameObject.SetActive(false);
            _pool.Push(src);
        }

        static void Setup(AudioSource src, AudioClip clip, bool loop, float pitch, float spread)
        {
            src.clip = clip;
            src.loop = loop;
            src.pitch = pitch;
            src.playOnAwake = false;
            src.spatialBlend = 1f;
            src.dopplerLevel = 0f;
            src.spread = spread;
            src.rolloffMode = AudioRolloffMode.Linear; // no distance fall-off: placement only
            src.minDistance = 100f;
            src.maxDistance = 101f;
        }

        void Apply(Placed p)
        {
            if (p.src == null) return;
            p.src.volume = Mathf.Clamp01(p.baseVolume * levels[(int)p.bus]);
            p.src.transform.position = _ears.position + IglooMath.Direction(p.bearing + turn, p.elevation) * sourceDistance;
        }

        void Update()
        {
            for (int i = _placed.Count - 1; i >= 0; i--)
            {
                var p = _placed[i];
                if (p.src == null) { _placed.RemoveAt(i); continue; }
                if (p.owned && !p.src.isPlaying)
                {
                    _placed.RemoveAt(i);
                    Recycle(p.src);
                    continue;
                }
                Apply(p);
            }
            UpdateVoice();
            UpdateTests();
        }

        // ------------------------------------------------------------ voices

        class Speaking
        {
            public VoiceLine line;
            public VoiceStyle style;
            public float? bearing;
            public Action done;
            public readonly List<AudioSource> sources = new List<AudioSource>();
            public float endsAt;
            public float startsAt;
            public bool started;
        }

        readonly Queue<Speaking> _voiceQueue = new Queue<Speaking>();
        Speaking _speaking;

        /// <summary>Queue a voice line. bearing null = from the front (Plain) or all round (PA).</summary>
        public void Speak(VoiceLine line, VoiceStyle style, float? bearing = null, Action done = null)
        {
            if (line == null) return;
            _voiceQueue.Enqueue(new Speaking { line = line, style = style, bearing = bearing, done = done });
        }

        /// <summary>Stops the current line and clears the queue. Done callbacks are not called.</summary>
        public void StopVoice()
        {
            _voiceQueue.Clear();
            if (_speaking != null)
            {
                foreach (var s in _speaking.sources) if (s != null) Destroy(s.gameObject);
                _speaking = null;
                Subtitle?.Invoke(null, null, 0);
            }
        }

        void UpdateVoice()
        {
            if (_speaking == null && _voiceQueue.Count > 0) Begin(_voiceQueue.Dequeue());
            if (_speaking == null) return;
            var sp = _speaking;
            if (!sp.started && Time.unscaledTime >= sp.startsAt)
            {
                sp.started = true;
                foreach (var s in sp.sources) s.Play();
                float pitch = sp.sources.Count > 0 ? sp.sources[0].pitch : 1f;
                float dur = sp.line.clip != null ? sp.line.clip.length / pitch : Mathf.Max(2f, sp.line.text.Length / 14f);
                sp.endsAt = Time.unscaledTime + dur + 0.3f;
                Subtitle?.Invoke(sp.line.who, sp.line.text, dur);
            }
            foreach (var s in sp.sources)
                if (s != null) s.volume = Mathf.Clamp01((sp.style == VoiceStyle.PA ? 0.6f : 1f) * levels[(int)IglooBus.Voice]);
            if (sp.started && Time.unscaledTime >= sp.endsAt)
            {
                foreach (var s in sp.sources) if (s != null) Destroy(s.gameObject);
                _speaking = null;
                sp.done?.Invoke();
            }
        }

        void Begin(Speaking sp)
        {
            _speaking = sp;
            sp.startsAt = Time.unscaledTime;
            if (sp.style == VoiceStyle.PA)
            {
                // Building tannoy: a chime first, then the voice from all round with a hall reverb.
                for (int i = 0; i < 4; i++) Play(_chime, 45f + 90f * i, IglooBus.Voice, 0.35f, 1f, 25f, 60f);
                sp.startsAt += 1.2f;
                for (int i = 0; i < 4; i++)
                {
                    var s = VoiceSource(sp.line.clip, 45f + 90f * i, 25f, 60f);
                    s.gameObject.AddComponent<AudioHighPassFilter>().cutoffFrequency = 250f;
                    s.gameObject.AddComponent<AudioLowPassFilter>().cutoffFrequency = 5000f;
                    var rev = s.gameObject.AddComponent<AudioReverbFilter>();
                    rev.reverbPreset = AudioReverbPreset.Hallway;
                    rev.dryLevel = -400f;
                    sp.sources.Add(s);
                }
                return;
            }
            float b = sp.bearing ?? 0f;
            var src = VoiceSource(sp.line.clip, b, 0f, sp.style == VoiceStyle.Evil ? 40f : 0f);
            switch (sp.style)
            {
                case VoiceStyle.Phone:
                    src.gameObject.AddComponent<AudioHighPassFilter>().cutoffFrequency = 350f;
                    src.gameObject.AddComponent<AudioLowPassFilter>().cutoffFrequency = 3400f;
                    src.gameObject.AddComponent<AudioDistortionFilter>().distortionLevel = 0.25f;
                    break;
                case VoiceStyle.Evil:
                    src.pitch = 0.86f;
                    src.gameObject.AddComponent<AudioDistortionFilter>().distortionLevel = 0.45f;
                    src.gameObject.AddComponent<AudioLowPassFilter>().cutoffFrequency = 6500f;
                    var echo = src.gameObject.AddComponent<AudioEchoFilter>();
                    echo.delay = 110f;
                    echo.decayRatio = 0.35f;
                    echo.wetMix = 0.35f;
                    echo.dryMix = 1f;
                    break;
            }
            sp.sources.Add(src);
        }

        AudioSource VoiceSource(AudioClip clip, float bearing, float elevation, float spread)
        {
            var src = NewSource("voice");
            Setup(src, clip, false, 1f, spread);
            src.transform.position = _ears.position + IglooMath.Direction(bearing + turn, elevation) * sourceDistance;
            src.volume = levels[(int)IglooBus.Voice];
            return src;
        }

        // ------------------------------------------------------------ tests

        /// <summary>Speaker name and bearing for each speaker in the active layout.</summary>
        public (string name, float bearing)[] Speakers() => ActiveLayout switch
        {
            SpeakerLayout.Quad => new[] { ("Front left", -45f), ("Front right", 45f), ("Rear right", 135f), ("Rear left", -135f) },
            SpeakerLayout.Surround51 => new[] { ("Front left", -30f), ("Centre", 0f), ("Front right", 30f), ("Surround right", 110f), ("Surround left", -110f) },
            SpeakerLayout.Surround71 => new[] { ("Front left", -30f), ("Centre", 0f), ("Front right", 30f), ("Side right", 90f), ("Back right", 150f), ("Back left", -150f), ("Side left", -90f) },
            _ => new[] { ("Left", -30f), ("Right", 30f) },
        };

        readonly Queue<(float at, Action act)> _tests = new Queue<(float, Action)>();
        public string TestStatus { get; private set; }

        /// <summary>Pings each speaker in turn and names it (status + subtitle).</summary>
        public void SpeakerTest()
        {
            _tests.Clear();
            float t = Time.unscaledTime;
            foreach (var (name, bearing) in Speakers())
            {
                var n = name; var b = bearing;
                _tests.Enqueue((t, () =>
                {
                    TestStatus = "Playing: " + n;
                    Play(_ping, b - turn, IglooBus.Effects, 1f); // speakers are fixed, so undo the turn
                    Play(_ping, b - turn, IglooBus.Effects, 1f, 1.5f);
                    Marker?.Invoke(b - turn);
                }));
                t += 1.3f;
            }
            _tests.Enqueue((t, () => { TestStatus = null; Marker?.Invoke(null); }));
        }

        /// <summary>A ping that goes round the room in 45-degree steps with a visible marker.</summary>
        public void DirectionTest()
        {
            _tests.Clear();
            float t = Time.unscaledTime;
            for (int k = 0; k < 8; k++)
            {
                float b = k * 45f;
                _tests.Enqueue((t, () => { TestStatus = $"Direction {b:0}°"; Marker?.Invoke(b); Play(_ping, b); }));
                t += 1.1f;
            }
            _tests.Enqueue((t, () => { TestStatus = null; Marker?.Invoke(null); }));
        }

        /// <summary>One ping at the front, with the marker, after turning the sound.</summary>
        public void FrontPing()
        {
            _tests.Clear();
            float t = Time.unscaledTime;
            _tests.Enqueue((t, () => { Marker?.Invoke(0f); Play(_ping, 0f); }));
            _tests.Enqueue((t + 1.2f, () => Marker?.Invoke(null)));
        }

        void UpdateTests()
        {
            while (_tests.Count > 0 && Time.unscaledTime >= _tests.Peek().at) _tests.Dequeue().act();
        }
    }
}
