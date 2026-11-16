using IglooCore;
using TMPro;
using UnityEngine;
using static Igloo.Lockdown.Draw;

namespace Igloo.Lockdown
{
    /// <summary>Sam's locked PC: an on-screen keyboard (mouse only). Unlocks to a desktop with a sticky note: 2nd digit = 8.</summary>
    public sealed class LockScreenApp : IglooApp
    {
        static readonly string[] Osk = { "1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm" };
        static Texture2D _grad;

        readonly ILockdownHost _host;
        LockdownGame G => _host.Game;

        public LockScreenApp(ILockdownHost host) => _host = host;

        protected override void Build(RectTransform root)
        {
            const float w = Width, h = Height;
            if (_grad == null) _grad = Gradient("#0b2a5b", "#1b4f8a", "#1b4f8a", "#3a2b6b");
            GradientFill(root, 0, 0, w, h, _grad);
            IglooUI.Circle(root, w * 0.8f, h * 0.2f, 380, new Color(1, 1, 1, 0.05f));
            T(root, "Sam Patel's PC", 32, 40, 28, "#ffffffb0", false, -1, 600);
            if (G.Pc.Unlocked) { Desktop(root, w, h); return; }

            IglooUI.Circle(root, w / 2, 150, 80, H("#c7d6ea"));
            T(root, "SP", w / 2, 154, 60, "#1b4f8a", true, 0, 160);
            T(root, "Sam Patel", w / 2, 270, 44, "#ffffff", false, 0, 600);

            // Password box with dots, a blinking caret and a lockout countdown.
            var box = IglooUI.Box(root, w / 2 - 260, 310, 440, 74, new Color(1, 1, 1, 0.92f), 8, Color.white, 2);
            var boxText = T(root, "", w / 2 - 236, 349, 44, "#1f1f1f", true, -1, 400);
            IglooUI.LiveText(boxText, () =>
            {
                var pc = G.Pc;
                if (pc.Typed.Length > 0) return new string('•', pc.Typed.Length) + (Blink() ? "|" : "");
                return pc.LockedOut ? "<color=#6b6b6b><size=30>Locked</size></color>" : (Blink() ? "|" : "<color=#6b6b6b><size=30>Password</size></color>");
            });
            boxText.richText = true;
            IglooUI.LiveText(T(root, "", w / 2, 418, 28, "#ffd0d0", true, 0, 900), () =>
                G.Pc.LockedOut ? $"{G.Pc.Error} Try again in {Mathf.CeilToInt(G.Pc.LockoutLeft)}s" : G.Pc.Error);
            box.gameObject.AddComponent<IglooLive>().tick = _ => box.color = G.Pc.LockedOut ? new Color(1, 1, 1, 0.35f) : new Color(1, 1, 1, 0.92f);

            var go = ArrowBtn(root, w / 2 + 190, 310, 74, 74, 1, Submit, Style("#ffffff40", "#5aa0ff", "#ffffff", "#ffffff", 34, 8, "#ffffff", 2), "Sign in", 34);

            Btn(root, w / 2 - 260, 442, 520, 46, G.Pc.HintVisible ? LockdownData.PasswordHint : "Show password hint", () =>
            {
                G.Pc.HintVisible = !G.Pc.HintVisible;
                _host.Sfx.Play(_host.Sfx.click);
                Changed();
            }, G.Pc.HintVisible ? Style("#00000000", "#ffffff18", "#ffe7a3", "#ffe7a3", 30, 8) : Style("#00000000", "#ffffff18", "#c7d6ea", "#ffffff", 28, 8));

            // On-screen keyboard
            for (int r = 0; r < Osk.Length; r++)
            {
                string row = Osk[r];
                const float kw = 100, gap = 10;
                int extra = r >= 2 ? 1 : 0;
                float rowW = row.Length * (kw + gap) + extra * (200 + gap) - gap;
                float x0 = (w - rowW) / 2, y0 = 530 + r * 104;
                foreach (char c in row)
                {
                    char ch = c;
                    Btn(root, x0, y0, kw, 92, char.ToUpperInvariant(c).ToString(), () => Type(ch),
                        Style("#ffffffe0", "#ffe7a3", "#111111", "#111111", 38, 10));
                    x0 += kw + gap;
                }
                if (r == 2) Btn(root, x0, y0, 200, 92, "Enter", Submit, Style("#5aa0ff", "#7db6ff", "#ffffff", "#ffffff", 32));
                if (r == 3) Btn(root, x0, y0, 200, 92, "Delete", Backspace, Style("#ffffffb0", "#ffffff", "#111111", "#111111", 32));
            }
            T(root, "Click the keys to type", w / 2, h - 34, 24, "#ffffffa0", false, 0, 800);
        }

