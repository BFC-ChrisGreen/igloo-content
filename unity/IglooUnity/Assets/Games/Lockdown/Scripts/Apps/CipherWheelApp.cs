using System;
using IglooCore;
using TMPro;
using UnityEngine;
using UnityEngine.UI;
using static Igloo.Lockdown.Draw;

namespace Igloo.Lockdown
{
    /// <summary>
    /// The Caesar cipher wheel drawing. Outer ring (cream) = PLAIN letters, inner ring (navy) = CODED letters.
    /// Used for the close-up (with clickable letters) and the prop on Alex's desk (no clicks).
    /// </summary>
    public static class CipherWheel
    {
        public const float Outer = 0.47f, Mid = 0.355f, Inner = 0.24f;

        /// <summary>Draws the wheel in a size x size square at (x, y). onInner / onOuter / onHover make it clickable.</summary>
        public static void Build(Transform parent, float x, float y, float size, int shift,
            Action<int> onInner = null, Action<int> onOuter = null, Action<int> onHover = null)
        {
            var root = IglooUI.Rect(parent, "Wheel", x, y, size, size);
            float c = size / 2, r1 = size * Outer, r2 = size * Mid, r3 = size * Inner;
            IglooUI.Circle(root, c, c, r1 + size * 0.006f, H("#6b5420"));
            IglooUI.Circle(root, c, c, r1, H("#f1e6cc"));
            IglooUI.Circle(root, c, c, r2 + size * 0.004f, H("#c9a85c"));
            IglooUI.Circle(root, c, c, r2, H("#1d2f45"));
            IglooUI.Circle(root, c, c, r3, H("#f1e6cc"));

            for (int i = 0; i < 26; i++)
            {
                float a = i / 26f * Mathf.PI * 2 - Mathf.PI / 2, a2 = a + Mathf.PI / 26;
                // Divider between letters, from the inner to the outer edge.
                var line = IglooUI.Rect(root, "Divider", 0, 0, r1 - r3, Mathf.Max(1.5f, size * 0.002f));
                line.pivot = new Vector2(0, 0.5f);
                line.anchoredPosition = new Vector2(c + Mathf.Cos(a2) * r3, -(c + Mathf.Sin(a2) * r3));
                line.localRotation = Quaternion.Euler(0, 0, -a2 * Mathf.Rad2Deg);
                var img = line.gameObject.AddComponent<Image>();
                img.color = new Color(107 / 255f, 84 / 255f, 32 / 255f, 0.45f);
                img.raycastTarget = false;

                char p = (char)('A' + i), q = (char)('A' + (i + shift) % 26);
                float ro = (r1 + r2) / 2, ri = (r2 + r3) / 2;
                float cell = size * 0.085f;
                int idx = i;
                if (onOuter != null)
                {
                    var b = IglooUI.Button(root, c + Mathf.Cos(a) * ro - cell / 2, c + Mathf.Sin(a) * ro - cell / 2, cell, cell, p.ToString(), () => onOuter(idx),
                        Style("#00000000", "#ffb02059", "#1d2b55", "#c3262c", size * 0.052f, cell / 2), $"Plain letter {p}");
                    b.onHoverEnter.AddListener(() => onHover?.Invoke(idx));
                }
                else T(root, p.ToString(), c + Mathf.Cos(a) * ro, c + Mathf.Sin(a) * ro, size * 0.052f, "#1d2b55", true, 0, cell);

                if (onInner != null)
                {
                    var b = IglooUI.Button(root, c + Mathf.Cos(a) * ri - cell / 2, c + Mathf.Sin(a) * ri - cell / 2, cell, cell, q.ToString(), () => onInner(idx),
                        Style("#00000000", "#ffb02080", "#ffb020", "#ffffff", size * 0.05f, cell / 2), $"Coded {q} → plain {p}");
                    b.onHoverEnter.AddListener(() => onHover?.Invoke(idx));
                }
                else T(root, q.ToString(), c + Mathf.Cos(a) * ri, c + Mathf.Sin(a) * ri, size * 0.05f, "#ffb020", true, 0, cell);
            }
            T(root, "KEY", c, c - size * 0.07f, size * 0.038f, "#6b5420", true, 0, size * 0.3f);
            T(root, shift.ToString(), c, c + size * 0.02f, size * 0.12f, "#1d2b55", true, 0, size * 0.3f);
            T(root, "outer: PLAIN", c, c + size * 0.115f, size * 0.024f, "#1d2b55", true, 0, size * 0.4f);
            T(root, "inner: CODED", c, c + size * 0.15f, size * 0.024f, "#b07000", true, 0, size * 0.4f);
        }
    }

