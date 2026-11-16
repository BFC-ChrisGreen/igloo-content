using System.Collections;
using System.IO;
using System.Linq;
using IglooCore;
using TMPro;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Experimental.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
#if UNITY_EDITOR
using UnityEditor.SceneManagement;
#endif

namespace Igloo.Lockdown.Tests
{
    /// <summary>
    /// Loads the Lockdown scene, plays it through with the facilitator's Skip, and saves pictures of the room
    /// to Builds/snapshots/lockdown so the look can be checked without opening the editor.
    /// </summary>
    public class LockdownPlayTests
    {
        const string Scene = "Assets/Games/Lockdown/Scenes/Lockdown.unity";
        static string Out => Path.GetFullPath(Path.Combine(Application.dataPath, "../../../Builds/snapshots/lockdown"));

        IEnumerator Load()
        {
#if UNITY_EDITOR
            yield return EditorSceneManager.LoadSceneAsyncInPlayMode(Scene, new LoadSceneParameters(LoadSceneMode.Single));
#else
            Assert.Ignore("Editor only");
#endif
            for (int i = 0; i < 5; i++) yield return null;
        }

        [UnityTest]
        public IEnumerator StartsPlaysThroughAndWins()
        {
            yield return Load();
            var d = LockdownDirector.Instance;
            Assert.IsNotNull(d, "No director");
            Assert.IsNotNull(IglooPanelHost.Instance.Current, "Start screen should be open");
            Assert.IsInstanceOf<IntroApp>(IglooPanelHost.Instance.Current);

            yield return Shoot("01-start");
            d.Game.Start();
            for (int i = 0; i < 90; i++) yield return null;
            Assert.IsNull(IglooPanelHost.Instance.Current, "Start screen should close on START");
            yield return Shoot("02-lockdown");

            int guard = 0;
            while (d.Game.NextStep() != null && guard++ < 10)
            {
                d.Skip();
                for (int i = 0; i < 10; i++) yield return null;
            }
            float t = 0;
            while (!d.Game.Won && t < 5f) { t += Time.deltaTime; yield return null; }
            Assert.IsTrue(d.Game.Won, "Skipping every step should win");
            for (int i = 0; i < 150; i++) yield return null;
            yield return Shoot("03-won");
        }

        /// <summary>Clicks every object in the room and photographs the close-up it opens.</summary>
        [UnityTest]
        public IEnumerator EveryObjectOpensItsScreen()
        {
            yield return Load();
            var d = LockdownDirector.Instance;
            Debug.Log("Before start: " + string.Join(",", Object.FindObjectsByType<LockdownObject>(FindObjectsInactive.Include).Select(o => o.id)));
            Debug.Log("Phone hitbox by name: " + (GameObject.Find("Hit phone") != null));
            // Press START through the start screen's own button.
            var start = Object.FindObjectsByType<IglooButton>().First(b => b.label != null && b.label.text.StartsWith("START"));
            start.onClick.Invoke();
            for (int i = 0; i < 30; i++) yield return null;
            Assert.IsTrue(d.Game.Started);
            var host = IglooPanelHost.Instance;
            var all = Object.FindObjectsByType<LockdownObject>(FindObjectsInactive.Include);
            Debug.Log("LockdownObjects: " + all.Length + " " + string.Join(",", all.Select(o => o.id + (o.gameObject.activeInHierarchy ? "" : "(off)"))));
            string[] ids = { "phone", "alexPC", "samPC", "wheel", "whiteboard", "photo", "cert", "notice", "tv", "printer", "usb", "rack", "keypad", "clock" };
            foreach (var id in ids)
            {
                var obj = Object.FindObjectsByType<LockdownObject>(FindObjectsInactive.Include).FirstOrDefault(o => o.id == id);
                Assert.IsNotNull(obj, "missing object " + id);
                obj.GetComponent<IglooClickable>().onClick.Invoke();
                float opened = 0;
                while (opened < 0.5f) { opened += Time.unscaledDeltaTime; yield return null; }
                Assert.IsNotNull(host.Current, id + " opened nothing");
                yield return ShootPanel("10-" + id, host.CurrentBearing);
                AssertTextFits(host.transform, id);
                if (id == "alexPC")
                {
                    // Open every email and check its text fits too.
                    var subjects = d.Game.Inbox.Emails.Select(e => e.Subject).ToList();
                    foreach (var subj in subjects)
                    {
                        Find(host, b => b.hoverLabel == subj).onClick.Invoke();
                        yield return null;
                        yield return null;
                        AssertTextFits(host.transform, "email: " + subj);
                        Find(host, b => b.label != null && b.label.text.Contains("Back")).onClick.Invoke();
                        yield return null;
                    }
                }
                if (id == "phone")
                {
                    Find(host, b => b.label != null && b.label.text == "Helpdesk hints").onClick.Invoke();
                    yield return null;
                    for (int round = 0; round < 3; round++)
                    {
                        foreach (var b in host.GetComponentsInChildren<IglooButton>().Where(b => b.label != null && b.label.text.StartsWith("Show hint")).ToList())
                            b.onClick.Invoke();
                        yield return null;
                    }
                    yield return null;
                    AssertTextFits(host.transform, "all hints");
                    yield return ShootPanel("10-phone-hints", host.CurrentBearing);
                }
                host.Close();
                yield return null;
            }
            // Door code through the keypad's buttons
            Object.FindObjectsByType<LockdownObject>().First(o => o.id == "keypad").GetComponent<IglooClickable>().onClick.Invoke();
            yield return null;
            foreach (var k in new[] { "4", "8", "7", "OK" })
            {
                var b = Object.FindObjectsByType<IglooButton>().First(x => x.label != null && x.label.text == k && x.transform.IsChildOf(host.transform));
                b.onClick.Invoke();
                yield return null;
            }
            Assert.IsTrue(d.Game.DoorOpen, "487 should open the door");
            float waited = 0;
            while (!(host.Current is KillApp) && waited < 6f) { waited += Time.unscaledDeltaTime; yield return null; }
            Assert.IsInstanceOf<KillApp>(host.Current, "kill switch should open after the door");
            for (float w = 0; w < 0.5f; w += Time.unscaledDeltaTime) yield return null;
            yield return ShootPanel("11-kill", host.CurrentBearing);
        }

