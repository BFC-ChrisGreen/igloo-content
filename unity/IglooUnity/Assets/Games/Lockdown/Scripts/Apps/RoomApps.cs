using System;
using System.Linq;
using IglooCore;
using TMPro;
using UnityEngine;
using static Igloo.Lockdown.Draw;

namespace Igloo.Lockdown
{
    /// <summary>A picture to look at closely (whiteboard, photo, certificate, notice board, printout), with optional side text.</summary>
    public sealed class PictureApp : IglooApp
    {
        readonly string _title, _sub;
        readonly Func<Texture> _tex;
        readonly float _maxW, _maxH;
        readonly Action<Transform> _extra;

        public PictureApp(string title, string sub, Func<Texture> tex, float maxW = 1520, float maxH = 900, Action<Transform> extra = null)
        {
            _title = title; _sub = sub; _tex = tex; _maxW = maxW; _maxH = maxH; _extra = extra;
        }

        protected override void Build(RectTransform root)
        {
            Rect(root, 0, 0, Width, Height, "#15181d");
            TitleBar(root, _title, "#1f2328", "#ffffff", _sub);
            var tex = _tex();
            if (tex != null)
            {
                float k = Mathf.Min(_maxW / tex.width, _maxH / tex.height), dw = tex.width * k, dh = tex.height * k;
                float x = _extra != null ? 60 : (Width - dw) / 2;
                IglooUI.Picture(root, x, 72 + (Height - 72 - dh) / 2, dw, dh, tex, false);
            }
            _extra?.Invoke(root);
        }
    }

    /// <summary>Rolling news on the wall TV: used in the room and in the close-up.</summary>
    public static class TvNews
    {
        public static void Build(Transform parent, float x, float y, float w, float h)
        {
            var root = IglooUI.Rect(parent, "News", x, y, w, h);
            var grad = Gradient("#0b1a3a", "#1b2f6a", "#0b1a3a", "#1b2f6a");
            GradientFill(root, 0, 0, w, h, grad);
            // Pulsing rings behind a padlock: the "cyber attack" graphic.
            var rings = IglooUI.Rect(root, "Rings", 0, 0, w, h);
            for (int i = 0; i < 6; i++)
            {
                float r = h * (0.12f + i * 0.09f);
                IglooUI.Circle(rings, w * 0.75f, h * 0.4f, r, new Color(120 / 255f, 170 / 255f, 1f, 0.07f));
            }
            rings.gameObject.AddComponent<IglooLive>().tick = t => t.localScale = Vector3.one * (1f + 0.03f * Mathf.Sin(Time.time * 2f));
            Rr(root, w * 0.66f, h * 0.22f, w * 0.18f, h * 0.3f, h * 0.03f, "#ffb020");
            IglooUI.Circle(root, w * 0.75f, h * 0.34f, w * 0.018f, H("#0b1a3a"));
            var shackle = IglooUI.Box(root, w * 0.75f - w * 0.06f, h * 0.08f, w * 0.12f, h * 0.2f, Color.clear, w * 0.06f, H("#ffb020"), w * 0.025f);
            shackle.transform.SetSiblingIndex(shackle.transform.GetSiblingIndex() - 2);
            Rect(root, 0, h * 0.62f, w * 0.24f, h * 0.1f, "#c3262c");
            T(root, "BREAKING", w * 0.12f, h * 0.672f, h * 0.07f, "#ffffff", true, 0, w * 0.23f);
            Rect(root, 0, h * 0.72f, w, h * 0.13f, new Color(1, 1, 1, 0.95f));
            T(root, LockdownData.TvHeadline, w * 0.03f, h * 0.787f, h * 0.075f, "#111111", true, -1, w * 0.95f);
            Rect(root, 0, h * 0.86f, w, h * 0.14f, "#c3262c");
            // Ticker: scrolls inside a mask.
            var mask = IglooUI.Rect(root, "Ticker", 0, h * 0.86f, w, h * 0.14f);
            mask.gameObject.AddComponent<UnityEngine.UI.RectMask2D>();
            var ticker = IglooUI.Text(mask, 0, 0, w * 12, h * 0.14f, LockdownData.TvTicker + LockdownData.TvTicker, h * 0.07f, Color.white, FontStyles.Bold,
                TextAlignmentOptions.MidlineLeft, null, false);
            ticker.enableAutoSizing = false;
            ticker.fontSize = h * 0.07f;
            float speed = h * 0.25f;
            float one = 0; // width of one copy of the ticker text, measured once
            ticker.gameObject.AddComponent<IglooLive>().tick = t =>
            {
                if (one <= 0) one = ticker.GetPreferredValues(LockdownData.TvTicker).x;
                if (one <= 0) return;
                ((RectTransform)t).anchoredPosition = new Vector2(-(Time.time * speed % one), -0f);
            };
            T(root, "NEWS 24", w * 0.04f, h * 0.1f, h * 0.08f, "#ffffff", true, -1, w * 0.4f);
            T(root, "LIVE", w * 0.96f, h * 0.1f, h * 0.06f, "#ff5050", true, 1, w * 0.3f);
            var dot = IglooUI.Circle(root, w * 0.96f - h * 0.17f, h * 0.1f, h * 0.022f, H("#ff5050"));
            dot.gameObject.AddComponent<IglooLive>().tick = _ => dot.color = new Color(1f, 0.31f, 0.31f, 0.4f + 0.6f * Mathf.Abs(Mathf.Sin(Time.time * 3f)));
        }
    }

