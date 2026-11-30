# Igloo PC: one launcher, always up to date

Set this up once on the Igloo PC. Afterwards there is one WebView in Igloo Core Engine (the launcher), and every game pushed to `master` turns up in it without copying files.

## Set up (once)

1. Download `setup.ps1` from this folder to the Igloo PC.
2. Open PowerShell and run `powershell -ExecutionPolicy Bypass -File setup.ps1`.
   - It installs Git for Windows if needed (asks first).
   - It downloads only `Built-Games/` (and this folder) to `C:\IglooContent\igloo-content`. The first time, a GitHub sign-in opens in the browser.
   - It adds a scheduled task that updates the games at every log-in, and an **Update Igloo games** shortcut on the desktop.
3. In Igloo Core Engine, add **one** WebView with the address it prints:
   `file:///C:/IglooContent/igloo-content/Built-Games/index.html?mode=igloo&cube=2048`
   - Resolution **7680 x 3840**, Dynamic Browser Resolution **off**, Custom FPS 60 if offered
   - **Effects > Add Effect > True Perspective**
   - Save it.

Every game opens inside that WebView, so they all run at 7680 x 3840 with True Perspective. In a game, the facilitator menu's **All games** button goes back to the launcher (click twice).

## Day to day

- Updates happen at log-in. To update now, double-click **Update Igloo games** on the desktop. If a game is open in the Igloo, reload it afterwards.
- With no internet, nothing breaks: the last downloaded version keeps working.
- Close `Igloo Remote.exe` before updating (Windows won't let Git replace a program that's running).
- To use the Igloo Remote, run `Built-Games\Igloo Remote\Igloo Remote.exe` and add `&remote=8800` to the launcher's address in ICE. It's passed on to every game, and the Surface can start games from its facilitator screen.

## If the sign-in is shared

The setup uses the GitHub account that signs in on the Igloo PC. If that PC is shared, sign in with an account that only has read access to this repo, or use a fine-grained access token with read-only access to `igloo-content`.
