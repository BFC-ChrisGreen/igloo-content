# BACKDOOR: facilitator notes

A two-player co-op heist, about 15 minutes. Halcyon Dynamics keeps HALO, an AI core, in a vault on the 40th floor of its tower. The **thief** is inside: the Igloo walls are the thief's eyes. The **hacker** is on a phone with a live CCTV map of the floor and runs every camera, laser and lock. Neither can win alone: the thief finds the clues, the hacker cracks the locks, and they have to talk the whole time.

Builds: `backdoor.html` (Igloo) and `backdoor-desktop.html` (projector or big screen).

## Setting up

1. Open BACKDOOR from the **Igloo Games launcher on the website** (https://bfc-chrisgreen.github.io/igloo-content/). Phones only work from the website, not from an offline `file:///` copy.
2. The lobby screen in front shows a QR code and a room code. Everyone scans it and picks a role on their phone:
   - **HACKER**: the live map and the minigames. One is normal; two can share the job.
   - **THIEF**: the phone becomes a joystick (left pad moves, right pad turns, buttons for USE, CROUCH and TORCH). Only one thief.
   - **LOOKOUT**: everyone else. They see the live map, read-only, and can warn the crew.
3. **Controller (optional):** a gamepad on the Igloo PC also drives the thief: left stick moves, right stick turns, A uses or reads, B crouches, Y switches the torch. It works alongside a thief phone.
4. Press **START THE HEIST** on the lobby screen (it needs a hacker first).

**No phones, or no internet?** Choose **Hacker on the Surface** in the lobby. The hacker's pad then appears on the big panel behind the thief and is used with the Surface mouse; the thief uses the controller. Without that option, the panel behind shows the lookout map so the room can follow along.

## The route and the four hacks

The hacker taps a lock on the map to start its hack. A wrong answer raises the alert and locks that terminal for a few seconds.

| Door | Hack | Where the answer comes from |
|---|---|---|
| Security gate (lift lobby → office) | **Rewire**: turn tiles until power runs from IN to OUT, against a timer | Nothing to find: it's a warm-up for the hacker |
| Exec suite (end of the corridor) | **Password**: build it from a word, a number and a symbol | Three clues in the open office: the **photo** on the PA's desk (the dog's name), the **plaque** by the windows (the founding year) and the **sticky note** on the printer (the symbol). Password = dog + year + symbol, e.g. `Mango2011$` |
| Server room (from the exec suite) | **Port knock**: tap four ports in order | The **whiteboard** in the exec suite. It mixes service names and port numbers, so the hacker has to match them on the pad |
| Vault (far end of the server room) | **Binary lock**: switch on the bits that add up to a value | The **vault panel** on the wall beside the vault door shows the value in decimal |

On the way:

- **Guards** patrol the office and the server room. If one sees the thief the alert rises; at full alert the thief goes back to the last safe spot and the crew loses 30 seconds. Crouching behind desks hides the thief from guards.
- **Cameras** (red cones on the map) raise the alert too. The hacker taps a camera to **loop** it for 15 seconds, but a looped camera also stops showing guards on the map.
- **Lasers** in the corridor and at the vault: the hacker cuts them for 8 seconds, then they need 12 seconds to rearm. The thief has to call "now".
- **Phones**: the hacker can ring an office or server-room phone to pull the nearest guard away.

## The finale: lockdown

Taking HALO triggers a lockdown. The **security gate and the server-room door reseal**, the lasers rearm and the guards hunt for wherever a camera last saw the thief. The crew has **80 seconds** to reach the lift. To reopen a sealed door the hacker solves a quick rewire; looping cameras keeps the guards guessing. Being caught during the lockdown ends the game.

## Facilitator menu

Click the small **OPS** button behind the thief (on the projector version it sits low on the right). It has pause, add 2 minutes, Surface hacker on or off, open the next door (if a crew is stuck), restart with new answers (click twice), sound settings and **show the answers** (click twice): the password and where each part comes from, the knock order, and the vault value in decimal and binary. The Igloo Remote shows the same steps and answers.

## What you practised

The end screen lists these; they make a good debrief.

- **Circuits**: routing power from an input to an output.
- **Passwords**: a pet's name, a year and a favourite symbol are easy to guess from things people share. Long passphrases and a password manager are better.
- **Ports**: services listen on numbered ports (SSH 22, DNS 53, HTTP 80, HTTPS 443, RDP 3389…).
- **Binary**: place values double from the right (1, 2, 4 … 128).
- **Teamwork**: say exactly what you see, read numbers back, agree a word for "go".

## Troubleshooting

- **"The phone server needs updating for BACKDOOR"**: the Railway service hasn't been redeployed with the `relay` room type yet. Use Hacker on the Surface until it has.
- **Phones dropped out mid-game**: a Railway restart or deploy clears every room. Rescan the QR code; the wall reconnects by itself and remembers roles. Don't push changes to `multiplayer/` during a session.
- **"Phones work from the Igloo Games website"**: the game was opened from a local file. Open it from the launcher on the website instead, or use Hacker on the Surface.
- **The thief won't move**: check the controller on the lobby screen (press a button to wake it), or pick THIEF on a phone.
