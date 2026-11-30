// Moving between the launcher (Built-Games/index.html) and the games, all in the same Igloo WebView.
// The master copy is web/launcher/src/allgames.js; each game has a copy in its src/ folder.
//
// The Igloo settings in the address (mode, cube, bloom, yaw, remote...) are carried across, so the
// one WebView set up in ICE for the launcher works for every game. A game opened from the launcher
// gets from=launcher, which turns on its "All games" button.

const KEEP = ['mode', 'cube', 'bloom', 'yaw', 'floorspin', 'remote', 'cursor', 'previewres'];
const Q = new URLSearchParams(location.search);
export const fromLauncher = Q.get('from') === 'launcher';

function carry(extra = {}) {
  const o = new URLSearchParams();
  for (const k of KEEP) if (Q.has(k)) o.set(k, Q.get(k));
  for (const [k, v] of Object.entries(extra)) o.set(k, v);
  const s = o.toString();
  return s ? '?' + s : '';
}
export const gameUrl = (id) => `${id}.html${carry({ from: 'launcher' })}`;
export const homeUrl = () => `index.html${carry()}`;
export function goGame(id) { location.href = gameUrl(id); }
export function goHome() { location.href = homeUrl(); }

// "All games" button for a game's facilitator menu: click once to arm, again within 4 s to leave.
// Draws itself on the menu canvas and registers its own click area, so it works with any game's GUI.
let armed = 0;
export function homeButton(x, ui, X, Y, W = 300, H = 66) {
  if (!fromLauncher) return;
  const on = performance.now() < armed;
  const hover = ui.region(X, Y, W, H, '__home', () => { if (performance.now() < armed) goHome(); else { armed = performance.now() + 4000; ui.dirty && ui.dirty(); } });
  x.save();
  const r = 12;
  x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath();
  x.fillStyle = on ? '#8a2b2b' : hover ? '#2f5f8a' : '#1f3b57'; x.fill();
  x.lineWidth = 3; x.strokeStyle = on ? '#ffb0a0' : '#7fb6e6'; x.stroke();
  const label = on ? 'Click again: all games' : '◀  All games';
  let size = 26; x.font = `700 ${size}px 'Segoe UI', Arial, sans-serif`;
  while (x.measureText(label).width > W - 24 && size > 14) { size -= 1; x.font = `700 ${size}px 'Segoe UI', Arial, sans-serif`; }
  x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(label, X + W / 2, Y + H / 2 + 1);
  x.restore();
}
// keep the menu redrawing while the button is armed, so it can disarm by itself
export const homeArmed = () => performance.now() < armed;
