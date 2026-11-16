using UnityEngine;

namespace IglooCore
{
    /// <summary>Glowing dot that shows where the direction and speaker tests are pinging from.</summary>
    public sealed class IglooMarker : MonoBehaviour
    {
        public float distance = 2.6f;
        public float height = 0.1f;
        RectTransform _canvas;

        void Start()
        {
            _canvas = IglooUI.WorldCanvas(transform, "Marker", 100, 100, 0.3f, 950);
            IglooUI.Circle(_canvas, 50, 50, 50, new Color(1f, 0.75f, 0.2f, 0.35f));
            IglooUI.Circle(_canvas, 50, 50, 30, new Color(1f, 0.85f, 0.3f, 1f));
            _canvas.gameObject.SetActive(false);
            if (IglooAudio.Instance != null) IglooAudio.Instance.Marker += Show;
        }

        void OnDestroy()
        {
            if (IglooAudio.Instance != null) IglooAudio.Instance.Marker -= Show;
        }

        public void Show(float? bearing)
        {
            if (_canvas == null) return;
            _canvas.gameObject.SetActive(bearing.HasValue);
            if (!bearing.HasValue) return;
            var rig = IglooRig.Instance;
            Vector3 eye = rig != null ? rig.EyePosition : Vector3.up * 1.6f;
            _canvas.position = eye + IglooMath.Place(bearing.Value, distance, height);
            _canvas.rotation = Quaternion.Euler(0, bearing.Value, 0);
        }
    }
}
