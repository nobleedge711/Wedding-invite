import {writeFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';
// Generic wedding artwork. Text masks are baked raster shapes, not guest data.

const W=600,H=315;
const textMasks=[["tqUEAzkDNQOXAQM3AxUD8wEFNwUzBZQBBTYFEwXyAQU3BTMFWQgzBjUFEwXbAQgFCAQEOAQ0BFYEBAUyBDcEFATcAQUJBAYEOAQHAwgDHwRUBAgEMgM3BBQEBwPSAQQKAwcDOQMHBAcFHgNUAwwDMAQ3AxUDBwTSAQQIBAgDOQMHBAcEHwMpCCIDDQQvBDcDFQMHBNIBAwgDCQQ4BAcDCAMfBCgCAwUgAw8EIQEMAzcEFAQHA9MBAwcDCgQ4BDQEJgMFBB8DEAQgAgwDNwQUBNwBBAUECwM5AzUDJgMHAx4EEAQgAgsENwMVA90BBAQDDQM5AzUDJgMnBBIEHgMLBDcDFQPdAQMEAw0EOAQ0BCUDJwQTBB4CDAM3BBQE3QEDAwMOBDgENAQlAycEEwQdAwwDNwQUBNwBBAEEDwMFBBEKDQUDAwgDCAMNCggDBQQdBCUEFAQGAwgDCAQLBAIGDAMIAw0FAwMNBQMDCAMJAwQEvgEHEQMDCA0EBAQKBAMDAQMGBQYFCwQEBAgDAwgbBCUEFAQEBAgEBgoHBwMECAQIBAoEAwMBAwoEAwMBAwYFBwQDB70BBhEEAgIDBAsEBgQJAwcFBQUGBQoEBgQHBAICAwQbBCQFEwUCBggECAMMBQYEBQYIBAkDBwUJAwcFBQUHBQIDAgS7AQgQBAEBBgQIBAgECAMJBAUFBwQIBAgEBwQBAQYEGgYiBBQFAwUIAwkDDAMJAwYFCAMJAwkECAMJBAUFBwUBAgQEuwEEAQQPBQcEBwQJAwgDCgMHBAcEBwQJAwgFBwQZBSQEFAQFAwgECAQLBAkEBgMIBAgDCgMIAwoDBwQIBQYEuwEDAgQPAwkEBgQKAwcECgMHAwgEBgQKAwgDCQQYAwcEGwUUBAUDCAQIBAsECQQGAwgEBwQKAwcECgMHAwkEBwS7AQMDBA0ECQQGAwoEBwMKBAcDCAMHAwoEBwQJBBYDCAgDARQFFAQEBAgDCQMMAwoEBQQIAwgDCgQHAwoEBwMIBAgEugEEAwQNBAkEBQQKBAYECgQGBAgDBgQKBAcECQQVAwgCAwgUBRMEBQQIAwgEDAMKBAUECAMHBAoEBgQKBAYECAQIA7sBBAQEDAMKBAUDCwMHAwsDBwQHBAYDCwMIAwoEFAIQBhUFEwQFAwgECAQLBAoEBQMIBAcDCwMHAwsDBwQIAwkDuwEDBQQMAwoEBAQLAwYECwMHAwgEBQQLAwgDCgQTAxABGgUSBAYDCAQIAwwECgQFAwgEBgQLAwYECwMHAwkDCAS7AQMGBAoECgMFBAoEBgQKBAcDCAMGBAoEBwQKAxMDEAIaBRIEBQQIAwkDDAMLBAQECAMHBAoEBgQKBAcDCAQIBLoBBAcDCgQKAwUDCwQGAwsDBwQIAwYDCwQHBAoDEgMQAhsFEQQGBAgDCAQLBAsDBQQIAwcDCwMHAwsDBwQIBAgDuwEEBwQJAwoDBgMLAwcDCwMHBAcEBgMLAwgDCgMTAxABHQQRAwcDCAQIBAsECgQFAwgEBwMLAwcDCwMHBAgDCQO7AQMJAwgECgMGAwoEBwMLAwcDCAQGAwoEBwQKAxMDDwIdBBADBwQIBAgDDAMLAwUECAQHAwsDBwMLAwcDCQMIBLoBBAkEBwQKAgcDCgQHAwoEBgQIAwcDCgQHBAoCEwQOAh4FDgMIBAgDCQMMAwoEBQQIAwgDCgQHAwoEBgQIBAgEugEECgQGAwoCCAQIBQcDCgMHBAgDBwQIBQcDCgIUBAwDIAQNAwkEBgUJAwsECQQGBAYFCAMKAwgDCgMHBAgECAO7AQMLBAYDBQICAgoDCAQJAwgEBwMIBAgDCAQIAwUCAgIVBQoCIwQLAwoEBQEBBAkDCwQJAwcEBQEBBAkDCAQJAwgEBwMJAwkDugEFCgUEBAQHCgQGAQEDAgIFAwcFAgIDAwMBBAQIBAYBAQMCAgMEBAcWBQYEJQQJAwsEAwICBAIBBgMFAgUDBwQIBAMCAgQCAQYDBwUCAgUDBwUCAgMDAwEFAwgEAgG1AQgHCAMEBAUNBAMCAgYHBAQIBQYFAwoEAwICBgQEBAUZDCgFBAQOBwMGBwQCAwgDAwQLBwMGCAQECAgEBAgFBgUECAbQAQMFBBAGAwQLBgMEBgQGBAwGAwQGAwUEHAgtBxIEBgMKBgwGDgQGAwwGAwQLBgMEBgQHAwoDowIEgAEC0gMDgQEC0gMDgQEC0QMDggED0AMDggEEzgMDhAEEwwMCCAKGAQXBAwQFAocBCL4DBQMBigEGwAMHjQEC1kAHSweABAEFAkoBBAL/AwEGAjcEDgEFAv4DAQcBNgICAQ4BBQL+AwEHAjUCAgEOAQUC/gMBBwIDBAQCAgMCBAUEBAULAgIBAQMKAQQCAwQEAgIDAgQEAgIDAQMDAwQCAgQEAgIDAwIEAbEDAQcCAgIDAQMCAQECAQEBBAEDAQQBAgIDAQsEAwELBgMCAwEDAgEBAgEBAgMBAwIBAQECAgIDAgUCAQIDAQMCAQEBAgMCAwKxAwEHAgcCAwEFCAEIAQIPAwQBCwENAgMBCwIDAQQCAgIDAgQBBwIDAQQCAgIEAbEDAQcCBwIDAQUCBwIHAw0BAQMCAQwBDQIDAQsCAwEEAgICAwIEAQcCAwEEAgICBAGxAwEHAgQCAQIDAQUCBwIJAwoBAwICAQwBCgIBAgMBCAIBAgMBBAIDAgIDAgEFAgECAwEEAgICBAGxAwEHAQMCAwIDAQUCBwILAgkBBAMNAQgCAwIDAQYCAwIDAQQCAwICAwIBAwIDAgMBBAICAgQBsQMBBgIDAgMCAwEFAgcCDAEIAgQDDQEIAgMCAwEGAgMCAwEEAgQBAQECAwQCAwIDAQQCAgIEAbEDAQYBBAIDAgMBBgIDAQMCAwECAQQBCQIDBAwBCAIDAgMBBgIDAgMBBAIEAwIDBAIDAgMBBAIDAQIBAQGwAwcHAwECAgMGBAUEAwUKBQIECQMIAwECAgMGAwECAgMCAwUBBAEGAwECAgMCAwMDAgI=",[110,32,51],2264],["m4IDBwMBBQEEBgcCBAEEAQMGAwUGBQcBBAEFAQYEDAQGBtgDAQYBBQEEAQwCAwIDAgMBCAEEAgQBBAIFAQQCBAEFAgMBCgEDAgUB3QMBBgEFAQQBDQEDAwICAwEIAQUBBAEFAQUBBAMDAQQCDgIEAgQB3QMBBgEFAQQBDQICAQEBAgEEAQgBBQIDAQUCBAEEBAIBBAEPAQUCBAHdAwEGAQUBBAENAgECAQECAQQBCAEFAgMBBQIEAQQBAQMBAQMCDgIGAQQB3QMBBgcEBQoBAQECAQECBAUEAQUCAwEFAgQBBAECAgEBAwIDAwgCBgEEBdkDAQYBBQEEAQ4BAQECBAQBCAEFAgMBBQIEAQQBAgQEAQUBCQEFAgQB3QMBBgEFAQQBDgMDAgUBCAEFAQQBBQEFAQQBAwMEAgQBCQIEAgQB3QMBBgEFAQQBDgMDAgUBCAEEAgQBBAIFAQQBBAIFAgMBCgEDAgUB3QMBBgEFAQQGCgEEAgUGAwUGBQcBBAEFAQYFCwQGAaHSBAIKAgwCCAIHAgYBBAIFAgcCCAYEAgUCCgQHBAcEBQfAAwMJAwwCCAMGAwUBBAIFAgcDBwIDAgQCBAIJAgICBQICAgUCAgIJAr4DBQgEDAIHBAYEBAEEAgUCBgQHAgQBBAIDAgoCAwIEAgMCBAIDAggCvwMBAQIIAQECDAIHAgEBBgQEAQQCBQIGAgEBBwIEAQUCAgEQAgQBBAIJAgcCwgMCBwIBAgwCBgICAgUCAQIDAQQCBQIFAgICBgIDAgYBAQIQAgMCBQEJAgcCwgMCBgICAgwCBgICAgUCAgICAQQCBQIFAgICBgYHAxACBAIFAQgCBwLDAwIFAgMCDAIGAQQCBAICAwEBBAIFAgUBBAIFAgICCAIPAgUCBQEHAggCwwMCBQgLAgUIBAIDBAQCBQIECAUCAgIIAg4CBwEEAgYCCALEAwIKAgwCBQIFAQQCBAMEAgUCBAIFAQUCAwIHAg0CCAIDAgUCCQLEAwIKAgwCBAIGAgMCBQIFAgMCBAIGAgQCBAIGAgwCCQICAgUCCQLDAwYIAgkEBQIGAgMCBgEGBQUCBgIEAgQCBgIMBwUEBgcEAg==",[140,97,35],829]];
function decode64(s){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let n=0,bits=0;const result=[];
 for(const c of s){if(c==='=')break;const v=alphabet.indexOf(c);if(v<0)throw Error('Bad mask');n=(n<<6)|v;bits+=6;if(bits>=8){bits-=8;result.push((n>>bits)&255);}}
 return result;
}
function paintPreview(){
 const rgb=new Uint8Array(W*H*3),wine=[107,33,48],brass=[170,130,66],lightGold=[214,184,126],ivory=[255,252,244];
 function pixel(x,y,c,a=1){x=Math.round(x);y=Math.round(y);if(x<0||x>=W||y<0||y>=H)return;const p=(y*W+x)*3;for(let k=0;k<3;k++)rgb[p+k]=Math.round(rgb[p+k]*(1-a)+c[k]*a);}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const r=Math.hypot((x-W/2)/W,(y-H/2)/H);const c=[255-Math.round(r*13),252-Math.round(r*17),245-Math.round(r*23)];if(x<10||x>=W-10||y<10||y>=H-10)pixel(x,y,wine);else pixel(x,y,c);}
 function line(x1,y1,x2,y2,c,a=1){let d=Math.max(Math.abs(x2-x1),Math.abs(y2-y1),1);for(let i=0;i<=d;i++)pixel(x1+(x2-x1)*i/d,y1+(y2-y1)*i/d,c,a);}
 function rect(x,y,w,h,c){line(x,y,x+w,y,c);line(x,y+h,x+w,y+h,c);line(x,y,x,y+h,c);line(x+w,y,x+w,y+h,c);}
 rect(13,13,573,288,brass);rect(17,17,565,280,lightGold);rect(24,24,551,266,brass);
 function leaf(cx,cy,angle,l,w,c,a){const co=Math.cos(angle),si=Math.sin(angle);for(let y=Math.floor(cy-l);y<=cy+l;y++)for(let x=Math.floor(cx-l);x<=cx+l;x++){const dx=x-cx,dy=y-cy,u=(dx*co+dy*si)/l,v=(-dx*si+dy*co)/w;if(u*u+v*v<=1)pixel(x,y,c,a);}}
 function corner(sx,sy,ox,oy){
 const pt=(x,y)=>[ox+sx*x,oy+sy*y];
 function vine(x1,y1,x2,y2,c){line(...pt(x1,y1),...pt(x2,y2),c);}
 let prev=pt(0,0);
 for(let i=1;i<=45;i++){let t=i/45;let p=pt(76*t,34*Math.sin(t*Math.PI/2));line(...prev,...p,brass);prev=p;}
 for(let i=1;i<=5;i++){const x=i*13,y=34*Math.sin(i/6*Math.PI/2);for(const side of [-1,1]){const p=pt(x,y+side*7);const angle=Math.atan2(sy*side*0.8,sx);leaf(...p,angle,9,3,i%2?lightGold:brass,.83);}}
 const flower=pt(10,12);for(let j=0;j<7;j++){const ang=j*Math.PI*2/7;leaf(flower[0]+Math.cos(ang)*7,flower[1]+Math.sin(ang)*7,ang,6,3,lightGold,.85);}leaf(...flower,0,3,3,wine,1);
 }
 corner(1,1,30,30);corner(-1,1,569,30);corner(1,-1,30,284);corner(-1,-1,569,284);
 function ornament(y){line(238,y,286,y,brass);line(314,y,362,y,brass);for(let i=-4;i<=4;i++){let n=4-Math.abs(i);line(300-n,y+i,300+n,y+i,brass);}pixel(292,y,brass);pixel(308,y,brass);}
 ornament(109);ornament(201);
 const bounds=[];
 for(const [encoded,col,expected] of textMasks){const bytes=decode64(encoded);if(bytes.length!==expected)throw Error('Unexpected mask length');let j=0,pos=0,pixels=0,minX=W,maxX=-1,minY=H,maxY=-1;
 function number(){let n=0,m=1;while(j<bytes.length){const b=bytes[j++];n+=(b&127)*m;if(!(b&128))return n;m*=128;if(m>2**28)throw Error('Mask varint');}throw Error('Truncated mask');}
 while(j<bytes.length){pos+=number();const len=number();if(!len||pos+len>W*H)throw Error('Mask bounds');for(let k=0;k<len;k++){const p=pos+k,x=p%W,y=Math.floor(p/W);pixel(x,y,col);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);pixels++;}pos+=len;}
 bounds.push({minX,maxX,minY,maxY,pixels});
 }
 if(bounds.some(b=>b.minX<28||b.maxX>572||b.minY<55||b.maxY>265||b.pixels<400))throw Error('Preview text out of bounds');
 return {rgb,bounds};
}

