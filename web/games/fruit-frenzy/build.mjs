import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs';
const file=f=>read(f,'utf8');
const grid='../the-grid/';
const font=JSON.parse(file(grid+'src/fonts.json'));
const logo=file(grid+'public/index.html').match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)[0];
const domain=file(grid+'railway-origin.txt').split('#')[0].trim();
if(domain&&!/^https:\/\/[a-z0-9-]+\.up\.railway\.app$/.test(domain))throw Error('Invalid Railway origin');
const scripts=file('../../../multiplayer/public/motion.js')+'\n'+['allgames','igloo-remote','fruit','main'].map(n=>file('src/'+n+'.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
const html=file('template.html').replace('FONTSRC',font.kanit).replace('BFCSRC',logo)
 .replace('/*CODE*/',()=>('(()=>{const DOMAIN='+JSON.stringify(domain)+';\n'+scripts+'\n})();').replace(/<\/script/gi,'<\\/script'))+'<!--'+font.licenses+'-->';
mkdirSync('dist',{recursive:true});
for(const variant of ['','-desktop'])writeFileSync('dist/fruit-frenzy'+variant+'.html',html);
