import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('template.html', 'utf8').replace('/*BUNDLE*/', () => js);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/mayday.html', html);
// desktop edition: same game, ordinary first-person view for a PC or laptop screen
const desk = html.replace('<title>', '<script>window.DEFAULT_MODE = "desktop";</script><title>').replace(/<title>[^<]*<\/title>/, '<title>MAYDAY: Flight NG214 (desktop)</title>');
writeFileSync('dist/mayday-desktop.html', desk);
console.log('built', (html.length / 1024).toFixed(0), 'KB + desktop');
