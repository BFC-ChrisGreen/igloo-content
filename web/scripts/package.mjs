// Fills Built-Games/ at the repo root with everything needed to run the web games without building:
// every game's built HTML, desktop versions, printables, tutor guides, icons and the Igloo Remote.
//
//   cd web && npm run package          (builds every game first, then packages)
//   cd web && node scripts/package.mjs (packages what is already built)
//
// Run `npm run icons` first if you changed an icon. Files are copied over the top; nothing in
// Built-Games is deleted, so a file whose source isn't available here (for example a PDF that
// Git LFS hasn't downloaded) keeps its last committed copy.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync, statSync } from 'fs';
import { dirname, join, basename } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'Built-Games');
const { games } = JSON.parse(readFileSync(join(ROOT, 'web', 'games.json'), 'utf8'));
const warn = [];
let copied = 0;

const isLfsPointer = (f) => { try { return statSync(f).size < 300 && readFileSync(f, 'utf8').startsWith('version https://git-lfs'); } catch (e) { return false; } };
function put(src, destDir, name = basename(src)) {
  const s = join(ROOT, src);
  if (!existsSync(s)) { warn.push(`missing: ${src}`); return false; }
  if (isLfsPointer(s)) { warn.push(`skipped (Git LFS pointer, run "git lfs pull"): ${src}`); return false; }
  mkdirSync(join(OUT, destDir), { recursive: true });
  copyFileSync(s, join(OUT, destDir, name)); copied++;
  return true;
}

for (const g of games) {
  const dist = `web/games/${g.id}/dist`;
  if (!put(`${dist}/${g.id}.html`, '.')) warn.push(`  -> build ${g.id} first (cd web && npm run build)`);
  if (g.desktop !== false) put(`${dist}/${g.id}-desktop.html`, 'Desktop versions');
  for (const p of g.printables || []) put(p, 'Printables');
  if (g.guides && existsSync(join(ROOT, g.guides))) {
    for (const f of readdirSync(join(ROOT, g.guides))) if (/\.(docx|pdf)$/i.test(f)) put(`${g.guides}/${f}`, 'Tutor guides');
  }
  for (const ext of ['svg', 'png']) {
    const icon = `web/icons/out/${g.id}.${ext}`;
    if (existsSync(join(ROOT, icon))) put(icon, 'Icons'); else warn.push(`no ${ext} icon for ${g.id} (cd web && npm run icons)`);
  }
}
if (!put('web/launcher/dist/index.html', '.')) warn.push('  -> build the launcher first (cd web && npm run build)');
put('web/launcher/dist/index.html', '.', 'launcher.html');
put('tools/igloo-remote/Igloo Remote.exe', 'Igloo Remote');
put('tools/igloo-remote/USER-GUIDE.txt', 'Igloo Remote', 'README.txt');
// the launcher's own icon and the Igloo Games logo
for (const ext of ['svg', 'png']) {
  put(`web/icons/out/launcher.${ext}`, 'Icons');
  for (const n of ['igloo-games-logo', 'igloo-games-logo-dark', 'igloo-games-mark']) put(`web/icons/out/${n}.${ext}`, 'Logos');
}
put('docs/bfc-white.png', 'Logos');
put('docs/bfc-colour.png', 'Logos');

