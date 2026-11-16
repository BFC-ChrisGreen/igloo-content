using System;
using System.Collections.Generic;
using System.IO;
using Klak.Spout;
using UnityEngine;
using UnityEngine.Experimental.Rendering;
using UnityEngine.InputSystem;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.UI;

namespace IglooCore
{
    /// <summary>How the rig shows the scene.</summary>
    public enum IglooOutput
    {
        /// <summary>Preview in the editor, Igloo in a build. Overridable with -igloo-preview / -igloo-equirect.</summary>
        Auto,
        /// <summary>Full 360: render all round, convert to a 2:1 equirect, send it over Spout, show it in the window.</summary>
        Igloo,
        /// <summary>Ordinary perspective camera you drag to look around. For laptops.</summary>
        Preview,
    }

    /// <summary>How the 360 picture is captured before it becomes an equirect.</summary>
    public enum IglooCapture
    {
        /// <summary>Six 90-degree cameras, each a normal URP camera with post-processing. Default.</summary>
        SixCameras,
        /// <summary>Camera.RenderToCubemap from the eye camera. Fewer objects, but check post-processing looks right.</summary>
        RenderToCubemap,
    }

    /// <summary>
    /// The free Igloo rig. Put the IglooRig prefab at eye height (about 1.6 m above the floor) in the centre of the room.
    /// Games never talk to the cameras directly: they use IglooMath for placement and IglooPointer for clicks.
    /// </summary>
    [DefaultExecutionOrder(-200)]
    [DisallowMultipleComponent]
    public sealed class IglooRig : MonoBehaviour
    {
        public static IglooRig Instance { get; private set; }

        [Header("Room")]
        [Tooltip("Bearing shown at the centre of the equirect. Change this to turn the scene to match the room.")]
        public float yawOffset;
        [Tooltip("Turn the floor part of the image by 180 degrees, if the floor comes out the wrong way round in ICE.")]
        public bool floorFlip;
        [Tooltip("Elevation (degrees) below which floor flip applies.")]
        public float floorStartElevation = -30f;

        [Header("Output")]
        public IglooOutput output = IglooOutput.Auto;
        public IglooCapture capture = IglooCapture.SixCameras;
        public bool sendSpout = true;
        public string spoutName = "IglooUnity";
        [Tooltip("Stretch the equirect over the whole window (so the cast mouse can reach every part). Off = letterbox at 2:1.")]
        public bool fillWindow = true;
        public int editorFaceSize = 1024;
        public int buildFaceSize = 2048;
        public Vector2Int editorEquirectSize = new Vector2Int(4096, 2048);
        public Vector2Int buildEquirectSize = new Vector2Int(8192, 4096);
        [Tooltip("Resolution of the straight-up view relative to the others. The Igloo's cylinder doesn't show the ceiling, so it can be lower.")]
        [Range(0.25f, 1f)] public float topFaceScale = 0.5f;

        [Header("Preview")]
        public float previewFov = 70f;
        [Tooltip("Degrees per pixel of mouse drag.")]
        public float dragSensitivity = 0.15f;

        [Header("References (set by the prefab)")]
        public Camera eyeCamera;
        public Shader equirectShader;
        public SpoutSender spoutSender;

        /// <summary>True when showing the drag-to-look perspective view.</summary>
        public bool IsPreview { get; private set; }
        public RenderTexture Equirect => _equirect;
        /// <summary>Bearing at the centre of the equirect, including the rig's own rotation.</summary>
        public float EffectiveYaw => yawOffset + transform.eulerAngles.y;
        public Vector3 EyePosition => eyeCamera != null ? eyeCamera.transform.position : transform.position;
        public event Action<bool> PreviewChanged;