    public sealed class TvApp : IglooApp
    {
        protected override void Build(RectTransform root)
        {
            Rect(root, 0, 0, Width, Height, "#15181d");
            TitleBar(root, "TV", "#1f2328", "#ffffff", "News 24, live");
            TvNews.Build(root, 60, 110, 760, 428);
            T(root, LockdownData.TvHeadline, 880, 150, 40, "#ffffff", true, -1, 680);
            Wrap(root, LockdownData.TvStory, 880, 220, 660, 27, 38, "#d6dde6", false, -1, 18);
        }
    }

    /// <summary>The USB stick on the windowsill: plug it in (−60 s) or hand it in (+30 s).</summary>
    public sealed class UsbApp : IglooApp
    {
        readonly ILockdownHost _host;
        public UsbApp(ILockdownHost host) => _host = host;

        protected override void Build(RectTransform root)
        {
            var g = _host.Game;
            Rect(root, 0, 0, Width, Height, "#15181d");
            TitleBar(root, "USB stick", "#1f2328", "#ffffff", "left on the windowsill");
            // The stick
            Rr(root, 120, 240, 500, 140, 24, "#1d4fb8");
            Rr(root, 620, 270, 120, 80, 6, "#c9ced4");
            Rect(root, 650, 290, 26, 16, "#7c838a");
            Rect(root, 690, 290, 26, 16, "#7c838a");
            if (_host.Assets.usbLabel != null) IglooUI.Picture(root, 170, 260, 400, 100, _host.Assets.usbLabel, false);

            if (g.Usb == UsbChoice.None)
            {
                Wrap(root, "Someone has left a USB stick on the windowsill, labelled \"PAYROLL 2024 — CONFIDENTIAL\". It might show who it belongs to... What do you do?",
                    860, 170, 680, 32, 46, "#e8ecf0", false, -1, 6);
                Btn(root, 860, 480, 680, 110, "Plug it into Sam's PC to have a look", () => Choose(UsbChoice.Plugged), ButtonStyle.Dark.With(size: 30));
                Btn(root, 860, 620, 680, 110, "Hand it in to IT Security, unopened", () => Choose(UsbChoice.Handed), ButtonStyle.Dark.With(size: 30));
            }
            else if (g.Usb == UsbChoice.Plugged)
            {
                T(root, "BAITING ATTACK!", 860, 200, 54, "#ff5a5a", true, -1, 680);
                Wrap(root, "The stick ran a hidden program as soon as it was plugged in, and the malware spread even faster. −60 seconds.\n\nAttackers leave infected USB sticks lying around with tempting labels. Never plug in a stick you found — hand it to IT.",
                    860, 280, 680, 30, 44, "#e8ecf0", false, -1, 12);
            }
            else
            {
                T(root, "GOOD CALL  (+30 seconds)", 860, 200, 50, "#4dff7f", true, -1, 680);
                Wrap(root, "IT Security checked it safely: it was loaded with malware. This is called a baiting attack.\n\nNever plug in a USB stick you found, however tempting the label.",
                    860, 280, 680, 30, 44, "#e8ecf0", false, -1, 12);
            }
        }

