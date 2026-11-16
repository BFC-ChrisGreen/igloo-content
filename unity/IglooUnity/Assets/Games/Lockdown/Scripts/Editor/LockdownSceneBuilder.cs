using System.IO;
using System.Linq;
using IglooCore;
using IglooCore.Editor;
using TMPro;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.UI;

namespace Igloo.Lockdown.Editor
{
    /// <summary>
    /// Builds Assets/Games/Lockdown/Scenes/Lockdown.unity from code: the IT office, server room, lights, sound hooks and click targets.
    /// Layout follows web/games/lockdown/src/room.js (7.2 m x 6.4 m, viewer in the middle), converted to Unity: front = +Z, floor y = 0, eye y = 1.6.
    /// Batch: -executeMethod Igloo.Lockdown.Editor.LockdownSceneBuilder.Build
    /// </summary>
    public static class LockdownSceneBuilder
    {
        const string Root = "Assets/Games/Lockdown";
        public const string ScenePath = Root + "/Scenes/Lockdown.unity";
        const string Art = Root + "/Art";
        const string Office = "Assets/nappin/OfficeEssentialsPack/Prefabs/";
        const string Cg = "Assets/IglooCore/Art/ambientCG/";

        const float X = 3.6f, Z = 3.2f, C = 2.8f, Eye = 1.6f, DeskTop = 0.752f;

        static BuildKit K;

        [MenuItem("Igloo/Lockdown/Build scene")]
        public static void Build()
        {
            IglooSetup.BuildFonts();
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            K = new BuildKit(Art + "/Materials", Art + "/Generated/LockdownMeshes.asset");
            Directory.CreateDirectory(Art + "/Generated");

            var assets = BuildAssets();
            var roomGo = new GameObject("Room");
            var room = roomGo.AddComponent<LockdownRoom>();
            var t = roomGo.transform;

            Materials();
            Shell(t);
            FrontWall(t, room, assets);
            ServerRoom(t, room);
            Rack(t, room);
            Desks(t, room, assets);
            LeftWall(t, room, assets);
            BackWall(t, room, assets);
            RightWall(t, assets);
            Ceiling(t, room);
            Hitboxes(t);
            Lighting(t, room);
            Atmosphere(t);

            // Rig and director
            var rig = (GameObject)PrefabUtility.InstantiatePrefab(AssetDatabase.LoadAssetAtPath<GameObject>(IglooSetup.RigPrefabPath));
            rig.transform.position = new Vector3(0, Eye, 0);
            var dir = new GameObject("Lockdown Director").AddComponent<LockdownDirector>();
            dir.assets = assets;
            dir.room = room;

            K.SaveMeshes();
            EditorSceneManager.SaveScene(scene, ScenePath);
            BakeReflections();
            EditorSceneManager.SaveScene(scene, ScenePath);
            AddToBuildSettings(ScenePath);
            AssetDatabase.SaveAssets();
            Debug.Log("Built " + ScenePath);
        }

        // ================================================================ assets

        static LockdownAssets BuildAssets()
        {
            string path = Art + "/LockdownAssets.asset";
            var a = AssetDatabase.LoadAssetAtPath<LockdownAssets>(path);
            if (a == null)
            {
                a = ScriptableObject.CreateInstance<LockdownAssets>();
                AssetDatabase.CreateAsset(a, path);
            }
            Texture2D Img(string n) => BuildKit.Tex($"{Art}/Images/{n}.png");
            a.logo = BuildKit.Tex("Assets/IglooCore/Art/Logo/bfc-white.png");
            a.whiteboard = Img("whiteboard"); a.photo = Img("photo"); a.cert = Img("cert"); a.notice = Img("notice");
            a.printout = Img("printout"); a.usbLabel = Img("usb_label"); a.posterClick = Img("poster_click"); a.posterLock = Img("poster_lock");
            a.doorSign = Img("door_sign"); a.sticky = Img("sticky"); a.binders = Img("binders"); a.keyboard = Img("keyboard");
            a.voices = LockdownData.Voices.Select(v => new VoiceLine
            {
                id = v[0], who = v[1], text = v[2],
                clip = AssetDatabase.LoadAssetAtPath<AudioClip>($"{Root}/Audio/Voices/{v[0]}.mp3"),
            }).ToArray();
            EditorUtility.SetDirty(a);
            return a;
        }

        static Material Carpet, Plaster, Accent, CeilingTiles, Wood, Concrete, Metal, DarkMetal, WhitePlastic, BlackPlastic, Frame, Skirting,
            DoorMat, Cork, GreyMetal, Beige, RedPaint, Paper, LedRed, LedGreen, LedBlue, LedAmber, PanelGlow, BeaconLens, KillGlow, Glass, RackGlass, Brass;

        static void Materials()
        {
            Carpet = K.Pbr("Carpet", Cg + "Carpet016", IglooUI.Hex("#8a9098"), 0.6f, 0.8f);
            Plaster = K.Pbr("Plaster", Cg + "PaintedPlaster017", IglooUI.Hex("#e4e0d8"), 0.5f, 0.6f);
            Accent = K.Pbr("Accent wall", Cg + "PaintedPlaster017", IglooUI.Hex("#4d6b75"), 0.5f, 0.6f);
            CeilingTiles = K.Pbr("Ceiling tiles", Cg + "OfficeCeiling001", IglooUI.Hex("#e8e6e0"), 0.5f, 1f);
            Wood = K.Pbr("Wood", Cg + "Wood049", Color.white, 0.8f, 0.6f);
            Concrete = K.Pbr("Concrete", Cg + "Concrete034", IglooUI.Hex("#5a5e64"), 0.6f, 1f);
            Metal = K.Pbr("Brushed metal", Cg + "Metal032", IglooUI.Hex("#b8bec4"), 1f, 0.5f);
            DarkMetal = K.Pbr("Dark metal", Cg + "Metal032", IglooUI.Hex("#2b3138"), 0.8f, 0.5f);
            WhitePlastic = K.Colour("White plastic", "#eceae4", 0.45f);
            BlackPlastic = K.Colour("Black plastic", "#141518", 0.5f);
            Frame = K.Colour("Window frame", "#e9e9e6", 0.5f);
            Skirting = K.Colour("Skirting", "#3b3f45", 0.4f);
            DoorMat = K.Colour("Door", "#2b3a46", 0.55f, 0.35f);
            Cork = K.Colour("Cork frame", "#6b4a2a", 0.3f);
            GreyMetal = K.Colour("Grey metal", "#8c9298", 0.5f, 0.6f);
            Beige = K.Colour("Beige", "#d9d6cf", 0.35f);
            RedPaint = K.Colour("Red paint", "#c41e1e", 0.55f, 0.2f);
            Paper = K.Colour("Paper", "#f6f6f2", 0.1f);
            Brass = K.Colour("Gold frame", "#c9a85c", 0.6f, 0.7f);
            LedRed = K.Emissive("LED red", new Color(1f, 0.15f, 0.1f), 4f);
            LedGreen = K.Emissive("LED green", new Color(0.2f, 1f, 0.45f), 3f);
            LedBlue = K.Emissive("LED blue", new Color(0.25f, 0.8f, 1f), 3f);
            LedAmber = K.Emissive("LED amber", new Color(1f, 0.65f, 0.15f), 3f);
            PanelGlow = K.Emissive("Ceiling panel", new Color(1f, 0.96f, 0.9f), 2.6f, "#ffffff");
            BeaconLens = K.Emissive("Beacon lens", new Color(1f, 0.12f, 0.06f), 2f, "#5a0a06");
            KillGlow = K.Emissive("Kill switch glow", new Color(1f, 0.2f, 0.2f), 1.5f, "#300808");
            Glass = K.Glass("Window glass", new Color(0.75f, 0.82f, 0.88f, 0.08f));
            RackGlass = K.Glass("Rack glass", new Color(0.04f, 0.07f, 0.09f, 0.35f), 0.9f);
        }

        // ================================================================ shell

