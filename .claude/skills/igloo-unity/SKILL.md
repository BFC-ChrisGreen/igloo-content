---
name: igloo-unity
description: Use when building or changing a Unity game or experience for the Igloo 360° room in unity/IglooUnity, including IglooCore shared systems and new game scenes.
---

# Building Unity content for the Igloo

The Igloo is a continuous 360° cylinder screen plus a projected floor, driven by Igloo Core Engine (ICE). Players stand in the middle. One person drives everything from a Microsoft Surface through Igloo Control Panel > Cast Mouse. Groups of 4–20 students talk, point and argue; the room is the game.

## Getting the picture into the Igloo

Two interchangeable rigs, both behind one `IglooRig` prefab in IglooCore so games never care which is in use:

- **Free rig (default until Igloo's toolkit is installed).** Render the eye-point camera to a cubemap (`Camera.RenderToCubemap`, HDR, 1024-2048 per face), convert it to a 2:1 equirectangular RenderTexture (`RenderTexture.ConvertToEquirect`, 8192 x 4096 for the Igloo, smaller in the editor), then send that texture to ICE with **Klak Spout** (Keijiro, free, via OpenUPM scoped registry `jp.keijiro`). In ICE, add the Spout sender as a content source. Show the equirect in the Game view too, plus a "preview" mode that renders a normal perspective camera you can drag to look around, for working on a laptop.
- **Igloo Unity Toolkit v2 (optional swap).** If `com.igloo.toolkit` is installed, the IglooRig uses its Igloo Manager instead, which outputs an 8000 x 4000 equirectangular to ICE over Spout. Follow its docs; don't guess its API.
- Conventions (both rigs, same as the web games): 0° is the front of the room, angles go clockwise seen from above, the rig origin is eye height, the floor is about 1.6 m below eye level and is scenery only. Equirect mapping: `lon = (u - 0.5) * 2π + yaw`, `lat = (v - 0.5) * π`, direction `(cos lat · sin lon, sin lat, -cos lat · cos lon)`.
- Keep a `yaw` offset setting so the scene can be turned to match the room, and a floor-flip option (default off).

## Input

- **Mouse first.** Assume only the cast mouse reaches the build: pointer position and clicks. Keystrokes may not arrive.
- Pointer to world: on the free rig, turn the pointer's position in the window into (u, v), then into a direction with the equirect mapping above, then raycast from the rig origin. On the Igloo toolkit, use its crosshair/pointer system. Either way, raycast against colliders. Put clickable objects on an `Interactable` layer with an `IglooClickable` component (hover label, click event, enabled state).
- Show an in-scene reticle where the build thinks the pointer is, and a hover label beside it. Make the reticle optional.
- Controllers (Input System, gamepad) are an extra. The start screen shows controller status and lights up buttons as a built-in test. Always provide a mouse-only fallback.
- Keyboard shortcuts are for testing in the editor only.

## Layout rules

- Interactive things sit in the screen band, roughly -20° to +20° from eye level, 2–3 m from the centre.
- Nothing interactive on the floor.
- Describe positions by landmarks, never "left wall" or "right wall".
- Spread stations round the circle so the group has to turn and talk. Put the main instruction screen at the front (0°).
- Panels the group reads from across the room: large text, high contrast, at least about 40 px cap height at 1080p equivalent.

## UI

- World-space UI (uGUI with TextMeshPro, or UI Toolkit world space if the version supports it). One `IglooPanel` prefab: background, title, close button, outside-click to close unless marked modal.
- Every text field auto-sizes or shrinks to fit. No overflow, ever. Add an editor test that walks every TMP text in a scene and fails on overflow.
- Pop-ups (close-ups, menus) appear in front of where they were opened from, at eye level, about 2 m away.
- Keep UI colours below the bloom threshold; only lamps, LEDs and screens glow.

## Facilitator menu (in every game)

- Opened from an in-scene object (a clock, a small button on a console), never Escape or F-keys (Escape can stop the cast).
- Contains: pause/resume, add time, skip the current step, restart (click twice to confirm), show answers (click twice), sound on/off, speaker test, direction test, turn the sound by 15°, music and effects levels.
- Lives in `IglooCore` with per-game hooks: `IFacilitatorHooks { Pause(); AddTime(); Skip(); Restart(); string Answers(); }`.

## Sound

- The Igloo has surround speakers. Place sounds by azimuth with Unity spatial audio or FMOD; support stereo, 5.1 and 7.1 and pick automatically from the output.
- Earlier games were too quiet. Mix hot, add a limiter on the master, keep voices clear of music.
- Speaker test (each channel by name) and direction test (a ping that circles the room with a visible marker) in the facilitator menu.
- Voice lines show as subtitles at the front and the back of the room. Offline TTS (Piper, en_GB voices) is fine for placeholders.

## Look and quality

- URP. Baked lighting where possible, a few real-time lights for drama. Post-processing: bloom, colour grading, vignette, light film grain to taste.
- Target 60 fps on the Igloo PC. Profile; keep draw calls and real-time shadows modest.
- Use Asset Store or Blender models, PBR textures, and props to make spaces feel lived in. Check every asset's licence before committing.
- Teaching content uses fictional companies, people and data. No real brands, characters or logos except B&FC Group's own.

## Structure of a game

- `Assets/Games/<Name>/Scenes/<Name>.unity`, `Scripts/` (namespace `Igloo.<Name>`), `Art/`, `Audio/`, `Docs/README.md`.
- Game rules as plain C# classes with no MonoBehaviour dependency, so they can be unit tested (edit-mode tests in `Tests/`). Seeded random content so every playthrough differs but can be repeated with a seed.
- Flow: start screen (title, B&FC logo top-left, roles, difficulty, START) → play → win/lose screen with "what you practised" and Play again.
- Register the scene in the Launcher and the build script.
- Printables (manuals, rulebooks) are generated from the same data the game uses, so they never disagree. Put the output in `docs/printables/`.

## Checking your work

- Compile-check in batch mode after every change; fix new errors and warnings.
- Write edit-mode tests for game rules and a play-mode smoke test that loads each scene and clicks through the start screen.
- You can't see the result. End each piece of work with a short list of what Chris should check in the editor and in the Igloo (layout, lighting, legibility from the middle of the room, sound direction).

## Loading on the Igloo

- Build for Windows x64 to `Builds/`. Copy the folder to the Igloo PC (e.g. `C:\IglooContent\Unity\`).
- Run the .exe on the Igloo PC, then in ICE add its Spout sender as a content source (or follow the Igloo toolkit's docs if that rig is in use). Cast Mouse from the Surface and click into the content to focus it.
