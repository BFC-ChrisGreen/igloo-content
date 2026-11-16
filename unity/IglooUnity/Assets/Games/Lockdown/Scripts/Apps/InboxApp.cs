using System.Linq;
using IglooCore;
using TMPro;
using UnityEngine;
using static Igloo.Lockdown.Draw;

namespace Igloo.Lockdown
{
    /// <summary>Alex's inbox: report the two phishing emails to get digit 1. Pointing at a link shows its real address.</summary>
    public sealed class InboxApp : IglooApp
    {
        readonly ILockdownHost _host;
        LockdownGame G => _host.Game;
        LockdownData.Email _sel;

        public InboxApp(ILockdownHost host) => _host = host;

        public override void OnOpen() { }

        protected override void Build(RectTransform root)
        {
            const float w = Width, h = Height;
            Rect(root, 0, 0, w, h, "#ffffff");
            TitleBar(root, "Mail", "#0f6cbd", "#ffffff", "Alex Morgan's inbox");
            Rect(root, 0, 72, 300, h - 72, "#f3f2f1");
            int unread = G.Inbox.Unread;
            Rr(root, 12, 92, 276, 60, 8, "#dbe9f8");
            T(root, "Inbox", 34, 123, 30, "#0f6cbd", true, -1, 200);
            if (unread > 0) T(root, unread.ToString(), 266, 123, 28, "#0f6cbd", true, 1, 80);
            string[] folders = { "Sent items", "Deleted items", "Junk email" };
            for (int i = 0; i < folders.Length; i++) T(root, folders[i], 34, 200 + i * 62, 28, "#3b3a39", false, -1, 250);

            // Security banner
            Rect(root, 300, 72, w - 300, 100, "#fff4ce");
            Rect(root, 300, 72, 8, 100, "#e0a400");
            IglooUI.Circle(root, 344, 122, 22, H("#e0a400"));
            T(root, "!", 344, 122, 30, "#fff4ce", true, 0, 40);
            Wrap(root, "IT Security: phishing emails got past our filter this morning. Open each email and REPORT every fake one. Don't report genuine emails.",
                386, 104, w - 440, 27, 34, "#3b2f00", false, -1, 2);

            if (_sel == null) List(root, w);
            else Mail(root, w, h, _sel);
        }

        void List(Transform root, float w)
        {
            var emails = G.Inbox.Emails;
            for (int i = 0; i < emails.Count && i < 6; i++)
            {
                var e = emails[i];
                bool read = G.Inbox.Read.Contains(e);
                float y = 172 + i * 128;
                var row = Area(root, 300, y, w - 300, 128, () =>
                {
                    _sel = e;
                    G.Inbox.Open(e);
                    _host.Sfx.Play(_host.Sfx.click);
                    Changed();
                }, "#ffffff", "#f3f2f1", 0, e.Subject).transform;
                if (!read) Rect(row, 0, 0, 6, 128, "#0f6cbd");
                Rect(row, 0, 127, w - 300, 1, "#e1dfdd");
                T(row, e.Name, 36, 32, 31, "#201f1e", !read, -1, 900);
                T(row, e.Time, w - 340, 32, 26, read ? "#605e5c" : "#0f6cbd", false, 1, 200);
                T(row, e.Subject, 36, 70, 28, read ? "#323130" : "#0f6cbd", !read, -1, 1200);
                string preview = string.Join(" ", e.Body.Split('\n').Skip(1));
                if (preview.Length > 95) preview = preview.Substring(0, 95) + "…";
                T(row, preview, 36, 104, 23, "#605e5c", false, -1, 1220);
                if (G.Inbox.Reported.Contains(e))
                {
                    Rr(row, w - 510, 54, 170, 40, 20, "#fde7e9");
                    T(row, "Reported", w - 425, 75, 23, "#a4262c", true, 0, 160);
                }
            }
        }

