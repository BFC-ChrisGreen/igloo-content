# Lockdown (Unity)

Cyber escape room, 15 minutes, 4–20 players, one person on the Surface. Direct remake of `web/games/lockdown` (see `docs/games/lockdown/DESIGN.md`).

## Running it

- In a build: start `IglooContent.exe` and pick **Lockdown** in the Launcher (or run `IglooContent.exe -game Lockdown`).

- Open `Assets/Games/Lockdown/Scenes/Lockdown.unity` and press Play. Drag to look, click to use. **Tab** switches between preview and the 360° view (editor only).
- Rebuild the scene from code: **Igloo > Lockdown > Build scene** (or batch: `-executeMethod Igloo.Lockdown.Editor.LockdownSceneBuilder.Build`). The scene is generated, so make lasting changes in `Scripts/Editor/LockdownSceneBuilder.cs`, not by hand in the scene.
- Facilitator menu: click the **wall clock above the TV** (left of the room, behind you if you face the server room door).

## Where things are (bearings clockwise from the front)

| Bearing | Thing |
|---|---|
| 0° | Server room door, countdown sign, beacon; keypad just right of the door |
| 48° | Server rack with the attack monitor |
| ~80–100° | Alex's desk: PC (inbox), cipher wheel, desk phone |
| ~160–180° | Window with the USB stick on the sill, printer below |
| 202° | Whiteboard |
| ~240° | TV, wall clock above it (facilitator menu) |
| ~260–280° | Sam's desk: PC (lock screen), photo frame; certificate on the wall |
| ~300° | Notice board (asset register) over the filing cabinet |

## Answers

- **Inbox:** report the "Microsoft 365" and "Dan Hughes" emails → IT Security replies with digit **4**.
- **Sam's PC:** password **biscuit2019** (dog in the photo + start year on the certificate) → sticky note: digit **8**.
- **Whiteboard:** VHYHQ, key 3 → SEVEN → digit **7**.
- **Door:** **487**.
- **USB:** hand it in (+30 s). Plugging it in costs 60 s.
- **Kill switch:** 10.0.4.23 phones home to 185.220.101.47:4444 every 30 s → asset register → **RECEPTION-PC**.

Penalties: wrong report 30 s, phishing link 30 s, wrong code 30 s, wrong machine 60 s.

## Code

- `LockdownData.cs`: all content (emails, log, assets, hints, voice text). `LockdownGame.cs`: the rules, no Unity dependency, tested in `Tests/`.
- `LockdownDirector.cs`: wires rules to room, screens, story timeline and sound; facilitator hooks.
- `LockdownRoom.cs`: lighting moods, beacon, door, sign, clock.
- `Apps/`: the close-up screens (same 1600 x 1000 layouts as the web game).
- Sounds are synthesised at start-up (`LockdownSounds.cs`) as placeholders.

## Tests

Edit mode: the rules (`Tests/LockdownGameTests.cs`). Play mode (`Tests/PlayMode/`): plays through to a win, clicks every object, enters 487 on the keypad, and saves pictures to `Builds/snapshots/lockdown/`.

## Printables

`docs/printables/lockdown-facilitator.pdf` (map with bearings, answers, emails, asset register, penalties, story timeline with every voice line, hints, debrief questions). It is generated from the game's data: **Igloo > Lockdown > Write printables** writes the HTML next to it; print it to PDF with Chrome (`chrome --headless --print-to-pdf=... lockdown-facilitator.html`).

## Not done yet / ideas

- Sound effects and music are synthesised placeholders; recorded CC0 sounds would be better.
- Lighting is all real-time (so the moods can change); baked bounce light would look richer but would need care with the mood changes.
- No gamepad support yet (mouse first; a controller would be an optional extra).