        void Choose(UsbChoice c)
        {
            if (!_host.Game.ChooseUsb(c)) return;
            _host.OnUsbChosen(c);
            Changed();
        }
    }

    /// <summary>Desk phone: voicemail (Alex's messages) and two-tier helpdesk hints.</summary>
    public sealed class PhoneApp : IglooApp
    {
        readonly ILockdownHost _host;
        string _tab = "voicemail";
        string _sel;

        public PhoneApp(ILockdownHost host) => _host = host;

        static readonly (string from, string time)[] Meta = { ("Alex Morgan (mobile)", "Today, 09:13"), ("Alex Morgan (mobile)", "Just now") };

        protected override void Build(RectTransform root)
        {
            var g = _host.Game;
            const float w = Width, h = Height;
            Rect(root, 0, 0, w, h, "#eef1f5");
            TitleBar(root, "Desk phone", "#1d2b55", "#ffffff", "ext. 4357 (HELP)");
            var msgs = _host.Messages;
            int fresh = msgs.Count(m => !_host.MessageHeard(m));
            var tabs = new[] { ("voicemail", fresh > 0 ? $"Voicemail ({fresh} new)" : "Voicemail"), ("hints", "Helpdesk hints") };
            for (int i = 0; i < tabs.Length; i++)
            {
                var (id, label) = tabs[i];
                bool on = _tab == id;
                Btn(root, 40 + i * 340, 92, 320, 64, label, () => { _tab = id; _host.Sfx.Play(_host.Sfx.click); Changed(); },
                    on ? Style("#1d2b55", "#1d2b55", "#ffffff", "#ffffff", 26) : Style("#dfe5ee", "#cfd8e6", "#1d2b55", "#1d2b55", 26));
            }

            if (_tab == "voicemail")
            {
                if (_sel == null || !msgs.Contains(_sel)) _sel = msgs.Count > 0 ? msgs[0] : null;
                for (int i = 0; i < msgs.Count; i++)
                {
                    string id = msgs[i];
                    var meta = id == "alex2" ? Meta[1] : Meta[0];
                    bool on = _sel == id;
                    float y = 180 + i * 150;
                    var card = Area(root, 40, y, 470, 134, () => { _sel = id; _host.Sfx.Play(_host.Sfx.click); Changed(); },
                        on ? "#1d2b55" : "#ffffff", on ? "#1d2b55" : "#e3e9f2", 14).transform;
                    T(card, meta.from, 26, 44, 28, on ? "#ffffff" : "#1d2b55", true, -1, 420);
                    T(card, meta.time, 26, 90, 24, on ? "#cfd8e6" : "#5b6470", false, -1, 300);
                    if (!_host.MessageHeard(id))
                    {
                        Rr(card, 360, 72, 90, 36, 18, "#c3262c");
                        T(card, "NEW", 405, 91, 20, "#ffffff", true, 0, 80);
                    }
                }
                if (_sel != null)
                {
                    var meta = _sel == "alex2" ? Meta[1] : Meta[0];
                    Rr(root, 540, 180, w - 580, 780, 14, "#ffffff", "#d0d6de", 2);
                    T(root, $"{meta.from}  ·  {meta.time}", 580, 230, 30, "#1d2b55", true, -1, 640);
                    string sel = _sel;
                    var play = Btn(root, w - 360, 200, 280, 64, "Play message", () =>
                    {
                        _host.Sfx.Play(_host.Sfx.click);
                        if (_host.IsPlayingMessage(sel)) _host.StopMessage(); else _host.PlayMessage(sel);
                        Changed();
                    }, Style("#1e7a3a", "#27a04c", "#ffffff", "#ffffff", 26));
                    bool wasPlaying = false;
                    play.gameObject.AddComponent<IglooLive>().tick = _ =>
                    {
                        bool playing = _host.IsPlayingMessage(sel);
                        if (playing == wasPlaying) return;
                        wasPlaying = playing;
                        play.SetLabel(playing ? "Stop" : "Play message");
                        play.SetStyle(playing ? Style("#a4262c", "#c3262c", "#ffffff", "#ffffff", 26) : Style("#1e7a3a", "#27a04c", "#ffffff", "#ffffff", 26));
                    };
                    Wrap(root, "\"" + LockdownData.VoiceText(_sel) + "\"", 580, 320, w - 660, 30, 44, "#2a2a2a", false, -1, 14);
                }
            }
            else
            {
                for (int i = 0; i < LockdownData.Hints.Length; i++)
                {
                    var hint = LockdownData.Hints[i];
                    float cx = 40 + (i % 3) * 513, cy = 176 + (i / 3) * 400, cw = 493, ch = 384;
                    Rr(root, cx, cy, cw, ch, 14, "#ffffff", "#d0d6de", 2);
                    T(root, hint.Name, cx + 24, cy + 38, 30, "#1d2b55", true, -1, cw - 170);
                    if (g.HintDone(hint.Id))
                    {
                        Rr(root, cx + cw - 130, cy + 18, 110, 40, 20, "#dff6dd");
                        T(root, "Done", cx + cw - 75, cy + 39, 22, "#107c10", true, 0, 100);
                    }
                    float y = cy + 74;
                    for (int k = 0; k < hint.Steps.Length; k++)
                    {
                        int step = k;
                        if (g.HintShown(hint.Id, k))
                        {
                            var t = Wrap(root, $"{k + 1}. {hint.Steps[k]}", cx + 24, y + 16, cw - 48, 23, 30, "#111418", false, -1, 5);
                            y += Measure(t, cw - 48) + 14;
                        }
                        else if (g.HintAvailable(hint.Id, k))
                        {
                            Btn(root, cx + 24, y, 220, 56, $"Show hint {k + 1}", () => { g.ShowHint(hint.Id, step); _host.Sfx.Play(_host.Sfx.click); Changed(); },
                                Style("#e8eef7", "#d0dcf0", "#1d2b55", "#1d2b55", 24));
                            y += 70;
                        }
                    }
                }
                T(root, $"Hints used: {g.HintsUsed.Count}", w - 40, h - 26, 22, "#5b6470", true, 1, 400);
            }
        }
    }

