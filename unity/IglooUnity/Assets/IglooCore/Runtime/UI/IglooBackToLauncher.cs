using TMPro;
using UnityEngine;

namespace IglooCore
{
    /// <summary>A small "Back to launcher" button in the room, for scenes without a facilitator menu (the rig test).</summary>
    public sealed class IglooBackToLauncher : MonoBehaviour
    {
        public float bearing = 0f;
        [Tooltip("Degrees below eye level.")]
        public float below = 14f;
        public float distance = 2.2f;

        void Start()
        {
            if (!IglooScenes.CanGoBackToLauncher) return;
            var rig = IglooRig.Instance;
            Vector3 eye = rig != null ? rig.EyePosition : Vector3.up * 1.6f;
            var c = IglooUI.WorldCanvas(transform, "Back to launcher", 600, 120, 0.6f, 900);
            c.position = eye + IglooMath.Direction(bearing, -below) * distance;
            c.rotation = Quaternion.LookRotation(c.position - eye, Vector3.up);
            IglooUI.Button(c, 0, 0, 600, 120, "Back to launcher", IglooScenes.BackToLauncher, ButtonStyle.Dark.With(size: 44), "Back to the games menu");
        }
    }
}
