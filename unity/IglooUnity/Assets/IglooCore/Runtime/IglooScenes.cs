using UnityEngine.SceneManagement;

namespace IglooCore
{
    /// <summary>Scene switching shared by every game: the Launcher lists games, games can go back to it.</summary>
    public static class IglooScenes
    {
        public const string LauncherPath = "Assets/Launcher/Launcher.unity";

        /// <summary>True when the Launcher is in the build and we're not already in it.</summary>
        public static bool CanGoBackToLauncher =>
            SceneUtility.GetBuildIndexByScenePath(LauncherPath) >= 0 && SceneManager.GetActiveScene().path != LauncherPath;

        public static void Load(string scenePath) => SceneManager.LoadScene(scenePath);

        public static void BackToLauncher() => Load(LauncherPath);
    }
}
