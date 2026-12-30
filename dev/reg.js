/* Wise Kids Center — Phase 6: bilingual family registration on the daycare tablet.
   Everything stays on this tablet (IndexedDB). Remote registration is switched off. */
(function(){
'use strict';
const WK=window.WK;if(!WK)return;
const ENV=WK.env, esc=WK.esc, $=s=>document.querySelector(s);
const ES=()=>WK.lang()==='es';
const L=(en,es)=>ES()?es:en;
const REG_DB='wise-kids-'+ENV+'-reg';
const MODE_KEY='daycare-'+ENV+'-regmode';
const SET_KEY='daycare-'+ENV+'-enroll';
const REMOTE_REGISTRATION=false;   // stays off until a secure online backend is approved

/* ---------------- storage ---------------- */
function rdb(){return new Promise((ok,no)=>{const r=indexedDB.open(REG_DB,2);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('regs'))d.createObjectStore('regs',{keyPath:'id'});if(!d.objectStoreNames.contains('templates'))d.createObjectStore('templates',{keyPath:'key'});if(!d.objectStoreNames.contains('requests'))d.createObjectStore('requests',{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
const rq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function getReg(id){const d=await rdb();const v=await rq(d.transaction('regs').objectStore('regs').get(id));d.close();return v}
async function allRegs(){const d=await rdb();const v=await rq(d.transaction('regs').objectStore('regs').getAll());d.close();return v}
async function putReg(r){r.updated=Date.now();const d=await rdb();await new Promise((ok,no)=>{const t=d.transaction('regs','readwrite');t.objectStore('regs').put(JSON.parse(JSON.stringify(r)));t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||new Error('aborted'))});d.close()}

/* ---------------- enrollment settings (nothing financial is active until approved) ---------------- */
const SET_DEFAULT={business:'Wise Kids Center',legalName:'',classification:'unconfirmed',providerName:'',address:'',phone:'',allowTyped:true,
 fees:{registration:{amount:'',approved:false},annual:{amount:'',due:'',approved:false},deposit:{amount:'',approved:false},specialEvent:{amount:'',approved:false},tuition:{note:'',approved:false},weekly:{amount:'',approved:false},monthly:{amount:'',approved:false},latePay:{amount:'',approved:false},sibling:{amount:'',approved:false}},
 vacation:{weeks:'',after:'',approved:false},billing:{cycle:'',dueDays:'',noticeDays:'',approved:false},
 late:{method:'flat',flatAmt:'',flatMin:'1',initialAmt:'',initialMin:'',perMinAmt:'',approved:false,active:false,effective:''},
 agreement:{approved:false}};
let SET;try{SET=Object.assign(JSON.parse(JSON.stringify(SET_DEFAULT)),JSON.parse(localStorage.getItem(SET_KEY)||'{}'))}catch(e){SET=JSON.parse(JSON.stringify(SET_DEFAULT))}
for(const [k,v] of Object.entries(SET_DEFAULT.fees))if(!SET.fees[k])SET.fees[k]=JSON.parse(JSON.stringify(v));
const saveSet=()=>{try{localStorage.setItem(SET_KEY,JSON.stringify(SET))}catch(e){WK.toast('Could not save settings')}};

/* late pick-up fee: two methods; only used for days on/after the effective date, and only once approved and switched on.
   Earlier days keep the app's current flat rule, so past bills never change. */
function lateFeeFor(min,rule){if(!(min>0))return 0;
  if(rule.method==='initial'){const a=+rule.initialAmt||0,m=+rule.initialMin||0,p=+rule.perMinAmt||0;return Math.round((a+Math.max(0,min-m)*p)*100)/100}
  const u=Math.max(1,+rule.flatMin||1);return Math.round(Math.ceil(min/u)*(+rule.flatAmt||0)*100)/100}
window.WKLateFee=(min,day,unit,amt)=>{const r=SET.late;
  if(r&&r.approved&&r.active&&r.effective&&day>=r.effective)return lateFeeFor(min,r);
  return Math.ceil(min/unit)*amt};

/* ---------------- documents the family signs ---------------- */
const FORMS=null;let MAP=null;
async function map(){if(MAP)return MAP;const r=await fetch('forms/map.json');MAP=await r.json();return MAP}
/* title, form id per language, version printed on the paper, whether optional */
const DOCS=[
 {key:'cfs428',kind:'form',title:['Application/Record of Child Information','Expediente de Información del Niño'],form:{en:'cfs428-en',es:'cfs428-es'},version:'CFS 428 · Rev. 4/2001',required:true,
  statement:['I confirm that the information I entered for this form is true and complete.','Confirmo que la información que escribí para este formulario es verdadera y completa.']},
 {key:'cfs581',kind:'receipt',title:['Summary of Licensing Standards — Verification of Receipt','Resumen de las Normas de Licenciamiento — Verificación de recibo'],form:{en:'cfs581-en',es:'cfs581-en'},read:{en:'cfs1050-51-en',es:'cfs1050-51-es'},version:'CFS 581 · Rev. 12/2000 (summary CFS 1050-51 · rev 2/2020)',required:true,max:2,
  statement:['I received a copy of the Summary of Licensing Standards for Day Care Homes.','Recibí una copia del Resumen de las Normas de Licenciamiento para Hogares de Guardería.']},
 {key:'discipline',kind:'policy',title:['Discipline Policy','Política de disciplina'],form:{en:'discipline-en',es:'discipline-es'},version:'Wise Kids · no revision date',required:true,
  statement:['I have read and understand the discipline policy.','He leído y comprendo la política de disciplina.']},
 {key:'late',kind:'policy',title:['Late Pick-Up Policy','Política de recogida tardía'],form:{en:'late-en',es:'late-es'},version:'Wise Kids · Rev. 10/2023',required:true,max:2,
  statement:['I have read and understand the pick-up policy, late pick-up fees and procedures.','He leído y comprendido la política de recogida, los cargos por recogida tardía y los procedimientos.']},
 {key:'medical',kind:'policy',title:['Emergency Medical Plan','Plan de emergencia médica'],form:{en:'medical-en',es:'medical-es'},version:'Wise Kids · no revision date',required:true,
  statement:['I have read and understand the emergency medical plan.','He leído y comprendo el plan de emergencia médica.']},
 {key:'consent.trips',kind:'consent',title:['Field trips and walking trips','Salidas al exterior y excursiones a pie'],form:{en:'consent-en',es:'consent-es'},version:'Wise Kids · Rev. 10/2023',optional:true,
  statement:['I give permission for my child to leave the daycare for outdoor exercise and educational trips, always supervised.','Autorizo que mi hijo/a salga de la guardería para actividades al aire libre y educativas, siempre supervisado/a.']},
 {key:'consent.photos',kind:'consent',title:['Photographs and video','Fotografías y videos'],form:{en:'consent-en',es:'consent-es'},version:'Wise Kids · Rev. 10/2023',optional:true,
  statement:['I give permission to photograph and film my child and to use the images as described in the form.','Autorizo que fotografíen y graben a mi hijo/a y que usen las imágenes como se describe en el formulario.']},
 {key:'consent.topical',kind:'consent',title:['Non-prescription topical products','Productos tópicos sin receta'],form:{en:'consent-en',es:'consent-es'},version:'Wise Kids · Rev. 10/2023',optional:true,products:true,
  statement:['I authorize staff to apply the products I checked, following the product label.','Autorizo al personal a aplicar los productos que marqué, según la etiqueta.']},
 {key:'c593.emergency',kind:'c593',title:['CFS 593 — Emergency medical care','CFS 593 — Cuidado médico de emergencia'],form:{en:'cfs593-en',es:'cfs593-es'},version:'CFS 593 · Rev 7/2007',required:true,max:2,
  statement:['I authorize the provider named on the form to secure emergency medical care for my child when I cannot be reached.','Autorizo al proveedor nombrado en el formulario a procurar cuidado médico de emergencia para mi niño cuando no me puedan localizar.']},
 {key:'c593.rxMed',kind:'c593',title:['CFS 593 — Administer prescription medicine','CFS 593 — Administrar medicina recetada'],form:{en:'cfs593-en',es:'cfs593-es'},version:'CFS 593 · Rev 7/2007',optional:true,max:2,
  statement:['I authorize the provider to give prescribed medicine as the prescription directs.','Autorizo al proveedor a dar medicina recetada según las instrucciones de la receta.']},
 {key:'c593.otcMed',kind:'c593',title:['CFS 593 — Administer over-the-counter medicine','CFS 593 — Administrar medicinas sin receta'],form:{en:'cfs593-en',es:'cfs593-es'},version:'CFS 593 · Rev 7/2007',optional:true,max:2,
  statement:['I authorize the provider to give over-the-counter medicine as my written instructions say.','Autorizo al proveedor a dar medicinas sin receta según mis instrucciones por escrito.']},
 {key:'c593.pickup',kind:'c593',title:['CFS 593 — Child pickup','CFS 593 — Recogida del niño'],form:{en:'cfs593-en',es:'cfs593-es'},version:'CFS 593 · Rev 7/2007',pickup:true,max:2,
  statement:['I authorize the people I listed to pick up my child when I am unavailable.','Autorizo a las personas que anoté a recoger a mi niño cuando yo no esté disponible.']},
 {key:'c593.trips',kind:'c593',title:['CFS 593 — Trips, excursions, parks and vehicle rides','CFS 593 — Viajes, excursiones, parques y paseos en vehículo'],form:{en:'cfs593-en',es:'cfs593-es'},version:'CFS 593 · Rev 7/2007',optional:true,max:2,
  statement:['I authorize walking trips, excursions, nearby parks and rides in the provider\'s vehicle, as the form describes.','Autorizo viajes a pie, excursiones, parques cercanos y paseos en el vehículo del proveedor, como dice el formulario.']},
 {key:'c593.swimming',kind:'c593',title:['CFS 593 — Swimming','CFS 593 — Natación'],form:{en:'cfs593-en',es:'cfs593-es'},version:'CFS 593 · Rev 7/2007',optional:true,max:2,
  statement:['I consent to my child using the swimming pool named on the form.','Doy mi consentimiento para que mi niño use la piscina nombrada en el formulario.']},
 {key:'agreement',kind:'pending',title:['Enrollment Agreement (Parent Contract)','Contrato de inscripción'],version:'Wise Kids · Rev. 10/2023',pending:'approval'},
 {key:'notice30',kind:'pending',title:['Birth Certificate 30-Day Notice','Aviso de 30 días del acta de nacimiento'],pending:'paperwork'},
 {key:'transport',kind:'pending',title:['Transportation Consent','Consentimiento de transporte'],pending:'paperwork'},
 {key:'handbook',kind:'pending',title:['Parent Handbook','Manual para padres'],pending:'paperwork'},
];
const tplDoc=t=>({key:'tpl:'+t.key,kind:'policy',title:t.title,form:{en:t.key+'-en',es:t.key+'-es'},version:(t.versions.find(v=>v.status==='active')||{}).label||'',required:t.requirement==='required',optional:t.requirement==='optional',
 statement:['I have read and agree to “'+t.title[0]+'”.','He leído y acepto «'+t.title[1]+'».']});
const extraDocs=()=>window.WKTpl?WKTpl.extraDocs().map(tplDoc):[];
const allDocs=()=>DOCS.concat(extraDocs());
const docByKey=k=>allDocs().find(d=>d.key===k);
const fidOf=d=>d.form?(d.form[WK.lang()]||d.form.en):null;
const hasTpl=d=>!d.form||!window.WKTpl||WKTpl.available(fidOf(d))||WKTpl.available(d.form.en);
const RELS=[['mother','Mother','Madre'],['father','Father','Padre'],['guardian','Legal guardian','Tutor legal'],['grandmother','Grandmother','Abuela'],['grandfather','Grandfather','Abuelo'],['stepmother','Stepmother','Madrastra'],['stepfather','Stepfather','Padrastro'],['other','Other','Otro']];
const relLabel=(v,lang)=>{const r=RELS.find(x=>x[0]===v||x[1]===v||(v==='Grandparent'&&x[0]==='grandmother'));if(!r)return v||'';return (lang||WK.lang())==='es'?r[2]:r[1]};
const T=a=>Array.isArray(a)?(ES()?a[1]:a[0]):a;

/* paperwork the daycare still has to supply: placeholders only, never marked complete */
const MISSING=[
 {key:'handbook',title:'Parent Handbook'},{key:'emergencycard',title:'Emergency Card'},{key:'transport',title:'Transportation Consent'},
 {key:'notice30',title:'Birth Certificate 30-Day Notice'},{key:'application',title:'Enrollment Application'},{key:'supplies',title:'School Supply List'},
 {key:'agreement-en',title:'Enrollment Agreement (English) — waiting for fee confirmation'},{key:'agreement-es',title:'Contrato de inscripción (Spanish) — waiting for fee confirmation'},
 {key:'cfs600-es',title:'CFS 600 health exam in Spanish'},{key:'cfs581-es',title:'CFS 581 receipt in Spanish'}];

/* uploads the family provides */
const UPLOADS=[
 {key:'birth',cat:'birth',title:['Birth certificate (copy)','Acta de nacimiento (copia)'],need:'required30',help:['Due within 30 days of the first day. The director copies it and returns the original.','Se debe entregar dentro de 30 días del primer día. La directora hace una copia y le devuelve el original.']},
 {key:'health',cat:'health',title:['Certificate of Child Health Examination (CFS 600), completed by the doctor','Certificado de examen de salud (CFS 600), llenado por el médico'],need:'required',help:['Needed by the first day. Dated no more than 6 months before enrollment. Only the doctor signs the medical part.','Se necesita para el primer día. Con fecha de no más de 6 meses antes de la inscripción. Solo el médico firma la parte médica.']},
 {key:'immun',cat:'immun',title:['Immunization record','Registro de vacunas'],need:'optional',help:['If it is not already on the CFS 600.','Si no está ya en el CFS 600.']},
 {key:'custody',cat:'other',title:['Court order or custody papers (if any)','Orden judicial o papeles de custodia (si hay)'],need:'optional'},
 {key:'ccap',cat:'ccap',title:['CCAP certificate (if any)','Certificado de CCAP (si tiene)'],need:'optional'},
 {key:'other',cat:'other',title:['Other (allergy plan, IEP, exemption)','Otro (plan de alergias, IEP, exención)'],need:'optional'}];

/* ---------------- the registration record ---------------- */
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const newChild=()=>({id:'k'+Date.now().toString(36)+Math.random().toString(36).slice(2,4),first:'',middle:'',last:'',preferred:'',dob:'',sex:'',
 startDate:'',schedule:{days:[],dropoff:'',pickup:'',type:''},
 health:{docName:'',docAddress:'',docPhone:'',hospital:'',medical:'',handicaps:'',playOut:'',playIn:'',allergies:'',diet:'',likes:'',dislikes:'',fears:'',nap:'',napTime:'',napLength:'',toilet:'',names:'',meds:'',medsKind:'',infant:'',infantTime:'',infantAmount:'',infantTemp:'',powder:'',ointment:'',other:''},
 answers:{},products:{sunscreen:false,ointment:false,repellent:false,other:false,otherText:''},sigs:{},uploads:{}});
const newGuardian=()=>({id:uid('g'),first:'',last:'',relationship:'',sameAddress:true,street:'',city:'',state:'IL',zip:'',cell:'',home:'',email:'',employer:'',employerAddress:'',workPhone:'',workHours:''});
const newPerson=()=>({id:uid('p'),name:'',relationship:'',phone:'',address:''});
/* family recovery codes: 10 random characters (about 50 bits), stored only as a salted hash, expire, lock after 5 wrong tries */
const CODE_AB='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const normCode=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
async function codeHash(code,salt,iter){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(normCode(code)),'PBKDF2',false,['deriveBits']);
 const b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:Uint8Array.from(salt.match(/../g).map(h=>parseInt(h,16))),iterations:iter},k,256);return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function newFamilyCode(r,days=30){const code=Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>CODE_AB[b%32]).join('');const salt=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
 r.recovery={salt,iter:100000,hash:await codeHash(code,salt,100000),created:Date.now(),expires:Date.now()+days*864e5,fails:0,revoked:false};r.history.push({at:Date.now(),what:'family code issued'});return code.slice(0,5)+'-'+code.slice(5)}
async function checkFamilyCode(r,code){const c=r.recovery;if(!c||c.revoked)return 'none';if(c.fails>=5)return 'locked';if(Date.now()>c.expires)return 'expired';
 const h=await codeHash(code,c.salt,c.iter);let d=h.length!==c.hash.length?1:0;for(let i=0;i<h.length;i++)d|=h.charCodeAt(i)^c.hash.charCodeAt(i);
 if(d){c.fails++;r.history.push({at:Date.now(),what:'wrong family code'});return c.fails>=5?'locked':'wrong'}c.fails=0;return 'ok'}
let shownCode='';
function newReg(){const ref=Array.from(crypto.getRandomValues(new Uint8Array(4)),b=>CODE_AB[b%32]).join('');
 return{id:uid('reg'),v:2,status:'not_started',created:Date.now(),updated:Date.now(),step:0,lang:WK.lang(),ref,
  family:{street:'',city:'',state:'IL',zip:'',homePhone:''},children:[newChild()],guardians:[newGuardian()],emergency:[newPerson()],pickups:[],restrictions:[],
  payer:'',ccapCase:'',confirm:null,history:[{at:Date.now(),what:'created'}],remote:false,fictional:WK.env!=='live'}}

let R=null;          // registration open on screen
let saveTimer=null,saveState='saved';
function touch(){if(!R)return;if(R.status==='not_started')R.status='in_progress';saveState='saving';ind();clearTimeout(saveTimer);saveTimer=setTimeout(flush,350)}
addEventListener('pagehide',()=>{if(R&&saveState!=='saved')flush()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&R)flush()});
async function flush(){clearTimeout(saveTimer);if(!R)return;try{await putReg(R);saveState='saved'}catch(e){saveState='failed'}ind()}
function ind(){const e=document.getElementById('rgsave');if(e)e.textContent=saveState==='saved'?L('Saved on this tablet','Guardado en esta tableta'):saveState==='saving'?L('Saving…','Guardando…'):L('Could not save. Tell the director.','No se pudo guardar. Avise a la directora.');if(e)e.className='rgsave '+saveState}

/* ---------------- restricted registration mode ---------------- */
const inRegMode=()=>{try{return localStorage.getItem(MODE_KEY)}catch(e){return null}};
async function enterRegMode(reg){if(window.WKAdmin)WKAdmin.lock();R=reg;await putReg(R);try{localStorage.setItem(MODE_KEY,R.id)}catch(e){}
 document.body.classList.add('regmode');WK.modal('');location.hash='register';WK.render();window.scrollTo(0,0)}
function exitRegMode(){WKAdmin.prompt('Leave registration mode and return to the dashboard.',async()=>{await flush();try{localStorage.removeItem(MODE_KEY)}catch(e){}document.body.classList.remove('regmode');const id=R&&R.id;R=null;location.hash=id?'enroll-'+id:'enrollments';WK.render()})}

/* ---------------- helpers for the form ---------------- */
const STEPS=[['Welcome','Bienvenida'],['Child','Niño/a'],['Parents','Padres'],['Contacts & pickup','Contactos y recogida'],['Health','Salud'],['Schedule','Horario'],['Policies & permissions','Políticas y permisos'],['Documents','Documentos'],['Review','Revisar']];
const days=[['mon','Mon','Lun'],['tue','Tue','Mar'],['wed','Wed','Mié'],['thu','Thu','Jue'],['fri','Fri','Vie']];
const childName=c=>[c.first,c.last].filter(Boolean).join(' ')||L('Child','Niño/a');
const gName=g=>[g.first,g.last].filter(Boolean).join(' ');
const fmtDate=s=>{if(!s)return '';const m=String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[2]+'/'+m[3]+'/'+m[1]:s};
const time12=t=>{if(!t)return '';const [h,m]=t.split(':').map(Number);return ((h+11)%12+1)+':'+String(m).padStart(2,'0')+(h<12?' AM':' PM')};
const addr=o=>[o.street,[o.city,[o.state,o.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(', ');
const gAddr=(g,r)=>g.sameAddress?addr(r.family):addr(g);
/* field checks: blank is "missing", a wrong format is an error the parent must fix */
const RX={phone:/^\D*(\d\D*){10}$/,email:/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,zip:/^\d{5}(-\d{4})?$/};
function fieldErr(type,v){if(!v)return '';
 if(type==='phone'&&!RX.phone.test(v))return L('Use a 10-digit phone number.','Use un teléfono de 10 dígitos.');
 if(type==='email'&&!RX.email.test(v))return L('Check the email address.','Revise el correo electrónico.');
 if(type==='zip'&&!RX.zip.test(v))return L('Use a 5-digit ZIP code.','Use un código postal de 5 dígitos.');
 if(type==='dob'){const d=new Date(v+'T12:00');const now=new Date();if(isNaN(d)||d>now)return L('The birth date cannot be in the future.','La fecha de nacimiento no puede ser futura.');if(now-d>13*365.25*864e5)return L('Please check the year of birth.','Revise el año de nacimiento.')}
 if(type==='start'){const d=new Date(v+'T12:00');if(isNaN(d))return L('Check the date.','Revise la fecha.')}
 return ''}
/* one input bound to a path inside R */
function get(path){return path.split('.').reduce((o,k)=>o==null?o:o[k],R)}
function inp(path,label,opts={}){const v=get(path)??'';const id='f_'+path.replace(/\W/g,'_');const err=fieldErr(opts.type,v);const req=opts.req&&!v;
 const t=opts.type==='dob'||opts.type==='date'||opts.type==='start'?'date':opts.type==='phone'?'tel':opts.type==='email'?'email':opts.type==='time'?'time':'text';
 const im=opts.type==='phone'?' inputmode="tel" autocomplete="tel"':opts.type==='zip'?' inputmode="numeric"':opts.type==='email'?' autocomplete="email"':'';
 const field=opts.area?`<textarea id="${id}" data-p="${path}" rows="${opts.rows||2}">${esc(v)}</textarea>`:opts.options?`<select id="${id}" data-p="${path}"><option value="">${L('Choose…','Elija…')}</option>${opts.options.map(o=>`<option value="${esc(o[0])}" ${v===o[0]?'selected':''}>${esc(L(o[1],o[2]))}</option>`).join('')}</select>`:`<input id="${id}" type="${t}" data-p="${path}" data-t="${opts.type||''}" value="${esc(v)}"${im}${opts.ph?` placeholder="${esc(opts.ph)}"`:''}>`;
 return `<label class="${opts.wide?'wide ':''}${err?'rgbad ':''}${req?'rgreq ':''}" for="${id}"><span>${esc(label)}${opts.req?' <i class="rgstar" aria-label="required">*</i>':''}</span>${field}${err?`<em class="rgerr" role="alert">${esc(err)}</em>`:''}${opts.help?`<small class="mute">${esc(opts.help)}</small>`:''}</label>`}
function yn(path,label,opts={}){const v=get(path);return `<div class="rgyn ${opts.wide?'wide':''}"><span class="rglab">${esc(label)}</span><div class="rgseg" role="group">${[['yes','Yes','Sí'],['no','No','No']].concat(opts.extra||[]).map(o=>`<button type="button" class="${v===o[0]?'on':''}" data-set="${path}" data-v="${o[0]}" aria-pressed="${v===o[0]}">${esc(L(o[1],o[2]))}</button>`).join('')}</div></div>`}

/* ---------------- what is still missing ---------------- */
function needsFor(r){const out=[];const add=(step,txt)=>out.push({step,txt});
 r.children.forEach((c,i)=>{const n=childName(c);
  if(!c.first||!c.last)add(1,n+': '+L('legal name','nombre legal'));if(!c.dob)add(1,n+': '+L('date of birth','fecha de nacimiento'));if(!c.sex)add(1,n+': '+L('sex (as on the state form)','sexo (como en el formulario estatal)'));
  if(fieldErr('dob',c.dob))add(1,n+': '+fieldErr('dob',c.dob));
  if(!c.startDate)add(5,n+': '+L('requested start date','fecha de inicio'));if(!c.schedule.days.length)add(5,n+': '+L('days of care','días de cuidado'));if(!c.schedule.dropoff||!c.schedule.pickup)add(5,n+': '+L('hours of care','horas de cuidado'));
  if(!c.health.docName||!c.health.docPhone)add(4,n+': '+L('doctor to call','médico a llamar'));
  for(const d of allDocs()){if(d.kind==='pending')continue;if(!hasTpl(d))continue;
   if(d.pickup&&!r.pickups.length)continue;
   const sig=(c.sigs[d.key]||[]).length;
   if(d.optional){if(!c.answers[d.key])add(6,n+': '+L('choose yes or no for','elija sí o no para')+' “'+T(d.title)+'”');else if(c.answers[d.key]==='yes'&&!sig)add(6,n+': '+L('signature for','firma para')+' “'+T(d.title)+'”')}
   else if(!sig)add(6,n+': '+L('signature for','firma para')+' “'+T(d.title)+'”')}
  for(const u of UPLOADS)if(u.need!=='optional'&&!(c.uploads[u.key]||[]).length)add(7,n+': '+T(u.title)+(u.need==='required30'?' '+L('(can follow within 30 days)','(puede entregarse dentro de 30 días)'):''));
 });
 r.guardians.forEach((g,i)=>{const n=gName(g)||L('Parent ','Padre/madre ')+(i+1);if(!g.first||!g.last)add(2,n+': '+L('name','nombre'));if(!g.relationship)add(2,n+': '+L('relationship','parentesco'));if(!g.cell&&!g.home)add(2,n+': '+L('phone','teléfono'));
  for(const [t,k] of [['phone','cell'],['phone','home'],['email','email'],['phone','workPhone']])if(fieldErr(t,g[k]))add(2,n+': '+fieldErr(t,g[k]))});
 if(!r.family.street||!r.family.city||!r.family.zip)add(1,L('home address','dirección de la casa'));if(fieldErr('zip',r.family.zip))add(1,fieldErr('zip',r.family.zip));
 if(!r.emergency.filter(p=>p.name&&p.phone).length)add(3,L('an emergency contact who is not a parent','un contacto de emergencia que no sea padre/madre'));
 r.emergency.concat(r.pickups).forEach(p=>{if(fieldErr('phone',p.phone))add(3,(p.name||'')+': '+fieldErr('phone',p.phone))});
 return out}
const hasErrors=r=>needsFor(r).some(n=>/Use a|Check the|cannot be|Please check|Use un|Revise|no puede/.test(n.txt));

/* ---------------- screens ---------------- */
function progress(){const s=R.step;return `<ol class="rgsteps" aria-label="${L('Registration steps','Pasos de inscripción')}">${STEPS.slice(1).map((t,i)=>{const n=i+1;return `<li class="${n<s?'done':n===s?'on':''}"><button type="button" data-go="${n}" ${n===s?'aria-current="step"':''}><b>${n<s?'✓':n}</b><span>${esc(L(t[0],t[1]))}</span></button></li>`}).join('')}</ol>`}
function shell(inner,opts={}){return `<div class="rgwrap" data-noi18n>
 <div class="rgtop"><div class="rgbrand"><h2>${esc(WK.S.center||'Wise Kids Center')}</h2><span class="rgtag">${L('Family registration','Inscripción familiar')}</span></div>
 <div class="rgtopr"><span id="rgsave" class="rgsave ${saveState}" aria-live="polite"></span><div class="rgseg rglang" role="group" aria-label="Language / Idioma"><button type="button" data-lang="en" class="${ES()?'':'on'}">English</button><button type="button" data-lang="es" class="${ES()?'on':''}">Español</button></div></div></div>
 ${R&&R.step>0&&R.step<9?progress():''}
 ${opts.nav===false?'':navBar('top')}
 <div class="rgbody">${inner}</div>
 ${opts.nav===false?'':navBar()}
 <div class="rgfoot"><button type="button" class="rgexit" data-rg="exit">${L('Director: leave registration','Directora: salir de la inscripción')}</button>${REMOTE_REGISTRATION?'':`<span class="mute">${L('Your information stays on this tablet at the daycare.','Su información se queda en esta tableta en la guardería.')}</span>`}</div></div>`}
function navBar(where){if(!R||R.step===0||R.step>=9)return '';return `<div class="rgnav ${where==='top'?'rgnavtop':''}">${R.step>1?`<button type="button" data-rg="back">← ${L('Back','Atrás')}</button>`:'<span></span>'}<button type="button" data-rg="later">${L('Save and finish later','Guardar y terminar después')}</button>${R.step<8?`<button type="button" class="btn-go" data-rg="next">${L('Next','Siguiente')} →</button>`:''}</div>`}

function vWelcome(){return shell(`<div class="rghero"><div class="rgart" aria-hidden="true">${art()}</div>
 <h1>${L('Welcome to','Bienvenidos a')} ${esc(WK.S.center||'Wise Kids Center')}!</h1>
 <p>${L('This takes about 20 minutes. You can stop and finish later. We ask for each thing only once and fill in the paperwork for you.','Esto toma unos 20 minutos. Puede parar y terminar después. Pedimos cada dato una sola vez y llenamos los papeles por usted.')}</p>
 <p class="mute">${L('Choose your language. You can switch at any time without losing anything.','Elija su idioma. Puede cambiarlo en cualquier momento sin perder nada.')}</p>
 <div class="row rgbig"><button type="button" data-lang="en" class="${ES()?'':'btn-blue'}">English</button><button type="button" data-lang="es" class="${ES()?'btn-blue':''}">Español</button></div>
 <button type="button" class="btn-go rgstart" data-go="1">${L('Start','Comenzar')} →</button>
 <ul class="rgbring"><li>${L('Each child\'s birth date and doctor\'s name and phone','Fecha de nacimiento de cada niño y nombre y teléfono del médico')}</li><li>${L('Phone numbers for parents, emergency contacts and people who may pick up','Teléfonos de padres, contactos de emergencia y personas que pueden recoger')}</li><li>${L('Birth certificate and health exam (CFS 600), if you have them — you can take a photo','Acta de nacimiento y examen de salud (CFS 600), si los tiene — puede tomarles una foto')}</li></ul></div>`,{nav:false})}
const art=()=>`<svg viewBox="0 0 220 120" width="220" height="120"><circle cx="40" cy="34" r="18" fill="#ffc533"/><g stroke="#ffc533" stroke-width="4" stroke-linecap="round"><path d="M40 6v6M40 56v6M12 34h6M62 34h6M20 14l4 4M56 50l4 4M60 14l-4 4M24 50l-4 4"/></g><rect x="90" y="52" width="80" height="58" rx="10" fill="#ffc533"/><path d="M84 56 130 22l46 34z" fill="#ff7a5c"/><rect x="120" y="78" width="20" height="32" rx="5" fill="#2563d9"/><circle cx="104" cy="76" r="7" fill="#fff"/><circle cx="156" cy="76" r="7" fill="#fff"/><rect x="186" y="84" width="22" height="22" rx="4" fill="#8fd3ff"/><text x="197" y="101" font-size="15" font-weight="800" text-anchor="middle" fill="#1c2333">A</text><rect x="62" y="88" width="22" height="22" rx="4" fill="#b7e48c"/><text x="73" y="105" font-size="15" font-weight="800" text-anchor="middle" fill="#1c2333">B</text></svg>`;

function vChild(){return shell(`<h2 class="rgh">${L('About your child','Sobre su niño/a')}</h2>
 <p class="mute">${L('Use the legal name, as on the birth certificate. Enrolling brothers or sisters? Add each child here.','Use el nombre legal, como en el acta de nacimiento. ¿Inscribe a hermanos? Agregue a cada niño aquí.')}</p>
 ${R.children.map((c,i)=>`<section class="panel rgcard"><div class="rgcardh"><h3>${L('Child','Niño/a')} ${i+1}${c.first?' · '+esc(childName(c)):''}</h3>${R.children.length>1?`<button type="button" class="btn-red rgsm" data-rg="rmchild" data-i="${i}">${L('Remove','Quitar')}</button>`:''}</div>
 <div class="form">${inp(`children.${i}.first`,L('First name','Nombre'),{req:1})}${inp(`children.${i}.last`,L('Last name','Apellido'),{req:1})}${inp(`children.${i}.middle`,L('Middle name','Segundo nombre'))}${inp(`children.${i}.preferred`,L('Name we should use','Nombre que debemos usar'),{ph:L('Optional','Opcional')})}
 ${inp(`children.${i}.dob`,L('Date of birth','Fecha de nacimiento'),{type:'dob',req:1})}${inp(`children.${i}.sex`,L('Sex (as on the state form)','Sexo (como en el formulario estatal)'),{req:1,options:[['F','Female','Femenino'],['M','Male','Masculino']]})}</div></section>`).join('')}
 <button type="button" data-rg="addchild">+ ${L('Add another child','Agregar otro niño/a')}</button>
 <section class="panel rgcard"><h3>${L('Home address','Dirección de la casa')}</h3><div class="form">${inp('family.street',L('Street and apartment','Calle y apartamento'),{req:1,wide:1})}${inp('family.city',L('City','Ciudad'),{req:1})}<div class="rgpair">${inp('family.state',L('State','Estado'))}${inp('family.zip',L('ZIP code','Código postal'),{type:'zip',req:1})}</div>${inp('family.homePhone',L('Home phone','Teléfono de la casa'),{type:'phone'})}</div></section>`)}

function vGuardians(){return shell(`<h2 class="rgh">${L('Parents and guardians','Padres y tutores')}</h2>
 <p class="mute">${L('The state form has room for two; add more if needed. Everyone listed here can sign the forms.','El formulario estatal tiene espacio para dos; agregue más si hace falta. Todos los que anote aquí pueden firmar los formularios.')}</p>
 ${R.guardians.map((g,i)=>`<section class="panel rgcard"><div class="rgcardh"><h3>${L('Parent or guardian','Padre, madre o tutor')} ${i+1}${g.first?' · '+esc(gName(g)):''}</h3>${R.guardians.length>1?`<button type="button" class="btn-red rgsm" data-rg="rmg" data-i="${i}">${L('Remove','Quitar')}</button>`:''}</div>
 <div class="form">${inp(`guardians.${i}.first`,L('First name','Nombre'),{req:1})}${inp(`guardians.${i}.last`,L('Last name','Apellido'),{req:1})}
 ${inp(`guardians.${i}.relationship`,L('Relationship to the child','Parentesco con el niño'),{req:1,options:RELS})}
 ${inp(`guardians.${i}.cell`,L('Cell phone','Celular'),{type:'phone',req:!g.home})}${inp(`guardians.${i}.home`,L('Other phone','Otro teléfono'),{type:'phone'})}${inp(`guardians.${i}.email`,L('Email','Correo electrónico'),{type:'email'})}
 <div class="wide rgchk"><label class="rgcheck"><input type="checkbox" data-pb="guardians.${i}.sameAddress" ${g.sameAddress?'checked':''}> ${L('Lives at the child\'s home address','Vive en la dirección del niño')}</label></div>
 ${g.sameAddress?'':inp(`guardians.${i}.street`,L('Street and apartment','Calle y apartamento'),{wide:1})+inp(`guardians.${i}.city`,L('City','Ciudad'))+`<div class="rgpair">${inp(`guardians.${i}.state`,L('State','Estado'))}${inp(`guardians.${i}.zip`,L('ZIP','Código postal'),{type:'zip'})}</div>`}
 ${inp(`guardians.${i}.employer`,L('Place of employment','Lugar de empleo'))}${inp(`guardians.${i}.employerAddress`,L('Work address','Dirección del trabajo'))}${inp(`guardians.${i}.workPhone`,L('Work phone','Teléfono del trabajo'),{type:'phone'})}${inp(`guardians.${i}.workHours`,L('Working hours','Horas de trabajo'),{ph:L('e.g. 8 AM – 4 PM','p. ej. 8 AM – 4 PM')})}
 </div></section>`).join('')}<button type="button" data-rg="addg">+ ${L('Add another parent or guardian','Agregar otro padre, madre o tutor')}</button>`)}

const pickFor=(r,c)=>r.pickups.filter(p=>p.name&&!(p.notFor||[]).includes(c.id));
function personRows(list,kind){return list.map((p,i)=>`<section class="panel rgcard"><div class="rgcardh"><h3>${kind==='emergency'?L('Emergency contact','Contacto de emergencia'):L('May pick up','Puede recoger')} ${i+1}</h3><button type="button" class="btn-red rgsm" data-rg="rmp" data-k="${kind}" data-i="${i}">${L('Remove','Quitar')}</button></div>
 <div class="form">${inp(`${kind}.${i}.name`,L('Full name','Nombre completo'),{req:kind==='emergency'&&i===0})}${inp(`${kind}.${i}.relationship`,L('Relationship to the child','Parentesco con el niño'))}${inp(`${kind}.${i}.phone`,L('Phone','Teléfono'),{type:'phone',req:kind==='emergency'&&i===0})}${inp(`${kind}.${i}.address`,L('Address','Dirección'))}${kind==='pickups'&&R.children.filter(c=>c.first).length>1?`<div class="wide"><b>${L('May pick up','Puede recoger a')}</b> ${R.children.filter(c=>c.first).map(c=>`<label class="rgcheck"><input type="checkbox" data-pc="${i}|${c.id}" ${(p.notFor||[]).includes(c.id)?'':'checked'}> ${esc(c.first)}</label>`).join(' ')}</div>`:''}</div></section>`).join('')}
function vContacts(){return shell(`<h2 class="rgh">${L('Emergency contacts and pickup','Contactos de emergencia y recogida')}</h2>
 <h3>${L('Who should we call if we cannot reach you?','¿A quién llamamos si no podemos localizarle?')}</h3><p class="mute">${L('Someone other than the parents listed before.','Alguien que no sea uno de los padres anotados.')}</p>
 ${personRows(R.emergency,'emergency')}<button type="button" data-rg="addp" data-k="emergency">+ ${L('Add an emergency contact','Agregar un contacto de emergencia')}</button>
 <h3 style="margin-top:22px">${L('Who else may pick up your child?','¿Quién más puede recoger a su niño/a?')}</h3><p class="mute">${L('Only these people, besides the parents. They will be asked for photo ID. These go on the state consent form (CFS 593).','Solo estas personas, además de los padres. Se les pedirá identificación con foto. Van en el formulario estatal de consentimiento (CFS 593).')}</p>
 ${personRows(R.pickups,'pickups')}<button type="button" data-rg="addp" data-k="pickups">+ ${L('Add a person who may pick up','Agregar una persona que puede recoger')}</button>
 <h3 style="margin-top:22px">${L('Is anyone NOT allowed to pick up?','¿Hay alguien que NO puede recoger?')}</h3>
 ${R.restrictions.map((p,i)=>`<section class="panel rgcard rgwarn"><div class="rgcardh"><h3>${L('Not allowed','No autorizado')} ${i+1}</h3><button type="button" class="btn-red rgsm" data-rg="rmp" data-k="restrictions" data-i="${i}">${L('Remove','Quitar')}</button></div><div class="form">${inp(`restrictions.${i}.name`,L('Full name','Nombre completo'))}${inp(`restrictions.${i}.relationship`,L('Details (court order, description)','Detalles (orden judicial, descripción)'))}</div></section>`).join('')}
 <button type="button" data-rg="addp" data-k="restrictions">+ ${L('Add a pickup restriction','Agregar una restricción')}</button>
 <p class="mute">${L('If there is a court order, add a copy in the Documents step.','Si hay una orden judicial, agregue una copia en el paso de Documentos.')}</p>`)}

function vHealth(){return shell(`<h2 class="rgh">${L('Health and care','Salud y cuidado')}</h2>
 <p class="mute">${L('These answers fill in page 2 of the state form CFS 428. Leave a box empty if it does not apply. The doctor completes the health exam (CFS 600); parents never sign for the doctor.','Estas respuestas llenan la página 2 del formulario estatal CFS 428. Deje vacío lo que no aplique. El médico llena el examen de salud (CFS 600); los padres nunca firman por el médico.')}</p>
 ${R.children.map((c,i)=>{const p=`children.${i}.health`;return `<section class="panel rgcard"><h3>${esc(childName(c))}</h3>
 <h4>${L('Doctor to call if your child becomes ill or injured','Médico a llamar si el niño se enferma o se lastima')}</h4>
 <div class="form">${inp(p+'.docName',L('Doctor\'s name','Nombre del médico'),{req:1})}${inp(p+'.docPhone',L('Doctor\'s phone','Teléfono del médico'),{type:'phone',req:1})}${inp(p+'.docAddress',L('Doctor\'s address','Dirección del médico'))}${inp(p+'.hospital',L('Hospital or clinic','Hospital o clínica'))}</div>
 <h4>${L('If your child has any of these, please explain','Si su niño tiene algo de esto, por favor explique')}</h4>
 <div class="form">${inp(p+'.allergies',L('Allergies','Alergias'),{area:1})}${inp(p+'.diet',L('Dietary restrictions','Restricciones de dieta'),{area:1})}${inp(p+'.medical',L('Medical problems','Problemas médicos'),{area:1})}${inp(p+'.handicaps',L('Physical disabilities','Impedimentos físicos'),{area:1})}
 ${inp(p+'.playOut',L('Restrictions for play — outdoors','Restricciones para jugar — afuera'))}${inp(p+'.playIn',L('Restrictions for play — indoors','Restricciones para jugar — adentro'))}
 ${inp(p+'.likes',L('Food likes','Alimentos que le gustan'))}${inp(p+'.dislikes',L('Food dislikes','Alimentos que no le gustan'))}${inp(p+'.fears',L('Fears','Temores'))}${inp(p+'.names',L('Special names for things (potty, drinks…)','Nombres especiales para cosas (baño, bebidas…)'))}</div>
 <div class="form">${yn(p+'.nap',L('Does your child take a nap?','¿Su niño toma siesta?'))}${get(p+'.nap')==='yes'?`<div class="rgpair">${inp(p+'.napTime',L('Nap time','Hora de siesta'),{type:'time'})}${inp(p+'.napLength',L('How long','Cuánto tiempo'),{ph:L('e.g. 1 hour','p. ej. 1 hora')})}</div>`:'<span></span>'}
 ${yn(p+'.toilet',L('Is your child toilet trained?','¿Está entrenado/a para ir al baño?'),{extra:[['learning','Learning','Aprendiendo']]})}<span></span>
 ${yn(p+'.meds',L('Does your child take medicine regularly?','¿Toma medicamento regularmente?'))}${get(p+'.meds')==='yes'?inp(p+'.medsKind',L('What kind and directions','Qué clase y modo de empleo'),{area:1}):'<span></span>'}</div>
 <details class="rgmore" ${c.health.infant||c.health.powder||c.health.ointment?'open':''}><summary>${L('Infants and diapers','Bebés y pañales')}</summary><div class="form">${inp(p+'.infant',L('Feeding instructions','Instrucciones para alimentarlo'),{area:1,wide:1})}${inp(p+'.infantTime',L('Feeding times','Horas de comer'))}${inp(p+'.infantAmount',L('Amount','Cantidad'))}${inp(p+'.infantTemp',L('Temperature','Temperatura'))}<span></span>${inp(p+'.powder',L('Diaper powder','Talco para pañales'))}${inp(p+'.ointment',L('Diaper ointment','Pomada para pañales'))}</div></details>
 <div class="form">${inp(p+'.other',L('Anything else that will help us care for your child','Otra información que nos ayude a cuidar a su niño'),{area:1,wide:1,rows:3})}</div></section>`}).join('')}`)}

function vSchedule(){const s=SET;return shell(`<h2 class="rgh">${L('Schedule','Horario')}</h2>
 ${R.children.map((c,i)=>{const p=`children.${i}`;return `<section class="panel rgcard"><h3>${esc(childName(c))}</h3><div class="form">${inp(p+'.startDate',L('Requested first day','Primer día solicitado'),{type:'start',req:1})}
 ${inp(p+'.schedule.type',L('Care needed','Cuidado que necesita'),{options:[['full','Full time','Tiempo completo'],['part','Part time','Medio tiempo']]})}
 <div class="wide"><span class="rglab">${L('Days','Días')} <i class="rgstar">*</i></span><div class="rgdays">${days.map(d=>`<button type="button" data-day="${i}" data-v="${d[0]}" class="${c.schedule.days.includes(d[0])?'on':''}" aria-pressed="${c.schedule.days.includes(d[0])}">${L(d[1],d[2])}</button>`).join('')}</div></div>
 ${inp(p+'.schedule.dropoff',L('Usual drop-off time','Hora normal de llegada'),{type:'time',req:1})}${inp(p+'.schedule.pickup',L('Usual pick-up time','Hora normal de salida'),{type:'time',req:1})}</div></section>`}).join('')}
 <section class="panel rgcard"><h3>${L('How care will be paid','Cómo se pagará el cuidado')}</h3><div class="form">${inp('payer',L('Paid by','Pagado por'),{options:[['family','The family','La familia'],['ccap','CCAP (state assistance)','CCAP (asistencia estatal)']]})}${R.payer==='ccap'?inp('ccapCase',L('CCAP case number (if you have it)','Número de caso de CCAP (si lo tiene)')):'<span></span>'}</div>
 <p class="rgnote">${s.fees.registration.approved||s.fees.tuition.approved?feesHTML():L('The director will go over tuition and fees with you in person. They are not shown here yet.','La directora repasará con usted la colegiatura y las cuotas en persona. Todavía no se muestran aquí.')}</p></section>`)}
function feesHTML(){const f=SET.fees;const rows=[];const m=v=>v?'$'+v:'';
 if(f.registration.approved&&f.registration.amount)rows.push([L('Registration fee','Cuota de inscripción'),m(f.registration.amount)]);
 if(f.annual.approved&&f.annual.amount)rows.push([L('Annual registration fee','Cuota anual'),m(f.annual.amount)+(f.annual.due?' · '+f.annual.due:'')]);
 if(f.deposit.approved&&f.deposit.amount)rows.push([L('Security deposit','Depósito'),m(f.deposit.amount)]);
 if(f.specialEvent.approved&&f.specialEvent.amount)rows.push([L('Special-event fee','Cuota de eventos especiales'),m(f.specialEvent.amount)]);
 if(f.tuition.approved&&f.tuition.note)rows.push([L('Tuition','Colegiatura'),f.tuition.note]);
 return rows.length?`<table class="rgtable"><tbody>${rows.map(r=>`<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>`:''}

/* policies and permissions: each document read first, each signature separate */
function sigList(c,key){return c.sigs[key]||[]}
function docCard(c,i,d){const sigs=sigList(c,d.key);const ans=c.answers[d.key];
 if(d.kind!=='pending'&&!hasTpl(d))return `<div class="rgdoc pending"><div><b>${esc(T(d.title))}</b><span class="mute">${L('The daycare has not added this document yet. Nothing to do now.','La guardería todavía no ha agregado este documento. No tiene que hacer nada ahora.')}</span></div><span class="rgpill wait">${L('Later','Después')}</span></div>`;
 if(d.kind==='pending')return `<div class="rgdoc pending"><div><b>${esc(T(d.title))}</b><span class="mute">${d.pending==='approval'?L('Not ready yet — the director is confirming the fees. You will sign it later.','Todavía no está listo — la directora está confirmando las cuotas. Lo firmará después.'):L('The daycare will give you this document. Nothing to do now.','La guardería le dará este documento. No tiene que hacer nada ahora.')}</span></div><span class="rgpill wait">${L('Later','Después')}</span></div>`;
 if(d.pickup&&!R.pickups.length)return `<div class="rgdoc"><div><b>${esc(T(d.title))}</b><span class="mute">${L('No extra pickup people listed, so there is nothing to sign.','No anotó otras personas para recoger, así que no hay nada que firmar.')}</span></div><span class="rgpill na">${L('Not needed','No necesario')}</span></div>`;
 const choose=d.optional?`<div class="rgseg" role="group" aria-label="${esc(T(d.title))}">${[['yes','Yes, I give permission','Sí, doy permiso'],['no','No','No']].map(o=>`<button type="button" class="${ans===o[0]?'on':''}" data-ans="${i}|${d.key}" data-v="${o[0]}" aria-pressed="${ans===o[0]}">${esc(L(o[1],o[2]))}</button>`).join('')}</div>`:'';
 const prods=d.products&&ans==='yes'?`<div class="rgprods">${[['sunscreen','Sunscreen (cream only)','Protector solar (solo crema)'],['ointment','Diapering ointment','Pomada para pañales'],['repellent','Mosquito repellent','Repelente de mosquitos'],['other','Other supplies','Otros productos']].map(o=>`<label class="rgcheck"><input type="checkbox" data-prod="${i}|${o[0]}" ${c.products[o[0]]?'checked':''}> ${esc(L(o[1],o[2]))}</label>`).join('')}${c.products.other?inp(`children.${i}.products.otherText`,L('Which other products?','¿Qué otros productos?')):''}</div>`:'';
 const canSign=!d.optional||ans==='yes';
 const who=sigs.map(s=>`<span class="rgsigned"><img alt="" src="${s.png}"><span>${esc(s.name)}<br><small>${esc(new Date(s.at).toLocaleString())}</small></span><button type="button" class="rgsm" data-unsign="${i}|${d.key}|${s.id}" aria-label="${L('Remove this signature','Quitar esta firma')}">✕</button></span>`).join('');
 const more=canSign&&sigs.length<(d.max||1);
 return `<div class="rgdoc ${sigs.length&&(!d.optional||ans==='yes')?'ok':''}"><div class="rgdocm"><b>${esc(T(d.title))}</b><span class="mute">${esc(d.version||'')}${d.optional?' · '+L('Optional — you choose','Opcional — usted decide'):d.required?' · '+L('Required','Obligatorio'):''}</span>
  <div class="row"><button type="button" data-read="${d.key}" data-rc="${i}">${d.read?L('Read the summary','Leer el resumen'):L('Read the document','Leer el documento')}</button>${more?`<button type="button" class="btn-blue" data-sign="${i}|${d.key}">${sigs.length?L('Add second parent\'s signature','Agregar firma del otro padre'):L('Sign','Firmar')}</button>`:''}</div>${choose}${prods}</div>
  <div class="rgsigs">${who||(canSign?`<span class="rgpill">${L('Not signed yet','Sin firmar')}</span>`:ans==='no'?`<span class="rgpill na">${L('Permission not given','Permiso no dado')}</span>`:`<span class="rgpill">${L('Choose yes or no','Elija sí o no')}</span>`)}</div></div>`}
function vPolicies(){return shell(`<h2 class="rgh">${L('Policies and permissions','Políticas y permisos')}</h2>
 <p class="mute">${L('Read each document, then sign it. Every permission is separate, and none is chosen for you. Each child gets their own signed copy.','Lea cada documento y luego fírmelo. Cada permiso es aparte y ninguno está marcado por usted. Cada niño recibe su propia copia firmada.')}</p>
 ${R.children.map((c,i)=>`<section class="panel rgcard"><h3>${esc(childName(c))}</h3>
 <h4>${L('Policies to acknowledge','Políticas para firmar')}</h4>${DOCS.filter(d=>['form','receipt','policy'].includes(d.kind)).map(d=>docCard(c,i,d)).join('')}
 <h4>${L('Daycare permissions','Permisos de la guardería')}</h4>${DOCS.filter(d=>d.kind==='consent').map(d=>docCard(c,i,d)).join('')}
 <h4>${L('State consents (CFS 593)','Consentimientos estatales (CFS 593)')}</h4>${DOCS.filter(d=>d.kind==='c593').map(d=>docCard(c,i,d)).join('')}
 ${extraDocs().length?`<h4>${L('Other daycare documents','Otros documentos de la guardería')}</h4>${extraDocs().map(d=>docCard(c,i,d)).join('')}`:''}
 <h4>${L('Coming later','Vendrá después')}</h4>${DOCS.filter(d=>d.kind==='pending').map(d=>docCard(c,i,d)).join('')}</section>`).join('')}`)}

function vDocuments(){return shell(`<h2 class="rgh">${L('Documents','Documentos')}</h2>
 <p class="mute">${L('Upload a PDF or take a clear photo of each page. You can also bring paper copies to the director.','Suba un PDF o tome una foto clara de cada página. También puede traer copias en papel a la directora.')}</p>
 <p class="row"><a class="rgprint" href="forms/cfs600-en.pdf" target="_blank" rel="noopener">${L('Print a blank health exam form (CFS 600) for the doctor','Imprimir un examen de salud en blanco (CFS 600) para el médico')}</a></p>
 ${R.children.map((c,i)=>`<section class="panel rgcard"><h3>${esc(childName(c))}</h3>${UPLOADS.map(u=>{const got=c.uploads[u.key]||[];return `<div class="rgdoc ${got.length?'ok':''}"><div class="rgdocm"><b>${esc(T(u.title))}</b><span class="mute">${u.need==='optional'?L('Optional','Opcional'):u.need==='required30'?L('Required — can follow within 30 days','Obligatorio — puede entregarse dentro de 30 días'):L('Required','Obligatorio')}${u.help?' · '+esc(T(u.help)):''}</span>
 <div class="row"><label class="filebtn rgup">${L('Upload a file','Subir un archivo')}<input type="file" hidden accept="application/pdf,image/*" data-up="${i}|${u.key}"></label><label class="filebtn rgup">${L('Take a photo','Tomar una foto')}<input type="file" hidden accept="image/*" capture="environment" data-up="${i}|${u.key}"></label></div></div>
 <div class="rgsigs">${got.length?got.map(g=>`<span class="rgfile"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>${esc(g.name)} <small>${WK.fmtSize(g.size)}</small><button type="button" class="rgsm" data-rmup="${i}|${u.key}|${g.id}" aria-label="${L('Remove','Quitar')}">✕</button></span>`).join(''):`<span class="rgpill ${u.need==='optional'?'na':''}">${u.need==='optional'?L('Not added','No agregado'):L('Missing','Falta')}</span>`}</div></div>`}).join('')}</section>`).join('')}`)}

function vReview(){const need=needsFor(R);const byStep={};need.forEach(n=>(byStep[n.step]=byStep[n.step]||[]).push(n.txt));
 const sec=(n,title,body)=>`<section class="panel rgcard"><div class="rgcardh"><h3>${esc(title)}</h3><button type="button" class="rgsm" data-go="${n}">${L('Edit','Editar')}</button></div>${body}${byStep[n]?`<ul class="rgmiss">${byStep[n].map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}</section>`;
 const kv=rows=>`<table class="rgtable"><tbody>${rows.filter(r=>r[1]).map(r=>`<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>`;
 return shell(`<h2 class="rgh">${L('Review and send','Revisar y enviar')}</h2>
 ${need.length?`<div class="banner"><span>${need.length} ${need.length===1?L('thing is still missing. You can send now and finish it with the director, or go back and fill it in.','cosa aún falta. Puede enviar ahora y terminarla con la directora, o regresar y llenarla.'):L('things are still missing. You can send now and finish them with the director, or go back and fill them in.','cosas aún faltan. Puede enviar ahora y terminarlas con la directora, o regresar y llenarlas.')}</span></div>`:`<div class="rgok">${L('Everything needed is filled in.','Todo lo necesario está lleno.')}</div>`}
 ${sec(1,L('Children','Niños'),R.children.map(c=>kv([[L('Name','Nombre'),[c.first,c.middle,c.last].filter(Boolean).join(' ')],[L('Birth date','Nacimiento'),fmtDate(c.dob)],[L('Sex','Sexo'),c.sex]])).join('')+kv([[L('Address','Dirección'),addr(R.family)]]))}
 ${sec(2,L('Parents and guardians','Padres y tutores'),R.guardians.map(g=>kv([[L('Name','Nombre'),gName(g)],[L('Relationship','Parentesco'),relLabel(g.relationship)],[L('Phone','Teléfono'),[g.cell,g.home].filter(Boolean).join(' · ')],[L('Email','Correo'),g.email],[L('Work','Trabajo'),[g.employer,g.workHours].filter(Boolean).join(' · ')]])).join(''))}
 ${sec(3,L('Contacts and pickup','Contactos y recogida'),kv([[L('Emergency','Emergencia'),R.emergency.filter(p=>p.name).map(p=>p.name+' ('+p.phone+')').join(', ')],[L('May pick up','Pueden recoger'),R.pickups.filter(p=>p.name).map(p=>p.name).join(', ')||L('Parents only','Solo los padres')],[L('Not allowed','No autorizado'),R.restrictions.filter(p=>p.name).map(p=>p.name).join(', ')]]))}
 ${sec(4,L('Health','Salud'),R.children.map(c=>kv([[childName(c),[c.health.docName,c.health.docPhone].filter(Boolean).join(' · ')],[L('Allergies','Alergias'),c.health.allergies],[L('Medicine','Medicamento'),c.health.meds==='yes'?c.health.medsKind:'']])).join(''))}
 ${sec(5,L('Schedule','Horario'),R.children.map(c=>kv([[childName(c),fmtDate(c.startDate)+' · '+c.schedule.days.map(d=>L(days.find(x=>x[0]===d)[1],days.find(x=>x[0]===d)[2])).join(' ')+' · '+time12(c.schedule.dropoff)+'–'+time12(c.schedule.pickup)]])).join(''))}
 ${sec(6,L('Signatures','Firmas'),R.children.map(c=>`<p><b>${esc(childName(c))}:</b> ${Object.values(c.sigs).reduce((s,a)=>s+a.length,0)} ${L('signatures','firmas')}</p>`).join(''))}
 ${sec(7,L('Documents','Documentos'),R.children.map(c=>`<p><b>${esc(childName(c))}:</b> ${Object.values(c.uploads).reduce((s,a)=>s+a.length,0)} ${L('files','archivos')}</p>`).join(''))}
 <section class="panel rgcard rgconfirm"><h3>${L('Confirm and send','Confirmar y enviar')}</h3>
 ${hasErrors(R)?`<p class="rgerr">${L('Some answers have a mistake (shown in red above). Please fix them before sending.','Algunas respuestas tienen un error (en rojo arriba). Corríjalas antes de enviar.')}</p>`:''}
 <label class="rgcheck"><input type="checkbox" id="rgtrue"> ${L('The information I gave is true and complete as far as I know.','La información que di es verdadera y completa según mi conocimiento.')}</label>
 <label>${L('Your full name','Su nombre completo')}<select id="rgwho">${R.guardians.map(g=>`<option value="${g.id}">${esc(gName(g)||'—')}</option>`).join('')}</select></label>
 <button type="button" class="btn-go rgstart" data-rg="submit" ${hasErrors(R)?'disabled':''}>${L('Send registration','Enviar inscripción')}</button></section>`)}

function vDone(){return shell(`<div class="rghero"><div class="rgart" aria-hidden="true">${art()}</div><h1>${L('Thank you!','¡Gracias!')}</h1>
 <p>${L('Your registration was sent to the director on this tablet.','Su inscripción se envió a la directora en esta tableta.')}</p>
 ${R.missingAtSubmit?`<p class="mute">${R.missingAtSubmit} ${L('items are still missing. The director will help you finish them.','cosas aún faltan. La directora le ayudará a terminarlas.')}</p>`:''}
 <p><b>${L('Please hand the tablet back to the director.','Por favor devuelva la tableta a la directora.')}</b></p></div>`,{nav:false})}
function vLater(){return shell(`<div class="rghero"><h1>${L('Saved','Guardado')}</h1><p>${L('Your answers are saved on this tablet. To continue another day, the director will open your registration after checking it is you.','Sus respuestas están guardadas en esta tableta. Para continuar otro día, la directora abrirá su inscripción después de confirmar que es usted.')}</p>
 <p class="rgcode">${L('Your family code','Su código familiar')}: <b>${esc(shownCode)}</b></p><p class="mute">${L('Write this code down now; it is shown only once and works for 30 days. Without it, the director can reopen your registration after checking your photo ID.','Anote este código ahora; se muestra una sola vez y sirve por 30 días. Sin él, la directora puede abrir su inscripción después de revisar su identificación con foto.')}</p>
 <p><b>${L('Please hand the tablet back to the director.','Por favor devuelva la tableta a la directora.')}</b></p><button type="button" data-go="${R.lastStep||1}">${L('Keep going instead','Mejor seguir')}</button></div>`,{nav:false})}

function regView(){if(!R)return shell(`<div class="empty"><h3>${L('Opening…','Abriendo…')}</h3></div>`,{nav:false});
 const s=R.step;return [vWelcome,vChild,vGuardians,vContacts,vHealth,vSchedule,vPolicies,vDocuments,vReview][s]?.()||(s===9?vDone():vLater())}

/* ---------------- signature sheet ---------------- */
let SIG=null;
function signSheet(i,key){const c=R.children[i],d=docByKey(key);const already=sigList(c,key).map(s=>s.guardianId);
 const gs=R.guardians.filter(g=>!already.includes(g.id));if(!gs.length){WK.toast(L('Everyone listed has signed this one.','Todos los anotados ya firmaron este.'));return}
 SIG={i,key,method:'draw',drawn:false};
 WK.modal(`<div data-noi18n class="rgsheet"><h3>${esc(T(d.title))}</h3><p class="mute">${esc(childName(c))} · ${esc(d.version||'')}</p>
 <blockquote class="rgstmt">${esc(T(d.statement))}</blockquote>
 <label>${L('Who is signing?','¿Quién firma?')}<select id="sgwho">${gs.map(g=>`<option value="${g.id}">${esc(gName(g)||'—')} · ${esc(relLabel(g.relationship))}</option>`).join('')}</select></label>
 ${SET.allowTyped?`<div class="rgseg" role="group"><button type="button" class="on" data-sm="draw">${L('Draw with finger or mouse','Dibujar con el dedo o el ratón')}</button><button type="button" data-sm="type">${L('Type my name','Escribir mi nombre')}</button></div>`:''}
 <div id="sgdraw"><canvas id="sgpad" width="900" height="220" aria-label="${L('Signature area','Área para firmar')}"></canvas><button type="button" class="rgsm" data-sm="clear">${L('Clear','Borrar')}</button></div>
 <div id="sgtype" hidden><input id="sgtyped" placeholder="${L('Type your full name','Escriba su nombre completo')}" autocomplete="name"><div class="rgtyped" id="sgprev"></div></div>
 <label class="rgcheck"><input type="checkbox" id="sgagree"> ${L('I have read this document and I agree to it. I understand this electronic signature is my signature for this document only.','He leído este documento y estoy de acuerdo. Entiendo que esta firma electrónica es mi firma solo para este documento.')}</label>
 <p class="rgerr" id="sgerr" role="alert"></p>
 <div class="row"><button type="button" data-act="close">${L('Cancel','Cancelar')}</button><button type="button" class="btn-go" data-sm="save">${L('Save signature','Guardar firma')}</button></div></div>`);
 const sh=$('#modal .sheet');if(sh)sh.classList.add('hwide');setTimeout(padInit,0)}
function padInit(){const cv=$('#sgpad');if(!cv)return;const x=cv.getContext('2d');x.lineWidth=5;x.lineCap='round';x.lineJoin='round';x.strokeStyle='#14205a';let on=false,lp=null;
 const pt=e=>{const b=cv.getBoundingClientRect();return[(e.clientX-b.left)*cv.width/b.width,(e.clientY-b.top)*cv.height/b.height]};
 cv.onpointerdown=e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);on=true;lp=pt(e)};
 cv.onpointermove=e=>{if(!on)return;const p=pt(e);x.beginPath();x.moveTo(lp[0],lp[1]);x.lineTo(p[0],p[1]);x.stroke();lp=p;SIG.drawn=true};
 cv.onpointerup=cv.onpointercancel=()=>{on=false}}
function trimmedPng(cv){const x=cv.getContext('2d');const {width:w,height:h}=cv;const d=x.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=0,y1=0;
 for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){if(d[(y*w+xx)*4+3]>10){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(y<y0)y0=y;if(y>y1)y1=y}}
 if(x1<=x0)return null;const pad=8;x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(w,x1+pad);y1=Math.min(h,y1+pad);
 const o=document.createElement('canvas');o.width=x1-x0;o.height=y1-y0;o.getContext('2d').drawImage(cv,x0,y0,o.width,o.height,0,0,o.width,o.height);return o.toDataURL('image/png')}
function typedPng(name){const cv=document.createElement('canvas');cv.width=900;cv.height=200;const x=cv.getContext('2d');x.fillStyle='#14205a';x.font='italic 96px "Snell Roundhand","Segoe Script","Brush Script MT","Apple Chancery",cursive';x.textBaseline='middle';x.fillText(name,20,100);return trimmedPng(cv)}
/* what the parent actually saw when signing: the filled-in values for this exact form and language */
const SIGNTIME=/^(today|date\d|sig\d|sign\.|check\.yes)/;
async function contentRecord(r,c,fid,lang){if(!fid||!window.WKTpl)return null;const tv=await WKTpl.get(fid);if(!tv)return null;
 /* the facts on the form, without anything that signatures add (dates, signer names), so later signatures on other sections do not count as a change */
 const all=valuesFor(r,Object.assign({},c,{sigs:{}}),fid,lang);
 const used=new Set([...(tv.form.overlay||[]).map(e=>e.k),...Object.keys(tv.form.acro||{})]);const vals={};for(const k of Object.keys(all).sort())if(used.has(k)&&!SIGNTIME.test(k)&&(typeof all[k]==='string'||typeof all[k]==='number')&&all[k]!=='')vals[k]=String(all[k]);
 if(/^cfs593/.test(fid))vals['_pickups']=pickFor(r,c).map(p=>[p.name,p.phone,p.address].join('|')).join(';');if(needsStamp(fid,tv.form))vals['_identity']=identityLine(c,lang);const json=JSON.stringify(vals);const vh=await WK.crypto.sha(new TextEncoder().encode(json));
 let ch='';try{ch=await WK.crypto.sha(await completedBytes(r,Object.assign({},c,{sigs:{}}),fid,lang,tv,{}))}catch(e){}
 return{values:vals,valuesHash:vh,completedSha256:ch,templateSha256:tv.version.sha256||'',templateVersionId:tv.version.id}}
async function saveSig(){const err=$('#sgerr');const c=R.children[SIG.i],d=docByKey(SIG.key);const g=R.guardians.find(x=>x.id===$('#sgwho').value);
 if(!$('#sgagree').checked){err.textContent=L('Check the box to agree first.','Primero marque la casilla para aceptar.');return}
 let png=null,typed='';if(SIG.method==='type'){typed=$('#sgtyped').value.trim();if(typed.length<3){err.textContent=L('Type your full name.','Escriba su nombre completo.');return}png=typedPng(typed)}else{if(!SIG.drawn){err.textContent=L('Please sign in the box.','Por favor firme en el recuadro.');return}png=trimmedPng($('#sgpad'))}
 if(!png){err.textContent=L('Please sign in the box.','Por favor firme en el recuadro.');return}
 const M=await map();let fid=d.form?(d.form[WK.lang()]||d.form.en):null;if(fid&&window.WKTpl&&!WKTpl.available(fid))fid=d.form.en;const tv=fid&&window.WKTpl?await WKTpl.get(fid):null;
 const sig={id:uid('s'),key:d.key,childId:c.id,guardianId:g.id,name:gName(g),relationship:g.relationship,method:SIG.method==='type'?'typed':'drawn',typed,png,
  at:new Date().toISOString(),local:new Date().toString(),tz:Intl.DateTimeFormat().resolvedOptions().timeZone,docId:fid,docTitle:T(d.title),docVersion:tv&&tv.version.source!=='bundled'?(tv.version.label||d.version):d.version,docSha256:tv&&tv.version.sha256?tv.version.sha256:(fid&&M.meta[fid]?M.meta[fid].sha256:''),docVersionId:tv?tv.version.id:'',answer:c.answers[d.key]||'',
  statement:T(d.statement),agreed:true,lang:WK.lang(),device:navigator.userAgent.slice(0,140),regId:R.id};
 try{const cr=await contentRecord(R,c,fid,WK.lang());if(cr)Object.assign(sig,{shownValues:cr.values,valuesHash:cr.valuesHash,completedSha256:cr.completedSha256,templateSha256:cr.templateSha256||sig.docSha256,role:'parent'})}catch(e){}
 (c.sigs[d.key]=c.sigs[d.key]||[]).push(sig);R.history.push({at:Date.now(),what:'signed',doc:d.key,child:c.id,by:g.id});touch();WK.modal('');WK.render()}

/* ---------------- reading the original documents (bundled; nothing is sent anywhere) ---------------- */
async function readDoc(key,ci){const d=docByKey(key);let id=(d.read||d.form)[WK.lang()]||(d.read||d.form).en;if(!d.read&&window.WKTpl&&!WKTpl.available(id))id=d.form.en;
 const child=!d.read&&R&&ci!=null&&ci!==''?R.children[+ci]:null;
 WK.modal(`<div data-noi18n><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">${esc(T(d.title))}</h3><button type="button" data-act="close">${L('Close','Cerrar')}</button></div><p class="mute">${esc(d.version||'')}</p><div id="rgpages" class="rgpages"><p class="mute">${L('Loading…','Cargando…')}</p></div></div>`);
 const sh=$('#modal .sheet');if(sh)sh.classList.add('docwide');
 try{await WK.lib('vendor/pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.min.js';
  let bytes;if(d.read)bytes=await (await fetch('forms/'+id+'.pdf')).arrayBuffer();else{const src=await WKTpl.get(id);bytes=child?await completedBytes(R,Object.assign({},child,{sigs:{}}),id,WK.lang(),src,{}):src.bytes}
  if(child){const note=document.createElement('p');note.className='mute';note.textContent=L('This is the form as it will be kept, filled with what you entered for '+(child.first||'')+'.','Este es el formulario tal como se guardará, con lo que usted escribió para '+(child.first||'')+'.');$('#rgpages').before(note)}const pdf=await pdfjsLib.getDocument({data:new Uint8Array(bytes)}).promise;const box=$('#rgpages');box.innerHTML='';
  for(let p=1;p<=pdf.numPages;p++){const pg=await pdf.getPage(p);const vp=pg.getViewport({scale:1.5});const cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;box.appendChild(cv);await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise}}
 catch(e){const box=$('#rgpages');if(box)box.innerHTML=`<p>${L('This document could not be shown. Ask the director for a paper copy.','No se pudo mostrar este documento. Pida una copia en papel a la directora.')}</p>`}}

/* ---------------- uploads (Phase 5 document storage, linked to the reserved child ID) ---------------- */
async function upload(i,key,file){const c=R.children[i],u=UPLOADS.find(x=>x.key===key);if(!file)return;
 try{const m=await WK.vault.vSave(file,{childId:c.id,category:u.cat,note:'registration:'+R.id+':'+key});
  (c.uploads[key]=c.uploads[key]||[]).push({id:m.id,name:m.name,size:m.size,sha256:m.sha256,at:Date.now()});R.history.push({at:Date.now(),what:'uploaded',doc:key,child:c.id});touch();WK.render();WK.toast(L('Saved.','Guardado.'))}
 catch(e){WK.toast(L(WK.vault.VERR[e.message]||'That did not work.',({emptyfile:'Ese archivo está vacío.',toobig:'Ese archivo pesa más de 50 MB.',badtype:'Use un PDF o una foto.',full:'La tableta no tiene espacio. No se guardó nada. Avise a la directora.',savefail:'No se guardó. Intente de nuevo.'})[e.message]||'Eso no funcionó.'))}}

/* ---------------- submit: pending enrollment, reserved child IDs, duplicate check ---------------- */
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
async function duplicates(r){const out=[];const others=(await allRegs()).filter(x=>x.id!==r.id&&!['archived','not_started'].includes(x.status));const seen={};
 for(const c of r.children){const k=norm(c.first)+'|'+norm(c.last)+'|'+c.dob;
  if(seen[k])out.push({child:c.id,kind:'family',ref:seen[k]});seen[k]=c.id;
  for(const kd of WK.S.kids){if(norm(kd.first)===norm(c.first)&&norm(kd.last)===norm(c.last)&&(!kd.dob||!c.dob||kd.dob===c.dob))out.push({child:c.id,kind:'roster',ref:kd.id,label:WK.full(kd)})}
  for(const o of others)for(const oc of o.children)if(norm(oc.first)+'|'+norm(oc.last)+'|'+oc.dob===k)out.push({child:c.id,kind:'registration',ref:o.id,label:childName(oc)+' · '+(o.enrollmentId||o.ref||'draft')})}
 return out}
async function submit(){if(hasErrors(R))return;if(!$('#rgtrue')||!$('#rgtrue').checked){WK.toast(L('Please check the box to confirm.','Por favor marque la casilla para confirmar.'));return}
 if(R.recovery&&!R.recovery.revoked){R.recovery.revoked=Date.now();R.recovery.revokedWhy='submitted'}
 if(R.status==='submitted'||R.enrollmentId){R.step=9;WK.render();return}       // never twice
 const d=new Date(),p=n=>String(n).padStart(2,'0');
 R.enrollmentId='ENR-'+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'-'+(R.ref||'X');
 R.confirm={by:$('#rgwho').value,at:d.toISOString(),text:L('The information I gave is true and complete as far as I know.','La información que di es verdadera y completa según mi conocimiento.')};
 R.dups=await duplicates(R);R.missingAtSubmit=needsFor(R).length;R.status='submitted';R.submittedAt=Date.now();R.seen=false;R.step=9;
 R.history.push({at:Date.now(),what:'submitted',missing:R.missingAtSubmit,dups:R.dups.length});
 await flush();WK.render()}

/* ---------------- admin: registrations list, detail, checklist, PDFs, child file ---------------- */
const codeState=r=>{const c=r.recovery;const b=`<button class="rgsm" data-rg="newcode" data-id="${r.id}">New family code</button>`;if(!c)return 'No family code '+b;if(c.revoked)return 'Family code revoked '+b;if(c.fails>=5)return 'Family code locked '+b;if(Date.now()>c.expires)return 'Family code expired '+b;return 'Family code active until '+new Date(c.expires).toLocaleDateString()+` <button class="rgsm" data-rg="revokecode" data-id="${r.id}">Revoke</button>`};
const STATUS={review:['Submitted — review each child','#e6ecff','Enviada — revise a cada niño'],not_started:['Not started','#e9eef7'],in_progress:['In progress','#fff1c2'],missing:['Missing information','#ffd9cf'],ready:['Ready for review','#d8f3e3'],approved:['Approved','#cfe3ff'],active:['Active','#c7f0d2'],archived:['Archived','#eee']};
function statusOf(r){if(r.status==='submitted')return window.WK8&&WK8.requirements?'review':(checklistAll(r).some(x=>x.blocking)?'missing':'ready');return r.status}
const badge=r=>{const s=STATUS[statusOf(r)]||['?','#eee'];return `<span class="rgbadge" style="background:${s[1]}">${esc(s[2]?L(s[0],s[2]):s[0])}</span>`};
const examExpiry=d=>{if(!d)return '';const x=new Date(d+'T12:00');x.setFullYear(x.getFullYear()+2);return x.toISOString().slice(0,10)};
const daysUntil=d=>Math.round((new Date(d+'T12:00')-new Date(WK.todayKey()+'T12:00'))/864e5);
/* the child-file checklist, item for item as on the daycare's paper checklist */
function checklist(r,c){const sig=k=>(c.sigs[k]||[]).length>0;const up=k=>(c.uploads[k]||[]);const ver=c.verify||{};
 const age=c.dob?(Date.now()-new Date(c.dob+'T12:00'))/(365.25*864e5):null;
 const exam=ver.examDate,exp=examExpiry(exam),left=exp?daysUntil(exp):null;
 const examTooOld=exam&&c.startDate?(new Date(c.startDate)-new Date(exam))/864e5>183:false;
 const birthDue=c.startDate?(()=>{const x=new Date(c.startDate+'T12:00');x.setDate(x.getDate()+30);return x.toISOString().slice(0,10)})():'';
 const it=(n,label,state,note,blocking=true)=>({n,label,state,note,blocking:blocking&&state!=='done'&&state!=='na'});
 return [
  it(1,'Application/Record of Child Information (CFS 428)',sig('cfs428')&&c.first&&c.dob&&c.health.docName?'done':'missing',sig('cfs428')?'Signed by parent':'Parent signature or required answers missing'),
  it(2,'Consent Agreement forms (CFS 593)',sig('c593.emergency')&&(!r.pickups.length||sig('c593.pickup'))?'done':'missing',['emergency','rxMed','otcMed','pickup','trips','swimming'].map(k=>k+': '+(sig('c593.'+k)?'signed':(c.answers['c593.'+k]==='no'?'declined':'—'))).join(' · ')),
  it(3,'Physical valid for two years (CFS 600)',up('health').length&&ver.health&&exam&&!examTooOld&&left>=0?'done':up('health').length?'review':'missing',exam?('Exam '+fmtDate(exam)+' · good until '+fmtDate(exp)+(left!=null?' ('+left+' days)':'')+(examTooOld?' · more than 6 months before the start date':'')):up('health').length?'Uploaded — director must check it and enter the exam date':'Not uploaded'),
  it(4,'Physical has TB test (if required by the doctor), lead screening (ages 6 months–6 years) and health professional signature',ver.healthDetails?'done':up('health').length?'review':'missing',age!=null&&age>=0.5&&age<=6?'Lead screening or risk assessment applies at this age':'Lead item not required at this age'),
  it(5,'Licensing standards receipt signed (CFS 581 for CFS 1050-51)',sig('cfs581')?'done':'missing',''),
  it(6,'Birth certificate',up('birth').length&&ver.birth?'done':up('birth').length?'review':'missing',(up('birth').length?'Copy uploaded':'Not provided')+(birthDue?' · due by '+fmtDate(birthDue):'')+(ver.originalReturned?' · original returned':'')),
  it(7,'Birth certificate 30-day notice signed','waiting','Template not supplied yet (missing paperwork)',true),
  it(8,'Medical Emergency Plan signed',sig('medical')?'done':'missing',''),
  it(9,'Discipline Policy signed',sig('discipline')?'done':'missing',''),
  it(10,'Late Pick-up Policy signed',sig('late')?'done':'missing',''),
  it(11,'Parent Contract signed','pending','Waiting for fee confirmation; not shown to parents yet',true),
  it(12,'Transportation Consent/Agreement','waiting','Template not supplied yet (CFS 593 trips section: '+(sig('c593.trips')?'signed':'not signed')+')',true)]}
function checklistAll(r){return r.children.flatMap(c=>checklist(r,c))}
const ST_LABEL={done:'Done',missing:'Missing',review:'Needs your check',waiting:'Waiting on paperwork',pending:'Waiting on approval',na:'Not applicable'};

async function vEnrollments(){const regs=(await allRegs()).sort((a,b)=>b.updated-a.updated);const groups={};
 for(const r of regs)(groups[statusOf(r)]=groups[statusOf(r)]||[]).push(r);
 const order=['review','ready','missing','in_progress','not_started','approved','active','archived'];
 return `<div class="head"><h2>Registrations</h2><div class="row"><button class="btn-go" data-rg="newfam">Register New Family</button><a href="#enrollsettings"><button>Enrollment settings</button></a><a href="#doclibrary"><button>Paperwork library</button></a></div></div>
 <p class="mute">Registrations are kept on this tablet only. Online registration links are switched off.</p>
 ${regs.length?order.filter(k=>groups[k]).map(k=>`<div class="panel" style="margin-bottom:14px"><h3>${esc(STATUS[k][2]?L(STATUS[k][0],STATUS[k][2]):STATUS[k][0])} <span class="mute">(${groups[k].length})</span></h3>
 <table class="stack rgtbl"><thead><tr><th>Family</th><th>Children</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>${groups[k].map(r=>`<tr><td><b>${esc(r.guardians.map(gName).filter(Boolean).join(', ')||'(no name yet)')}</b><br><small class="mute">${esc(r.enrollmentId||'Draft '+(r.ref||''))}</small></td><td>${esc(r.children.map(childName).join(', '))}</td><td>${badge(r)}${r.dups&&r.dups.length&&!r.dupsResolved?' <span class="rgbadge" style="background:#ffd9cf">Possible duplicate</span>':''}${r.seen===false?' <span class="rgbadge" style="background:#ffc533">New</span>':''}</td><td>${esc(new Date(r.updated).toLocaleString())}</td><td><a href="#enroll-${r.id}"><button>Open</button></a></td></tr>`).join('')}</tbody></table></div>`).join(''):'<div class="empty"><h3>No registrations yet</h3><p class="mute">Tap Register New Family to start one on this tablet.</p></div>'}`}

async function vEnroll(id){const r=await getReg(id);if(!r)return '<div class="empty"><h3>Registration not found</h3></div>';
 if(r.seen===false){r.seen=true;await putReg(r)}
 const st=statusOf(r);const blockers=checklistAll(r).filter(x=>x.blocking).length;
 /* Phase 9: the same requirement list the approval screen uses */
 let p9=null;if(window.WK8&&WK8.requirements&&window.WKTpl){try{await WKTpl.ready;const kids=await WKTpl.allChildren();p9={};for(const c of r.children){const ch=kids.find(x=>x.id===c.id);p9[c.id]=WK8.requirements(r,c,ch&&ch.eval)}}catch(e){p9=null}}
 const oldTable=c=>`<table class="stack rgcl"><thead><tr><th>#</th><th>Checklist item</th><th>Status</th><th>Details</th></tr></thead><tbody>${checklist(r,c).map(x=>`<tr class="cl-${x.state}"><td>${x.n}</td><td>${esc(x.label)}</td><td><span class="rgbadge cl-${x.state}">${ST_LABEL[x.state]}</span></td><td><small>${esc(x.note||'')}</small></td></tr>`).join('')}</tbody></table>`;
 const p9Table=q=>`<table class="stack"><thead><tr><th>${L('Paperwork','Papeles')}</th><th>${L('Type of requirement','Tipo de requisito')}</th><th>${L('Status','Estado')}</th></tr></thead><tbody>${q.map(o=>{const c0=WK8.RCLS[o.cls];const state=o.ok?(o.applies===false?L('Does not apply','No aplica'):L('Done','Listo')):o.excepted?L('Exception','Excepción'):o.cls==='deadline'?L('Due','Vence')+' '+fmtDate(o.due):L('Open','Pendiente');
  return `<tr class="cl-${o.ok||o.excepted?'done':'missing'}"><td>${esc(o.label)}</td><td><span class="rgbadge" style="background:${c0[2]}">${esc(L(c0[0],c0[1]))}</span></td><td>${esc(state)}</td></tr>`}).join('')}</tbody></table>`;
 return `<div class="head"><div><h2>${esc(r.guardians.map(gName).filter(Boolean).join(' & ')||'New family')}</h2><p class="mute">${esc(r.enrollmentId||'Not sent yet')} · ${codeState(r)} · ${badge(r)}</p></div>
 <div class="row"><a href="#enrollments"><button>← All registrations</button></a>${['in_progress','not_started','submitted'].includes(r.status)?`<button data-rg="resume" data-id="${r.id}">Continue with the family…</button>`:''}</div></div>
 ${r.dups&&r.dups.length&&!r.dupsResolved?`<div class="banner"><span><b>Possible duplicate.</b> ${esc(r.dups.map(d=>d.kind==='roster'?'Already in the class: '+d.label:d.kind==='registration'?'Also in another registration: '+d.label:'Listed twice in this family').join(' · '))}. Nothing was copied or merged.</span><button data-rg="dupok" data-id="${r.id}">These are different children</button></div>`:''}
 ${r.children.map((c,ci)=>`<div class="panel" style="margin-bottom:16px"><div class="head" style="margin:0"><div class="who"><div class="av" style="background:#ffc533">${esc((c.first[0]||'?')+(c.last[0]||''))}</div><div><h3 style="margin:0">${esc([c.first,c.middle,c.last].filter(Boolean).join(' ')||'Child '+(ci+1))}</h3><span class="mute">Born ${esc(fmtDate(c.dob))} · starts ${esc(fmtDate(c.startDate))} · child ID ${esc(c.id)} (reserved)</span></div></div>
 <div class="row"><a href="#inspect-${r.id}-${c.id}"><button>Inspection view</button></a><button data-rg="pdfs" data-id="${r.id}" data-c="${c.id}" data-l="en">Fill forms (English)</button><button data-rg="pdfs" data-id="${r.id}" data-c="${c.id}" data-l="es">Fill forms (Spanish)</button><button class="btn-blue" data-rg="zip" data-id="${r.id}" data-c="${c.id}">Download complete child file</button></div></div>
 ${p9?p9Table(p9[c.id]):oldTable(c)}
 <h4>Check the family's documents</h4>
 <div class="rgver">${verifyRow(r,c,'health','Health exam (CFS 600)',`<label>Exam date<input type="date" data-ver="${r.id}|${c.id}|examDate" value="${esc((c.verify||{}).examDate||'')}"></label><label class="rgcheck"><input type="checkbox" data-verb="${r.id}|${c.id}|healthDetails" ${(c.verify||{}).healthDetails?'checked':''}> ${esc(L("TB (if required), lead and the health professional's signature are on the form",'TB (si se requiere), plomo y la firma del profesional de salud están en el formulario'))}</label>`)}
 ${verifyRow(r,c,'birth','Birth certificate',`<label class="rgcheck"><input type="checkbox" data-verb="${r.id}|${c.id}|originalReturned" ${(c.verify||{}).originalReturned?'checked':''}> ${esc(L('Copy made and original returned to the family','Copia hecha y original devuelto a la familia'))}</label>`)}
 ${['immun','custody','ccap','other'].map(k=>verifyRow(r,c,k,T(UPLOADS.find(u=>u.key===k).title),'')).join('')}</div>
 <h4>Signatures (${Object.values(c.sigs).reduce((s,a)=>s+a.length,0)})</h4>
 <div class="rgsiglist">${Object.values(c.sigs).flat().map(s=>`<div class="rgsigrow"><img alt="" src="${s.png}"><div><b>${esc(s.docTitle)}</b><br><small>${esc(s.name)} (${esc(s.relationship)}) · ${esc(s.method)} · ${esc(new Date(s.at).toLocaleString())} · ${esc(s.docVersion||'')}</small></div></div>`).join('')||'<p class="mute">None yet.</p>'}</div>
 <div id="gen-${c.id}" class="rggen"></div>
 <h4>Caregiver signature on the CFS 428</h4>${(r.caregiverSig&&r.caregiverSig[c.id])?`<div class="rgsigrow"><img alt="" src="${r.caregiverSig[c.id].png}"><small>${esc(r.caregiverSig[c.id].name)} · ${esc(new Date(r.caregiverSig[c.id].at).toLocaleString())}</small></div>`:`<button data-rg="cgsign" data-id="${r.id}" data-c="${c.id}">Sign as caregiver</button>`}
 </div>`).join('')}
 <div class="panel"><h3>Family</h3><table><tbody>${r.guardians.map(g=>`<tr><th>${esc(g.relationship||'Guardian')}</th><td>${esc(gName(g))} · ${esc([g.cell,g.home].filter(Boolean).join(' / '))}${g.email?' · '+esc(g.email):''}<br><small>${esc(gAddr(g,r))}</small></td></tr>`).join('')}
 <tr><th>Emergency</th><td>${esc(r.emergency.filter(p=>p.name).map(p=>p.name+' ('+p.relationship+', '+p.phone+')').join('; '))}</td></tr><tr><th>May pick up</th><td>${r.children.filter(c=>c.first||c.last).map(c=>`<b>${esc(childName(c))}:</b> ${esc(pickFor(r,c).map(p=>p.name+' ('+p.relationship+', '+p.phone+')').join('; ')||'Parents only')}`).join('<br>')}</td></tr>
 ${r.restrictions.length?`<tr><th>NOT allowed</th><td><b>${esc(r.restrictions.map(p=>p.name+(p.relationship?' — '+p.relationship:'')).join('; '))}</b></td></tr>`:''}</tbody></table>
 <div class="row">${window.WK8?`<span class="mute">${esc(L('Approve each child with “Review and approve” at the top of this page.','Apruebe a cada niño con «Revisar y aprobar» arriba en esta página.'))}</span>`:(st==='ready'&&(!r.dups||!r.dups.length||r.dupsResolved)?`<button class="btn-go" data-rg="approve" data-id="${r.id}">Approve registration</button>`:`<button disabled title="Finish the checklist first">Approve registration (${blockers} items open)</button>`)}
 ${r.status!=='archived'?`<button data-rg="archive" data-id="${r.id}">Archive (keeps everything)</button>`:''}</div>
 <p class="mute bksm">Approving never adds the child to attendance by itself. That connection is Phase 8, and it will keep this reserved child ID.</p>
 <details><summary>History</summary><ul>${r.history.map(h=>`<li>${esc(new Date(h.at).toLocaleString())} — ${esc(h.what)}${h.doc?' ('+esc(h.doc)+')':''}</li>`).join('')}</ul></details></div>`}
function verifyRow(r,c,key,title,extra){const files=c.uploads[key]||[];const v=(c.verify||{})[key];
 return `<div class="rgdoc ${v?'ok':''}"><div class="rgdocm"><b>${esc(title)}</b><span class="mute">${files.length?files.length+' '+L('file(s)','archivo(s)'):L('Not uploaded','Sin subir')}${v?' · '+L('checked by you','revisado por usted'):''}</span>
 <div class="row">${files.map(f=>`<button data-dv="preview" data-doc="${f.id}">${L('Open','Abrir')} ${esc(f.name)}</button>`).join('')}${files.length?`<button class="${v?'':'btn-blue'}" data-verb2="${r.id}|${c.id}|${key}">${v?'Unmark':'Mark checked'}</button>`:''}</div>${extra}</div></div>`}

/* inspection view: read-only, one child, printable */
async function vInspect(rid,cid){const r=await getReg(rid);const c=r&&r.children.find(x=>x.id===cid);if(!c)return '<div class="empty"><h3>Not found</h3></div>';
 return `<div class="head"><div><h2>Child file — ${esc([c.first,c.last].join(' '))}</h2><p class="mute">Inspection view · ${esc(WK.S.center||'')} · printed ${esc(new Date().toLocaleString())}</p></div><div class="row"><a href="#enroll-${r.id}"><button>← Back</button></a><button onclick="print()">Print</button></div></div>
 <div class="panel rginspect"><table><tbody><tr><th>Date of birth</th><td>${esc(fmtDate(c.dob))}</td></tr><tr><th>Date child received</th><td>${esc(fmtDate(c.startDate))}</td></tr><tr><th>Parents</th><td>${esc(r.guardians.map(g=>gName(g)+' ('+g.relationship+')').join(', '))}</td></tr><tr><th>Enrollment</th><td>${esc(r.enrollmentId||'')} · ${STATUS[statusOf(r)][0]}</td></tr></tbody></table>
 <table class="rgcl"><thead><tr><th>#</th><th>Item</th><th>Status</th><th>Details</th></tr></thead><tbody>${checklist(r,c).map(x=>`<tr class="cl-${x.state}"><td>${x.n}</td><td>${esc(x.label)}</td><td><b>${ST_LABEL[x.state]}</b></td><td>${esc(x.note||'')}</td></tr>`).join('')}</tbody></table>
 <p class="mute bksm">Electronic signatures are recorded with signer, time, document version and a fingerprint of the document. Paper originals stay supported until the licensing representative confirms electronic records are accepted.</p></div>`}

/* fill every form for one child from the one registration record */
function valuesFor(r,c,formId,lang){const v=genericValues(r,c,lang);const g1=r.guardians[0]||{},g2=r.guardians[1]||{};const yn=x=>x==='yes'?(lang==='es'?'Sí':'Yes'):x==='no'?'No':x==='learning'?(lang==='es'?'Aprendiendo':'Learning'):'';
 const sigDate=k=>{const s=(c.sigs[k]||[])[0];return s?fmtDate(s.at.slice(0,10)):''};
 const H=c.health,em=r.emergency.find(p=>p.name)||{};
 const g=(x,p)=>{if(!x.first&&!x.last)return;v[p+'.name']=gName(x);v[p+'.relationship']=relLabel(x.relationship,lang);const a=x.sameAddress?r.family:x;v[p+'.address']=a.street;v[p+'.address2']=[a.city,[a.state,a.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');v[p+'.phone']=[x.cell,x.home].filter(Boolean).join(' / ');v[p+'.employer']=x.employer;v[p+'.employerAddress']=x.employerAddress;v[p+'.workPhone']=x.workPhone;v[p+'.workHours']=x.workHours};
 if(formId.startsWith('cfs428')){Object.assign(v,{'child.name':[c.first,c.middle,c.last].filter(Boolean).join(' '),'child.dob':fmtDate(c.dob),'child.sex':c.sex,'child.address':addr(r.family),'child.start':fmtDate(c.startDate),
  'notify.name':em.name,'notify.address':em.address,'notify.phone':em.phone,'notify.relationship':em.relationship,'doc.name':H.docName,'doc.address':H.docAddress,'doc.phone':H.docPhone,'doc.hospital':H.hospital,
  'sched.days':c.schedule.days.length?c.schedule.days.length+' ('+c.schedule.days.map(d=>d[0].toUpperCase()+d.slice(1)).join(', ')+')':'','sched.hours':c.schedule.dropoff?time12(c.schedule.dropoff)+' - '+time12(c.schedule.pickup):'','sign.date':sigDate('cfs428'),
  'h.medical':H.medical,'h.handicaps':H.handicaps,'h.playOut':H.playOut,'h.playIn':H.playIn,'h.allergies':[H.allergies,H.diet?(lang==='es'?'Dieta: ':'Diet: ')+H.diet:''].filter(Boolean).join('. '),'h.likes':H.likes,'h.dislikes':H.dislikes,'h.fears':H.fears,
  'h.nap':yn(H.nap),'h.napTime':H.nap==='yes'?time12(H.napTime):'','h.napLength':H.nap==='yes'?H.napLength:'','h.toilet':yn(H.toilet),'h.names':H.names,'h.meds':yn(H.meds),'h.medsKind':H.meds==='yes'?H.medsKind:'',
  'h.infant':H.infant,'h.infantTime':H.infantTime,'h.infantAmount':H.infantAmount,'h.infantTemp':H.infantTemp,'h.powder':H.powder,'h.ointment':H.ointment,'h.other':H.other});
  g(g1,'g1');g(g2,'g2');
  const extra=[];if(r.guardians.length>2)extra.push((lang==='es'?'Más padres/tutores: ':'More parents/guardians: ')+r.guardians.slice(2).map(x=>gName(x)+' ('+relLabel(x.relationship,lang)+', '+[x.cell,x.home].filter(Boolean).join('/')+')').join('; '));
  if(r.emergency.filter(p=>p.name).length>1)extra.push((lang==='es'?'Otros contactos: ':'Other contacts: ')+r.emergency.filter(p=>p.name).slice(1).map(p=>p.name+' ('+p.relationship+', '+p.phone+')').join('; '));
  if(r.restrictions.length)extra.push((lang==='es'?'NO autorizado a recoger: ':'NOT allowed to pick up: ')+r.restrictions.map(p=>p.name).join('; '));
  if(extra.length)v['h.comments']=extra.join('. ')}
 if(formId.startsWith('cfs593')){const prov=SET.providerName||SET.business||'Wise Kids Center';v['child.name']=[c.first,c.middle,c.last].filter(Boolean).join(' ');
  for(const k of ['emergency','rxMed','otcMed','trips','swimming'])if((c.sigs['c593.'+k]||[]).length)v['prov.'+k]=prov;
  if((c.sigs['c593.emergency']||[]).length)v['doc.preferred']=[H.docName,H.hospital].filter(Boolean).join(' / ');
  if((c.sigs['c593.swimming']||[]).length)v['prov.swimAddress']=SET.address;
  if((c.sigs['c593.pickup']||[]).length)pickFor(r,c).slice(0,3).forEach((p,i)=>{v[`pick${i+1}.name`]=p.name;v[`pick${i+1}.address`]=p.address;v[`pick${i+1}.phone`]=p.phone});
  for(const k of ['emergency','rxMed','otcMed','pickup','trips','swimming'])(c.sigs['c593.'+k]||[]).slice(0,2).forEach((s,i)=>{v[`c593.${k}.${i+1}.date`]=fmtDate(s.at.slice(0,10));v[`c593.${k}.${i+1}.rel`]=relLabel(s.relationship,lang)})}
 if(formId==='cfs581-en'){const s=c.sigs.cfs581||[];v['parents.names']=s.map(x=>x.name).join(', ');v['children.names']=[c.first,c.middle,c.last].filter(Boolean).join(' ');s.slice(0,2).forEach((x,i)=>v['date'+(i+1)]=fmtDate(x.at.slice(0,10)))}
 if(/^(discipline|late|medical)-/.test(formId)){const key=formId.split('-')[0];(c.sigs[key]||[]).slice(0,2).forEach((x,i)=>v['date'+(i+1)]=fmtDate(x.at.slice(0,10)))}
 if(formId.startsWith('consent-')){['trips','photos','topical'].forEach((k,i)=>{const s=(c.sigs['consent.'+k]||[])[0];if(s&&c.answers['consent.'+k]==='yes')v['date'+(i+1)]=fmtDate(s.at.slice(0,10))});
  if(c.answers['consent.topical']==='yes'&&(c.sigs['consent.topical']||[]).length){for(const p of ['sunscreen','ointment','repellent','other'])v['p.'+p]=!!c.products[p];v['p.otherText']=c.products.otherText}}
 if(formId==='checklist-en'){v['child.name']=[c.first,c.last].join(' ');v['child.dob']=fmtDate(c.dob);v['exam.date']=fmtDate((c.verify||{}).examDate);checklist(r,c).forEach(x=>{v['ck'+x.n]=x.state==='done'})}
 return v}
function genericValues(r,c,lang){const g1=r.guardians[0]||{},g2=r.guardians[1]||{},em=r.emergency.find(p=>p.name)||{};const a=x=>addr(x.sameAddress===false?x:r.family);const S=SET;
 const v={'child.name':[c.first,c.middle,c.last].filter(Boolean).join(' '),'child.first':c.first,'child.last':c.last,'child.dob':fmtDate(c.dob),'child.sex':c.sex,'child.address':addr(r.family),'child.start':fmtDate(c.startDate),
  'g1.name':gName(g1),'g1.relationship':relLabel(g1.relationship,lang),'g1.phone':[g1.cell,g1.home].filter(Boolean).join(' / '),'g1.address':g1.first?a(g1):'','g2.name':gName(g2),'g2.relationship':relLabel(g2.relationship,lang),'g2.phone':[g2.cell,g2.home].filter(Boolean).join(' / '),
  'notify.name':em.name,'notify.phone':em.phone,'doc.name':c.health.docName,'doc.phone':c.health.docPhone,'center.name':WK.S.center,'center.address':S.address,'today':fmtDate(WK.todayKey())};
 for(const [k,arr] of Object.entries(c.sigs))if(k.startsWith('tpl:'))arr.slice(0,2).forEach((s,i)=>{v['date'+(i+1)]=fmtDate(s.at.slice(0,10));v['check.yes']=c.answers[k]!=='no'});
 return v}
async function sigsFor(r,c,formId){const out={};const png=async d=>new Uint8Array(await (await fetch(d)).arrayBuffer());let cur=null;
 const put=async(k,s)=>{if(!s||(s.docId&&s.docId!==formId))return;if(s.valuesHash){if(cur===null){const cr=await contentRecord(r,c,formId,formId.endsWith('-es')?'es':'en');cur=cr?cr.valuesHash:''}if(cur&&cur!==s.valuesHash){(out.__stale=out.__stale||[]).push(s.id);return}}out[k]=await png(s.png)};
 if(formId.startsWith('cfs428')){await put('sign.parent',(c.sigs.cfs428||[])[0]);if(r.caregiverSig&&r.caregiverSig[c.id])await put('sign.caregiver',r.caregiverSig[c.id])}
 if(formId.startsWith('cfs593'))for(const k of ['emergency','rxMed','otcMed','pickup','trips','swimming']){const a=c.sigs['c593.'+k]||[];for(let i=0;i<Math.min(2,a.length);i++)await put(`c593.${k}.${i+1}.sig`,a[i])}
 if(formId==='cfs581-en'){const a=c.sigs.cfs581||[];for(let i=0;i<Math.min(2,a.length);i++)await put('sig'+(i+1),a[i])}
 if(/^(discipline|late|medical)-/.test(formId)){const a=c.sigs[formId.split('-')[0]]||[];for(let i=0;i<Math.min(2,a.length);i++)await put('sig'+(i+1),a[i])}
 if(formId.startsWith('consent-'))for(const [i,k] of ['trips','photos','topical'].entries()){if(c.answers['consent.'+k]==='yes')await put('sig'+(i+1),(c.sigs['consent.'+k]||[])[0])}
 if(formId.startsWith('doc')||(window.WKTpl&&WKTpl.extraDocs().some(t=>formId.startsWith(t.key+'-')))){const key='tpl:'+formId.replace(/-(en|es)$/,'');const a=c.sigs[key]||[];for(let i=0;i<Math.min(2,a.length);i++)await put('sig'+(i+1),a[i])}
 return out}
/* signatures that belong to this document but were made on the other language's version */
function otherLangSigs(c,formId){const key=formId.replace(/-(en|es)$/,'');const keys=Object.keys(c.sigs).filter(k=>{const rk=k.startsWith('c593.')?'cfs593':k.startsWith('consent.')?'consent':k.startsWith('tpl:')?k.slice(4):k;return rk===key});
 return keys.flatMap(k=>c.sigs[k]).filter(s=>s.docId&&s.docId!==formId)}
const FORMSETS={en:['cfs428-en','cfs593-en','cfs581-en','discipline-en','late-en','medical-en','consent-en','checklist-en'],es:['cfs428-es','cfs593-es','cfs581-en','discipline-es','late-es','medical-es','consent-es','checklist-en']};
/* the completed form exactly as the family sees it and as it is printed: filled values, plus the child-identity line
   on daycare forms that have no place for the child's name (state forms are never altered) */
const needsStamp=(fid,form)=>!/^cfs/.test(fid)&&![...(form.overlay||[]).map(e=>e.k),...Object.keys(form.acro||{})].some(k=>k==='child.name'||k==='child.first');
const identityLine=(c,lang)=>(lang==='es'?'Niño/a: ':'Child: ')+[c.first,c.middle,c.last].filter(Boolean).join(' ')+' · ID '+c.id+' · '+(WK.S.center||'Wise Kids Center');
async function completedBytes(r,c,fid,lang,src,sigs){await WK.lib('vendor/pdf-lib.min.js');const res=await WKPdf.fill(PDFLib,src.bytes.slice(0),src.form,valuesFor(r,c,fid,lang),{signatures:sigs||{}});let bytes=res.bytes;
 if(needsStamp(fid,src.form))bytes=await stampChild(bytes,c,lang);return bytes}
async function stampChild(bytes,c,lang){const {PDFDocument,StandardFonts,rgb}=PDFLib;const doc=await PDFDocument.load(bytes,{updateMetadata:false});const f=await doc.embedFont(StandardFonts.Helvetica);
 const t=WKPdf.clean(identityLine(c,lang));
 for(const p of doc.getPages()){const {height}=p.getSize();p.drawText(t,{x:36,y:height-16,size:7.5,font:f,color:rgb(.35,.38,.45)})}return await doc.save()}
async function referenceCover(bytes,lang,sigs){const {PDFDocument,StandardFonts,rgb}=PDFLib;const doc=await PDFDocument.create();const f=await doc.embedFont(StandardFonts.HelveticaBold),g=await doc.embedFont(StandardFonts.Helvetica);
 const p=doc.addPage([612,792]);const when=sigs.map(s=>s.at.slice(0,10)).filter((x,i,a)=>a.indexOf(x)===i).join(', ');const signedIn=sigs[0].lang==='es'?'Spanish / español':'English / inglés';
 const lines=lang==='es'?['COPIA DE REFERENCIA TRADUCIDA — SIN FIRMA','Este documento se preparó en español solo como referencia.','La familia revisó y firmó la versión en '+signedIn+' el '+when+'.','La copia firmada es la que cuenta. Esta copia no tiene firma.','TRANSLATED REFERENCE COPY — NOT SIGNED']:['TRANSLATED REFERENCE COPY — NOT SIGNED','This version was prepared for reference only.','The family reviewed and signed the version in '+signedIn+' on '+when+'.','The signed copy is the one that counts. This copy carries no signature.','COPIA DE REFERENCIA — SIN FIRMA'];
 let y=700;lines.forEach((t,i)=>{p.drawText(WKPdf.clean(t),{x:54,y,size:i===0?18:12,font:i===0?f:g,color:rgb(.6,.1,.05)});y-=i===0?36:22});
 const src=await PDFDocument.load(bytes);for(const pg of await doc.copyPages(src,src.getPageIndices()))doc.addPage(pg);return await doc.save()}
const L2=(en,es,lang)=>lang==='es'?es:en;
const FTITLE_ES={'cfs428':'CFS 428 Expediente de información del niño','cfs593':'CFS 593 Consentimientos','cfs581':'CFS 581 Verificación de recibo','discipline':'Política de disciplina','late':'Política de recogida tardía','medical':'Plan de emergencia médica','consent':'Formularios de consentimiento','checklist':'Lista del expediente del niño'};
const FTITLE={'cfs428':'CFS 428 Application-Record of Child Information','cfs593':'CFS 593 Consents to Day Care Providers','cfs581':'CFS 581 Verification of Receipt','discipline':'Discipline Policy','late':'Late Pick-Up Policy','medical':'Emergency Medical Plan','consent':'Parental Consent Forms','checklist':'Child File Checklist'};
async function generate(r,c,lang,store=true){await WK.lib('vendor/pdf-lib.min.js');if(window.WKTpl)await WKTpl.ready;const out=[];
 const extra=Object.keys(c.sigs).filter(k=>k.startsWith('tpl:')&&(c.sigs[k]||[]).length).map(k=>k.slice(4)+'-'+lang);
 for(const fid0 of FORMSETS[lang].concat(extra)){let fid=fid0;let src=window.WKTpl?await WKTpl.get(fid):null;
  if(!src&&fid.endsWith('-es')&&window.WKTpl){const en=fid.replace(/-es$/,'-en');src=await WKTpl.get(en);if(src)fid=en}
  if(!src){out.push({fid,missing:true,name:(FTITLE[fid.split('-')[0]]||fid)+' — '+L2('template not added yet','plantilla aún no agregada',lang)});continue}
  const sigs=await sigsFor(r,c,fid);const stale=sigs.__stale||[];delete sigs.__stale;const others=otherLangSigs(c,fid);const reference=others.length>0&&Object.keys(sigs).length===0;
  /* daycare forms with no place for the child's name carry a small identification line in the top margin (same as the family saw before signing) */
  let bytes=await completedBytes(r,c,fid,lang,src,sigs);
  if(reference)bytes=await referenceCover(bytes,lang,others);
  const englishOnly=lang==='es'&&fid.endsWith('-en');
  const title=((lang==='es'?FTITLE_ES:FTITLE)[fid.split('-')[0]]||src.template.title[lang==='es'?1:0]);
  const name=`${title} - ${c.last} ${c.first} (${fid.endsWith('-es')?'ES':'EN'}${englishOnly?(lang==='es'?', solo en inglés':', English only'):''}${reference?(lang==='es'?', copia de referencia sin firma':', reference copy, not signed'):''}).pdf`.replace(/[^\p{L}\p{N} .(),-]/gu,'');
  out.push({fid,name:stale.length?name.replace(/\.pdf$/,lang==='es'?' - CAMBIÓ DESPUÉS DE FIRMAR, falta firma nueva.pdf':' - CHANGED AFTER SIGNING, new signature needed.pdf'):name,bytes,reference,englishOnly,stale:stale.length>0,signed:Object.keys(sigs).length>0,lang:fid.endsWith('-es')?'es':'en',genLang:lang})}
 if(r.guardians.length>2||pickFor(r,c).length>3){const rows=[];if(r.guardians.length>2)rows.push(...r.guardians.slice(2).map(g=>gName(g)+' — '+g.relationship+' — '+[g.cell,g.home].filter(Boolean).join(' / ')+' — '+gAddr(g,r)));
  const extraPick=pickFor(r,c).slice(3).map(p=>p.name+' — '+p.relationship+' — '+p.phone+' — '+p.address);
  const bytes=await WKPdf.continuation(PDFLib,'Continuation sheet — '+[c.first,c.last].join(' ')+' (attach to CFS 428 / CFS 593)',[{heading:'More parents or guardians (CFS 428)',rows},{heading:'More people authorized to pick up (CFS 593, "use additional sheet")',rows:extraPick}].filter(s=>s.rows.length));
  out.push({fid:'continuation',name:(lang==='es'?'Hoja de continuación - ':'Continuation sheet - ')+c.last+' '+c.first+'.pdf',bytes})}
 out.push({fid:'sigrecord',name:(lang==='es'?'Registro de firmas electrónicas - ':'Electronic signature record - ')+c.last+' '+c.first+'.pdf',bytes:await sigRecord(r,c,lang)});
 if(store){for(const f of out.filter(x=>!x.missing&&!x.stale)){const file=new File([f.bytes],f.name,{type:'application/pdf'});
   const prev=(c.generated||{})[f.fid+'-'+lang];let m;
   m=await WK.vault.vSave(file,{childId:c.id,category:'enroll',note:'generated:'+r.id+':'+f.fid+':'+lang,replaces:prev||undefined});
   c.generated=c.generated||{};c.generated[f.fid+'-'+lang]=m.id}
  r.history.push({at:Date.now(),what:'forms filled ('+lang+')',child:c.id});await putReg(r)}
 return out}
async function sigRecord(r,c,lang){const rows=Object.values(c.sigs).flat().map(s=>`ID ${s.id} | child ${s.childId} | ${s.docTitle} | form ${s.docId||''} ${s.docVersion} | signer: ${s.name} (${relLabel(s.relationship,lang)}) | ${s.method}${s.typed?' "'+s.typed+'"':''} | ${s.at} (${s.tz}) | fingerprint SHA-256: ${s.docSha256||'n/a'} | decision: ${s.answer||'signed'} | shown and signed in: ${s.lang==='es'?'Spanish':'English'} | statement as shown: ${s.statement}`);
 return WKPdf.continuation(PDFLib,'Electronic signature record — '+[c.first,c.last].join(' ')+' — '+(r.enrollmentId||''),[{heading:'Each signature applies to one document only, in the language it was shown. Statements are kept exactly as displayed. Paper copies may still be required until the licensing representative confirms electronic records are accepted.',rows},{heading:'Registration confirmation',rows:[r.confirm?('Confirmed true and complete by '+(gName(r.guardians.find(g=>g.id===r.confirm.by)||{})||'')+' at '+r.confirm.at):'Not sent yet']}])}
async function childZip(r,c){await WK.lib('vendor/fflate.min.js');const files={};const enc=new TextEncoder();const p=(n,b)=>{files[n]=[b instanceof Uint8Array?b:new Uint8Array(b),{level:0}]};
 const gen=await generate(r,c,r.lang==='es'?'es':'en',true);gen.filter(f=>!f.missing).forEach((f,i)=>p('01 Completed forms/'+String(i+1).padStart(2,'0')+' '+f.name,f.bytes));
 for(const [key,list] of Object.entries(c.uploads))for(const u of list){const x=await WK.vault.vFileBytes(u.id);if(x)p('02 Family documents/'+key+' - '+u.name.replace(/[\/\\]/g,'_'),new Uint8Array(x.bytes))}
 const data=JSON.parse(JSON.stringify({enrollmentId:r.enrollmentId,family:r.family,guardians:r.guardians,emergency:r.emergency,pickups:r.pickups,restrictions:r.restrictions,child:Object.assign({},c,{sigs:Object.fromEntries(Object.entries(c.sigs).map(([k,a])=>[k,a.map(s=>Object.assign({},s,{png:'(image in the signed PDF)'}))]))}),checklist:checklist(r,c),exported:new Date().toISOString()}));
 if(window.__wkRawData)p('03 Registration data.json',enc.encode(JSON.stringify(data,null,2)));
 p('README.txt',enc.encode(`Wise Kids Center - complete child file\r\nChild: ${c.first} ${c.last}\r\nEnrollment: ${r.enrollmentId||'not sent'}\r\nExported: ${new Date().toLocaleString()}\r\n\r\n01 Completed forms: the original state and daycare forms filled from the registration, with signatures, plus the signature record.\r\n02 Family documents: the files the family uploaded, unchanged.\r\n03 Registration data: everything the family entered.\r\n\r\nThis file holds private information about a child. Keep it on the external drive or print it, and do not email it.\r\n`));
 const z=fflate.zipSync(files);const b=new Blob([z],{type:'application/zip'});const name=`WiseKids-ChildFile-${c.last}-${c.first}-${WK.todayKey()}.zip`.replace(/[^\p{L}\p{N}.-]/gu,'');
 window.__zip={b,name};saveBlob(b,name);const box=$('#gen-'+c.id);if(box)box.innerHTML=`<div class="rgok">Child file ready (${WK.fmtSize(z.length)}). If it did not save, tap: <button type="button" data-zipsave="1" class="btn-blue">Save the child file</button></div>`;return z.length}
function saveBlob(b,name){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},60000)}
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-zipsave]');if(!b||!window.__zip)return;saveBlob(window.__zip.b,window.__zip.name)});

/* ---------------- enrollment settings and paperwork library (admin) ---------------- */
function vSettings(){const s=SET,f=s.fees;const fee=(path,label,hint)=>{const o=path.split('.').reduce((a,k)=>a[k],s);return `<tr><th>${esc(label)}<br><small class="mute">${esc(hint||'')}</small></th><td><input type="number" min="0" step="0.01" inputmode="decimal" data-sp="${path}.amount" value="${esc(o.amount)}" placeholder="Not set"></td><td><label class="rgcheck"><input type="checkbox" data-spb="${path}.approved" ${o.approved?'checked':''}> Confirmed by the director</label></td></tr>`};
 const lr=s.late;const ex=[5,15,20,30].map(m=>`${m} min: $${lateFeeFor(m,lr).toFixed(2)}`).join(' · ');
 return `<div class="head"><h2>Enrollment settings</h2><a href="#enrollments"><button>← Registrations</button></a></div>
 <div class="banner"><span>Nothing here reaches parents or bills until it is marked confirmed. The supplied contracts disagree (see below), so every amount starts empty.</span></div>
 <div class="two"><div class="panel"><h3>Daycare</h3><div class="form">
 <label class="wide">Daycare name (used everywhere in the app and on paperwork)<input data-center="1" value="${esc(WK.S.center)}"></label><label class="wide">Legal name on the license<input data-sp="legalName" value="${esc(s.legalName)}" placeholder="As printed on the IDEC license"></label>
 <label class="wide">License type<select data-sp="classification">${[['unconfirmed','Not confirmed yet'],['home','Day care home'],['group','Group day care home'],['center','Day care center']].map(o=>`<option value="${o[0]}" ${s.classification===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select><small class="mute">Separate from the business name. The supplied policies say "our center"; confirm the license type.</small></label>
 <label class="wide">Provider named on CFS 593 ("This authorizes…")<input data-sp="providerName" value="${esc(s.providerName)}" placeholder="${esc(s.business)}"></label>
 <label class="wide">Daycare address<input data-sp="address" value="${esc(s.address)}"></label><label>Phone<input data-sp="phone" value="${esc(s.phone)}" inputmode="tel"></label>
 <label class="rgcheck"><input type="checkbox" data-spb="allowTyped" ${s.allowTyped?'checked':''}> Allow typed signatures</label><p class="wide mute bksm">Prices for one child stay in that child's Billing settings, as today.</p></div></div>
 <div class="panel"><h3>Fees</h3><table class="rgfees"><tbody>${fee('fees.registration','Registration fee','English contract: $250; Spanish: amount missing')}${fee('fees.annual','Annual registration fee','English: each September 1; Spanish: missing')}<tr><th>Annual fee due</th><td colspan="2"><input data-sp="fees.annual.due" value="${esc(f.annual.due)}" placeholder="e.g. September 1"></td></tr>${fee('fees.deposit','Security deposit','English: $400; Spanish: missing')}${fee('fees.specialEvent','Special-event fee','English: $25; Spanish: missing')}${fee('fees.weekly','Weekly tuition','Not in either contract')}${fee('fees.monthly','Monthly tuition','Not in either contract')}${fee('fees.latePay','Late payment fee','Not in either contract')}${fee('fees.sibling','Sibling discount (%)','Not in either contract')}
 <tr><th>Tuition<br><small class="mute">Shown to parents only when confirmed</small></th><td><input data-sp="fees.tuition.note" value="${esc(f.tuition.note)}" placeholder="e.g. $250 per week full time"></td><td><label class="rgcheck"><input type="checkbox" data-spb="fees.tuition.approved" ${f.tuition.approved?'checked':''}> Confirmed</label></td></tr></tbody></table></div></div>
 <div class="two" style="margin-top:16px"><div class="panel"><h3>Billing and vacation</h3><div class="form">
 <label>Billing cycle<select data-sp="billing.cycle"><option value="">Not confirmed</option><option value="weekly" ${s.billing.cycle==='weekly'?'selected':''}>Weekly</option><option value="monthly" ${s.billing.cycle==='monthly'?'selected':''}>Monthly</option></select><small class="mute">English: monthly. Spanish: weekly or monthly (circle one).</small></label>
 <label>Statement sent how many days before due<input type="number" min="0" data-sp="billing.noticeDays" value="${esc(s.billing.noticeDays)}"><small class="mute">English: 10 days. Spanish: left blank.</small></label>
 <label>Payment due (days)<input type="number" min="0" data-sp="billing.dueDays" value="${esc(s.billing.dueDays)}"></label><label class="rgcheck"><input type="checkbox" data-spb="billing.approved" ${s.billing.approved?'checked':''}> Billing terms confirmed</label>
 <label>Free vacation weeks per year<input type="number" min="0" data-sp="vacation.weeks" value="${esc(s.vacation.weeks)}"><small class="mute">English: 1 week after one full year. Spanish: not mentioned.</small></label><label>After how many months enrolled<input type="number" min="0" data-sp="vacation.after" value="${esc(s.vacation.after)}"></label>
 <label class="rgcheck"><input type="checkbox" data-spb="vacation.approved" ${s.vacation.approved?'checked':''}> Vacation terms confirmed</label></div></div>
 <div class="panel"><h3>Late pick-up fee</h3><div class="form">
 <label class="wide">How it is charged<select data-sp="late.method"><option value="flat" ${lr.method==='flat'?'selected':''}>Same amount for every block of minutes (how the app charges today)</option><option value="initial" ${lr.method==='initial'?'selected':''}>A first charge, then an amount per minute (as in the contract)</option></select></label>
 ${lr.method==='flat'?`<label>Amount ($)<input type="number" min="0" step="0.01" data-sp="late.flatAmt" value="${esc(lr.flatAmt)}"></label><label>Per how many minutes<input type="number" min="1" data-sp="late.flatMin" value="${esc(lr.flatMin)}"></label>`:
 `<label>First charge ($)<input type="number" min="0" step="0.01" data-sp="late.initialAmt" value="${esc(lr.initialAmt)}" placeholder="Contract: 25"></label><label>Covers the first (minutes)<input type="number" min="0" data-sp="late.initialMin" value="${esc(lr.initialMin)}" placeholder="Contract: 15"></label><label>Then per minute ($)<input type="number" min="0" step="0.01" data-sp="late.perMinAmt" value="${esc(lr.perMinAmt)}" placeholder="Contract: 1"></label><span></span>`}
 <p class="wide p7prop"><b>Proposed in the supplied contract (not active):</b> <span>$25 for the first 15 minutes, then $1 per minute.</span></p><p class="wide mute"><span>Fictional example with the numbers typed above:</span> ${esc(ex)}</p>
 <label>Starts on<input type="date" data-sp="late.effective" value="${esc(lr.effective)}"><small class="mute">Days before this keep the current rule, so past bills never change.</small></label>
 <div><label class="rgcheck"><input type="checkbox" data-spb="late.approved" ${lr.approved?'checked':''}> Confirmed by the director</label><label class="rgcheck"><input type="checkbox" data-spb="late.active" ${lr.active?'checked':''} ${lr.approved&&lr.effective?'':'disabled'}> Use it in Billing</label></div></div>
 <p class="mute bksm"><span>Currently used by Billing:</span> ${lr.approved&&lr.active&&lr.effective?'<span>this rule, starting</span> '+esc(fmtDate(lr.effective)):'<span>the existing rule in Settings</span> ($'+esc(WK.S.lateAmt)+' / '+esc(WK.S.lateMin)+' min)'}</p></div></div>
 <div class="panel" style="margin-top:16px"><h3>Enrollment Agreement</h3><p>The English and Spanish contracts differ on fees, billing, vacation, babysitting and mediation. Neither is shown to parents. When your mother confirms the terms, a corrected agreement in both languages will be prepared for her approval.</p>
 <label class="rgcheck"><input type="checkbox" disabled> Agreement approved for parents (available after the fees are confirmed)</label></div>`}
async function vLibrary(){const metas=(await WK.vault.vAllMeta()).filter(m=>m.childId==='_library'&&!m.archived);const M=await map();
 const have=k=>metas.filter(m=>(m.note||'')==='library:'+k);
 return `<div class="head"><h2>Paperwork library</h2><a href="#enrollments"><button>← Registrations</button></a></div>
 <div class="panel"><h3>Forms used in registration</h3><p class="mute">Original files, bundled with the app. Their wording, form numbers and revision dates are never changed. The current official versions on the state's forms page match these revisions (checked December 2026).</p>
 <table class="stack"><thead><tr><th>Form</th><th>Version</th><th>Languages</th><th></th></tr></thead><tbody>${[['CFS 428 Application/Record of Child Information','Rev. 4/2001','cfs428'],['CFS 593 Consents to Day Care Providers','Rev 7/2007','cfs593'],['CFS 581 Verification of Receipt','Rev. 12/2000','cfs581'],['CFS 1050-51 Summary of Licensing Standards','rev 2/2020','cfs1050-51'],['CFS 600 Certificate of Child Health Examination (for the doctor)','IL444-4737 (R-01-12) · Rev 11/2013','cfs600'],['CFS 600-3/S Autorización para divulgar información (only when records are shared)','Rev. 7/2015','cfs600-3'],['Discipline Policy','no revision date','discipline'],['Late Pick-Up Policy','Rev. 10/2023','late'],['Emergency Medical Plan','no revision date','medical'],['Parental consent forms','Rev. 10/2023','consent'],['Child File Checklist','internal','checklist']].map(x=>{const langs=['en','es'].filter(l=>M.meta[x[2]+'-'+l]);return `<tr><td><b>${esc(x[0])}</b></td><td>${esc(x[1])}</td><td>${langs.map(l=>l==='en'?'English':'Spanish').join(', ')||'—'}</td><td>${langs.map(l=>`<a href="forms/${x[2]}-${l}.pdf" target="_blank" rel="noopener"><button>Open ${l.toUpperCase()}</button></a>`).join(' ')}</td></tr>`}).join('')}</tbody></table></div>
 <div class="panel" style="margin-top:16px"><h3>Missing paperwork</h3><p class="mute">Placeholders only. Uploading a document here stores it for review; it is not marked complete and is not shown to parents until it is set up in Phase 7.</p>
 <table class="stack"><thead><tr><th>Document</th><th>Status</th><th></th></tr></thead><tbody>${MISSING.map(m=>{const h=have(m.key);return `<tr><td><b>${esc(m.title)}</b></td><td><span class="rgbadge" style="background:${h.length?'#fff1c2':'#ffd9cf'}">${h.length?'Uploaded — waiting for review':'Missing'}</span></td><td><label class="filebtn">Upload<input type="file" hidden accept="application/pdf,.docx" data-lib="${m.key}"></label>${h.map(x=>`<button data-dv="preview" data-doc="${x.id}">Open</button>`).join('')}</td></tr>`}).join('')}</tbody></table></div>`}

/* ---------------- events ---------------- */
document.addEventListener('input',ev=>{const t=ev.target;
 if(t.dataset.center){WK.S.center=t.value;clearTimeout(window.__cn);window.__cn=setTimeout(()=>{WK.save();},500);const c=document.getElementById('cname');if(c)c.textContent=t.value}
 if(R&&t.dataset.p){const path=t.dataset.p.split('.');let o=R;for(let i=0;i<path.length-1;i++)o=o[path[i]];o[path.at(-1)]=t.value;touch();
  if(t.dataset.t||t.tagName==='SELECT'){const lab=t.closest('label');const err=fieldErr(t.dataset.t,t.value);if(lab){lab.classList.toggle('rgbad',!!err);lab.classList.toggle('rgreq',false);let e=lab.querySelector('.rgerr');if(err){if(!e){e=document.createElement('em');e.className='rgerr';e.setAttribute('role','alert');lab.appendChild(e)}e.textContent=err}else if(e)e.remove()}}
  if(t.tagName==='SELECT'&&/payer|sex|relationship/.test(t.dataset.p))WK.render()}
 if(t.dataset.sp!=null){const p=t.dataset.sp.split('.');let o=SET;for(let i=0;i<p.length-1;i++)o=o[p[i]];o[p.at(-1)]=t.value;saveSet();if(t.tagName==='SELECT')WK.render()}
 if(t.id==='sgtyped'){const pv=$('#sgprev');if(pv)pv.textContent=t.value}});
document.addEventListener('change',async ev=>{const t=ev.target;
 if(R&&t.dataset.pc){const [i,cid]=t.dataset.pc.split('|');const p=R.pickups[+i];p.notFor=(p.notFor||[]).filter(x=>x!==cid);if(!t.checked)p.notFor.push(cid);touch();return}
 if(t.dataset.pb){const p=t.dataset.pb.split('.');let o=R;for(let i=0;i<p.length-1;i++)o=o[p[i]];o[p.at(-1)]=t.checked;touch();WK.render()}
 if(R&&t.dataset.prod){const [i,k]=t.dataset.prod.split('|');R.children[+i].products[k]=t.checked;touch();WK.render()}
 if(R&&t.dataset.up){const [i,k]=t.dataset.up.split('|');const f=t.files[0];t.value='';await upload(+i,k,f)}
 if(t.dataset.spb!=null){const p=t.dataset.spb.split('.');let o=SET;for(let i=0;i<p.length-1;i++)o=o[p[i]];o[p.at(-1)]=t.checked;if(p[0]==='late'&&!SET.late.approved)SET.late.active=false;saveSet();WK.render()}
 if(t.dataset.ver){const [rid,cid,k]=t.dataset.ver.split('|');const r=await getReg(rid);const c=r.children.find(x=>x.id===cid);(c.verify=c.verify||{})[k]=t.value;r.history.push({at:Date.now(),what:'verified '+k});await putReg(r);
  if(k==='examDate'){for(const u of c.uploads.health||[]){const m=await WK.vault.vMeta(u.id);if(m){m.expires=examExpiry(t.value);await WK.vault.vPutMeta(m)}}}WK.render()}
 if(t.dataset.verb){const [rid,cid,k]=t.dataset.verb.split('|');const r=await getReg(rid);const c=r.children.find(x=>x.id===cid);(c.verify=c.verify||{})[k]=t.checked;r.history.push({at:Date.now(),what:(t.checked?'checked ':'unchecked ')+k});await putReg(r);WK.render()}
 if(t.dataset.lib){const f=t.files[0];t.value='';if(!f)return;try{await WK.vault.vSave(f,{childId:'_library',category:'other',note:'library:'+t.dataset.lib});WK.toast('Stored for review. Not marked complete.');WK.render()}catch(e){WK.toast(WK.vault.VERR[e.message]||'That did not work.')}}});
document.addEventListener('click',async ev=>{const b=ev.target.closest&&ev.target.closest('button,[data-go]');if(!b)return;const d=b.dataset;
 if(d.lang&&R&&inRegMode()){await flush();R.lang=d.lang;await putReg(R);try{localStorage.setItem(WK.langKey,d.lang)}catch(e){}location.reload();return}
 if(d.go!=null&&R&&inRegMode()){R.step=+d.go;if(R.step>=1&&R.step<=8)R.lastStep=R.step;touch();await flush();WK.render();window.scrollTo(0,0);return}
 if(d.set&&R){const p=d.set.split('.');let o=R;for(let i=0;i<p.length-1;i++)o=o[p[i]];o[p.at(-1)]=o[p.at(-1)]===d.v?'':d.v;touch();WK.render();return}
 if(d.day&&R){const c=R.children[+d.day];const a=c.schedule.days;const i=a.indexOf(d.v);if(i<0)a.push(d.v);else a.splice(i,1);a.sort((x,y)=>days.findIndex(q=>q[0]===x)-days.findIndex(q=>q[0]===y));touch();WK.render();return}
 if(d.ans&&R){const [i,k]=d.ans.split('|');const c=R.children[+i];c.answers[k]=c.answers[k]===d.v?'':d.v;if(c.answers[k]!=='yes'&&(c.sigs[k]||[]).length){c.sigs[k]=[];R.history.push({at:Date.now(),what:'permission changed; signature removed',doc:k})}touch();WK.render();return}
 if(d.sign&&R){const [i,k]=d.sign.split('|');signSheet(+i,k);return}
 if(d.unsign&&R){const [i,k,sid]=d.unsign.split('|');const c=R.children[+i];if(!confirm(L('Remove this signature?','¿Quitar esta firma?')))return;c.sigs[k]=(c.sigs[k]||[]).filter(s=>s.id!==sid);R.history.push({at:Date.now(),what:'signature removed',doc:k});touch();WK.render();return}
 if(d.read){readDoc(d.read,d.rc);return}
 if(d.sm){if(d.sm==='save')return saveSig();if(d.sm==='clear'){const cv=$('#sgpad');cv.getContext('2d').clearRect(0,0,cv.width,cv.height);SIG.drawn=false;return}
  SIG.method=d.sm;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));$('#sgdraw').hidden=d.sm!=='draw';$('#sgtype').hidden=d.sm!=='type';return}
 if(d.rmup&&R){const [i,k,id]=d.rmup.split('|');const c=R.children[+i];c.uploads[k]=(c.uploads[k]||[]).filter(x=>x.id!==id);await WK.vault.vSetArchived(id,true);R.history.push({at:Date.now(),what:'upload removed by family (kept in archive)',doc:k});touch();WK.render();return}
 const a=d.rg;if(!a)return;
 if(a==='exit')return exitRegMode();
 if(R&&inRegMode()){
  if(a==='next'){R.step=Math.min(8,R.step+1);R.lastStep=R.step;touch();await flush();WK.render();window.scrollTo(0,0)}
  if(a==='back'){R.step=Math.max(1,R.step-1);R.lastStep=R.step;touch();await flush();WK.render();window.scrollTo(0,0)}
  if(a==='later'){R.lastStep=R.step;R.step=10;shownCode=await newFamilyCode(R);await flush();WK.render();window.scrollTo(0,0)}
  if(a==='addchild'){const c=newChild();if(R.children[0])c.schedule=JSON.parse(JSON.stringify(R.children[0].schedule));R.children.push(c);touch();WK.render()}
  if(a==='rmchild'){const i=+d.i;const c=R.children[i];if(Object.values(c.uploads).flat().length||Object.values(c.sigs).flat().length){if(!confirm(L('This child has signatures or files. Remove anyway? The files are kept in the archive.','Este niño tiene firmas o archivos. ¿Quitar de todos modos? Los archivos se guardan en el archivo.')))return}R.children.splice(i,1);R.history.push({at:Date.now(),what:'child removed from draft',child:c.id});touch();WK.render()}
  if(a==='addg'){R.guardians.push(newGuardian());touch();WK.render()}
  if(a==='rmg'){R.guardians.splice(+d.i,1);touch();WK.render()}
  if(a==='addp'){R[d.k].push(newPerson());touch();WK.render()}
  if(a==='rmp'){R[d.k].splice(+d.i,1);touch();WK.render()}
  if(a==='submit')await submit();
  return}
 if(a!=='newfam'&&(!window.WKAdmin||!WKAdmin.ok())){if(['resume','approve','archive','pdfs','zip','dupok','cgsign','newcode','revokecode'].includes(a))WKAdmin.prompt('This needs the administrator.');return}
 if(a==='newfam'){if(!WKAdmin.isSet()){location.hash='enrollments';WK.render();return}WKAdmin.prompt('Start a registration for a new family. The tablet will be locked to the registration form.',async()=>{await enterRegMode(newReg())});return}
 if(a==='resume'){const r=await getReg(d.id);WK.modal(`<h3>Continue a registration</h3><p class="mute">Nothing from this registration is shown until the family code is accepted or you confirm the family's identity.</p>
  <form class="form" id="rsform"><label class="wide">Family code<input name="code" autocapitalize="characters" autocomplete="off" placeholder="XXXXX-XXXXX"></label>
  <p class="rgerr wide" id="rserr" role="alert"></p><div class="row wide"><button type="button" data-act="close">Cancel</button><button class="btn-go" type="submit">Open with the family code</button></div></form>
  <details class="wide"><summary><b>The family lost the code</b></summary><form class="form" id="rsid"><label class="rgcheck wide"><input type="checkbox" name="ok"> I checked the parent's photo ID in person, and the name matches a parent in this registration.</label><label class="wide">Your note (who, which ID)<input name="note" autocomplete="off"></label><div class="row wide"><button class="btn-blue" type="submit">Open after checking ID</button></div></form></details>`);
  $('#rsform').onsubmit=async e=>{e.preventDefault();const res=await checkFamilyCode(r,e.target.code.value);await putReg(r);
   if(res!=='ok'){$('#rserr').textContent={wrong:'That code is not right.',locked:'This code is locked after 5 wrong tries. Use the photo ID check below, then make a new code.',expired:'This code has expired. Use the photo ID check below.',none:'There is no active code. Use the photo ID check below.'}[res];return}
   r.history.push({at:Date.now(),what:'resumed with family code'});if(r.status==='submitted')r.status='in_progress';r.step=r.lastStep||1;await enterRegMode(r)};
  $('#rsid').onsubmit=async e=>{e.preventDefault();if(!e.target.ok.checked||e.target.note.value.trim().length<3){$('#rserr').textContent='Check the box and write a short note.';return}
   r.history.push({at:Date.now(),what:'resumed after director checked photo ID',note:e.target.note.value.trim()});if(r.recovery)r.recovery.revoked=true;if(r.status==='submitted')r.status='in_progress';r.step=r.lastStep||1;await enterRegMode(r)};return}
 if(a==='newcode'){const r=await getReg(d.id);const code=await newFamilyCode(r);await putReg(r);WK.modal(`<h3>New family code</h3><p>Give this code to the family. It is shown only once and works for 30 days. The old code no longer works.</p><p class="rgcode"><b>${esc(code)}</b></p><div class="row"><button type="button" class="btn-go" data-act="close">Done</button></div>`);WK.render();return}
 if(a==='revokecode'){const r=await getReg(d.id);if(r.recovery)r.recovery.revoked=true;r.history.push({at:Date.now(),what:'family code revoked'});await putReg(r);WK.render();return}
 if(a==='dupok'){const r=await getReg(d.id);r.dupsResolved=true;r.history.push({at:Date.now(),what:'duplicate warning reviewed: different children'});await putReg(r);WK.render()}
 if(a==='approve'){const r=await getReg(d.id);if(!confirm('Approve this registration? The child will NOT be added to attendance until Phase 8.'))return;r.status='approved';r.approvedAt=Date.now();r.history.push({at:Date.now(),what:'approved'});await putReg(r);WK.render()}
 if(a==='archive'){const r=await getReg(d.id);if(!confirm('Archive this registration? Nothing is deleted; it moves to Archived.'))return;r.prevStatus=r.status;r.status='archived';r.history.push({at:Date.now(),what:'archived'});await putReg(r);WK.render()}
 if(a==='pdfs'){const r=await getReg(d.id);const c=r.children.find(x=>x.id===d.c);b.disabled=true;b.textContent='Filling…';
  try{const out=await generate(r,c,d.l,true);const box=$('#gen-'+c.id);if(box)box.innerHTML=`<h4>Completed forms (${d.l==='es'?'Spanish':'English'})</h4><div class="row">${out.map((f,i)=>f.missing?`<span class="rgpill wait">${esc(f.name)}</span>`:`<button data-gdl="${i}">${esc(f.name)}</button>`).join('')}</div>`;window.__gen=out;
   WK.toast(out.length+' forms filled and stored in the child file.')}catch(e){WK.toast('Could not fill the forms: '+e.message)}finally{b.disabled=false;b.textContent=d.l==='es'?'Fill forms (Spanish)':'Fill forms (English)'}}
 if(a==='zip'){const r=await getReg(d.id);const c=r.children.find(x=>x.id===d.c);b.disabled=true;b.textContent='Preparing…';try{const n=await childZip(r,c);WK.toast('Child file ready ('+WK.fmtSize(n)+').')}catch(e){WK.toast('Could not make the child file: '+e.message)}finally{b.disabled=false;b.textContent='Download complete child file'}}
 if(a==='cgsign'){R=null;const r=await getReg(d.id);const c=r.children.find(x=>x.id===d.c);
  WK.modal(`<h3>Caregiver signature — CFS 428</h3><p class="mute">${esc(c.first+' '+c.last)}</p><label>Your name<input id="cgname" value="${esc(SET.providerName||'')}"></label><canvas id="sgpad" width="900" height="220"></canvas><div class="row"><button type="button" data-act="close">Cancel</button><button class="btn-go" type="button" id="cgsave">Save</button></div>`);
  SIG={drawn:false};setTimeout(()=>{padInit();$('#cgsave').onclick=async()=>{const png=trimmedPng($('#sgpad'));if(!png)return;r.caregiverSig=r.caregiverSig||{};r.caregiverSig[c.id]={png,name:$('#cgname').value,at:new Date().toISOString()};r.history.push({at:Date.now(),what:'caregiver signed CFS 428',child:c.id});await putReg(r);WK.modal('');WK.render()}},0)}
});
document.addEventListener('click',async ev=>{const b=ev.target.closest&&ev.target.closest('[data-verb2]');if(!b)return;if(!WKAdmin.ok()){WKAdmin.prompt('This needs the administrator.');return}
 const [rid,cid,k]=b.dataset.verb2.split('|');const r=await getReg(rid);const c=r.children.find(x=>x.id===cid);c.verify=c.verify||{};c.verify[k]=!c.verify[k];
 for(const u of c.uploads[k]||[])await WK.vault.vSetStatus(u.id,c.verify[k]?'verified':'unverified');r.history.push({at:Date.now(),what:(c.verify[k]?'checked ':'unchecked ')+k,child:cid});await putReg(r);WK.render()});
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-gdl]');if(!b||!window.__gen)return;const f=window.__gen[+b.dataset.gdl];const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([f.bytes],{type:'application/pdf'}));a.download=f.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)});

/* ---------------- routing ---------------- */
const ASYNC={};
function asyncView(key,fn){const st=ASYNC[key]||(ASYNC[key]={html:null,busy:false,skip:false});
 if(st.skip){st.skip=false;return st.html}
 if(!st.busy){st.busy=true;fn().then(h=>{st.busy=false;if(h!==st.html){st.html=h;if(location.hash.slice(1)===key){st.skip=true;WK.render()}}}).catch(e=>{st.busy=false;try{console.error('WKVIEW',key,e&&e.stack)}catch(_){}st.html=`<div class="empty"><h3>Could not open this</h3><p class="mute">${esc(e.message)}</p></div>`;if(location.hash.slice(1)===key){st.skip=true;WK.render()}})}
 return st.html??'<div class="empty"><h3>Opening…</h3></div>'}
window.WKRoute=h=>{const rm=inRegMode();
 if(rm){document.body.classList.add('regmode');if(h!=='register')try{history.replaceState(null,'','#register')}catch(e){}
  if(!R||R.id!==rm){getReg(rm).then(r=>{if(r){R=r;WK.render()}else{try{localStorage.removeItem(MODE_KEY)}catch(e){}document.body.classList.remove('regmode');WK.render()}});return regView()}
  return regView()}
 document.body.classList.remove('regmode');
 if(h==='register')return '<div class="empty"><h3>No registration is open</h3><p><a href="#enrollments">Registrations</a></p></div>';
 const gated=(key,what,fn)=>{if(!window.WKAdmin||!WKAdmin.ok())return WKAdmin.card(what);return asyncView(key,fn)};
 if(h==='enrollments')return gated(h,'Registrations',vEnrollments);
 if(h.startsWith('enroll-'))return gated(h,'Registrations',()=>vEnroll(h.slice(7)));
 if(h.startsWith('inspect-')){const [rid,cid]=h.slice(8).split(/-(?=k)/);return gated(h,'Child files',()=>vInspect(rid,cid))}
 if(h==='enrollsettings')return WKAdmin.ok()?vSettings():WKAdmin.card('Enrollment settings');
 if(h==='doclibrary')return gated(h,'Paperwork library',vLibrary);
 if(h==='backup'&&!WKAdmin.ok())return WKAdmin.card('Backup & Restore');
 if(h==='upload'&&!WKAdmin.ok())return WKAdmin.card('Upload files');
 if(h==='adminsettings')return `<div class="head"><h2>Administrator</h2></div>${WKAdmin.ok()?WKAdmin.settingsHTML():WKAdmin.card('Administrator settings')}`;
 return null};
let pendingCount=0;
async function refreshCount(){try{const rs=await allRegs();const n=rs.filter(r=>r.status==='submitted'&&r.seen===false).length;const due=rs.filter(r=>r.status!=='archived').flatMap(r=>r.children.map(c=>examExpiry((c.verify||{}).examDate))).filter(x=>x&&daysUntil(x)<=30).length;
 if(n!==pendingCount||due!==refreshCount.due){pendingCount=n;refreshCount.due=due;const h=location.hash.slice(1)||'today';if(h==='today'||h==='kids')WK.render()}}catch(e){}}
setInterval(refreshCount,4000);refreshCount();
window.WKAfter=h=>{if(inRegMode())return;
 if(h==='today'||h===''||h==='kids'){const head=document.querySelector('#app .head');if(head&&!document.getElementById('regbar')){const bar=document.createElement('div');bar.id='regbar';bar.className='regbar';
  bar.innerHTML=`${pendingCount?`<a href="#enrollments" class="regnew"><b>${pendingCount}</b> <span>${pendingCount>1?'new registrations to review':'new registration to review'}</span></a>`:''}${refreshCount.due?`<a href="#enrollments" class="regnew regdue"><b>${refreshCount.due}</b> <span>${refreshCount.due>1?'health exams expire within 30 days':'health exam expires within 30 days'}</span></a>`:''}<button type="button" class="btn-go" data-rg="newfam">Register New Family</button><a href="#enrollments"><button type="button">Registrations</button></a>`;head.after(bar)}}};

/* settings sheet: links to the new admin areas */
window.WKSettingsExtra=()=>`<div class="row rgsetlinks"><button type="button" data-goto="enrollments">Registrations</button><button type="button" data-goto="enrollsettings">Enrollment settings</button><button type="button" data-goto="doclibrary">Paperwork library</button><button type="button" data-goto="adminsettings">Administrator</button></div>`;
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-goto]');if(!b)return;WK.modal('');location.hash=b.dataset.goto});

if(inRegMode())document.body.classList.add('regmode');
setTimeout(()=>WK.render(),0);
window.WKReg={completedBytes,contentRecord,needsStamp,relLabel,saveSet,RELS,genericValues,kidFromReg:(r,c)=>({id:c.id,first:c.first,last:c.last,dob:c.dob,room:'',parents:r.guardians.map(gName).filter(Boolean).join(', '),phone:(r.guardians[0]||{}).cell||'',pickups:pickFor(r,c).map(p=>p.name).join(', '),notes:[c.health.allergies,c.health.diet].filter(Boolean).join('. '),payer:r.payer==='ccap'?'ccap':'',caseNo:r.ccapCase||'',docs:[],enrollId:r.enrollmentId}),allRegs,getReg,putReg,checklist,statusOf,valuesFor,generate,lateFeeFor,settings:()=>SET,needsFor,REMOTE_REGISTRATION,_open:()=>R};

/* Spanish for the admin pages comes through the app's dictionary */
WK.addES({"Tap Register New Family to start one on this tablet.": "Toque Inscribir una familia nueva para empezar una en esta tableta.", "A first charge, then an amount per minute (as in the contract)": "Un primer cargo y luego una cantidad por minuto (como en el contrato)", "Agreement approved for parents (available after the fees are confirmed)": "Contrato aprobado para los padres (disponible cuando se confirmen las cuotas)", "Annual registration fee": "Cuota anual de inscripción", "Annual fee due": "Fecha de la cuota anual", "After how many months enrolled": "Después de cuántos meses inscrito", "Allow typed signatures": "Permitir firmas escritas", "Billing and vacation": "Cobros y vacaciones", "Billing cycle": "Ciclo de cobro", "Billing terms confirmed": "Términos de cobro confirmados", "Business name": "Nombre del negocio", "Birth Certificate 30-Day Notice": "Aviso de 30 días del acta de nacimiento", "CFS 581 receipt in Spanish": "Recibo CFS 581 en español", "CFS 600 health exam in Spanish": "Examen de salud CFS 600 en español", "Confirmed": "Confirmado", "Confirmed by the director": "Confirmado por la directora", "Contrato de inscripción (Spanish) — waiting for fee confirmation": "Contrato de inscripción (español) — esperando confirmación de cuotas", "Currently used by Billing:": "Lo que usa Cobros ahora:", "the existing rule in Settings": "la regla actual de Ajustes", "this rule, starting": "esta regla, a partir del", "Day care center": "Centro de cuidado infantil", "Day care home": "Hogar de cuidado infantil", "Group day care home": "Hogar de cuidado infantil en grupo", "Daycare address": "Dirección de la guardería", "Daycare": "Guardería", "Days before this keep the current rule, so past bills never change.": "Los días antes de esta fecha siguen con la regla actual, así que los cobros pasados nunca cambian.", "Discipline Policy": "Política de disciplina", "Emergency Card": "Tarjeta de emergencia", "Emergency Medical Plan": "Plan de emergencia médica", "Enrollment Agreement": "Contrato de inscripción", "Enrollment Agreement (English) — waiting for fee confirmation": "Contrato de inscripción (inglés) — esperando confirmación de cuotas", "Enrollment Application": "Solicitud de inscripción", "English contract: $250; Spanish: amount missing": "Contrato en inglés: $250; en español: falta la cantidad", "English: $25; Spanish: missing": "Inglés: $25; español: falta", "English: $400; Spanish: missing": "Inglés: $400; español: falta", "English: 1 week after one full year. Spanish: not mentioned.": "Inglés: 1 semana después de un año completo. Español: no se menciona.", "English: 10 days. Spanish: left blank.": "Inglés: 10 días. Español: en blanco.", "English: each September 1; Spanish: missing": "Inglés: cada 1 de septiembre; español: falta", "English: monthly. Spanish: weekly or monthly (circle one).": "Inglés: mensual. Español: semanal o mensual (encierre uno).", "Example with these numbers:": "Ejemplo con estos números:", "Fees": "Cuotas", "Files": "Archivos", "Form": "Formulario", "Forms used in registration": "Formularios usados en la inscripción", "Free vacation weeks per year": "Semanas de vacaciones gratis por año", "How it is charged": "Cómo se cobra", "Languages": "Idiomas", "Late Pick-Up Policy": "Política de recogida tardía", "Late pick-up fee": "Cargo por recogida tardía", "Legal name on the license": "Nombre legal en la licencia", "License type": "Tipo de licencia", "Missing paperwork": "Papeles que faltan", "Monthly": "Mensual", "Weekly": "Semanal", "Not confirmed": "Sin confirmar", "Not confirmed yet": "Todavía sin confirmar", "Nothing here reaches parents or bills until it is marked confirmed. The supplied contracts disagree (see below), so every amount starts empty.": "Nada de esto llega a los padres ni a los cobros hasta que se marque como confirmado. Los contratos no coinciden (vea abajo), así que todas las cantidades empiezan vacías.", "Open EN": "Abrir inglés", "Open ES": "Abrir español", "Original files, bundled with the app. Their wording, form numbers and revision dates are never changed. The current official versions on the state's forms page match these revisions (checked December 2026).": "Archivos originales incluidos en la app. Su texto, números de formulario y fechas de revisión nunca se cambian. Las versiones oficiales actuales en la página de formularios del estado coinciden con estas revisiones (revisado en diciembre de 2026).", "Parent Handbook": "Manual para padres", "Parental consent forms": "Formularios de consentimiento", "Payment due (days)": "Pago vence (días)", "Per how many minutes": "Por cuántos minutos", "Placeholders only. Uploading a document here stores it for review; it is not marked complete and is not shown to parents until it is set up in Phase 7.": "Solo marcadores. Subir un documento aquí lo guarda para revisión; no se marca como completo ni se muestra a los padres hasta prepararlo en la Fase 7.", "Provider named on CFS 593 (\"This authorizes…\")": "Proveedor nombrado en el CFS 593 («Este documento autoriza a…»)", "Registration fee": "Cuota de inscripción", "Same amount for every block of minutes (how the app charges today)": "La misma cantidad por cada bloque de minutos (como cobra la app hoy)", "School Supply List": "Lista de útiles escolares", "Security deposit": "Depósito de seguridad", "Separate from the business name. The supplied policies say \"our center\"; confirm the license type.": "Aparte del nombre del negocio. Las políticas dicen «nuestro centro»; confirme el tipo de licencia.", "Shown to parents only when confirmed": "Se muestra a los padres solo cuando esté confirmado", "Spanish": "Español", "English, Spanish": "Inglés, español", "Special-event fee": "Cuota de eventos especiales", "Starts on": "Empieza el", "Statement sent how many days before due": "Cuántos días antes se envía el estado de cuenta", "Status": "Estado", "The English and Spanish contracts differ on fees, billing, vacation, babysitting and mediation. Neither is shown to parents. When your mother confirms the terms, a corrected agreement in both languages will be prepared for her approval.": "Los contratos en inglés y español no coinciden en cuotas, cobros, vacaciones, niñera y mediación. Ninguno se muestra a los padres. Cuando se confirmen los términos, se preparará un contrato corregido en ambos idiomas para su aprobación.", "The app also locks when the tablet sleeps, when another app is opened, and when the page is reloaded. After 5 wrong PINs it pauses, and each further wrong PIN doubles the pause (up to 60 minutes).": "La app también se bloquea cuando la tableta se duerme, cuando se abre otra app y cuando se recarga la página. Después de 5 PIN incorrectos hace una pausa, y cada PIN incorrecto adicional duplica la pausa (hasta 60 minutos).", "Transportation Consent": "Consentimiento de transporte", "Tuition": "Colegiatura", "Upload": "Subir", "Use it in Billing": "Usarla en Cobros", "Vacation terms confirmed": "Vacaciones confirmadas", "internal": "interno", "no revision date": "sin fecha de revisión", "Child File Checklist": "Lista del expediente del niño", "CFS 428 Application/Record of Child Information": "CFS 428 Expediente de información del niño", "CFS 581 Verification of Receipt": "CFS 581 Verificación de recibo", "CFS 593 Consents to Day Care Providers": "CFS 593 Consentimientos para proveedores de cuidado diurno", "CFS 1050-51 Summary of Licensing Standards": "CFS 1050-51 Resumen de las normas de licenciamiento", "CFS 600 Certificate of Child Health Examination (for the doctor)": "CFS 600 Certificado de examen de salud (para el médico)", "CFS 600-3/S Autorización para divulgar información (only when records are shared)": "CFS 600-3/S Autorización para divulgar información (solo cuando se comparten registros)", "Restore from backup": "Restaurar desde respaldo", "Send the file to the computer with AirDrop, or a USB cable and the Files app.": "Mande el archivo a la computadora con AirDrop, o con un cable USB y la app Archivos.", "This tablet has never been backed up. Back up now and save the file to the external drive.": "Esta tableta nunca se ha respaldado. Respalde ahora y guarde el archivo en el disco externo.", ", choose the drive, tap": ", elija el disco y toque", ", choose the file and type the password or recovery key.": ", elija el archivo y escriba la contraseña o la clave de recuperación.", ", then": " y luego", ". When Safari asks, tap": ". Cuando Safari pregunte, toque", "A safety copy is kept, so": "Se guarda una copia de seguridad, así que", "Press and hold the backup file, tap": "Mantenga presionado el archivo de respaldo, toque", "app, then": ", y luego", "can put things back.": "puede regresar todo.", "on the iPad.": "en el iPad.", "Downloads": "Descargas", "Move": "Mover", "Toca": "Toque", "new registration to review": "inscripción nueva para revisar", "new registrations to review": "inscripciones nuevas para revisar", "health exam expires within 30 days": "examen de salud vence en 30 días", "health exams expire within 30 days": "exámenes de salud vencen en 30 días", "Checklist item": "Elemento de la lista", "Details": "Detalles", "Children": "Niños", "Updated": "Actualizado", "Family code": "Código familiar", "Possible duplicate": "Posible duplicado", "These are different children": "Son niños diferentes", "Check the family's documents": "Revisar los documentos de la familia", "Signatures": "Firmas", "Exam date": "Fecha del examen", "Caregiver signature on the CFS 428": "Firma de la proveedora en el CFS 428", "Emergency": "Emergencia", "May pick up": "Pueden recoger", "NOT allowed": "NO autorizado", "Parents only": "Solo los padres", "Approving never adds the child to attendance by itself. That connection is Phase 8, and it will keep this reserved child ID.": "Aprobar nunca agrega al niño a la asistencia por sí solo. Esa conexión es la Fase 8 y mantendrá este número de niño reservado.", "Continue a registration": "Continuar una inscripción", "Check that this is the same family before opening their answers.": "Confirme que es la misma familia antes de abrir sus respuestas.", "A child's date of birth": "Fecha de nacimiento de un niño", "Last 4 digits of a parent's phone": "Últimos 4 dígitos del teléfono de un padre", "Open for the family": "Abrir para la familia", "or": "o", "That does not match this registration.": "Eso no coincide con esta inscripción.", "Child file ready": "Expediente listo", "Save the child file": "Guardar el expediente", "Print": "Imprimir", "Inspection view": "Vista de inspección", "← Back": "← Atrás"});
WK.addES({'Registrations':'Inscripciones','Register New Family':'Inscribir una familia nueva','Enrollment settings':'Ajustes de inscripción','Paperwork library':'Biblioteca de papeles','Administrator':'Administradora','Open':'Abrir',
 'Registrations are kept on this tablet only. Online registration links are switched off.':'Las inscripciones se guardan solo en esta tableta. Los enlaces en línea están apagados.','No registrations yet':'Aún no hay inscripciones',
 'Not started':'Sin empezar','In progress':'En progreso','Missing information':'Falta información','Ready for review':'Lista para revisar','Approved':'Aprobada','Active':'Activa','Archived':'Archivada','New':'Nueva',
 'Inspection view':'Vista de inspección','Fill forms (English)':'Llenar formularios (inglés)','Fill forms (Spanish)':'Llenar formularios (español)','Download complete child file':'Descargar expediente completo',
 'Done':'Listo','Missing':'Falta','Needs your check':'Necesita su revisión','Waiting on paperwork':'Esperando papeles','Waiting on approval':'Esperando aprobación','Not applicable':'No aplica',
 'Mark checked':'Marcar revisado','Unmark':'Desmarcar','Approve registration':'Aprobar inscripción','Add to the class (Phase 8)':'Agregar a la clase (Fase 8)','Archive (keeps everything)':'Archivar (guarda todo)',
 'Continue with the family…':'Continuar con la familia…','← All registrations':'← Todas las inscripciones','← Registrations':'← Inscripciones','Sign as caregiver':'Firmar como proveedora','History':'Historial','Family':'Familia'});
})();