        void Mail(Transform root, float w, float h, LockdownData.Email e)
        {
            Btn(root, 330, 196, 180, 60, "<  Back", () => { _sel = null; _host.Sfx.Play(_host.Sfx.click); Changed(); }, Light(28));
            if (!e.Reply)
            {
                if (G.Inbox.Reported.Contains(e))
                {
                    Rr(root, 540, 196, 300, 60, 10, "#fde7e9");
                    T(root, "Reported", 690, 227, 28, "#a4262c", true, 0, 280);
                }
                else
                {
                    Btn(root, 540, 196, 300, 60, "Report phishing", () => Report(e),
                        Style("#ffffff", "#a4262c", "#a4262c", "#ffffff", 28, 10, "#a4262c"));
                }
            }
            T(root, e.Subject, 336, 310, 40, "#201f1e", true, -1, w - 380);
            IglooUI.Circle(root, 370, 390, 34, H("#c7e0f4"));
            string initials = new string(e.Name.Split(' ').Where(p => p.Length > 0 && char.IsLetter(p[0])).Select(p => p[0]).Take(2).ToArray());
            T(root, initials, 370, 392, 26, "#0f6cbd", true, 0, 68);
            var from = T(root, $"<b>{e.Name}</b>  <color=#605e5c><size=28>&lt;{e.Address}&gt;</size></color>", 422, 374, 30, "#201f1e", false, -1, w - 470);
            from.richText = true;
            T(root, $"To: Alex Morgan     Today {e.Time}", 422, 412, 24, "#605e5c", false, -1, 800);
            Rect(root, 330, 448, w - 370, 2, "#e1dfdd");

            var body = Wrap(root, e.Body, 336, 490, w - 420, 29, 40, "#201f1e", false, -1, 9);
            float y = 490 - 20 + Measure(body, w - 420) + 24;
            if (e.Big != null)
            {
                Rr(root, 336, y, 160, 150, 14, "#dff6dd", "#107c10", 4);
                T(root, e.Big, 416, y + 78, 110, "#107c10", true, 0, 150);
            }
            if (e.LinkText != null)
            {
                float lw = e.LinkText.Length * 16f + 40f;
                var tip = T(root, "Tip: point at a link (without clicking) to see where it really goes", 336, y + 80, 22, "#8a8886", false, -1, 1000);
                var status = IglooUI.Rect(root, "Status bar", 0, h - 52, Mathf.Min(w, 60 + e.LinkUrl.Length * 17), 52);
                IglooUI.Box(status, 0, 0, status.sizeDelta.x, 52, H("#f3f2f1"), 0, H("#c8c6c4"), 2);
                T(status, e.LinkUrl, 16, 27, 26, "#201f1e", false, -1, status.sizeDelta.x - 20, IglooUI.MonoFont);
                status.gameObject.SetActive(false);
                var link = Btn(root, 336, y - 6, lw, 52, e.LinkText, () => ClickLink(e),
                    Style("#0f6cbd", "#c7e0f4", "#ffffff", "#0f6cbd", 30, 8), e.LinkUrl);
                link.label.alignment = TextAlignmentOptions.MidlineLeft;
                link.onHoverEnter.AddListener(() => { status.gameObject.SetActive(true); tip.gameObject.SetActive(false); });
                link.onHoverExit.AddListener(() => { if (status != null) status.gameObject.SetActive(false); if (tip != null) tip.gameObject.SetActive(true); });
            }
            if (G.Inbox.Reported.Contains(e) && e.Flags != null)
                Wrap(root, e.Flags, 336, h - 190, w - 420, 27, 36, "#a4262c", true, -1, 2);
        }

        void Report(LockdownData.Email e)
        {
            var r = G.Inbox.Report(e);
            switch (r)
            {
                case LockdownGame.InboxState.ReportResult.Genuine:
                    _host.Sfx.Play(_host.Sfx.error);
                    Say("That email was genuine! Reporting real emails wastes the security team's time. −30 seconds.", H("#a4262c"));
                    break;
                case LockdownGame.InboxState.ReportResult.Reported:
                    _host.Sfx.Play(_host.Sfx.good);
                    Say("Reported — well spotted. Are there any more?", H("#107c10"));
                    break;
                case LockdownGame.InboxState.ReportResult.LastOne:
                    _host.Sfx.Play(_host.Sfx.good);
                    Say("Reported. That was the last phishing email!", H("#107c10"));
                    break;
            }
            Changed();
        }

        /// <summary>Called by the director when IT Security's reply lands.</summary>
        public void ReplyArrived()
        {
            _sel = null;
            _host.Sfx.Play(_host.Sfx.open);
            Changed();
            Say("New email from IT Security — check your inbox.", H("#107c10"), 8);
        }

        void ClickLink(LockdownData.Email e)
        {
            if (G.Inbox.ClickLink(e))
            {
                _host.Sfx.Play(_host.Sfx.error);
                Say("You clicked a phishing link! In real life this fake page would steal your password. −30 seconds.", H("#a4262c"), 7);
            }
            else
            {
                _host.Sfx.Play(_host.Sfx.click);
                Say("This link goes to a genuine Northgate Tech page — check the address at the bottom.", H("#0f6cbd"));
            }
        }
    }
}
