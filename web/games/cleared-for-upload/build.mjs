import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('template.html', 'utf8').replace('/*BUNDLE*/', () => js);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/cleared-for-upload.html', html);
writeFileSync('dist/cleared-for-upload-desktop.html', html.replace('<title>', '<script>window.DEFAULT_MODE = "desktop";</script><title>').replace(/<title>[^<]*<\/title>/, '<title>Cleared for Upload (desktop)</title>'));
console.log('built', (html.length / 1024).toFixed(0), 'KB');
