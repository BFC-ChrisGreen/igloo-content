using System;
using UnityEngine;

namespace IglooCore
{
    /// <summary>Calls a function every frame; for small animated bits of UI (progress bars, blinking cursors).</summary>
    public sealed class IglooLive : MonoBehaviour
    {
        public Action<Transform> tick;
        void Update() => tick?.Invoke(transform);
    }
}
