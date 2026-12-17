# Built games

Ready-to-run copies of every web game in this repo. Each `.html` file is a complete game that works offline: no install, no internet, no server.

**Don't edit these files.** They're generated from the source in `web/games/` by `web/scripts/package.mjs` (`cd web && npm run package`). Change the source, then re-run the package script.

## Games

| Game | What it is | Length | Extras |
|---|---|---|---|
| [Lockdown](lockdown.html) | Cyber escape room: phishing, weak passwords, a Caesar cipher and a door code. | 15 to 20 minutes | – |
| [The Audit](the-audit.html) | Find the security problems in an office. | 20 minutes | – |
| [Torchlight](torchlight.html) | Explore a dark room by torchlight (ghost story, good for showing the room off). | 10 to 15 minutes | – |
| [Defuse](defuse.html) | Bomb-defusal communication game: one group at the wall, the others read the printed manual. | 10 minutes a round | print: `Printables/defuse-manual.pdf` |
| [The Heist](the-heist.html) | Two-player stealth: one on a controller, one guiding from the Surface. | 15 minutes | – |
| [Be the Packet](be-the-packet.html) | Networking: follow one HTTPS request hop by hop through Cisco-style devices. | 20 minutes | – |
| [BULWARK](bulwark.html) | Heavy-gun crew teamwork: grids, bearings and triangulation from instruments. | 20 minutes | – |
| [Access Denied](access-denied.html) | Social engineering: check ID badges at a security gate against the printed rulebook. | 15 minutes | print: `Printables/access-denied-rulebook.pdf` |
| [MAYDAY](mayday.html) | Crew resource management: land a stricken airliner. | 30 minutes | – |
| [After Hours](after-hours.html) | GCSE maths escape room (Foundation): six locks around a school after hours. | 30 minutes | – |
| [The Hollow Crown](hollow-crown.html) | D&D-style one-shot crypt heist run by a DM, with the Surface as the DM screen. 1 to 4 players. | about 1 hour | no desktop version; print: `Printables/hollow-crown-character-sheets.pdf` |
| [Cleared for Upload](cleared-for-upload.html) | Aerospace software quality escape room (apprenticeship KSBs K12, K15, S11). | 30 minutes | tutor guide in `Tutor guides/` |
| [Four Corners](four-corners.html) | Data analytics escape room in the Pour Decisions café, using the real data pack. | 30 minutes | tutor guide in `Tutor guides/` |
| [Lockdown: Head Office](lockdown-hq.html) | Walk-round Lockdown: move round a whole office floor to stop a ransomware attack. | 20 to 25 minutes | – |
| [Rainy Day](rainy-day.html) | Disaster recovery escape room: write Pour Decisions' recovery plan, then survive the storm night with it. | 30 minutes | tutor guide in `Tutor guides/` |
| [Flagged](flagged.html) | AI ethics escape room for FE and HE staff: the college's AI working group, then a learner's work flagged by a detector. | 20 minutes | tutor guide in `Tutor guides/` |
| [Final Draft](final-draft.html) | Level 6 dissertation escape room: rebuild Ellie's dissertation the night before her draft is due, then face the external examiner. | 45 minutes | tutor guide in `Tutor guides/` |
| [The Grid](the-grid.html) | Steer a neon racer round the Igloo. Cut off your rivals and avoid every trail, including your own. | 1 to 3 minutes a round | – |
| [Fruit Frenzy 360°](fruit-frenzy.html) | Slice flying fruit with a flick of your wrist. Join by phone or play solo. | 90 seconds a round | – |
| [Neon Shift](neon-shift.html) | Phone party game for 2 to 6: keep a cyberpunk city's lights on by shouting orders across the room. | 10 minutes | tutor guide in `Tutor guides/` |
| [BACKDOOR](backdoor.html) | Phone heist for two: the thief sneaks through a neon tower on the wall while the hacker runs the cameras, lasers and locks from a phone. | 15 minutes | tutor guide in `Tutor guides/` |
| [Duskmarch](duskmarch.html) | Open-world fantasy trading adventure: sword fights, a horse and three towns. Buy crates where they're made and sell them far away to earn 15,000 silver before nightfall. Teaches profit, margin, supply and demand. | 15 minutes | tutor guide in `Tutor guides/` |
| [CONTINUE?](continue.html) | Gaming game show on phones that slowly goes wrong: easy to brutal questions on Elden Ring, Hollow Knight, Sekiro and more, a twist every round, a boss fight against the host, bets, ghosts and a final. | 20 to 25 minutes | tutor guide in `Tutor guides/` |

