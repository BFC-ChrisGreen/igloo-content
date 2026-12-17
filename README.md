# Igloo content

Games and teaching experiences for the B&FC Igloo (360° screen + floor, Igloo Core Engine).

## Play online

The launcher with every game is published at **[https://bfc-chrisgreen.github.io/igloo-content/](https://bfc-chrisgreen.github.io/igloo-content/)** (it updates by itself a couple of minutes after anything is pushed to `master`).

- **In the Igloo:** set the ICE WebView to `https://bfc-chrisgreen.github.io/igloo-content/?mode=igloo&cube=2048&remote=8800`, resolution 7680 x 3840, True Perspective. Run `Igloo Remote.exe` on the Igloo PC for the Surface trackpad and movement pad.
- **Update Igloo Remote:** close it, download the latest [Igloo Remote.exe](https://bfc-chrisgreen.github.io/igloo-content/Built-Games/Igloo%20Remote/Igloo%20Remote.exe) over the old one, and start it again. The PIN, passcode and ICE settings are kept (they live in text files next to it).
- **On a PC or laptop:** the desktop versions are in [https://bfc-chrisgreen.github.io/igloo-content/Built-Games/Desktop%20versions/](https://bfc-chrisgreen.github.io/igloo-content/Built-Games/Desktop%20versions/), for example [Lockdown: Head Office](https://bfc-chrisgreen.github.io/igloo-content/Built-Games/Desktop%20versions/lockdown-hq-desktop.html).

| Folder | What's in it |
|---|---|
| `unity/IglooUnity/` | The Unity project: shared `IglooCore` plus one folder per game |
| `web/games/` | The original WebView games (three.js, single offline HTML file each) |
| `web/icons/` | Generator for the home-screen icons |
| `docs/` | Printables (manuals, rulebooks), logos, facilitator notes |
| `.claude/` | Claude Code skills: `igloo-unity` and `igloo-web` |

## Web games

**Ready to run:** every game is built in [`Built-Games/`](Built-Games/) with its printables, tutor guides, icons and the Igloo Remote. Start there if you just want to use them.

**On the Igloo:** `Built-Games/index.html` is a launcher for every game, so ICE needs only one WebView. [`tools/igloo-pc/`](tools/igloo-pc/) sets the Igloo PC up to keep `Built-Games` updated from this repo automatically.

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
| MAYDAY | crew resource management: land a stricken airliner | – |
| After Hours | after-hours office security walk-round | – |
| The Hollow Crown | DM-run fantasy adventure (Surface as DM screen) | `docs/games/hollow-crown/` (character sheets) |
| Cleared for Upload | spotting what's safe to post online | `docs/games/cleared-for-upload/` (tutor guide) |
| Four Corners | data analytics escape room (Pour Decisions data pack) | `docs/games/four-corners/` (tutor guide) |
| Lockdown: Head Office | cyber escape room you walk round (click to walk, Surface movement pad) | `docs/games/lockdown-hq/` (facilitator notes) |
| Rainy Day | disaster recovery escape room: write Pour Decisions' plan, then use it through a storm night (Level 3) | `docs/games/rainy-day/` (tutor pack, facilitator notes) |
| Flagged | AI ethics, integrity, policy and professional judgement escape room for FE and HE staff: a college's AI working group, then a learner flagged by a detector (45 min) | `docs/games/flagged/` (tutor pack, facilitator notes) |
| Final Draft | Level 6 dissertation escape room: the whole process, from ethics form to poster event, through one fictional student's project (45 min) | `docs/games/final-draft/` (facilitator notes) |
| Neon Shift | Phone party game for 2 to 6 players: the night crew of a cyberpunk city's control room. Orders appear on phones, controls are on someone else's, so the crew shouts; incidents end each shift (10 min). Igloo and projector. | `docs/games/neon-shift/` (facilitator notes) |
| BACKDOOR | Phone heist for two: the thief sneaks through Halcyon Tower on the wall (phone joystick or controller) while the hacker runs a live CCTV map on a phone, looping cameras, cutting lasers and cracking four locks with minigames (rewire, password, port knock, binary). Others watch as lookouts; lockdown escape finale (15 min). Igloo and projector. | `docs/games/backdoor/` (facilitator notes) |
| Duskmarch | Open-world fantasy trading adventure in a sunset valley: sword combat, a horse, monster camps, gathering and three towns. Buy crates where they're made and sell them far away to turn 3,000 silver into 15,000 before nightfall; road ambushes, and a merchant's ledger of live prices (15 min). Teaches profit, margin, supply and demand. Igloo and projector. | `docs/games/duskmarch/` (facilitator notes) |
| CONTINUE? | Gaming game show on phones that slowly goes wrong. Easy to brutal questions on Elden Ring, Hollow Knight, Sekiro, BG3 and more; a twist after every round (patched rules, swapped scores, a boss fight against the AI host, bets and ghosts, a cursed final) and a CONTINUE? button-mash ending (20 to 25 min). Studio-team mode without phones. Igloo and projector. | `docs/games/continue/` (facilitator notes) |

Build: `cd web && npm install && npm run build`. Refresh `Built-Games/` with `npm run package`. Output is `web/games/<game>/dist/<game>.html` (most games also build a `<game>-desktop.html` for laptops and classrooms).

The Hollow Crown's cutscenes are in `web/games/hollow-crown/videos/` and are embedded at build time, so its HTML is about 13 MB.
Load in ICE as a WebView: `file:///C:/IglooContent/<game>.html?mode=igloo&cube=2048`, resolution 7680 x 3840.

Voice lines are already baked into each game's `src/voices.js`. To regenerate, install Piper (`pip install piper-tts`), download the en_GB voices to `~/piper-voices` (or set `PIPER_VOICES`) and run `python3 voices/make.py` in the game folder.

## Igloo Remote

`tools/igloo-remote/` is a small Windows relay (`Igloo Remote.exe`, Go, no install) that lets a Surface or phone on the same network act as a trackpad, facilitator screen or DM screen for any of the games above. Run the exe on the Igloo PC, then open the address it prints on the Surface and enter the room PIN. Facilitator views need the facilitator passcode (default set in `igloo-remote-facilitator-code.txt`). Games only connect when loaded with `?remote=<ip>:8800`. See `tools/igloo-remote/USER-GUIDE.txt`; the protocol and game connector (`game-connector/igloo-remote.js`) are in its README.

Rebuild the exe: `cd tools/igloo-remote && GOOS=windows GOARCH=amd64 go build -ldflags "-s -w" -o "Igloo Remote.exe" .`

## Unity

See `docs/FIRST-STEPS.md`.