        const float FaceFov = 92f; // a little over 90 so faces overlap and filtering has no seams
        static readonly Quaternion[] FaceRotations =
        {
            Quaternion.Euler(0, 0, 0), Quaternion.Euler(0, 90, 0), Quaternion.Euler(0, 180, 0),
            Quaternion.Euler(0, 270, 0), Quaternion.Euler(-90, 0, 0), Quaternion.Euler(90, 0, 0),
        };

        readonly Camera[] _faces = new Camera[6];
        readonly RenderTexture[] _faceTextures = new RenderTexture[6];
        RenderTexture _cube;
        RenderTexture _equirect;
        Material _material;
        Camera _displayCamera;
        Canvas _displayCanvas;
        RawImage _displayImage;
        AspectRatioFitter _displayFitter;
        float _lookYaw, _lookPitch;
        int _faceSize;

        void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Debug.LogWarning("Two IglooRigs in the scene; disabling the second.", this);
                gameObject.SetActive(false);
                return;
            }
            Instance = this;
            Application.runInBackground = true; // keep rendering while ICE has focus

            if (eyeCamera == null) eyeCamera = GetComponentInChildren<Camera>();
            LoadOverrides();

            bool build = !Application.isEditor;
            _faceSize = build ? buildFaceSize : editorFaceSize;
            var eqSize = build ? buildEquirectSize : editorEquirectSize;
            _equirect = NewTexture("Igloo Equirect", eqSize.x, eqSize.y, 0);
            _material = new Material(equirectShader) { hideFlags = HideFlags.HideAndDontSave };