    public sealed class CipherWheelApp : IglooApp
    {
        const float WS = 800, WX = 40, WY = 120;
        readonly ILockdownHost _host;
        LockdownGame.CipherState S => _host.Game.Cipher;
        int _hover = -1;

        public CipherWheelApp(ILockdownHost host) => _host = host;

        protected override void Build(RectTransform root)
        {
            const float w = Width, h = Height;
            Rect(root, 0, 0, w, h, "#1a140d");
            TitleBar(root, "Caesar cipher wheel", "#2b2116", "#f1e6cc", "on Alex's desk");
            CipherWheel.Build(root, WX, WY, WS, S.Shift, Decode, i =>
            {
                Say("That is the OUTER ring (plain letters). Click the amber CODED letters on the inner ring.", H("#8a5a00"), 5);
                _host.Sfx.Play(_host.Sfx.error);
            }, i => _hover = i);

            const float X0 = 900;
            Rr(root, X0, 100, 660, 70, 10, "#f1e6cc");
            T(root, "A", X0 + 40, 136, 40, "#1d2b55", true, 0, 60);
            T(root, "OUTER ring = PLAIN letter", X0 + 80, 136, 30, "#1d2b55", true, -1, 560);
            Rr(root, X0, 180, 660, 70, 10, "#1d2f45");
            T(root, "A", X0 + 40, 216, 40, "#ffb020", true, 0, 60);
            T(root, "INNER ring = CODED letter", X0 + 80, 216, 30, "#ffb020", true, -1, 560);

            T(root, "Key", X0, 320, 34, "#c9a85c", true, -1, 100);
            ArrowBtn(root, X0 + 100, 270, 110, 100, -1, () => SetShift(S.Shift - 1), Style("#3a2e20", "#5a4630", "#f1e6cc", "#ffffff", 44), "Key down", 48);
            T(root, S.Shift.ToString(), X0 + 290, 322, 96, "#ffffff", true, 0, 160);
            ArrowBtn(root, X0 + 370, 270, 110, 100, 1, () => SetShift(S.Shift + 1), Style("#3a2e20", "#5a4630", "#f1e6cc", "#ffffff", 44), "Key up", 48);
            Wrap(root, "1. Set the key with the arrows.\n2. Click each CODED letter on the amber inner ring, in order.\n3. Your decoded message builds up below.",
                X0, 410, 660, 27, 40, "#f1e6cc", false, -1, 4);

            Rr(root, X0, 560, 660, 340, 14, "#2b2116", "#5a4630", 2);
            T(root, "Coded letters clicked:", X0 + 30, 605, 26, "#c9a85c", true, -1, 600);
            var coded = T(root, "", X0 + 30, 660, 52, "#ffb020", true, -1, 600);
            coded.characterSpacing = 30;
            IglooUI.LiveText(coded, () => S.Coded.Length > 0 ? S.Coded : "—");
            T(root, "Decoded message:", X0 + 30, 730, 26, "#c9a85c", true, -1, 600);
            var plain = T(root, "", X0 + 30, 800, 72, "#ffffff", true, -1, 430);
            plain.characterSpacing = 30;
            IglooUI.LiveText(plain, () => S.Plain.Length > 0 ? S.Plain : "—");
            Btn(root, X0 + 470, 830, 160, 54, "Clear", () => { S.Clear(); _host.Sfx.Play(_host.Sfx.click); }, ButtonStyle.Dark.With(size: 26));

            IglooUI.LiveText(T(root, "", WX + WS / 2, h - 40, 34, "#ffb020", true, 0, 800), () =>
            {
                if (_hover < 0) return "";
                char p = (char)('A' + _hover), q = (char)('A' + (_hover + S.Shift) % 26);
                return $"coded {q}  →  plain {p}";
            });
        }

        void SetShift(int k)
        {
            S.SetShift(k);
            _host.SetWheel(S.Shift);
            _host.Sfx.Play(_host.Sfx.click);
            Changed();
        }

        void Decode(int i)
        {
            S.Decode(i);
            _host.Sfx.Play(_host.Sfx.key);
        }
    }
}
