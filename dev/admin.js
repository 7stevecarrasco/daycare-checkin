/* Wise Kids Center — local administrator mode.
   A PIN on this tablet, stored only as a salted PBKDF2 hash. It slows down a person
   holding the tablet; it is NOT the same as a secure online login. */
(function(){
'use strict';
const WK=window.WK;if(!WK)return;
const KEYA='daycare-'+WK.env+'-admin';
const ITER=310000;
const enc=new TextEncoder();
const hex=u=>[...new Uint8Array(u)].map(x=>x.toString(16).padStart(2,'0')).join('');
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
let A={};try{A=JSON.parse(localStorage.getItem(KEYA)||'{}')||{}}catch(e){A={}}
const saveA=()=>{try{localStorage.setItem(KEYA,JSON.stringify(A))}catch(e){}};
if(!A.timeoutMin)A.timeoutMin=5;
let until=0;          // unlocked until (ms); kept in memory only, so a reload always locks
let last=Date.now();
const ok=()=>!!A.hash&&until>Date.now()&&WK.mode()==='teacher';

async function derive(secret,saltHex,iter){
  const k=await crypto.subtle.importKey('raw',enc.encode(String(secret)),'PBKDF2',false,['deriveBits']);
  const salt=Uint8Array.from(saltHex.match(/../g).map(h=>parseInt(h,16)));
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:iter},k,256))}
const eq=(a,b)=>{if(!a||!b||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
const goodPin=p=>/^\d{6,12}$/.test(p)||(p.length>=8&&p.length<=64);
const normRec=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
function newRecovery(){const A_='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const b=rnd(20);let s='';for(const x of b)s+=A_[x%A_.length];return s.match(/.{4}/g).join('-')}

function lockedFor(){return Math.max(0,(A.lockUntil||0)-Date.now())}
function fail(){A.fails=(A.fails||0)+1;if(A.fails>=5){const n=A.fails-5;A.lockUntil=Date.now()+Math.min(60,Math.pow(2,n))*60000}saveA()}

async function setup(pin,pin2){
  if(pin!==pin2)throw new Error('The two entries do not match.');
  if(!goodPin(pin))throw new Error('Use at least 6 digits, or a password of at least 8 characters.');
  const salt=hex(rnd(16)),rs=hex(rnd(16)),rec=newRecovery();
  A.salt=salt;A.iter=ITER;A.hash=await derive(pin,salt,ITER);A.recSalt=rs;A.recHash=await derive(normRec(rec),rs,ITER);A.created=Date.now();A.fails=0;A.lockUntil=0;saveA();
  until=Date.now()+A.timeoutMin*60000;return rec}
async function unlock(pin){
  const w=lockedFor();if(w)throw new Error('wait:'+Math.ceil(w/1000));
  const h=await derive(pin,A.salt,A.iter||ITER);
  if(!eq(h,A.hash)){fail();const w2=lockedFor();throw new Error(w2?'wait:'+Math.ceil(w2/1000):'wrong:'+Math.max(0,5-(A.fails||0)))}
  A.fails=0;A.lockUntil=0;saveA();until=Date.now()+A.timeoutMin*60000;last=Date.now();return true}
async function recover(code,pin,pin2){
  const w=Math.max(0,(A.rlockUntil||0)-Date.now());if(w)throw new Error('wait:'+Math.ceil(w/1000));
  const h=await derive(normRec(code),A.recSalt,A.iter||ITER);
  if(!eq(h,A.recHash)){A.rfails=(A.rfails||0)+1;if(A.rfails>=5)A.rlockUntil=Date.now()+Math.min(60,Math.pow(2,A.rfails-5))*60000;saveA();throw new Error('That recovery code is not right.')}
  A.rfails=0;A.rlockUntil=0;
  if(pin!==pin2)throw new Error('The two entries do not match.');
  if(!goodPin(pin))throw new Error('Use at least 6 digits, or a password of at least 8 characters.');
  A.fails=0;A.lockUntil=0;const salt=hex(rnd(16)),rs=hex(rnd(16)),rec=newRecovery();
  A.salt=salt;A.hash=await derive(pin,salt,A.iter||ITER);A.recSalt=rs;A.recHash=await derive(normRec(rec),rs,A.iter||ITER);A.resetAt=Date.now();saveA();
  until=Date.now()+A.timeoutMin*60000;return rec}
function lock(){const was=ok();until=0;chip();if(was)WK.render()}

/* inactivity and leaving the page both lock */
['pointerdown','keydown','touchstart'].forEach(t=>addEventListener(t,()=>{last=Date.now();if(ok())until=Date.now()+A.timeoutMin*60000},true));
setInterval(()=>{if(until&&Date.now()>until){until=0;chip();WK.render();WK.toast(WK.tr('Administrator access locked.'))}},5000);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&until){until=0;chip()}});

