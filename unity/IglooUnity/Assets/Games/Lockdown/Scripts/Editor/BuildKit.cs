using System.Collections.Generic;
using System.IO;
using IglooCore;
using IglooCore.Editor;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

namespace Igloo.Lockdown.Editor
{
    /// <summary>Helpers for building a room from code: PBR materials from ambientCG folders, tiled quads, boxes, prefab placement.</summary>
    public sealed class BuildKit
    {
        public readonly string matDir, meshAssetPath;
        readonly Dictionary<string, Material> _mats = new Dictionary<string, Material>();
        readonly List<Mesh> _meshes = new List<Mesh>();
        public Transform root;

        public BuildKit(string matDir, string meshAssetPath)
        {
            this.matDir = matDir;
            this.meshAssetPath = meshAssetPath;
            Directory.CreateDirectory(matDir);
        }

        public static Shader Lit => Shader.Find("Universal Render Pipeline/Lit");

        // ------------------------------------------------------------ textures and materials

        public static Texture2D Tex(string path, bool srgb = true, bool normal = false, int max = 2048)
        {
            var imp = AssetImporter.GetAtPath(path) as TextureImporter;
            if (imp == null) { Debug.LogWarning("No texture at " + path); return null; }
            bool dirty = false;
            if (normal && imp.textureType != TextureImporterType.NormalMap) { imp.textureType = TextureImporterType.NormalMap; dirty = true; }
            if (!normal && imp.sRGBTexture != srgb) { imp.sRGBTexture = srgb; dirty = true; }
            if (imp.maxTextureSize != max) { imp.maxTextureSize = max; dirty = true; }
            if (imp.anisoLevel != 8) { imp.anisoLevel = 8; dirty = true; }
            if (dirty) imp.SaveAndReimport();
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }

        /// <summary>URP wants metallic in R and smoothness in A. Builds that from ambientCG's Roughness (+ Metalness) once.</summary>
        static Texture2D MetallicSmoothness(string folder, string id)
        {
            string outPath = $"{folder}/{id}_MetallicSmoothness.png";
            if (!File.Exists(outPath))
            {
                var rough = Find(folder, "_Roughness.jpg");
                if (rough == null) return null;
                var r = new Texture2D(2, 2);
                r.LoadImage(File.ReadAllBytes(rough));
                Texture2D m = null;
                var metal = Find(folder, "_Metalness.jpg");
                if (metal != null) { m = new Texture2D(2, 2); m.LoadImage(File.ReadAllBytes(metal)); }
                var rp = r.GetPixels32();
                var mp = m != null && m.width == r.width ? m.GetPixels32() : null;
                var o = new Color32[rp.Length];
                for (int i = 0; i < rp.Length; i++) o[i] = new Color32(mp != null ? mp[i].r : (byte)0, 0, 0, (byte)(255 - rp[i].r));
                var outTex = new Texture2D(r.width, r.height, TextureFormat.RGBA32, false);
                outTex.SetPixels32(o);
                File.WriteAllBytes(outPath, outTex.EncodeToPNG());
                AssetDatabase.ImportAsset(outPath);
            }
            return Tex(outPath, srgb: false);
        }

        static string Find(string folder, string suffix)
        {
            foreach (var f in Directory.GetFiles(folder)) if (f.EndsWith(suffix)) return f.Replace('\\', '/');
            return null;
        }

        /// <summary>PBR material from an ambientCG folder (Color, NormalGL, Roughness, AO, Metalness).</summary>
        public Material Pbr(string name, string folder, Color tint, float smoothnessScale = 1f, float normalScale = 1f)
        {
            var m = Mat(name);
            string id = Path.GetFileName(folder);
            m.SetTexture("_BaseMap", Tex(Find(folder, "_Color.jpg")));
            m.SetColor("_BaseColor", tint);
            var n = Find(folder, "_NormalGL.jpg");
            if (n != null) { m.SetTexture("_BumpMap", Tex(n, normal: true)); m.SetFloat("_BumpScale", normalScale); m.EnableKeyword("_NORMALMAP"); }
            var ms = MetallicSmoothness(folder, id);
            if (ms != null) { m.SetTexture("_MetallicGlossMap", ms); m.EnableKeyword("_METALLICSPECGLOSSMAP"); m.SetFloat("_Smoothness", smoothnessScale); }
            var ao = Find(folder, "_AmbientOcclusion.jpg");
            if (ao != null) { m.SetTexture("_OcclusionMap", Tex(ao, srgb: false)); m.EnableKeyword("_OCCLUSIONMAP"); m.SetFloat("_OcclusionStrength", 1f); }
            EditorUtility.SetDirty(m);
            return m;
        }

