import {readFileSync} from 'node:fs';
async function runRegression(app, html, css) {
 const results=[];
 const check=(name,condition)=>{if(!condition)throw Error(name);results.push(name);};
 new Function(app);check('JavaScript syntax',true);
 const section=(start,end)=>{const a=app.indexOf(start),b=app.indexOf(end,a+start.length);if(a<0||b<0)throw Error('Missing source section '+start);return app.slice(a,b);};
 const statsFn=new Function(section('function stats(data)','const fmtDate')+';return stats;')();
 const st=Object.fromEntries(statsFn([{allocated:4,attending:2,status:'accepted'},{allocated:3,attending:0,status:'declined'},{allocated:5,attending:0,status:'pending'},{allocated:9,attending:9,status:'accepted',revoked:true}]));
 check('Five tiles: partial attendance, allocated, confirmed, not attending, pending and rounded thaal',Object.keys(st).length===5&&st['Allocated guests']===12&&st['Confirmed guests']===2&&st['Guests not attending']===5&&st['Pending allocated']===5&&st['Confirmed thaal']===1);
 const xlsx=new Function(section('function xlsxWorkbook','function excelExport')+';return xlsxWorkbook;')();
 const zip=xlsx([['Guest','Allocated','Attending','RSVP','Opened','Responded'],['=SUM(A1:A2)',4,2,'accepted','—','—'],['خديجة & Family',3,0,'pending','—','—']]);
 const view=new DataView(zip.buffer,zip.byteOffset,zip.byteLength),files={};let p=0;
 const crc32=bytes=>{let c=0xffffffff;for(const n of bytes){c^=n;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
 while(view.getUint32(p,true)===0x04034b50){const size=view.getUint32(p+18,true),n=view.getUint16(p+26,true),x=view.getUint16(p+28,true),name=String.fromCharCode(...zip.slice(p+30,p+30+n));const d=zip.slice(p+30+n+x,p+30+n+x+size);if(crc32(d)!==view.getUint32(p+14,true))throw Error('ZIP CRC mismatch: '+name);files[name]=decodeURIComponent(Array.from(d,v=>'%'+v.toString(16).padStart(2,'0')).join(''));p+=30+n+x+size;}
 check('XLSX valid ZIP local and central directory signatures and checksums',Object.keys(files).length===5&&view.getUint32(p,true)===0x02014b50&&view.getUint32(zip.length-22,true)===0x06054b50&&view.getUint16(zip.length-12,true)===5);
 const sheet=files['xl/worksheets/sheet1.xml'];
 check('XLSX preserves Arabic, XML escapes, numeric counts and formula-like text',sheet.includes('خديجة &amp; Family')&&sheet.includes('<c r="B2"><v>4</v></c>')&&sheet.includes('<c r="C2"><v>2</v></c>')&&sheet.includes('t="inlineStr"><is><t xml:space="preserve">=SUM(A1:A2)</t>')&&!sheet.includes('<f>'));
 check('XLSX workbook and worksheet relationships',files['_rels/.rels'].includes('Target="xl/workbook.xml"')&&files['xl/_rels/workbook.xml.rels'].includes('Target="worksheets/sheet1.xml"'));
 const Params=class{constructor(o){this.o=o;}toString(){return Object.entries(this.o).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');}};
 const calFn=new Function('URLSearchParams',section('function calendarTarget(','function download(')+';return calendarTarget;')(Params);
 const google=calFn({userAgent:'Mozilla Android 14 Samsung',platform:'Linux armv8l'}),apple=calFn({userAgent:'Mozilla iPhone OS 18_1',platform:'iPhone'}),ipad=calFn({userAgent:'Mozilla Macintosh Intel Mac OS X',platform:'MacIntel',maxTouchPoints:5}),mac=calFn({userAgent:'Macintosh',platform:'MacIntel'}),windows=calFn({userAgent:'Windows NT',platform:'Win32'}),hintAndroid=calFn({userAgent:'Mozilla',userAgentData:{platform:'Android'}});
 check('Android and Windows open Google Calendar directly',google.provider==='google'&&windows.provider==='google'&&hintAndroid.provider==='google'&&google.href.startsWith('https://calendar.google.com/calendar/render?'));
 check('iPhone, iPad desktop mode and Mac use Apple-compatible ICS',[apple,ipad,mac].every(x=>x.provider==='apple'&&x.href==='/wedding.ics'));
 check('Calendar time uses 07:30 UTC = 13:00 IST; no selection menu',decodeURIComponent(google.href).includes('20270114T073000Z/20270114T073000Z')&&decodeURIComponent(google.href).includes('ctz=Asia/Kolkata')&&!html.includes('id="calendarOptions"'));
 const makeRsvp=(initial,preview=true)=>{
  const el={};let options=[],calls=[],closeFn=null;
  const get=id=>el[id]??(el[id]={hidden:true,disabled:false,innerHTML:'',textContent:'',value:'1',add(o){options.push(o);},replaceChildren(){options=[];this.innerHTML='';this.textContent='';}});
  const form=get('rsvpForm');form.elements={attendance:{value:'accepted'}};
  const d=get('confirm');d.showModal=()=>{d.open=true;};d.addEventListener=(event,fn)=>{closeFn=fn;};
  const Option=function(label,value){this.value=value;};
  const rpc=async(name,body)=>{calls.push({name,body});return {...initial,status:body.p_status,attending:body.p_attending};};
  const esc=x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const fn=new Function('$','esc','show','rpc','Option','initial','preview','token','let guest=initial,busy=false;'+section('function renderRsvp()','function observe()')+';renderRsvp();return {state:()=>({guest,busy}),renderRsvp};');
  const state=fn(get,esc,(id,visible)=>get(id).hidden=!visible,rpc,Option,initial,preview,'a'.repeat(64));
  return {get,state,form,calls,options:()=>options,respond(value){d.returnValue=value;d.open=false;closeFn();}};
 };
 const initial={guest_name:'Test & Family',allocated:4,status:'pending',attending:0,closed:false};
 const accepted=makeRsvp(initial,false);
 check('RSVP shows only permitted attendance choices',accepted.options().map(o=>o.value).join(',')==='1,2,3,4'&&accepted.get('rsvpBody').innerHTML.includes('Test &amp; Family'));
 accepted.get('guestCount').value='2';accepted.form.onchange();check('RSVP accepted shows attendee selector',accepted.get('countLabel').hidden===false);
 const submit=e=>e.form.onsubmit({preventDefault(){}});
 let a=submit(accepted);await submit(accepted);check('RSVP locks concurrent confirmation dialog',accepted.state.state().busy===true&&accepted.calls.length===0);
 accepted.respond('cancel');await a;check('Cancel sends no request and unlocks form',accepted.calls.length===0&&!accepted.state.state().busy);
 a=submit(accepted);accepted.respond('confirm');await a;
 check('Confirmed partial attendance sends one request and displays recorded response',accepted.calls.length===1&&accepted.calls[0].body.p_attending===2&&accepted.state.state().guest.status==='accepted'&&accepted.get('rsvpBody').innerHTML.includes('2 attending')&&!accepted.get('rsvpBody').innerHTML.includes('rsvpForm'));
 const decline=makeRsvp(initial,false);decline.form.elements.attendance.value='declined';decline.form.onchange();a=submit(decline);decline.respond('confirm');await a;
 check('Declined RSVP always sends zero attendees',decline.calls.length===1&&decline.calls[0].body.p_attending===0&&decline.get('rsvpBody').innerHTML.includes('Regretfully declined'));
 const invalid=makeRsvp(initial,false);invalid.get('guestCount').value='5';await submit(invalid);check('Client rejects attendance exceeding allocation',invalid.calls.length===0&&!invalid.state.state().busy);
 const closed=makeRsvp({...initial,closed:true});check('Closed RSVP hides form',closed.get('rsvpBody').textContent.includes('closed')&&!closed.get('rsvpBody').innerHTML.includes('rsvpForm'));
 const prior=makeRsvp({...initial,status:'accepted',attending:3});check('Reopened responded invitation displays recorded count',prior.get('rsvpBody').innerHTML.includes('3 attending')&&!prior.get('rsvpBody').innerHTML.includes('rsvpForm'));
 const publicView=makeRsvp({guest_name:'',allocated:0,status:'pending',attending:0,public_view:true});
 check('Public visitor sees zero allocation and disabled RSVP form',publicView.get('rsvpBody').innerHTML.includes('Reserved for up to 0 guests')&&publicView.get('rsvpBody').innerHTML.includes('fieldset disabled')&&publicView.get('rsvpBody').innerHTML.includes('>Submit</button>'));
 await submit(publicView);check('Public visitor cannot call RSVP RPC even by submitting form',publicView.calls.length===0);
 const lookup=section('function publicGuest(','function updateGreeting()');
 const resolve=(token,rpc)=>new Function('token','rpc',lookup+';return loadInvitationGuest;')(token,rpc);
 let lookupCalls=0;const noToken=await resolve('',async()=>{lookupCalls++;})(false);
 check('Public homepage opens without invitation RPC',noToken.public_view&&noToken.allocated===0&&lookupCalls===0);
 const malformed=await resolve('bad',async()=>{lookupCalls++;})(false);
 check('Malformed invitation is classified as invalid',malformed.reason==='invalid'&&lookupCalls===0);
 const denied=await resolve('b'.repeat(64),async()=>{throw Error('Invalid invitation');})(true);
 check('Invalid or revoked token is classified as invalid',denied.public_view&&denied.allocated===0&&denied.reason==='invalid');
 const live=await resolve('b'.repeat(64),async(name,body)=>{lookupCalls++;return {...initial,opened:body.p_open};})(true);
 check('Valid guest lookup preserves allocation and records opening',live.allocated===4&&live.opened===true&&lookupCalls===1);
 const unavailable=await resolve('b'.repeat(64),async()=>{throw Error('Network failure');})(false);
 check('Failed guest lookup cannot enable RSVP',unavailable.allocated===0&&unavailable.reason==='unavailable');
 check('Guest media and privacy markup',html.includes('muted loop playsinline preload="none"')&&html.includes('noindex,nofollow,noarchive')&&html.includes('name="referrer" content="no-referrer"')&&html.includes('https://maps.app.goo.gl/Fog3jcmgD3iV9pnt9')&&!/countdown/i.test(html));
 check('Guest design keeps all interactive IDs exactly once', ['envelope','open','letter','guestGreeting','venueVideo','calendar','rsvpBody','rsvpError','musicToggle','confirm','confirmText'].every(id=>(html.match(new RegExp('id="'+id+'"','g'))||[]).length===1));
 check('Opening sequence and original art preserved',html.includes('letter-insert')&&html.includes('wax-imprint')&&html.includes('/assets/new-monogram.webp')&&html.includes('/assets/bride-polished.svg')&&html.includes('/assets/groom-polished.svg')&&html.includes('class="religious-sheet live-religious"')&&app.includes('populatePetalCurtains()'));
 check('Guest-only styles activated without changing admin',app.includes("document.body.classList.add('invitation-view')")&&app.includes("if(path==='/admin')return login()"));
 check('Scroll cue never changes the private invitation URL fragment',html.includes('id="continueInvitation"')&&!html.includes('href="#blessings"')&&app.includes("const go=id=>$(id).scrollIntoView"));
 check('Greeting moved from blessings to RSVP',!html.includes('cover-title')&&!html.includes('guestIntro')&&html.indexOf('id="guestGreeting"')>html.indexOf('id="rsvp"')&&html.indexOf('id="guestGreeting"')<html.indexOf('id="closingPage"')&&app.includes("guest.public_view?'Dear Guest':'Dear '+guest.guest_name"));
 check('Six invitation pages in exact requested order',['blessings','couplePage','functionPage','venue','rsvp','closingPage'].every((id,i,ids)=>html.includes('id="'+id+'"')&&(!i||html.indexOf('id="'+id+'"')>html.indexOf('id="'+ids[i-1]+'"'))));
 check('Original wallpaper, vector names, framed event composition and host flourishes',html.includes('/assets/envelope-texture.jpg')&&!html.includes('/assets/paper.webp')&&!html.includes('royal-arch')&&!html.includes('arch-lines')&&html.includes('function-composition')&&html.includes('host-flourish')&&!html.includes('closing-frame'));
 check('Continuous petals on blessings, combined names and function only', (html.match(/class="petal-curtain"/g)||[]).length===3&&app.includes('const total=60')&&!app.includes('petals-active')&&!app.includes('closedPetals')&&!html.slice(html.indexOf('id="closingPage"')).includes('petal-curtain'));
 check('Both SVG names appear on one page with connecting wording',html.slice(html.indexOf('id="couplePage"'),html.indexOf('id="functionPage"')).includes('/assets/bride-polished.svg')&&html.slice(html.indexOf('id="couplePage"'),html.indexOf('id="functionPage"')).includes('/assets/groom-polished.svg')&&html.includes('في شادي مع')&&!html.includes('id="bridePage"')&&!html.includes('id="groomPage"'));
 check('Venue uses explicitly styled numeric time',html.includes('class="venue-time-digits">1:00</span>'));
 const couple=html.slice(html.indexOf('id="couplePage"'),html.indexOf('id="functionPage"'));
 const envelope=html.slice(html.indexOf('id="envelope"'),html.indexOf('id="letter"'));
 check('Envelope contains original supplied replacement logo and welcome wording only',envelope.includes('/assets/new-monogram.webp')&&envelope.includes('ضيفنا العزيز')&&!envelope.includes('14 · 01 · 2027')&&!envelope.includes('/assets/monogram.webp'));
 check('Arabic-only couple page with exact corrected groom family line',couple.includes('بنت ملا مرتضى بهائي')&&couple.includes('>بن سيف الدين بهائي</p>')&&!couple.includes('ابن سيف الدين بهائي')&&!couple.includes('class="full-name"')&&!couple.includes('Khadijah M. Murtaza Bhai')&&!couple.includes('Qutbuddin Saifuddin Bhai')&&!couple.includes('Hamid')&&!couple.includes('Batiyawala')&&!couple.includes('<h2>'));
 check('Venue overlay is shortened, calendar location retained',html.includes('Zainee Baugh<br>Lonavala</p>')&&app.includes('Lonavala, Maharashtra, India'));
 check('Closing uses requested Arabic salutation and same replacement logo',html.slice(html.indexOf('id="closingPage"')).includes('مع خالص الحب و غاية الاكرام')&&html.slice(html.indexOf('id="closingPage"')).includes('/assets/new-monogram.webp'));
 check('Envelope opens with garden fade and focus stays on first page',app.includes("document.body.classList.add('invitation-opening')")&&app.includes("$('blessings').focus({preventScroll:true})")&&!app.includes("$('guestGreeting').focus({preventScroll:true})"));
 check('Gold wax imprint uses the new logo alpha mask; closing logo is unchanged',css.includes("mask:url('/assets/new-monogram.webp')")&&css.includes('.invitation-view .wax-imprint img{display:block;width:100%;height:100%;object-fit:contain;opacity:0}')&&html.includes('class="closing-monogram" src="/assets/new-monogram.webp"'));
 check('No illustrated garden scene requested by active stylesheet',!css.includes('/assets/garden-scene.svg')&&css.includes("url('/assets/classical-garden.jpg')"));
 check('Closing Arabic greeting and logo retained with new white floral border',css.includes('font-size:clamp(31px,8.3vw,52px)')&&css.includes('font-size:clamp(37px,10vw,61px)')&&css.includes('width:clamp(108px,30vw,190px)')&&html.slice(html.indexOf('id="closingPage"')).includes('class="white-floral-backdrop"'));
 check('Bright high-contrast wax logo keeps original calligraphy mask',css.includes('background:linear-gradient(135deg,#fff0a8 0%,#fffbdc')&&css.includes("mask:url('/assets/new-monogram.webp')"));
 check('Brighter rose petals and original lower flowers with same animation',css.includes('#ee689a')&&css.includes('filter:saturate(1.36) brightness(1.08)')&&css.includes('animation:continuous-rose-fall'));
 const event=html.slice(html.indexOf('id="functionPage"'),html.indexOf('id="venue"'));
 check('Darees preserves both date formats without pillar or animated swans',event.includes('function-composition arch-composition')&&event.includes('class="arch-date"')&&!event.includes('floral-pillar')&&!event.includes('function-card')&&event.includes('٧ شعبان الكريم، يوم الخميس، ١٤٤٨ ھ')&&event.includes('class="date-number">14')&&event.includes('January')&&event.includes('2027')&&!html.includes('swan-pair')&&!app.includes('swans-arrived')&&css.includes('#functionPage .arch-composition')&&event.includes('class="white-floral-backdrop"')&&event.includes('class="petal-curtain"'));
 check('RSVP visible deadline removed; closing sentence removed; closing date and hosts retained',!html.includes('Kindly respond by 13 January 2027')&&!html.includes('Your presence and blessings will make our joyous occasion truly complete.')&&html.includes('class="closing-date">14 · 01 · 2027')&&html.includes('lang="ar">ملا مرتضى الشيخ يعقوب حامد</p>')&&html.includes('lang="ar">فاطمة ملا مرتضى حامد</p>'));
 check('White embossed texture preloaded and pink texture no longer preloaded',html.includes('/assets/ivory-floral-maroon.jpg')&&!html.includes('/assets/pink-floral-texture.jpg')&&!html.includes('/assets/bright-floral-top.webp'));
 const finalTheme=css.slice(css.lastIndexOf('/* White & Gold stationery'));
 const floralRevision=css.slice(css.lastIndexOf('/* Supplied white rose border'));
 check('Opening, names and closing pages use exact supplied floral border over embossed texture',floralRevision.includes('#blessings .classical-backdrop,')&&floralRevision.includes('#couplePage .couple-floral-backdrop,')&&floralRevision.includes('#closingPage .white-floral-backdrop')&&floralRevision.includes("url('/assets/white-floral-border.jpg')")&&floralRevision.includes('mix-blend-mode:multiply')&&floralRevision.includes('display:none;content:none'));
 check('Closing host names match exact approved Arabic and no old standalone first name',html.includes('lang="ar">ملا مرتضى الشيخ يعقوب حامد</p>')&&html.includes('lang="ar">فاطمة ملا مرتضى حامد</p>')&&!html.includes('lang="ar">ملا مرتضى حامد</p>'));
 check('White and Gold RSVP and closing backgrounds and controls',finalTheme.includes('#rsvp,\n.invitation-view #closingPage')&&finalTheme.includes("url('/assets/ivory-floral-maroon.jpg')")&&finalTheme.includes('background:#f5e9cc;border-color:#b88b3e'));
 const refinement=css.slice(css.lastIndexOf('/* Final pre-test refinements'),css.lastIndexOf('/* December ivory & maroon edition'));
 check('Seal stays in place and fades slowly with flap while tap label fades separately',refinement.includes('transform:translate(-50%,-50%);opacity:1;pointer-events:none')&&refinement.includes('transition:opacity .95s .22s')&&refinement.includes('.envelope.opening .wax{opacity:0}')&&refinement.includes('font-size:clamp(15px,4.3vw,19px)')&&refinement.includes('.envelope.opening .tap{opacity:0}'));
 check('Third page uses same white rose border without swan preload',event.includes('class="white-floral-backdrop"')&&refinement.includes("url('/assets/white-floral-border.jpg')")&&!html.includes('/assets/darees-gold-swans.webp'));
 check('Five stationary pages use original undimmed sharp embossed paper',(html.match(/class="soft-embossed-paper"/g)||[]).length===5&&refinement.includes("background:url('/assets/ivory-floral-maroon.jpg') center/cover no-repeat;transform:none")&&!refinement.includes('background:linear-gradient(#00000026,#00000026)')&&!refinement.includes('blur(.6px)'));
 check('Original first continuous rose petal colours, silhouettes and movement restored',refinement.includes('background:radial-gradient(ellipse at 32% 22%,#ffe4e3,#e3aeb8 60%,#b66f84)')&&refinement.includes('border-radius:76% 31% 69% 32%')&&refinement.includes('animation:continuous-rose-fall')&&app.includes('const duration=6.5+Math.random()*6.5;')&&!refinement.includes('rose-petal-1.svg')&&!app.includes("p.style.setProperty('--tilt'"));
 check('Five arrow-only scroll cues preserve ordered page targets',(html.match(/<svg class="next-chevron"/g)||[]).length===5&&!html.includes('>Scroll down<')&&['functionPage','venue','rsvp','closingPage'].every(id=>html.includes('data-next="'+id+'"'))&&refinement.includes('width:21px;height:21px')&&refinement.includes('gentle-scroll-nudge')&&refinement.includes('grid-template-rows:minmax(min-content,1fr) auto')&&refinement.includes('align-self:end;margin:0 auto;position:relative'));
 check('Native scroll is restored without video blending or per-frame scroll calculations',!app.includes('venueBlendProgress')&&!app.includes('setupVenueBlend')&&!app.includes('requestAnimationFrame(update)')&&!html.includes('class="venue-mist"')&&!refinement.includes('.venue-scroll-blend')&&css.includes('scroll-snap-type:y mandatory')&&css.includes('scroll-behavior:smooth'));
 check('Reduced motion disables the moving cue and original petal curtain',refinement.includes('animation:none!important;transform:rotate(45deg)')&&css.includes('@media(prefers-reduced-motion:reduce){.invitation-view .falling-petal,.invitation-view .petal-curtain{display:none!important}}'));
 check('Offscreen petals are paused and their original visible appearance is restored',app.includes("const petalObserver=new IntersectionObserver")&&app.includes("e.target.classList.toggle('petal-in-view',e.isIntersecting)")&&refinement.includes('.petal-curtain.petal-in-view{visibility:visible}')&&refinement.includes('animation-play-state:paused;will-change:auto')&&!refinement.includes('.invitation-view .petal-curtain{display:none!important}'));
 check('Larger responsive text on names, event and closing pages with original font weights and gold contrast',refinement.includes('#couplePage .person img{width:min(92%,440px);height:clamp(67px,14.5dvh,150px)')&&refinement.includes('#functionPage .arch-composition .function-title{font-size:clamp(39px')&&refinement.includes('#closingPage .host-names .host-name{font-size:clamp(33px')&&refinement.includes('color:#69451b')&&!refinement.slice(refinement.lastIndexOf('/* Final review:')).match(/font-weight:(600|700)/));
 check('First-page indicator sits independently at the bottom of the floral-safe content area',refinement.includes('display:grid;grid-template-rows:minmax(min-content,1fr) auto')&&refinement.includes('padding-bottom:max(clamp(75px,14dvh,145px),env(safe-area-inset-bottom))')&&refinement.includes('#blessings #continueInvitation')&&refinement.includes('align-self:end;margin:0 auto;position:relative'));
 const foil=css.slice(css.lastIndexOf('/* Reference-frame gold'),css.lastIndexOf('/* Readability edition'));
 check('Reference frame palette is restrained, without yellow stripes or black or gold outlines',foil.includes('#876125 0%,#a8813e 36%,#987338 65%,#79551e 100%')&&!foil.includes('#ffe36b')&&!foil.includes('var(--foil-edge)')&&!css.includes('-webkit-text-stroke:0.25px #000')&&foil.includes('-webkit-text-stroke:0;'));
 check('Soft metallic finish is reserved for large typography; smaller text uses solid contrasting gold',foil.includes('background-clip:text')&&foil.includes('color:#79571f!important')&&foil.includes('text-shadow:none')&&foil.includes('@media(forced-colors:active)')&&!foil.includes('#venue')&&!foil.includes('.admin'));
 const revision=css.slice(css.lastIndexOf('/* Approved November 30 floral wallpaper'),css.lastIndexOf('/* Readability edition'));
 check('New exact wallpaper is referenced across five stationery pages',revision.includes("url('/assets/ivory-floral-maroon.jpg')")&&(html.match(/class="soft-embossed-paper"/g)||[]).length===5&&html.includes('/assets/ivory-floral-maroon.jpg')&&!css.includes('/assets/white-embossed-texture.jpg'));
 check('Gold text is scoped to the invitation',revision.includes('--invitation-gold:#846024')&&revision.includes(':not(.gold-foil):not(#rsvpError)')&&revision.includes('--invitation-light-gold:#ffe0a1')&&!revision.includes('.admin'));
 check('Music starts before guest lookup and venue stays muted',app.includes("startInvitationMusic();guest=await loadInvitationGuest(true)")&&app.includes('music.loop=true')&&app.includes('video.muted=true')&&html.includes('aria-label="Play music" aria-pressed="false"'));
 const handlers={},winHandlers={},button={dataset:{},setAttribute(k,v){this[k]=v;}},doc={hidden:false,addEventListener(k,v){handlers[k]=v;}},win={addEventListener(k,v){winHandlers[k]=v;}};
 let mock,plays=0,pauses=0,intervals=0;
 class MockAudio{constructor(src){this.src=src;this.paused=true;this.ended=false;this.listeners={};mock=this;}addEventListener(k,v){this.listeners[k]=v;}play(){plays++;this.paused=false;this.listeners.play?.();return Promise.resolve();}pause(){pauses++;this.paused=true;this.listeners.pause?.();}}
 const start=new Function('C','$','Audio','document','window','show','setInterval','clearInterval','let music=null;'+section('function startInvitationMusic(){','function observe(){')+';return startInvitationMusic;')({music:'/assets/music.mp3'},()=>button,MockAudio,doc,win,()=>{},()=>++intervals,()=>{});
 start();await Promise.resolve();check('Music loops with accessible control',mock.loop&&plays===1&&button['aria-pressed']==='true'&&intervals===1);
 doc.hidden=true;handlers.visibilitychange();check('Music pauses when page is hidden',mock.paused&&pauses===1);
 doc.hidden=false;handlers.visibilitychange();await Promise.resolve();check('Music resumes when previously enabled',plays===2&&!mock.paused);
 button.onclick();doc.hidden=true;handlers.visibilitychange();doc.hidden=false;handlers.visibilitychange();check('Manual mute persists across visibility changes',mock.paused&&plays===2&&button['aria-pressed']==='false');
 button.onclick();await Promise.resolve();check('Manual play resumes',plays===3&&!mock.paused);winHandlers.pagehide();check('Pagehide pauses music',mock.paused);
 check('Reference-frame gold preserves the actual background and original media references',html.includes('/assets/ivory-floral-maroon.jpg')&&html.includes('maroon-50')&&foil.includes('--foil-gradient:linear-gradient(180deg')&&!foil.includes('url('));
 check('Opening has accessible Bismillah artwork and live editable religious text',html.includes('class="religious-sheet live-religious" lang="ar" dir="rtl"')&&html.includes('alt="بسم الله الرحمن الرحيم"')&&html.includes('/assets/bismillah-reference-maroon.svg')&&html.includes('الحمد لله والشكر لوليه</p>')&&!html.includes('/assets/religious-blessing-gold.svg'));
 check('Names retain original vector path references without black strokes',['bride','groom'].every(n=>html.includes('/assets/'+n+'-polished.svg'))&&css.includes('#couplePage .person img{\n opacity:1;mix-blend-mode:normal;')&&!css.includes('-webkit-text-stroke:0.25px #000'));
 const reading=css.slice(css.lastIndexOf('/* Readability edition'),css.lastIndexOf('/* December ivory & maroon edition'));
 check('First page expands the original artwork to nearly full width and allows content to grow',reading.includes('padding-inline:clamp(5px,1.5vw,20px)')&&reading.includes('width:100%;max-width:780px')&&reading.includes('width:min(86%,460px)')&&reading.includes('height:auto;min-height:100dvh;overflow:visible')&&reading.includes('height:auto;max-height:none'));
 check('Larger responsive text spans all six pages, envelope and RSVP confirmation',reading.includes('font-size:clamp(24px,6.7vw,38px)')&&reading.includes('font-size:clamp(43px,12.2vw,75px)')&&reading.includes('font-size:clamp(32px,8.7vw,48px)')&&reading.includes('font-size:clamp(37px,10vw,62px)')&&reading.includes('font-size:clamp(19px,5.2vw,24px)')&&reading.includes('dialog h2{font-size:30px}'));
 check('Deep gold text without black outline; polished bride/groom artwork remains untouched',reading.includes('--reading-gold:#684711')&&reading.includes('-webkit-text-stroke:0')&&reading.includes('-webkit-text-fill-color:currentColor')&&!reading.includes('.person img')&&['bride','groom'].every(n=>html.includes('/assets/'+n+'-polished.svg')));
 const maroon=css.slice(css.lastIndexOf('/* December ivory & maroon edition'),css.lastIndexOf('/* December 2 — stronger reading weight'));
 check('Opening wording preserved with corrected punctuation and spaces',html.includes("الخمسة الأطهار ص ع والأئمة الابرار ع م ودعاتهم الاخيار رض لا سيما الداعي الاجل الفاطمي سيدنا محمد برهان الدين رض انے يه سگلا نا نعم الوارث الداعي الاجل الفاطمي سيدنا ومولانا عالي قدر مفضل سيف الدين ط ع نا احسانات نا ابشار همارا درميان جاري ححهسس انے آپنا انعامات نا بارش پےدرپے ورسے رهيا چہے، عجب اپنا فضل كرم نا سايا ني وادي كهندالا ما همنسس وساوي هماري زننگي ترو تازه كري رهيا چھے، جے نا شكر سي هم غلامو عاجز چہے، ببركة مولانا ومالكنا ط ع، هماري پياري دكري")&&html.includes("تشكر أرواحنا جداه كما ❋ يشكر روض الحدائق الديما")&&maroon.includes('white-space:pre-wrap')&&maroon.includes("font-family:'Kanz-al-Marjaan',serif"));
 check('Dark maroon guest text, polished gold name art unchanged',maroon.includes('--maroon:#600c24')&&maroon.includes('-webkit-text-fill-color:currentColor')&&!maroon.includes('.person img')&&['bride','groom'].every(n=>html.includes('/assets/'+n+'-polished.svg')));
 check('Compact venue typography with light backing',maroon.includes('font-size:clamp(52px,14vw,85px)')&&maroon.includes('font-size:clamp(18px,4.5vw,22px)')&&maroon.includes('font-size:clamp(32px,8.5vw,46px)')&&maroon.includes('font-size:10px;min-height:42px')&&maroon.includes('.venue-overlay::before')&&!reading.includes('font-size:clamp(56px,15vw,92px)'));
 check('Third host and larger closing date',html.includes('lang="ar">طاهر ملا مرتضى حامد</p>')&&(html.match(/class="arabic heading host-name"/g)||[]).length===3&&maroon.includes('font-size:clamp(31px,8.6vw,48px)'));
 check('Five complete animated arrow SVGs, spacious touch targets, no label, reduced motion',(html.match(/<svg class="next-chevron"/g)||[]).length===5&&!html.includes('>Scroll down<')&&maroon.includes('min-height:52px')&&maroon.includes('overflow:visible')&&maroon.includes('animation:maroon-arrow-float')&&maroon.includes('prefers-reduced-motion'));
 check('Petals remain animated behind content with central transparent reading zone',maroon.includes('z-index:0;opacity:.68')&&maroon.includes('transparent 12%,transparent 88%')&&maroon.includes('position:relative;z-index:2')&&app.includes('populatePetalCurtains()'));
 const latest=css.slice(css.lastIndexOf('/* December 2 — stronger reading weight'),css.lastIndexOf('/* December 2 floral clearance'));
 check('All guest text is bold, including explicit prior overrides and Arabic',latest.includes('font-weight:700!important;font-synthesis:weight')&&latest.includes('#blessings .live-religious p')&&latest.includes('#venue .venue-overlay :is(h2,p,small,span,a,button)'));
 check('First three opening lines are distinctly larger and bold',latest.includes('font-size:clamp(41px,11.2vw,64px)')&&latest.includes('font-size:clamp(33px,8.9vw,48px)')&&latest.includes('font-size:clamp(35px,9.4vw,52px)'));
 check('Clean arrow uses isolated class, standard downward chevron and no border', (html.match(/class="next-chevron"/g)||[]).length===5&&!html.includes('class="scroll-arrow"')&&html.includes('M6 10L14 18L22 10')&&latest.includes('animation:clear-chevron-bob')&&latest.includes('width:48px;min-width:48px;height:48px'));
 check('Venue is substantially more compact and buttons retain accessible targets',latest.includes('width:min(calc(100% - 32px),340px)')&&latest.includes('font-size:clamp(33px,9.4vw,48px)')&&latest.includes('font-size:clamp(26px,7vw,34px)')&&latest.includes('width:min(100%,250px);min-height:44px'));
 check('RSVP is smaller while interactive controls remain 44px',latest.includes('max-width:465px')&&latest.includes('font-size:clamp(27px,7.3vw,39px)')&&latest.includes('font-size:clamp(39px,10.5vw,60px)')&&latest.includes('font-size:clamp(18px,4.8vw,23px);min-height:44px'));
 const floral=css.slice(css.lastIndexOf('/* December 2 floral clearance'));
 check('Opening floral bands independently anchored and reserved in layout',floral.includes('padding-top:max(calc(var(--opening-flower-band) + 12px)')&&floral.includes('padding-bottom:max(calc(var(--opening-flower-band) + 4px)')&&floral.includes('::before{top:0;background-position:center top}')&&floral.includes('::after{bottom:0;background-position:center bottom}'));
 check('Larger Bismillah and praise, reduced vertical gaps',floral.includes('font-size:clamp(44px,11.7vw,69px)')&&floral.includes('font-size:clamp(35px,9.4vw,52px)')&&floral.includes('gap:clamp(4px,.8dvh,9px)')&&floral.includes('line-height:1.48'));
 check('Verse with restored star, bold one line with measured fitting after font load and resize',html.includes('class="verse-line">تشكر أرواحنا جداه كما ❋ يشكر روض الحدائق الديما</span>')&&floral.includes('white-space:nowrap')&&app.includes('line.getBoundingClientRect().width')&&app.includes('loadFont().then(fitOpeningVerse)')&&app.includes("show('letter',true);fitOpeningVerse()")&&app.includes('new ResizeObserver'));
 const fitSource=app.slice(app.indexOf('function fitOpeningVerse(){'),app.indexOf('function observeOpeningVerse(){'));
 let measured=36;const fakeStyle={removeProperty(){measured=36},set fontSize(x){measured=parseFloat(x)}};
 const fakeVerse={clientWidth:340,style:fakeStyle,querySelector(){return {getBoundingClientRect(){return {width:measured*16}}}}};
 const fit=new Function('document','getComputedStyle',fitSource+';return fitOpeningVerse;')({querySelector:()=>fakeVerse},()=>({fontSize:measured+'px'}));
 fit();check('Verse fit math keeps measured text within narrow viewport',measured*16<=338&&measured>20);
 fakeVerse.clientWidth=760;fit();check('Verse restores preferred size on wider viewport',measured===36);
 check('Petals concentrated at edges while center stays protected',floral.includes('opacity:.94')&&floral.includes('transparent 36%,transparent 64%')&&app.includes('side?position:70+position')&&floral.includes('position:relative;z-index:2'));
 check('Venue box removed with light text and full-width gradient',floral.includes('.venue-overlay::before{display:none;content:none;background:none}')&&floral.includes('color:#fff7e8!important')&&floral.includes('background:linear-gradient(180deg,transparent 24%')&&floral.includes('background:none;border:0;box-shadow:none'));
 const opening=html.slice(html.indexOf('id="blessings"'),html.indexOf('id="couplePage"'));
 const openingLayout=css.slice(css.lastIndexOf('/* Opening page: actual floral bands'),css.lastIndexOf('/* Closing and RSVP polish'));
 check('One top and one bottom floral band, no legacy duplicated backdrop on opening page', (opening.match(/class="opening-floral-band /g)||[]).length===2&&!opening.includes('class="classical-backdrop"')&&!opening.includes('class="opening-glow"')&&openingLayout.includes("url('/assets/white-floral-border.jpg')")&&openingLayout.includes('background-size:100% 100dvh'));
 check('Opening sequence top flowers, Bismillah, praise, verse, paragraph, arrow, bottom flowers', ['opening-floral-top','first-bismillah','first-praise','first-verse','first-intro','continueInvitation','opening-floral-bottom'].every((id,i,a)=>i===0||opening.indexOf(id)>opening.indexOf(a[i-1])));
 check('Opening content reserves real space, distinct gaps, large Bismillah and no overlap on smaller screens',openingLayout.includes('flex:0 0 var(--opening-band)')&&openingLayout.includes('gap:clamp(13px,2.1dvh,22px)')&&openingLayout.includes('font-size:clamp(36px,10vw,61px)')&&openingLayout.includes('height:auto;min-height:100dvh;max-height:none;overflow:visible')&&openingLayout.includes('white-space:nowrap')&&openingLayout.includes('margin-top:auto'));
 check('Petals restricted to opening page edges; no black outline introduced',openingLayout.includes('transparent 10%,transparent 90%')&&!openingLayout.includes('text-stroke')&&!openingLayout.includes('#couplePage')&&!openingLayout.includes('#venue'));
 const closingPolish=css.slice(css.lastIndexOf('/* Closing and RSVP polish'),css.lastIndexOf('/* Envelope insert: match'));
 const validSubmit=makeRsvp(initial,false);
 check('Both enabled and disabled RSVP buttons read Submit only',validSubmit.get('rsvpBody').innerHTML.includes('>Submit</button>')&&publicView.get('rsvpBody').innerHTML.includes('>Submit</button>')&&!app.includes('>Submit RSVP</button>'));
 check('Maroon submit button has accessible sizing, distinct disabled and focus styles',closingPolish.includes('min-height:46px')&&closingPolish.includes('background:#600c24')&&closingPolish.includes('color:#fffaf5!important')&&closingPolish.includes('#submitRsvp:disabled')&&closingPolish.includes('#submitRsvp:focus-visible'));
 check('Closing salutation larger, Arabic host text slightly smaller, Georgia date style',closingPolish.includes('font-size:clamp(21px,5.8vw,30px)')&&closingPolish.includes('font-size:clamp(31px,8.7vw,52px)')&&closingPolish.includes('font-size:clamp(34px,9.4vw,57px)')&&closingPolish.includes("font-family:Georgia,'Times New Roman',serif")&&html.includes('class="closing-date">14 · 01 · 2027'));
 check('Larger original closing monogram with masked gold reflection and reduced motion fallback',html.includes('class="closing-logo-polish"')&&html.includes('class="closing-monogram" src="/assets/new-monogram.webp"')&&html.includes('class="closing-logo-reflection" aria-hidden="true"')&&closingPolish.includes('width:clamp(146px,43vw,245px)')&&closingPolish.includes("mask:url('/assets/new-monogram.webp') center/contain no-repeat")&&closingPolish.includes('animation:closing-metal-reflection 6s')&&closingPolish.includes('@media(prefers-reduced-motion:reduce)')&&closingPolish.includes('display:none;animation:none'));
 const insertGold=css.slice(css.lastIndexOf('/* Envelope insert: match'),css.lastIndexOf('/* Selected Arabic gold accents'));
 check('Exact Arabic welcome greeting and original insert animation preserved',html.includes('class="gold-foil insert-welcome arabic" lang="ar" dir="rtl">ضيفنا العزيز</span>')&&css.includes('.envelope.opening .letter-insert{transform:translateY(-42%)}')&&!insertGold.includes('transform:'));
 check('Envelope greeting uses polished name palette without black outline or added shimmer',insertGold.includes('linear-gradient(145deg,#8a5914 0%,#b98224 22%,#f5d17b 43%,#d8a648 58%,#9d681b 79%,#d4a74d 100%)')&&insertGold.includes('-webkit-text-stroke:0')&&insertGold.includes('animation:none')&&insertGold.includes('background-clip:text')&&insertGold.includes('@media(forced-colors:active)')&&!insertGold.includes('#closingPage')&&!insertGold.includes('#blessings'));
 const eventPolish=css.slice(css.lastIndexOf('/* Selected Arabic gold accents'),css.lastIndexOf('/* Coordinated ten-point refinement'));
 check('Only Arabic third line and function title use matched polished gold; other opening text stays maroon',eventPolish.includes('#blessings .first-verse .verse-line')&&eventPolish.includes('#functionPage .arch-composition .function-title')&&eventPolish.includes('linear-gradient(145deg,#8a5914 0%,#b98224 22%,#f5d17b 43%,#d8a648 58%,#9d681b 79%,#d4a74d 100%)')&&eventPolish.includes('-webkit-text-stroke:0')&&!eventPolish.includes('.first-bismillah')&&!eventPolish.includes('.first-praise')&&!eventPolish.includes('.first-intro')&&!eventPolish.includes('#closingPage'));
 check('English function heading uses existing Cormorant italic and event date uses bundled Bodoni Moda',eventPolish.includes("font-family:'Cormorant Garamond',Georgia,serif;font-style:italic")&&eventPolish.includes("font-family:'Bodoni Moda';src:url('/assets/bodoni-moda.ttf')")&&eventPolish.includes('font-variant-numeric:lining-nums tabular-nums')&&eventPolish.includes('font-optical-sizing:auto')&&html.includes('<h2>Darees &amp; Paranwanu</h2>')&&html.includes('class="date-number">14'));
 const introText=html.match(/<p class="arabic first-intro">([^<]+)<\/p>/)[1];
 check('Opening paragraph has no leading comma, repeated spaces or detached punctuation',!introText.startsWith('،')&&!introText.startsWith(',')&&!/\s{2,}|\s[،,]|,/.test(introText)&&introText.includes('چھے، جے')&&openingLayout.includes('white-space:normal;'));
 check('Bismillah is approximately ten percent smaller while the verse and other typography are retained',openingLayout.includes('font-size:clamp(36px,10vw,61px);line-height:1.35')&&openingLayout.includes('font-size:clamp(30px,8vw,48px)')&&openingLayout.includes('font-size:clamp(18px,5.6vw,36px)')&&openingLayout.includes('font-size:clamp(22px,5.9vw,34px)'));
 check('Both blanket maroon color rules explicitly exclude Arabic event title', (css.match(/:not\(#rsvpError\):not\(\.function-title\),/g)||[]).length===2);
 check('Arabic gold accents have explicit non-maroon fallback, metallic fill and accessible override',eventPolish.includes('color:#9d681b!important;background:none;-webkit-text-fill-color:#9d681b!important')&&eventPolish.includes('-webkit-text-fill-color:transparent!important')&&eventPolish.includes('-webkit-text-fill-color:CanvasText!important')&&eventPolish.includes('-webkit-text-stroke:0'));
 check('Traced marriage vector replaces the live lettering without changing the names',html.includes('class="marriage-calligraphy" src="/assets/marriage-calligraphy-maroon.svg" alt="في شادي مع"')&&!html.includes('class="arabic marriage-line"')&&css.includes('.couple-connector .marriage-calligraphy{display:block')&&html.includes('/assets/bride-polished.svg')&&html.includes('/assets/groom-polished.svg'));
 check('Latest supplied marriage artwork is referenced by a new cache-safe asset, preserving name art',html.includes('/assets/marriage-calligraphy-maroon.svg')&&html.includes('width="811" height="351"')&&!html.includes('/assets/marriage-calligraphy.svg'));
 const ten=css.slice(css.lastIndexOf('/* Coordinated ten-point refinement'));
 check('01 Bismillah in maroon artwork, accessible exact Arabic',html.includes('src="/assets/bismillah-reference-maroon.svg" alt="بسم الله الرحمن الرحيم"')&&ten.includes('.bismillah-art{display:block'));
 check('02 Verse restores original decorative star and retains fitted text',html.includes('class="verse-line">تشكر أرواحنا جداه كما ❋ يشكر روض الحدائق الديما</span>')&&opening.includes('❋')&&app.includes('fitOpeningVerse'));
 check('03 Full supplied paragraph exactly preserved after punctuation normalization',introText==="الخمسة الأطهار ص ع والأئمة الابرار ع م ودعاتهم الاخيار رض لا سيما الداعي الاجل الفاطمي سيدنا محمد برهان الدين رض انے يه سگلا نا نعم الوارث الداعي الاجل الفاطمي سيدنا ومولانا عالي قدر مفضل سيف الدين ط ع نا احسانات نا ابشار همارا درميان جاري ححهسس انے آپنا انعامات نا بارش پےدرپے ورسے رهيا چہے، عجب اپنا فضل كرم نا سايا ني وادي كهندالا ما همنسس وساوي هماري زننگي ترو تازه كري رهيا چھے، جے نا شكر سي هم غلامو عاجز چہے، ببركة مولانا ومالكنا ط ع، هماري پياري دكري");
 check('04 Marriage SVG smaller and 05 wider gap between names',ten.includes('width:clamp(91px,30vw,145px)')&&ten.includes('gap:clamp(12px,2.4dvh,24px)')&&html.includes('بنت ملا مرتضى بهائي')&&html.includes('بن سيف الدين بهائي'));
 check('06 Solid gold accents retained; selected names restore metal',ten.includes('color:#94641b!important;-webkit-text-fill-color:#94641b!important;background:none!important')&&ten.includes('.insert-welcome')&&ten.includes('.verse-line')&&ten.includes('.function-title')&&html.includes('-polished.svg?v=metal37'));
 check('07 Event English typography switched',ten.includes("h2{font-family:'Bodoni Moda'")&&ten.includes("font-family:'Cormorant Garamond',Georgia,serif;font-weight:500!important;font-style:normal")&&ten.includes('.weekday,.year){font-family:system-ui'));
 check('08 Venue typography changed, original video and controls retained',ten.includes('.venue-overlay h2{font-family:')&&ten.includes('.venue-overlay .venue-location{font-family:system-ui')&&html.includes('data-src="/assets/venue.mp4"')&&html.includes('id="calendar"')&&app.includes('video.muted=true'));
 check('09 Both closing greetings solid gold and 10 closing date new typeface',ten.includes('.host-names > p:is(.closing-arabic,.eyebrow)')&&ten.includes(".closing-date{font-family:'Bodoni Moda'"));
 check('New supplied Bismillah preserves wide calligraphy aspect ratio and accessible text',html.includes('src="/assets/bismillah-reference-maroon.svg" alt="بسم الله الرحمن الرحيم" width="1000" height="176"')&&!html.includes('/assets/bismillah-maroon.svg'));
 check('Six-point refinement preserves smaller Bismillah and restores exact star and closing greeting',html.includes('تشكر أرواحنا جداه كما ❋ يشكر روض الحدائق الديما')&&html.includes('With Love and Warmest Wishes')&&!html.includes('With warm regards')&&css.includes('width:min(85%,425px)'));
 const six=css.slice(css.lastIndexOf('/* Six-point refinement'));
 check('Envelope restores original metallic finish and accessible fallback',six.includes('linear-gradient(145deg,#8a5914 0%,#b98224 22%,#f5d17b 43%')&&six.includes('-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important')&&six.includes('forced-colors:active'));
 check('Stable floral sizing and scrollable pages',six.includes('background-size:100% 100svh')&&six.includes('scroll-snap-type:y mandatory')&&six.includes('scroll-snap-stop:always')&&!six.includes('scroll-snap-type:y proximity')&&six.includes('height:auto;min-height:100vh;min-height:100dvh;max-height:none'));
 check('Clear date numbers, logo/date in normal flow with independent margin',six.includes('position:static;inset:auto;transform:none;flex:none')&&six.includes('margin:clamp(24px,4svh,44px)')&&six.includes("font-family:Georgia,'Times New Roman',serif")&&six.includes('font-variant-numeric:lining-nums tabular-nums'));
 const pinyon=css.slice(css.lastIndexOf('/* Pinyon Script'));
 check('Pinyon Script is self-hosted and restricted to English display headings and date words',pinyon.includes("src:url('/assets/pinyon-script.ttf')")&&pinyon.includes('.arch-composition h2')&&pinyon.includes('.arch-date :is(.weekday,.month)')&&pinyon.includes('.host-names .eyebrow')&&!pinyon.includes('.date-number')&&!pinyon.includes('.closing-date')&&!pinyon.includes('.arabic'));
 {
 const deviceSource=app.slice(app.indexOf('function isMobileInvitationDevice('),app.indexOf('function showMobileOnly('));
 const allowed=new Function(deviceSource+';return isMobileInvitationDevice;')();
 const phone={userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',platform:'iPhone'};
 const galaxy={userAgent:'Mozilla/5.0 (Linux; Android 14; SM-S918U) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',platform:'Linux armv8l',userAgentData:{mobile:true,platform:'Android'}};
 const tablet={userAgent:'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',platform:'iPad'};
 check('iPhone, Android and iPad in mobile mode can open guest invitations',[phone,galaxy,tablet].every(allowed));
 const desktopDevices=[
 {userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0',platform:'Win32'},
 {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',platform:'MacIntel'},
 {userAgent:'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0',platform:'Linux x86_64'},
 {userAgent:'Mozilla/5.0 (X11; CrOS x86_64) Chrome/131.0'},
 {...galaxy,userAgentData:{mobile:false,platform:'Android'}},
 {userAgent:'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Safari/537.36'},
 {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',platform:'MacIntel',maxTouchPoints:5},
 {userAgent:''}
 ];
 check('PCs, laptops and typical mobile desktop modes are blocked',desktopDevices.every(d=>!allowed(d)));
 const mainSource=app.slice(app.indexOf('async function main(){'),app.lastIndexOf('main().catch'));
 let actions=[];
 const runMain=(path,device)=>new Function('path','navigator','token','login','rpc','renderDashboard','refresh','setInterval','errorScreen','isMobileInvitationDevice','showMobileOnly','invitation',mainSource+';return main();')(path,device,'a'.repeat(64),()=>actions.push('admin'),async()=>actions.push('rpc'),()=>actions.push('family'),async()=>actions.push('refresh'),()=>{},()=>actions.push('family-disabled'),allowed,()=>actions.push('blocked'),()=>actions.push('invite'));
 await runMain('/invite',desktopDevices[0]);await runMain('/preview',desktopDevices[1]);await runMain('/',desktopDevices[2]);
 check('Guest routes block desktop before any guest invitation or RPC initialization',actions.join(',')==='blocked,blocked,blocked');
 actions=[];await runMain('/invite',phone);await runMain('/admin',desktopDevices[0]);await runMain('/family',desktopDevices[1]);
 check('Mobile invitations and admin route are preserved; family access is disabled',actions.join(',')==='invite,admin,family-disabled');
 check('Blocked message is plain text with a white background and new JS cache version',app.includes("root.textContent='Please open this website on a mobile device.'")&&css.includes('body.mobile-only-blocked{margin:0;background:#fff')&&html.includes('/app.js?v=maroon-50'));
 }
 {
 const resolverSource=app.slice(app.indexOf('function resolveWeddingRoute('),app.indexOf('const C='));
 const resolve=new Function(resolverSource+';return resolveWeddingRoute;')();
 const loc=(pathname,search='')=>({pathname,search});
 check('Dashboard routing supports dedicated pages, canonical URLs and trailing slashes',['/admin','/admin/','/admin.html'].every(p=>resolve(loc(p))==='/admin')&&['/family','/family/','/family.html'].every(p=>resolve(loc(p))==='/family'));
 check('Dedicated dashboard entry wins over an unexpected rewritten URL',resolve(loc('/'),'admin')==='/admin'&&resolve(loc('/'),'family')==='/family');
 check('Root query fallback supports both dashboard roles without altering guest invitation routes',resolve(loc('/','?dashboard=admin'))==='/admin'&&resolve(loc('/index.html','?dashboard=family'))==='/family'&&resolve(loc('/invite','?dashboard=admin'))==='/invite'&&resolve(loc('/'))==='/');
 }
 {
 const partial=Object.fromEntries(statsFn([{allocated:10,attending:5,status:'accepted'}]));
 const full=Object.fromEntries(statsFn([{allocated:16,attending:16,status:'accepted'}]));
 const empty=Object.fromEntries(statsFn([]));
 check('Ten allocated, five confirmed, five not attending, zero pending, one thaal',partial['Allocated guests']===10&&partial['Confirmed guests']===5&&partial['Guests not attending']===5&&partial['Pending allocated']===0&&partial['Confirmed thaal']===1&&full['Confirmed thaal']===2&&empty['Confirmed thaal']===0);
 const code='Ab1_Xy7-zR2mN9Qa',long='a'.repeat(64),origin='https://example.test';
 const linkFn=new Function(section('function guestLink(','async function copyLink')+';return guestLink;')();
 check('Short URL uses local random code and legacy link remains available',linkFn({short_code:code,token:long},origin)===origin+'/#s='+code&&linkFn({token:long},origin)===origin+'/invite#token='+long);
 const calls=[];const shortGuest=await resolve('',async(name,body)=>{calls.push([name,body]);return name==='wedding_resolve_short'?long:{...initial,opened:body.p_open};})(true,code);
 check('Short guest link resolves then calls unchanged guest lookup with original token',shortGuest.allocated===4&&shortGuest.opened&&calls.length===2&&calls[0][0]==='wedding_resolve_short'&&calls[0][1].p_code===code&&calls[1][1].p_token===long);
 const invalid=await resolve('',async()=>{throw Error('Invalid invitation');})(false,code);
 check('Revoked or deleted short link cannot enable RSVP',invalid.public_view&&invalid.allocated===0&&invalid.reason==='invalid');
 check('Admin has card view and desktop table, responsive layout and exact-name delete validation',app.includes('id="guestCards"')&&app.includes('id="tableBody"')&&app.includes('input.value!==r.guest_name')&&app.includes("admin('delete',{id:r.id,confirm_name:input.value})")&&css.includes('.admin .table-scroll{display:none}')&&css.includes('.admin .guest-cards{display:grid;')&&!app.includes('family_create')&&!app.includes('id="createFamily"'));
 }
 check('Mobile guest cards stretch to panel width without inherited article margins',css.includes('grid-template-columns:minmax(0,1fr);justify-items:stretch;width:100%;gap:12px')&&css.includes('.admin .guest-card{width:100%;min-width:0;max-width:none;margin:0;justify-self:stretch'));
 {
 const payload=new Function(section('function guestEditorPayload(','function openGuestEditor(')+';return guestEditorPayload;')();
 const r={id:'test',guest_name:'Test Family',allocated:10,attending:5,status:'accepted'};
 const edit=payload(r,'edit',{name:' Corrected Family ',allocated:'12'});
 check('Edit saves both name and allocation without changing link identity',edit.id==='test'&&edit.guest_name==='Corrected Family'&&edit.allocated===12&&Object.keys(edit).length===3);
 let rejected=0;for(const values of [{name:'Test',allocated:'4'},{name:'Test',allocated:'3.5'},{name:'',allocated:'10'},{name:'Test',allocated:'101'}]){try{payload(r,'edit',values);}catch{rejected++;}}
 check('Edit blocks invalid allocation and allocation below confirmed guests',rejected===4);
 const accepted=payload(r,'response',{status:'accepted',attending:'7'}),declined=payload(r,'response',{status:'declined',attending:'7'}),pending=payload(r,'response',{status:'pending',attending:'7'});
 check('RSVP selection saves the chosen attendance and resets count for declined or pending',accepted.attending===7&&declined.attending===0&&pending.attending===0&&pending.status==='pending');
 let invalid=0;for(const values of [{status:'accepted',attending:11},{status:'accepted',attending:0},{status:'accepted',attending:1.5},{status:'unknown',attending:2}]){try{payload(r,'response',values);}catch{invalid++;}}
 check('RSVP correction rejects invalid status and out-of-range counts',invalid===4);
 check('Guest editor uses native dialogs and status and attendee selectors, replacing browser prompts',app.includes('id="guestEditor"')&&app.includes('id="editorName"')&&app.includes('id="editorAllocated"')&&app.includes('id="editorStatus"')&&app.includes('id="editorAttending"')&&app.includes("openGuestEditor(r,action)")&&!app.includes("prompt('Guest or family name'")&&!app.includes("prompt('Enter accepted, declined or pending'"));
 }
 {
 const short='K8x2mP7qR4',old='Ab1_Xy7-zR2mN9Qa',long='a'.repeat(64),origin='https://example.test';
 const fromHash=new Function(section('function shortCodeFromHash(','const invitationShortCode=')+';return shortCodeFromHash;')();
 const params={get:k=>k==='s'?old:null};
 check('Bare 10-character fragment and previous s= fragments are supported',fromHash('#'+short,params)===short&&fromHash('#s='+old,params)===old);
 const linkFn=new Function(section('function guestLink(','async function copyLink')+';return guestLink;')();
 check('Copy and WhatsApp prefer the new shorter URL but preserve legacy fallback',linkFn({compact_code:short,short_code:old,token:long},origin)===origin+'/#'+short&&linkFn({short_code:old,token:long},origin)===origin+'/#s='+old);
 const calls=[];const guest=await resolve('',async(name,body)=>{calls.push([name,body]);return name==='wedding_resolve_short'?long:{...initial,opened:body.p_open};})(true,short);
 check('Compact invitation resolves to original guest token and attendance',guest.allocated===4&&calls[0][1].p_code===short&&calls[1][1].p_token===long);
 }
 check('Wedding sharing metadata is generic, static and includes a landscape PNG',html.includes('property="og:title" content="Khadijah &amp; Qutbuddin | Wedding Invitation"')&&html.includes('property="og:image" content="https://wedding-invite-dl6.pages.dev/assets/wedding-share-v3.png"')&&html.includes('property="og:image:width" content="1200"')&&html.includes('property="og:image:height" content="630"')&&!html.slice(0,html.indexOf('</head>')).includes('#token=')&&html.includes('noindex,nofollow,noarchive'));
 check('Share artwork alternative text identifies original Arabic name calligraphy and date',html.includes('Original Arabic bride and groom calligraphy, 14 January 2027'));
 {
 const listeners={doc:new Map(),win:new Map()},events=map=>({addEventListener:(k,f)=>map.set(k,f),removeEventListener:(k,f)=>{if(map.get(k)===f)map.delete(k)}});
 const doc={...events(listeners.doc),hidden:false},win=events(listeners.win);
 let calls=0,intervalFn=null,delay=0,clock=10000,clears=0;
 const env=new Function('doc','win','refresh','$','setInterval','clearInterval','Date',section('function startAdminRefresh(','let refreshSequence=0;').replace('doc=document,win=window','doc,win')+';let timer=null,busy=false,accessToken="test";return {start:()=>startAdminRefresh(doc,win),stop:stopAdminRefresh,busy:v=>busy=v,session:v=>accessToken=v};')(doc,win,async()=>{calls++;},()=>({}),(f,ms)=>{intervalFn=f;delay=ms;return 1;},()=>{clears++;},{now:()=>clock});
 const settle=async()=>{await Promise.resolve();await Promise.resolve();};
 env.start();check('Admin retains 30-second polling',delay===30000);
 doc.hidden=true;listeners.doc.get('visibilitychange')();await settle();check('No refresh while backgrounded',calls===0);
 doc.hidden=false;listeners.doc.get('visibilitychange')();await settle();check('Visibility restoration triggers immediate refresh',calls===1);
 listeners.win.get('focus')();listeners.win.get('pageshow')();await settle();check('Duplicate resume events are coalesced',calls===1);
 clock+=2000;listeners.win.get('focus')();await settle();check('Returning focus triggers immediate refresh',calls===2);
 clock+=2000;env.busy(true);listeners.win.get('pageshow')();await settle();check('No automatic refresh during pending mutation',calls===2);
 env.busy(false);clock+=30000;await intervalFn();check('Periodic refresh still runs',calls===3);
 env.stop();check('Logout removes timer and all resume event listeners',listeners.doc.size===0&&listeners.win.size===0&&clears>=1);
 }
 check('Kindly RSVP uses upright readable Georgia rather than Pinyon Script',css.includes(".invitation-view #letter #rsvp .response-sheet h2{\n font-family:Georgia,'Times New Roman',serif;")&&css.includes('.invitation-view #letter #rsvp .response-sheet h2 i{font-style:normal;font-weight:400}')&&!css.includes('.invitation-view #letter #rsvp .response-sheet h2,\n.invitation-view #letter #rsvp .response-sheet h2 i{'));
 {
 const fn=new Function(section('function guestLink(','async function copyLink')+';return invitationMessage;')();
 const msg="*Salaam e Jameel*\n\nHamara ghar ma, Shadi ni Masarrat Naseeb thai che, ye munasabat si lonavala ma *khushi nu jaman* kidu che, ehma aapne Mal Ikraam Izan araz kariye che.\n\nZaroor Padharjo, Ghani Khushi thase 😊\n\nKindly RSVP, taake jaman zaaiye na thai.",origin='https://example.test',code='K8x2mP7qR4',old='Ab1_Xy7-zR2mN9Qa',long='a'.repeat(64);
 const invite={compact_code:code,short_code:old,token:long};
 const result=fn(invite,origin);
 check('Invitation text preserves exact wording, WhatsApp bold markers, emoji and paragraph breaks',result===msg+'\n\n'+origin+'/#'+code);
 check('Both share and copy use the same full personalized message',app.includes("if(action==='copy')return copyLink(invitationMessage(r));")&&app.includes("encodeURIComponent(invitationMessage(r))")&&app.includes('data-action="copy">Copy invitation</button>')&&!app.includes('You are warmly invited to Khadijah & Qutubuddin’s wedding celebration.'));
 check('Invitation message retains legacy link support and WhatsApp URL encoding',fn({short_code:old,token:long},origin)===msg+'\n\n'+origin+'/#s='+old&&fn({token:long},origin)===msg+'\n\n'+origin+'/invite#token='+long&&decodeURIComponent(encodeURIComponent(result))===result);
 }
 {
 const notices=[],gate=new Function('errorScreen',section('function blockInvalidInvitation(','function updateGreeting()')+';return blockInvalidInvitation;')((...args)=>notices.push(args));
 check('Revoked or deleted invitation gets a clear blocking screen without retry',gate({public_view:true,reason:'invalid'})===true&&notices[0][0]==='This invitation link is no longer available.'&&notices[0][1]===false);
 check('Temporary lookup failure is blocked with retry instead of being called revoked',gate({public_view:true,reason:'unavailable'})===true&&notices[1][1]===true);
 check('Valid invitation and intentionally public homepage remain available',gate({allocated:4})===false&&gate({public_view:true,reason:'none'})===false);
 const run=async(initial,second)=>{
  const effects=[],open={disabled:false},other={content:{cloneNode:()=>({})},onclick:null,classList:{add:()=>effects.push('animate')}},el=id=>id==='open'?open:other;
  let calls=0;
  const f=new Function('loadInvitationGuest','blockInvalidInvitation','document','root','$','updateGreeting','renderRsvp','calendar','loadFont','fitOpeningVerse','observeOpeningVerse','populatePetalCurtains','reduced','startInvitationMusic','show','observe','setTimeout','let guest,busy=false;'+section('async function invitation(){','function stats(')+';return invitation;')(async()=>{calls++;return calls===1?initial:second},r=>{if(r.public_view&&r.reason!=='none'){effects.push('blocked');return true;}return false},{body:{classList:{add:()=>effects.push('body')}},querySelectorAll:()=>[]},{replaceChildren:()=>effects.push('mount')},el,()=>effects.push('greeting'),()=>{},()=>{},()=>Promise.resolve(),()=>{},()=>{},()=>{},true,()=>{effects.push('music');return ()=>effects.push('stopMusic');},()=>effects.push('show'),()=>effects.push('observe'),()=>{});
  await f();if(open.onclick)await open.onclick();return effects;
 };
 const rejected=await run({public_view:true,reason:'invalid'});
 check('Revoked link blocks before mounting the envelope or wedding content',rejected.join(',')==='blocked');
 const revokedAfterLoad=await run({allocated:4},{public_view:true,reason:'invalid'});
 check('Revoked after envelope loads cannot reveal letter and stops music',revokedAfterLoad.includes('stopMusic')&&revokedAfterLoad.includes('blocked')&&!revokedAfterLoad.includes('show')&&!revokedAfterLoad.includes('animate'));
 const valid=await run({allocated:4},{allocated:4});
 check('Valid invitation still mounts and opens normally',valid.includes('mount')&&valid.includes('show')&&valid.includes('animate')&&!valid.includes('blocked'));
 }
 return results;
}
const results=await runRegression(readFileSync('app.js','utf8'),readFileSync('index.html','utf8'),readFileSync('style.css','utf8'));
for(const name of results)console.log('PASS '+name);
console.log(results.length+' regression checks passed. These are source-level tests with mocked DOM/RPC, not live browser or database tests.');
