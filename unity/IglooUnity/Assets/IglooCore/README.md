# IglooCore

Shared by every game: the Igloo rig, clicking, world-space UI and panels, the facilitator menu, surround audio and subtitles, scene switching.

## IglooRig (`Prefabs/IglooRig.prefab`)

Drop it in a scene at eye height (1.6 m above the floor), in the centre of the room. One per scene.

- **Preview mode** (default in the editor): normal camera. Drag with the left or right mouse button to look round; click without dragging to click things.
- **Igloo mode** (default in a build): six 90° cameras -> 2:1 equirect (8192 x 4096 in builds, 4096 x 2048 in the editor) -> Klak Spout sender called `IglooUnity`, also shown full-window. In ICE, add the Spout source `IglooUnity`.
- Editor only: **Tab** switches between the two.
- Command line: `-igloo-preview`, `-igloo-equirect`, `-igloo-yaw 30`, `-igloo-fps` (logs frame rate every 10 s to the Player.log), and in the Launcher `-game Lockdown` to skip the menu.
- `igloo-settings.json` next to the .exe (or in `unity/IglooUnity/` in the editor) changes things on the Igloo PC without a rebuild:
  ```json
  { "output": "Igloo", "yawOffset": 0, "floorFlip": 0, "spoutName": "IglooUnity", "faceSize": 2048, "equirectWidth": 8192, "logFps": 0 }
  ```
  Leave out any line you don't want to change.

Conventions (see `Runtime/Rig/IglooMath.cs`): bearing 0 = front of the room = Unity +Z; bearings go clockwise seen from above, so 90 = +X. Use `IglooMath.Place(bearing, distance, height)` and `IglooMath.FaceCentre(bearing)` to put things round the room. Unity's front is +Z, so the direction formula is `(cos lat sin lon, sin lat, cos lat cos lon)` (the web games use -Z).

Capture: `SixCameras` (default) renders six normal URP cameras, so post-processing works. `RenderToCubemap` is there to compare. Don't use vignette or lens effects: they'd be applied to each of the six views and show as seams.

## Clicking

- `IglooClickable` on anything clickable (collider on it or a child): hover label, `interactable`, `onClick`. Its colliders go on the `Interactable` layer.
- `IglooPointer` (on the rig) turns the mouse into a ray from the eye and drives hover and clicks. `ModalRoot` limits clicks to one panel; `IglooAlwaysClickable` exempts things like the facilitator clock.
- `IglooReticle` draws a ring and the hover label in the scene, so it shows in the Igloo too. Turn off with `showReticle`.

## Regenerating

`Igloo > Setup > Run all` (or batch: `-executeMethod IglooCore.Editor.IglooSetup.RunAll`) rebuilds the prefab and `Scenes/IglooRigTest.unity`.

Tests: edit-mode maths tests, and a play-mode test that renders the test scene in Igloo mode, checks the cubes land where the maths says, and saves the picture to `Builds/igloo-rig-test.png`.

## UI, panels and the facilitator menu

- `IglooUI` builds world-space uGUI in code with pixel coordinates (top-left origin). Every text auto-sizes to fit its box; play-mode tests fail if any text is cut off.
- `IglooApp` is a close-up screen (plain C#, 1600 x 1000). `IglooPanelHost.Open(app, bearing)` shows it 1.5 m in front of that bearing (62° wide), dims the room, and closes on an outside click unless the app is `NoClose`. `Changed()` rebuilds it; `IglooUI.LiveText` for timers.
- `IglooFacilitatorMenu` + `IFacilitatorHooks`: pause, add time, skip (two clicks), restart (two clicks), answers (two clicks), sound and speaker tests, levels, pointer ring, back to launcher.

## Audio

- `IglooAudio`: four buses (music, ambience, effects, voice) with level steps; sounds placed by bearing; speaker layout picked from the sound card (stereo, quad, 5.1, 7.1) or set in the menu; turn sound in 15° steps; speaker test and direction test (with `IglooMarker`).
- `IglooLimiter` on the listener: +6 dB and a hard ceiling, so rooms are loud enough without clipping.
- Voice lines (`VoiceLine`) in Plain / Phone / PA / Evil styles, with `IglooSubtitles` at the front and back of the room.
- `IglooSynth` for procedural placeholder sounds; `IglooTensionMusic` for generative music driven by an intensity value.

## Performance (360° mode)

Everything renders six times (one per face), so shadows, SSAO and post cost six times as much. Keep shadow-casting lights to two or three, avoid vignette and lens effects (they'd show at the face edges), and check with `-igloo-fps`. On an RTX 5070 laptop Lockdown runs at about 60 fps at 8192 x 4096. If the Igloo PC is slower, set `"faceSize": 1536` in `igloo-settings.json`.
