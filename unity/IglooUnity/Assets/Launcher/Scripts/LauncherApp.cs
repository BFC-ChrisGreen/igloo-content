using IglooCore;
using TMPro;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Igloo.Launcher
{
    /// <summary>The games menu: one tile per game. Click a tile to load it.</summary>
    public sealed class LauncherApp : IglooApp
    {
        readonly LauncherGames _list;
        string _loading;

        public LauncherApp(LauncherGames list) => _list = list;
        public override bool NoClose => true;

        protected override void Build(RectTransform root)
        {
            const float w = Width, h = Height;
            IglooUI.Box(root, 0, 0, w, h, IglooUI.Hex("#0b0d10"));
            IglooUI.Box(root, 0, 0, w, 10, IglooUI.Hex("#3ad1ff"));
            if (_list.logo != null) IglooUI.Picture(root, 40, 30, 180, 158, _list.logo);
            IglooUI.Label(root, "Igloo games", w / 2, 95, 84, Color.white, FontStyles.Bold, 0, 900);
            IglooUI.Label(root, "Click a game to start it", w / 2, 170, 30, IglooUI.Hex("#9aa4ae"), FontStyles.Normal, 0, 900);

            if (_loading != null)
            {
                IglooUI.Label(root, "Loading " + _loading + "…", w / 2, h / 2, 56, IglooUI.Hex("#3ad1ff"), FontStyles.Bold, 0, 1200);
                return;
            }

            var games = _list.games ?? new LauncherGames.Game[0];
            const float tw = 420, th = 640, gap = 50;
            float total = games.Length * tw + (games.Length - 1) * gap;
            float x0 = (w - total) / 2, y0 = 240;
            for (int i = 0; i < games.Length; i++)
            {
                var g = games[i];
                float x = x0 + i * (tw + gap);
                var style = new ButtonStyle { bg = IglooUI.Hex("#161b22"), hover = IglooUI.Hex("#222a35"), fg = Color.white, hoverFg = Color.white, radius = 18, size = 20,
                    border = g.accent * new Color(1, 1, 1, 0.6f), borderWidth = 3 };
                var tile = IglooUI.Button(root, x, y0, tw, th, "", () => Play(g), style, "Play " + g.title).transform;
                if (g.icon != null) IglooUI.Picture(tile, 50, 30, 320, 320, g.icon);
                IglooUI.Label(tile, g.title, tw / 2, 395, 42, Color.white, FontStyles.Bold, 0, tw - 40);
                IglooUI.Label(tile, g.tagline, tw / 2, 440, 26, g.accent, FontStyles.Bold, 0, tw - 40);
                IglooUI.Label(tile, g.details, tw / 2, 478, 22, IglooUI.Hex("#9aa4ae"), FontStyles.Normal, 0, tw - 40);
                IglooUI.Text(tile, 30, 505, tw - 60, 110, g.topics, 22, IglooUI.Hex("#c9d2db"), FontStyles.Normal, TextAlignmentOptions.Top);
            }
            IglooUI.Label(root, "Facilitators: every game has a menu behind an object in the room (usually a clock) with \"Back to launcher\".",
                w / 2, h - 40, 22, IglooUI.Hex("#7a8590"), FontStyles.Normal, 0, w - 120);
        }

        void Play(LauncherGames.Game g)
        {
            if (_loading != null) return;
            _loading = g.title;
            Changed();
            SceneManager.LoadSceneAsync(g.scenePath);
        }
    }
}
