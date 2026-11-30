import {existsSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import {inflateRawSync} from 'node:zlib';
const media=['paper.webp','bride.webp','groom.webp','monogram.webp','religious.webp','venue.jpg','venue.mp4'];
const font=['kanz-al-marjaan.ttf','FONT-LICENSE.txt','cormorant-regular.woff2','cormorant-italic.woff2','CORMORANT-LICENSE.txt','botanical.svg','host-flourish.svg','garden-corner.svg','garden-sprig.svg','white-gold-corners.svg','white-gold-garland.svg'];
const archive='wedding-media.zip';
const artwork=['envelope-texture.jpg','bride.svg','groom.svg'];
const artworkArchive='wedding-artwork.zip';
const gardenArt=['new-monogram.webp','swan.webp','religious-blessing.webp','religious-ayat.webp','religious-intro.webp'];
const gardenArchive='wedding-garden-art.zip';
const classicalArt=['classical-garden.jpg'];
const classicalArchive='wedding-classical-art.zip';
const textureArt=['pink-floral-texture.jpg'];
const textureArchive='wedding-pink-texture.zip';
const brightArt=['bright-floral-top.webp','bright-floral-bottom.webp'];
const brightArchive='wedding-bright-floral.zip';
const pillarArt=['floral-pillar.webp'];
const pillarArchive='wedding-pillar-art.zip';
const archArt=['darees-floral-arch.jpg'];
const archArchive='wedding-arch-art.zip';
const whiteGoldArt=['white-embossed-texture.jpg','darees-gold-swans.webp'];
const whiteGoldArchive='wedding-white-gold-art.zip';
const whiteFlowerArt=['white-floral-border.jpg'];
const whiteFlowerArchive='wedding-white-flowers.zip';
const finalArt=['white-floral-embossed-v2.jpg','music.mp3'];
const finalArchive='wedding-final-media.zip';
const maxFile=24*1024*1024;
function crc32(bytes){let c=0xffffffff;for(const byte of bytes){c^=byte;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function unpackMedia(file,allowed=media){
 const data=readFileSync(file);if(data.length>32*1024*1024)throw Error('Media archive exceeds 32 MB');
 let end=-1;for(let p=data.length-22;p>=Math.max(0,data.length-65557);p--)if(data.readUInt32LE(p)===0x06054b50&&p+22+data.readUInt16LE(p+20)===data.length){end=p;break;}
 if(end<0||data.readUInt16LE(end+4)||data.readUInt16LE(end+6))throw Error('Invalid ZIP directory');
 const count=data.readUInt16LE(end+10), found=new Map();let p=data.readUInt32LE(end+16);
 for(let i=0;i<count;i++){
  if(p+46>end||data.readUInt32LE(p)!==0x02014b50)throw Error('Invalid ZIP entry');
  const flags=data.readUInt16LE(p+8),method=data.readUInt16LE(p+10),crc=data.readUInt32LE(p+16),packed=data.readUInt32LE(p+20),size=data.readUInt32LE(p+24),n=data.readUInt16LE(p+28),x=data.readUInt16LE(p+30),comment=data.readUInt16LE(p+32),offset=data.readUInt32LE(p+42);
  if(p+46+n+x+comment>end)throw Error('Invalid ZIP directory length');
  const name=data.subarray(p+46,p+46+n).toString('utf8');p+=46+n+x+comment;
  if(!allowed.some(m=>name==='assets/'+m))continue;
  if(found.has(name)||flags&1||size>maxFile||packed>maxFile||offset+30>data.length||data.readUInt32LE(offset)!==0x04034b50)throw Error('Invalid media entry: '+name);
  const begin=offset+30+data.readUInt16LE(offset+26)+data.readUInt16LE(offset+28);
  if(begin+packed>data.length)throw Error('Truncated media: '+name);
  const compressed=data.subarray(begin,begin+packed);
  const bytes=method===0?compressed:method===8?inflateRawSync(compressed,{maxOutputLength:maxFile}):null;
  if(!bytes||bytes.length!==size||crc32(bytes)!==crc)throw Error('Media checksum failed: '+name);
  found.set(name,bytes);
 }
 return found;
}
const imported=existsSync(archive)?unpackMedia(archive):new Map();
if(existsSync(artworkArchive))for(const [name,bytes] of unpackMedia(artworkArchive,artwork))imported.set(name,bytes);
if(existsSync(gardenArchive))for(const [name,bytes] of unpackMedia(gardenArchive,gardenArt))imported.set(name,bytes);
if(existsSync(classicalArchive))for(const [name,bytes] of unpackMedia(classicalArchive,classicalArt))imported.set(name,bytes);
if(existsSync(textureArchive))for(const [name,bytes] of unpackMedia(textureArchive,textureArt))imported.set(name,bytes);
if(existsSync(brightArchive))for(const [name,bytes] of unpackMedia(brightArchive,brightArt))imported.set(name,bytes);
if(existsSync(pillarArchive))for(const [name,bytes] of unpackMedia(pillarArchive,pillarArt))imported.set(name,bytes);
if(existsSync(archArchive))for(const [name,bytes] of unpackMedia(archArchive,archArt))imported.set(name,bytes);
if(existsSync(whiteGoldArchive))for(const [name,bytes] of unpackMedia(whiteGoldArchive,whiteGoldArt))imported.set(name,bytes);
if(existsSync(whiteFlowerArchive))for(const [name,bytes] of unpackMedia(whiteFlowerArchive,whiteFlowerArt))imported.set(name,bytes);
if(existsSync(finalArchive))for(const [name,bytes] of unpackMedia(finalArchive,finalArt))imported.set(name,bytes);
const missingFinalArt=finalArt.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingFinalArt.length)throw Error('Final wallpaper and music require wedding-final-media.zip in repository root: '+missingFinalArt.join(', '));
const missingWhiteFlowers=whiteFlowerArt.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingWhiteFlowers.length)throw Error('White floral edition requires wedding-white-flowers.zip in repository root: '+missingWhiteFlowers.join(', '));
const missingWhiteGold=whiteGoldArt.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingWhiteGold.length)throw Error('White & Gold edition requires wedding-white-gold-art.zip in repository root: '+missingWhiteGold.join(', '));
const missingArch=archArt.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingArch.length)throw Error('Floral arch edition requires wedding-arch-art.zip in repository root: '+missingArch.join(', '));
const missingPillar=pillarArt.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingPillar.length)throw Error('Pillar edition requires wedding-pillar-art.zip in repository root: '+missingPillar.join(', '));
const missingBright=brightArt.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingBright.length)throw Error('Bright floral edition requires wedding-bright-floral.zip in repository root: '+missingBright.join(', '));
const missingTexture=textureArt.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingTexture.length)throw Error('Final floral edition requires wedding-pink-texture.zip in repository root: '+missingTexture.join(', '));
const missingClassical=classicalArt.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingClassical.length)throw Error('Classical edition requires wedding-classical-art.zip in repository root: '+missingClassical.join(', '));
const missingGarden=gardenArt.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingGarden.length)throw Error('Garden edition requires wedding-garden-art.zip in repository root: '+missingGarden.join(', '));
const missingArt=artwork.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missingArt.length)throw Error('Final design requires wedding-artwork.zip in repository root: '+missingArt.join(', '));
const missing=media.filter(m=>!existsSync('assets/'+m)&&!imported.has('assets/'+m));
if(missing.length)throw Error('Missing media: '+missing.join(', ')+'. Upload wedding-media.zip to repository root.');
if(process.argv.includes('--check-media')){console.log('Media archive verified: '+media.join(', '));process.exit(0);}
const missingFont=font.filter(m=>!existsSync('assets/'+m));
if(missingFont.length)throw Error('Release blocked: missing approved Kanz-al-Marjaan font or license: '+missingFont.join(', '));
const fontBytes=readFileSync('assets/kanz-al-marjaan.ttf');if(fontBytes.length<48||fontBytes.readUInt32BE(0)!==0x00010000)throw Error('Release blocked: invalid TrueType font');
if(!readFileSync('assets/FONT-LICENSE.txt','utf8').trim())throw Error('Release blocked: empty font license');
rmSync('dist',{recursive:true,force:true});mkdirSync('dist/assets',{recursive:true});
for(const p of ['index.html','style.css','app.js','config.js','_redirects','_headers','robots.txt','wedding.ics'])copyFileSync(p,'dist/'+p);
for(const m of [...media,...artwork,...gardenArt,...classicalArt,...textureArt,...brightArt,...pillarArt,...archArt,...whiteGoldArt,...whiteFlowerArt,...finalArt,...font]){const p='assets/'+m;if(existsSync(p))copyFileSync(p,'dist/'+p);else writeFileSync('dist/'+p,imported.get(p));}

