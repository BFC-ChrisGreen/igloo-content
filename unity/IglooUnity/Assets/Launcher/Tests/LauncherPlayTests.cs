using System.Collections;
using System.IO;
using System.Linq;
using IglooCore;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
#if UNITY_EDITOR
using UnityEditor.SceneManagement;
#endif

namespace Igloo.Launcher.Tests
{
    public class LauncherPlayTests
    {
        [UnityTest]
        public IEnumerator LauncherShowsGamesAndLoadsLockdown()
        {
#if UNITY_EDITOR
            yield return EditorSceneManager.LoadSceneAsyncInPlayMode(IglooScenes.LauncherPath, new LoadSceneParameters(LoadSceneMode.Single));
#else
            Assert.Ignore("Editor only");
#endif
            for (float t = 0; t < 0.6f; t += Time.unscaledDeltaTime) yield return null;
            var host = IglooPanelHost.Instance;
            Assert.IsInstanceOf<LauncherApp>(host.Current);

            // Picture of the menu as the room sees it.
            var rig = IglooRig.Instance;
            rig.SetPreview(false);
            for (int i = 0; i < 4; i++) yield return null;
            var rt = rig.Equirect;
            var prev = RenderTexture.active;
            RenderTexture.active = rt;
            var tex = new Texture2D(rt.width, rt.height, TextureFormat.RGBA32, false);
            tex.ReadPixels(new Rect(0, 0, rt.width, rt.height), 0, 0);
            tex.Apply();
            RenderTexture.active = prev;
            var dir = Path.GetFullPath(Path.Combine(Application.dataPath, "../../../Builds/snapshots/launcher"));
            Directory.CreateDirectory(dir);
            File.WriteAllBytes(Path.Combine(dir, "launcher-equirect.png"), tex.EncodeToPNG());
            Object.Destroy(tex);

            var tile = host.GetComponentsInChildren<IglooButton>().First(b => b.hoverLabel == "Play Lockdown");
            tile.onClick.Invoke();
            for (float t = 0; t < 10f && SceneManager.GetActiveScene().name != "Lockdown"; t += Time.unscaledDeltaTime) yield return null;
            Assert.AreEqual("Lockdown", SceneManager.GetActiveScene().name);
            yield return null;
            Assert.IsNotNull(Igloo.Lockdown.LockdownDirector.Instance);
            Assert.IsTrue(IglooScenes.CanGoBackToLauncher, "Lockdown should offer Back to launcher");
        }
    }
}