// ---------------------------------------------------------------- README
const rows = games.map((g) => {
  const extras = [g.desktop === false ? 'no desktop version' : '', g.printables ? 'print: ' + g.printables.filter((p) => p.endsWith('.pdf') || !g.printables.some((q) => q.endsWith('.pdf'))).map((p) => '`Printables/' + basename(p) + '`').join(', ') : '', g.guides ? 'tutor guide in `Tutor guides/`' : ''].filter(Boolean).join('; ');
  return `| [${g.title}](${g.id}.html) | ${g.about} | ${g.length} | ${extras || '–'} |`;
}).join('\n');
writeFileSync(join(OUT, 'README.md'), `# Built games

Ready-to-run copies of every web game in this repo. Each \`.html\` file is a complete game that works offline: no install, no internet, no server.

**Don't edit these files.** They're generated from the source in \`web/games/\` by \`web/scripts/package.mjs\` (\`cd web && npm run package\`). Change the source, then re-run the package script.

## Games

| Game | What it is | Length | Extras |
|---|---|---|---|
${rows}

## Play online

The launcher is published at **[https://bfc-chrisgreen.github.io/igloo-content/](https://bfc-chrisgreen.github.io/igloo-content/)**. In ICE, use \`https://bfc-chrisgreen.github.io/igloo-content/?mode=igloo&cube=2048&remote=8800\` as the WebView address (same settings as below). It updates by itself a few minutes after anything is pushed to \`master\`.

## Set up once: the launcher

\`index.html\` is a launcher: a ring of every game round the room. Set it up in Igloo Core Engine once and you never need another session. Click a game and it opens in the same WebView; in any game, the facilitator menu has **All games** to come back.

1. Keep this folder on the Igloo PC, e.g. \`C:\\IglooContent\\igloo-content\\Built-Games\\\` (see \`tools/igloo-pc/\` to keep it updated from GitHub automatically).
2. In ICE: **Add Content > WebView**, URL \`file:///C:/IglooContent/igloo-content/Built-Games/index.html?mode=igloo&cube=2048\`.
3. Resolution **7680 x 3840**, Dynamic Browser Resolution **off**, Custom FPS 60 if offered, then **Effects > Add Effect > True Perspective**. Save it. Every game runs inside this one WebView, so they all get these settings.
4. On the Surface: **Igloo Control Panel > Cast Mouse**, then click the WebView once to focus it.

Anything you add to the launcher's address (\`&remote=8800\`, \`&bloom=0\`, \`&yaw=90\`) is passed on to every game. The launcher opens with a short animation (click to skip). Add \`&intro=0\` to turn it off, or \`&alpha=1\` (with **Use Alpha** on the WebView in ICE) to have it fade in over whatever layer is underneath. With Igloo Remote running, **Standby** by the logo (click twice) powers the games down and the Surface's power button brings them back. \`&standby=1\` starts in standby. New games appear in the launcher automatically when this folder is updated.

## Running a single game in the Igloo

1. Copy the \`.html\` file (and \`Igloo Remote/\` if you use it) to the Igloo PC, e.g. \`C:\\IglooContent\\\`.
2. In Igloo Core Engine: **Add Content > WebView**, URL \`file:///C:/IglooContent/<game>.html?mode=igloo&cube=2048\`.
3. Resolution **7680 x 3840**, Dynamic Browser Resolution **off**, Custom FPS 60 if offered.
4. **Effects > Add Effect > True Perspective**.
5. On the Surface: **Igloo Control Panel > Cast Mouse**, then click the WebView once to focus it.

If it stutters add \`&bloom=0\` to the URL. To turn the scene round, add \`&yaw=90\` (any angle). The facilitator menu is behind an object in the scene, usually the wall clock; each game's start screen says where.

## On a normal PC or laptop

Open a file from \`Desktop versions/\` in Chrome or Edge. Drag to look round (or arrow keys), mouse wheel to zoom, click a screen once to zoom in. F1 shows help. The Hollow Crown has no desktop version.

## Igloo Remote (optional)

\`Igloo Remote/Igloo Remote.exe\` is a small Windows server for the Igloo PC (no install). Run it, then open the address it shows on the Surface or a phone on the same network and enter the room PIN. It gives a trackpad for the wall without Cast Mouse, and, with the facilitator passcode, a facilitator screen for any game (timer, pause, extra time, messages to the wall, hints and answers) and the DM screen for The Hollow Crown.

Games only connect to it when loaded with \`&remote=<igloo-pc-ip>:8800\` added to the URL. See \`Igloo Remote/README.txt\`. Its source is in \`tools/igloo-remote/\`.

## Other folders

- \`Printables/\`: manuals, rulebooks, facilitator sheets and character sheets. The HTML versions print to PDF from Chrome or Edge.
- \`Tutor guides/\`: session guides for tutors (Word and PDF).
- \`Icons/\`: an SVG and a PNG for each game, for Igloo home-screen buttons.
- \`Logos/\`: the B&FC Group logo used on start screens.
`);

console.log(`Built-Games: ${copied} files copied`);
if (warn.length) console.log('Warnings:\n  ' + warn.join('\n  '));
