using System.Collections;
using NUnit.Framework;
#if UNITY_EDITOR
using UnityEditor.SceneManagement;
#endif
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;

namespace IglooCore.Tests
{
    public class IglooRigPlayTests
    {
        [UnityTest]
        public IEnumerator EquirectShowsCubesWhereTheMathsSays()
        {
#if UNITY_EDITOR
            yield return EditorSceneManager.LoadSceneAsyncInPlayMode("Assets/IglooCore/Scenes/IglooRigTest.unity",
                new LoadSceneParameters(LoadSceneMode.Single));
#else
            Assert.Ignore("Editor only");
#endif
            yield return null;

            var rig = IglooRig.Instance;
            Assert.IsNotNull(rig, "No IglooRig in the test scene");
            Assert.IsTrue(rig.IsPreview, "Editor should start in preview");
            rig.SetPreview(false);
            for (int i = 0; i < 5; i++) yield return null;

            var eq = rig.Equirect;
            var prev = RenderTexture.active;
            RenderTexture.active = eq;
            var tex = new Texture2D(eq.width, eq.height, TextureFormat.RGBA32, false);
            tex.ReadPixels(new Rect(0, 0, eq.width, eq.height), 0, 0);
            tex.Apply();
            RenderTexture.active = prev;
            // Saved for a human (or Claude) to look at: Builds/igloo-rig-test.png
            System.IO.Directory.CreateDirectory("../../Builds");
            System.IO.File.WriteAllBytes("../../Builds/igloo-rig-test.png", tex.EncodeToPNG());

            foreach (var bearing in new[] { 0f, 90f, 225f })
            {
                var cube = GameObject.Find($"Cube {bearing:0}");
                Assert.IsNotNull(cube, $"Cube {bearing:0} missing");
                var dir = (cube.transform.position - rig.EyePosition).normalized;
                var uv = IglooMath.DirectionToUV(dir, rig.EffectiveYaw);
                Color onCube = tex.GetPixelBilinear(uv.x, uv.y);
                // The cube is blue (test target colour 0); the wall behind is grey.
                Assert.Greater(onCube.b, onCube.r + 0.05f, $"Expected a blue cube at bearing {bearing}, got {onCube} at uv {uv}");

                // And the pointer maths agrees: a ray through that uv hits that cube.
                var ray = new Ray(rig.EyePosition, IglooMath.UVToDirection(uv.x, uv.y, rig.EffectiveYaw));
                Assert.IsTrue(Physics.Raycast(ray, out var hit, 10f));
                Assert.AreEqual(cube, hit.collider.gameObject);
            }
            Object.Destroy(tex);
        }
    }
}
