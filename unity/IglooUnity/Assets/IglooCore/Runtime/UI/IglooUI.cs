using System;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace IglooCore
{
    /// <summary>Colours for a button. Keep UI colours below the bloom threshold (no values over 1).</summary>
    [Serializable]
    public struct ButtonStyle
    {
        public Color bg, hover, fg, hoverFg, border;
        public float size, radius, borderWidth;
        public FontStyles weight;

        public static ButtonStyle Light => new ButtonStyle
        {
            bg = IglooUI.Hex("#f5f5f5"), hover = IglooUI.Hex("#e6e6e6"), fg = IglooUI.Hex("#111111"), hoverFg = IglooUI.Hex("#111111"),
            size = 32, radius = 10, weight = FontStyles.Bold,
        };

        public static ButtonStyle Dark => new ButtonStyle
        {
            bg = IglooUI.Hex("#2d3640"), hover = IglooUI.Hex("#3f4b58"), fg = Color.white, hoverFg = Color.white,
            size = 28, radius = 10, weight = FontStyles.Bold,
        };

        public static ButtonStyle Solid(string bg, string hover, string fg = "#ffffff", float size = 28) => new ButtonStyle
        {
            bg = IglooUI.Hex(bg), hover = IglooUI.Hex(hover), fg = IglooUI.Hex(fg), hoverFg = IglooUI.Hex(fg),
            size = size, radius = 10, weight = FontStyles.Bold,
        };

        public ButtonStyle With(float? size = null, float? radius = null, string border = null, float borderWidth = 3, string hoverFg = null)
        {
            var s = this;
            if (size.HasValue) s.size = size.Value;
            if (radius.HasValue) s.radius = radius.Value;
            if (border != null) { s.border = IglooUI.Hex(border); s.borderWidth = borderWidth; }
            if (hoverFg != null) s.hoverFg = IglooUI.Hex(hoverFg);
            return s;
        }
    }

    /// <summary>
    /// Builds world-space uGUI in code, in pixel coordinates with the origin at the top-left (like an HTML canvas).
    /// All text auto-sizes down to fit its box, so nothing ever overflows.
    /// </summary>
    public static class IglooUI
    {
        static IglooFonts _fonts;
        static Sprite _round, _triangle;

        public static IglooFonts Fonts
        {
            get
            {
                if (_fonts == null) _fonts = Resources.Load<IglooFonts>("IglooFonts");
                return _fonts;
            }
        }

        public static TMP_FontAsset UIFont => Fonts != null && Fonts.ui != null ? Fonts.ui : TMP_Settings.defaultFontAsset;
        public static TMP_FontAsset MonoFont => Fonts != null && Fonts.mono != null ? Fonts.mono : UIFont;
        public static TMP_FontAsset MonoBoldFont => Fonts != null && Fonts.monoBold != null ? Fonts.monoBold : MonoFont;
        public static TMP_FontAsset HandFont => Fonts != null && Fonts.hand != null ? Fonts.hand : UIFont;

        public static Color Hex(string hex)
        {
            if (string.IsNullOrEmpty(hex)) return Color.clear;
            if (!hex.StartsWith("#")) hex = "#" + hex;
            return ColorUtility.TryParseHtmlString(hex, out var c) ? c : Color.magenta;
        }

        public static Color Alpha(this Color c, float a) { c.a = a; return c; }

        // ------------------------------------------------------------ canvases

        /// <summary>A world-space canvas pxW x pxH pixels, metresW metres wide, pivot in the centre.</summary>
        public static RectTransform WorldCanvas(Transform parent, string name, float pxW, float pxH, float metresW, int sortingOrder = 0)
        {
            var go = new GameObject(name, typeof(RectTransform));
            var rt = (RectTransform)go.transform;
            rt.SetParent(parent, false);
            var canvas = go.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.WorldSpace;
            canvas.sortingOrder = sortingOrder;
            canvas.additionalShaderChannels = AdditionalCanvasShaderChannels.TexCoord1 | AdditionalCanvasShaderChannels.Normal | AdditionalCanvasShaderChannels.Tangent;
            rt.sizeDelta = new Vector2(pxW, pxH);
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.localScale = Vector3.one * (metresW / pxW);
            go.AddComponent<CanvasGroup>();
            return rt;
        }

        // ------------------------------------------------------------ elements

        public static RectTransform Rect(Transform parent, string name, float x, float y, float w, float h)
        {
            var go = new GameObject(name, typeof(RectTransform));
            var rt = (RectTransform)go.transform;
            rt.SetParent(parent, false);
            rt.anchorMin = rt.anchorMax = new Vector2(0, 1);
            rt.pivot = new Vector2(0, 1);
            rt.anchoredPosition = new Vector2(x, -y);
            rt.sizeDelta = new Vector2(w, h);
            return rt;
        }

        public static RectTransform Fill(Transform parent, string name)
        {
            var go = new GameObject(name, typeof(RectTransform));
            var rt = (RectTransform)go.transform;
            rt.SetParent(parent, false);
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = rt.offsetMax = Vector2.zero;
            return rt;
        }

        /// <summary>Filled box, optionally rounded and outlined.</summary>
        public static Image Box(Transform parent, float x, float y, float w, float h, Color colour, float radius = 0, Color? border = null, float borderWidth = 3)
        {
            var rt = Rect(parent, "Box", x, y, w, h);
            Image img;
            if (border.HasValue && border.Value.a > 0 && colour.a < 0.99f)
            {
                // See-through fill: draw the border as four edges so it doesn't show through.
                img = rt.gameObject.AddComponent<Image>();
                SetRound(img, radius);
                img.color = colour;
                Edges(rt, w, h, borderWidth, border.Value);
            }
            else if (border.HasValue && border.Value.a > 0)
            {
                var outer = rt.gameObject.AddComponent<Image>();
                SetRound(outer, radius);
                outer.color = border.Value;
                var inner = Rect(rt, "Fill", borderWidth, borderWidth, w - 2 * borderWidth, h - 2 * borderWidth).gameObject.AddComponent<Image>();
                SetRound(inner, Mathf.Max(0, radius - borderWidth));
                inner.color = colour;
                inner.raycastTarget = false;
                img = outer;
            }
            else
            {
                img = rt.gameObject.AddComponent<Image>();
                SetRound(img, radius);
                img.color = colour;
            }
            img.raycastTarget = false;
            return img;
        }

        static void Edges(Transform parent, float w, float h, float bw, Color c)
        {
            foreach (var (x, y, ew, eh) in new[] { (0f, 0f, w, bw), (0f, h - bw, w, bw), (0f, bw, bw, h - 2 * bw), (w - bw, bw, bw, h - 2 * bw) })
            {
                var e = Rect(parent, "Edge", x, y, ew, eh).gameObject.AddComponent<Image>();
                e.color = c;
                e.raycastTarget = false;
            }
        }

        public static Image Circle(Transform parent, float cx, float cy, float r, Color colour)
        {
            var img = Box(parent, cx - r, cy - r, 2 * r, 2 * r, colour, r);
            return img;
        }

        static void SetRound(Image img, float radius)
        {
            if (radius <= 0.5f) return;
            img.sprite = RoundSprite();
            img.type = Image.Type.Sliced;
            // The sprite's corner is 32 px; scale it to the radius we want.
            img.pixelsPerUnitMultiplier = 32f / radius;
        }

        static Sprite RoundSprite()
        {
            if (_round != null) return _round;
            const int n = 96, r = 32;
            var tex = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, name = "IglooRound" };
            var px = new Color32[n * n];
            for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
            {
                float dx = Mathf.Max(0, Mathf.Max(r - x - 0.5f, x + 0.5f - (n - r)));
                float dy = Mathf.Max(0, Mathf.Max(r - y - 0.5f, y + 0.5f - (n - r)));
                float d = Mathf.Sqrt(dx * dx + dy * dy);
                byte a = (byte)(255 * Mathf.Clamp01(r - d + 0.5f));
                px[y * n + x] = new Color32(255, 255, 255, a);
            }
            tex.SetPixels32(px);
            tex.Apply();
            _round = Sprite.Create(tex, new UnityEngine.Rect(0, 0, n, n), new Vector2(0.5f, 0.5f), 100, 0, SpriteMeshType.FullRect, new Vector4(r, r, r, r));
            return _round;
        }

        /// <summary>
        /// Text in a box. size is the largest font size; it shrinks to fit (down to 40%).
        /// </summary>
        public static TextMeshProUGUI Text(Transform parent, float x, float y, float w, float h, string text, float size, Color colour,
            FontStyles style = FontStyles.Normal, TextAlignmentOptions align = TextAlignmentOptions.TopLeft, TMP_FontAsset font = null,
            bool wrap = true, float lineSpacing = 0)
        {
            var rt = Rect(parent, "Text", x, y, w, h);
            var t = rt.gameObject.AddComponent<TextMeshProUGUI>();
            t.font = font != null ? font : UIFont;
            t.text = text;
            t.color = colour;
            t.fontStyle = style;
            t.alignment = align;
            t.enableAutoSizing = true;
            t.fontSizeMax = size;
            t.fontSizeMin = Mathf.Max(6, size * 0.4f);
            t.fontSize = size;
            t.textWrappingMode = wrap ? TextWrappingModes.Normal : TextWrappingModes.NoWrap;
            t.overflowMode = TextOverflowModes.Truncate; // auto-size makes text fit; tests fail on any truncation
            t.lineSpacing = lineSpacing;
            t.raycastTarget = false;
            t.margin = Vector4.zero;
            return t;
        }

        /// <summary>
        /// One line of text whose vertical middle is at yMid (like canvas fillText with textBaseline = middle).
        /// align: -1 left (x is the left edge), 0 centre (x is the centre), 1 right (x is the right edge).
        /// </summary>
        public static TextMeshProUGUI Label(Transform parent, string text, float x, float yMid, float size, Color colour,
            FontStyles style = FontStyles.Normal, int align = -1, float maxWidth = 1400, TMP_FontAsset font = null)
        {
            float h = size * 1.5f;
            float left = align < 0 ? x : align == 0 ? x - maxWidth / 2 : x - maxWidth;
            var a = align < 0 ? TextAlignmentOptions.MidlineLeft : align == 0 ? TextAlignmentOptions.Midline : TextAlignmentOptions.MidlineRight;
            return Text(parent, left, yMid - h / 2, maxWidth, h, text, size, colour, style, a, font, wrap: false);
        }

        /// <summary>A solid triangle pointing right (dir 1) or left (dir -1), centred at (cx, cy). Fonts don't always have ▶ and ◀.</summary>
        public static Image Triangle(Transform parent, float cx, float cy, float size, int dir, Color colour)
        {
            var rt = Rect(parent, "Triangle", cx - size / 2, cy - size / 2, size, size);
            var img = rt.gameObject.AddComponent<Image>();
            img.sprite = TriangleSprite();
            img.color = colour;
            img.raycastTarget = false;
            if (dir < 0) rt.localScale = new Vector3(-1, 1, 1);
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.anchoredPosition = new Vector2(cx, -cy);
            return img;
        }

        static Sprite TriangleSprite()
        {
            if (_triangle != null) return _triangle;
            const int n = 64;
            var tex = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, name = "IglooTriangle" };
            var px = new Color32[n * n];
            for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
            {
                // Right-pointing: apex at (n-4, n/2), base along x = 8.
                float fx = x + 0.5f, fy = y + 0.5f;
                float half = (n / 2f - 4) * (1f - (fx - 8) / (n - 12));
                float a = fx < 8 || fx > n - 4 ? 0 : Mathf.Clamp01(half - Mathf.Abs(fy - n / 2f) + 0.5f);
                px[y * n + x] = new Color32(255, 255, 255, (byte)(255 * a));
            }
            tex.SetPixels32(px);
            tex.Apply();
            _triangle = Sprite.Create(tex, new UnityEngine.Rect(0, 0, n, n), new Vector2(0.5f, 0.5f), 100);
            return _triangle;
        }

        public static RawImage Picture(Transform parent, float x, float y, float w, float h, Texture tex, bool keepAspect = true)
        {
            var rt = Rect(parent, "Picture", x, y, w, h);
            if (keepAspect && tex != null)
            {
                float k = Mathf.Min(w / tex.width, h / tex.height);
                float dw = tex.width * k, dh = tex.height * k;
                rt.anchoredPosition = new Vector2(x + (w - dw) / 2, -(y + (h - dh) / 2));
                rt.sizeDelta = new Vector2(dw, dh);
            }
            var img = rt.gameObject.AddComponent<RawImage>();
            img.texture = tex;
            img.raycastTarget = false;
            return img;
        }

        public static IglooButton Button(Transform parent, float x, float y, float w, float h, string label, Action onClick, ButtonStyle style, string hoverLabel = null)
        {
            var rt = Rect(parent, "Button " + label, x, y, w, h);
            var bg = rt.gameObject.AddComponent<Image>();
            SetRound(bg, style.radius);
            bg.raycastTarget = false;
            Image border = null;
            if (style.border.a > 0 && style.borderWidth > 0 && (style.bg.a < 0.99f || style.hover.a < 0.99f))
            {
                Edges(rt, w, h, style.borderWidth, style.border);
            }
            else if (style.border.a > 0 && style.borderWidth > 0)
            {
                border = bg;
                border.color = style.border;
                bg = Rect(rt, "Fill", style.borderWidth, style.borderWidth, w - 2 * style.borderWidth, h - 2 * style.borderWidth).gameObject.AddComponent<Image>();
                SetRound(bg, Mathf.Max(0, style.radius - style.borderWidth));
                bg.raycastTarget = false;
            }
            TextMeshProUGUI t = null;
            if (!string.IsNullOrEmpty(label))
                t = Text(rt, 14, 4, w - 28, h - 8, label, style.size, style.fg, style.weight, TextAlignmentOptions.Center, null, wrap: true);
            var b = rt.gameObject.AddComponent<IglooButton>();
            b.Setup(bg, t, style);
            b.hoverLabel = hoverLabel ?? "";
            if (onClick != null) b.onClick.AddListener(() => onClick());
            return b;
        }

        /// <summary>Text that updates itself every frame from a function (timers, progress).</summary>
        public static TextMeshProUGUI LiveText(TextMeshProUGUI t, Func<string> text, Func<Color> colour = null)
        {
            var live = t.gameObject.AddComponent<IglooLiveText>();
            live.text = text;
            live.colour = colour;
            return t;
        }
    }
}
