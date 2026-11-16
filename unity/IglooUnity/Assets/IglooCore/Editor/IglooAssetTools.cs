using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;
using UnityEngine.Experimental.Rendering;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace IglooCore.Editor
{
    /// <summary>Asset helpers: convert built-in materials to URP, render snapshots so changes can be checked without the editor.</summary>
    public static class IglooAssetTools
    {
        /// <summary>Converts every built-in Standard material under a folder to URP Lit, keeping colour, texture, smoothness, emission and transparency.</summary>
        public static int ConvertStandardToUrp(string folder)
        {
            var lit = Shader.Find("Universal Render Pipeline/Lit");
            int n = 0;
            foreach (var guid in AssetDatabase.FindAssets("t:Material", new[] { folder }))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                var m = AssetDatabase.LoadAssetAtPath<Material>(path);
                if (m == null || m.shader == null) continue;
                if (m.shader.name != "Standard" && m.shader.name != "Hidden/InternalErrorShader" && !m.shader.name.StartsWith("Legacy")) continue;
                if (path.Contains("Skybox")) continue;

                var tex = m.HasProperty("_MainTex") ? m.GetTexture("_MainTex") : null;
                var col = m.HasProperty("_Color") ? m.GetColor("_Color") : Color.white;
                float gloss = m.HasProperty("_Glossiness") ? m.GetFloat("_Glossiness") : 0.3f;
                float metal = m.HasProperty("_Metallic") ? m.GetFloat("_Metallic") : 0f;
                float mode = m.HasProperty("_Mode") ? m.GetFloat("_Mode") : 0f;
                bool emissive = m.IsKeywordEnabled("_EMISSION");
                var emission = m.HasProperty("_EmissionColor") ? m.GetColor("_EmissionColor") : Color.black;
                var emissionMap = m.HasProperty("_EmissionMap") ? m.GetTexture("_EmissionMap") : null;
                var normal = m.HasProperty("_BumpMap") ? m.GetTexture("_BumpMap") : null;

                m.shader = lit;
                m.SetTexture("_BaseMap", tex);
                m.SetColor("_BaseColor", col);
                m.SetFloat("_Smoothness", gloss);
                m.SetFloat("_Metallic", metal);
                if (normal != null) { m.SetTexture("_BumpMap", normal); m.EnableKeyword("_NORMALMAP"); }
                if (emissive)
                {
                    m.EnableKeyword("_EMISSION");
                    m.SetColor("_EmissionColor", emission);
                    if (emissionMap != null) m.SetTexture("_EmissionMap", emissionMap);
                    m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.BakedEmissive;
                }
                if (mode >= 2f) MakeTransparent(m, premultiply: mode >= 3f);
                EditorUtility.SetDirty(m);
                n++;
            }
            AssetDatabase.SaveAssets();
            return n;
        }

        public static void MakeTransparent(Material m, bool premultiply = false)
        {
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_Blend", premultiply ? 1f : 0f);
            m.SetFloat("_SrcBlend", premultiply ? (float)BlendMode.One : (float)BlendMode.SrcAlpha);
            m.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_SrcBlendAlpha", (float)BlendMode.One);
            m.SetFloat("_DstBlendAlpha", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_ZWrite", 0f);
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            if (premultiply) m.EnableKeyword("_ALPHAPREMULTIPLY_ON"); else m.DisableKeyword("_ALPHAPREMULTIPLY_ON");
            m.SetOverrideTag("RenderType", "Transparent");
            m.renderQueue = (int)RenderQueue.Transparent;
            m.SetShaderPassEnabled("ShadowCaster", false);
        }

        /// <summary>Renders a camera to a PNG (works in batch mode with graphics).</summary>
        public static void Snapshot(Camera cam, string pngPath, int width, int height)
        {
            var rt = new RenderTexture(width, height, GraphicsFormat.R8G8B8A8_SRGB, GraphicsFormat.D24_UNorm_S8_UInt);
            rt.Create();
            var prevTarget = cam.targetTexture;
            cam.targetTexture = rt;
            var request = new RenderPipeline.StandardRequest { destination = rt };
            if (RenderPipeline.SupportsRenderRequest(cam, request)) RenderPipeline.SubmitRenderRequest(cam, request);
            else cam.Render();
            cam.targetTexture = prevTarget;
            SavePng(rt, pngPath);
            rt.Release();
            Object.DestroyImmediate(rt);
        }

        public static void SavePng(RenderTexture rt, string pngPath)
        {
            var prev = RenderTexture.active;
            RenderTexture.active = rt;
            var tex = new Texture2D(rt.width, rt.height, TextureFormat.RGBA32, false);
            tex.ReadPixels(new Rect(0, 0, rt.width, rt.height), 0, 0);
            tex.Apply();
            RenderTexture.active = prev;
            Directory.CreateDirectory(Path.GetDirectoryName(pngPath)!);
            File.WriteAllBytes(pngPath, tex.EncodeToPNG());
            Object.DestroyImmediate(tex);
        }

        /// <summary>Bounds of every renderer under a GameObject, in world space.</summary>
        public static Bounds RendererBounds(GameObject go)
        {
            var rs = go.GetComponentsInChildren<Renderer>();
            if (rs.Length == 0) return new Bounds(go.transform.position, Vector3.zero);
            var b = rs[0].bounds;
            foreach (var r in rs.Skip(1)) b.Encapsulate(r.bounds);
            return b;
        }

        /// <summary>
        /// Renders every prefab in a folder from the front (+Z looking back at it, i.e. what you see if its +Z faces you)
        /// and from 45 degrees, into one labelled PNG per prefab, and logs sizes. For checking unfamiliar asset packs.
        /// </summary>
        public static void ContactSheet(string folder, string outDir)
        {
            var scene = UnityEditor.SceneManagement.EditorSceneManager.NewScene(UnityEditor.SceneManagement.NewSceneSetup.EmptyScene);
            var light = new GameObject("light").AddComponent<Light>();
            light.type = LightType.Directional;
            light.transform.rotation = Quaternion.Euler(40, 150, 0);
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.55f, 0.55f, 0.6f);
            var cam = new GameObject("cam").AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.35f, 0.4f, 0.45f);
            cam.fieldOfView = 30;
            var lines = new List<string>();
            foreach (var guid in AssetDatabase.FindAssets("t:Prefab", new[] { folder }))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(path);
                var go = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
                var b = RendererBounds(go);
                float r = Mathf.Max(0.05f, b.extents.magnitude);
                float d = r / Mathf.Sin(cam.fieldOfView * 0.5f * Mathf.Deg2Rad) * 1.05f;
                string name = Path.GetFileNameWithoutExtension(path).Replace("(Prb)", "");
                // From the +Z side (looking towards -Z) and from a high 3/4 view.
                foreach (var (tag, dir) in new[] { ("pz", new Vector3(0, 0.15f, 1)), ("q", new Vector3(1, 0.7f, 1)) })
                {
                    cam.transform.position = b.center + dir.normalized * d;
                    cam.transform.LookAt(b.center);
                    Snapshot(cam, Path.Combine(outDir, $"{name}_{tag}.png"), 320, 320);
                }
                lines.Add($"{name}: size {b.size.x:0.00} x {b.size.y:0.00} x {b.size.z:0.00}  centre-offset {b.center - go.transform.position:F2}");
                Object.DestroyImmediate(go);
            }
            File.WriteAllLines(Path.Combine(outDir, "sizes.txt"), lines);
            Debug.Log("Contact sheet written to " + outDir);
        }

        public static void OfficePackSheet()
        {
            Debug.Log("Converted " + ConvertStandardToUrp("Assets/nappin") + " materials");
            ContactSheet("Assets/nappin/OfficeEssentialsPack/Prefabs", Path.GetFullPath("../../Builds/contact/office"));
        }
    }
}