        public Material Colour(string name, string hex, float smoothness = 0.4f, float metallic = 0f)
        {
            var m = Mat(name);
            m.SetColor("_BaseColor", IglooUI.Hex(hex));
            m.SetFloat("_Smoothness", smoothness);
            m.SetFloat("_Metallic", metallic);
            EditorUtility.SetDirty(m);
            return m;
        }

        public Material Textured(string name, Texture tex, float smoothness = 0.2f, float emission = 0f)
        {
            var m = Mat(name);
            m.SetTexture("_BaseMap", tex);
            m.SetColor("_BaseColor", Color.white);
            m.SetFloat("_Smoothness", smoothness);
            if (emission > 0)
            {
                m.EnableKeyword("_EMISSION");
                m.SetTexture("_EmissionMap", tex);
                m.SetColor("_EmissionColor", Color.white * emission);
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            }
            EditorUtility.SetDirty(m);
            return m;
        }

        public Material Emissive(string name, Color colour, float intensity, string baseHex = "#111111")
        {
            var m = Mat(name);
            m.SetColor("_BaseColor", IglooUI.Hex(baseHex));
            m.SetFloat("_Smoothness", 0.6f);
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", colour * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            EditorUtility.SetDirty(m);
            return m;
        }

        public Material Glass(string name, Color tint, float smoothness = 0.95f)
        {
            var m = Mat(name);
            m.SetColor("_BaseColor", tint);
            m.SetFloat("_Smoothness", smoothness);
            m.SetFloat("_Metallic", 0f);
            IglooAssetTools.MakeTransparent(m, premultiply: true);
            EditorUtility.SetDirty(m);
            return m;
        }

        public Material Particle(string name, Texture tex, Color colour, bool additive)
        {
            string path = $"{matDir}/{name}.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null)
            {
                m = new Material(Shader.Find("Universal Render Pipeline/Particles/Unlit"));
                AssetDatabase.CreateAsset(m, path);
            }
            m.SetTexture("_BaseMap", tex);
            m.SetColor("_BaseColor", colour);
            m.SetFloat("_Surface", 1f);
            m.SetFloat("_Blend", additive ? 2f : 0f);
            m.SetFloat("_SrcBlend", (float)(additive ? BlendMode.SrcAlpha : BlendMode.SrcAlpha));
            m.SetFloat("_DstBlend", (float)(additive ? BlendMode.One : BlendMode.OneMinusSrcAlpha));
            m.SetFloat("_ZWrite", 0f);
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.renderQueue = (int)RenderQueue.Transparent;
            EditorUtility.SetDirty(m);
            return m;
        }

        Material Mat(string name)
        {
            if (_mats.TryGetValue(name, out var cached)) return cached;
            string path = $"{matDir}/{name}.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null)
            {
                m = new Material(Lit);
                AssetDatabase.CreateAsset(m, path);
            }
            else if (m.shader != Lit) m.shader = Lit;
            _mats[name] = m;
            return m;
        }

        // ------------------------------------------------------------ geometry

        public static void Static(GameObject go)
        {
            GameObjectUtility.SetStaticEditorFlags(go, StaticEditorFlags.ContributeGI | StaticEditorFlags.BatchingStatic |
                StaticEditorFlags.ReflectionProbeStatic | StaticEditorFlags.OccluderStatic | StaticEditorFlags.OccludeeStatic);
        }

        public static Transform Group(string name, Transform parent)
        {
            var t = new GameObject(name).transform;
            t.SetParent(parent, false);
            return t;
        }

        /// <summary>Box by centre and size (world-aligned unless rot given). No collider unless asked.</summary>
        public GameObject Box(string name, Transform parent, Vector3 centre, Vector3 size, Material mat, Quaternion? rot = null, bool collider = false, bool isStatic = true)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            if (!collider) Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = centre;
            go.transform.localRotation = rot ?? Quaternion.identity;
            go.transform.localScale = size;
            go.GetComponent<Renderer>().sharedMaterial = mat;
            if (isStatic) Static(go);
            return go;
        }