    /// <summary>Server room door keypad. Wrong code: −30 s.</summary>
    public sealed class KeypadApp : IglooApp
    {
        readonly ILockdownHost _host;
        public KeypadApp(ILockdownHost host) => _host = host;

        protected override void Build(RectTransform root)
        {
            var k = _host.Game.Keypad;
            Rect(root, 0, 0, Width, Height, "#7d838a");
            for (int i = 0; i < Height; i += 6) Rect(root, 0, i, Width, 2, new Color(1, 1, 1, ((i * 7919) % 13) / 300f));
            TitleBar(root, "Server room door", "#2a2e33", "#ffffff", "keypad");
            Rr(root, 120, 140, 600, 160, 16, "#0c1a10", "#2a2e33", 6);
            Func<Color> col = () => H(k.State == "ok" ? "#5dff8a" : k.State == "bad" ? "#ff4d4d" : "#9dffb0");
            IglooUI.LiveText(T(root, "", 420, 224, 96, "#9dffb0", true, 0, 560, IglooUI.MonoBoldFont),
                () => k.State == "bad" ? "DENIED" : k.State == "ok" ? "OPEN" : string.Join(" ", k.Entry.PadRight(3, '_').ToCharArray()), col);
            string[] keys = { "1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "OK" };
            for (int i = 0; i < keys.Length; i++)
            {
                string key = keys[i];
                float bx = 120 + (i % 3) * 210, by = 340 + (i / 3) * 150;
                var st = key == "OK" ? Style("#1e5b2e", "#2b8a44", "#ffffff", "#ffffff", 56, 10, "#1a1c1f")
                    : key == "C" ? Style("#5b1e1e", "#8a2b2b", "#ffffff", "#ffffff", 56, 10, "#1a1c1f")
                    : Style("#2d3136", "#454b52", "#ffffff", "#ffffff", 56, 10, "#1a1c1f");
                Btn(root, bx, by, 180, 128, key, () => Press(key), st);
            }
            Rr(root, 860, 140, 660, 400, 16, "#14161ad9");
            IglooUI.LiveText(T(root, "", 1190, 210, 38, "#9dffb0", true, 0, 620), () => k.Message, col);
            Wrap(root, "Click the digits, then OK.\nC clears your entry.\n\nEach wrong code takes 30 seconds off the clock.", 900, 290, 590, 28, 40, "#d9dde2", false, -1, 6);
            var led = IglooUI.Circle(root, 1460, 660, 24, H("#ff2222"));
            led.gameObject.AddComponent<IglooLive>().tick = _ => led.color = H(k.State == "ok" ? "#2bff6a" : "#ff2222");
            IglooUI.LiveText(T(root, "", 1420, 660, 30, "#ffffff", true, 1, 300), () => k.State == "ok" ? "Unlocked" : "Locked");
        }

        void Press(string key)
        {
            var r = _host.Game.Keypad.Press(key);
            if (r == LockdownGame.KeypadState.Result.Ignored) return;
            _host.Sfx.Play(r == LockdownGame.KeypadState.Result.Denied ? _host.Sfx.error : _host.Sfx.key);
        }
    }

