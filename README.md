# Igloo content

Games and teaching experiences for the B&FC Igloo (360° screen + floor, Igloo Core Engine).

| Folder | What's in it |
|---|---|
| `unity/IglooUnity/` | The Unity project: shared `IglooCore` plus one folder per game |
| `web/games/` | The original WebView games (three.js, single offline HTML file each) |
| `web/icons/` | Generator for the home-screen icons |
| `docs/` | Printables (manuals, rulebooks), logos, facilitator notes |
| `.claude/` | Claude Code skills: `igloo-unity` and `igloo-web` |

## Web games

| Game | Topic | Printables |
|---|---|---|
| Lockdown | cyber escape room | – |
| The Audit | business / fraud investigation | – |
| Torchlight | ghost story (show-off) | – |
| Defuse | communication, bomb defusal | `docs/printables/defuse-manual.pdf` |
| The Heist | 2-player stealth, controller + Surface | – |
| Be the Packet | networking: one HTTPS request hop by hop | – |
| BULWARK | turret crew: grids, bearings, triangulation | – |
| Access Denied | social engineering at a security gate | `docs/printables/access-denied-rulebook.pdf` |

Build: `cd web && npm install && npm run build`. Output is `web/games/<game>/dist/<game>.html`.
Load in ICE as a WebView: `file:///C:/IglooContent/<game>.html?mode=igloo&cube=2048`, resolution 7680 x 3840.

Voice lines are already baked into each game's `src/voices.js`. To regenerate, install Piper (`pip install piper-tts`), download the en_GB voices to `~/piper-voices` (or set `PIPER_VOICES`) and run `python3 voices/make.py` in the game folder.

## Unity

See `docs/FIRST-STEPS.md`.
