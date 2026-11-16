using System;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace IglooCore
{
    /// <summary>
    /// Opens IglooApps as a big panel in front of the group: 1.8 m wide, 1.5 m away (62° wide), at eye level, facing the centre.
    /// It sits closer than any furniture so nothing pokes through it, and draws above subtitles.
    /// The room dims behind it. Clicking outside closes it unless the app says NoClose. One panel at a time.
    /// </summary>
    public sealed class IglooPanelHost : MonoBehaviour
    {
        public static IglooPanelHost Instance { get; private set; }

        public float distance = 1.5f;
        public float widthMetres = 1.8f;
        [Tooltip("Panel centre height relative to eye level, metres.")]
        public float heightOffset = -0.07f;
        [Range(0, 1)] public float dimAmount = 0.55f;

        public IglooApp Current { get; private set; }
        public float CurrentBearing { get; private set; }
        public event Action<IglooApp> Opened;
        public event Action<IglooApp> Closed;

        Transform _panel;
        RectTransform _content;
        CanvasGroup _group;
        Transform _dim;
        CanvasGroup[] _dimGroups;
        RectTransform _toast;
        TextMeshProUGUI _toastText;
        Image _toastBg;
        float _toastUntil;
        float _openT;
        float _dimLevel;

        void Awake()
        {
            Instance = this;
            BuildDim();
        }

        void OnEnable()
        {
            if (IglooPointer.Instance != null) IglooPointer.Instance.AnyClick += OnAnyClick;
        }

        void Start()
        {
            if (IglooPointer.Instance != null)
            {
                IglooPointer.Instance.AnyClick -= OnAnyClick;
                IglooPointer.Instance.AnyClick += OnAnyClick;
            }
        }

        void OnDisable()
        {
            if (IglooPointer.Instance != null) IglooPointer.Instance.AnyClick -= OnAnyClick;
        }

        void OnDestroy()
        {
            if (Instance == this) Instance = null;
        }

        /// <summary>Open an app facing the given bearing (degrees). Replaces any open app.</summary>
        public void Open(IglooApp app, float bearing)
        {
            if (Current != null) CloseInternal(false);
            var rig = IglooRig.Instance;
            Vector3 eye = rig != null ? rig.EyePosition : Vector3.up * 1.6f;
            CurrentBearing = bearing;

            var go = new GameObject("Panel: " + app.GetType().Name);
            _panel = go.transform;
            _panel.SetParent(transform, false);
            _panel.position = eye + IglooMath.Place(bearing, distance, heightOffset);
            _panel.rotation = Quaternion.Euler(0f, bearing, 0f);

            var canvas = IglooUI.WorldCanvas(_panel, "Canvas", IglooApp.Width, IglooApp.Height, widthMetres, 960);
            _group = canvas.GetComponent<CanvasGroup>();
            _group.alpha = 0f;
            var backing = IglooUI.Fill(canvas, "Backing").gameObject.AddComponent<Image>();
            backing.color = new Color(0.05f, 0.06f, 0.07f, 1f);
            backing.raycastTarget = false;
            // A collider behind everything so clicks on empty parts of the panel don't count as "outside".
            var blocker = backing.gameObject.AddComponent<BoxCollider>();
            blocker.size = new Vector3(IglooApp.Width, IglooApp.Height, 1f);
            blocker.center = new Vector3(0, 0, 4f);
            var backClick = backing.gameObject.AddComponent<IglooClickable>();
            backClick.hoverPop = false;
            backClick.interactable = false;

            _content = IglooUI.Fill(canvas, "Content");

            Current = app;
            app.Host = this;
            app.Mount(_content, true);

            if (!app.NoClose)
            {
                var close = IglooUI.Button(canvas, IglooApp.Width - 112, 0, 112, 72, "×", Close,
                    new ButtonStyle { bg = Color.clear, hover = IglooUI.Hex("#c42b1c"), fg = app.CloseColour, hoverFg = Color.white, size = 60, weight = FontStyles.Normal }, "Close");
                close.name = "Close";
            }

            _toast = IglooUI.Rect(canvas, "Toast", 40, IglooApp.Height - 116, IglooApp.Width - 80, 86);
            _toastBg = _toast.gameObject.AddComponent<Image>();
            _toastBg.raycastTarget = false;
            _toastText = IglooUI.Text(_toast, 40, 6, IglooApp.Width - 160, 74, "", 34, Color.white, FontStyles.Bold, TextAlignmentOptions.Center);
            _toast.gameObject.SetActive(false);

            _openT = 0f;
            if (IglooPointer.Instance != null) IglooPointer.Instance.ModalRoot = _panel;
            app.OnOpen();
            Opened?.Invoke(app);
        }

        public void Close() => CloseInternal(true);

        void CloseInternal(bool notify)
        {
            if (Current == null) return;
            var app = Current;
            Current = null;
            app.OnClose();
            app.Unmount(_content);
            app.Host = null;
            if (_panel != null) Destroy(_panel.gameObject);
            _panel = null;
            if (IglooPointer.Instance != null) IglooPointer.Instance.ModalRoot = null;
            if (notify) Closed?.Invoke(app);
        }

        public void Toast(string text, Color colour, float seconds = 6f)
        {
            if (_toast == null) return;
            _toast.gameObject.SetActive(true);
            _toast.SetAsLastSibling();
            _toastText.text = text;
            _toastBg.color = colour;
            _toastUntil = Time.unscaledTime + seconds;
        }

        internal void OnAppRebuilt(IglooApp app, RectTransform root)
        {
            if (_toast != null) _toast.SetAsLastSibling();
        }

        void OnAnyClick(IglooClickable clicked, Vector3 point)
        {
            if (Current == null || Current.NoClose || _panel == null) return;
            if (_openT < 0.25f) return; // ignore the click that opened it
            if (clicked == null || !clicked.transform.IsChildOf(_panel)) Close();
        }

        void Update()
        {
            if (_panel != null)
            {
                _openT += Time.unscaledDeltaTime;
                float k = Mathf.SmoothStep(0f, 1f, Mathf.Clamp01(_openT / 0.18f));
                _group.alpha = k;
                _panel.localScale = Vector3.one * Mathf.Lerp(0.96f, 1f, k);
                if (_toast != null && _toast.gameObject.activeSelf && Time.unscaledTime > _toastUntil) _toast.gameObject.SetActive(false);
            }
            float target = Current != null ? dimAmount : 0f;
            _dimLevel = Mathf.MoveTowards(_dimLevel, target, Time.unscaledDeltaTime * 3f);
            _dim.gameObject.SetActive(_dimLevel > 0.001f);
            if (_dim.gameObject.activeSelf)
            {
                var rig = IglooRig.Instance;
                if (rig != null) _dim.position = rig.EyePosition;
                foreach (var g in _dimGroups) g.alpha = _dimLevel;
            }
        }

        // A dark ring of UI quads round the eye (plus top and bottom) dims the room while a panel is open.
        void BuildDim()
        {
            _dim = new GameObject("Dim").transform;
            _dim.SetParent(transform, false);
            const int sides = 12;
            const float r = 2.0f;
            float side = 2f * r * Mathf.Tan(Mathf.PI / sides) + 0.05f;
            _dimGroups = new CanvasGroup[sides + 2];
            for (int i = 0; i < sides + 2; i++)
            {
                float w = side, h = 9f;
                var c = IglooUI.WorldCanvas(_dim, "Dim " + i, 100, 100, 1f, 940);
                c.localScale = Vector3.one * 0.01f;
                c.sizeDelta = new Vector2(w * 100, h * 100);
                if (i < sides)
                {
                    float b = i * 360f / sides;
                    c.localPosition = IglooMath.Place(b, r, 0f);
                    c.localRotation = Quaternion.Euler(0, b, 0);
                }
                else
                {
                    c.sizeDelta = new Vector2(700, 700);
                    c.localPosition = new Vector3(0, i == sides ? 3.5f : -3.5f, 0);
                    c.localRotation = Quaternion.Euler(i == sides ? -90 : 90, 0, 0);
                }
                var img = IglooUI.Fill(c, "Shade").gameObject.AddComponent<Image>();
                img.color = Color.black;
                img.raycastTarget = false;
                _dimGroups[i] = c.GetComponent<CanvasGroup>();
                _dimGroups[i].alpha = 0;
            }
            _dim.gameObject.SetActive(false);
        }
    }
}