/* lock button, only while unlocked: it sits in the header next to Settings, so it never covers the page */
function chip(){const tl=document.getElementById('tools');let c=document.getElementById('admchip');
  if(!ok()||!tl||document.body.classList.contains('parent')){if(c)c.remove();return}
  if(!c||c.parentNode!==tl){if(c)c.remove();c=document.createElement('button');c.id='admchip';c.type='button';c.className='admchip';c.onclick=()=>{lock();WK.toast(WK.tr('Administrator access locked.'))};tl.appendChild(c)}
  c.innerHTML=`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0"/></svg> ${WK.esc(WK.tr('Lock'))}`;c.title=WK.tr('Administrator · Lock now')}
window.WKAdminChip=()=>chip();
setInterval(chip,15000);

const ERR=e=>{const m=String(e.message||e);if(m.startsWith('wait:'))return WK.tr('Too many wrong tries. Try again in')+' '+fmtWait(+m.slice(5));if(m.startsWith('wrong:'))return WK.tr('That PIN is not right.')+(+m.slice(6)>0?' '+m.slice(6)+' '+WK.tr('tries left before a pause.'):'');return WK.tr(m)};
const fmtWait=s=>s>=60?Math.ceil(s/60)+' min':s+' s';

/* the card shown in place of anything restricted */
function card(what){
  if(WK.mode()!=='teacher')return `<div class="panel admcard"><h3>Administrator access</h3><p class="mute">Switch to the teacher side first.</p></div>`;
  if(!A.hash)return `<div class="panel admcard" data-adm="setupcard"><div class="admhead">${icon()}<div><h3>Create the administrator PIN</h3><p class="mute"><b>${WK.esc(WK.tr(what||'This area'))}</b> <span>holds private records.</span> <span>Only the director should know this PIN. It is different from the teacher passcode.</span></p></div></div>
   <form class="form" data-adm="setup"><label>New PIN or password<input type="password" name="p1" inputmode="numeric" autocomplete="new-password" placeholder="At least 6 digits"></label><label>Type it again<input type="password" name="p2" inputmode="numeric" autocomplete="new-password"></label>
   <div class="row"><button class="btn-go" type="submit">Create PIN</button></div><p class="admerr" role="alert"></p></form></div>`;
  return `<div class="panel admcard"><div class="admhead">${icon()}<div><h3>Administrator access</h3><p class="mute"><b>${WK.esc(WK.tr(what||'This area'))}</b> <span>is locked. Enter the administrator PIN.</span></p></div></div>
   <form class="form" data-adm="unlock"><label>Administrator PIN<input type="password" name="p" inputmode="numeric" autocomplete="current-password" autofocus></label>
   <div class="row"><button class="btn-blue" type="submit">Unlock</button><button type="button" data-adm="forgot">Forgot the PIN?</button></div><p class="admerr" role="alert">${lockedFor()?WK.esc(ERR(new Error('wait:'+Math.ceil(lockedFor()/1000)))):''}</p></form></div>`}
const icon=()=>`<svg class="admicon" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" fill="#ffc533"/><rect x="12" y="20" width="20" height="15" rx="3" fill="#2563d9"/><path d="M16 20v-4a6 6 0 0 1 12 0v4" fill="none" stroke="#2563d9" stroke-width="3.2"/><circle cx="22" cy="27" r="2.4" fill="#fff"/></svg>`;

function recoveryShow(rec){WK.modal(`<h3>Your administrator recovery code</h3><p>If the PIN is ever forgotten, this code lets the director make a new one. It is shown only once. Print it or write it down and keep it with the backup recovery key, away from the tablet.</p>
 <code class="admrec" id="admrec">${WK.esc(rec)}</code><div class="row"><button type="button" data-adm="printrec">Print</button><button type="button" class="btn-go" data-act="close">I saved it</button></div>`)}

document.addEventListener('submit',async ev=>{const f=ev.target.closest&&ev.target.closest('form[data-adm]');if(!f)return;ev.preventDefault();
  const err=f.querySelector('.admerr');const b=f.querySelector('[type=submit]');if(b)b.disabled=true;
  try{const a=f.dataset.adm;
    if(a==='setup'){const rec=await setup(f.p1.value,f.p2.value);recoveryShow(rec);chip();WK.render()}
    if(a==='unlock'){await unlock(f.p.value);chip();WK.modal('');const cb=pending;pending=null;WK.render();if(cb)cb()}
    if(a==='recover'){const rec=await recover(f.code.value,f.p1.value,f.p2.value);recoveryShow(rec);chip();WK.render()}
    if(a==='timeout'){A.timeoutMin=Math.max(1,Math.min(30,+f.t.value||5));saveA();WK.toast(WK.tr('Saved'))}
  }catch(e){if(err)err.textContent=ERR(e)}finally{if(b)b.disabled=false}});
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-adm]');if(!b||b.tagName==='FORM')return;
  const a=b.dataset.adm;
  if(a==='forgot'){WK.modal(`<h3>Reset the administrator PIN</h3><p class="mute">Type the recovery code that was printed when the PIN was made, then choose a new PIN. Wrong codes count toward the pause, like wrong PINs.</p>
   <form class="form" data-adm="recover"><label>Recovery code<input name="code" autocomplete="off" autocapitalize="characters"></label><label>New PIN or password<input type="password" name="p1" inputmode="numeric" autocomplete="new-password"></label><label>Type it again<input type="password" name="p2" inputmode="numeric" autocomplete="new-password"></label>
   <div class="row"><button type="button" data-act="close">Cancel</button><button class="btn-go" type="submit">Make new PIN</button></div><p class="admerr" role="alert"></p></form>
   <p class="mute bksm">No recovery code? Only the browser data reset can remove the PIN, which erases this app's records on this tablet. Restore them afterwards from the external drive backup.</p>`)}
  if(a==='printrec'){const t=document.getElementById('admrec');const w=window.open('','_blank');if(w){w.document.write(`<title>Recovery code</title><body style="font:20px sans-serif;padding:40px"><h2>Wise Kids Center — administrator recovery code</h2><p style="font:700 28px monospace">${WK.esc(t.textContent)}</p><p>Keep this paper locked away from the tablet.</p><script>print()<\/script></body>`);w.document.close()}}
  if(a==='lock'){lock()}
});

