using System.Collections.Generic;
using TMPro;
using UnityEngine;

namespace IglooCore
{
    /// <summary>
    /// A close-up screen (inbox, keypad, menu...). Plain C#: Build() draws the whole thing into a
    /// Width x Height pixel canvas, top-left origin. Call Changed() after any state change and every
    /// mounted copy (the pop-up panel, an in-world monitor) is rebuilt. Use IglooUI.LiveText for timers.
    /// </summary>
    public abstract class IglooApp
    {
        public const float Width = 1600f, Height = 1000f;

        /// <summary>No close button and no close on outside click (start screen, end screens).</summary>
        public virtual bool NoClose => false;
        /// <summary>Colour of the close cross on this app's title bar.</summary>
        public virtual Color CloseColour => Color.white;
        /// <summary>The host this app is open in (null if only on a monitor).</summary>
        public IglooPanelHost Host { get; internal set; }

        readonly List<(RectTransform root, bool interactive)> _mounts = new List<(RectTransform, bool)>();

        protected abstract void Build(RectTransform root);

        public virtual void OnOpen() { }
        public virtual void OnClose() { }

        /// <summary>Draw this app into root. interactive = false strips clicks (used for monitors in the room).</summary>
        public void Mount(RectTransform root, bool interactive)
        {
            _mounts.Add((root, interactive));
            Rebuild(root, interactive);
        }

        public void Unmount(RectTransform root) => _mounts.RemoveAll(m => m.root == root);

        public void Changed()
        {
            _mounts.RemoveAll(m => m.root == null);
            foreach (var (root, interactive) in _mounts) Rebuild(root, interactive);
        }

        /// <summary>Rebuild only the non-interactive copies (monitors in the room), leaving the open panel alone.</summary>
        public void RefreshMirrors()
        {
            _mounts.RemoveAll(m => m.root == null);
            foreach (var (root, interactive) in _mounts) if (!interactive) Rebuild(root, false);
        }

        void Rebuild(RectTransform root, bool interactive)
        {
            for (int i = root.childCount - 1; i >= 0; i--)
            {
                var c = root.GetChild(i).gameObject;
                c.SetActive(false);
                Object.Destroy(c);
            }
            Build(root);
            if (!interactive)
            {
                foreach (var col in root.GetComponentsInChildren<Collider>(true)) Object.Destroy(col);
                foreach (var cl in root.GetComponentsInChildren<IglooClickable>(true)) cl.enabled = false;
            }
            else if (Host != null) Host.OnAppRebuilt(this, root);
        }

        /// <summary>Show a message at the bottom of the panel for a few seconds.</summary>
        protected void Say(string text, Color colour, float seconds = 6f) => Host?.Toast(text, colour, seconds);

        // Shared drawing helpers in the web game's style -------------------------------------------

        protected static void TitleBar(Transform root, string text, string bg = "#1f2328", string fg = "#ffffff", string sub = "")
        {
            IglooUI.Box(root, 0, 0, Width, 72, IglooUI.Hex(bg));
            var t = IglooUI.Label(root, string.IsNullOrEmpty(sub) ? $"<b>{text}</b>" : $"<b>{text}</b>   <alpha=#B0><size=80%>{sub}</size>", 32, 37, 32,
                IglooUI.Hex(fg), FontStyles.Normal, -1, Width - 180);
            t.richText = true;
        }

        protected static string Fmt(float seconds)
        {
            int s = Mathf.Max(0, Mathf.CeilToInt(seconds));
            return $"{s / 60}:{s % 60:00}";
        }
    }
}
