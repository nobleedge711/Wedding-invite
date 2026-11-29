'use strict';
const C=window.WEDDING_CONFIG||{}, root=document.getElementById('root'), fragment=new URLSearchParams(location.hash.slice(1)), path=location.pathname.replace(/\/+$/,'')||'/', token=fragment.get('token')||'', preview=path==='/preview';
const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let accessToken='', guest=null, rows=[], familyLinks=[], busy=false, timer=null, music=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function errorScreen(message){root.innerHTML='<div class="error-screen"><h2>Wedding Invitation</h2><p>'+esc(message)+'</p><button id="reload" class="cta">Try again</button></div>';$('reload').onclick=()=>location.reload();}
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
function petals(n=34,closing=false){
 if(reduced)return;
 const layer=$('petals');for(let i=0;i<n;i++){const p=document.createElement('i');p.className='petal';const angle=Math.random()*Math.PI*2,r=90+Math.random()*Math.max(innerWidth,innerHeight)*.7;
 p.style.setProperty('--x',Math.cos(angle)*r+'px');p.style.setProperty('--y',Math.sin(angle)*r+'px');p.style.setProperty('--spin',Math.random()*720-360+'deg');p.style.setProperty('--duration',2.5+Math.random()*2+'s');p.style.setProperty('--delay',Math.random()*.65+'s');if(closing){p.style.top='0';p.style.left=Math.random()*100+'%';}layer.append(p);p.addEventListener('animationend',()=>p.remove(),{once:true});}
}
async function loadFont(){try{const f=await document.fonts.load('24px Alkanz');if(!f.length)throw Error();}catch(e){document.documentElement.classList.add('font-missing');const p=document.createElement('div');p.className='font-warning';p.textContent='Preview only — Alkanz font has not been installed and verified.';$('letter').prepend(p);}}
function calendar(){
 const venue='Hatemi Retreats, Zainee Baugh, Lonavala, Maharashtra, India';
 const description='Darees & Paranwanu — Khadijah & Qutubuddin. Start 1 PM IST; end time not specified. https://maps.app.goo.gl/Fog3jcmgD3iV9pnt9';
 const title='Darees & Paranwanu — Khadijah & Qutubuddin';
 // Google requires a start/end pair for timed events. Identical timestamps represent start only; no duration is asserted.
 $('googleCalendar').href='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:title,dates:'20270114T073000Z/20270114T073000Z',ctz:'Asia/Kolkata',location:venue,details:description});
 $('calendar').onclick=()=>show('calendarOptions',$('calendarOptions').hidden);
 $('ics').onclick=()=>{const escapeICS=s=>s.replace(/\\/g,'\\\\').replace(/,/g,'\\,').replace(/;/g,'\\;').replace(/\n/g,'\\n');
 download('wedding.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Wedding Invitation//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:darees-20270114@khadijah-qutubuddin','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),'DTSTART:20270114T073000Z','SUMMARY:'+escapeICS(title),'LOCATION:'+escapeICS(venue),'DESCRIPTION:'+escapeICS(description),'END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar;charset=utf-8');};
}
function download(name,content,type){const u=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function renderRsvp(){
 const box=$('rsvpBody');box.replaceChildren();
 if(guest.status!=='pending'){box.innerHTML='<div class="line"></div><h3>Thank you for responding</h3><p>'+ (guest.status==='accepted'?'Joyfully accepted · '+esc(guest.attending)+' attending':'Regretfully declined')+'</p><p class="small">Your response has been recorded.</p>';return;}
 if(guest.closed){box.textContent='RSVP submissions are now closed. Thank you.';return;}
 box.innerHTML='<p><strong>'+esc(guest.guest_name)+'</strong></p><p class="small">Reserved for up to '+esc(guest.allocated)+' guest(s)</p><form id="rsvpForm"><div class="choices"><label class="choice"><input type="radio" name="attendance" value="accepted" required> Joyfully Accept</label><label class="choice"><input type="radio" name="attendance" value="declined" required> Regretfully Decline</label></div><label id="countLabel" hidden>Number attending<select id="guestCount"></select></label><button id="submitRsvp" class="cta" type="submit">Submit RSVP</button></form>';
 for(let i=1;i<=guest.allocated;i++)$('guestCount').add(new Option(i,i));
 const form=$('rsvpForm');form.onchange=()=>show('countLabel',form.elements.attendance.value==='accepted');
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;const status=form.elements.attendance.value,count=status==='accepted'?Number($('guestCount').value):0;
 const d=$('confirm');$('confirmText').textContent=status==='accepted'?'Confirm attendance for '+count+' guest(s)?':'Confirm that you will not attend?';
 d.returnValue='cancel';d.showModal();await new Promise(resolve=>d.addEventListener('close',resolve,{once:true}));if(d.returnValue!=='confirm')return;
 busy=true;$('submitRsvp').disabled=true;$('rsvpError').textContent='';
 try{guest=preview?{...guest,status,attending:count}:await rpc('wedding_rsvp',{p_token:token,p_status:status,p_attending:count});renderRsvp();}
 catch(e){$('rsvpError').textContent=e.message;try{if(!preview){guest=await rpc('wedding_guest',{p_token:token,p_open:false});renderRsvp();}}catch{}}
 finally{busy=false;if($('submitRsvp'))$('submitRsvp').disabled=false;}};
}
function observe(){
 const video=$('venueVideo');
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.target===video){if(e.isIntersecting){if(!video.src)video.src=video.dataset.src;video.muted=true;video.play().catch(()=>{});}else video.pause();}else if(e.isIntersecting){e.target.classList.add('visible');if(e.target.classList.contains('closing'))petals(10,true);observer.unobserve(e.target);}}),{threshold:.15});
 if(!reduced)document.documentElement.classList.add('motion');
 document.querySelectorAll('.reveal').forEach(e=>observer.observe(e));observer.observe(video);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){video.pause();if(music)music.pause();}else if(music&&$('musicToggle').dataset.muted!=='true')music.play().catch(()=>{});});
}
async function invitation(){
 if(!preview&&!/^[a-f0-9]{64}$/.test(token))return errorScreen('Please use the personal invitation link shared with you.');
 guest=preview?{guest_name:'Ahmed & Family',allocated:4,status:'pending',attending:0,closed:false}:await rpc('wedding_guest',{p_token:token,p_open:false});
 root.replaceChildren($('invitation').content.cloneNode(true));$('guestGreeting').textContent='Dear '+guest.guest_name;renderRsvp();calendar();loadFont();
 $('open').onclick=async()=>{if(busy)return;busy=true;$('open').disabled=true;try{if(!preview)guest=await rpc('wedding_guest',{p_token:token,p_open:true});}catch(e){busy=false;$('open').disabled=false;alert('Unable to open invitation. Please try again.');return;}
 show('letter',true);renderRsvp();$('envelope').classList.add('opening');petals();if(C.music){music=new Audio(C.music);music.loop=true;music.play().catch(()=>{});show('musicToggle',true);$('musicToggle').onclick=()=>{if(music.paused){music.play().catch(()=>{});$('musicToggle').dataset.muted='false';$('musicToggle').ariaLabel='Mute music';}else{music.pause();$('musicToggle').dataset.muted='true';$('musicToggle').ariaLabel='Unmute music';}};}
 observe();setTimeout(()=>{$('envelope').remove();$('guestGreeting').focus({preventScroll:true});},reduced?0:2000);busy=false;};
}
function stats(data){const a=data.filter(x=>!x.revoked),accepted=a.filter(x=>x.status==='accepted'),declined=a.filter(x=>x.status==='declined'),pending=a.filter(x=>x.status==='pending'),sum=(r,k)=>r.reduce((v,x)=>v+Number(x[k]||0),0);
 return [['Invited families',a.length],['Allocated guests',sum(a,'allocated')],['Confirmed families',accepted.length],['Confirmed guests',sum(accepted,'attending')],['Declined families',declined.length],['Guests not attending',sum(accepted,'allocated')-sum(accepted,'attending')+sum(declined,'allocated')],['Pending families',pending.length],['Pending allocated',sum(pending,'allocated')],['Response percentage',a.length?Math.round(100*(a.length-pending.length)/a.length)+'%':'0%']];}
