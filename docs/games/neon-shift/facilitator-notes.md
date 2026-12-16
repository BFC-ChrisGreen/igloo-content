# Neon Shift: facilitator notes

**A phone party game for 2 to 6 players, about 10 minutes.** The crew are the night shift in a glass control room high above a cyberpunk city. Each phone becomes one role's workstation. Orders pop up on everyone's phone, but the control they name is usually on somebody else's phone, so the crew has to shout. Nobody needs to know any computing to play: every order names the exact button, switch or dial.

## Running it

- **In the Igloo:** open the Igloo Games launcher from the website (`https://bfc-chrisgreen.github.io/igloo-content/`) and choose Neon Shift. Phones only work from the website version, not the offline copy.
- **On a projector:** open the projector version from the same site (Built-Games, Desktop versions) in Chrome or Edge, full screen, with sound.
- **Joining:** players scan the QR code on the main display (front), type a name and tap Join. Up to 6. When everyone's in, click **START THE SHIFT** on the display.
- **No phones or no signal:** click **PLAY ON THIS SCREEN**. One person runs three crew stations on the main display with the mouse or the Surface.
- **Facilitator menu:** the amber **OPS** badge (behind the crew in the Igloo; under the main display on a projector): pause, skip ahead, add 30 seconds, sound, end the night, back to the lobby.
- The phone server is the shared Igloo Multiplayer service on Railway. If the main display says the phone server needs updating, it hasn't been redeployed since Neon Shift was added.

## How it plays

1. **Briefing:** each player sees their role and controls. The roles are Network Engineer, Cyber Security Analyst, Cloud Engineer and Incident Manager, then Database Admin, Software Developer and Systems Admin as the crew grows.
2. **Three shifts** (about 100 seconds each, getting faster): every player has an order card with a draining bar ("Set COOLING FANS to 4"). Whoever has that control does it. A hit keeps a district lit; a miss darkens one, with flickering neon and police lights.
3. **An incident ends each shift** (40 seconds): one district goes dark and everyone's phone becomes one big button. The steps on the main display must be pressed in order. Pressing out of turn costs time.
4. **Results:** a city rating (Neon Legends, City Savers, Just About, Lights Out), each player's score, an MVP, and what each incident taught.

## The computing in it (for the debrief)

| Incident | The response | What it shows |
|---|---|---|
| Blackout | Alarm, backup power, fail over, check the data, tell the city | Disaster recovery: services run in more than one place |
| Ransomware | Alarm, isolate infected PCs, cut the link, restore a clean backup, patch | Contain, recover, fix: the order matters |
| Traffic flood (DDoS) | Alarm, spot the flood, filter bad traffic, scale up servers, tell the city | Networks and the cloud working together |
| Data-centre fire | Alarm, evacuate, move to a backup region, check the data, tell the city | Business continuity: people first, then systems |
| Bad update | Alarm, roll back, restart servers, check for damage, tell the city | Test changes and be able to undo them |
| Data split | Alarm, fix the connection, pick the true copy, sync, run tests | Keeping copies of data consistent (distributed systems) |

Every incident starts with someone raising the alarm and most end with telling people: that's incident management.

**Questions to ask afterwards**
- Which role did you have, and what does that job really do?
- Why did the incident steps have to go in that order? What if you'd restored the backup before isolating the infected PCs?
- What made the crew work well (or badly) together? How is that like a real support or operations team?
- Where did communication break down? What would you say differently?

## Good to know

- It's built for noise: encourage shouting and pointing.
- With 2 players orders last a little longer and each player gets more of the incident steps.
- If someone's phone drops out, their card on the wall says RECONNECTING; they rejoin by scanning again (their role is kept).
- The City Control announcer's lines show as captions. Recorded voices can be added by running `voices/make.py` (needs Piper).
