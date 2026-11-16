using System.IO;
using Klak.Spout;
using TMPro;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace IglooCore.Editor
{
    /// <summary>
    /// Generates IglooCore assets from code, so they can be rebuilt in batch mode:
    /// "$UNITY" -batchmode -nographics -quit -projectPath unity/IglooUnity -executeMethod IglooCore.Editor.IglooSetup.RunAll -logFile -
    /// </summary>
    public static class IglooSetup
    {
        public const string Root = "Assets/IglooCore";
        public const string RigPrefabPath = Root + "/Prefabs/IglooRig.prefab";
        public const string RigTestScenePath = Root + "/Scenes/IglooRigTest.unity";
        const string SpoutResourcesPath = "Packages/jp.keijiro.klak.spout/Editor/SpoutResources.asset";
        const string EquirectShaderPath = Root + "/Runtime/Shaders/IglooEquirect.shader";

        [MenuItem("Igloo/Setup/Run all")]
        public static void RunAll()
        {
            ImportTmpEssentials();
            BuildFonts();
            BuildRigPrefab();
            BuildRigTestScene();
        }

        [MenuItem("Igloo/Setup/Import TextMeshPro essentials")]
        public static void ImportTmpEssentials()
        {
            if (AssetDatabase.FindAssets("t:TMP_Settings").Length > 0) return;
            var dir = Path.GetFullPath("Packages/com.unity.ugui/Package Resources");
            var pkg = Path.Combine(dir, "TMP Essential Resources.unitypackage");
            if (!File.Exists(pkg)) { Debug.LogError("TMP essentials package not found at " + pkg); return; }
            UnityEditor.AssetPackage.Package.Import(pkg, false);
            AssetDatabase.Refresh();
            Debug.Log("Imported TMP Essential Resources");
        }

        const string FontDir = Root + "/Art/Fonts";
        const string FontsResource = Root + "/Resources/IglooFonts.asset";

        /// <summary>Makes TMP font assets from the OFL fonts in Art/Fonts and the IglooFonts resource that IglooUI reads.</summary>
        [MenuItem("Igloo/Setup/Build fonts")]
        public static void BuildFonts()
        {
            Directory.CreateDirectory(Path.GetDirectoryName(FontsResource)!);
            var fonts = AssetDatabase.LoadAssetAtPath<IglooFonts>(FontsResource);
            if (fonts == null)
            {
                fonts = ScriptableObject.CreateInstance<IglooFonts>();
                AssetDatabase.CreateAsset(fonts, FontsResource);
            }
            fonts.ui = FontAsset("Lato-Regular");
            var uiBold = FontAsset("Lato-Bold");
            fonts.mono = FontAsset("IBMPlexMono-Regular");
            fonts.monoBold = FontAsset("IBMPlexMono-Bold");
            fonts.hand = FontAsset("PatrickHand-Regular");
            // Real bold faces for <b> and FontStyles.Bold instead of TMP's faux bold.
            SetBold(fonts.ui, uiBold);
            SetBold(fonts.mono, fonts.monoBold);
            // Anything missing (symbols, accents) falls back to TMP's Liberation Sans.
            var liberation = TMP_Settings.instance != null ? TMP_Settings.defaultFontAsset : null;
            foreach (var f in new[] { fonts.ui, uiBold, fonts.mono, fonts.monoBold, fonts.hand })
                if (f != null && liberation != null)
                {
                    f.fallbackFontAssetTable ??= new System.Collections.Generic.List<TMP_FontAsset>();
                    if (f.fallbackFontAssetTable.Contains(liberation)) continue;
                    f.fallbackFontAssetTable.Add(liberation);
                    EditorUtility.SetDirty(f);
                }
            EditorUtility.SetDirty(fonts);
            AssetDatabase.SaveAssets();
        }

        static void SetBold(TMP_FontAsset regular, TMP_FontAsset bold)
        {
            if (regular == null || bold == null) return;
            regular.fontWeightTable[7].regularTypeface = bold;
            EditorUtility.SetDirty(regular);
        }

        static TMP_FontAsset FontAsset(string file)
        {
            string path = $"{FontDir}/{file} SDF.asset";
            var existing = AssetDatabase.LoadAssetAtPath<TMP_FontAsset>(path);
            if (existing != null) return existing;
            var font = AssetDatabase.LoadAssetAtPath<Font>($"{FontDir}/{file}.ttf");
            if (font == null) { Debug.LogError("Font missing: " + file); return null; }
            var fa = TMP_FontAsset.CreateFontAsset(font, 90, 9, UnityEngine.TextCore.LowLevel.GlyphRenderMode.SDFAA, 1024, 1024,
                AtlasPopulationMode.Dynamic, true);
            fa.name = file + " SDF";
            // Pre-fill the characters the games use so builds never depend on dynamic generation.
            fa.TryAddCharacters(" !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~£°·—–…←→▶◀×•", out _);
            AssetDatabase.CreateAsset(fa, path);
            foreach (var t in fa.atlasTextures) { t.name = file + " Atlas"; AssetDatabase.AddObjectToAsset(t, fa); }
            fa.material.name = file + " Material";
            AssetDatabase.AddObjectToAsset(fa.material, fa);
            EditorUtility.SetDirty(fa);
            AssetDatabase.SaveAssets();
            return fa;
        }

        [MenuItem("Igloo/Setup/Build IglooRig prefab")]
        public static void BuildRigPrefab()
        {
            var root = new GameObject("IglooRig");
            try
            {
                var rig = root.AddComponent<IglooRig>();
                root.AddComponent<AudioListener>();
                root.AddComponent<IglooPointer>();

                var eyeGo = new GameObject("Eye Camera");
                eyeGo.tag = "MainCamera";
                eyeGo.transform.SetParent(root.transform, false);
                var cam = eyeGo.AddComponent<Camera>();
                cam.nearClipPlane = 0.05f;
                cam.farClipPlane = 200f;
                cam.fieldOfView = 70f;
                cam.allowHDR = true;
                var data = eyeGo.AddComponent<UniversalAdditionalCameraData>();
                data.renderPostProcessing = true;
                data.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
                data.antialiasingQuality = AntialiasingQuality.High;
                data.dithering = true;
                data.stopNaN = true;

                var spout = root.AddComponent<SpoutSender>();
                var res = AssetDatabase.LoadAssetAtPath<SpoutResources>(SpoutResourcesPath);
                if (res == null) Debug.LogError("Klak Spout resources not found at " + SpoutResourcesPath);
                spout.SetResources(res);
                spout.captureMethod = CaptureMethod.Texture;
                spout.spoutName = "IglooUnity";
                spout.enabled = false; // the rig turns it on in Igloo mode

                var reticleGo = new GameObject("Reticle");
                reticleGo.transform.SetParent(root.transform, false);
                reticleGo.AddComponent<IglooReticle>();

                rig.eyeCamera = cam;
                rig.spoutSender = spout;
                rig.equirectShader = AssetDatabase.LoadAssetAtPath<Shader>(EquirectShaderPath);
                if (rig.equirectShader == null) Debug.LogError("Equirect shader missing at " + EquirectShaderPath);

                Directory.CreateDirectory(Path.GetDirectoryName(RigPrefabPath)!);
                PrefabUtility.SaveAsPrefabAsset(root, RigPrefabPath);
                Debug.Log("Saved " + RigPrefabPath);
            }
            finally
            {
                Object.DestroyImmediate(root);
            }
        }

        [MenuItem("Igloo/Setup/Build IglooRig test scene")]
        public static void BuildRigTestScene()
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            string matDir = Root + "/Scenes/RigTestMaterials";
            Directory.CreateDirectory(matDir);

            Material Mat(string name, Color c, float smooth = 0.3f, Color? emission = null)
            {
                string path = $"{matDir}/{name}.mat";
                var m = AssetDatabase.LoadAssetAtPath<Material>(path);
                if (m == null)
                {
                    m = new Material(Shader.Find("Universal Render Pipeline/Lit"));
                    AssetDatabase.CreateAsset(m, path);
                }
                m.SetColor("_BaseColor", c);
                m.SetFloat("_Smoothness", smooth);
                if (emission.HasValue)
                {
                    m.EnableKeyword("_EMISSION");
                    m.SetColor("_EmissionColor", emission.Value);
                    m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
                }
                EditorUtility.SetDirty(m);
                return m;
            }

            var floorMat = Mat("Floor", new Color(0.18f, 0.19f, 0.21f), 0.2f);
            var wallA = Mat("WallA", new Color(0.32f, 0.34f, 0.38f), 0.1f);
            var wallB = Mat("WallB", new Color(0.24f, 0.26f, 0.3f), 0.1f);
            var cubeMat = Mat("Cube", Color.white, 0.5f);
            var bandMat = Mat("Band", new Color(0.1f, 0.1f, 0.1f), 0f, new Color(0.2f, 0.6f, 1f) * 1.5f);
            var frontMat = Mat("Front", new Color(0.1f, 0.1f, 0.1f), 0f, new Color(1f, 0.3f, 0.2f) * 2f);
            var font = TMP_Settings.instance != null ? TMP_Settings.defaultFontAsset : null;

            // Lighting
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.35f, 0.38f, 0.45f);
            RenderSettings.ambientEquatorColor = new Color(0.22f, 0.22f, 0.24f);
            RenderSettings.ambientGroundColor = new Color(0.08f, 0.08f, 0.09f);
            var sun = new GameObject("Key Light").AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.intensity = 1.2f;
            sun.shadows = LightShadows.Soft;
            sun.transform.rotation = Quaternion.Euler(55f, 30f, 0f);

            // Floor at y = 0, rig eye at 1.6 m
            var floor = GameObject.CreatePrimitive(PrimitiveType.Plane);
            floor.name = "Floor";
            floor.transform.localScale = new Vector3(1.2f, 1f, 1.2f);
            floor.GetComponent<Renderer>().sharedMaterial = floorMat;

            const float eye = 1.6f;
            var rigPrefab = AssetDatabase.LoadAssetAtPath<GameObject>(RigPrefabPath);
            var rig = (GameObject)PrefabUtility.InstantiatePrefab(rigPrefab);
            rig.transform.position = new Vector3(0, eye, 0);

            // Arrow on the floor pointing to the front
            var arrow = GameObject.CreatePrimitive(PrimitiveType.Cube);
            arrow.name = "Floor arrow to front";
            Object.DestroyImmediate(arrow.GetComponent<Collider>());
            arrow.transform.position = new Vector3(0, 0.01f, 1.2f);
            arrow.transform.localScale = new Vector3(0.12f, 0.02f, 1.6f);
            arrow.GetComponent<Renderer>().sharedMaterial = frontMat;

            // Wall panels every 30 degrees at 4.5 m with big bearing numbers
            var walls = new GameObject("Walls").transform;
            for (int i = 0; i < 12; i++)
            {
                float b = i * 30f;
                var panel = GameObject.CreatePrimitive(PrimitiveType.Cube);
                panel.name = $"Wall {b:0}";
                panel.transform.SetParent(walls, false);
                panel.transform.position = IglooMath.Place(b, 4.5f, 1.75f);
                panel.transform.rotation = IglooMath.FaceCentre(b);
                panel.transform.localScale = new Vector3(2.38f, 3.5f, 0.1f);
                panel.GetComponent<Renderer>().sharedMaterial = i % 2 == 0 ? wallA : wallB;
                var label = Text3D($"{b:0}°", font, 1.0f, IglooMath.Place(b, 4.4f, 2.9f), IglooMath.FaceCentre(b) * Quaternion.Euler(0, 180, 0));
                label.transform.SetParent(panel.transform, true);
            }

            // Band markers at -20 and +20 degrees from eye level, 2.5 m out
            var bands = new GameObject("Screen band ±20°").transform;
            foreach (float elev in new[] { -20f, 20f })
            {
                for (int i = 0; i < 72; i++)
                {
                    float b = i * 5f;
                    var seg = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    Object.DestroyImmediate(seg.GetComponent<Collider>());
                    seg.name = $"Band {elev:+0;-0} {b}";
                    seg.transform.SetParent(bands, false);
                    float h = Mathf.Tan(elev * Mathf.Deg2Rad) * 2.6f;
                    seg.transform.position = IglooMath.Place(b, 2.6f, eye + h);
                    seg.transform.rotation = IglooMath.FaceCentre(b);
                    seg.transform.localScale = new Vector3(0.12f, 0.015f, 0.015f);
                    seg.GetComponent<Renderer>().sharedMaterial = bandMat;
                }
            }

            // Numbered clickable cubes every 45 degrees at eye level
            var cubes = new GameObject("Test cubes").transform;
            for (int i = 0; i < 8; i++)
            {
                float b = i * 45f;
                string name = b == 0 ? "0° FRONT" : $"{b:0}°";
                var cube = GameObject.CreatePrimitive(PrimitiveType.Cube);
                cube.name = $"Cube {b:0}";
                cube.transform.SetParent(cubes, false);
                cube.transform.position = IglooMath.Place(b, 2.5f, eye);
                cube.transform.rotation = IglooMath.FaceCentre(b);
                cube.transform.localScale = Vector3.one * 0.45f;
                cube.GetComponent<Renderer>().sharedMaterial = cubeMat;
                var click = cube.AddComponent<IglooClickable>();
                click.hoverLabel = $"Cube at {name}";
                cube.AddComponent<IglooRigTestTarget>();
                Text3D(name, font, 0.32f, IglooMath.Place(b, 2.45f, eye + 0.42f), IglooMath.FaceCentre(b) * Quaternion.Euler(0, 180, 0))
                    .transform.SetParent(cubes, true);
            }

            // Post-processing: bloom and tonemapping, no vignette (it would show on every cube face)
            var profilePath = Root + "/Scenes/IglooRigTestProfile.asset";
            var profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>(profilePath);
            if (profile == null)
            {
                profile = ScriptableObject.CreateInstance<VolumeProfile>();
                AssetDatabase.CreateAsset(profile, profilePath);
                var bloom = profile.Add<Bloom>(true);
                bloom.threshold.Override(1.0f);
                bloom.intensity.Override(0.6f);
                var tone = profile.Add<Tonemapping>(true);
                tone.mode.Override(TonemappingMode.ACES);
                foreach (var c in profile.components) AssetDatabase.AddObjectToAsset(c, profile);
                EditorUtility.SetDirty(profile);
            }
            new GameObject("Back to launcher").AddComponent<IglooBackToLauncher>();

            var vol = new GameObject("Global Volume").AddComponent<Volume>();
            vol.isGlobal = true;
            vol.sharedProfile = profile;

            AssetDatabase.SaveAssets();
            EditorSceneManager.SaveScene(scene, RigTestScenePath);
            Debug.Log("Saved " + RigTestScenePath);
        }

        static TextMeshPro Text3D(string text, TMP_FontAsset font, float height, Vector3 pos, Quaternion rot)
        {
            var go = new GameObject("Label " + text);
            go.transform.SetPositionAndRotation(pos, rot);
            var t = go.AddComponent<TextMeshPro>();
            if (font != null) t.font = font;
            t.text = text;
            t.alignment = TextAlignmentOptions.Center;
            t.rectTransform.sizeDelta = new Vector2(height * 6f, height * 1.4f);
            t.enableAutoSizing = true;
            t.fontSizeMin = 0.1f;
            t.fontSizeMax = height * 10f;
            t.color = Color.white;
            return t;
        }
    }
}
