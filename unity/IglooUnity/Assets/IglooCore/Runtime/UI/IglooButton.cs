using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace IglooCore
{
    /// <summary>A world-space UI button: an IglooClickable with a collider kept the size of its RectTransform.</summary>
    [RequireComponent(typeof(RectTransform))]
    public sealed class IglooButton : IglooClickable
    {
        public Image background;
        public TextMeshProUGUI label;
        public ButtonStyle style;

        BoxCollider _collider;
        Vector2 _size;
        float _hover;

        protected override void Awake()
        {
            hoverPop = false;
            _collider = gameObject.AddComponent<BoxCollider>();
            SyncCollider();
            base.Awake();
        }

        public void Setup(Image bg, TextMeshProUGUI text, ButtonStyle s)
        {
            background = bg;
            label = text;
            style = s;
            Apply(0f);
        }

        public void SetLabel(string text) { if (label != null && label.text != text) label.text = text; }

        public void SetStyle(ButtonStyle s)
        {
            style = s;
            Apply(_hover);
        }

        protected override void Update()
        {
            base.Update();
            float target = IsHovered && interactable ? 1f : 0f;
            if (!Mathf.Approximately(_hover, target))
            {
                _hover = Mathf.MoveTowards(_hover, target, Time.unscaledDeltaTime * 12f);
                Apply(_hover);
            }
        }

        void LateUpdate() => SyncCollider();

        void Apply(float h)
        {
            float k = interactable ? 1f : 0.45f;
            if (background != null) background.color = Color.Lerp(style.bg, style.hover, h) * new Color(1, 1, 1, k);
            if (label != null) label.color = Color.Lerp(style.fg, style.hoverFg, h) * new Color(1, 1, 1, k);
        }

        void SyncCollider()
        {
            var rt = (RectTransform)transform;
            var size = rt.rect.size;
            if (_collider == null || size == _size) return;
            _size = size;
            _collider.size = new Vector3(size.x, size.y, 2f);
            _collider.center = new Vector3(size.x * (0.5f - rt.pivot.x), size.y * (0.5f - rt.pivot.y), 0f);
        }

        public void SetInteractable(bool on)
        {
            interactable = on;
            Apply(_hover);
        }
    }
}
