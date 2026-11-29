import {existsSync, mkdirSync, copyFileSync, cpSync, rmSync} from 'node:fs';
const required=['assets/paper.webp','assets/bride.webp','assets/groom.webp','assets/monogram.webp','assets/religious.webp','assets/venue.jpg','assets/venue.mp4','assets/alkanz.woff2','assets/OFL.txt'];
const missing=required.filter(p=>!existsSync(p));
if(missing.length) throw Error('Release blocked; missing assets: '+missing.join(', '));
rmSync('dist',{recursive:true,force:true});mkdirSync('dist');
for(const p of ['index.html','style.css','app.js','config.js','_redirects','_headers','robots.txt'])copyFileSync(p,'dist/'+p);
cpSync('assets','dist/assets',{recursive:true});
console.log('Static wedding release built. Verify all visual and content requirements before sharing links.');