        public GameObject Cylinder(string name, Transform parent, Vector3 centre, float radius, float height, Material mat, Quaternion? rot = null, bool isStatic = true)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            go.name = name;
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = centre;
            go.transform.localRotation = rot ?? Quaternion.identity;
            go.transform.localScale = new Vector3(radius * 2, height / 2, radius * 2);
            go.GetComponent<Renderer>().sharedMaterial = mat;
            if (isStatic) Static(go);
            return go;
        }

        /// <summary>
        /// A flat rectangle (w x h) whose visible face points along `facing`, with UVs tiled every `tile` metres
        /// (tile = 0 stretches the texture once over the whole quad).
        /// </summary>
        public GameObject Quad(string name, Transform parent, Vector3 centre, float w, float h, Vector3 facing, Material mat,
            float tile = 0f, Vector3? up = null, bool collider = false, bool isStatic = true, bool shadows = true)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = centre;
            var upv = up ?? (Mathf.Abs(Vector3.Dot(facing.normalized, Vector3.up)) > 0.9f ? Vector3.forward : Vector3.up);
            // Unity's quad faces -Z, so look along -facing.
            go.transform.localRotation = Quaternion.LookRotation(-facing, upv);
            var mesh = QuadMesh(w, h, tile);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var mr = go.AddComponent<MeshRenderer>();
            mr.sharedMaterial = mat;
            mr.shadowCastingMode = shadows ? ShadowCastingMode.On : ShadowCastingMode.Off;
            if (collider)
            {
                var bc = go.AddComponent<BoxCollider>();
                bc.size = new Vector3(w, h, 0.02f);
            }
            if (isStatic) Static(go);
            return go;
        }

        Mesh QuadMesh(float w, float h, float tile)
        {
            float u = tile > 0 ? w / tile : 1f, v = tile > 0 ? h / tile : 1f;
            var m = new Mesh { name = $"Quad {w:0.##}x{h:0.##} t{tile:0.##}" };
            m.vertices = new[] { new Vector3(-w / 2, -h / 2), new Vector3(w / 2, -h / 2), new Vector3(-w / 2, h / 2), new Vector3(w / 2, h / 2) };
            m.uv = new[] { new Vector2(0, 0), new Vector2(u, 0), new Vector2(0, v), new Vector2(u, v) };
            m.triangles = new[] { 0, 2, 1, 2, 3, 1 };
            m.RecalculateNormals();
            m.RecalculateTangents();
            m.RecalculateBounds();
            _meshes.Add(m);
            return m;
        }

        /// <summary>Saves every generated mesh into one asset so the scene doesn't carry them inline.</summary>
        public void SaveMeshes()
        {
            if (File.Exists(meshAssetPath)) AssetDatabase.DeleteAsset(meshAssetPath);
            var holder = new Mesh { name = "Lockdown meshes" };
            AssetDatabase.CreateAsset(holder, meshAssetPath);
            foreach (var m in _meshes) AssetDatabase.AddObjectToAsset(m, holder);
            AssetDatabase.SaveAssets();
        }

        /// <summary>Instantiates a prefab, strips its colliders, marks it static.</summary>
        public GameObject Prefab(string path, Transform parent, Vector3 pos, float yaw, float scale = 0.8f, string name = null, bool isStatic = true)
        {
            var p = AssetDatabase.LoadAssetAtPath<GameObject>(path);
            if (p == null) { Debug.LogWarning("Missing prefab " + path); return new GameObject("missing " + path); }
            var go = (GameObject)PrefabUtility.InstantiatePrefab(p, parent);
            if (name != null) go.name = name;
            go.transform.localPosition = pos;
            go.transform.localRotation = Quaternion.Euler(0, yaw, 0);
            go.transform.localScale = Vector3.one * scale;
            foreach (var c in go.GetComponentsInChildren<Collider>(true)) Object.DestroyImmediate(c);
            if (isStatic) foreach (var t in go.GetComponentsInChildren<Transform>(true)) Static(t.gameObject);
            return go;
        }

        public static Light AddLight(string name, Transform parent, LightType type, Vector3 pos, Color colour, float intensity, float range,
            Quaternion? rot = null, float spotAngle = 60f, LightShadows shadows = LightShadows.None, float innerSpot = 0f)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localRotation = rot ?? Quaternion.identity;
            var L = go.AddComponent<Light>();
            L.type = type;
            L.color = colour;
            L.intensity = intensity;
            L.range = range;
            L.spotAngle = spotAngle;
            if (innerSpot > 0) L.innerSpotAngle = innerSpot;
            L.shadows = shadows;
            L.shadowStrength = 0.85f;
            L.shadowBias = 0.02f;
            L.shadowNormalBias = 0.3f;
            L.lightmapBakeType = LightmapBakeType.Realtime;
            return L;
        }

        /// <summary>Invisible click target: collider + IglooClickable + LockdownObject.</summary>
        public GameObject Hitbox(string id, string label, Transform parent, Vector3 centre, Vector3 size, float yaw = 0)
        {
            var go = new GameObject("Hit " + id);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = centre;
            go.transform.localRotation = Quaternion.Euler(0, yaw, 0);
            var bc = go.AddComponent<BoxCollider>();
            bc.size = size;
            go.AddComponent<LockdownObject>().id = id;
            var c = go.AddComponent<IglooClickable>();
            c.hoverLabel = label;
            c.hoverPop = false;
            return go;
        }
    }
}