        static IglooButton Find(IglooPanelHost host, System.Func<IglooButton, bool> pred)
        {
            var b = host.GetComponentsInChildren<IglooButton>().FirstOrDefault(pred);
            Assert.IsNotNull(b, "button not found");
            return b;
        }

        /// <summary>Fails if any visible text under root is cut off or spills out of its box.</summary>
        static void AssertTextFits(Transform root, string where)
        {
            var bad = new System.Collections.Generic.List<string>();
            foreach (var t in root.GetComponentsInChildren<TMP_Text>())
            {
                if (!t.isActiveAndEnabled || string.IsNullOrWhiteSpace(t.text)) continue;
                t.ForceMeshUpdate();
                if (t.isTextOverflowing || t.isTextTruncated) bad.Add("\"" + (t.text.Length > 50 ? t.text.Substring(0, 50) + "…" : t.text) + "\"");
            }
            Assert.IsEmpty(bad, $"{where}: text doesn't fit: {string.Join(", ", bad)}");
        }

        [UnityTest]
        public IEnumerator RoomTextFits()
        {
            yield return Load();
            for (int i = 0; i < 10; i++) yield return null;
            AssertTextFits(Object.FindAnyObjectByType<LockdownRoom>().transform, "room");
            AssertTextFits(IglooPanelHost.Instance.transform, "start screen");
        }

        IEnumerator ShootPanel(string tag, float bearing)
        {
            Directory.CreateDirectory(Out);
            var rig = IglooRig.Instance;
            var camGo = new GameObject("Panel camera");
            var cam = camGo.AddComponent<Camera>();
            cam.CopyFrom(rig.eyeCamera);
            cam.fieldOfView = 46;
            cam.GetUniversalAdditionalCameraData().renderPostProcessing = true;
            var rt = new RenderTexture(1280, 800, GraphicsFormat.R8G8B8A8_SRGB, GraphicsFormat.D24_UNorm_S8_UInt);
            cam.targetTexture = rt;
            camGo.transform.SetPositionAndRotation(rig.EyePosition, Quaternion.Euler(1.5f, bearing, 0));
            yield return null;
            yield return null;
            Save(rt, Path.Combine(Out, tag + ".png"));
            Object.Destroy(camGo);
            rt.Release();
        }

        /// <summary>Six perspective views from the eye and the full equirect.</summary>
        IEnumerator Shoot(string tag)
        {
            Directory.CreateDirectory(Out);
            var rig = IglooRig.Instance;
            var eye = rig.EyePosition;
            var camGo = new GameObject("Snapshot camera");
            var cam = camGo.AddComponent<Camera>();
            cam.CopyFrom(rig.eyeCamera);
            cam.fieldOfView = 80;
            var data = cam.GetUniversalAdditionalCameraData();
            data.renderPostProcessing = true;
            data.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            var rt = new RenderTexture(1280, 800, GraphicsFormat.R8G8B8A8_SRGB, GraphicsFormat.D24_UNorm_S8_UInt);
            cam.targetTexture = rt;
            cam.enabled = true;
            foreach (var b in new[] { 0, 60, 120, 180, 240, 300 })
            {
                camGo.transform.SetPositionAndRotation(eye, Quaternion.Euler(4, b, 0));
                yield return null;
                yield return null;
                Save(rt, Path.Combine(Out, $"{tag}-view{b:000}.png"));
            }
            Object.Destroy(camGo);
            rt.Release();

            rig.SetPreview(false);
            for (int i = 0; i < 4; i++) yield return null;
            Save(rig.Equirect, Path.Combine(Out, $"{tag}-equirect.png"));
            rig.SetPreview(true);
            yield return null;
        }

        static void Save(RenderTexture rt, string path)
        {
            var prev = RenderTexture.active;
            RenderTexture.active = rt;
            var tex = new Texture2D(rt.width, rt.height, TextureFormat.RGBA32, false);
            tex.ReadPixels(new Rect(0, 0, rt.width, rt.height), 0, 0);
            tex.Apply();
            RenderTexture.active = prev;
            File.WriteAllBytes(path, tex.EncodeToPNG());
            Object.Destroy(tex);
        }
    }
}