        bool Blink() => !G.Pc.LockedOut && Mathf.FloorToInt(Time.unscaledTime * 2) % 2 == 0;

        void Type(char c)
        {
            if (G.Pc.LockedOut) return;
            G.Pc.Type(c);
            _host.Sfx.Play(_host.Sfx.key);
        }

        void Backspace()
        {
            G.Pc.Backspace();
            _host.Sfx.Play(_host.Sfx.key);
        }

        void Submit()
        {
            var r = G.Pc.Submit();
            if (r == LockdownGame.PasswordState.Result.Unlocked) { _host.Sfx.Play(_host.Sfx.good); Changed(); }
            else if (r == LockdownGame.PasswordState.Result.Wrong || r == LockdownGame.PasswordState.Result.LockedOut) _host.Sfx.Play(_host.Sfx.error);
        }

        void Desktop(Transform root, float w, float h)
        {
            string[] icons = { "Recycle Bin", "Documents", "Holiday pics", "Payroll 2024" };
            string[] cols = { "#c7d6ea", "#ffd66b", "#9fe0a8", "#e8eef7" };
            for (int i = 0; i < icons.Length; i++)
            {
                Rr(root, 60, 110 + i * 150, 84, 70, 8, cols[i]);
                T(root, icons[i], 102, 205 + i * 150, 22, "#ffffff", false, 0, 160);
            }
            Rect(root, 0, h - 64, w, 64, new Color(15 / 255f, 20 / 255f, 30 / 255f, 0.9f));
            Rr(root, w / 2 - 28, h - 54, 44, 44, 6, "#5aa0ff");
            IglooUI.LiveText(T(root, "", w - 30, h - 32, 24, "#ffffff", false, 1, 200), () => System.DateTime.Now.ToString("HH:mm"));

            const float nx = 560, ny = 120, nw = 680, nh = 640;
            Rr(root, nx, ny, nw, nh, 6, "#fff7b1");
            Rect(root, nx, ny, nw, 56, "#fbe36a");
            T(root, "Sticky Notes", nx + 24, ny + 29, 26, "#5c4b00", true, -1, 400);
            string[] lines = { "Things to remember:", "- Biscuit to the vet, Thurs 4pm", "- Change my password", "- Server room door code:" };
            for (int i = 0; i < lines.Length; i++) T(root, lines[i], nx + 40, ny + 110 + i * 64, 38, "#2a2a2a", false, -1, nw - 80, IglooUI.HandFont);
            T(root, $"2nd digit  =  {LockdownData.Code[1]}", nx + 110, ny + 400, 64, "#c3262c", true, -1, nw - 150, IglooUI.HandFont);
            T(root, "(don't tell Alex!)", nx + 110, ny + 480, 34, "#2a2a2a", false, -1, nw - 150, IglooUI.HandFont);

            var welcome = IglooUI.Rect(root, "Welcome", w - 600, 100, 560, 110);
            IglooUI.Box(welcome, 0, 0, 560, 110, new Color(20 / 255f, 24 / 255f, 32 / 255f, 0.92f), 10);
            T(welcome, "Welcome back, Sam", 30, 38, 30, "#ffffff", true, -1, 500);
            T(welcome, "Never base passwords on personal facts!", 30, 78, 24, "#c7d6ea", false, -1, 500);
            welcome.gameObject.AddComponent<IglooLive>().tick = t =>
            {
                if (G.Clock - G.Pc.UnlockedAt > 6f) t.gameObject.SetActive(false);
            };
        }
    }
}
