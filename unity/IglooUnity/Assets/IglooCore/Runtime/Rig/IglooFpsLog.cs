using UnityEngine;

namespace IglooCore
{
    /// <summary>
    /// Logs frame rate every 10 seconds (average, slowest frame) to the log file. Turn on with -igloo-fps on the
    /// command line or "logFps": 1 in igloo-settings.json. The build's log is %USERPROFILE%\AppData\LocalLow\B&amp;FC Group\Igloo Content\Player.log.
    /// </summary>
    public sealed class IglooFpsLog : MonoBehaviour
    {
        public float interval = 10f;
        float _t, _worst;
        int _frames;

        void Update()
        {
            float dt = Time.unscaledDeltaTime;
            _t += dt;
            _frames++;
            if (dt > _worst) _worst = dt;
            if (_t < interval) return;
            var rig = IglooRig.Instance;
            string mode = rig == null ? "?" : rig.IsPreview ? "preview" : $"igloo {rig.Equirect.width}x{rig.Equirect.height}";
            Debug.Log($"[IglooFps] {_frames / _t:0.0} fps average, slowest frame {_worst * 1000f:0} ms ({mode}, {Screen.width}x{Screen.height})");
            _t = 0;
            _frames = 0;
            _worst = 0;
        }
    }
}
