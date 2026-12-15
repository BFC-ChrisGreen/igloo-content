# The Grid

Two to 40 riders including bots. A single rider can practise alone. Each phone turns relative to the direction its arrow points. Boost doubles speed briefly and recharges automatically. Crossing the horizontal seam wraps around. A trail or either red rail ends your ride. The last rider wins. A simultaneous wipeout is a draw.

## Run on a laptop

Use Node.js 22+ and run `npm ci`, then `npm start` in this directory. On Windows, Start-Grid.cmd does both. Open http://localhost:3000 in your browser. If the PC has a VPN or several adapters, open the page using the PC's Wi-Fi IPv4 address instead so that the QR code targets the correct adapter. Phones must be able to reach the PC on port 3000. Some campus networks isolate clients. Use Railway in that case.

Scan in the lobby. Add bots using + and −. Start round uses the connected phones. Play on this screen adds a local rider (mouse, arrows or A/D, Space for boost). Watch bots runs a demo. Pause to end a round or return to the lobby to admit new riders. Refreshing the display in the same tab resumes the room for up to five minutes. Restarting the server clears rooms.

## Railway

Deploy the GitHub repository with root directory /web/games/the-grid, branch master, a single replica, npm start and health check /health. Generate a public HTTPS domain. The service uses PORT automatically. Set PUBLIC_URL to the public HTTPS origin only if the QR links use the wrong host or protocol. Open the service URL to host directly. No database or private keys are required. Use nicknames. Anyone with the room code can join while the lobby is open.

## GitHub Pages and Igloo

In the existing launcher choose The Grid. Choose Connect to Railway and enter the service prefix before .up.railway.app. This is remembered on the host browser. To make multiplayer the default for all displays, put the HTTPS origin without a trailing slash in railway-origin.txt before building. If no service is set up, offline practice works immediately. Select Use offline practice to forget a saved server.

The regular launcher is Built-Games/index.html. Built-Games/launcher.html is an identical alias. Mode, cube and remote settings carry over. Use ?mode=igloo for the 2:1 panoramic display, 7680 × 3840, True Perspective, Dynamic Browser Resolution off. The racing strip wraps directly around the cylinder. The floor is decorative. Use Cast Mouse or Igloo Remote. To exit a round use Pause, Lobby, then All games twice.

Run npm test here for the server and simulation tests. From web/ run npm install, npm run icons and npm run package to rebuild the site. The static build includes Kanit and IBM Plex Mono under their embedded OFL licences. Its phone controllers and WebSocket service are served by Railway.
