# Igloo content

Games and experiences for Chris's Igloo: a 360° cylinder screen plus a projected floor, run by Igloo Core Engine (ICE) on a PC with an RTX A4000-class GPU. Most content is for teaching (networking, cyber security, Python, Git, business) and for open days.

## Layout

```
unity/IglooUnity/            the Unity project (one project, one scene per game)
  Assets/IglooCore/          shared by every game: Igloo rig, input, facilitator menu, audio, subtitles, UI, logo
    Runtime/  Editor/  Prefabs/  Audio/  Tests/
  Assets/Games/<GameName>/   one folder per game: Scenes/ Scripts/ Art/ Audio/ Docs/
  Assets/Launcher/           start scene that lists and launches every game
web/games/<game>/            the three.js WebView games: source only (src/, build.mjs, template.html, voices/make.py)
web/games.json               the list of web games (title, blurb, printables, guides): read by the package script
web/scripts/package.mjs      fills Built-Games/ from the builds (`npm run package`)
web/launcher/                the Igloo games launcher (Built-Games/index.html): two staggered rings of every game in games.json;
                             one WebView in ICE runs every game
                             (its Igloo Games logo is drawn in web/icons/make_icons.py: igloo_mark / LOGOS)
web/icons/                   home-screen icon generator (SVG + PNG for every game)
tools/igloo-remote/          Igloo Remote: Go relay for a Surface trackpad / facilitator screen, its web page, the
                             game connector (game-connector/igloo-remote.js) and the built Windows exe
tools/igloo-pc/              setup for the Igloo PC: a self-updating copy of Built-Games and the launcher in ICE
multiplayer/                 Igloo Multiplayer: the Node service on Railway (service `igloo-multiplayer`) that gives
                             phone controllers through a QR code. Rooms, QR codes, the phone page and input relay.
                             Its README is the protocol reference.
Built-Games/                 GENERATED: every web game built and ready to run, plus printables, tutor guides,
                             icons, logos and the Igloo Remote exe. Don't edit by hand.
docs/                        printables (manuals, rulebooks), logos, facilitator notes
docs/games/<game>/           per-game tutor guides, character sheets and design notes (not in LFS)
```

## If you're new here (people and their Claudes)

This repo is shared with contributors. To get going:

1. Read this file, then `.claude/skills/igloo-web/SKILL.md` before touching `web/`.
2. **To use a game**, take it from `Built-Games/` (its README says how to load it in the Igloo).
3. **To change or add a game**, work in `web/games/<game>/src/`, build with `cd web && npm install && npm run build`, test, then refresh `Built-Games/` with `npm run package` and commit both the source and `Built-Games/`.
4. Everyone, contributors included: when a new game is finished, push it (source, `Built-Games/` refresh, icon, docs) straight to `master`. No branch or pull request. The Publish games workflow then puts it in the launcher and on the website.
5. If you clone without Git LFS, PNGs and PDFs outside `Built-Games/` and `docs/games/` are pointer files. Install Git LFS and run `git lfs pull` before running `npm run package`, or it will skip them (it keeps their last committed copy).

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
- Don't commit build output (`Builds/`, `web/games/*/dist/`) or anything in `Library/`. The one exception is `Built-Games/`, which only `npm run package` writes. Refresh it when a game changes in a way people should get, not on every small commit: each refresh adds the built files (~60 MB in total) to the history again.
- New Unity game checklist: scene in `Assets/Games/<Name>/`, entry in the Launcher, icon in `web/icons/make_icons.py`, printables in `docs/`, a short `Docs/README.md` with how to run it and the answers.
- Publishing is automatic: the `Publish games` workflow (`.github/workflows/publish-games.yml`) rebuilds every game, the icons, the launcher and `Built-Games/` on each push to `master`, commits `Built-Games/` back if it changed, and publishes https://bfc-chrisgreen.github.io/igloo-content/ (the root redirects to the launcher). A game appears in the launcher once its entry in `web/games.json` is on `master`.
- New web game checklist: folder in `web/games/<id>/` (copy the closest existing game as a starting point; keep `allgames.js` and the `HOME_AT` hook in `main.js`), an entry in `web/games.json` (this also puts it in the launcher), an icon function in `web/icons/make_icons.py`, the Igloo Remote adapter in `main.js`, printables or a tutor guide in `docs/games/<id>/`, a row in the README games table, then `npm run icons` and `npm run package`.

## How the web games are built (shared patterns)

There is no shared library: each game has its own copy of the common modules, so games can change independently. When you fix something in a common module, check whether the other games need the same fix.

