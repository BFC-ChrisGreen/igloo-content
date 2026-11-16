# First steps

## 1. Set up (you, once)

1. Install Git (with Git LFS) and run `git lfs install` once.
2. In this folder: `git init`, then commit everything.
3. Unity Hub: install **Unity 6 LTS** with Windows Build Support. Create a **Universal 3D (URP)** project at `unity/IglooUnity`.
4. In the project: *Edit > Project Settings > Editor*: Asset Serialization **Force Text**, Version Control **Visible Meta Files**.
5. Install packages: Input System, TextMeshPro (Essentials), Test Framework. Claude Code can add Klak Spout for you.
6. Commit again, then open Claude Code in this folder.

You do **not** need Igloo's toolkit to start. Ask Igloo support for "Igloo Unity Toolkit v2" anyway: when it arrives it can be swapped in behind the IglooRig prefab.

## 2. Prompts to give Claude Code, in order

1. "Read CLAUDE.md and the igloo-unity skill. Add Klak Spout from the jp.keijiro scoped registry, then build the free IglooRig: cubemap to equirect to Spout, a preview mode for my laptop, and pointer-to-world raycasting. Add a test scene with numbered cubes every 45 degrees round the room."
2. Try the test scene on the Igloo yourself: add the Spout sender as a source in ICE, check 0 degrees is at the front, and clicks land where the cast mouse is.
3. "Build the rest of IglooCore: IglooClickable with hover labels and a reticle, the IglooPanel world-space UI with shrink-to-fit text, the facilitator menu with hooks, and a BuildScript. Add edit-mode tests, including the text overflow test."
4. "Build IglooCore audio: buses, azimuth placement, a master limiter, speaker test, direction test, subtitles at the front and back."
5. "Make a Launcher scene that lists every game with its icon."
6. "Port Defuse from web/games/defuse to Unity at much higher quality: a real 3D bunker, the bomb modules as proper 3D objects, the same rules (bomb.js) in C# with tests, and the printed manual generated from the same data."
