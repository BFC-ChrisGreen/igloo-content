// Builds the launcher (Built-Games/index.html) with the game list from ../games.json and the icons
// from ../icons/out/ baked in, so it works offline as one file.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';

const { games } = JSON.parse(readFileSync('../games.json', 'utf8'));
const list = games.map((g) => {
  const f = `../icons/out/${g.id}.svg`;
  if (!existsSync(f)) console.warn(`launcher: no icon for ${g.id} (run npm run icons)`);
  return { id: g.id, title: g.title, about: g.about, length: g.length, svg: existsSync(f) ? readFileSync(f, 'utf8') : '' };
});
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none' });
// the Igloo Games logo (made by web/icons/make_icons.py)
const logoFile = '../icons/out/igloo-games-logo.svg';
if (!existsSync(logoFile)) console.warn('launcher: no logo (run npm run icons)');
const logo = existsSync(logoFile) ? readFileSync(logoFile, 'utf8') : '';
const js = (`window.GAMES=${JSON.stringify(list)};window.IGLOO_LOGO=${JSON.stringify(logo)};` + r.outputFiles[0].text).replace(/<\/script/gi, '<\\/script');
const markFile = '../icons/out/igloo-games-mark.svg';
const favicon = existsSync(markFile) ? `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${Buffer.from(readFileSync(markFile)).toString('base64')}">` : '';
const html = readFileSync('template.html', 'utf8').replace('/*BUNDLE*/', () => js).replace('</title>', () => '</title>\n' + favicon);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log('built launcher', list.length, 'games', (html.length / 1024).toFixed(0), 'KB');