        static void Shell(Transform root)
        {
            var g = BuildKit.Group("Shell", root);
            Wall(K.Quad("Floor", g, new Vector3(0, 0, 0), 2 * X, 2 * Z, Vector3.up, Carpet, 1.0f, Vector3.forward, collider: true));
            Wall(K.Quad("Ceiling", g, new Vector3(0, C, 0), 2 * X, 2 * Z, Vector3.down, CeilingTiles, 1.2f, Vector3.forward, collider: true));
            float H = C;
            Wall(K.Quad("Wall right", g, new Vector3(X, H / 2, 0), 2 * Z, H, Vector3.left, Plaster, 2f, collider: true));
            Wall(K.Quad("Wall left", g, new Vector3(-X, H / 2, 0), 2 * Z, H, Vector3.right, Plaster, 2f, collider: true));
            // Front wall (accent colour) with the server room door opening.
            const float DW = 0.55f, DH = 2.15f;
            Wall(K.Quad("Wall front L", g, new Vector3(-(X + DW) / 2, H / 2, Z), X - DW, H, Vector3.back, Accent, 2f, collider: true));
            Wall(K.Quad("Wall front R", g, new Vector3((X + DW) / 2, H / 2, Z), X - DW, H, Vector3.back, Accent, 2f, collider: true));
            Wall(K.Quad("Wall front top", g, new Vector3(0, DH + (H - DH) / 2, Z), 2 * DW, H - DH, Vector3.back, Accent, 2f, collider: true));
            // Back wall with the window opening (x 0.75..2.45, y 0.95..2.25).
            const float wx0 = 0.75f, wx1 = 2.45f, wy0 = 0.95f, wy1 = 2.25f;
            Wall(K.Quad("Wall back L", g, new Vector3((-X + wx0) / 2, H / 2, -Z), wx0 + X, H, Vector3.forward, Plaster, 2f, collider: true));
            Wall(K.Quad("Wall back R", g, new Vector3((wx1 + X) / 2, H / 2, -Z), X - wx1, H, Vector3.forward, Plaster, 2f, collider: true));
            Wall(K.Quad("Wall back under window", g, new Vector3((wx0 + wx1) / 2, wy0 / 2, -Z), wx1 - wx0, wy0, Vector3.forward, Plaster, 2f, collider: true));
            Wall(K.Quad("Wall back over window", g, new Vector3((wx0 + wx1) / 2, (wy1 + H) / 2, -Z), wx1 - wx0, H - wy1, Vector3.forward, Plaster, 2f, collider: true));
            // Window reveals (wall thickness 0.2 m)
            const float d = 0.2f;
            Wall(K.Quad("Reveal L", g, new Vector3(wx0, (wy0 + wy1) / 2, -Z - d / 2), d, wy1 - wy0, Vector3.right, Plaster, 2f));
            Wall(K.Quad("Reveal R", g, new Vector3(wx1, (wy0 + wy1) / 2, -Z - d / 2), d, wy1 - wy0, Vector3.left, Plaster, 2f));
            Wall(K.Quad("Reveal top", g, new Vector3((wx0 + wx1) / 2, wy1, -Z - d / 2), wx1 - wx0, d, Vector3.down, Plaster, 2f));
            // Skirting
            foreach (var (c, s) in new[]
            {
                (new Vector3(0, 0.045f, -Z + 0.008f), new Vector3(2 * X, 0.09f, 0.016f)),
                (new Vector3(-X + 0.008f, 0.045f, 0), new Vector3(0.016f, 0.09f, 2 * Z)),
                (new Vector3(X - 0.008f, 0.045f, 0), new Vector3(0.016f, 0.09f, 2 * Z)),
                (new Vector3(-(X + DW) / 2, 0.045f, Z - 0.008f), new Vector3(X - DW, 0.09f, 0.016f)),
                (new Vector3((X + DW) / 2, 0.045f, Z - 0.008f), new Vector3(X - DW, 0.09f, 0.016f)),
            })
                K.Box("Skirting", g, c, s, Skirting);
            // Cornice where the walls meet the ceiling
            foreach (var (c, s) in new[]
            {
                (new Vector3(0, C - 0.03f, -Z + 0.02f), new Vector3(2 * X, 0.06f, 0.04f)), (new Vector3(0, C - 0.03f, Z - 0.02f), new Vector3(2 * X, 0.06f, 0.04f)),
                (new Vector3(-X + 0.02f, C - 0.03f, 0), new Vector3(0.04f, 0.06f, 2 * Z)), (new Vector3(X - 0.02f, C - 0.03f, 0), new Vector3(0.04f, 0.06f, 2 * Z)),
            })
                K.Box("Cornice", g, c, s, WhitePlastic);
        }

        static void Wall(GameObject go)
        {
            go.GetComponent<MeshRenderer>().shadowCastingMode = ShadowCastingMode.TwoSided;
        }

        // ================================================================ front wall: door, keypad, sign, beacon

