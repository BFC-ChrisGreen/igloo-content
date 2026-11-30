import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('template.html', 'utf8').replace('/*BUNDLE*/', () => js);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/defuse.html', html);
writeFileSync('dist/defuse-desktop.html', html.replace('<title>', '<script>window.DEFAULT_MODE = "desktop";</script><title>').replace(/<title>[^<]*<\/title>/, '<title>Defuse (desktop)</title>'));
console.log('built', (html.length / 1024).toFixed(0), 'KB');

const m = await build({ entryPoints: ['src/manual.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none' });
writeFileSync('dist/defuse-manual.html', readFileSync('manual.html', 'utf8').replace('/*BUNDLE*/', () => m.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')));
console.log('built manual');
