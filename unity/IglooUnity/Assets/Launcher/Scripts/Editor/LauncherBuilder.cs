using System.IO;
using System.Linq;
using IglooCore;
using IglooCore.Editor;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Igloo.Launcher.Editor
{
    /// <summary>
    /// Builds Assets/Launcher/Launcher.unity and puts it first in Build Settings, followed by every game.
    /// To add a game: add an entry in Games() and its scene path to the build list.
    /// Batch: -executeMethod Igloo.Launcher.Editor.LauncherBuilder.Build
    /// </summary>
    public static class LauncherBuilder
    {
        const string Root = "Assets/Launcher";
        const string RigTestScene = "Assets/IglooCore/Scenes/IglooRigTest.unity";
        const string LockdownScene = "Assets/Games/Lockdown/Scenes/Lockdown.unity";

        static LauncherGames.Game[] Games() => new[]
        {
            new LauncherGames.Game
            {
                title = "Lockdown", tagline = "Cyber escape room", details = "15 minutes · 4–20 players",
                topics = "Phishing, weak passwords, Caesar cipher, USB baiting, firewall logs",
                icon = Tex($"{Root}/Icons/lockdown.png"), scenePath = LockdownScene, accent = IglooUI.Hex("#ff5a5a"),
            },
            new LauncherGames.Game
            {
                title = "Set-up test", tagline = "For the facilitator", details = "Numbered cubes round the room",
                topics = "Check 0° is at the front, clicks land under the mouse, and the picture joins up",
                icon = Tex($"{Root}/Icons/setup-test.png"), scenePath = RigTestScene, accent = IglooUI.Hex("#3ad1ff"),
            },
        };

        [MenuItem("Igloo/Launcher/Build scene")]
        public static void Build()
        {
            Directory.CreateDirectory(Root + "/Materials");
            var list = AssetDatabase.LoadAssetAtPath<LauncherGames>(Root + "/LauncherGames.asset");
            if (list == null)
            {
                list = ScriptableObject.CreateInstance<LauncherGames>();
                AssetDatabase.CreateAsset(list, Root + "/LauncherGames.asset");
            }
            list.logo = Tex("Assets/IglooCore/Art/Logo/bfc-white.png");
            list.games = Games();
            EditorUtility.SetDirty(list);

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var env = new GameObject("Environment").transform;

            // Glossy dark floor
            var floorMat = Mat("Floor", "#0c1016", 0.85f);
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.name = "Floor";
            floor.transform.SetParent(env, false);
            floor.transform.localScale = new Vector3(6f, 1, 6f); // big enough that its edge disappears into the fog
            floor.GetComponent<Renderer>().sharedMaterial = floorMat;

            // A ring of glowing light strips round the room, brighter at the front.
            var strip = Emissive("Light strip", new Color(0.23f, 0.82f, 1f), 2.2f);
            var stripFront = Emissive("Light strip front", new Color(0.23f, 0.82f, 1f), 4f);
            for (int i = 0; i < 36; i++)
            {
                float b = i * 10f;
                var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
                Object.DestroyImmediate(go.GetComponent<Collider>());
                go.name = "Strip";
                go.transform.SetParent(env, false);
                go.transform.position = IglooMath.Place(b, 5.2f, 1.6f);
                go.transform.rotation = IglooMath.FaceCentre(b);
                float hgt = 1.2f + 1.6f * Mathf.Pow(Mathf.Cos(b * Mathf.Deg2Rad * 0.5f), 2);
                go.transform.localScale = new Vector3(0.05f, hgt, 0.05f);
                go.GetComponent<Renderer>().sharedMaterial = Mathf.Abs(Mathf.DeltaAngle(b, 0)) < 40 ? stripFront : strip;
            }

            BuildKitLight("Key", env, new Vector3(0, 4f, 1.5f), new Color(0.6f, 0.8f, 1f), 3f, 9f);
            BuildKitLight("Fill", env, new Vector3(0, 3f, -2.5f), new Color(0.3f, 0.4f, 0.6f), 1.5f, 8f);

            // Sky: almost black with a hint of blue.
            var sky = AssetDatabase.LoadAssetAtPath<Material>(Root + "/Materials/Sky.mat");
            if (sky == null) { sky = new Material(Shader.Find("Skybox/Procedural")); AssetDatabase.CreateAsset(sky, Root + "/Materials/Sky.mat"); }
            sky.SetFloat("_SunDisk", 0);
            sky.SetFloat("_AtmosphereThickness", 0.35f);
            sky.SetColor("_SkyTint", new Color(0.1f, 0.15f, 0.25f));
            sky.SetColor("_GroundColor", new Color(0.02f, 0.025f, 0.03f));
            sky.SetFloat("_Exposure", 0.12f);
            RenderSettings.skybox = sky;
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.08f, 0.11f, 0.16f);
            RenderSettings.ambientEquatorColor = new Color(0.05f, 0.06f, 0.08f);
            RenderSettings.ambientGroundColor = new Color(0.02f, 0.02f, 0.03f);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogColor = new Color(0.02f, 0.03f, 0.05f);
            RenderSettings.fogDensity = 0.06f;

            // Post
            string profilePath = Root + "/LauncherVolume.asset";
            AssetDatabase.DeleteAsset(profilePath);
            var profile = ScriptableObject.CreateInstance<VolumeProfile>();
            AssetDatabase.CreateAsset(profile, profilePath);
            profile.Add<Tonemapping>(true).mode.Override(TonemappingMode.ACES);
            var bloom = profile.Add<Bloom>(true);
            bloom.threshold.Override(1f);
            bloom.intensity.Override(1.1f);
            bloom.scatter.Override(0.7f);
            profile.Add<FilmGrain>(true).intensity.Override(0.12f);
            foreach (var c in profile.components) AssetDatabase.AddObjectToAsset(c, profile);
            var vol = new GameObject("Post-processing").AddComponent<Volume>();
            vol.isGlobal = true;
            vol.sharedProfile = profile;

            var rig = (GameObject)PrefabUtility.InstantiatePrefab(AssetDatabase.LoadAssetAtPath<GameObject>(IglooSetup.RigPrefabPath));
            rig.transform.position = new Vector3(0, 1.6f, 0);
            var dir = new GameObject("Launcher").AddComponent<LauncherDirector>();
            dir.games = list;

            string path = IglooScenes.LauncherPath;
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            EditorSceneManager.SaveScene(scene, path);
            SetBuildOrder(path, LockdownScene, RigTestScene);
            AssetDatabase.SaveAssets();
            Debug.Log("Built " + path);
        }

        /// <summary>Launcher first, then the games, keeping anything else already listed.</summary>
        public static void SetBuildOrder(params string[] first)
        {
            var rest = EditorBuildSettings.scenes.Where(s => !first.Contains(s.path) && File.Exists(s.path) && !s.path.Contains("SampleScene"));
            EditorBuildSettings.scenes = first.Where(File.Exists).Select(p => new EditorBuildSettingsScene(p, true)).Concat(rest).ToArray();
        }

        static Texture2D Tex(string path)
        {
            var imp = AssetImporter.GetAtPath(path) as TextureImporter;
            if (imp != null && (imp.maxTextureSize != 1024 || !imp.alphaIsTransparency))
            {
                imp.maxTextureSize = 1024;
                imp.alphaIsTransparency = true;
                imp.SaveAndReimport();
            }
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }

        static Material Mat(string name, string hex, float smooth)
        {
            string p = $"{Root}/Materials/{name}.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(p);
            if (m == null) { m = new Material(Shader.Find("Universal Render Pipeline/Lit")); AssetDatabase.CreateAsset(m, p); }
            m.SetColor("_BaseColor", IglooUI.Hex(hex));
            m.SetFloat("_Smoothness", smooth);
            EditorUtility.SetDirty(m);
            return m;
        }

        static Material Emissive(string name, Color c, float k, string baseHex = "#111111")
        {
            var m = Mat(name, baseHex, 0.5f);
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", c * k);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            return m;
        }

        static void BuildKitLight(string name, Transform parent, Vector3 pos, Color c, float intensity, float range)
        {
            var L = new GameObject(name).AddComponent<Light>();
            L.transform.SetParent(parent, false);
            L.transform.position = pos;
            L.type = LightType.Point;
            L.color = c;
            L.intensity = intensity;
            L.range = range;
        }
    }
}
