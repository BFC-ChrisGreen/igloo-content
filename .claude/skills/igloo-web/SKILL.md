---
name: "igloo-web"
description: "Use when building or changing a WebView (three.js, single offline HTML file) game in web/games/ for the Igloo 360° room."
---

# Building content for Chris's Igloo

Chris's Igloo is a continuous circular 360° screen at right angles to a projected floor, run by Igloo Core Engine on a PC with an RTX A4000-class GPU. Claude can't reach the machine: build here, Chris copies one file across and loads it. Proven on "Into the Machine" (fly-through) and "Lockdown" (cyber escape room).

## Hard constraints (learned on the real Igloo)
- **Mouse only.** Chris controls it from a Microsoft Surface via Igloo Control Panel > Cast Mouse. **Keystrokes do not reach the page.** Everything must work by clicking: on-screen keyboards, clickable keypads, arrow buttons. Keyboard support is only an optional extra for laptop testing.
- **Nothing interactive on the floor.** Igloo's cursor moves across a flat 2D canvas where the floor is a separate square under only part of the screen strip, so the pointer can't move naturally onto the floor. The floor is scenery only. Keep all clickable objects and panels on the screen band (roughly −20° to +20° from eye level).
- **Floor orientation:** standard equirectangular output is correct (other workspaces and this page agree once Igloo is set up). Keep a `?floorspin=1` URL escape hatch that rotates only the floor region 180° in the projection shader, but default it off. Don't build floor calibration UIs.
- **It's a circle, not walls.** In instructions, describe positions by what's on screen ("below the door", "at Alex's desk"), never "the right-hand wall".
- No F-keys or Escape for facilitator controls (Escape also stops Igloo casting). Put a facilitator menu behind a clickable in-scene object (e.g. a wall clock): pause, +5 min, sound, restart (click twice), show answers (click twice). Win/lose screens get a "Play again" button.

## Delivery format
- **One self-contained offline HTML file.** Bundle three.js (pinned version, e.g. 0.170.0) with esbuild into an IIFE, inline it into an HTML template (escape `</script`). No CDN, no server, no internet needed.
- **Output a 2:1 equirectangular image** filling the window. Render the 3D world with a `CubeCamera` (HalfFloat cube target, ~1536 default, `?cube=2048` for 8K), then a full-screen shader maps each output pixel to a direction: `lon=(u-.5)*2π+yaw, lat=(v-.5)π, d=(cos lat·sin lon, sin lat, −cos lat·cos lon)` (0° = −z = front, clockwise from above).
- **Bloom** via EffectComposer + UnrealBloomPass + OutputPass. Use `NoToneMapping` so UI panels keep exact colours; set the bloom threshold to ~1.0 and keep panel/screen colours ≤0.93 so white UI doesn't glow; emissive lights and LEDs use HDR colours >1.
- **Laptop preview mode** (auto when aspect < 1.95, or `?mode=preview`): wrap the output texture onto a 3D cylinder + floor and let the user drag to look and click. `?mode=igloo` forces Igloo output. F2 toggles, F3 gives an outside view.
- **Loading on the Igloo:** every game is reached through the launcher, so there is nothing to copy. The ICE WebView points at `https://bfc-chrisgreen.github.io/igloo-content/?mode=igloo&cube=2048&remote=8800` (or the offline copy, `file:///C:/IglooContent/igloo-content/Built-Games/index.html?mode=igloo&cube=2048`); Resolution 7680 x 3840; Dynamic Browser Resolution off; Custom FPS 60 if offered; Effects > Add Effect > True Perspective. Troubleshooting URL options: `&bloom=0` if it stutters, `&yaw=90` to rotate the scene.

## Publishing (always do this for a new game, without being asked)
A new game is not finished until it is in the launcher and on the website. The `Publish games` GitHub Actions workflow (`.github/workflows/publish-games.yml`) does the build and publishing on every push to `master`, so the session only has to register the game and get it onto `master`:
1. Source in `web/games/<id>/` (copy the closest game; keep `allgames.js`, the `HOME_AT` hook and the Igloo Remote adapter in `main.js`).
2. An entry in `web/games.json` (id, title, about, length, plus printables/guides if any). The workflow fails if a folder in `web/games/` has no entry.
3. An icon function in `web/icons/make_icons.py`.
4. Build and test locally (`cd web && npm install && npm run icons && npm run package`), then commit the source and `Built-Games/` together.
5. Push straight to `master` (everyone, contributors included, no branch or pull request). The workflow then rebuilds `Built-Games/`, publishes the site and the Igloo PC's self-updating copy picks it up. Check the "Publish games" run succeeded (`gh api repos/BFC-ChrisGreen/igloo-content/actions/runs?per_page=1`).
6. In the reply, give the direct links: `https://bfc-chrisgreen.github.io/igloo-content/Built-Games/<id>.html` and `https://bfc-chrisgreen.github.io/igloo-content/Built-Games/Desktop%20versions/<id>-desktop.html` (live a couple of minutes after the merge).

