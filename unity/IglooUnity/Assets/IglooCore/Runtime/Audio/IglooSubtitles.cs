using System.Collections.Generic;
using System.Text.RegularExpressions;
using TMPro;
using UnityEngine;

namespace IglooCore
{
    /// <summary>
    /// Shows IglooAudio voice lines as subtitles at the front and the back of the room, a sentence or two at a time.
    /// </summary>
    public sealed class IglooSubtitles : MonoBehaviour
    {
        public float[] bearings = { 0f, 180f };
        public float distance = 2.5f;
        [Tooltip("Height above eye level, metres (keep inside the ±20° band).")]
        public float height = 0.45f;
        public float widthMetres = 2.6f;

        class Chunk { public string who, line; public float from, to; }

        static readonly Regex Sentences = new Regex("[^.!?]+[.!?]+[\"']?|[^.!?]+$");

        readonly List<CanvasGroup> _groups = new List<CanvasGroup>();
        readonly List<TextMeshProUGUI> _who = new List<TextMeshProUGUI>();
        readonly List<TextMeshProUGUI> _lines = new List<TextMeshProUGUI>();
        readonly List<Chunk> _queue = new List<Chunk>();
        float _alpha;
        Chunk _shown;

        void Start()
        {
            var rig = IglooRig.Instance;
            Vector3 eye = rig != null ? rig.EyePosition : Vector3.up * 1.6f;
            foreach (var b in bearings)
            {
                var c = IglooUI.WorldCanvas(transform, $"Subtitles {b:0}", 1800, 220, widthMetres, 900);
                c.position = eye + IglooMath.Place(b, distance, height);
                c.rotation = Quaternion.Euler(0, b, 0);
                IglooUI.Box(c, 0, 0, 1800, 220, new Color(0.03f, 0.04f, 0.055f, 0.85f), 26);
                _who.Add(IglooUI.Text(c, 40, 14, 1720, 50, "", 34, IglooUI.Hex("#ffc040"), FontStyles.Bold, TextAlignmentOptions.Center));
                _lines.Add(IglooUI.Text(c, 60, 66, 1680, 140, "", 46, Color.white, FontStyles.Bold, TextAlignmentOptions.Center));
                var g = c.GetComponent<CanvasGroup>();
                g.alpha = 0;
                _groups.Add(g);
            }
            if (IglooAudio.Instance != null) IglooAudio.Instance.Subtitle += Show;
        }

        void OnDestroy()
        {
            if (IglooAudio.Instance != null) IglooAudio.Instance.Subtitle -= Show;
        }

        /// <summary>Splits text into chunks of about 90 characters on sentence ends, timed by length.</summary>
        public void Show(string who, string text, float duration)
        {
            _queue.Clear();
            if (who == null || string.IsNullOrEmpty(text)) return;
            var parts = new List<string>();
            foreach (Match m in Sentences.Matches(text))
            {
                var p = m.Value.Trim();
                if (p.Length == 0) continue;
                if (parts.Count > 0 && (parts[^1] + " " + p).Length < 90) parts[^1] += " " + p;
                else parts.Add(p);
            }
            int total = 0;
            foreach (var p in parts) total += p.Length;
            float t = Time.unscaledTime;
            foreach (var p in parts)
            {
                float d = (float)p.Length / Mathf.Max(1, total) * duration;
                _queue.Add(new Chunk { who = who, line = p, from = t, to = t + d });
                t += d;
            }
            if (_queue.Count > 0) _queue[^1].to += 0.6f;
        }

        void Update()
        {
            float now = Time.unscaledTime;
            Chunk cur = null;
            foreach (var c in _queue) if (now >= c.from && now < c.to) { cur = c; break; }
            if (cur != null && cur != _shown)
            {
                _shown = cur;
                for (int i = 0; i < _who.Count; i++) { _who[i].text = cur.who; _lines[i].text = cur.line; }
            }
            _alpha = Mathf.MoveTowards(_alpha, cur != null ? 1f : 0f, Time.unscaledDeltaTime * 5f);
            foreach (var g in _groups) g.alpha = _alpha;
        }
    }
}