// Retain the exact original vector path and image alpha; only change the metal finish.
function polishedName(source){
 const text=source.toString('utf8');
 const gradient=/<linearGradient id="gold"[^>]*>[\s\S]*?<\/linearGradient>/;
 if(!gradient.test(text)||!text.includes('<path fill="url(#gold)"'))throw Error('Unexpected calligraphy SVG');
 const metal='<linearGradient id="gold" x1=".10" y1="0" x2=".80" y2="1"><stop offset="0" stop-color="#8a5914"/><stop offset=".22" stop-color="#b98224"/><stop offset=".43" stop-color="#f5d17b"/><stop offset=".58" stop-color="#d8a648"/><stop offset=".79" stop-color="#9d681b"/><stop offset="1" stop-color="#d4a74d"/></linearGradient>';
 const bevel='<filter id="polishedMetal" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="2.1" result="soft"/><feOffset in="soft" dx="4.5" dy="5.5" result="shiftDown"/><feComposite in="SourceAlpha" in2="shiftDown" operator="out" result="upperRim"/><feFlood flood-color="#fff1b8" flood-opacity=".95" result="light"/><feComposite in="light" in2="upperRim" operator="in" result="litRim"/><feOffset in="soft" dx="-4.5" dy="-5.5" result="shiftUp"/><feComposite in="SourceAlpha" in2="shiftUp" operator="out" result="lowerRim"/><feFlood flood-color="#70450e" flood-opacity=".92" result="shade"/><feComposite in="shade" in2="lowerRim" operator="in" result="darkRim"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="darkRim"/><feMergeNode in="litRim"/></feMerge></filter>';
 return text.replace(gradient,metal+bevel).replace('<path fill="url(#gold)"','<path filter="url(#polishedMetal)" fill="url(#gold)"');
}
function goldReligious(source){
 // The existing three artwork files are lossless WebP with an alpha channel.
 if(source.toString('ascii',0,4)!=='RIFF'||source.toString('ascii',12,16)!=='VP8L'||source[20]!==0x2f)throw Error('Unexpected religious artwork format');
 const flags=source.readUInt32LE(21);
 if(!(flags&0x10000000))throw Error('Religious artwork must retain transparency');
 const width=(flags&0x3fff)+1,height=((flags>>>14)&0x3fff)+1;
 const filter='<filter id="religiousGold" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="1.2" result="halo"/><feFlood flood-color="#fffdf7" flood-opacity=".6" result="paper"/><feComposite in="paper" in2="halo" operator="in" result="softBacking"/><feFlood flood-color="#815b1f" result="gold"/><feComposite in="gold" in2="SourceAlpha" operator="in" result="lettering"/><feMerge><feMergeNode in="softBacking"/><feMergeNode in="lettering"/></feMerge></filter>';
 return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 '+width+' '+height+'" width="'+width+'" height="'+height+'"><defs>'+filter+'</defs><image width="'+width+'" height="'+height+'" filter="url(#religiousGold)" xlink:href="data:image/webp;base64,'+source.toString('base64')+'"/></svg>';
}
for(const name of ['bride','groom'])writeFileSync('dist/assets/'+name+'-polished.svg',polishedName(readFileSync('dist/assets/'+name+'.svg')));
for(const name of ['religious-blessing','religious-ayat','religious-intro'])writeFileSync('dist/assets/'+name+'-gold.svg',goldReligious(readFileSync('dist/assets/'+name+'.webp')));
console.log('Static wedding release built. Complete content and live-browser checks before sharing guest links.');