        static void FrontWall(Transform root, LockdownRoom room, LockdownAssets a)
        {
            var g = BuildKit.Group("Front wall", root);
            // Door frame
            K.Box("Door frame L", g, new Vector3(-0.51f, 2.15f / 2, Z), new Vector3(0.08f, 2.15f, 0.2f), DarkMetal);
            K.Box("Door frame R", g, new Vector3(0.51f, 2.15f / 2, Z), new Vector3(0.08f, 2.15f, 0.2f), DarkMetal);
            K.Box("Door frame top", g, new Vector3(0, 2.11f, Z), new Vector3(1.1f, 0.08f, 0.2f), DarkMetal);
            // Door on a hinge at its left edge, swinging into the server room.
            var hinge = new GameObject("Door hinge").transform;
            hinge.SetParent(g, false);
            hinge.localPosition = new Vector3(-0.47f, 0, Z + 0.02f);
            K.Box("Door", hinge, new Vector3(0.47f, 1.035f, 0f), new Vector3(0.94f, 2.07f, 0.05f), DoorMat, isStatic: false);
            K.Quad("Door sign", hinge, new Vector3(0.47f, 1.62f, -0.027f), 0.5f, 0.3f, Vector3.back, K.Textured("Door sign", a.doorSign, 0.3f), isStatic: false);
            K.Box("Kick plate", hinge, new Vector3(0.47f, 0.12f, -0.027f), new Vector3(0.6f, 0.18f, 0.004f), Metal, isStatic: false);
            K.Box("Handle", hinge, new Vector3(0.82f, 1.02f, -0.06f), new Vector3(0.14f, 0.025f, 0.025f), Metal, isStatic: false);
            K.Box("Handle rose", hinge, new Vector3(0.86f, 1.02f, -0.035f), new Vector3(0.05f, 0.06f, 0.02f), Metal, isStatic: false);
            room.doorHinge = hinge;

            // Countdown sign above the door
            K.Box("Sign housing", g, new Vector3(0, 2.42f, Z - 0.04f), new Vector3(1.1f, 0.26f, 0.07f), BlackPlastic);
            var sign = Canvas("Sign", g, new Vector3(0, 2.42f, Z - 0.077f), Vector3.back, 1040, 210, 1.04f);
            IglooUI.Box(sign, 0, 0, 1040, 210, new Color(0.02f, 0.02f, 0.02f));
            room.signText = IglooUI.Text(sign, 20, 10, 1000, 190, "SERVER ROOM", 120, IglooUI.Hex("#3ad1ff"), FontStyles.Bold, TextAlignmentOptions.Center, IglooUI.MonoBoldFont, false);

            // Beacon: lens + a rotor with two spotlights back to back
            K.Box("Beacon base", g, new Vector3(0.85f, 2.43f, Z - 0.06f), new Vector3(0.16f, 0.03f, 0.12f), BlackPlastic);
            var lens = K.Cylinder("Beacon lens", g, new Vector3(0.85f, 2.5f, Z - 0.08f), 0.06f, 0.11f, BeaconLens, isStatic: false);
            room.beaconLens = lens.GetComponent<Renderer>();
            var rotor = new GameObject("Beacon rotor").transform;
            rotor.SetParent(g, false);
            rotor.localPosition = new Vector3(0.85f, 2.5f, Z - 0.08f);
            room.beaconRotor = rotor;
            room.beaconLights = new[]
            {
                BuildKit.AddLight("Beacon A", rotor, LightType.Spot, Vector3.zero, Color.red, 0, 9, Quaternion.Euler(12, 0, 0), 38, LightShadows.None, 10),
                BuildKit.AddLight("Beacon B", rotor, LightType.Spot, Vector3.zero, Color.red, 0, 9, Quaternion.Euler(12, 180, 0), 38, LightShadows.None, 10),
            };
            room.alarmLight = BuildKit.AddLight("Alarm wash", g, LightType.Point, new Vector3(0.8f, 2.4f, Z - 0.6f), Color.red, 0, 7);

            // Keypad
            K.Box("Keypad housing", g, new Vector3(0.85f, 1.35f, Z - 0.018f), new Vector3(0.19f, 0.27f, 0.035f), GreyMetal);
            var kp = Canvas("Keypad face", g, new Vector3(0.85f, 1.35f, Z - 0.0365f), Vector3.back, 320, 480, 0.17f);
            IglooUI.Box(kp, 0, 0, 320, 480, IglooUI.Hex("#8d939a"));
            IglooUI.Box(kp, 32, 29, 256, 82, IglooUI.Hex("#0c1a10"), 8);
            var disp = IglooUI.Text(kp, 40, 34, 240, 72, "_ _ _", 54, IglooUI.Hex("#9dffb0"), FontStyles.Bold, TextAlignmentOptions.Center, IglooUI.MonoBoldFont, false);
            disp.name = "Display";
            string[] keys = { "1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "OK" };
            for (int i = 0; i < keys.Length; i++)
            {
                float cx = 320 * (0.22f + (i % 3) * 0.28f), cy = 480 * (0.34f + (i / 3) * 0.17f);
                IglooUI.Box(kp, cx - 35, cy - 31, 70, 62, IglooUI.Hex("#2d3136"), 10, IglooUI.Hex("#5b6168"), 3);
                IglooUI.Label(kp, keys[i], cx, cy, 28, IglooUI.Hex("#e8e8e8"), FontStyles.Bold, 0, 70);
            }
            room.keypadFace = kp;

            // Fire extinguisher, poster, light switch
            K.Cylinder("Extinguisher", g, new Vector3(-1.0f, 0.45f, Z - 0.12f), 0.08f, 0.52f, RedPaint);
            K.Cylinder("Extinguisher valve", g, new Vector3(-1.0f, 0.75f, Z - 0.12f), 0.035f, 0.08f, BlackPlastic);
            K.Box("Extinguisher sign", g, new Vector3(-1.0f, 1.05f, Z - 0.006f), new Vector3(0.2f, 0.2f, 0.01f), RedPaint);
            K.Quad("Poster: think before you click", g, new Vector3(-2.25f, 1.55f, Z - 0.006f), 0.62f, 0.88f, Vector3.back, K.Textured("Poster click", a.posterClick, 0.25f));
            K.Box("Light switch", g, new Vector3(-0.8f, 1.2f, Z - 0.006f), new Vector3(0.08f, 0.08f, 0.012f), WhitePlastic);
        }

        // ================================================================ server room (behind the door)

        static void ServerRoom(Transform root, LockdownRoom room)
        {
            var g = BuildKit.Group("Server room", root);
            const float z0 = Z, z1 = Z + 3.0f, hw = 1.3f, h = 2.4f;
            float zc = (z0 + z1) / 2;
            Wall(K.Quad("SR floor", g, new Vector3(0, 0.001f, zc), 2 * hw, z1 - z0, Vector3.up, Concrete, 2f, Vector3.forward));
            Wall(K.Quad("SR ceiling", g, new Vector3(0, h, zc), 2 * hw, z1 - z0, Vector3.down, DarkMetal, 1f, Vector3.forward));
            Wall(K.Quad("SR back", g, new Vector3(0, h / 2, z1), 2 * hw, h, Vector3.back, Concrete, 2f));
            Wall(K.Quad("SR left", g, new Vector3(-hw, h / 2, zc), z1 - z0, h, Vector3.right, Concrete, 2f));
            Wall(K.Quad("SR right", g, new Vector3(hw, h / 2, zc), z1 - z0, h, Vector3.left, Concrete, 2f));
            // Gap between the office ceiling and the lower server room ceiling, seen through the door.
            Wall(K.Quad("SR header", g, new Vector3(0, (h + C) / 2, z0 + 0.01f), 2 * hw, C - h, Vector3.forward, Concrete, 2f));
            var face = RackFaceTexture();
            var faceMat = K.Textured("Rack face", face, 0.4f, 1.6f);
            for (int s = -1; s <= 1; s += 2)
            {
                K.Box("SR rack", g, new Vector3(s * 0.85f, 1.0f, zc + 0.2f), new Vector3(0.6f, 2.0f, 2.2f), DarkMetal);
                K.Quad("SR rack face", g, new Vector3(s * 0.85f - s * 0.305f, 1.0f, zc + 0.2f), 2.2f, 1.92f, new Vector3(-s, 0, 0), faceMat);
            }
            K.Box("Kill switch console", g, new Vector3(0, 1.45f, z1 - 0.05f), new Vector3(0.9f, 0.6f, 0.06f), DarkMetal);
            var glow = K.Box("Kill switch glow", g, new Vector3(0, 1.45f, z1 - 0.082f), new Vector3(0.86f, 0.56f, 0.004f), KillGlow, isStatic: false);
            room.killSwitchGlow = glow.GetComponent<Renderer>();
            var ks = Canvas("Kill switch screen", g, new Vector3(0, 1.45f, z1 - 0.086f), Vector3.back, 820, 500, 0.78f);
            IglooUI.Box(ks, 0, 0, 820, 500, IglooUI.Hex("#04100a"));
            IglooUI.Label(ks, "KILL SWITCH", 410, 180, 100, IglooUI.Hex("#ff4d4d"), FontStyles.Bold, 0, 780, IglooUI.MonoBoldFont);
            IglooUI.Label(ks, "NETWORK ISOLATION", 410, 320, 54, IglooUI.Hex("#9dffb0"), FontStyles.Bold, 0, 780, IglooUI.MonoBoldFont);
            room.serverRoomLight = BuildKit.AddLight("Server room amber", g, LightType.Point, new Vector3(0, 2.1f, z0 + 1.6f), new Color(1f, 0.62f, 0.25f), 4f, 6f, null, 60, LightShadows.None);
            BuildKit.AddLight("Rack LEDs", g, LightType.Point, new Vector3(0, 1.0f, zc), new Color(0.3f, 0.7f, 1f), 1.2f, 3f);
        }

        static Texture2D RackFaceTexture()
        {
            string path = Art + "/Generated/rack_face.png";
            if (!File.Exists(path))
            {
                const int w = 256, h = 1024;
                var tex = new Texture2D(w, h, TextureFormat.RGBA32, false);
                var px = Enumerable.Repeat(new Color32(11, 13, 16, 255), w * h).ToArray();
                var r = new System.Random(1);
                int u = h / 42;
                void Fill(int x0, int y0, int ww, int hh, Color32 c)
                {
                    for (int y = Mathf.Max(0, y0); y < Mathf.Min(h, y0 + hh); y++)
                    for (int x = Mathf.Max(0, x0); x < Mathf.Min(w, x0 + ww); x++)
                        px[y * w + x] = c;
                }
                for (int i = 0; i < 42; i++)
                {
                    if (i % 7 == 6) continue;
                    int y = i * u;
                    Fill((int)(w * 0.06f), y + 1, (int)(w * 0.88f), u - 2, i % 3 != 0 ? new Color32(27, 31, 37, 255) : new Color32(34, 39, 46, 255));
                    for (int k = 0; k < 6; k++)
                    {
                        bool on = r.NextDouble() < (k == 0 ? 0.9 : 0.45);
                        var c = !on ? new Color32(16, 22, 26, 255) : k == 0 ? new Color32(56, 255, 122, 255) : r.NextDouble() < 0.85 ? new Color32(58, 209, 255, 255) : new Color32(255, 176, 32, 255);
                        Fill((int)(w * (0.1f + k * 0.035f)), y + (int)(u * 0.35f), (int)(w * 0.018f) + 1, (int)(u * 0.3f) + 1, c);
                    }
                    for (int k = 0; k < 18; k++) Fill((int)(w * (0.42f + k * 0.028f)), y + (int)(u * 0.2f), 3, (int)(u * 0.6f), new Color32(24, 27, 32, 255));
                }
                tex.SetPixels32(px);
                File.WriteAllBytes(path, tex.EncodeToPNG());
                AssetDatabase.ImportAsset(path);
            }
            return BuildKit.Tex(path);
        }

        // ================================================================ rack in the front-right corner (48°)

        static void Rack(Transform root, LockdownRoom room)
        {
            var g = BuildKit.Group("Rack", root);
            g.localPosition = new Vector3(2.85f, 0, 2.55f);
            g.localRotation = IglooMath.FaceCentre(IglooMath.Bearing(g.localPosition));
            K.Box("Rack body", g, new Vector3(0, 1.0f, 0), new Vector3(0.64f, 2.0f, 0.95f), DarkMetal);
            K.Quad("Rack face", g, new Vector3(0, 1.0f, 0.477f), 0.58f, 1.92f, Vector3.forward, K.Textured("Rack face", RackFaceTexture(), 0.4f, 1.6f));
            K.Quad("Rack glass", g, new Vector3(0, 1.0f, 0.49f), 0.6f, 1.94f, Vector3.forward, RackGlass, 0, null, false, true, false);
            // Blinking LEDs on top of the face
            var r = new System.Random(5);
            room.rackLeds = new Renderer[14];
            for (int i = 0; i < room.rackLeds.Length; i++)
            {
                var mat = i % 4 == 0 ? LedAmber : i % 3 == 0 ? LedGreen : LedBlue;
                var led = K.Box("LED", g, new Vector3(-0.2f + (float)r.NextDouble() * 0.12f, 0.15f + i * 0.125f, 0.48f), new Vector3(0.012f, 0.008f, 0.004f), mat, isStatic: false);
                room.rackLeds[i] = led.GetComponent<Renderer>();
            }
            // Small attack-monitor screen bolted to the rack (mirrors the close-up)
            K.Box("Rack screen bezel", g, new Vector3(0.0f, 1.62f, 0.5f), new Vector3(0.5f, 0.33f, 0.03f), BlackPlastic);
            var scr = Canvas("Rack screen", g, new Vector3(0.0f, 1.62f, 0.517f), Vector3.forward, 1600, 1000, 0.46f);
            room.rackScreen = scr;
            BuildKit.AddLight("Rack glow", g, LightType.Point, new Vector3(0, 1.3f, 0.75f), new Color(1f, 0.25f, 0.2f), 0.8f, 1.8f);
        }

        // ================================================================ desks: Alex (right, 90°) and Sam (left, 270°)

        static void Desks(Transform root, LockdownRoom room, LockdownAssets a)
        {
            var g = BuildKit.Group("Desks", root);
            // Alex: right wall. The pack's furniture faces +X, so Alex's (facing the right wall) is turned round.
            K.Prefab(Office + "(Prb)Desk2.prefab", g, new Vector3(3.05f, 0, 0), 180, 0.8f, "Alex desk");
            K.Prefab(Office + "(Prb)Desk2.prefab", g, new Vector3(-3.05f, 0, 0), 0, 0.8f, "Sam desk");
            var alexPc = K.Prefab(Office + "(Prb)PC.prefab", g, new Vector3(3.33f, DeskTop, 0), 180, 0.8f, "Alex PC");
            var samPc = K.Prefab(Office + "(Prb)PC.prefab", g, new Vector3(-3.33f, DeskTop, 0), 0, 0.8f, "Sam PC");
            room.alexScreen = MonitorScreen(alexPc, "Alex screen", -1);
            room.samScreen = MonitorScreen(samPc, "Sam screen", 1);
            K.Prefab(Office + "(Prb)OfficeChair.prefab", g, new Vector3(2.3f, 0, -0.15f), 15, 0.8f, "Alex chair");
            K.Prefab(Office + "(Prb)OfficeChair.prefab", g, new Vector3(-2.3f, 0, 0.1f), 195, 0.8f, "Sam chair");

            // Alex's desk: phone, cipher wheel, mug, papers, pen holder
            var phone = BuildKit.Group("Desk phone", g);
            phone.localPosition = new Vector3(2.8f, DeskTop, -0.5f);
            phone.localRotation = IglooMath.FaceCentre(IglooMath.Bearing(phone.localPosition));
            K.Box("Phone base", phone, new Vector3(0, 0.03f, 0), new Vector3(0.22f, 0.05f, 0.2f), BlackPlastic, Quaternion.Euler(-10, 0, 0));
            K.Box("Handset", phone, new Vector3(-0.07f, 0.07f, -0.01f), new Vector3(0.05f, 0.045f, 0.22f), BlackPlastic);
            K.Box("Phone display", phone, new Vector3(0.04f, 0.058f, 0.04f), new Vector3(0.07f, 0.003f, 0.04f), LedBlue);
            for (int i = 0; i < 9; i++) K.Box("Phone key", phone, new Vector3(0.015f + (i % 3) * 0.025f, 0.058f, -0.01f - (i / 3) * 0.022f), new Vector3(0.018f, 0.006f, 0.016f), Beige);
            BuildKit.AddLight("Phone glow", phone, LightType.Point, new Vector3(0.04f, 0.12f, 0.06f), new Color(0.5f, 0.8f, 1f), 0.15f, 0.5f);

            var wheel = BuildKit.Group("Cipher wheel", g);
            wheel.localPosition = new Vector3(2.85f, DeskTop, 0.5f);
            float wb = IglooMath.Bearing(wheel.localPosition);
            wheel.localRotation = IglooMath.FaceCentre(wb);
            K.Box("Wheel stand", wheel, new Vector3(0, 0.08f, -0.05f), new Vector3(0.05f, 0.16f, 0.05f), Wood);
            K.Cylinder("Wheel disc", wheel, new Vector3(0, 0.17f, 0), 0.16f, 0.012f, Wood, Quaternion.Euler(90 - 20, 0, 0));
            var face = Canvas("Wheel face", wheel, Vector3.zero, Vector3.forward, 512, 512, 0.3f);
            face.localPosition = new Vector3(0, 0.17f, 0) + Quaternion.Euler(-20, 0, 0) * new Vector3(0, 0, 0.008f);
            face.localRotation = Quaternion.Euler(-20, 180, 0);
            room.wheelFace = face;

            K.Prefab(Office + "(Prb)Mug.prefab", g, new Vector3(2.72f, DeskTop, 0.05f), 40, 0.6f);
            K.Prefab(Office + "(Prb)PenHolder.prefab", g, new Vector3(3.3f, DeskTop, -0.55f), 0, 0.8f);
            K.Box("Papers", g, new Vector3(2.85f, DeskTop + 0.003f, -0.12f), new Vector3(0.21f, 0.004f, 0.297f), Paper, Quaternion.Euler(0, 20, 0));
            K.Box("Papers", g, new Vector3(2.8f, DeskTop + 0.007f, -0.08f), new Vector3(0.21f, 0.004f, 0.297f), Paper, Quaternion.Euler(0, -8, 0));
            K.Prefab(Office + "(Prb)DocumentHolder.prefab", g, new Vector3(3.35f, DeskTop, 0.55f), 90, 0.8f);

            // Sam's desk: photo frame, lamp, books, sticky note on the monitor
            var photo = BuildKit.Group("Photo frame", g);
            photo.localPosition = new Vector3(-2.85f, DeskTop, -0.5f);
            photo.localRotation = IglooMath.FaceCentre(IglooMath.Bearing(photo.localPosition)) * Quaternion.Euler(0, 180, 0);
            K.Box("Frame", photo, new Vector3(0, 0.11f, 0), new Vector3(0.26f, 0.21f, 0.02f), K.Colour("Photo frame", "#2b1d12", 0.5f), Quaternion.Euler(-12, 0, 0));
            var pq = K.Quad("Photo", photo, new Vector3(0, 0.112f, 0), 0.22f, 0.17f, Vector3.back, K.Textured("Photo", a.photo, 0.5f, 0.1f));
            pq.transform.localRotation = Quaternion.Euler(-12, 0, 0) * pq.transform.localRotation;
            pq.transform.localPosition = new Vector3(0, 0.112f, 0) + Quaternion.Euler(-12, 0, 0) * new Vector3(0, 0, -0.012f);
            K.Prefab(Office + "(Prb)DeskLight.prefab", g, new Vector3(-3.35f, DeskTop, 0.55f), 200, 0.8f, "Sam lamp");
            room.deskLamp = BuildKit.AddLight("Desk lamp", g, LightType.Spot, new Vector3(-3.1f, DeskTop + 0.42f, 0.45f), new Color(1f, 0.78f, 0.52f), 1.6f, 2.5f,
                Quaternion.Euler(80, 0, 0), 95, LightShadows.None, 50);
            K.Prefab(Office + "(Prb)BookPile1.prefab", g, new Vector3(-2.9f, DeskTop, 0.45f), 15, 0.8f);
            K.Prefab(Office + "(Prb)Mug.prefab", g, new Vector3(-2.75f, DeskTop, -0.1f), 200, 0.6f);
            K.Box("Papers", g, new Vector3(-2.9f, DeskTop + 0.003f, 0.0f), new Vector3(0.21f, 0.004f, 0.297f), Paper, Quaternion.Euler(0, -15, 0));
            if (room.samScreen != null)
            {
                var sticky = K.Quad("Sticky note", g, Vector3.zero, 0.07f, 0.07f, Vector3.right, K.Textured("Sticky", a.sticky, 0.1f));
                var b = Bounds(samPc, "PC_monitor");
                sticky.transform.localPosition = new Vector3(b.max.x + 0.004f, b.min.y + 0.06f, b.max.z - 0.07f);
                sticky.transform.localRotation *= Quaternion.Euler(0, 0, 6);
            }

            // Monitor glow on each desk
            room.screenGlows = new[]
            {
                BuildKit.AddLight("Alex screen glow", g, LightType.Point, new Vector3(2.95f, 1.05f, 0), new Color(0.55f, 0.75f, 1f), 0.6f, 1.8f),
                BuildKit.AddLight("Sam screen glow", g, LightType.Point, new Vector3(-2.95f, 1.05f, 0), new Color(0.55f, 0.75f, 1f), 0.6f, 1.8f),
            };
            K.Prefab(Office + "(Prb)TrashCan.prefab", g, new Vector3(2.55f, 0, 0.85f), 0, 0.7f);
        }

        static Bounds Bounds(GameObject go, string child)
        {
            var r = go.GetComponentsInChildren<Renderer>().FirstOrDefault(x => x.name == child) ?? go.GetComponentInChildren<Renderer>();
            return r.bounds;
        }

        /// <summary>A 1600x1000 canvas over the pack monitor's glass. side: -1 = screen faces -X, +1 = faces +X.</summary>
        static RectTransform MonitorScreen(GameObject pc, string name, int side)
        {
            var b = Bounds(pc, "PC_monitor");
            float w = b.size.z * 0.93f;
            float h = w * 0.625f;
            float faceX = side > 0 ? b.max.x + 0.003f : b.min.x - 0.003f;
            float top = b.max.y - b.size.y * 0.035f;
            var c = Canvas(name, pc.transform.parent, new Vector3(faceX, top - h / 2, b.center.z), new Vector3(side, 0, 0), 1600, 1000, w);
            IglooUI.Box(c, 0, 0, 1600, 1000, Color.black);
            return c;
        }

        // ================================================================ left wall: certificate, clock, TV, notice board, filing cabinet

        static void LeftWall(Transform root, LockdownRoom room, LockdownAssets a)
        {
            var g = BuildKit.Group("Left wall", root);
            K.Box("Certificate frame", g, new Vector3(-X + 0.008f, 1.62f, 0.75f), new Vector3(0.016f, 0.46f, 0.62f), Brass);
            K.Quad("Certificate", g, new Vector3(-X + 0.018f, 1.62f, 0.75f), 0.56f, 0.4f, Vector3.right, K.Textured("Certificate", a.cert, 0.3f, 0.05f));

            // Wall clock (facilitator menu)
            var clock = BuildKit.Group("Wall clock", g);
            clock.localPosition = new Vector3(-X + 0.04f, 2.2f, -1.35f);
            K.Cylinder("Clock rim", clock, Vector3.zero, 0.19f, 0.05f, BlackPlastic, Quaternion.Euler(0, 0, 90));
            var face = Canvas("Clock face", clock, new Vector3(0.027f, 0, 0), Vector3.right, 400, 400, 0.34f);
            IglooUI.Circle(face, 200, 200, 196, IglooUI.Hex("#f7f7f4"));
            for (int i = 0; i < 60; i++)
            {
                var tick = IglooUI.Rect(face, "Tick", 0, 0, i % 5 == 0 ? 8 : 3, i % 5 == 0 ? 28 : 14);
                tick.pivot = new Vector2(0.5f, 0);
                float ang = i * 6f * Mathf.Deg2Rad;
                tick.anchoredPosition = new Vector2(200 + Mathf.Sin(ang) * 160, -(200 - Mathf.Cos(ang) * 160));
                tick.localRotation = Quaternion.Euler(0, 0, -i * 6f + 180);
                tick.gameObject.AddComponent<Image>().color = IglooUI.Hex("#1b1b1b");
            }
            RectTransform Hand(string n, float len, float wid, string col)
            {
                var hand = IglooUI.Rect(face, n, 0, 0, wid, len);
                hand.pivot = new Vector2(0.5f, 0.1f);
                hand.anchoredPosition = new Vector2(200, -200);
                hand.gameObject.AddComponent<Image>().color = IglooUI.Hex(col);
                return hand;
            }
            room.clockHour = Hand("Hour", 110, 14, "#1b1b1b");
            room.clockMinute = Hand("Minute", 150, 9, "#1b1b1b");
            room.clockSecond = Hand("Second", 165, 4, "#c3262c");
            IglooUI.Circle(face, 200, 200, 10, IglooUI.Hex("#c3262c"));

            // TV with rolling news
            K.Box("TV", g, new Vector3(-X + 0.04f, 1.62f, -2.05f), new Vector3(0.06f, 0.58f, 1.0f), BlackPlastic);
            room.tvScreen = Canvas("TV screen", g, new Vector3(-X + 0.072f, 1.62f, -2.05f), Vector3.right, 960, 540, 0.96f);
            BuildKit.AddLight("TV glow", g, LightType.Point, new Vector3(-X + 0.35f, 1.62f, -2.05f), new Color(0.45f, 0.6f, 1f), 0.5f, 1.6f);

            // Notice board over the filing cabinet
            K.Box("Notice board frame", g, new Vector3(-X + 0.012f, 1.85f, 2.2f), new Vector3(0.03f, 0.79f, 1.24f), Cork);
            K.Quad("Notice board", g, new Vector3(-X + 0.03f, 1.85f, 2.2f), 1.2f, 0.75f, Vector3.right, K.Textured("Notice board", a.notice, 0.1f, 0.08f));
            var cab = BuildKit.Group("Filing cabinet", g);
            cab.localPosition = new Vector3(-X + 0.32f, 0, 2.3f);
            K.Box("Cabinet", cab, new Vector3(0, 0.66f, 0), new Vector3(0.6f, 1.32f, 0.5f), GreyMetal);
            for (int i = 0; i < 4; i++)
            {
                K.Box("Drawer", cab, new Vector3(0.301f, 0.17f + i * 0.32f, 0), new Vector3(0.01f, 0.3f, 0.46f), Metal);
                K.Box("Drawer handle", cab, new Vector3(0.315f, 0.26f + i * 0.32f, 0), new Vector3(0.02f, 0.02f, 0.12f), Metal);
            }
            K.Prefab(Office + "(Prb)DeskPlant.prefab", cab, new Vector3(0, 1.32f, 0.12f), 0, 0.9f);
        }

        // ================================================================ back wall: whiteboard, window, USB, printer, plants

        static void BackWall(Transform root, LockdownRoom room, LockdownAssets a)
        {
            var g = BuildKit.Group("Back wall", root);
            // Whiteboard
            K.Box("Whiteboard frame", g, new Vector3(-1.3f, 1.55f, -Z + 0.015f), new Vector3(2.06f, 1.26f, 0.03f), Metal);
            var wbm = K.Textured("Whiteboard", a.whiteboard, 0.75f, 0.06f);
            K.Quad("Whiteboard", g, new Vector3(-1.3f, 1.55f, -Z + 0.032f), 2.0f, 1.2f, Vector3.forward, wbm);
            K.Box("Whiteboard tray", g, new Vector3(-1.3f, 0.93f, -Z + 0.05f), new Vector3(1.2f, 0.03f, 0.07f), Metal);
            K.Box("Marker", g, new Vector3(-1.0f, 0.955f, -Z + 0.05f), new Vector3(0.13f, 0.018f, 0.018f), K.Colour("Marker blue", "#1d4fb8", 0.5f));
            K.Box("Marker", g, new Vector3(-0.8f, 0.955f, -Z + 0.05f), new Vector3(0.13f, 0.018f, 0.018f), K.Colour("Marker red", "#c3262c", 0.5f));
            K.Box("Eraser", g, new Vector3(-1.6f, 0.96f, -Z + 0.05f), new Vector3(0.14f, 0.03f, 0.05f), BlackPlastic);

            // Window (opening x 0.75..2.45, y 0.95..2.25): frame, mullion, sill, glass, blinds
            const float wx0 = 0.75f, wx1 = 2.45f, wy0 = 0.95f, wy1 = 2.25f, cx = 1.6f;
            foreach (var (c, s) in new[]
            {
                (new Vector3(cx, wy1 - 0.03f, -Z - 0.1f), new Vector3(wx1 - wx0, 0.06f, 0.08f)),
                (new Vector3(cx, wy0 + 0.03f, -Z - 0.1f), new Vector3(wx1 - wx0, 0.06f, 0.08f)),
                (new Vector3(wx0 + 0.03f, (wy0 + wy1) / 2, -Z - 0.1f), new Vector3(0.06f, wy1 - wy0, 0.08f)),
                (new Vector3(wx1 - 0.03f, (wy0 + wy1) / 2, -Z - 0.1f), new Vector3(0.06f, wy1 - wy0, 0.08f)),
                (new Vector3(cx, (wy0 + wy1) / 2, -Z - 0.1f), new Vector3(0.05f, wy1 - wy0, 0.07f)),
            })
                K.Box("Window frame", g, c, s, Frame);
            K.Box("Sill", g, new Vector3(cx, wy0 - 0.02f, -Z + 0.02f), new Vector3(wx1 - wx0 + 0.2f, 0.04f, 0.3f), Frame);
            K.Quad("Glass", g, new Vector3(cx, (wy0 + wy1) / 2, -Z - 0.11f), wx1 - wx0, wy1 - wy0, Vector3.forward, Glass, 0, null, false, true, false);
            var drops = K.Glass("Raindrops", Color.white, 0.95f);
            drops.SetTexture("_BaseMap", RaindropTexture());
            K.Quad("Raindrops", g, new Vector3(cx, (wy0 + wy1) / 2, -Z - 0.105f), wx1 - wx0, wy1 - wy0, Vector3.forward, drops, 0.8f, null, false, true, false);
            var blinds = BuildKit.Group("Blinds", g);
            K.Box("Blind head", blinds, new Vector3(cx, wy1 - 0.02f, -Z + 0.03f), new Vector3(wx1 - wx0, 0.04f, 0.05f), Frame);
            for (int i = 0; i < 16; i++)
                K.Box("Slat", blinds, new Vector3(cx, wy1 - 0.07f - i * 0.05f, -Z + 0.03f), new Vector3(wx1 - wx0 - 0.04f, 0.045f, 0.004f),
                    K.Colour("Blind slat", "#eceae4", 0.4f), Quaternion.Euler(55, 0, 0));
            // Blind cord
            K.Box("Blind cord", blinds, new Vector3(wx1 - 0.08f, wy1 - 0.5f, -Z + 0.05f), new Vector3(0.004f, 0.9f, 0.004f), Frame);
            // Radiator under the window
            var rad = BuildKit.Group("Radiator", g);
            K.Box("Radiator", rad, new Vector3(cx, 0.42f, -Z + 0.07f), new Vector3(1.4f, 0.55f, 0.06f), WhitePlastic);
            for (int i = 0; i < 20; i++) K.Box("Fin", rad, new Vector3(cx - 0.66f + i * 0.07f, 0.42f, -Z + 0.105f), new Vector3(0.02f, 0.53f, 0.015f), WhitePlastic);

            // USB stick on the windowsill (baiting)
            var usb = BuildKit.Group("USB stick", g);
            usb.localPosition = new Vector3(1.25f, wy0 + 0.008f, -Z + 0.06f);
            usb.localRotation = Quaternion.Euler(0, -20, 0);
            usb.localScale = Vector3.one * 1.7f;
            K.Box("USB body", usb, new Vector3(0, 0.008f, 0), new Vector3(0.11f, 0.016f, 0.035f), K.Colour("USB blue", "#1d4fb8", 0.5f), isStatic: false);
            K.Box("USB plug", usb, new Vector3(0.066f, 0.008f, 0), new Vector3(0.025f, 0.01f, 0.022f), Metal, isStatic: false);
            var lab = K.Quad("USB label", usb, new Vector3(-0.005f, 0.0165f, 0), 0.09f, 0.03f, Vector3.up, K.Textured("USB label", a.usbLabel, 0.3f, 0.15f), 0, Vector3.forward, isStatic: false);
            var led = K.Box("USB LED", usb, new Vector3(-0.045f, 0.017f, 0.01f), new Vector3(0.008f, 0.004f, 0.008f), LedRed, isStatic: false);
            room.usb = usb.gameObject;
            room.usbLed = led.GetComponent<Renderer>();

            // Printer on a cabinet with the ransom note in the tray
            var pr = BuildKit.Group("Printer", g);
            pr.localPosition = new Vector3(0.2f, 0, -Z + 0.32f);
            K.Box("Printer cabinet", pr, new Vector3(0, 0.36f, 0), new Vector3(0.62f, 0.72f, 0.5f), Beige);
            K.Box("Cabinet door line", pr, new Vector3(0, 0.36f, 0.251f), new Vector3(0.004f, 0.66f, 0.002f), K.Colour("Seam", "#a8a59e", 0.2f));
            K.Prefab(Office + "(Prb)DeskPrinter.prefab", pr, new Vector3(0, 0.72f, -0.02f), -90, 0.9f, "Desk printer");
            var sheet = K.Quad("Printout", pr, new Vector3(0, 0.98f, 0.14f), 0.21f, 0.297f, Vector3.up, K.Textured("Printout", a.printout, 0.1f, 0.12f), 0, Vector3.back);
            sheet.transform.localRotation = Quaternion.Euler(-25, 0, 0) * sheet.transform.localRotation;
            K.Box("Printer status", pr, new Vector3(0.16f, 0.9f, 0.24f), new Vector3(0.1f, 0.03f, 0.004f), LedBlue);

            // Plants in the back corners
            K.Prefab(Office + "(Prb)Plant2.prefab", g, new Vector3(3.15f, 0, -2.78f), 30, 2.0f, "Plant");
            K.Prefab(Office + "(Prb)Plant1.prefab", g, new Vector3(-3.15f, 0, -2.78f), 0, 2.1f, "Plant");
        }

        // ================================================================ right wall: poster, bookshelf, water cooler

        static void RightWall(Transform root, LockdownAssets a)
        {
            var g = BuildKit.Group("Right wall", root);
            K.Quad("Poster: lock it", g, new Vector3(X - 0.006f, 1.85f, 0), 0.6f, 0.85f, Vector3.left, K.Textured("Poster lock", a.posterLock, 0.25f));
            var shelf = K.Prefab(Office + "(Prb)Shelves1.prefab", g, new Vector3(X - 0.2f, 0, -1.9f), 180, 0.85f, "Bookshelf");
            var levels = ShelfLevels(shelf);
            var rnd = new System.Random(3);
            for (int i = 0; i < levels.Length - 1; i++)
            {
                // A row of books on each shelf (not the top), with a gap here and there.
                string pile = i % 2 == 0 ? "(Prb)BookPile6.prefab" : "(Prb)BookPile7.prefab";
                float z = -1.9f + (float)(rnd.NextDouble() - 0.5) * 0.15f;
                K.Prefab(Office + pile, g, new Vector3(X - 0.2f, levels[i] + 0.004f, z), 180 + (float)(rnd.NextDouble() - 0.5) * 6f, 0.85f, "Books");
            }
            K.Prefab(Office + "(Prb)DeskPlant.prefab", g, new Vector3(X - 0.2f, levels[levels.Length - 1] + 0.004f, -2.25f), 0, 0.9f);
            K.Prefab(Office + "(Prb)WaterDispenser.prefab", g, new Vector3(X - 0.3f, 0, 1.45f), 180, 0.75f, "Water cooler");
        }

        // ================================================================ ceiling: light panels, smoke detector, vents, Wi-Fi

        static void Ceiling(Transform root, LockdownRoom room)
        {
            var g = BuildKit.Group("Ceiling", root);
            var panels = new System.Collections.Generic.List<Renderer>();
            var lights = new System.Collections.Generic.List<Light>();
            int n = 0;
            foreach (var (lx, lz) in new[] { (-1.8f, 1.5f), (1.8f, 1.5f), (-1.8f, -1.5f), (1.8f, -1.5f) })
            {
                K.Box("Light frame", g, new Vector3(lx, C - 0.01f, lz), new Vector3(0.64f, 0.02f, 0.64f), WhitePlastic);
                var p = K.Quad("Light panel", g, new Vector3(lx, C - 0.021f, lz), 0.6f, 0.6f, Vector3.down, PanelGlow, 0, Vector3.forward, isStatic: false, shadows: false);
                panels.Add(p.GetComponent<Renderer>());
                var shadows = n == 0 ? LightShadows.Soft : LightShadows.None; // shadows cost 6x in 360 mode: keep them few
                lights.Add(BuildKit.AddLight("Ceiling light", g, LightType.Spot, new Vector3(lx, C - 0.06f, lz), new Color(1f, 0.95f, 0.88f), 5.5f, 8f,
                    Quaternion.Euler(90, 0, 0), 150, shadows, 60));
                n++;
            }
            room.ceilingPanels = panels.ToArray();
            room.ceilingLights = lights.ToArray();
            K.Prefab(Office + "(Prb)SmokeDetector.prefab", g, new Vector3(-0.3f, C - 0.1f, -0.4f), 0, 0.6f);
            var vent = K.Colour("Vent", "#d4d2cc", 0.3f);
            foreach (var vz in new[] { 1.5f, -1.5f })
            {
                K.Box("Vent", g, new Vector3(0, C - 0.005f, vz), new Vector3(0.45f, 0.01f, 0.45f), vent);
                for (int i = 0; i < 6; i++) K.Box("Vent slot", g, new Vector3(-0.17f + i * 0.068f, C - 0.011f, vz), new Vector3(0.012f, 0.002f, 0.4f), BlackPlastic);
            }
            K.Cylinder("Wi-Fi access point", g, new Vector3(0.6f, C - 0.018f, 0.3f), 0.12f, 0.035f, WhitePlastic);
            K.Cylinder("Wi-Fi LED", g, new Vector3(0.6f, C - 0.037f, 0.3f), 0.01f, 0.002f, LedBlue);
        }

        // ================================================================ click targets

        static void Hitboxes(Transform root)
        {
            var g = BuildKit.Group("Click targets", root);
            K.Hitbox("door", "Server room door (locked)", g, new Vector3(0, 1.05f, Z - 0.08f), new Vector3(1.0f, 2.1f, 0.15f));
            K.Hitbox("keypad", "Door keypad", g, new Vector3(0.85f, 1.35f, Z - 0.1f), new Vector3(0.32f, 0.42f, 0.12f));
            K.Hitbox("rack", "Server rack (attack monitor)", g, new Vector3(2.85f, 1.0f, 2.55f), new Vector3(0.9f, 2.0f, 0.9f), 228);
            K.Hitbox("alexPC", "Alex's computer", g, new Vector3(3.3f, 1.05f, 0), new Vector3(0.3f, 0.6f, 0.85f));
            K.Hitbox("samPC", "Sam's computer", g, new Vector3(-3.3f, 1.05f, 0), new Vector3(0.3f, 0.6f, 0.85f));
            K.Hitbox("phone", "Desk phone (voicemail and hints)", g, new Vector3(2.8f, 0.86f, -0.5f), new Vector3(0.36f, 0.32f, 0.36f));
            K.Hitbox("wheel", "Cipher wheel", g, new Vector3(2.85f, 0.93f, 0.5f), new Vector3(0.36f, 0.4f, 0.36f));
            K.Hitbox("photo", "Photo frame", g, new Vector3(-2.85f, 0.86f, -0.5f), new Vector3(0.34f, 0.3f, 0.34f));
            K.Hitbox("cert", "Certificate", g, new Vector3(-X + 0.06f, 1.62f, 0.75f), new Vector3(0.1f, 0.5f, 0.66f));
            K.Hitbox("clock", "Wall clock", g, new Vector3(-X + 0.08f, 2.2f, -1.35f), new Vector3(0.15f, 0.44f, 0.44f));
            K.Hitbox("tv", "TV news", g, new Vector3(-X + 0.1f, 1.62f, -2.05f), new Vector3(0.12f, 0.6f, 1.05f));
            K.Hitbox("notice", "Notice board", g, new Vector3(-X + 0.08f, 1.85f, 2.2f), new Vector3(0.12f, 0.8f, 1.25f));
            K.Hitbox("whiteboard", "Whiteboard", g, new Vector3(-1.3f, 1.55f, -Z + 0.08f), new Vector3(2.1f, 1.3f, 0.12f));
            K.Hitbox("printer", "Printer", g, new Vector3(0.2f, 0.95f, -Z + 0.32f), new Vector3(0.7f, 0.5f, 0.6f));
            K.Hitbox("usb", "USB stick", g, new Vector3(1.25f, 1.0f, -Z + 0.08f), new Vector3(0.45f, 0.25f, 0.3f));
        }

        // ================================================================ lighting, sky, post

        static void Lighting(Transform root, LockdownRoom room)
        {
            var g = BuildKit.Group("Lighting", root);
            // Cold, overcast daylight through the window, throwing the blinds' shadows across the floor.
            var target = new Vector3(0.4f, 0.0f, 0.6f);
            var pos = new Vector3(1.6f, 3.3f, -Z - 2.6f);
            room.windowLight = BuildKit.AddLight("Window daylight", g, LightType.Spot, pos, new Color(0.72f, 0.82f, 1f), 16f, 14f,
                Quaternion.LookRotation(target - pos), 62, LightShadows.Soft, 30);
            room.windowLight.shadowStrength = 0.9f;
            BuildKit.AddLight("Window bounce", g, LightType.Point, new Vector3(1.6f, 1.6f, -Z + 0.6f), new Color(0.7f, 0.8f, 1f), 1.5f, 5f);

            // Sky: Poly Haven overcast London street (CC0), seen through the window and used for ambient light.
            string hdr = "Assets/IglooCore/Art/PolyHaven/urban_street_01_2k.hdr";
            var hdrTex = AssetDatabase.LoadAssetAtPath<Texture>(hdr);
            var sky = AssetDatabase.LoadAssetAtPath<Material>(Art + "/Materials/Sky.mat");
            if (sky == null)
            {
                sky = new Material(Shader.Find("Skybox/Panoramic"));
                AssetDatabase.CreateAsset(sky, Art + "/Materials/Sky.mat");
            }
            sky.SetTexture("_MainTex", hdrTex);
            sky.SetFloat("_Mapping", 1);
            sky.SetFloat("_ImageType", 0);
            sky.SetFloat("_Exposure", 0.42f);
            sky.SetFloat("_Rotation", 200f);
            sky.SetColor("_Tint", new Color(0.62f, 0.66f, 0.72f));
            EditorUtility.SetDirty(sky);
            RenderSettings.skybox = sky;
            RenderSettings.ambientMode = AmbientMode.Skybox;
            RenderSettings.ambientIntensity = 1.35f;
            RenderSettings.defaultReflectionMode = DefaultReflectionMode.Skybox;
            RenderSettings.reflectionIntensity = 0.8f;
            RenderSettings.fog = false;

            // Reflection probe for the room (baked after the scene is saved)
            var probeGo = new GameObject("Reflection probe");
            probeGo.transform.SetParent(g, false);
            probeGo.transform.localPosition = new Vector3(0, 1.4f, 0);
            var probe = probeGo.AddComponent<ReflectionProbe>();
            probe.mode = ReflectionProbeMode.Baked;
            probe.size = new Vector3(2 * X, C, 2 * Z);
            probe.boxProjection = true;
            probe.resolution = 256;
            probe.intensity = 0.8f;

            // Post-processing
            string profilePath = Art + "/LockdownVolume.asset";
            AssetDatabase.DeleteAsset(profilePath);
            var profile = ScriptableObject.CreateInstance<VolumeProfile>();
            AssetDatabase.CreateAsset(profile, profilePath);
            var tone = profile.Add<Tonemapping>(true);
            tone.mode.Override(TonemappingMode.Neutral);
            var bloom = profile.Add<Bloom>(true);
            bloom.threshold.Override(2.0f); // URP blooms from half the threshold: keeps white UI (1.0) clear
            bloom.intensity.Override(1.0f);
            bloom.scatter.Override(0.65f);
            var ca = profile.Add<ColorAdjustments>(true);
            ca.postExposure.Override(0.35f);
            ca.contrast.Override(18f);
            ca.saturation.Override(-10f);
            ca.colorFilter.Override(Color.white);
            var wbal = profile.Add<WhiteBalance>(true);
            wbal.temperature.Override(-8f);
            var lgg = profile.Add<LiftGammaGain>(true);
            lgg.lift.Override(new Vector4(0.96f, 1.0f, 1.04f, 0f));
            var grain = profile.Add<FilmGrain>(true);
            grain.type.Override(FilmGrainLookup.Thin1);
            grain.intensity.Override(0.18f);
            foreach (var comp in profile.components) AssetDatabase.AddObjectToAsset(comp, profile);
            EditorUtility.SetDirty(profile);
            var vol = new GameObject("Post-processing").AddComponent<Volume>();
            vol.transform.SetParent(g, false);
            vol.isGlobal = true;
            vol.sharedProfile = profile;
            room.volume = vol;
        }

        static void Atmosphere(Transform root)
        {
            var g = BuildKit.Group("Atmosphere", root);
            // Rain falling outside the window.
            var soft = SoftDot();
            var rain = Particles("Rain", g, new Vector3(1.6f, 2.9f, -Z - 0.5f), K.Particle("Rain streak", soft, new Color(0.72f, 0.78f, 0.86f, 0.55f), false));
            var main = rain.main;
            main.startLifetime = 0.4f;
            main.startSpeed = 9f;
            main.startSize = 0.016f;
            main.maxParticles = 3000;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.prewarm = true;
            var em = rain.emission;
            em.rateOverTime = 650;
            var sh = rain.shape;
            sh.shapeType = ParticleSystemShapeType.Box;
            sh.scale = new Vector3(2.2f, 0.1f, 0.5f);
            sh.rotation = new Vector3(90, 0, 0);
            var vel = rain.velocityOverLifetime;
            vel.enabled = true;
            vel.space = ParticleSystemSimulationSpace.World;
            vel.x = new ParticleSystem.MinMaxCurve(-0.6f);
            vel.y = new ParticleSystem.MinMaxCurve(-9f);
            vel.z = new ParticleSystem.MinMaxCurve(0f);
            var rr = rain.GetComponent<ParticleSystemRenderer>();
            rr.renderMode = ParticleSystemRenderMode.Stretch;
            rr.lengthScale = 6f;
            rr.velocityScale = 0.02f;

            // Dust drifting in the window light.
            var dust = Particles("Dust", g, new Vector3(1.2f, 1.2f, -2.2f), K.Particle("Dust mote", soft, new Color(1f, 0.97f, 0.9f, 0.25f), true));
            var dm = dust.main;
            dm.startLifetime = 14f;
            dm.startSpeed = 0.02f;
            dm.startSize = new ParticleSystem.MinMaxCurve(0.0015f, 0.004f);
            dm.maxParticles = 400;
            dm.prewarm = true;
            var de = dust.emission;
            de.rateOverTime = 15;
            var ds = dust.shape;
            ds.shapeType = ParticleSystemShapeType.Box;
            ds.scale = new Vector3(1.6f, 1.4f, 1.6f);
            var noise = dust.noise;
            noise.enabled = true;
            noise.strength = 0.03f;
            noise.frequency = 0.3f;
            var col = dust.colorOverLifetime;
            col.enabled = true;
            var grad = new Gradient();
            grad.SetKeys(new[] { new GradientColorKey(Color.white, 0), new GradientColorKey(Color.white, 1) },
                new[] { new GradientAlphaKey(0, 0), new GradientAlphaKey(1, 0.3f), new GradientAlphaKey(1, 0.7f), new GradientAlphaKey(0, 1) });
            col.color = grad;
        }

        /// <summary>Heights of the shelf boards' top surfaces, found from the mesh (lowest first).</summary>
        static float[] ShelfLevels(GameObject shelf)
        {
            var counts = new System.Collections.Generic.Dictionary<int, int>();
            foreach (var mf in shelf.GetComponentsInChildren<MeshFilter>())
            {
                var verts = mf.sharedMesh.vertices;
                foreach (var v in verts)
                {
                    int cm = Mathf.RoundToInt(mf.transform.TransformPoint(v).y * 100f);
                    counts[cm] = counts.TryGetValue(cm, out var c) ? c + 1 : 1;
                }
            }
            var flat = counts.Where(kv => kv.Value >= 8 && kv.Key > 5).Select(kv => kv.Key).OrderBy(k => k).ToList();
            var levels = new System.Collections.Generic.List<float>();
            foreach (var cm in flat)
            {
                if (levels.Count > 0 && cm - levels[^1] * 100f < 6f) levels[^1] = cm / 100f; // top of a board
                else levels.Add(cm / 100f);
            }
            if (levels.Count < 2) levels = new System.Collections.Generic.List<float> { 0.05f, 0.4f, 0.75f, 1.1f, 1.45f };
            return levels.ToArray();
        }

        static Texture2D RaindropTexture()
        {
            string path = Art + "/Generated/raindrops.png";
            if (!File.Exists(path))
            {
                const int n = 512;
                var px = new Color32[n * n];
                var r = new System.Random(77);
                for (int k = 0; k < 420; k++)
                {
                    float cx = (float)r.NextDouble() * n, cy = (float)r.NextDouble() * n;
                    float rad = 1.5f + (float)System.Math.Pow(r.NextDouble(), 3) * 7f;
                    float stretch = 1f + (float)r.NextDouble() * 0.6f;
                    for (int y = (int)(cy - rad * stretch - 2); y <= cy + rad * stretch + 2; y++)
                    for (int x = (int)(cx - rad - 2); x <= cx + rad + 2; x++)
                    {
                        int wx = ((x % n) + n) % n, wy = ((y % n) + n) % n;
                        float dx = (x - cx) / rad, dy = (y - cy) / (rad * stretch);
                        float d = Mathf.Sqrt(dx * dx + dy * dy);
                        if (d > 1f) continue;
                        // Darker rim, clear middle, a small highlight up and to the left.
                        float a = Mathf.Lerp(0.12f, 0.45f, Mathf.SmoothStep(0.55f, 1f, d));
                        float hl = Mathf.Clamp01(1f - Vector2.Distance(new Vector2(dx, dy), new Vector2(-0.35f, 0.35f)) * 3.5f);
                        byte v = (byte)Mathf.Lerp(150, 255, hl);
                        var c = new Color32(v, v, (byte)Mathf.Min(255, v + 10), (byte)(255 * Mathf.Max(a, hl * 0.8f)));
                        int i = wy * n + wx;
                        if (c.a > px[i].a) px[i] = c;
                    }
                }
                var tex = new Texture2D(n, n, TextureFormat.RGBA32, true);
                tex.SetPixels32(px);
                File.WriteAllBytes(path, tex.EncodeToPNG());
                AssetDatabase.ImportAsset(path);
                var imp = (TextureImporter)AssetImporter.GetAtPath(path);
                imp.alphaIsTransparency = true;
                imp.wrapMode = TextureWrapMode.Repeat;
                imp.SaveAndReimport();
            }
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }

        static ParticleSystem Particles(string name, Transform parent, Vector3 pos, Material mat)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            var ps = go.AddComponent<ParticleSystem>();
            go.GetComponent<ParticleSystemRenderer>().sharedMaterial = mat;
            return ps;
        }