/* ask for the PIN in a sheet, then run cb (used for leaving registration mode) */
let pending=null;
function prompt(what,cb){if(ok()){cb&&cb();return}pending=cb||null;
  WK.modal(A.hash?`<div class="admhead">${icon()}<div><h3>Administrator PIN</h3><p class="mute">${WK.esc(WK.tr(what||'This needs the administrator.'))}</p></div></div>
   <form class="form" data-adm="unlock"><label>Administrator PIN<input type="password" name="p" inputmode="numeric" autocomplete="current-password" autofocus></label>
   <div class="row"><button type="button" data-act="close">Cancel</button><button class="btn-blue" type="submit">Unlock</button></div><p class="admerr" role="alert"></p></form>`:card(what))}

function settingsHTML(){return `<div class="panel"><h3>Administrator</h3>
  <div class="bkrow"><span>Administrator PIN</span><b>${A.hash?'Set':'Not set'}</b></div>
  <form class="form" data-adm="timeout" style="grid-template-columns:1fr auto;align-items:end"><label>Lock automatically after<select name="t">${[1,2,3,5,10,15].map(n=>`<option value="${n}" ${+A.timeoutMin===n?'selected':''}>${n} min</option>`).join('')}</select></label><button type="submit">Save</button></form>
  <p class="mute bksm">The app also locks when the tablet sleeps, when another app is opened, and when the page is reloaded. After 5 wrong PINs it pauses, and each further wrong PIN doubles the pause (up to 60 minutes).</p>
  <div class="row"><button type="button" data-adm="lock">Lock now</button></div></div>`}

window.WKAdmin={ok,card,prompt,lock,settingsHTML,isSet:()=>!!A.hash,
  gate:(html,what)=>ok()?html:card(what),
  _test:{state:()=>A}};
WK.addES({'Administrator access':'Acceso de administrador','Administrator access locked.':'Acceso de administrador bloqueado.','Administrator · Lock now':'Administradora · Bloquear ahora',
 'Create the administrator PIN':'Crear el PIN de administradora','Only the director should know this PIN. It is different from the teacher passcode.':'Solo la directora debe saber este PIN. Es distinto del código de maestra.',
 'New PIN or password':'Nuevo PIN o contraseña','Type it again':'Escríbalo otra vez','Create PIN':'Crear PIN','Administrator PIN':'PIN de administradora','Unlock':'Desbloquear','Forgot the PIN?':'¿Olvidó el PIN?',
 'is locked. Enter the administrator PIN.':'está bloqueado. Escriba el PIN de administradora.','holds private records.':'contiene registros privados.',
 'Too many wrong tries. Try again in':'Demasiados intentos. Intente otra vez en','That PIN is not right.':'Ese PIN no es correcto.','tries left before a pause.':'intentos antes de una pausa.',
 'The two entries do not match.':'Las dos entradas no coinciden.','Use at least 6 digits, or a password of at least 8 characters.':'Use al menos 6 dígitos o una contraseña de al menos 8 caracteres.',
 'That recovery code is not right.':'Ese código de recuperación no es correcto.','Your administrator recovery code':'Su código de recuperación de administradora','I saved it':'Ya lo guardé',
 'Reset the administrator PIN':'Restablecer el PIN de administradora','Recovery code':'Código de recuperación','Make new PIN':'Crear PIN nuevo','Cancel':'Cancelar','Switch to the teacher side first.':'Primero cambie al lado de maestra.',
 'Administrator':'Administradora','Lock automatically after':'Bloquear automáticamente después de','Lock now':'Bloquear ahora','Set':'Configurado','Not set':'Sin configurar','reset':'restablecido','Saved':'Guardado',
 'This needs the administrator.':'Esto necesita a la administradora.'});
})();