            BuildDisplay();
            bool preview = output == IglooOutput.Preview || (output == IglooOutput.Auto && Application.isEditor);
            SetPreview(preview, force: true);
        }

        void OnDestroy()
        {
            if (Instance == this) Instance = null;
            for (int i = 0; i < 6; i++)
            {
                if (_faces[i] != null) Destroy(_faces[i].gameObject);
                Release(_faceTextures[i]);
            }
            Release(_cube);
            Release(_equirect);
            if (_material != null) Destroy(_material);
            if (_displayCamera != null) Destroy(_displayCamera.gameObject);
            if (_displayCanvas != null) Destroy(_displayCanvas.gameObject);
        }

        // ---------------------------------------------------------------- mode

        public void SetPreview(bool preview) => SetPreview(preview, false);

        void SetPreview(bool preview, bool force)
        {
            if (!force && preview == IsPreview) return;
            IsPreview = preview;

            eyeCamera.enabled = preview;
            eyeCamera.fieldOfView = previewFov;
            if (!preview) EnsureCapture();
            for (int i = 0; i < 6; i++)
                if (_faces[i] != null) _faces[i].enabled = !preview && capture == IglooCapture.SixCameras;

            _displayCamera.enabled = !preview;
            _displayCanvas.enabled = !preview;

            if (spoutSender != null)
            {
                spoutSender.captureMethod = CaptureMethod.Texture;
                spoutSender.sourceTexture = _equirect;
                spoutSender.spoutName = spoutName;
                spoutSender.enabled = !preview && sendSpout;
            }


            ApplyLook();
            PreviewChanged?.Invoke(preview);
        }

        // ---------------------------------------------------------------- pointer

        /// <summary>
        /// Turns a window position (pixels, bottom-left origin, as from Mouse.position) into a world ray from the eye.
        /// False if the pointer is outside the picture.
        /// </summary>
        public bool TryGetPointerRay(Vector2 screenPos, out Ray ray)
        {
            ray = default;
            if (eyeCamera == null) return false;
            if (IsPreview)
            {
                if (!eyeCamera.pixelRect.Contains(screenPos)) return false;
                ray = eyeCamera.ScreenPointToRay(screenPos);
                return true;
            }

            var rt = _displayImage.rectTransform;
            if (!RectTransformUtility.ScreenPointToLocalPointInRectangle(rt, screenPos, null, out var local)) return false;
            var r = rt.rect;
            float u = (local.x - r.xMin) / r.width;
            float v = (local.y - r.yMin) / r.height;
            if (u < 0f || u > 1f || v < 0f || v > 1f) return false;
            if (floorFlip && (v - 0.5f) * 180f < floorStartElevation) u = Mathf.Repeat(u + 0.5f, 1f);
            ray = new Ray(EyePosition, IglooMath.UVToDirection(u, v, EffectiveYaw));
            return true;
        }

        /// <summary>Turns the preview camera by a mouse drag in pixels. Does nothing in Igloo mode.</summary>
        public void AddPreviewLook(Vector2 dragPixels)
        {
            if (!IsPreview) return;
            _lookYaw += dragPixels.x * dragSensitivity;
            _lookPitch = Mathf.Clamp(_lookPitch + dragPixels.y * dragSensitivity, -80f, 80f);
            ApplyLook();
        }

        /// <summary>Points the preview camera at a bearing (degrees, clockwise from the front).</summary>
        public void LookAtBearing(float bearingDeg, float elevationDeg = 0f)
        {
            _lookYaw = bearingDeg;
            _lookPitch = elevationDeg;
            ApplyLook();
        }

        void ApplyLook()
        {
            // In Igloo mode the eye camera faces the front so RenderToCubemap and audio stay steady.
            eyeCamera.transform.localRotation = IsPreview ? Quaternion.Euler(-_lookPitch, _lookYaw, 0f) : Quaternion.identity;
        }

        // ---------------------------------------------------------------- frame

        void Update()
        {
#if UNITY_EDITOR || DEVELOPMENT_BUILD
            // Testing only: the room has no keyboard.
            var kb = Keyboard.current;
            if (kb != null && kb.tabKey.wasPressedThisFrame) SetPreview(!IsPreview);
#endif
            if (_displayFitter != null)
            {
                _displayFitter.enabled = !fillWindow;
                if (fillWindow) StretchFull(_displayImage.rectTransform);
            }
        }

        void LateUpdate()
        {
            if (IsPreview) return;
            if (capture == IglooCapture.SixCameras)
            {
                var pos = EyePosition;
                for (int i = 0; i < 6; i++)
                    _faces[i].transform.SetPositionAndRotation(pos, FaceRotations[i]);
            }
            else
            {
                eyeCamera.RenderToCubemap(_cube, 63);
            }
        }

        void OnEnable() => RenderPipelineManager.endContextRendering += OnEndContext;
        void OnDisable() => RenderPipelineManager.endContextRendering -= OnEndContext;

        int _lastBlitFrame = -1;
        readonly Vector4[] _f = new Vector4[6], _r = new Vector4[6], _u = new Vector4[6];

        // Once the face cameras have rendered: convert to equirect. The display camera may render
        // in the same context before this runs, so the window can be one frame behind; Spout is not.
        void OnEndContext(ScriptableRenderContext context, List<Camera> cameras)
        {
            if (IsPreview || _material == null || _lastBlitFrame == Time.frameCount) return;
            bool ours = capture == IglooCapture.SixCameras ? cameras.Contains(_faces[5]) : cameras.Contains(_displayCamera);
            if (!ours) return;
            _lastBlitFrame = Time.frameCount;
            if (capture == IglooCapture.SixCameras)
            {
                _material.DisableKeyword("_IGLOO_CUBEMAP");
                for (int i = 0; i < 6; i++)
                {
                    var t = _faces[i].transform;
                    _f[i] = t.forward; _r[i] = t.right; _u[i] = t.up;
                    _material.SetTexture("_Face" + i, _faceTextures[i]);
                }
                _material.SetVectorArray("_FaceF", _f);
                _material.SetVectorArray("_FaceR", _r);
                _material.SetVectorArray("_FaceU", _u);
                _material.SetFloat("_TanHalf", Mathf.Tan(FaceFov * 0.5f * Mathf.Deg2Rad));
            }
            else
            {
                _material.EnableKeyword("_IGLOO_CUBEMAP");
                _material.SetTexture("_Cube", _cube);
            }
            _material.SetFloat("_YawDeg", EffectiveYaw);
            _material.SetFloat("_FloorFlip", floorFlip ? 1f : 0f);
            _material.SetFloat("_FloorLatDeg", floorStartElevation);
            var cmd = new CommandBuffer { name = "Igloo Equirect" };
            cmd.Blit((Texture)null, _equirect, _material);
            context.ExecuteCommandBuffer(cmd);
            context.Submit();
            cmd.Release();
        }

        // ---------------------------------------------------------------- setup

        void EnsureCapture()
        {
            if (capture == IglooCapture.RenderToCubemap)
            {
                if (_cube == null)
                {
                    _cube = NewTexture("Igloo Cube", _faceSize, _faceSize, 24);
                    _cube.Release();
                    _cube.dimension = TextureDimension.Cube;
                    _cube.Create();
                }
                return;
            }
            if (_faces[0] != null) return;

            var srcData = eyeCamera.GetUniversalAdditionalCameraData();
            for (int i = 0; i < 6; i++)
            {
                // 8-bit sRGB faces: URP finishes (and dithers) its post-processing into them exactly as for a normal camera.
                // Float targets made URP posterise dark gradients. Keep the URP asset's HDR buffer at 64-bit.
                int size = i == 4 ? Mathf.Max(256, Mathf.RoundToInt(_faceSize * topFaceScale)) : _faceSize; // face 4 looks straight up
                _faceTextures[i] = NewTexture("Igloo Face " + i, size, size, 24);
                var go = new GameObject("Igloo Face Camera " + i) { hideFlags = HideFlags.DontSave | HideFlags.NotEditable };
                go.transform.SetParent(transform, false);
                var cam = go.AddComponent<Camera>();
                cam.CopyFrom(eyeCamera);
                cam.fieldOfView = FaceFov;
                cam.aspect = 1f;
                cam.targetTexture = _faceTextures[i];
                cam.depth = eyeCamera.depth - 20 + i;
                var data = cam.GetUniversalAdditionalCameraData();
                data.renderPostProcessing = srcData.renderPostProcessing;
                // FXAA is one pass; SMAA would run three passes on each of the six faces.
                data.antialiasing = srcData.antialiasing == AntialiasingMode.None ? AntialiasingMode.None : AntialiasingMode.FastApproximateAntialiasing;
                data.antialiasingQuality = srcData.antialiasingQuality;
                data.renderShadows = srcData.renderShadows;
                data.volumeLayerMask = srcData.volumeLayerMask;
                data.volumeTrigger = srcData.volumeTrigger != null ? srcData.volumeTrigger : transform;
                data.dithering = srcData.dithering;
                data.stopNaN = srcData.stopNaN;
                _faces[i] = cam;
            }
        }

        void BuildDisplay()
        {
            var camGo = new GameObject("Igloo Display Camera") { hideFlags = HideFlags.DontSave | HideFlags.NotEditable };
            camGo.transform.SetParent(transform, false);
            _displayCamera = camGo.AddComponent<Camera>();
            _displayCamera.cullingMask = 0;
            _displayCamera.clearFlags = CameraClearFlags.SolidColor;
            _displayCamera.backgroundColor = Color.black;
            _displayCamera.depth = 100;
            _displayCamera.GetUniversalAdditionalCameraData().renderPostProcessing = false;

            var canvasGo = new GameObject("Igloo Display") { hideFlags = HideFlags.DontSave | HideFlags.NotEditable };
            canvasGo.transform.SetParent(transform, false);
            _displayCanvas = canvasGo.AddComponent<Canvas>();
            _displayCanvas.renderMode = RenderMode.ScreenSpaceOverlay;
            _displayCanvas.sortingOrder = -1000; // game overlays (if any) draw on top

            var imgGo = new GameObject("Equirect", typeof(RectTransform));
            imgGo.transform.SetParent(canvasGo.transform, false);
            _displayImage = imgGo.AddComponent<RawImage>();
            _displayImage.texture = _equirect;
            _displayImage.raycastTarget = false;
            StretchFull(_displayImage.rectTransform);
            _displayFitter = imgGo.AddComponent<AspectRatioFitter>();
            _displayFitter.aspectMode = AspectRatioFitter.AspectMode.FitInParent;
            _displayFitter.aspectRatio = 2f;
            _displayFitter.enabled = !fillWindow;
        }

        static void StretchFull(RectTransform rt)
        {
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = rt.offsetMax = Vector2.zero;
        }

        static RenderTexture NewTexture(string name, int w, int h, int depth, GraphicsFormat format = GraphicsFormat.R8G8B8A8_SRGB)
        {
            var depthFormat = depth > 0 ? GraphicsFormat.D24_UNorm_S8_UInt : GraphicsFormat.None;
            var rt = new RenderTexture(w, h, format, depthFormat)
            {
                name = name,
                hideFlags = HideFlags.HideAndDontSave,
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear,
            };
            rt.Create();
            return rt;
        }

        static void Release(RenderTexture rt)
        {
            if (rt == null) return;
            rt.Release();
            Destroy(rt);
        }

        // ---------------------------------------------------------------- settings file and command line

        [Serializable]
        class Overrides
        {
            public string output = "";
            public float yawOffset = float.NaN;
            public int floorFlip = -1;
            public string spoutName = "";
            public int faceSize;
            public int equirectWidth;
            public int logFps;
        }

        /// <summary>
        /// igloo-settings.json next to the .exe (or the project folder in the editor) can change yaw, floor flip,
        /// Spout name and resolution on the Igloo PC without a rebuild. Command line: -igloo-preview, -igloo-equirect, -igloo-yaw 30.
        /// </summary>
        void LoadOverrides()
        {
            try
            {
                string path = Path.Combine(Path.GetDirectoryName(Application.dataPath) ?? ".", "igloo-settings.json");
                if (File.Exists(path))
                {
                    var o = JsonUtility.FromJson<Overrides>(File.ReadAllText(path));
                    if (Enum.TryParse(o.output, true, out IglooOutput mode)) output = mode;
                    if (!float.IsNaN(o.yawOffset)) yawOffset = o.yawOffset;
                    if (o.floorFlip >= 0) floorFlip = o.floorFlip == 1;
                    if (!string.IsNullOrEmpty(o.spoutName)) spoutName = o.spoutName;
                    if (o.faceSize > 0) editorFaceSize = buildFaceSize = o.faceSize;
                    if (o.equirectWidth > 0) editorEquirectSize = buildEquirectSize = new Vector2Int(o.equirectWidth, o.equirectWidth / 2);
                    if (o.logFps == 1 && GetComponent<IglooFpsLog>() == null) gameObject.AddComponent<IglooFpsLog>();
                    Debug.Log("IglooRig: loaded " + path);
                }
            }
            catch (Exception e)
            {
                Debug.LogWarning("IglooRig: could not read igloo-settings.json: " + e.Message);
            }

            var args = Environment.GetCommandLineArgs();
            for (int i = 0; i < args.Length; i++)
            {
                if (args[i] == "-igloo-preview") output = IglooOutput.Preview;
                else if (args[i] == "-igloo-equirect") output = IglooOutput.Igloo;
                else if (args[i] == "-igloo-fps" && GetComponent<IglooFpsLog>() == null) gameObject.AddComponent<IglooFpsLog>();
                else if (args[i] == "-igloo-yaw" && i + 1 < args.Length &&
                         float.TryParse(args[i + 1], System.Globalization.NumberStyles.Float,
                             System.Globalization.CultureInfo.InvariantCulture, out var y)) yawOffset = y;
            }
        }
    }
}
