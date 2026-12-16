import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

// The phone server's address is shared with The Grid and Fruit Frenzy.
const domain = readFileSync('../the-grid/railway-origin.txt', 'utf8').split('#')[0].trim();
if (domain && !/^https:\/\/[a-z0-9-]+\.up\.railway\.app$/.test(domain)) throw Error('Invalid Railway origin');
// Kanit (headings) and IBM Plex Mono (readouts), both OFL, shared with The Grid
const fonts = JSON.parse(readFileSync('../the-grid/src/fonts.json', 'utf8'));

const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none',
  define: { __RAILWAY__: JSON.stringify(domain) } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('template.html', 'utf8').replace('KANITSRC', fonts.kanit).replace('MONOSRC', fonts.mono)
  .replace('/*BUNDLE*/', () => js) + '<!--' + fonts.licenses + '-->';
mkdirSync('dist', { recursive: true });
writeFileSync('dist/neon-shift.html', html);
writeFileSync('dist/neon-shift-desktop.html', html.replace('<title>', '<script>window.DEFAULT_MODE = "desktop";</script><title>').replace(/<title>[^<]*<\/title>/, '<title>Neon Shift (projector)</title>'));
console.log('built', (html.length / 1024).toFixed(0), 'KB');
