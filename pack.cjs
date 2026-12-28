// Build one double-clickable edition without a local server, CDN or runtime install.
const {readFileSync:read, writeFileSync:write}=require('node:fs');
const {join}=require('node:path');
const file=name=>read(join(__dirname,name));
const data=name=>{
  const mime=name.endsWith('mp3')?'audio/mpeg':'image/webp';
  return 'data:'+mime+';base64,'+file('assets/'+name).toString('base64');
};
const css=file('style.css').toString().replace(/url\(assets\/([\w.-]+)\)/g,(_,name)=>'url('+data(name)+')');
const maps=Object.fromEntries(['bridges','autumn','snow','units','stages'].map(k=>[k,data(k+'.webp')]));
let game=file('game.js').toString();
const src="'assets/'+src+'.webp'";
if(!game.includes(src))throw Error('Check the image loader in game.js');
game=game.replace(src,'embeddedImages[src]');
let out=file('index.html').toString()
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('assets/banner.mp3',data('banner.mp3'))
  .replace('<script src="rules.js"></script>',()=>'<script>'+file('rules.js')+'</script>')
  .replace('<script src="game.js"></script>',()=>'<script>const embeddedImages='+JSON.stringify(maps)+'</script><script>'+game+'</script>');
if(/(?:src|href)="(?!data:|#)|url\(assets\//.test(out))throw Error('External resource left in bundle');
write(process.argv[2]||'Blue-Banner.html',out);
