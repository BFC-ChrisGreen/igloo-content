using UnityEditor;

namespace IglooCore.Editor
{
    /// <summary>Igloo > Maximise Game view on Play: fills the Unity window with the Game view while playing.</summary>
    [InitializeOnLoad]
    static class MaximiseOnPlay
    {
        const string Menu = "Igloo/Maximise Game view on Play";
        const string Key = "Igloo.MaximiseOnPlay";

        static MaximiseOnPlay()
        {
            EditorApplication.playModeStateChanged += state =>
            {
                if (!EditorPrefs.GetBool(Key, false)) return;
                var gameView = EditorWindow.GetWindow(typeof(EditorWindow).Assembly.GetType("UnityEditor.GameView"));
                if (state == PlayModeStateChange.EnteredPlayMode) gameView.maximized = true;
                else if (state == PlayModeStateChange.ExitingPlayMode) gameView.maximized = false;
            };
        }

        [MenuItem(Menu)]
        static void Toggle() => EditorPrefs.SetBool(Key, !EditorPrefs.GetBool(Key, false));

        [MenuItem(Menu, true)]
        static bool Validate()
        {
            UnityEditor.Menu.SetChecked(Menu, EditorPrefs.GetBool(Key, false));
            return true;
        }
    }
}