## Play online

The launcher is published at **[https://bfc-chrisgreen.github.io/igloo-content/](https://bfc-chrisgreen.github.io/igloo-content/)**. In ICE, use `https://bfc-chrisgreen.github.io/igloo-content/?mode=igloo&cube=2048&remote=8800` as the WebView address (same settings as below). It updates by itself a few minutes after anything is pushed to `master`.

## Set up once: the launcher

`index.html` is a launcher: a ring of every game round the room. Set it up in Igloo Core Engine once and you never need another session. Click a game and it opens in the same WebView; in any game, the facilitator menu has **All games** to come back.

1. Keep this folder on the Igloo PC, e.g. `C:\IglooContent\igloo-content\Built-Games\` (see `tools/igloo-pc/` to keep it updated from GitHub automatically).
2. In ICE: **Add Content > WebView**, URL `file:///C:/IglooContent/igloo-content/Built-Games/index.html?mode=igloo&cube=2048`.
3. Resolution **7680 x 3840**, Dynamic Browser Resolution **off**, Custom FPS 60 if offered, then **Effects > Add Effect > True Perspective**. Save it. Every game runs inside this one WebView, so they all get these settings.
4. On the Surface: **Igloo Control Panel > Cast Mouse**, then click the WebView once to focus it.

Anything you add to the launcher's address (`&remote=8800`, `&bloom=0`, `&yaw=90`) is passed on to every game. The launcher opens with a short animation (click to skip). Add `&intro=0` to turn it off, or `&alpha=1` (with **Use Alpha** on the WebView in ICE) to have it fade in over whatever layer is underneath. With Igloo Remote running, **Standby** by the logo (click twice) powers the games down and the Surface's power button brings them back. `&standby=1` starts in standby. New games appear in the launcher automatically when this folder is updated.

## Running a single game in the Igloo

1. Copy the `.html` file (and `Igloo Remote/` if you use it) to the Igloo PC, e.g. `C:\IglooContent\`.
2. In Igloo Core Engine: **Add Content > WebView**, URL `file:///C:/IglooContent/<game>.html?mode=igloo&cube=2048`.
3. Resolution **7680 x 3840**, Dynamic Browser Resolution **off**, Custom FPS 60 if offered.
4. **Effects > Add Effect > True Perspective**.
5. On the Surface: **Igloo Control Panel > Cast Mouse**, then click the WebView once to focus it.

If it stutters add `&bloom=0` to the URL. To turn the scene round, add `&yaw=90` (any angle). The facilitator menu is behind an object in the scene, usually the wall clock; each game's start screen says where.

## On a normal PC or laptop

Open a file from `Desktop versions/` in Chrome or Edge. Drag to look round (or arrow keys), mouse wheel to zoom, click a screen once to zoom in. F1 shows help. The Hollow Crown has no desktop version.

## Igloo Remote (optional)

`Igloo Remote/Igloo Remote.exe` is a small Windows server for the Igloo PC (no install). Run it, then open the address it shows on the Surface or a phone on the same network and enter the room PIN. It gives a trackpad for the wall without Cast Mouse, and, with the facilitator passcode, a facilitator screen for any game (timer, pause, extra time, messages to the wall, hints and answers) and the DM screen for The Hollow Crown.

Games only connect to it when loaded with `&remote=<igloo-pc-ip>:8800` added to the URL. See `Igloo Remote/README.txt`. Its source is in `tools/igloo-remote/`.

## Other folders

- `Printables/`: manuals, rulebooks, facilitator sheets and character sheets. The HTML versions print to PDF from Chrome or Edge.
- `Tutor guides/`: session guides for tutors (Word and PDF).
- `Icons/`: an SVG and a PNG for each game, for Igloo home-screen buttons.
- `Logos/`: the B&FC Group logo used on start screens.
