using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace IglooCore
{
    /// <summary>
    /// In-scene ring where the build thinks the pointer is, plus the hovered object's label beside it.
    /// Drawn in the world so it appears in the Igloo picture as well as the editor. Turn off with showReticle.
    /// </summary>
    [DefaultExecutionOrder(100)]
    public sealed class IglooReticle : MonoBehaviour
    {
        public bool showReticle = true;
        [Tooltip("Ring size as an angle, so it looks the same size at any distance.")]
        public float sizeDegrees = 1.6f;
        public Color idleColour = new Color(1f, 1f, 1f, 0.55f);
        public Color hoverColour = new Color(0.45f, 0.85f, 1f, 0.95f);
        public Color disabledColour = new Color(0.6f, 0.6f, 0.6f, 0.7f);

        Canvas _canvas;
        Image _ring;
        RectTransform _labelBox;
        TextMeshProUGUI _label;
        static Sprite _ringSprite;

        void Awake() => Build();

        void LateUpdate()
        {
            var p = IglooPointer.Instance;
            var rig = IglooRig.Instance;
            bool show = showReticle && p != null && rig != null && p.HasRay;
            _canvas.enabled = show;
            if (!show) return;

            Vector3 eye = rig.EyePosition;
            Vector3 dir = p.PointerPoint - eye;
            float dist = Mathf.Max(0.3f, dir.magnitude - 0.03f); // sit just in front of the surface
            dir.Normalize();
            transform.position = eye + dir * dist;
            transform.rotation = Quaternion.LookRotation(dir, Vector3.up);
            float metres = 2f * dist * Mathf.Tan(sizeDegrees * 0.5f * Mathf.Deg2Rad);
            transform.localScale = Vector3.one * (metres / 100f); // canvas ring is 100 units wide

            var h = p.Hovered;
            if (h != null && !h.interactable && string.IsNullOrEmpty(h.hoverLabel)) h = null; // blank panel background
            _ring.color = h == null ? idleColour : h.interactable ? hoverColour : disabledColour;
            bool hasLabel = h != null && !string.IsNullOrEmpty(h.hoverLabel);
            _labelBox.gameObject.SetActive(hasLabel);
            if (hasLabel)
            {
                _label.text = h.hoverLabel;
                _label.color = h.interactable ? Color.white : new Color(0.75f, 0.75f, 0.75f);
            }
        }

        void Build()
        {
            var canvasGo = new GameObject("Reticle Canvas", typeof(RectTransform));
            canvasGo.transform.SetParent(transform, false);
            _canvas = canvasGo.AddComponent<Canvas>();
            _canvas.renderMode = RenderMode.WorldSpace;
            _canvas.sortingOrder = 1000;
            var crt = (RectTransform)canvasGo.transform;
            crt.sizeDelta = new Vector2(100, 100);

            var ringGo = new GameObject("Ring", typeof(RectTransform));
            ringGo.transform.SetParent(canvasGo.transform, false);
            _ring = ringGo.AddComponent<Image>();
            _ring.sprite = RingSprite();
            _ring.raycastTarget = false;
            ((RectTransform)ringGo.transform).sizeDelta = new Vector2(100, 100);

            // Label to the right of the ring, on a dark box so it reads on any background.
            var boxGo = new GameObject("Label", typeof(RectTransform));
            boxGo.transform.SetParent(canvasGo.transform, false);
            _labelBox = (RectTransform)boxGo.transform;
            _labelBox.pivot = new Vector2(0f, 0.5f);
            _labelBox.anchoredPosition = new Vector2(70f, 0f);
            _labelBox.sizeDelta = new Vector2(520f, 90f);
            var bg = boxGo.AddComponent<Image>();
            bg.color = new Color(0.03f, 0.05f, 0.08f, 0.82f);
            bg.raycastTarget = false;

            var textGo = new GameObject("Text", typeof(RectTransform));
            textGo.transform.SetParent(boxGo.transform, false);
            var trt = (RectTransform)textGo.transform;
            trt.anchorMin = Vector2.zero;
            trt.anchorMax = Vector2.one;
            trt.offsetMin = new Vector2(16, 8);
            trt.offsetMax = new Vector2(-16, -8);
            _label = textGo.AddComponent<TextMeshProUGUI>();
            _label.enableAutoSizing = true;
            _label.fontSizeMin = 12;
            _label.fontSizeMax = 54;
            _label.alignment = TextAlignmentOptions.MidlineLeft;
            _label.textWrappingMode = TextWrappingModes.NoWrap;
            _label.overflowMode = TextOverflowModes.Truncate;
            _label.raycastTarget = false;
            _labelBox.gameObject.SetActive(false);
        }

        static Sprite RingSprite()
        {
            if (_ringSprite != null) return _ringSprite;
            const int n = 128;
            var tex = new Texture2D(n, n, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, name = "Reticle" };
            var px = new Color32[n * n];
            float c = (n - 1) * 0.5f;
            for (int y = 0; y < n; y++)
            for (int x = 0; x < n; x++)
            {
                float r = Mathf.Sqrt((x - c) * (x - c) + (y - c) * (y - c)) / c; // 0 centre, 1 edge
                float ring = Mathf.Clamp01(1f - Mathf.Abs(r - 0.78f) / 0.11f * 1.0f);
                float dot = Mathf.Clamp01((0.14f - r) / 0.04f);
                float shadow = Mathf.Clamp01(1f - Mathf.Abs(r - 0.78f) / 0.2f) * 0.5f;
                float a = Mathf.Max(Mathf.Max(ring, dot), shadow);
                byte v = (byte)(255 * Mathf.Max(ring, dot) / Mathf.Max(a, 0.0001f));
                px[y * n + x] = new Color32(v, v, v, (byte)(255 * a));
            }
            tex.SetPixels32(px);
            tex.Apply();
            _ringSprite = Sprite.Create(tex, new Rect(0, 0, n, n), new Vector2(0.5f, 0.5f), 100f);
            return _ringSprite;
        }
    }
}
