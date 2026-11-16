using IglooCore;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Igloo.Lockdown
{
    /// <summary>Shorthands that mirror the web game's canvas helpers (T, wrap, rr, button), in the same pixel coordinates.</summary>
    static class Draw
    {
        public static Color H(string hex) => IglooUI.Hex(hex);

        /// <summary>One line of text, vertical middle at yMid. align -1 left, 0 centre, 1 right.</summary>
        public static TextMeshProUGUI T(Transform p, string text, float x, float yMid, float size, string col, bool bold = false,
            int align = -1, float maxW = 1400, TMP_FontAsset font = null)
            => IglooUI.Label(p, text, x, yMid, size, H(col), bold ? FontStyles.Bold : FontStyles.Normal, align, maxW, font);

        /// <summary>Wrapped paragraph. yFirstMid is the middle of the first line (as in the web game's wrap()).</summary>
        public static TextMeshProUGUI Wrap(Transform p, string text, float x, float yFirstMid, float w, float size, float lineH, string col,
            bool bold = false, int align = -1, int maxLines = 12, TMP_FontAsset font = null)
        {
            float top = yFirstMid - lineH / 2;
            float left = align == 0 ? x - w / 2 : x;
            var t = IglooUI.Text(p, left, top, w, lineH * maxLines, text, size, H(col), bold ? FontStyles.Bold : FontStyles.Normal,
                align == 0 ? TextAlignmentOptions.Top : TextAlignmentOptions.TopLeft, font, true, LineSpacing(size, lineH));
            return t;
        }

        public static float LineSpacing(float size, float lineH) => (lineH / size - 1.15f) * 100f;

        /// <summary>Height a wrapped paragraph will take at a fixed size (for placing things under it).</summary>
        public static float Measure(TextMeshProUGUI t, float width)
        {
            t.enableAutoSizing = false;
            t.fontSize = t.fontSizeMax;
            return t.GetPreferredValues(t.text, width, 0).y;
        }

        public static Image Rr(Transform p, float x, float y, float w, float h, float r, string col, string border = null, float lw = 3)
            => IglooUI.Box(p, x, y, w, h, H(col), r, border != null ? H(border) : (Color?)null, lw);

        public static Image Rect(Transform p, float x, float y, float w, float h, string col) => IglooUI.Box(p, x, y, w, h, H(col));

        public static Image Rect(Transform p, float x, float y, float w, float h, Color col) => IglooUI.Box(p, x, y, w, h, col);

        public static IglooButton Btn(Transform p, float x, float y, float w, float h, string label, System.Action fn, ButtonStyle style, string hover = null)
            => IglooUI.Button(p, x, y, w, h, label, fn, style, hover);

        /// <summary>The web game's default light button.</summary>
        public static ButtonStyle Light(float size = 32) => ButtonStyle.Light.With(size: size);

        public static ButtonStyle Style(string bg, string hover, string fg = "#ffffff", string hoverFg = null, float size = 28, float r = 10, string border = null, float lw = 3)
        {
            var s = ButtonStyle.Solid(bg, hover, fg, size);
            s.hoverFg = H(hoverFg ?? fg);
            s.radius = r;
            if (border != null) { s.border = H(border); s.borderWidth = lw; }
            return s;
        }

        /// <summary>A clear button over an area, for clickable rows and cards. Children can be added on top.</summary>
        public static IglooButton Area(Transform p, float x, float y, float w, float h, System.Action fn, string bg, string hover, float r = 0, string label = null)
        {
            var s = Style(bg, hover, "#000000", null, 20, r);
            return IglooUI.Button(p, x, y, w, h, "", fn, s, label);
        }

        /// <summary>A right- or left-pointing triangle, drawn with a text glyph.</summary>
        public static void Tri(Transform p, float cx, float cy, float s, int dir, string col)
            => IglooUI.Triangle(p, cx, cy, s * 2, dir, H(col));

        /// <summary>A button showing a triangle arrow instead of text.</summary>
        public static IglooButton ArrowBtn(Transform p, float x, float y, float w, float h, int dir, System.Action fn, ButtonStyle style, string hover, float size)
        {
            var b = IglooUI.Button(p, x, y, w, h, "", fn, style, hover);
            var tri = IglooUI.Triangle(b.transform, w / 2 + dir * size * 0.08f, h / 2, size, dir, style.fg);
            b.label = null;
            return b;
        }

        public static Texture2D Gradient(string tl, string tr, string bl, string br)
        {
            var tex = new Texture2D(2, 2, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
            tex.SetPixels(new[] { H(bl), H(br), H(tl), H(tr) });
            tex.Apply();
            return tex;
        }

        /// <summary>Full-size gradient background (uses the middle of a 2x2 texture so the blend covers the whole area).</summary>
        public static RawImage GradientFill(Transform p, float x, float y, float w, float h, Texture2D grad)
        {
            var img = IglooUI.Picture(p, x, y, w, h, grad, false);
            img.uvRect = new UnityEngine.Rect(0.25f, 0.25f, 0.5f, 0.5f);
            return img;
        }

        public static string Fmt(float seconds)
        {
            int s = Mathf.Max(0, Mathf.CeilToInt(seconds));
            return $"{s / 60}:{s % 60:00}";
        }
    }
}
