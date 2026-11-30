import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';

const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// cutscene videos are embedded as data URLs: a file:// video can't be drawn into WebGL (cross-origin)
const vids = {};
for (const id of ['wake', 'king', 'fall', 'dawn']) { const f = `videos/hollow-crown-${id}.webm`; if (existsSync(f)) vids[id] = 'data:video/webm;base64,' + readFileSync(f).toString('base64'); }
const vjs = `window.HC_VIDEOS=${JSON.stringify(vids)};`;
const html = readFileSync('template.html', 'utf8').replace('/*BUNDLE*/', () => vjs + js);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/hollow-crown.html', html);
console.log('built', (html.length / 1024).toFixed(0), 'KB');
