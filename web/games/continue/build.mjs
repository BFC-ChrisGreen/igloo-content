import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

// The phone server's address is shared with The Grid and Fruit Frenzy.
const domain = readFileSync('../the-grid/railway-origin.txt', 'utf8').split('#')[0].trim();
if (domain && !/^https:\/\/[a-z0-9-]+\.up\.railway\.app$/.test(domain)) throw Error('Invalid Railway origin');

// the wall: one offline HTML file (Igloo and projector versions)
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none',
  define: { __RAILWAY__: JSON.stringify(domain) } });
const fonts = JSON.parse(readFileSync('../the-grid/src/fonts.json', 'utf8'));
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('template.html', 'utf8').replace('KANITSRC', fonts.kanit).replace('MONOSRC', fonts.mono).replace('/*BUNDLE*/', () => js) + '<!--' + fonts.licenses + '-->';
mkdirSync('dist', { recursive: true });
writeFileSync('dist/continue.html', html);
writeFileSync('dist/continue-desktop.html', html.replace('<title>', '<script>window.DEFAULT_MODE = "desktop";</script><title>').replace(/<title>[^<]*<\/title>/, '<title>CONTINUE? (projector)</title>'));

// the phones: the relay room loads this from the multiplayer service (multiplayer/public/views/).
// Pushing a change to it redeploys the Railway service, which drops live rooms.
const p = await build({ entryPoints: ['src/phone.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2019', legalComments: 'none' });
const views = '../../../multiplayer/public/views/';
const phoneJs = '// CONTINUE? phone view. GENERATED from web/games/continue/src/phone.js by its build.mjs: do not edit.\n' + p.outputFiles[0].text;
const phoneCss = '/* CONTINUE? phone view. GENERATED from web/games/continue/src/phone.css: do not edit. */\n' + readFileSync('src/phone.css', 'utf8');
let old = ''; try { old = readFileSync(views + 'continue.js', 'utf8'); } catch (e) { /* first build */ }
if (old !== phoneJs) writeFileSync(views + 'continue.js', phoneJs);
writeFileSync(views + 'continue.css', phoneCss);
console.log('built', (html.length / 1024).toFixed(0), 'KB, phone view', (phoneJs.length / 1024).toFixed(0), 'KB', old === phoneJs ? '(unchanged)' : '(updated)');
