# Igloo content

Games and experiences for Chris's Igloo: a 360° cylinder screen plus a projected floor, run by Igloo Core Engine (ICE) on a PC with an RTX A4000-class GPU. Most content is for teaching (networking, cyber security, Python, Git, business) and for open days.

## Layout

```
unity/IglooUnity/            the Unity project (one project, one scene per game)
  Assets/IglooCore/          shared by every game: Igloo rig, input, facilitator menu, audio, subtitles, UI, logo
    Runtime/  Editor/  Prefabs/  Audio/  Tests/
  Assets/Games/<GameName>/   one folder per game: Scenes/ Scripts/ Art/ Audio/ Docs/
  Assets/Launcher/           start scene that lists and launches every game
web/games/<game>/            the original three.js WebView games (single offline HTML builds)
web/icons/                   home-screen icon generator (SVG + PNG for every game)
docs/                        printables (manuals, rulebooks), logos, facilitator notes
```

## Which skill to use

- New or changed Unity work: read `.claude/skills/igloo-unity/SKILL.md` first.
- Anything in `web/`: read `.claude/skills/igloo-web/SKILL.md` first.

## Rules that apply to everything (learned on the real Igloo)

- **Mouse first.** The room is driven from a Surface through Igloo Control Panel > Cast Mouse. Assume keystrokes don't reach the content. Everything must work by clicking. A controller is an optional extra, never the only way.
- **Nothing interactive on the floor.** Keep clickable things in the screen band, roughly -20° to +20° from eye level.
- **It's a circle.** In text and voice-over, place things by landmarks ("below the clock", "at the map table"), never "the left wall".
- **Facilitator menu** behind an in-scene object: pause, add time, skip, restart (click twice), show answers (click twice), sound tests. Never on Escape or F-keys.
- **Text must fit its box.** Auto-size or shrink-to-fit every label. Never hard-code font sizes for dynamic text.
- **Loud enough.** Earlier games were too quiet in the room. Mix hot with a limiter on the master.
- **B&FC Group logo** (white version, `docs/bfc-white.png`) on every start screen: top-left, visible, not the focus.
- **Teaching first.** Each game ties to a real lesson, ends with a "what you practised" screen, and has answers in the facilitator menu.
- Don't use copyrighted characters, branding or names. Games "in the style of" something get their own name and art.

## Working in this repo

- Plan before big changes; keep changes small and buildable.
- Put anything two games could use in `IglooCore`, not in a game folder.
- After C# changes, compile-check in batch mode (below) and fix every error and warning you introduced.
- You can't see the Igloo or the Unity editor. Say clearly what Chris needs to check by eye: layout, lighting, how it looks in the room.
- Don't commit build output (`Builds/`, `web/games/*/dist/`) or anything in `Library/`.
- New game checklist: scene in `Assets/Games/<Name>/`, entry in the Launcher, icon in `web/icons/make_icons.py`, printables in `docs/`, a short `Docs/README.md` with how to run it and the answers.

## Commands

Unity version: see `unity/IglooUnity/ProjectSettings/ProjectVersion.txt`. Set `UNITY` to the editor path, e.g.
`C:\Program Files\Unity\Hub\Editor\6000.0.xxf1\Editor\Unity.exe`.

```bash
# compile check (no window)
"$UNITY" -batchmode -nographics -quit -projectPath unity/IglooUnity -logFile -
# edit-mode tests
"$UNITY" -batchmode -nographics -projectPath unity/IglooUnity -runTests -testPlatform EditMode -testResults Builds/tests.xml -logFile -
# Windows build of everything (Launcher first)
"$UNITY" -batchmode -nographics -quit -projectPath unity/IglooUnity -executeMethod IglooCore.Editor.BuildScript.BuildWindows -logFile -

# web games
cd web && npm install && npm run build      # each game -> web/games/<game>/dist/
cd web && npm run icons                     # every icon -> web/icons/out/
```

The Unity editor must be closed for batch mode on the same project.

Generated Unity content (scenes, prefab, printables) is rebuilt from code; each command is also an **Igloo >** menu item:

```bash
# Regenerate generated Unity content (each is also an Igloo > ... menu item)
"$UNITY" -batchmode -quit -projectPath unity/IglooUnity -executeMethod IglooCore.Editor.IglooSetup.RunAll -logFile -
"$UNITY" -batchmode -quit -projectPath unity/IglooUnity -executeMethod Igloo.Lockdown.Editor.LockdownSceneBuilder.Build -logFile -
"$UNITY" -batchmode -quit -projectPath unity/IglooUnity -executeMethod Igloo.Launcher.Editor.LauncherBuilder.Build -logFile -
"$UNITY" -batchmode -quit -projectPath unity/IglooUnity -executeMethod Igloo.Lockdown.Editor.LockdownPrintables.Generate -logFile -
# play-mode tests (need graphics, so no -nographics); pictures land in Builds/snapshots/
"$UNITY" -batchmode -projectPath unity/IglooUnity -runTests -testPlatform PlayMode -testResults Builds/tests-play.xml -logFile -
```
