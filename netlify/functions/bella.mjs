<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#1b1035"><title>BELLA</title>
<link rel="manifest" href="manifest.json"><link rel="apple-touch-icon" href="icon-192.png">
<style>
:root{--bg:#1b1035;--panel:#2a1b4d;--ink:#f6efff;--a:#ff8fb1;--b:#7ee8e0}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui;height:100dvh;display:flex;flex-direction:column;max-width:640px;margin:auto;padding:env(safe-area-inset-top) 14px env(safe-area-inset-bottom)}
header,form{display:flex;gap:8px;align-items:center;padding:10px 0}h1{margin:0 auto 0 0;font:600 22px Georgia,serif}
button,input,select,textarea{font:inherit;color:inherit;background:var(--panel);border:1px solid #5a438f;border-radius:12px;padding:8px 12px}
#orb{width:120px;height:120px;flex:none;margin:8px auto;border-radius:50%;border:0;background:radial-gradient(circle at 35% 30%,#fff,var(--a) 30%,#7048c9 72%);box-shadow:0 0 40px #ff8fb166}
#orb.listening{background:radial-gradient(circle at 35% 30%,#fff,var(--b) 35%,#2a7f9e 75%);animation:p 1.4s infinite alternate}#orb.thinking{animation:p .5s infinite alternate}
@keyframes p{to{transform:scale(1.08)}}@media(prefers-reduced-motion:reduce){#orb{animation:none!important}}
#status{text-align:center;margin:0;opacity:.8}#log{flex:1;overflow:auto;display:flex;flex-direction:column;gap:8px;padding:8px 0}
.m{white-space:pre-wrap;overflow-wrap:anywhere;max-width:88%}.user{align-self:flex-end;background:var(--panel);padding:8px 12px;border-radius:16px}
.act{display:block;background:var(--b);color:#102a2a;padding:12px;border-radius:12px;text-decoration:none;font-weight:600}a{color:var(--b)}
#text{flex:1;min-width:0}dialog{background:var(--bg);color:var(--ink);border:1px solid #5a438f;border-radius:16px;width:92%;max-width:500px}
label{display:block;margin:10px 0}label>:not([type=checkbox]){display:block;width:100%}
[hidden]{display:none!important}
</style>
<header><h1>BELLA</h1><button id="install" hidden>Install app</button><button id="hands">Hands-free off</button><button id="gear">Settings</button></header>
<button id="orb" aria-label="Talk to BELLA"></button><p id="status">Tap to talk</p>
<button id="brief">Daily briefing</button>
<div id="player"></div>
<main id="log" aria-live="polite"></main>
<form id="form"><label style="margin:0" aria-label="Attach file">📎<input id="file" type="file" accept="image/*,.pdf" hidden></label><input id="text" placeholder="Message BELLA"><button>Send</button></form>
<dialog id="dlg">
<label>Profile<select id="profile"><option value="1">Profile 1<option value="2">Profile 2<option value="3">Profile 3<option value="4">Profile 4</select></label>
<label>Access key<input id="key" type="password"></label>
<label>Personality<select id="style"><option>warm and friendly<option>crisp and professional<option>witty butler<option>patient teacher</select></label>
<label>Language<select id="lang"><option>en-NG<option>en-GB<option>en-US<option>fr-FR<option>es-ES<option>yo-NG<option>ha-NG<option>ig-NG</select></label>
<label>Voice<select id="voice"></select></label>
<label>Speed<input id="rate" type="range" min=".6" max="1.6" step=".1"></label>
<label>Pitch<input id="pitch" type="range" min=".5" max="1.6" step=".1"></label>
<label>Contacts, one per line (Name: number)<textarea id="contacts" rows="4"></textarea></label>
<button id="pick">Add from phone contacts</button>
<label>Memory (edit or delete)<textarea id="memory" rows="4"></textarea></label>
<label>To-dos<textarea id="todos" rows="3"></textarea></label>
<label>Notes<textarea id="notes" rows="3"></textarea></label>
<p id="rem"></p><button id="clear">Clear chat and reminders</button> <button id="done">Save</button>
</dialog>
<script>
const $=id=>document.getElementById(id), fields=['style','lang','voice','rate','pitch','contacts','memory','todos','notes'];
let S={style:'warm and friendly',lang:'en-NG',voice:'',rate:1,pitch:1,contacts:'',memory:'',todos:'',notes:'',events:[],watches:[],reminders:[],history:[],t:0};
const P=+localStorage.bellaProfile||1,store='bella'+(P>1?P:'');
try{Object.assign(S,JSON.parse(localStorage[store]||'{}'))}catch{}
let key=localStorage.bellaKey||'',hands=false,busy=false,speaking=false,rec,awake=0,file,lock,prompt_;
const api=async b=>{const r=await fetch('/api/bella',{method:'POST',headers:{'x-key':key,'content-type':'application/json'},body:JSON.stringify({...b,profile:P})});const d=await r.json();if(!r.ok)throw Error(d.error);return d};
const save=()=>{S.t=Date.now();localStorage[store]=JSON.stringify(S);if(key)api({op:'save',data:S}).catch(()=>status('Saved on this phone only'))};
const status=t=>$('status').textContent=t;
function add(cls,text){const d=document.createElement('div');d.className='m '+cls;d.textContent=text;$('log').append(d);d.scrollIntoView();return d}
function link(box,label,href,cls='act'){const a=document.createElement('a');a.className=cls;a.textContent=label;a.href=href;if(href.startsWith('http')){a.target='_blank';a.rel='noopener'}box.append(a);a.scrollIntoView()}
function number(to){const n=S.contacts.split('\n').map(l=>l.split(':')).filter(p=>p[1]);const q=to.toLowerCase().trim();
 const exact=n.filter(p=>p[0].toLowerCase().trim()===q),m=exact.length?exact:n.filter(p=>p[0].toLowerCase().includes(q));
 return m.length?m.map(p=>[p[0].trim(),p[1].replace(/[^\d+*#]/g,'')]):/^[+\d][\d\s-]{2,}$/.test(q)?[[to,q.replace(/[\s-]/g,'')]]:[]}
function act(a){const box=add('bella','');
 if(a.name==='call'||a.name==='sms'){const m=number(a.to);if(!m.length)box.textContent=`I have no number for ${a.to}. Add it in Settings.`;
  m.forEach(([n,num])=>link(box,a.name==='call'?`Call ${n} (${num})`:`Send to ${n} (${num}): ${a.message}`,a.name==='call'?'tel:'+num:`sms:${num}?body=${encodeURIComponent(a.message)}`))}
 if(a.name==='email')link(box,`Review email to ${a.to}: ${a.subject}`,`mailto:${encodeURIComponent(a.to)}?subject=${encodeURIComponent(a.subject)}&body=${encodeURIComponent(a.body)}`);
 if(a.name==='note'){S.notes+=a.text+'\n';box.textContent='Note saved'}
 if(a.name==='event'){const s=new Date(a.start),e=new Date(a.end);if(isNaN(s)||isNaN(e))box.textContent='I could not read that time.';else{S.events.push({title:a.title,start:a.start,end:a.end});const z=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
  link(box,'Add to phone calendar: '+a.title,URL.createObjectURL(new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BELLA//EN','BEGIN:VEVENT','UID:'+Date.now()+'@bella','DTSTAMP:'+z(new Date()),'DTSTART:'+z(s),'DTEND:'+z(e),'SUMMARY:'+a.title,'END:VEVENT','END:VCALENDAR'].join('\r\n')],{type:'text/calendar'})));box.lastChild.download='event.ics'}}
 if(a.name==='home'||a.name==='image'){const b=document.createElement('button');b.className='act';b.textContent=(a.name==='home'?'Confirm: '+a.command:'Create image: '+a.prompt);box.append(b);
  b.onclick=async()=>{b.disabled=true;status('Working');try{const d=await api(a.name==='home'?{op:'home',text:a.command}:{op:'image',prompt:a.prompt});
   if(d.image){const i=new Image();i.src=d.image;i.style.maxWidth='100%';box.append(i);link(box,'Save image',d.image);box.lastChild.download='bella.jpg'}else add('bella',d.text);idle()}catch(e){b.disabled=false;status(e.message)}}}
 if(a.name==='slides'){const esc=t=>t.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  const body=a.outline.split(/^---\s*$/m).filter(s=>s.trim()).map(s=>{const [h,...r]=s.trim().split('\n');return `<section><h2>${esc(h)}</h2><p>${esc(r.join('\n'))}</p></section>`}).join('');
  const page=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(a.title)}</title><style>body{margin:0;font:22px system-ui;scroll-snap-type:y mandatory;height:100vh;overflow:auto}section{height:100vh;scroll-snap-align:start;padding:8vw;box-sizing:border-box;overflow:auto;white-space:pre-wrap}[hidden]{display:none!important}
</style>${body}`;
  link(box,'Download slides: '+a.title,URL.createObjectURL(new Blob([page],{type:'text/html'})));box.lastChild.download='slides.html'}
 if(a.name==='watch'){S.watches.push({url:a.url});box.textContent='Watching '+a.url+'. I check it when you open BELLA.';setTimeout(check)}
 if(a.name==='play'){const f=document.createElement('iframe');f.src=`https://www.youtube.com/embed/${encodeURIComponent(a.id)}?autoplay=1&playsinline=1`;f.allow='autoplay; encrypted-media; fullscreen';f.title=a.title;f.style.cssText='width:100%;height:200px;border:0;border-radius:12px';
  const b=document.createElement('button');b.textContent='Stop music';b.onclick=()=>$('player').replaceChildren();$('player').replaceChildren(f,b);box.textContent='Playing '+a.title+'. Tap the video if it does not start.'}
 if(a.name==='stop'){$('player').replaceChildren();box.textContent='Stopped.'}
 if(a.name==='remember'){S.memory+=a.fact+'\n';box.textContent='Remembered: '+a.fact}
 if(a.name==='todo'){S.todos+=a.item+'\n';box.textContent='Added: '+a.item}
 if(a.name==='remind'){const at=Date.parse(a.at);if(at){S.reminders.push({text:a.text,at});box.textContent=`Reminder: ${a.text}, ${new Date(at).toLocaleString()}`}else box.textContent='I could not read that time.'}
 if(a.name==='open'&&/^https:\/\//.test(a.url))link(box,'Open '+new URL(a.url).hostname,a.url)}
async function ask(text){if(busy||!text.trim())return;if(!key){$('dlg').showModal();return}
 busy=true;stopTalk();listen();add('user',text);S.history.push({role:'user',text});$('orb').className='thinking';status('Thinking');
 try{const d=await api({history:S.history,file,ctx:{style:S.style,lang:S.lang,now:new Date().toString(),memory:S.memory,notes:S.notes,events:JSON.stringify(S.events),todos:S.todos,reminders:JSON.stringify(S.reminders.map(r=>({text:r.text,at:new Date(r.at).toString()}))),contacts:S.contacts.split('\n').map(l=>l.split(':')[0]).join(', ')}});
  file=null;const said=d.text||(d.actions.some(a=>['call','sms','email','home','image'].includes(a.name))?'Tap the button to confirm.':'Ready below.');
  const box=add('bella',said);d.sources.forEach(s=>link(box,s.title||s.url,s.url,''));d.actions.forEach(act);
  S.history.push({role:'assistant',text:said+(d.actions.length?' '+JSON.stringify(d.actions):'')});S.history=S.history.slice(-60);save();busy=false;speak(said)}
 catch(e){S.history.pop();busy=false;add('bella',e.message);idle()}}
function speak(t){const u=new SpeechSynthesisUtterance(t);u.lang=S.lang;u.rate=+S.rate;u.pitch=+S.pitch;const v=speechSynthesis.getVoices().find(v=>v.name===S.voice);if(v)u.voice=v;
 speaking=true;listen();status('Speaking. Tap the circle to interrupt');u.onend=u.onerror=()=>{speaking=false;if(awake)awake=Date.now()+10000;idle()};speechSynthesis.speak(u)}
function stopTalk(){speechSynthesis.cancel();speaking=false}
function idle(){$('orb').className='';status(hands?'Say “Hey Bella”':'Tap to talk');listen()}
function listen(once){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(rec){rec.onend=null;rec.abort();rec=null}
 if(busy||speaking||document.hidden||!(hands||once))return;if(!SR){status('Voice is not supported in this browser. Type instead.');return}
 rec=new SR();rec.lang=S.lang;let heard=false;
 rec.onresult=e=>{let t=e.results[0][0].transcript;heard=true;
  if(!once){const w=t.match(/\b(hey|hi|okay)[ ,]+(bella|bela|beller)\b[,.]?/i);if(w){t=t.slice(w.index+w[0].length).trim();awake=Date.now()+10000;if(!t){speak('Yes?');return}}else if(Date.now()>awake)return}
  ask(t)};
 rec.onerror=e=>{if(e.error==='not-allowed'){hands=false;$('hands').textContent='Hands-free off';status('Allow the microphone in browser settings')}};
 rec.onend=()=>{rec=null;if(hands)setTimeout(()=>listen(),300);else if(!heard&&!busy){$('orb').className='';status('Tap to talk')}};
 rec.start();if(once||Date.now()<awake){$('orb').className='listening';status('Listening')}}
$('orb').onclick=()=>{stopTalk();listen(true)};
$('hands').onclick=async()=>{hands=!hands;$('hands').textContent='Hands-free '+(hands?'on':'off');if(hands){try{lock=await navigator.wakeLock.request('screen')}catch{}}else lock?.release();idle()};
document.onvisibilitychange=async()=>{if(!document.hidden&&hands){try{lock=await navigator.wakeLock.request('screen')}catch{}}listen()};
$('form').onsubmit=e=>{e.preventDefault();const t=$('text').value||(file?'Analyse this file':'');$('text').value='';ask(t)};
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>4e6)return status('Choose a file under 4 MB');const r=new FileReader();r.onload=()=>{file={name:f.name,data:r.result};status('Attached '+f.name)};r.readAsDataURL(f)};
function fill(){const vs=speechSynthesis.getVoices();$('voice').replaceChildren(new Option('Default',''),...vs.map(v=>new Option(`${v.name} (${v.lang})`,v.name)));fields.forEach(f=>$(f).value=S[f]);$('key').value=key;$('rem').textContent='Reminders: '+(S.reminders.map(r=>r.text).join(', ')||'none')}
$('brief').onclick=()=>ask('Give my daily briefing: today\'s events and clashes, reminders, to-dos and one suggestion. Ask for my city if you do not know it.');
$('profile').value=P;$('profile').onchange=e=>{localStorage.bellaProfile=e.target.value;location.reload()};
$('gear').onclick=()=>{fill();$('dlg').showModal()};
$('done').onclick=async()=>{fields.forEach(f=>S[f]=$(f).value);const fresh=key!==$('key').value;key=localStorage.bellaKey=$('key').value;$('dlg').close();if(fresh&&await sync())return;save()};
$('clear').onclick=()=>{S.history=[];S.reminders=[];S.events=[];S.watches=[];$('log').replaceChildren();save();fill()};
$('pick').onclick=async()=>{if(!navigator.contacts?.select)return alert('This browser cannot open contacts. Type them in the box.');const c=await navigator.contacts.select(['name','tel'],{multiple:true});c.forEach(p=>{if(p.tel?.[0])$('contacts').value+=`\n${p.name?.[0]}: ${p.tel[0]}`})};
async function sync(){if(!key)return;try{const {data}=await api({op:'load'});if(data&&data.t>S.t){Object.assign(S,data);localStorage[store]=JSON.stringify(S);render();return true}}catch(e){status(e.message)}}
function render(){$('log').replaceChildren();S.history.forEach(m=>add(m.role==='user'?'user':'bella',m.role==='user'?m.text:m.text.split(' [{')[0]))}
async function check(){if(!key)return;for(const w of S.watches){try{const {hash}=await api({op:'page',url:w.url});if(w.hash&&w.hash!==hash)link(add('bella',''),'Page changed: '+w.url,w.url);w.hash=hash}catch(e){status(e.message)}}if(S.watches.length)save()}
setInterval(async()=>{const due=S.reminders.filter(r=>r.at<=Date.now());if(!due.length||busy)return;S.reminders=S.reminders.filter(r=>!due.includes(r));save();const t='Reminder: '+due.map(r=>r.text).join(', ');add('bella',t);speak(t);if(window.Notification?.permission==='granted')(await navigator.serviceWorker.ready).showNotification('BELLA',{body:t,icon:'icon-192.png'})},15000);
addEventListener('click',()=>window.Notification?.permission==='default'&&Notification.requestPermission(),{once:true});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt_=e;$('install').hidden=false});
$('install').onclick=()=>{prompt_.prompt();$('install').hidden=true};
navigator.serviceWorker?.register('sw.js');render();sync().then(check);
</script></html>
