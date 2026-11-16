using UnityEngine;

namespace Igloo.Launcher
{
    /// <summary>The games the Launcher lists. Filled in by Igloo > Launcher > Build scene; add new games in LauncherBuilder.</summary>
    public sealed class LauncherGames : ScriptableObject
    {
        [System.Serializable]
        public class Game
        {
            public string title;
            public string tagline;
            public string details;
            [TextArea] public string topics;
            public Texture2D icon;
            public string scenePath;
            public Color accent = Color.white;
        }

        public Texture2D logo;
        public Game[] games;
    }
}
