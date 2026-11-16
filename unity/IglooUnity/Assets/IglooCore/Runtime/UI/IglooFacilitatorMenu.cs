using TMPro;
using UnityEngine;

namespace IglooCore
{
    /// <summary>What a game gives the facilitator menu.</summary>
    public interface IFacilitatorHooks
    {
        void Pause();          // toggles pause
        bool IsPaused { get; }
        void AddTime();        // usually +5 minutes
        void Skip();           // solve the current step
        string SkipLabel { get; } // e.g. "Skip: phishing" (null = nothing to skip)
        void Restart();
        string Answers();
        string Progress();
        string Status();       // e.g. "Time left 12:34"
    }

    /// <summary>
    /// The facilitator menu, shared by every game. Open it from an in-scene object (a clock, a small console button),
    /// never from Escape or F-keys. Restart and Show answers need two clicks.
    /// </summary>
    public sealed class IglooFacilitatorMenu : IglooApp
    {
        readonly IFacilitatorHooks _hooks;
        string _confirm;
        bool _answers;

        public IglooFacilitatorMenu(IFacilitatorHooks hooks) => _hooks = hooks;

        public override void OnClose()
        {
            _confirm = null;
        }

        protected override void Build(RectTransform root)
        {
            var bg = IglooUI.Hex("#101418");
            IglooUI.Box(root, 0, 0, Width, Height, bg);
            TitleBar(root, "Facilitator menu", "#1f2328", "#ffc040", "for the person running the session");
            IglooUI.LiveText(IglooUI.Label(root, "", 60, 130, 36, Color.white, FontStyles.Bold, -1, 720),
                () => _hooks.Status() + (_hooks.IsPaused ? "  (PAUSED)" : ""));

            var dark = ButtonStyle.Dark.With(size: 26);
            void B(int i, string label, System.Action fn, ButtonStyle? st = null) =>
                IglooUI.Button(root, 60 + (i % 2) * 380, 180 + (i / 2) * 116, 350, 96, label, () => { fn(); Changed(); }, st ?? dark);

            B(0, _hooks.IsPaused ? "Resume timer" : "Pause timer", _hooks.Pause);
            B(1, "Add 5 minutes", _hooks.AddTime);
            var audio = IglooAudio.Instance;
            B(2, audio != null && audio.Muted ? "Sound: OFF" : "Sound: ON", () => audio?.ToggleMute());
            bool rs = _confirm == "restart";
            B(3, rs ? "Click again to restart" : "Restart game", () =>
            {
                if (rs) { _confirm = null; _hooks.Restart(); }
                else _confirm = "restart";
            }, rs ? ButtonStyle.Solid("#8a2b2b", "#a83333", "#ffffff", 26) : dark);
            bool ac = _confirm == "answers";
            B(4, _answers ? "Hide answers" : ac ? "Click again to show" : "Show answers", () =>
            {
                if (_answers) _answers = false;
                else if (ac) { _answers = true; _confirm = null; }
                else _confirm = "answers";
            }, ac ? ButtonStyle.Solid("#8a5a00", "#a87000", "#ffffff", 26) : dark);
            string skip = _hooks.SkipLabel;
            bool sc = _confirm == "skip";
            B(5, skip == null ? "Nothing to skip" : sc ? "Click again to skip" : skip, () =>
            {
                if (skip == null) return;
                if (sc) { _confirm = null; _hooks.Skip(); }
                else _confirm = "skip";
            }, sc ? ButtonStyle.Solid("#8a5a00", "#a87000", "#ffffff", 26) : dark);

            // Sound
            IglooUI.Label(root, "Sound", 60, 548, 30, IglooUI.Hex("#ffc040"), FontStyles.Bold, -1, 200);
            if (audio != null)
            {
                IglooUI.LiveText(IglooUI.Label(root, "", 170, 549, 22, IglooUI.Hex("#9fb0bf"), FontStyles.Normal, -1, 600),
                    () => $"{IglooAudio.LayoutName(audio.ActiveLayout)} output · {AudioSettings.driverCapabilities} reported · turned {(audio.turn > 0 ? "+" : "")}{audio.turn:0}°");
                var small = ButtonStyle.Dark.With(size: 24);
                void S(int i, string label, System.Action fn, bool live = false)
                {
                    var b = IglooUI.Button(root, 60 + (i % 2) * 380, 580 + (i / 2) * 96, 350, 84, label, () => { fn(); Changed(); }, small);
                    if (live) IglooUI.LiveText(b.label, () => audio.TestStatus ?? label);
                }
                S(0, $"Speakers: {(audio.layout == SpeakerLayout.Auto ? "Auto (" + IglooAudio.LayoutName(audio.ActiveLayout) + ")" : IglooAudio.LayoutName(audio.layout))}", audio.CycleLayout);
                S(1, "Speaker test", audio.SpeakerTest, true);
                S(2, "Turn sound 15° left", () => { audio.Turn(-15); audio.FrontPing(); });
                S(3, "Turn sound 15° right", () => { audio.Turn(15); audio.FrontPing(); });
                S(4, "Direction test", audio.DirectionTest);
                S(5, $"Music: {Pct(audio.Level(IglooBus.Music))}", () => audio.CycleLevel(IglooBus.Music));
                S(6, $"Room sounds: {Pct(audio.Level(IglooBus.Ambience))}", () => audio.CycleLevel(IglooBus.Ambience));
                S(7, $"Effects and voices: {Pct(audio.Level(IglooBus.Effects))}", () =>
                {
                    audio.CycleLevel(IglooBus.Effects);
                    audio.levels[(int)IglooBus.Voice] = audio.levels[(int)IglooBus.Effects];
                });
            }

            // Right column: answers or progress
            IglooUI.Box(root, 820, 110, 740, 840, IglooUI.Hex("#161b21"), 14);
            if (IglooScenes.CanGoBackToLauncher)
            {
                bool lc = _confirm == "launcher";
                IglooUI.Button(root, 840, 860, 320, 70, lc ? "Click again to leave" : "Back to launcher", () =>
                {
                    if (lc) IglooScenes.BackToLauncher();
                    else { _confirm = "launcher"; Changed(); }
                }, lc ? ButtonStyle.Solid("#8a2b2b", "#a83333", "#ffffff", 22) : ButtonStyle.Dark.With(size: 22));
            }
            var reticle = Object.FindAnyObjectByType<IglooReticle>();
            if (reticle != null)
                IglooUI.Button(root, 1180, 860, 360, 70, reticle.showReticle ? "Pointer ring: ON" : "Pointer ring: OFF",
                    () => { reticle.showReticle = !reticle.showReticle; Changed(); }, ButtonStyle.Dark.With(size: 22));
            if (_answers)
                IglooUI.Text(root, 850, 140, 680, 700, _hooks.Answers(), 26, IglooUI.Hex("#e8ecf0"), FontStyles.Normal, TextAlignmentOptions.TopLeft, null, true, 8).richText = true;
            else
                IglooUI.LiveText(IglooUI.Text(root, 850, 140, 680, 700, "", 30, IglooUI.Hex("#c9d2db"), FontStyles.Normal, TextAlignmentOptions.TopLeft, null, true, 12),
                    _hooks.Progress);
        }

        static string Pct(float level) => Mathf.RoundToInt(level * 100) + "%";
    }
}
