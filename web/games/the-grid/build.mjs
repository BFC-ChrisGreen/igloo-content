// Pages and offline ICE builds use the same host and simulation as the live server.
// All assets required for practice are inline. Only QR play needs Railway.
import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const read=file=>readFileSync(file,'utf8');
const assets=JSON.parse(read('src/fonts.json'));
const css=read('public/host.css').replace('/kanit.woff2',assets.kanit).replace('/mono.woff2',assets.mono);
const engine=read('engine.js').split('module.exports')[0]+'window.LocalEngine=Engine;';
const remote=(await build({entryPoints:['src/main.js'],bundle:true,write:false,format:'iife',target:'es2020',minify:true})).outputFiles[0].text;
const domain=read('railway-origin.txt').split('#')[0].trim();
if(domain && !/^https:\/\/[a-z0-9-]+\.up\.railway\.app$/.test(domain))throw Error('Expected a Railway HTTPS origin without a trailing slash.');
const html=read('public/index.html')
 .replace('<link rel="stylesheet" href="/host.css">',()=>'<style>'+css+'</style><!--'+assets.licenses+'-->')
 .replace(/<script src="\/arena.js"[\s\S]*?<\/body>/,()=>['window.GRID_SERVER='+JSON.stringify(domain),engine,read('public/arena.js'),read('offline.js'),read('public/host.js'),remote].map(s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>').join('\n')+'</body>');
mkdirSync('dist',{recursive:true});
for(const name of ['the-grid','the-grid-desktop'])writeFileSync('dist/'+name+'.html',html);