export function writeWeddingSharePreview(path){
 const {rgb}=paintPreview(),width=W*2,height=H*2,raw=Buffer.alloc((width*3+1)*height);
 // Bilinear scale for a smooth, standard 1200 x 630 social card.
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const fx=x/2,fy=y/2,x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(W-1,x0+1),y1=Math.min(H-1,y0+1),dx=fx-x0,dy=fy-y0;
 for(let k=0;k<3;k++){const a=rgb[(y0*W+x0)*3+k]*(1-dx)+rgb[(y0*W+x1)*3+k]*dx,b=rgb[(y1*W+x0)*3+k]*(1-dx)+rgb[(y1*W+x1)*3+k]*dx;raw[y*(width*3+1)+1+x*3+k]=Math.round(a*(1-dy)+b*dy);}}
 function chunk(type,data){const head=Buffer.alloc(8);head.writeUInt32BE(data.length);head.write(type,4);let crc=0xffffffff;for(const byte of Buffer.concat([head.subarray(4),data])){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const tail=Buffer.alloc(4);tail.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([head,data,tail]);}
 const hdr=Buffer.alloc(13);hdr.writeUInt32BE(width,0);hdr.writeUInt32BE(height,4);hdr[8]=8;hdr[9]=2;
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
 if(png.length>600000)throw Error('Wedding preview exceeds WhatsApp size budget');
 writeFileSync(path,png);
}
