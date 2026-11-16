using IglooCore;
using TMPro;
using UnityEngine;

namespace Igloo.Launcher
{
    /// <summary>Opens the games menu at the front and points people at it from the back of the room.</summary>
    public sealed class LauncherDirector : MonoBehaviour
    {
        public LauncherGames games;
        public float musicVolume = 0.35f;
        static bool _skipped; // only once per run, so "Back to launcher" still shows the menu

        void Start()
        {
            // "-game Lockdown" on the command line skips the menu (for desktop shortcuts).
            var args = System.Environment.GetCommandLineArgs();
            for (int i = 0; i < args.Length - 1; i++)
                if (args[i] == "-game" && games != null && games.games != null)
                    foreach (var g in games.games)
                        if (string.Equals(g.title, args[i + 1], System.StringComparison.OrdinalIgnoreCase) && !_skipped)
                        {
                            _skipped = true;
                            UnityEngine.SceneManagement.SceneManager.LoadScene(g.scenePath);
                            return;
                        }

            var host = IglooPanelHost.Instance != null ? IglooPanelHost.Instance : new GameObject("Igloo Panels").AddComponent<IglooPanelHost>();
            host.dimAmount = 0f;
            host.Open(new LauncherApp(games), 0f);

            // People facing the back see a pointer to the front.
            var rig = IglooRig.Instance;
            Vector3 eye = rig != null ? rig.EyePosition : Vector3.up * 1.6f;
            var sign = IglooUI.WorldCanvas(transform, "Look to the front", 1400, 200, 2.2f, 10);
            sign.position = eye + IglooMath.Place(180f, 2.4f, 0.1f);
            sign.rotation = Quaternion.Euler(0, 180f, 0);
            IglooUI.Box(sign, 0, 0, 1400, 200, new Color(0.03f, 0.04f, 0.06f, 0.85f), 30);
            IglooUI.Text(sign, 40, 20, 1320, 160, "The games menu is on the other side of the room", 64, Color.white, FontStyles.Bold, TextAlignmentOptions.Center);

            // A quiet drone under the menu.
            var audio = IglooAudio.Instance != null ? IglooAudio.Instance : new GameObject("Igloo Audio").AddComponent<IglooAudio>();
            var music = audio.gameObject.AddComponent<IglooTensionMusic>();
            music.volume = musicVolume;
            music.intensity = 0.05f;
            music.Begin();
        }
    }
}