    /// <summary>Attack monitor on the server rack: encryption progress (tied to the timer) and the firewall log.</summary>
    public sealed class RackApp : IglooApp
    {
        readonly ILockdownHost _host;
        int _sel = -1;
        public RackApp(ILockdownHost host) => _host = host;

        protected override void Build(RectTransform root)
        {
            var g = _host.Game;
            const float w = Width, h = Height;
            Rect(root, 0, 0, w, h, "#05080b");
            TitleBar(root, "Attack monitor", "#140b0b", "#ff8080", "server rack");
            T(root, "RANSOMWARE: encrypting the file server", 40, 112, 34, "#ff4d4d", true, -1, 1200, IglooUI.MonoBoldFont);
            Rr(root, 40, 138, w - 80, 44, 8, "#1a0d0d", "#ff4d4d", 2);
            var fill = Rr(root, 43, 141, 1, 38, 6, "#c3262c");
            fill.gameObject.AddComponent<IglooLive>().tick = t =>
                ((RectTransform)t).sizeDelta = new Vector2(Mathf.Max(1, (w - 86) * g.Encrypted), 38);
            IglooUI.LiveText(T(root, "", w / 2, 161, 24, "#ffffff", true, 0, w - 120, IglooUI.MonoBoldFont),
                () => $"{Mathf.FloorToInt(g.Encrypted * 100)}% encrypted  ·  {Fmt(g.Left)} until complete");

            T(root, "FIREWALL LOG", 40, 222, 28, "#3ad1ff", true, -1, 600, IglooUI.MonoBoldFont);
            float[] cols = { 40, 210, 420, 720, 840 };
            string[] heads = { "Time", "Source", "Destination", "Port", "Action" };
            for (int i = 0; i < heads.Length; i++) T(root, heads[i], cols[i], 262, 24, "#7fb8c9", true, -1, 200, IglooUI.MonoBoldFont);
            for (int k = 0; k < LockdownData.Log.Length; k++)
            {
                var r = LockdownData.Log[k];
                float y = 300 + k * 47;
                int row = k;
                bool sel = _sel == k;
                var area = Area(root, 30, y - 22, 960, 46, () => { _sel = _sel == row ? -1 : row; _host.Sfx.Play(_host.Sfx.click); Changed(); },
                    sel ? "#ffb02040" : "#00000000", sel ? "#ffb02055" : "#ffffff10", 0, "Highlight this row").transform;
                for (int i = 0; i < r.Length; i++)
                    T(area, r[i], cols[i] - 30, 23, 24, i == 4 ? (r[i] == "BLOCK" ? "#ff6b6b" : "#7dffa6") : "#d6e4ea", false, -1, 300, IglooUI.MonoFont);
            }
            Rr(root, 1030, 210, 530, 720, 14, "#0d1418", "#3ad1ff", 2);
            Wrap(root, "MISSION\n\nGet into the server room and use the kill switch to cut the INFECTED machine off the network.\n\nInfected computers \"phone home\" to the attacker's server again and again. Which internal (10.0.4.x) address keeps doing that?\n\nThen work out which machine has that address.",
                1060, 260, 470, 25, 35, "#bfefff", false, -1, 18);
            T(root, "Click a row to highlight it", 40, h - 30, 22, "#5f7a85", false, -1, 600);
        }
    }