const fmtDate=v=>v?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(v)):'—';
const link=(kind,t)=>location.origin+'/'+kind+'#token='+t;
async function copyLink(s){try{await navigator.clipboard.writeText(s);message('Link copied.');}catch{prompt('Copy this private link',s);}}
function message(s,error=false){const el=$('dashboardMessage');if(el){el.textContent=s;el.classList.toggle('error',error);}}
function filtered(){const search=($('search')?.value||'').trim().toLowerCase(),status=$('filter')?.value||'';return rows.filter(r=>r.guest_name.toLowerCase().includes(search)&&(!status||(status==='revoked'?r.revoked:!r.revoked&&r.status===status)));}
function csvExport(){const records=filtered(),head=['Guest or family','Allocated','Attending','RSVP status','Opened (IST)','Response (IST)'];const safe=v=>{let s=String(v??'');if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 download('wedding-rsvp.csv','\uFEFF'+[head,...records.map(r=>[r.guest_name,r.allocated,r.attending,r.revoked?'revoked':r.status,fmtDate(r.opened_at),fmtDate(r.responded_at)])].map(r=>r.map(safe).join(',')).join('\r\n'),'text/csv;charset=utf-8');}
function renderDashboard(isAdmin){root.className='admin';root.innerHTML='<h1>'+ (isAdmin?'Wedding invitation manager':'Private family RSVP dashboard')+'</h1><p class="small">Khadijah &amp; Qutubuddin · 14 January 2027 · All times IST</p><div id="dashboardMessage" class="message" role="status"></div><div id="stats" class="stats"></div>'+
 (isAdmin?'<section class="panel"><h2>Create personalized invitation</h2><form id="createForm"><label>Guest or family name<input name="name" maxlength="160" required></label><label>Maximum guests<input name="allocated" type="number" min="1" max="100" step="1" required></label><button class="primary">Create invitation</button></form></section><section class="panel"><h2>Private family links</h2><button id="createFamily">Generate family link</button><div id="familyLinks"></div></section>':'')+
 '<section class="panel"><h2>Guest list</h2><div class="toolbar"><input id="search" placeholder="Search guest name" aria-label="Search guests"><select id="filter" aria-label="Filter RSVP"><option value="">All statuses</option><option value="accepted">Accepted</option><option value="declined">Declined</option><option value="pending">Pending</option>'+(isAdmin?'<option value="revoked">Revoked</option>':'')+'</select><button id="export">Export Excel-compatible CSV</button><button id="refresh">Refresh</button>'+(isAdmin?'<button id="logout">Sign out</button>':'')+'</div><div class="table-scroll"><table><thead><tr><th>Guest</th><th>Allocated</th><th>Attending</th><th>Status</th><th>Opened</th><th>Responded</th>'+(isAdmin?'<th>Actions</th>':'')+'</tr></thead><tbody id="tableBody"></tbody></table></div></section>';
 $('search').oninput=$('filter').onchange=()=>renderRows(isAdmin);$('export').onclick=csvExport;$('refresh').onclick=()=>refresh(isAdmin);
 if(isAdmin){$('logout').onclick=async()=>{try{await request('/auth/v1/logout',{},true);}catch{}accessToken='';clearInterval(timer);login();};
 $('createForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;try{await admin('create',{guest_name:form.elements.name.value,allocated:Number(form.elements.allocated.value)});form.reset();await refresh(true);message('Invitation created.');}catch(e){message(e.message,true);}};
 $('createFamily').onclick=()=>mutate('family_create',{},'Family link created.');}
}
function renderRows(isAdmin){
 $('stats').innerHTML=stats(rows).map(([k,v])=>'<div class="stat"><strong>'+esc(v)+'</strong>'+esc(k)+'</div>').join('');
 $('tableBody').innerHTML=filtered().map(r=>'<tr><td>'+esc(r.guest_name)+'</td><td>'+esc(r.allocated)+'</td><td>'+esc(r.attending)+'</td><td>'+esc(r.revoked?'revoked':r.status)+'</td><td>'+esc(fmtDate(r.opened_at))+'</td><td>'+esc(fmtDate(r.responded_at))+'</td>'+(isAdmin?'<td><div class="row-actions" data-id="'+esc(r.id)+'">'+(!r.revoked?'<button data-action="copy">Copy link</button><button data-action="share">WhatsApp</button><button data-action="edit">Edit</button><button data-action="response">Correct RSVP</button><button data-action="revoke">Revoke</button>':'Revoked')+'</div></td>':'')+'</tr>').join('');
 if(isAdmin){$('tableBody').onclick=async e=>{const btn=e.target.closest('button[data-action]');if(!btn)return;const r=rows.find(x=>x.id===btn.parentElement.dataset.id);if(!r||r.revoked)return;const action=btn.dataset.action;if(action==='copy')return copyLink(link('invite',r.token));if(action==='share'){const url='https://wa.me/?text='+encodeURIComponent('You are warmly invited to Khadijah & Qutubuddin’s wedding celebration. '+link('invite',r.token));window.open(url,'_blank','noopener,noreferrer');return;}
 if(action==='edit'){const name=prompt('Guest or family name',r.guest_name);if(name===null)return;const a=prompt('Maximum allocated guests',r.allocated);if(a===null)return;const n=Number(a);if(!Number.isInteger(n)||n<Math.max(1,r.attending)||n>100)return message('Allocation must be at least the confirmed attendance and between 1 and 100.',true);return mutate('edit',{id:r.id,guest_name:name,allocated:n},'Invitation updated.');}
 if(action==='response'){const status=prompt('Enter accepted, declined or pending',r.status);if(status===null)return;if(!['accepted','declined','pending'].includes(status))return message('Invalid RSVP status.',true);let n=0;if(status==='accepted'){const a=prompt('Confirmed attendees (1–'+r.allocated+')',r.attending||1);if(a===null)return;n=Number(a);if(!Number.isInteger(n)||n<1||n>r.allocated)return message('Invalid attendee count.',true);}return mutate('response',{id:r.id,status,attending:n},'RSVP corrected.');}
 if(action==='revoke'&&confirm('Revoke this invitation? Its link will stop working.'))return mutate('revoke',{id:r.id},'Invitation revoked.');};
 $('familyLinks').innerHTML=familyLinks.map(r=>'<p class="small" data-id="'+esc(r.id)+'">'+(r.revoked?'Revoked':'Active')+' · '+esc(fmtDate(r.created_at))+' '+(!r.revoked?'<button data-action="copy">Copy private link</button> <button data-action="revoke">Revoke</button>':'')+'</p>').join('');
 $('familyLinks').onclick=e=>{const btn=e.target.closest('button');if(!btn)return;const r=familyLinks.find(x=>x.id===btn.parentElement.dataset.id);if(!r||r.revoked)return;if(btn.dataset.action==='copy')copyLink(link('family',r.token));if(btn.dataset.action==='revoke'&&confirm('Revoke this family dashboard link?'))mutate('family_revoke',{id:r.id},'Dashboard link revoked.');};
 }}
async function refresh(isAdmin){try{if(isAdmin){const data=await admin('list');rows=data.invitations;familyLinks=data.family_links;}else rows=await rpc('wedding_family',{p_token:token});renderRows(isAdmin);}catch(e){rows=[];familyLinks=[];renderRows(isAdmin);message(e.message,true);}}
async function mutate(action,data,success){try{await admin(action,data);await refresh(true);message(success);}catch(e){message(e.message,true);}}
function login(){root.className='admin';root.innerHTML='<section class="panel"><h1>Wedding administration</h1><p>Sign in with your authorized Supabase account.</p><form id="loginForm"><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label><button class="primary">Sign in</button><p id="loginError" role="alert"></p></form></section>';
 $('loginForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,btn=form.querySelector('button');btn.disabled=true;try{const r=await request('/auth/v1/token?grant_type=password',{email:form.elements.email.value,password:form.elements.password.value});accessToken=r.access_token;await admin('list');form.reset();renderDashboard(true);await refresh(true);timer=setInterval(()=>refresh(true),30000);}catch(e){accessToken='';$('loginError').textContent=e.message;btn.disabled=false;}};}
async function main(){if(path==='/admin')return login();if(path==='/family'){if(!/^[a-f0-9]{64}$/.test(token))return errorScreen('Invalid private dashboard link.');await rpc('wedding_family',{p_token:token});renderDashboard(false);await refresh(false);timer=setInterval(()=>refresh(false),20000);return;}return invitation();}
main().catch(e=>errorScreen(e.message||'This invitation is unavailable.'));