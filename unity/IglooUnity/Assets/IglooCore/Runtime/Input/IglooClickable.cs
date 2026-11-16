using System;
using UnityEngine;
using UnityEngine.Events;

namespace IglooCore
{
    /// <summary>
    /// Anything the group can click. Needs a collider on this object or a child.
    /// IglooPointer raycasts from the eye, finds the nearest IglooClickable and drives these events.
    /// </summary>
    [DisallowMultipleComponent]
    public class IglooClickable : MonoBehaviour
    {
        public const string LayerName = "Interactable";

        [Tooltip("Shown beside the reticle when the pointer is over this.")]
        public string hoverLabel = "";
        [Tooltip("Off = shows the label greyed out and ignores clicks.")]
        public bool interactable = true;
        [Tooltip("Grow slightly on hover so it's obvious what will be clicked.")]
        public bool hoverPop = true;
        [Tooltip("Optional: a click sound on the default effects bus (wired up by IglooCore audio).")]
        public bool clickSound = true;

        public UnityEvent onClick = new UnityEvent();
        public UnityEvent onHoverEnter = new UnityEvent();
        public UnityEvent onHoverExit = new UnityEvent();

        /// <summary>Raised after onClick, with the world point that was clicked.</summary>
        public event Action<IglooClickable, Vector3> Clicked;

        public bool IsHovered { get; private set; }

        Vector3 _baseScale;
        float _pop;

        protected virtual void Awake()
        {
            _baseScale = transform.localScale;
            int layer = LayerMask.NameToLayer(LayerName);
            if (layer < 0) return;
            foreach (var c in GetComponentsInChildren<Collider>(true))
                c.gameObject.layer = layer;
        }

        protected virtual void Update()
        {
            if (!hoverPop) return;
            float target = IsHovered && interactable ? 1f : 0f;
            _pop = Mathf.MoveTowards(_pop, target, Time.unscaledDeltaTime * 8f);
            transform.localScale = _baseScale * (1f + 0.04f * Mathf.SmoothStep(0f, 1f, _pop));
        }

        /// <summary>Change the resting scale (use instead of setting localScale while hoverPop is on).</summary>
        public void SetBaseScale(Vector3 scale) => _baseScale = scale;

        internal void SetHovered(bool hovered)
        {
            if (hovered == IsHovered) return;
            IsHovered = hovered;
            if (hovered) onHoverEnter.Invoke();
            else onHoverExit.Invoke();
        }

        internal void Click(Vector3 point)
        {
            if (!interactable || !isActiveAndEnabled) return;
            onClick.Invoke();
            Clicked?.Invoke(this, point);
        }

        void OnDisable()
        {
            if (IsHovered) SetHovered(false);
            if (hoverPop && _baseScale != Vector3.zero) transform.localScale = _baseScale;
            _pop = 0f;
        }
    }
}
