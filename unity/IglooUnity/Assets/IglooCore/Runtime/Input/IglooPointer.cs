using System;
using UnityEngine;
using UnityEngine.InputSystem;

namespace IglooCore
{
    /// <summary>
    /// Mouse to world. Each frame: pointer position -> rig ray -> raycast -> hovered IglooClickable.
    /// A press and release on the same clickable without dragging is a click.
    /// In preview mode, dragging (left or right button) turns the camera instead.
    /// </summary>
    [DefaultExecutionOrder(-100)]
    public sealed class IglooPointer : MonoBehaviour
    {
        public static IglooPointer Instance { get; private set; }

        [Tooltip("How far clicks reach, in metres.")]
        public float maxDistance = 30f;
        [Tooltip("Layers that can block or receive the pointer. Ignore Raycast is always skipped.")]
        public LayerMask raycastMask = ~0;
        [Tooltip("A press that moves more than this many pixels is a drag, not a click.")]
        public float dragThreshold = 8f;

        /// <summary>The clickable under the pointer, or null.</summary>
        public IglooClickable Hovered { get; private set; }
        /// <summary>True when the pointer is over the picture this frame.</summary>
        public bool HasRay { get; private set; }
        public Ray CurrentRay { get; private set; }
        /// <summary>World point the pointer is on: the hit point, or a point along the ray if nothing was hit.</summary>
        public Vector3 PointerPoint { get; private set; }
        public bool HitSomething { get; private set; }

        /// <summary>Every completed click, with what was clicked (null = empty space). Panels use this to close on outside clicks.</summary>
        public event Action<IglooClickable, Vector3> AnyClick;

        /// <summary>When set, only clickables under this transform (and those marked alwaysClickable) respond. Used by modal panels.</summary>
        public Transform ModalRoot { get; set; }

        IglooClickable _pressed;
        Vector2 _pressPos, _lastPos;
        bool _dragging, _down;
        int _mask;

        void Awake()
        {
            Instance = this;
            _mask = raycastMask & ~(1 << 2); // never Ignore Raycast
        }

        void OnDestroy()
        {
            if (Instance == this) Instance = null;
        }

        void Update()
        {
            var rig = IglooRig.Instance;
            var mouse = Mouse.current;
            if (rig == null || mouse == null) { SetHovered(null); HasRay = false; return; }

            Vector2 pos = mouse.position.ReadValue();
            HasRay = rig.TryGetPointerRay(pos, out var ray);
            CurrentRay = ray;

            IglooClickable hit = null;
            HitSomething = false;
            if (HasRay)
            {
                if (Physics.Raycast(ray, out var info, maxDistance, _mask, QueryTriggerInteraction.Collide))
                {
                    HitSomething = true;
                    PointerPoint = info.point;
                    hit = info.collider.GetComponentInParent<IglooClickable>();
                    if (hit != null && !Allowed(hit)) hit = null;
                }
                else
                {
                    PointerPoint = ray.GetPoint(3f);
                }
            }
            SetHovered(hit);

            // Buttons
            bool left = mouse.leftButton.isPressed;
            bool right = mouse.rightButton.isPressed;
            if (mouse.leftButton.wasPressedThisFrame)
            {
                _down = true;
                _dragging = false;
                _pressed = hit;
                _pressPos = _lastPos = pos;
            }

            if ((left || right) && rig.IsPreview)
            {
                if (left && !_dragging && (pos - _pressPos).sqrMagnitude > dragThreshold * dragThreshold) _dragging = true;
                if (right || _dragging) rig.AddPreviewLook(pos - _lastPos);
            }
            _lastPos = pos;

            if (_down && mouse.leftButton.wasReleasedThisFrame)
            {
                _down = false;
                bool moved = (pos - _pressPos).sqrMagnitude > dragThreshold * dragThreshold;
                if (!_dragging && !moved && HasRay)
                {
                    if (hit != null && hit == _pressed) hit.Click(PointerPoint);
                    AnyClick?.Invoke(hit == _pressed ? hit : null, PointerPoint);
                }
                _pressed = null;
                _dragging = false;
            }
        }

        bool Allowed(IglooClickable c)
        {
            if (ModalRoot == null) return true;
            return c.transform.IsChildOf(ModalRoot) || c.GetComponentInParent<IglooAlwaysClickable>() != null;
        }

        void SetHovered(IglooClickable c)
        {
            if (Hovered == c) return;
            if (Hovered != null) Hovered.SetHovered(false);
            Hovered = c;
            if (Hovered != null) Hovered.SetHovered(true);
        }

        void OnDisable() => SetHovered(null);
    }
}
