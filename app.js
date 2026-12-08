'use strict';
function resolveWeddingRoute(loc,entry=''){
 const pathname=(loc.pathname||'/').replace(/\/+$/,'')||'/';
 const normalized=pathname.replace(/\.html$/i,'');
 if(entry==='admin'||entry==='family')return '/'+entry;
 if(normalized==='/admin'||normalized==='/family')return normalized;
 if(pathname==='/'||normalized==='/index'){
  const route=(loc.search||'').match(/(?:^\?|&)dashboard=(admin|family)(?:&|$)/)?.[1];
  if(route==='admin'||route==='family')return '/'+route;
 }
 return normalized==='/index'?'/':normalized;
}
const C=window.WEDDING_CONFIG||{}, root=document.getElementById('root'), fragment=new URLSearchParams(location.hash.slice(1)), path=resolveWeddingRoute(location,document.body.dataset.dashboard||'');
let token=fragment.get('token')||'';
function shortCodeFromHash(hash,params){
 const bare=String(hash||'').replace(/^#/,'');
 return /^[A-Za-z0-9_-]{10}$/.test(bare)?bare:params.get('s')||'';
}
const invitationShortCode=shortCodeFromHash(location.hash,fragment);
const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let accessToken='', guest=null, rows=[], busy=false, timer=null, music=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function errorScreen(message,retry=true,title='Wedding Invitation'){root.innerHTML='<div class="error-screen"><h2>'+esc(title)+'</h2><p>'+esc(message)+'</p>'+(retry?'<button id="reload" class="cta">Try again</button>':'')+'</div>';if(retry)$('reload').onclick=()=>location.reload();}
async function request(route,body,auth=false){
 if(!C.url||!C.key)throw Error('Wedding service has not been configured.');
 const headers={'apikey':C.key,'Content-Type':'application/json'};
 if(auth){if(!accessToken)throw Error('Sign in first.');headers.Authorization='Bearer '+accessToken;}
 const res=await fetch(C.url+route,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store',referrerPolicy:'no-referrer'});
 const json=await res.json().catch(()=>({}));if(!res.ok)throw Error(json.message||json.msg||json.error_description||'Unable to complete the request.');return json;
}
const rpc=(name,body,auth=false)=>request('/rest/v1/rpc/'+name,body,auth);
const admin=(action,data={})=>rpc('wedding_admin',{p_action:action,p_data:data},true);
function show(id,visible){$(id).hidden=!visible}
async function loadFont(){try{const f=await document.fonts.load('24px "Kanz-al-Marjaan"');if(!f.length)throw Error();}catch(e){document.documentElement.classList.add('font-missing');const p=document.createElement('div');p.className='font-warning';p.textContent='The Arabic font could not load. Please reload your invitation.';$('letter').prepend(p);}}
function calendarTarget(device={}){
 const ua=String(device.userAgent||''),platform=String(device.platform||''),hint=String(device.userAgentData?.platform||'');
 const android=/Android/i.test(ua+' '+hint);
 const apple=!android&&(/iPhone|iPad|iPod|Macintosh|Mac OS X/i.test(ua)||/Mac|iPhone|iPad|iPod/i.test(platform+' '+hint));
 if(apple)return {provider:'apple',href:'/wedding.ics'};
 return {provider:'google',href:'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Darees & Paranwanu — Khadijah & Qutbuddin',dates:'20270114T073000Z/20270114T073000Z',ctz:'Asia/Kolkata',location:'Hatemi Retreats, Zainee Baugh, Lonavala, Maharashtra, India',details:'Start 1 PM IST; end time not specified. https://maps.app.goo.gl/Fog3jcmgD3iV9pnt9'})};
}
function calendar(){ $('calendar').href=calendarTarget(navigator).href; }
function download(name,content,type){const u=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function renderRsvp(){
 const box=$('rsvpBody');box.replaceChildren();
 if(!Number.isInteger(guest.allocated)||guest.allocated<1||guest.public_view){const note=guest.reason==='unavailable'?'We could not verify your invitation. Please reload your personal link to try again.':guest.reason==='invalid'?'This invitation link is invalid or no longer active. Please use your valid personal invitation link.':'RSVP is available only through a personal invitation link.';box.innerHTML='<p class="small">Reserved for up to 0 guests</p><form id="rsvpForm"><fieldset disabled aria-disabled="true" class="public-rsvp"><div class="choices"><label class="choice"><input type="radio" name="attendance" disabled> Joyfully Accept</label><label class="choice"><input type="radio" name="attendance" disabled> Regretfully Decline</label></div><label>Number attending<select id="guestCount" disabled><option value="0">0</option></select></label><button id="submitRsvp" class="cta" type="submit" disabled>Submit</button></fieldset></form><p class="small">'+esc(note)+'</p>';$('rsvpForm').onsubmit=e=>{e.preventDefault();};return;}
 if(guest.status!=='pending'){box.innerHTML='<div class="line"></div><h3>Thank you for responding</h3><p>'+ (guest.status==='accepted'?'Joyfully accepted · '+esc(guest.attending)+' attending':'Regretfully declined')+'</p><p class="small">Your response has been recorded.</p>';return;}
 if(guest.closed){box.textContent='RSVP submissions are now closed. Thank you.';return;}
 box.innerHTML='<p><strong>'+esc(guest.guest_name)+'</strong></p><p class="small">Reserved for up to '+esc(guest.allocated)+' guest(s)</p><form id="rsvpForm"><div class="choices"><label class="choice"><input type="radio" name="attendance" value="accepted" required> Joyfully Accept</label><label class="choice"><input type="radio" name="attendance" value="declined" required> Regretfully Decline</label></div><label id="countLabel" hidden>Number attending<select id="guestCount"></select></label><button id="submitRsvp" class="cta" type="submit">Submit</button></form>';
 for(let i=1;i<=guest.allocated;i++)$('guestCount').add(new Option(i,i));
 const form=$('rsvpForm');form.onchange=()=>show('countLabel',form.elements.attendance.value==='accepted');
 form.onsubmit=async e=>{e.preventDefault();if(busy||guest.public_view||!Number.isInteger(guest.allocated)||guest.allocated<1||!/^[a-f0-9]{64}$/.test(token))return;const status=form.elements.attendance.value,count=status==='accepted'?Number($('guestCount').value):0;if(!['accepted','declined'].includes(status)||!Number.isInteger(count)||(status==='accepted'&&(count<1||count>guest.allocated)))return;busy=true;
 const d=$('confirm');$('confirmText').textContent=status==='accepted'?'Confirm attendance for '+count+' guest(s)?':'Confirm that you will not attend?';
 d.returnValue='cancel';d.showModal();await new Promise(resolve=>d.addEventListener('close',resolve,{once:true}));if(d.returnValue!=='confirm'){busy=false;return;}
 $('submitRsvp').disabled=true;$('rsvpError').textContent='';
 try{guest=await rpc('wedding_rsvp',{p_token:token,p_status:status,p_attending:count});renderRsvp();}
 catch(e){$('rsvpError').textContent=e.message;try{guest=await rpc('wedding_guest',{p_token:token,p_open:false});renderRsvp();}catch{}}
 finally{busy=false;if($('submitRsvp'))$('submitRsvp').disabled=false;}};
}
// Fit the shaped Arabic verse to the available width after opening, font load and resize.
function fitOpeningVerse(){
 const verse=document.querySelector('#blessings .first-verse'),line=verse?.querySelector('.verse-line');
 if(!verse||!line||verse.clientWidth<10)return;
 verse.style.removeProperty('font-size');
 const available=verse.clientWidth-2;
 let size=parseFloat(getComputedStyle(verse).fontSize);
 if(!Number.isFinite(size)||size<=0)return;
 for(let i=0;i<4;i++){
  const width=line.getBoundingClientRect().width;
  if(!width||width<=available)break;
  size=Math.floor(size*available/width*10)/10;
  verse.style.fontSize=size+'px';
 }
}
function observeOpeningVerse(){
 const verse=document.querySelector('#blessings .first-verse');
 if(!verse)return;
 fitOpeningVerse();
 if('ResizeObserver' in window){
  let lastWidth=0;
  const observer=new ResizeObserver(()=>{if(verse.clientWidth!==lastWidth){lastWidth=verse.clientWidth;fitOpeningVerse();}});
  observer.observe(verse);
 }else window.addEventListener('resize',fitOpeningVerse,{passive:true});
 document.fonts?.ready.then(fitOpeningVerse);
}
function populatePetalCurtains(){
 if(reduced)return;
 for(const curtain of document.querySelectorAll('.petal-curtain')){
  const fragment=document.createDocumentFragment();
  const total=60;
  for(let i=0;i<total;i++){
   const p=document.createElement('i');p.className='falling-petal';
   const side=i%2===0,position=(Math.floor(i/2)/(total/2-1))*29;
   p.style.setProperty('--start',(side?position:70+position)+'%');
   p.style.setProperty('--width',(13+Math.random()*19)+'px');
   p.style.setProperty('--drift',(-80+Math.random()*160)+'px');
   p.style.setProperty('--turn',(-280+Math.random()*560)+'deg');
   const duration=6.5+Math.random()*6.5;
   p.style.setProperty('--duration',duration+'s');
   p.style.setProperty('--delay',(-Math.random()*duration)+'s');fragment.append(p);
  }curtain.append(fragment);
 }
}
// Playback starts in the envelope tap, before the asynchronous guest lookup.
function startInvitationMusic(){
 if(!C.music||music)return;
 const toggle=$('musicToggle');music=new Audio(C.music);music.loop=true;music.preload='auto';
 let wanted=true,fade=0,volume=.08;
 const paint=()=>{const playing=!music.paused&&!music.ended;toggle.textContent=playing?'♪':'♫';toggle.dataset.muted=String(!playing);toggle.setAttribute('aria-label',playing?'Mute music':'Play music');toggle.setAttribute('aria-pressed',String(playing));};
 const stopFade=()=>{if(fade){clearInterval(fade);fade=0;}};
 const ramp=()=>{stopFade();try{music.volume=volume;}catch{}if(volume>=.6)return;fade=setInterval(()=>{volume=Math.min(.6,volume+.04);try{music.volume=volume;}catch{}if(volume>=.6)stopFade();},100);};
 const play=()=>{if(!wanted||document.hidden||!music.paused)return;try{music.play().then(()=>{if(wanted&&!document.hidden&&!music.paused){ramp();paint();}}).catch(()=>paint());}catch{paint();}};
 const pause=()=>{stopFade();music.pause();paint();};
 music.addEventListener('play',paint);music.addEventListener('pause',paint);music.addEventListener('ended',paint);music.addEventListener('error',()=>{stopFade();paint();});
 toggle.onclick=()=>{if(!music.paused){wanted=false;pause();}else{wanted=true;play();}};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else play();});
 window.addEventListener('pagehide',pause);window.addEventListener('pageshow',play);
 try{music.volume=volume;}catch{}show('musicToggle',true);paint();play();
 return ()=>{wanted=false;pause();};
}
function observe(){
 const video=$('venueVideo'),letter=$('letter');let videoVisible=false;
 const syncVideo=()=>{if(videoVisible&&!document.hidden){if(!video.getAttribute('src'))video.src=video.dataset.src;video.muted=true;video.play().catch(()=>{});}else video.pause();};
 const curtains=Array.from(document.querySelectorAll('.petal-curtain'));
 if(!('IntersectionObserver' in window)){document.querySelectorAll('.reveal').forEach(e=>e.classList.add('visible'));curtains.forEach(c=>c.classList.add('petal-in-view'));videoVisible=true;syncVideo();return;}
 const petalObserver=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('petal-in-view',e.isIntersecting)),{root:letter,threshold:0});
 curtains.forEach(c=>petalObserver.observe(c));
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
  const visible=e.isIntersecting&&e.intersectionRatio>=.35;
  if(e.target===video){if(videoVisible!==visible){videoVisible=visible;syncVideo();}return;}
  if(e.isIntersecting)e.target.classList.add('visible');
 }),{root:letter,threshold:[0,.15,.35,.65]});
 document.querySelectorAll('.reveal').forEach(e=>observer.observe(e));observer.observe(video);
 document.addEventListener('visibilitychange',()=>{syncVideo();document.body.classList.toggle('pause-petals',document.hidden);});
}
function publicGuest(reason='none'){return {guest_name:'',allocated:0,status:'pending',attending:0,closed:false,public_view:true,reason};}
async function loadInvitationGuest(open,code=typeof invitationShortCode==='undefined'?'':invitationShortCode){
 if(!token&&code){
  if(!/^(?:[A-Za-z0-9_-]{10}|[A-Za-z0-9_-]{16})$/.test(code))return publicGuest('invalid');
  try{const resolved=await rpc('wedding_resolve_short',{p_code:code});
   if(typeof resolved!=='string'||!/^[a-f0-9]{64}$/.test(resolved))return publicGuest('invalid');token=resolved;
  }catch(e){return publicGuest(/invalid invitation/i.test(e.message)?'invalid':'unavailable');}
 }
 if(!token)return publicGuest();
 if(!/^[a-f0-9]{64}$/.test(token))return publicGuest('invalid');
 try{const result=await rpc('wedding_guest',{p_token:token,p_open:open});if(!result||!Number.isInteger(result.allocated)||result.allocated<1||typeof result.guest_name!=='string')return publicGuest('invalid');return result;}
 catch(e){return publicGuest(/invalid invitation/i.test(e.message)?'invalid':'unavailable');}
}
function blockInvalidInvitation(result){
 if(!result?.public_view||result.reason==='none')return false;
 if(result.reason==='unavailable')errorScreen('We could not verify your invitation. Please try again.',true,'Unable to open invitation');
 else errorScreen('This invitation link is no longer available.',false,'Invitation unavailable');
 return true;
}
function updateGreeting(){
 $('guestGreeting').textContent=guest.public_view?'Dear Guest':'Dear '+guest.guest_name;
}
async function invitation(){
 guest=await loadInvitationGuest(false);
 if(blockInvalidInvitation(guest))return;
 document.body.classList.add('invitation-view');root.replaceChildren($('invitation').content.cloneNode(true));updateGreeting();renderRsvp();calendar();loadFont().then(fitOpeningVerse);observeOpeningVerse();populatePetalCurtains();const go=id=>$(id).scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'});$('continueInvitation').onclick=()=>go('couplePage');document.querySelectorAll('.next-page').forEach(button=>button.onclick=()=>go(button.dataset.next));
 $('open').onclick=async()=>{if(busy)return;busy=true;$('open').disabled=true;const stopMusic=startInvitationMusic();guest=await loadInvitationGuest(true);
 if(guest.public_view&&guest.reason!=='none'){stopMusic?.();busy=false;blockInvalidInvitation(guest);return;}
 updateGreeting();show('letter',true);fitOpeningVerse();renderRsvp();document.body.classList.add('invitation-opening');$('envelope').classList.add('opening');
 observe();setTimeout(()=>{$('envelope').remove();$('blessings').focus({preventScroll:true});},reduced?0:2650);busy=false;};
}
function stats(data){const a=data.filter(x=>!x.revoked),accepted=a.filter(x=>x.status==='accepted'),declined=a.filter(x=>x.status==='declined'),pending=a.filter(x=>x.status==='pending'),sum=(r,k)=>r.reduce((v,x)=>v+Number(x[k]||0),0),confirmed=sum(accepted,'attending');
 return [['Allocated guests',sum(a,'allocated')],['Confirmed guests',confirmed],['Guests not attending',sum(accepted,'allocated')-confirmed+sum(declined,'allocated')],['Pending allocated',sum(pending,'allocated')],['Confirmed thaal',Math.ceil(confirmed/8)]];}
