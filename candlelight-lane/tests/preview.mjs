// Optional convenience export for local file testing. The static game itself needs no build.
import {readFileSync,writeFileSync,readdirSync,mkdirSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const html=readFileSync('candlelight-lane.html','utf8');
const css=readFileSync('css/styles.css','utf8');
for(const dir of ['js','css'])mkdirSync('dist/site/'+dir,{recursive:true});
writeFileSync('dist/site/index.html',html);
copyFileSync('css/styles.css','dist/site/css/styles.css');
const imports={};
for(const file of readdirSync('js').filter(f=>f.endsWith('.js'))){
  copyFileSync('js/'+file,'dist/site/js/'+file);
  const module=readFileSync('js/'+file,'utf8').replaceAll("from './","from 'lane/");
  imports['lane/'+file]='data:text/javascript;base64,'+Buffer.from(module).toString('base64');
}
const map=JSON.stringify({imports});
const boot="import 'lane/main.js';";
const hash=s=>"'sha256-"+createHash('sha256').update(s).digest('base64')+"'";
const local=html.replace('connect-src',`script-src data: ${hash(map)} ${hash(boot)}; connect-src`)
  .replace('<link rel="stylesheet" href="./css/styles.css">','<style>'+css+'</style>')
  .replace('<script type="module" src="./js/main.js"></script>',
    `<script type="importmap">${map}</script><script type="module">${boot}</script>`);
writeFileSync('dist/Candlelight-Lane.html',local);
console.log('Prepared standalone folder and direct local preview.');