        static Texture2D SoftDot()
        {
            string path = Art + "/Generated/soft_dot.png";
            if (!File.Exists(path))
            {
                const int n = 64;
                var tex = new Texture2D(n, n, TextureFormat.RGBA32, false);
                for (int y = 0; y < n; y++)
                for (int x = 0; x < n; x++)
                {
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(n / 2f, n / 2f)) / (n / 2f);
                    float a = Mathf.Clamp01(1 - d);
                    tex.SetPixel(x, y, new Color(1, 1, 1, a * a));
                }
                File.WriteAllBytes(path, tex.EncodeToPNG());
                AssetDatabase.ImportAsset(path);
                var imp = (TextureImporter)AssetImporter.GetAtPath(path);
                imp.alphaIsTransparency = true;
                imp.SaveAndReimport();
            }
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }

        // ================================================================ helpers

        /// <summary>World canvas whose readable face looks along `facing` (towards the viewer).</summary>
        static RectTransform Canvas(string name, Transform parent, Vector3 centre, Vector3 facing, float pxW, float pxH, float metresW)
        {
            var c = IglooUI.WorldCanvas(parent, name, pxW, pxH, metresW);
            c.localPosition = centre;
            c.localRotation = Quaternion.LookRotation(-facing, Vector3.up);
            return c;
        }

        static void BakeReflections()
        {
            var probe = Object.FindAnyObjectByType<ReflectionProbe>();
            if (probe == null) return;
            string path = Root + "/Scenes/Lockdown/ReflectionProbe-0.exr";
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            if (!Lightmapping.BakeReflectionProbe(probe, path)) Debug.LogWarning("Reflection probe bake failed");
        }

        static void AddToBuildSettings(string path)
        {
            var list = EditorBuildSettings.scenes.ToList();
            if (list.Any(s => s.path == path)) return;
            list.Add(new EditorBuildSettingsScene(path, true));
            EditorBuildSettings.scenes = list.ToArray();
        }
    }
}