    /// <summary>Kill switch console inside the server room: isolate the right machine to win. Wrong machine: −60 s.</summary>
    public sealed class KillApp : IglooApp
    {
        readonly ILockdownHost _host;
        public KillApp(ILockdownHost host) => _host = host;

        protected override void Build(RectTransform root)
        {
            var kill = _host.Game.Kill;
            Rect(root, 0, 0, Width, Height, "#040a07");
            TitleBar(root, "Kill switch", "#0b1f14", "#9dffb0", "network isolation console");
            T(root, "ISOLATE THE INFECTED MACHINE", 60, 130, 46, "#9dffb0", true, -1, 1480, IglooUI.MonoBoldFont);
            Wrap(root, "Cutting the right machine off the network stops the ransomware. Isolating the wrong one costs 60 seconds.", 60, 190, 1480, 28, 38, "#bfe8cc", false, -1, 2);
            for (int i = 0; i < LockdownData.Assets.Length; i++)
            {
                string name = LockdownData.Assets[i][0];
                float cx = 60 + (i % 2) * 750, cy = 260 + (i / 2) * 150, cw = 720, ch = 130;
                bool wrong = kill.Wrong.Contains(name), right = kill.Done && name == LockdownData.Infected;
                Rr(root, cx, cy, cw, ch, 12, right ? "#0f3a1e" : wrong ? "#1a1a1a" : "#0c1a12", right ? "#4dff7f" : "#1f4a2e", 2);
                IglooUI.Circle(root, cx + 40, cy + 65, 14, H(right ? "#4dff7f" : wrong ? "#666666" : "#2bff6a"));
                T(root, name, cx + 76, cy + 50, 36, wrong ? "#777777" : "#e8fff0", true, -1, 420, IglooUI.MonoBoldFont);
                T(root, right ? "ISOLATED — infection stopped" : wrong ? "isolated — was not infected" : "online", cx + 76, cy + 95, 24,
                    right ? "#4dff7f" : wrong ? "#888888" : "#7fbf95", false, -1, 420);
                if (!wrong && !kill.Done)
                    Btn(root, cx + cw - 230, cy + 30, 200, 70, "ISOLATE", () => Isolate(name), Style("#5b1e1e", "#8a2b2b", "#ffffff", "#ffffff", 28), $"Isolate {name}");
            }
        }

        void Isolate(string name)
        {
            var r = _host.Game.Kill.Isolate(name);
            if (r == LockdownGame.KillState.Result.Isolated) _host.Sfx.Play(_host.Sfx.good);
            else if (r == LockdownGame.KillState.Result.Wrong)
            {
                _host.Sfx.Play(_host.Sfx.error);
                Say($"{name} wasn't infected. The ransomware is still spreading. −60 seconds.", H("#a4262c"));
            }
            Changed();
        }
    }
}