const fmtDate=v=>v?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(v)):'—';
function guestLink(r,origin=location.origin){return /^[A-Za-z0-9_-]{10}$/.test(r.compact_code||'')?origin+'/#'+r.compact_code:/^[A-Za-z0-9_-]{16}$/.test(r.short_code||'')?origin+'/#s='+r.short_code:origin+'/invite#token='+r.token;}
const invitationMessageText="*Salaam e Jameel*\n\nHamara ghar ma, Shadi ni Masarrat Naseeb thai che, ye munasabat si lonavala ma *khushi nu jaman* kidu che, ehma aapne Mal Ikraam Izan araz kariye che.\n\nZaroor Padharjo, Ghani Khushi thase 😊\n\nKindly RSVP, taake jaman zaaiye na thai.";
function invitationMessage(r,origin=location.origin){return invitationMessageText+'\n\n'+guestLink(r,origin);}
async function copyLink(s){try{await navigator.clipboard.writeText(s);message('Invitation copied.');}catch{
 const dlg=document.createElement('dialog');dlg.className='admin-edit-dialog';dlg.setAttribute('aria-label','Copy invitation');
 const title=document.createElement('h2');title.textContent='Copy invitation';const hint=document.createElement('p');hint.textContent='Select and copy the full message below.';
 const area=document.createElement('textarea');area.value=s;area.readOnly=true;area.rows=12;area.style.cssText='width:100%;box-sizing:border-box;resize:vertical;font:inherit;line-height:1.4;margin:12px 0;';const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dlg.close();dlg.append(title,hint,area,close);document.querySelector('.admin').append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal();area.focus();area.select();
}}
function message(s,error=false){const el=$('dashboardMessage');if(el){el.textContent=s;el.classList.toggle('error',error);}}
function filtered(){const search=($('search')?.value||'').trim().toLowerCase(),status=$('filter')?.value||'';return rows.filter(r=>r.guest_name.toLowerCase().includes(search)&&(!status||(status==='revoked'?r.revoked:!r.revoked&&r.status===status)));}
function xlsxWorkbook(records){
 const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const rowsXml=records.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>typeof v==='number'?'<c r="'+String.fromCharCode(65+j)+(i+1)+'"><v>'+v+'</v></c>':'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join('')+'</row>').join('');
 const entries={
 '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="RSVP" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 'xl/worksheets/sheet1.xml':'<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="4" width="15" customWidth="1"/><col min="5" max="6" width="30" customWidth="1"/></cols><sheetData>'+rowsXml+'</sheetData><autoFilter ref="A1:F'+records.length+'"/></worksheet>'};
 const utf8=s=>Uint8Array.from(Array.from(encodeURIComponent(s).match(/%[0-9A-F]{2}|./g)||[],c=>c[0]==='%'?parseInt(c.slice(1),16):c.charCodeAt(0)));
 const parts=[],central=[];let offset=0,centralSize=0;
 const crc32=b=>{let c=0xffffffff;for(const n of b){c^=n;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
 function head(n){const bytes=new Uint8Array(n),v=new DataView(bytes.buffer);return {bytes,u16:(p,x)=>v.setUint16(p,x,true),u32:(p,x)=>v.setUint32(p,x,true)};}
 for(const [name,content] of Object.entries(entries)){const nb=utf8(name),data=utf8(content),crc=crc32(data),h=head(30),c=head(46);
 h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x800);h.u16(12,33);h.u32(14,crc);h.u32(18,data.length);h.u32(22,data.length);h.u16(26,nb.length);
 c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(14,33);c.u32(16,crc);c.u32(20,data.length);c.u32(24,data.length);c.u16(28,nb.length);c.u32(42,offset);
 parts.push(h.bytes,nb,data);central.push(c.bytes,nb);offset+=h.bytes.length+nb.length+data.length;centralSize+=c.bytes.length+nb.length;}
 const end=head(22);end.u32(0,0x06054b50);end.u16(8,Object.keys(entries).length);end.u16(10,Object.keys(entries).length);end.u32(12,centralSize);end.u32(16,offset);
 const bytes=new Uint8Array(offset+centralSize+22);let pos=0;for(const p of [...parts,...central,end.bytes]){bytes.set(p,pos);pos+=p.length;}return bytes;
}
function excelExport(){const records=filtered(),head=['Guest or family','Allocated','Attending','RSVP status','Opened (IST)','Response (IST)'];const data=[head,...records.map(r=>[r.guest_name,Number(r.allocated),Number(r.attending),r.revoked?'revoked':r.status,fmtDate(r.opened_at),fmtDate(r.responded_at)])];download('wedding-rsvp.xlsx',xlsxWorkbook(data),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}

function renderDashboard(){
 root.className='admin';root.innerHTML='<h1>Wedding invitation manager</h1><p class="small">Khadijah &amp; Qutubuddin · 14 January 2027 · All times IST</p><div id="dashboardMessage" class="message" role="status"></div><div id="stats" class="stats"></div>'+
 '<section class="panel"><h2>Create personalized invitation</h2><form id="createForm"><label>Guest or family name<input name="name" maxlength="160" required></label><label>Maximum guests<input name="allocated" type="number" min="1" max="100" step="1" required></label><button class="primary">Create invitation</button></form></section>'+
 '<section class="panel guest-panel"><h2>Guest list</h2><div class="toolbar"><input id="search" placeholder="Search guest name" aria-label="Search guests"><select id="filter" aria-label="Filter RSVP"><option value="">All statuses</option><option value="accepted">Accepted</option><option value="declined">Declined</option><option value="pending">Pending</option><option value="revoked">Revoked</option></select><button id="export">Export Excel (.xlsx)</button><button id="refresh">Refresh</button><button id="logout">Sign out</button></div><div class="table-scroll"><table><thead><tr><th>Guest</th><th>Allocated</th><th>Attending</th><th>Status</th><th>Opened</th><th>Responded</th><th>Actions</th></tr></thead><tbody id="tableBody"></tbody></table></div><div id="guestCards" class="guest-cards"></div></section>'+
 '<dialog id="deleteInvitationDialog" class="admin-delete-dialog" aria-labelledby="deleteTitle"><form id="deleteInvitationForm"><h2 id="deleteTitle">Permanently delete invitation?</h2><p><strong id="deleteGuestName"></strong></p><p>This permanently deletes this guest, their RSVP and their allocation. Both invitation links will stop working. This cannot be undone.</p><label>Type the exact guest name to confirm<input id="deleteNameInput" autocomplete="off" spellcheck="false" required></label><p id="deleteError" role="alert"></p><div class="delete-actions"><button id="cancelDelete" type="button">Cancel</button><button id="confirmDelete" type="submit" class="danger-button" disabled>Permanently delete</button></div></form></dialog>'+
 '<dialog id="guestEditor" class="admin-edit-dialog" aria-labelledby="guestEditorTitle"><form id="guestEditorForm"><h2 id="guestEditorTitle"></h2><p id="guestEditorGuest" class="small"></p><div id="guestEditorFields"></div><p id="guestEditorError" role="alert"></p><div class="editor-actions"><button type="button" id="guestEditorCancel">Cancel</button><button type="submit" class="primary" id="guestEditorSave">Save changes</button></div></form></dialog>';
 $('search').oninput=$('filter').onchange=renderRows;$('export').onclick=excelExport;$('refresh').onclick=()=>refresh();
 $('logout').onclick=async()=>{try{await request('/auth/v1/logout',{},true);}catch{}accessToken='';stopAdminRefresh();rows=[];login();};
 $('createForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;if(busy)return;const name=form.elements.name.value.trim(),allocated=Number(form.elements.allocated.value);if(!name||!Number.isInteger(allocated)||allocated<1||allocated>100)return message('Enter a valid guest name and allocation.',true);const duplicate=rows.find(r=>!r.revoked&&r.guest_name.trim().toLowerCase()===name.toLowerCase());if(duplicate&&!confirm('A guest with this name already exists. Create a separate invitation?'))return;busy=true;const btn=form.querySelector('button');btn.disabled=true;try{await admin('create',{guest_name:name,allocated});form.reset();if(await refresh())message('Invitation created.');}catch(e){message(e.message,true);}finally{busy=false;btn.disabled=false;}};
 $('tableBody').onclick=$('guestCards').onclick=handleGuestAction;
}
function guestActions(r){
 const regular='<button data-action="copy">Copy invitation</button><button data-action="share">WhatsApp</button><button data-action="edit">Edit</button><button data-action="response">Correct RSVP</button><button data-action="revoke">Revoke</button>';
 return '<div class="row-actions" data-id="'+esc(r.id)+'">'+(r.revoked?'':regular)+'<button class="danger-action" data-action="delete">Delete</button></div>';
}
function guestCard(r){
 const status=r.revoked?'revoked':r.status,notAttending=r.revoked||r.status==='pending'?'—':r.allocated-r.attending;
 return '<article class="guest-card"><div class="guest-card-head"><h3>'+esc(r.guest_name)+'</h3><span class="guest-status" data-state="'+esc(status)+'">'+esc(status)+'</span></div><div class="guest-card-metrics"><div><span>Allocated</span><strong>'+esc(r.allocated)+'</strong></div><div><span>Confirmed</span><strong>'+esc(r.attending)+'</strong></div><div><span>Not attending</span><strong>'+esc(notAttending)+'</strong></div></div><div class="guest-card-meta"><span>Opened</span><strong>'+esc(fmtDate(r.opened_at))+'</strong><span>Responded</span><strong>'+esc(fmtDate(r.responded_at))+'</strong></div>'+guestActions(r)+'</article>';
}
function renderRows(){
 $('stats').innerHTML=stats(rows).map(([k,v])=>'<div class="stat"><strong>'+esc(v)+'</strong>'+esc(k)+(k==='Confirmed thaal'?'<small class="thaal-note">8 guests per thaal · rounded up</small>':'')+'</div>').join('');
 const list=filtered();
 $('tableBody').innerHTML=list.map(r=>'<tr><td>'+esc(r.guest_name)+'</td><td>'+esc(r.allocated)+'</td><td>'+esc(r.attending)+'</td><td>'+esc(r.revoked?'revoked':r.status)+'</td><td>'+esc(fmtDate(r.opened_at))+'</td><td>'+esc(fmtDate(r.responded_at))+'</td><td>'+guestActions(r)+'</td></tr>').join('')||'<tr><td colspan="7">No invitations found.</td></tr>';
 $('guestCards').innerHTML=list.map(guestCard).join('')||'<p class="guest-empty">No invitations found.</p>';
}
function openDeleteInvitation(r){
 if(busy)return;
 const d=$('deleteInvitationDialog'),input=$('deleteNameInput'),btn=$('confirmDelete'),cancel=$('cancelDelete');
 $('deleteGuestName').textContent=r.guest_name;$('deleteError').textContent='';input.value='';input.disabled=false;btn.disabled=true;cancel.disabled=false;
 input.oninput=()=>{btn.disabled=input.value!==r.guest_name||busy;};
 cancel.onclick=()=>{if(!busy)d.close();};d.oncancel=e=>{if(busy)e.preventDefault();};
 $('deleteInvitationForm').onsubmit=async e=>{e.preventDefault();if(busy||input.value!==r.guest_name)return;busy=true;btn.disabled=true;input.disabled=true;cancel.disabled=true;$('deleteError').textContent='';
 try{await admin('delete',{id:r.id,confirm_name:input.value});d.close();rows=rows.filter(x=>x.id!==r.id);renderRows();if(await refresh())message('Invitation permanently deleted.');}
 catch(e){$('deleteError').textContent=e.message;}finally{busy=false;input.disabled=false;cancel.disabled=false;btn.disabled=input.value!==r.guest_name;}};
 d.showModal();input.focus();
}

function guestEditorPayload(r,action,values){
 if(action==='edit'){
  const name=String(values.name||'').trim(),raw=String(values.allocated??'').trim(),n=Number(raw);
  if(!name||name.length>160)throw Error('Enter a guest name of 1–160 characters.');
  if(!raw||!Number.isInteger(n)||n<1||n>100)throw Error('Allocated guests must be a whole number between 1 and 100.');
  if(n<Number(r.attending))throw Error('Allocation cannot be below confirmed attendance. Correct the RSVP first.');
  return {id:r.id,guest_name:name,allocated:n};
 }
 if(action!=='response')throw Error('Invalid editor action.');
 const status=values.status;
 if(!['accepted','declined','pending'].includes(status))throw Error('Select an RSVP status.');
 const n=status==='accepted'?Number(values.attending):0;
 if(status==='accepted'&&(!Number.isInteger(n)||n<1||n>Number(r.allocated)))throw Error('Select a confirmed guest count within the allocation.');
 return {id:r.id,status,attending:n};
}
function openGuestEditor(r,action){
 if(busy||!['edit','response'].includes(action))return;
 const d=$('guestEditor'),form=$('guestEditorForm'),fields=$('guestEditorFields'),save=$('guestEditorSave'),cancel=$('guestEditorCancel'),error=$('guestEditorError'),isEdit=action==='edit';
 $('guestEditorTitle').textContent=isEdit?'Edit guest invitation':'Correct RSVP';
 $('guestEditorGuest').textContent=r.guest_name;
 error.textContent='';save.disabled=false;cancel.disabled=false;
 if(isEdit){
  fields.innerHTML='<label>Guest or family name<input id="editorName" maxlength="160" autocomplete="off" required></label><label>Allocated guests<input id="editorAllocated" type="number" inputmode="numeric" min="1" max="100" step="1" required></label><p class="editor-hint">Currently confirmed: <strong id="editorCurrentConfirmed"></strong>. Existing invitation links remain unchanged.</p>';
  $('editorName').value=r.guest_name;$('editorAllocated').value=String(r.allocated);$('editorAllocated').min=String(Math.max(1,Number(r.attending)||0));$('editorCurrentConfirmed').textContent=String(r.attending);
 }else{
  fields.innerHTML='<p class="editor-hint">Allocated guests: <strong id="editorCurrentAllocated"></strong></p><label>RSVP status<select id="editorStatus" required><option value="accepted">Accepted</option><option value="declined">Declined</option><option value="pending">Pending</option></select></label><label id="editorAttendingField">Confirmed attendees<select id="editorAttending" required></select></label><div id="editorResponsePreview" class="editor-preview" aria-live="polite"></div>';
  const status=$('editorStatus'),count=$('editorAttending');
  $('editorCurrentAllocated').textContent=String(r.allocated);
  count.innerHTML=Array.from({length:Number(r.allocated)},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join('');
  status.value=r.status;count.value=String(r.attending>0?r.attending:r.allocated);
  const sync=()=>{const accepted=status.value==='accepted';$('editorAttendingField').hidden=!accepted;count.disabled=!accepted;count.required=accepted;const confirmed=accepted?Number(count.value):0;const pending=status.value==='pending';$('editorResponsePreview').textContent=pending?'Pending allocated: '+r.allocated+' · Guest may respond again.':'Confirmed: '+confirmed+' · Not attending: '+(Number(r.allocated)-confirmed);error.textContent='';};
  status.onchange=count.onchange=sync;sync();
 }
 cancel.onclick=()=>{if(!busy)d.close();};d.oncancel=e=>{if(busy)e.preventDefault();};
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  let payload;try{payload=guestEditorPayload(r,action,isEdit?{name:$('editorName').value,allocated:$('editorAllocated').value}:{status:$('editorStatus').value,attending:$('editorAttending').value});}catch(err){error.textContent=err.message;return;}
  busy=true;save.disabled=true;cancel.disabled=true;error.textContent='';
  const controls=Array.from(fields.querySelectorAll('input,select'));const prior=controls.map(el=>el.disabled);controls.forEach(el=>el.disabled=true);
  try{await admin(action,payload);d.close();if(await refresh())message(isEdit?'Invitation updated.':'RSVP corrected.');}
  catch(err){error.textContent=err.message||'Unable to save changes. Please try again.';}
  finally{busy=false;save.disabled=false;cancel.disabled=false;controls.forEach((el,i)=>el.disabled=prior[i]);}
 };
 d.showModal();
}
async function handleGuestAction(e){
 const btn=e.target.closest('button[data-action]');if(!btn)return;const r=rows.find(x=>x.id===btn.closest('[data-id]')?.dataset.id);if(!r)return;const action=btn.dataset.action;
 if(action==='delete')return openDeleteInvitation(r);if(r.revoked)return;
 if(action==='copy')return copyLink(invitationMessage(r));
 if(action==='share'){const url='https://wa.me/?text='+encodeURIComponent(invitationMessage(r));window.open(url,'_blank','noopener,noreferrer');return;}
 if(action==='edit'||action==='response')return openGuestEditor(r,action);
 if(action==='revoke'&&confirm('Revoke this invitation? Its links will stop working.'))return mutate('revoke',{id:r.id},'Invitation revoked.');
}
function startAdminRefresh(doc=document,win=window){
 stopAdminRefresh();
 let lastStarted=0,running=false,stopped=false;
 const run=async()=>{
  if(stopped||doc.hidden||busy||!accessToken||!$('tableBody')||running)return;
  if(Date.now()-lastStarted<1000)return;
  running=true;lastStarted=Date.now();
  try{await refresh();}finally{running=false;}
 };
 const onVisible=()=>{if(!doc.hidden)void run();};
 doc.addEventListener('visibilitychange',onVisible);
 win.addEventListener('focus',onVisible);
 win.addEventListener('pageshow',onVisible);
 timer=setInterval(run,30000);
 adminRefreshCleanup=()=>{stopped=true;doc.removeEventListener('visibilitychange',onVisible);win.removeEventListener('focus',onVisible);win.removeEventListener('pageshow',onVisible);};
}
let adminRefreshCleanup=null;
function stopAdminRefresh(){
 clearInterval(timer);timer=null;
 if(adminRefreshCleanup){adminRefreshCleanup();adminRefreshCleanup=null;}
}
let refreshSequence=0;
async function refresh(){const seq=++refreshSequence,session=accessToken;try{const data=await admin('list');if(seq!==refreshSequence||session!==accessToken||!$('tableBody'))return false;rows=Array.isArray(data.invitations)?data.invitations:[];renderRows();return true;}catch(e){if(seq===refreshSequence&&session===accessToken)message(e.message,true);return false;}}
async function mutate(action,data,success){if(busy)return;busy=true;try{await admin(action,data);if(await refresh())message(success);}catch(e){message(e.message,true);}finally{busy=false;}}
function login(){root.className='admin';root.innerHTML='<section class="panel"><h1>Wedding administration</h1><p>Sign in with your authorized Supabase account.</p><form id="loginForm"><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="primary">Sign in</button><p id="loginError" role="alert"></p></form></section>';
 $('loginForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;try{const r=await request('/auth/v1/token?grant_type=password',{email:form.elements.email.value,password:form.elements.password.value});accessToken=r.access_token;await admin('list');form.reset();renderDashboard();await refresh();startAdminRefresh();}catch(e){accessToken='';$('loginError').textContent=e.message;btn.disabled=false;}};}
// Guest invitation requires a mobile browser identity, not merely a narrow window.
function isMobileInvitationDevice(device={}){
 const ua=String(device.userAgent||''),platform=String(device.platform||''),hint=String(device.userAgentData?.platform||'');
 if(device.userAgentData?.mobile===false)return false;
 if(/^(Windows|macOS|Linux|Chrome OS)$/i.test(hint))return false;
 if(/Windows NT|Macintosh|CrOS|X11/i.test(ua)||/^(Win32|Win64|MacIntel|Linux x86_64)$/i.test(platform))return false;
 if(/\b(?:iPhone|iPad|iPod)\b/i.test(ua))return /\bMobile\b/i.test(ua);
 if(/\bAndroid\b/i.test(ua))return /\bMobile\b/i.test(ua)||device.userAgentData?.mobile===true;
 return false;
}
function showMobileOnly(){
 document.body.classList.add('mobile-only-blocked');
 root.className='mobile-only-message';
 root.textContent='Please open this website on a mobile device.';
}
async function main(){if(path==='/admin')return login();if(path==='/family')return errorScreen('Private family dashboard access has been disabled. Please contact an administrator.');if(!isMobileInvitationDevice(navigator))return showMobileOnly();return invitation();}
main().catch(e=>errorScreen(e.message||'This invitation is unavailable.'));