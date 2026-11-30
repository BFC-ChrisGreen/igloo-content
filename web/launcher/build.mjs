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
const js = (`window.GAMES=${JSON.stringify(list)};` + r.outputFiles[0].text).replace(/<\/script/gi, '<\\/script');
const html = readFileSync('template.html', 'utf8').replace('/*BUNDLE*/', () => js);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log('built launcher', list.length, 'games', (html.length / 1024).toFixed(0), 'KB');
