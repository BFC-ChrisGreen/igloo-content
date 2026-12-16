# Igloo Multiplayer

One Railway service handles the QR codes, rooms and phone controllers for multiple Igloo games. Keep the display and launcher on GitHub Pages. Opening Railway directly shows the phone join screen.

## Deploy once

Create a separate service called `igloo-multiplayer` inside the existing Railway project. Leave the DND service, its variables and storage unchanged.

| Service setting | Value |
|---|---|
| Repository | BFC-ChrisGreen/igloo-content |
| Branch | master |
| Root Directory | /multiplayer |
| Railway Config File | /multiplayer/railway.json |
| Watch Paths | /multiplayer/** |
| Build | Automatic Node.js detection |
| Start | npm start |
| Health check | /health |
| Replicas | 1 |

Generate an HTTPS domain. The service listens on Railway's PORT. Check that `/health` returns `ok` and the domain opens a join form. Railway supplies the domain automatically. Only set PUBLIC_URL to the exact public HTTPS origin if a proxy or custom domain gives the wrong QR destination. HOST_ORIGIN optionally overrides the default display origin of `https://bfc-chrisgreen.github.io`.

## Connect a display

- For The Grid, put the public Railway HTTPS origin (without a trailing slash) in `web/games/the-grid/railway-origin.txt` and publish the Pages build. The existing Connect to Railway button also works for one browser. A saved browser preference takes priority over the built-in default.
- The display opens a secure WebSocket at `/ws` and requests a room. Show the returned qrUrl in an image. It encodes the Railway phone page and room code. A player scans, optionally enters a nickname and taps Join room.
- Keep the host token in session storage, scoped to the game and domain. Resume with the same host message plus the room and token. Never include the host token in a QR or share it with a phone.
- Admission closes when a round begins. Return to the lobby for new players. Disconnected players can rejoin with their token during play. An absent host pauses play and the server removes the room after five minutes. Idle disconnected lobby seats expire after 30 seconds.
- Keep one replica. Live rooms and scores are held in memory and clear on a restart or deployment. Use nicknames. Anyone with an active room code can join an open lobby. The service has no student accounts or database.

## Add a button-based game

Keep the rules and display in the GitHub Pages game. Use the shared controller for up to eight labelled buttons per phone. An example first message is below.

```json
{"type":"host","game":"buttons","title":"Flight crew","buttons":["Ready","Wait"]}
```

The host receives a hosted message with room, token, qrUrl and joinUrl, followed by state messages containing the roster. Each player has a server-assigned id. The following messages are sent by the host.

| Message | Effect |
|---|---|
| `{"type":"configure","buttons":["A","B","C"]}` | Change the default controls |
| `{"type":"player","id":"…","team":"Blue","role":"Pilot","buttons":["Climb","Dive"],"hint":"Hold altitude","score":5}` | Update any of these fields for one player. Send buttons as null to restore defaults |
| `{"type":"start"}` | Start a round with the connected players |
| `{"type":"pause"}` | Toggle pause |
| `{"type":"finish"}` | Display results and disable inputs |
| `{"type":"lobby"}` | Reopen admission |

The host receives `{"type":"input","id":"…","action":"Climb","round":1}`. The server assigns the identity from the connection and accepts only that player's current labels. Apply game-specific scoring and cooldowns in the display. Each phone gets its own role, controls and score. The display gets the full roster for a leaderboard.

## Workstation panels (`panel`)

For games where every phone is a different workstation (used by Neon Shift). Host with `{"type":"host","game":"panel","title":"…"}`; up to 6 phones. The display owns all the rules and sends each phone what to show:

| Message | Effect |
|---|---|
| `{"type":"player","id":"…","role":"Network Engineer","theme":"#29e0ff","controls":[…],"values":{…},"card":{…},"alert":"warn","hint":"…","score":20}` | Any of these fields for one player. Send only what changed |
| `controls` | Up to 8 of `{"id":"reboot","label":"Reboot Router","kind":"button"}`; kinds are `button`, `switch` (on/off), `dial` (0 to `max`, 2 to 6) and `big` (one huge button, for a big moment) |
| `card` | `{"text":"Hit REBOOT ROUTER","secs":12,"serial":7,"kind":"order"}` shows an order with a draining bar. A new `serial` restarts the bar and buzzes the phone. `kind` is `order`, `incident` (red) or `info` (shown as CITY CONTROL); `null` clears it |
| `alert` | `''`, `ok`, `warn` or `danger` (red pulse round the screen) |
| `{"type":"status","text":"SHIFT 2 · CITY 74%"}` | One line shown on every phone |

The host receives `{"type":"input","id":"…","control":"fans","value":4,"round":1}`. Values are clamped to the control (buttons and big always send 1), and a phone can only press its own controls. Switch and dial positions are remembered on the server, so they survive a reconnect. `start`, `pause`, `finish` and `lobby` work as for buttons; `finish` and `lobby` clear the cards.

## Relay rooms (`relay`)

For games that need more than buttons: the display and each phone swap small JSON messages, and the game brings its own phone page. Used by BACKDOOR.

- Host: `{"type":"host","game":"relay","view":"backdoor","title":"BACKDOOR"}`. `view` must be listed in `VIEWS` in `games/relay.js`, and its files (`public/views/<view>.js` and `.css`) in the allowlist in `server.js`.
- Display to phones: `{"type":"to","id":…,"data":{…}}` for one phone or `{"type":"all","data":{…}}` for every phone, up to 16 KB of JSON. Phones receive `{"type":"data","data":{…}}`.
- Phones to display: `{"type":"input","data":{…}}`, up to 2 KB, arriving at the display as `{"type":"input","id":…,"data":{…},"round":…}`. Phones can send in the lobby too (to pick a role), not only while playing.
- `{"type":"player","id":…,"role":"…"}` labels a phone; `start`, `pause`, `finish` and `lobby` work as in the other room types.
- The phone page (`public/relay.js`) loads the view script, which registers `window.igViews[<view>]` with `show(state, me, send)`, `data(message)` and `hide()`.
- The BACKDOOR view is generated: `web/games/backdoor/build.mjs` builds `src/phone.js` into `public/views/backdoor.js` (and copies `phone.css`). Don't edit it here, and remember that pushing it redeploys this service.

## Server-driven games

The Grid uses the server simulation in games/engine.js. The current Pages host omits game, which defaults to the-grid. Keep the simulation in sync with web/games/the-grid/engine.js when changing its rules. For a new custom simulation, register a module in server.js with init, command, input and publish functions. Optional advance runs 14 times per second. Add the corresponding phone view in public/phone.html, phone.css and phone.js. Only serve public controller files from the explicit allowlist.

## Local checks

Run `npm ci`, `npm test` and `npm start` here with Node.js 22 or newer. The default port is 3000. The tests use temporary local servers, real WebSocket clients and a simulated phone DOM. They include simultaneous rooms, QR generation with HTTPS proxy headers, pause, reconnection, expiry and 40 clients. Run tests without production domain overrides.