## Interaction pattern
- Map a click from page coordinates to a world direction using the inverse of the projection (equirect formula above; in preview, ray from the preview camera). Raycast against invisible hitbox meshes (`visible=false` still raycasts).
- Clicking an object opens a **close-up panel**: a 1600x1000 canvas texture on a plane ~2.4 m wide at 2 m, placed horizontally towards the object at eye level, `depthTest:false`, with a dimming sphere behind. Use an immediate-mode GUI: `ui.region(x,y,w,h,id,fn)` registers click/hover areas each redraw; close button top-right; clicking outside closes (unless `noClose`).
- Draw an in-scene reticle where the page thinks the pointer is, plus a hover label (`?cursor=0` hides the reticle).
- In-world monitors mirror their app by drawing the same app into a smaller canvas (stub ui) every ~0.5 s.
- Audio: synthesised WebAudio beeps; unlock on first click.

## Phone controllers (QR multiplayer)
Players can join a game on their phones by scanning a QR code on the wall. The service is `multiplayer/` in this repo, deployed on Railway; `multiplayer/README.md` is the protocol reference. Read it, and copy the pattern in `web/games/fruit-frenzy/src/main.js`.
- **Who does what:** the Igloo page is the host and runs all the rules, timing and scoring. The server only makes rooms and QR codes, admits players and relays their input. Phones get a generic controller page from the server, so a new game usually needs no phone code.
- **Controller types:** `buttons` (1 to 8 labelled buttons; per-player team, role, buttons, hint and score set by the host with `{"type":"player",…}`), `motion` (tilt pointer: `{type:'motion',id,x,y,slice}` with x and y from 0 to 1), `relay` (free-form JSON both ways, host→phone ≤16 KB with `{type:'to',id,data}`, phone→host ≤2 KB, with the game's own phone view in `multiplayer/public/views/<view>.js`; see BACKDOOR) and `the-grid` (server simulation, only for The Grid). A new controller type means a module in `multiplayer/games/`, registered in `server.js`, plus its phone view; prefer `buttons` or `motion` where they fit.
- **Flow:** connect `wss://<railway origin>/ws` → send `{"type":"host","game":"buttons","title":…,"buttons":[…]}` → show `qrUrl` and the room code in a lobby with the roster from `state` messages → `start` → handle `input` (or `motion`) messages → `finish` → `lobby` for the next round. Rejoin after a dropped connection with the same `room` and `token` (kept in sessionStorage).
- **Rules learned so far:** the display must be served from GitHub Pages (the server refuses `file://` displays); always offer a solo or mouse mode when there's no server; admission closes when a round starts; up to 40 players a room (8 for motion); nicknames only, no accounts; rooms vanish on a Railway redeploy, so never push `multiplayer/` changes during a session.
- **Lobby on the wall:** QR big enough to scan from across the room (within the -20° to +20° band, never on the floor), the room code beside it, the joined names, and a Start button the facilitator clicks from the Surface.
- **Testing:** run the service locally (`cd multiplayer && npm ci && npm start`, port 3000, or 3814 for the Fruit Frenzy `?test` route) and drive phones from Playwright pages or plain `ws` clients; `multiplayer/server.test.js` shows how.

## Text must fit its container
- Use a `fitT` helper that shrinks the font until the text fits a max width, for every button label, sign, sticky note and single-line label. Use wrapping for paragraphs, and lay out stacked items from measured line counts, not fixed spacing.
- Before delivering, run an audit: monkeypatch `fillText` to log any text extending past its canvas, and render every panel/texture to PNG contact sheets and look at them.
- Don't give away puzzle answers in UI labels (e.g. don't say "coded letter (from the whiteboard)").

## Visual quality
- Realistic rooms are achievable procedurally: canvas-noise textures (plaster, carpet tiles, wood, ceiling tiles), `RoomEnvironment` PMREM at low intensity, a few point lights placed ~0.75 m below the ceiling (not at it, to avoid hotspots), soft radial-gradient contact shadows under furniture, lots of small props. Check that planes aren't hidden inside their frame boxes.

## Testing (cloud container)
- Playwright Chromium with `--use-angle=swiftshader --enable-unsafe-swiftshader`; use low `cube` (256–512) for speed. Expose a `window.__x` test hook with `clientOf(id)` (object → page coords via the inverse mapping) and `panelClient(px,py)` (panel canvas coords → page coords), then play the whole experience with real `page.mouse.click` calls. Capture panel canvases via `toDataURL`.
- Frames are slow in swiftshader, so the game clock runs slower than real time: test timeouts by setting state directly.

## Puzzle/teaching design that worked
- Tie each puzzle to a real lesson (phishing, weak passwords from personal facts, Caesar cipher, USB baiting, firewall logs + asset register → isolate the infected host).
- A voicemail intro that frames the story, two-tier hints on an in-scene phone, time penalties for wrong answers, and a "What you practised" summary on the win screen.
- Provide an answer sheet in the reply and behind the facilitator menu.