- `engine.js`: the cube camera, the equirectangular projection for the Igloo, laptop preview (`?mode=preview`) and desktop mode (`?mode=desktop`, also set by the `-desktop.html` build), URL options (`cube`, `bloom`, `yaw`, `floorspin`, `remote`).
- `ui.js`: the close-up panel with the immediate-mode GUI (`ui.region` click areas) and the in-scene pointer.
- `desk.js`: drag-to-look and zoom for desktop mode.
- `audio.js`: everything is synthesised in the browser. Every game except The Audit and Cleared for Upload has a surround-aware mixer (stereo, 5.1, 7.1), ambience placed at azimuths round the room, music that builds as time runs out and ducks under speech, and a soft limiter on the master. Copy After Hours or Four Corners when adding sound. Those two still only have simple beeps.
- Voices: `voices/make.py` synthesises the lines with Piper (`pip install piper-tts`; en_GB voices in `~/piper-voices` or `PIPER_VOICES`) and writes `src/voices.js` with the clips embedded, so the game stays one file. The WAV/MP3 files are ignored.
- `allgames.js`: moving between the launcher and the games in the same WebView. It carries the Igloo settings in the address (`mode`, `cube`, `bloom`, `yaw`, `floorspin`, `remote`, `cursor`) and adds `from=launcher`, which shows the **All games** button (click twice) on the facilitator menu. Each game's `main.js` wraps `apps.menu.draw` to add it at `HOME_AT` (bottom left, or the title bar where a menu is full); The Hollow Crown has it on the DM screen. The master copy is `web/launcher/src/allgames.js`. Check the button doesn't cover anything when you change a menu.
- **Phone controllers (QR multiplayer):** games where players join on their phones use the `multiplayer/` service on Railway (live at the origin in `web/games/the-grid/railway-origin.txt`). The display opens `wss://<origin>/ws`, sends `{"type":"host","game":…}` and shows the returned `qrUrl`; phones scan and join. The display owns the rules and scoring; the server only manages rooms and relays input. Four controller types exist: `relay` (the display and each phone swap small JSON messages and the game ships its own phone view in `multiplayer/public/views/`, used by BACKDOOR), `buttons` (up to 8 labelled buttons per phone, per-player roles, hints and scores), `motion` (phone tilt as a normalised x/y pointer plus a slice flag, used by Fruit Frenzy) and `the-grid` (a server-side simulation). Read `multiplayer/README.md` before building one. Examples: `web/games/fruit-frenzy/src/main.js` (motion, lobby, solo fallback, reconnect) and `web/games/the-grid/public/host.js`.
  - Only displays served from `https://bfc-chrisgreen.github.io` (or localhost in development) may host a room, so phone games work through the Pages launcher, not the offline `file:///` copy.
  - Every phone game needs a way to play without the server (solo or mouse), because rooms live in memory: a Railway restart or deploy clears them.
  - Read the Railway origin at build time from `web/games/the-grid/railway-origin.txt` (as `fruit-frenzy/build.mjs` does) rather than hard-coding it. Keep the host token in session storage, never in a QR.
  - Pushing to `multiplayer/**` redeploys the Railway service, which drops any live rooms: don't push server changes during a session. Run `npm test` in `multiplayer/` first (Node 22+).
- `igloo-remote.js`: the Igloo Remote connector. The master copy is `tools/igloo-remote/game-connector/igloo-remote.js`; each game has a copy in `src/`. `main.js` calls `connectRemote(E, { id, title, state(), cmd() })`. The protocol is in `tools/igloo-remote/README.md`.
- Test hooks: each game exposes `window.__<x>` (for example `__fc` in Four Corners, `__esc` in Lockdown) with `clientOf(id)` and `clientOfRegion(id)`, so Playwright can play the game with real clicks. Test with Chromium and `--use-angle=swiftshader --enable-unsafe-swiftshader` at a low `cube` value.
- The Hollow Crown embeds its cutscene videos (`videos/*.webm`) at build time; its character sheets come from `sheets/make.py`.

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
cd web && npm run icons                     # every icon -> web/icons/out/ (PNGs need Python Playwright)
cd web && npm run package                   # build every game, then refresh Built-Games/

# Igloo Remote (needs Go 1.24+): rebuild the Windows exe after changing tools/igloo-remote/
cd tools/igloo-remote && GOOS=windows GOARCH=amd64 go build -ldflags "-s -w" -o "Igloo Remote.exe" .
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
