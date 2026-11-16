using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace IglooCore.Editor
{
    /// <summary>
    /// Windows x64 build of every scene in Build Settings (Launcher first) to Builds/Windows/.
    /// "$UNITY" -batchmode -nographics -quit -projectPath unity/IglooUnity -executeMethod IglooCore.Editor.BuildScript.BuildWindows -logFile -
    /// </summary>
    public static class BuildScript
    {
        [MenuItem("Igloo/Build Windows")]
        public static void BuildWindows()
        {
            PlayerSettings.runInBackground = true;
            PlayerSettings.visibleInBackground = true;
            PlayerSettings.companyName = "B&FC Group";
            PlayerSettings.productName = "Igloo Content";

            var scenes = EditorBuildSettings.scenes.Where(s => s.enabled && File.Exists(s.path)).Select(s => s.path).ToArray();
            if (scenes.Length == 0) { Debug.LogError("No scenes in Build Settings"); Fail(); return; }

            var outDir = Path.GetFullPath(Path.Combine(Application.dataPath, "../../../Builds/Windows"));
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = scenes,
                locationPathName = Path.Combine(outDir, "IglooContent.exe"),
                target = BuildTarget.StandaloneWindows64,
                options = BuildOptions.None,
            });
            Debug.Log($"Build {report.summary.result}: {report.summary.totalErrors} errors, {report.summary.outputPath}");
            if (report.summary.result != BuildResult.Succeeded) Fail();
        }

        static void Fail()
        {
            if (Application.isBatchMode) EditorApplication.Exit(1);
        }
    }
}
