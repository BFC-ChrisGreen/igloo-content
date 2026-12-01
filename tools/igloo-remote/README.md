# Igloo Remote

A small Windows program that runs on the Igloo PC and puts a **trackpad, facilitator screen and DM screen** for the Igloo games on a Surface, phone or tablet on the same network. No Cast Mouse needed.

- **Trackpad:** drag to move the pointer on the wall, tap to click (moves are coalesced to one per frame, so heavy scenes don't lag).
- **Movement pad:** a thumb stick and turn buttons beside the trackpad, for games where the players walk round (Lockdown: Head Office).
- **Facilitator:** timer, pause, ±time, restart, messages to the wall, step progress with hints and blurred answers, game-specific actions.
- **The Hollow Crown:** live DM panel, script view, follow-the-scene and combat stat pins.
- **Skins:** each game gets its own themed console (`skin/`). Defuse, MAYDAY and Torchlight have full skins; others have colour themes.

Setup and session steps for staff are in [USER-GUIDE.txt](USER-GUIDE.txt). The ready-built `Igloo Remote.exe` is on the [Releases](../../releases) page.

## How it works

```
Game (WebView on Igloo PC) ──ws://127.0.0.1:8800/ws?role=game──┐
                                                                ├─ Igloo Remote.exe (relay, port 8800)
Surface / phone (browser) ───ws://IGLOO-PC:8800/ws?role=fac&pin=──┘
```

- Games may only connect from the PC itself (loopback). Surfaces need the 4-digit room PIN from `igloo-remote-pin.txt` (created on first run).
- With the PIN alone a Surface is **trackpad only**: the relay forwards only `pointer`/`pointerto`/`tap`/`about` from it and sends it only `about`. Sending `{cmd:'unlock', code}` with the facilitator passcode (default `1471`, stored in `igloo-remote-facilitator-code.txt`) unlocks state, answers, controls and the DM screen for that connection; `{cmd:'lockfac'}` locks it again. `/script.json` also needs `?code=`.
- The relay forwards Surface commands to every connected game and game messages to every Surface, and remembers the last `about`/`state` for late joiners.
- Pure Go standard library (own RFC 6455 WebSocket in `ws.go`). Windows QuickEdit is disabled at start-up so clicking the console can't freeze it.

## Opening the launcher when nothing is running

With no game connected, the Surface shows a power button (the waiting screen). It sends `{cmd:'openlauncher'}` (allowed with the room PIN alone). The relay (`ice.go`) logs in to the Igloo Core Engine API with `apikey?value=<key>` and checks ICE answers `app/ping`. ICE's documentation doesn't say how messages end, so with `terminator=auto` it tries TCP 10000 with a newline, a null byte and CRLF, then UDP 10001, and uses the first that answers. It then sends `session/load?name={session}` (`session/load` also takes `id`, the session's UUID). Everything ICE replies is printed in the console. To close it again, the launcher's Close button (click twice) or its "Close the games" action on the Surface sends `{type:'closeice'}` from the launcher; the relay sends the `close=` message (default `session/clear`) the same way and answers the launcher with `{type:'iceclose', ok, text}`. The settings are in `igloo-remote-ice.txt` next to the exe, created on first run and git-ignored because it holds the ICE key.

## Game protocol

Games include `game-connector/igloo-remote.js` and call `connectRemote(E, adapter)`:

| Direction | Message |
|---|---|
| game → Surface | `{type:'about', id, title, caps:{trackpad, facilitator}, theme?}` |
| game → Surface | `{type:'state', phase, timer:{left,total,label}, untimed, caps:{pause,time,restart}, steps:[{name,done,hints,answer}], info:[[k,v]], actions:[{id,label,confirm}], note}` (every second) |
| Surface → game | `{type:'cmd', cmd:'pointer', dx, dy}` · `pointerto` · `tap` · `pause{on}` · `time{sec}` · `restart` · `say{text}` · `action{id}` · `about` |
| Surface → game | Movement pad, for games that pass `move()` to `connectRemote` (`caps.move`): `{type:'cmd', cmd:'move', x, y}` (-1 to 1, y = forward) about 10 times a second while the stick is held and `x = y = 0` on release, and `{cmd:'turn', d}` (-1, 0 or 1) while a turn button is held. Students can use it without the facilitator passcode. |

`phase` is one of `intro`, `playing`, `paused`, `won`, `lost`. The connector turns trackpad commands into ordinary pointer events and shows `say` messages as a banner at four points round the wall. Desktop builds only connect with `?remote=8800`; `?remote=0` turns it off.

## Adding a skin

Add an entry to `skin/themes.js` keyed by the game's `id` (tag, colour vars, wording, phase names, presets, optional `timer(el, timer, state)` renderer) and CSS scoped to `[data-theme=<id>]` in `skin/themes.css`. Fonts live in `skin/fonts/` (OFL licensed, from Fontsource and DSEG).

## Build

```
GOOS=windows GOARCH=amd64 go build -ldflags "-s -w" -o "Igloo Remote.exe" .
```

Everything (page, skins, fonts, Hollow Crown script) is embedded in the exe.
