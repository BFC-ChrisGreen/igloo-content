using IglooCore;
using TMPro;
using UnityEngine;
using static Igloo.Lockdown.Draw;

namespace Igloo.Lockdown
{
    /// <summary>Start screen: title, B&FC logo top-left, the pitch, how to play, START.</summary>
    public sealed class IntroApp : IglooApp
    {
        readonly ILockdownHost _host;
        readonly System.Action _start;
        public IntroApp(ILockdownHost host, System.Action start) { _host = host; _start = start; }
        public override bool NoClose => true;

        protected override void Build(RectTransform root)
        {
            const float w = Width, h = Height;
            Rect(root, 0, 0, w, h, "#0b0d10");
            Rect(root, 0, 0, w, 12, "#c3262c");
            if (_host.Assets.logo != null) IglooUI.Picture(root, 40, 30, 200, 176, _host.Assets.logo);
            T(root, "LOCKDOWN", w / 2, 110, 110, "#ff4040", true, 0, 900);
            T(root, "Northgate Tech  ·  IT office  ·  09:14", w / 2, 195, 30, "#9aa4ae", false, 0, 900);
            Wrap(root, "Ransomware is spreading through the company network. The kill switch is in the server room, but the door is locked and the IT team are out.\nCrack the 3-digit door code, get into the server room and cut the infected machine off the network before every file is encrypted.",
                w / 2, 270, 1300, 31, 44, "#e8ecf0", false, 0, 5);
            Rr(root, 200, 500, 1200, 230, 14, "#161a20");
            Wrap(root, "Point and click on anything that looks useful.\nStart with the voicemail on the desk phone (on Alex's desk, beside the cipher wheel).\nThe same phone has hints if you get stuck. Keep an eye out for anything left lying around, and keep your ears open.",
                w / 2, 555, 1100, 29, 50, "#c9d2db", false, 0, 4);
            Btn(root, w / 2 - 210, 780, 420, 110, $"START  ({Fmt(_host.Game.Total)})", () => _start(),
                Style("#1e7a3a", "#27a04c", "#ffffff", "#ffffff", 46, 16), "Start the game");
            T(root, "Facilitator menu: click the wall clock (above the TV)", w - 40, h - 54, 22, "#7a8590", false, 1, 1100);
        }
    }

    public sealed class WinApp : IglooApp
    {
        readonly ILockdownHost _host;
        public WinApp(ILockdownHost host) => _host = host;
        public override bool NoClose => true;

        protected override void Build(RectTransform root)
        {
            var g = _host.Game;
            const float w = Width, h = Height;
            Rect(root, 0, 0, w, h, "#07140b");
            Rect(root, 0, 0, w, 12, "#2bd95a");
            T(root, "RANSOMWARE STOPPED", w / 2, 105, 88, "#4dff7f", true, 0, 1400);
            T(root, $"{LockdownData.Infected} isolated with {Fmt(g.Left)} to spare", w / 2, 185, 36, "#d6ffe0", false, 0, 1400);
            var stats = new[]
            {
                ("Time taken", Fmt(g.Elapsed)), ("Hints used", g.HintsUsed.Count.ToString()),
                ("Penalties", g.Penalties > 0 ? $"{g.Penalties}s" : "none"),
                ("USB stick", g.Usb == UsbChoice.Handed ? "handed in" : g.Usb == UsbChoice.Plugged ? "plugged in!" : "not found"),
            };
            for (int i = 0; i < stats.Length; i++)
            {
                float cx = 230 + i * 380;
                Rr(root, cx - 170, 240, 340, 140, 14, "#0f2416");
                T(root, stats[i].Item1, cx, 282, 26, "#8fd6a2", false, 0, 320);
                T(root, stats[i].Item2, cx, 340, 44, "#ffffff", true, 0, 320);
            }
            T(root, "What you practised", 120, 440, 34, "#4dff7f", true, -1, 800);
            var list = IglooUI.Text(root, 120, 470, 1360, 380, "", 27, H("#e8f5ec"), FontStyles.Normal, TextAlignmentOptions.TopLeft, null, true, LineSpacing(27, 36));
            list.paragraphSpacing = 12;
            list.text = string.Join("\n", System.Array.ConvertAll(LockdownData.Practised, p => "•  " + p));
            Btn(root, w / 2 - 180, h - 120, 360, 90, "Play again", _host.Restart, Style("#4dff7f", "#ffffff", "#000000", "#000000", 34, 14));
        }
    }

    public sealed class LoseApp : IglooApp
    {
        readonly ILockdownHost _host;
        public LoseApp(ILockdownHost host) => _host = host;
        public override bool NoClose => true;

        protected override void Build(RectTransform root)
        {
            var g = _host.Game;
            const float w = Width, h = Height;
            Rect(root, 0, 0, w, h, "#140707");
            Rect(root, 0, 0, w, 12, "#c3262c");
            T(root, "TOO LATE", w / 2, 130, 120, "#ff4040", true, 0, 1400);
            T(root, "The ransomware encrypted every file on the network.", w / 2, 240, 38, "#ffd6d6", false, 0, 1400);
            var got = new[] { ("Phishing", g.InboxSolved), ("Sam's password", g.PcSolved), ("Door opened", g.DoorOpen), ("Machine isolated", g.KillSolved) };
            for (int i = 0; i < got.Length; i++)
            {
                float cx = 230 + i * 380;
                Rr(root, cx - 170, 310, 340, 120, 14, got[i].Item2 ? "#0f2416" : "#2a0f0f");
                T(root, got[i].Item1, cx, 350, 28, "#ffffff", true, 0, 320);
                T(root, got[i].Item2 ? "Done" : "Not done", cx, 395, 26, got[i].Item2 ? "#4dff7f" : "#ff8080", true, 0, 320);
            }
            T(root, "The answers", 200, 480, 30, "#ffc040", true, -1, 600);
            var ans = IglooUI.Text(root, 200, 505, 1200, 250, "", 24, H("#e8d0d0"), FontStyles.Normal, TextAlignmentOptions.TopLeft, null, true, LineSpacing(24, 34));
            ans.richText = true;
            ans.text = string.Join("\n", System.Array.ConvertAll(LockdownData.Answers, a => $"<b>{a[0]}:</b> {a[1]}"));
            Wrap(root, "In a real attack every minute counts. That's why organisations practise their incident response — so have another go!",
                w / 2, 790, 1200, 28, 40, "#e8d0d0", false, 0, 2);
            Btn(root, w / 2 - 180, h - 120, 360, 90, "Play again", _host.Restart, Style("#ff8080", "#ffffff", "#000000", "#000000", 34, 14));
        }
    }

    /// <summary>What every screen in the room shows once the files are encrypted.</summary>
    public static class RansomScreen
    {
        public static void Build(Transform root, float w, float h)
        {
            Rect(root, 0, 0, w, h, "#5a0000");
            T(root, "YOUR FILES ARE ENCRYPTED", w / 2, h * 0.3f, h * 0.09f, "#ffffff", true, 0, w * 0.95f);
            T(root, "Pay 5 BTC to recover them", w / 2, h * 0.45f, h * 0.06f, "#ffd0d0", false, 0, w * 0.95f);
            var bang = T(root, "!!", w / 2, h * 0.7f, h * 0.22f, "#ffb020", true, 0, w * 0.5f);
            bang.gameObject.AddComponent<IglooLive>().tick = _ => bang.alpha = Mathf.Repeat(Time.time, 1f) < 0.5f ? 1f : 0.3f;
        }
    }
}
