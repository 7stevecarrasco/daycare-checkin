/* Wise Kids Center — Phase 8: enrollment approval, scheduled start, roster, billing and CCAP links, activity history.
   One child ID everywhere: the ID reserved at registration becomes the roster ID. Nothing here charges money or
   turns on CCAP by itself; each of those is a separate, confirmed step by the director. */
(function(){
'use strict';
const WK=window.WK,WKR=window.WKReg,WKT=()=>window.WKTpl;if(!WK||!WKR)return;
const esc=WK.esc,tr=WK.tr,$=s=>document.querySelector(s);
const ACT_KEY='daycare-'+WK.env+'-activity';
const S=()=>WK.S;
const kidsOff=()=>(S().kidsOff=S().kidsOff||[]);
const fees=()=>(S().fees=S().fees||[]);
const L=(en,es)=>WK.lang()==='es'?es:en;
const fmtD=s=>{const m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[2]+'/'+m[3]+'/'+m[1]:(s||'')};

/* ---------- the daycare's own clock: dates follow the configured time zone, not the tablet's ---------- */
const tz=()=>(WKR.settings().timeZone)||'America/Chicago';
function todayTZ(at=Date.now()){const p=new Intl.DateTimeFormat('en-CA',{timeZone:tz(),year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(at));const g=t=>p.find(x=>x.type===t).value;return g('year')+'-'+g('month')+'-'+g('day')}
let NOW=null;const now=()=>NOW??Date.now();          // tests can move the clock; the app never does
const today=()=>todayTZ(now());

/* ---------- local activity history (not a tamper-proof audit log) ---------- */
function acts(){try{return JSON.parse(localStorage.getItem(ACT_KEY)||'[]')}catch(e){return []}}
function act(what,id,detail){const a=acts();a.push({at:new Date(now()).toISOString(),what,id:id||'',detail:detail||'',by:(WKR.settings().providerName||'Administrator (PIN)')});
 while(a.length>5000)a.shift();try{localStorage.setItem(ACT_KEY,JSON.stringify(a))}catch(e){}}

/* ---------- roster: scheduled, inactive, withdrawn and archived children live off today's roster ---------- */
function allKids(){return S().kids.concat(kidsOff())}
function placeKid(k){const s=S();const t=today();
 const onRoster=(k.status||'active')==='active'&&(!k.startDate||k.startDate<=t)&&(!k.endDate||k.endDate>=t);
 s.kids=s.kids.filter(x=>x.id!==k.id);s.kidsOff=kidsOff().filter(x=>x.id!==k.id);
 if(onRoster)s.kids.push(k);else s.kidsOff.push(k);return onRoster}
let ticking=false;
async function tick(){if(ticking)return;ticking=true;try{const t=today();let changed=0;
 for(const k of allKids().slice()){
  if(k.status==='scheduled'&&k.startDate&&k.startDate<=t){k.status='active';(k.statusLog=k.statusLog||[]).push({at:new Date(now()).toISOString(),to:'active',why:'start date reached'});act('enrollment activated',k.id,'start date '+k.startDate);placeKid(k);changed++}
  else if(k.status==='active'&&k.endDate&&k.endDate<t){k.status='withdrawn';(k.statusLog=k.statusLog||[]).push({at:new Date(now()).toISOString(),to:'withdrawn',why:'withdrawal date passed'});act('child withdrawn',k.id,'last day '+k.endDate);placeKid(k);changed++}
  else if(k.status==='active'&&k.startDate&&k.startDate>t){k.status='scheduled';placeKid(k);changed++}}
 /* finish an approval that was interrupted by a reload */
 for(const r of await WKR.allRegs())for(const c of r.children)if(c.enroll&&c.enroll.op){await finishApproval(r,c);changed++}
 if(changed){WK.save();refresh()}}finally{ticking=false}}
setInterval(tick,30000);setTimeout(tick,800);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});

/* ---------- enrollment status per child (separate from document completion) ---------- */
const EST={draft:['Draft','Borrador','#eef0f4'],submitted:['Submitted','Enviada','#e0ebff'],under_review:['Under review','En revisión','#e0ebff'],missing_info:['Missing information','Falta información','#ffd9cf'],
 awaiting_docs:['Awaiting documents','Esperando documentos','#fff1c2'],ready:['Ready for approval','Lista para aprobar','#d8f3e3'],approved:['Approved','Aprobada','#cfe3ff'],scheduled:['Scheduled to start','Programado para empezar','#e5dbff'],
 active:['Active','Activo','#d8f3e3'],inactive:['Temporarily inactive','Inactivo por ahora','#eef0f4'],withdrawn:['Withdrawn','Retirado','#eee'],archived:['Archived','Archivado','#eee']};
const ebadge=s=>`<span class="rgbadge" style="background:${(EST[s]||['','','#eee'])[2]}">${esc(L(...(EST[s]||[s,s]).slice(0,2)))}</span>`;
function kidOf(id){return allKids().find(k=>k.id===id)}

/* ---------- what must be true before a child can start (Phase 9) ----------
   Classes: before = required before attendance (legal, never waivable)
            deadline = required within a deadline after enrollment
            circumstance = required only when something applies (legal when it applies, never waivable)
            policy = required by daycare policy (an exception needs a written reason)
            optional
            awaiting = waiting for the licensing representative to confirm
   Rules checked for licensed DAY CARE HOMES: 23 Ill. Adm. Code Part 2007 (Illinois Department of Early Childhood).
   Group day care homes (Part 2009) and centers (Part 2008) have NOT been reviewed: everything is held for licensing confirmation.
   This is administrative tracking, never a licensing compliance determination. */
const RCLS={before:['Required before attendance','Obligatorio antes de asistir','#ffd9cf'],deadline:['Required within a deadline','Obligatorio dentro de un plazo','#fff1c2'],
 circumstance:['Required in specific circumstances','Obligatorio en ciertos casos','#ffe3cc'],policy:['Required by daycare policy','Obligatorio por política de la guardería','#e6ecff'],
 optional:['Optional','Opcional','#eef1f5'],awaiting:['Awaiting licensing confirmation','En espera de confirmación de licencia','#efe2ff']};
const lic=()=>{const s=WKR.settings();const L0=s.license||{};return {type:s.classification||'unconfirmed',confirmed:!!L0.confirmed&&s.classification&&s.classification!=='unconfirmed',esig:!!L0.esig,transports:L0.transports||'unknown'}};
const LIVE=()=>WK.env==='live';
function requirements(r,c,ev){const rows=ev?ev.rows:[];const row=k=>rows.find(x=>x.key===k)||{};const sigs=c.sigs||{};const li=lic();
 const start=(c.enroll&&c.enroll.approvedStart)||c.startDate||'';const out=[];const paper=(c.enroll&&c.enroll.paper)||{};const ex=(c.enroll&&c.enroll.exceptions)||{};
 const testOK=!LIVE()&&!!r.fictional;   // e-signatures count only on fictional test records until licensing confirms them
 const home=li.type==='home';
 /* signature-based item: done by verified paper/upload, or by e-signature where e-signatures are accepted */
 const signed=(k,sigKeys,rowKey)=>{const rw=row(rowKey||k);if(paper[k])return {ok:true,how:'paper'};if(rw.status==='verified')return {ok:true,how:'verified'};
  const es=(sigKeys||[]).some(x=>(sigs[x]||[]).length)||rw.status==='signed'||rw.status==='expiring';
  if(es)return li.esig?{ok:true,how:'esig'}:testOK?{ok:true,how:'esig-test'}:{ok:false,how:'esig-unconfirmed'};
  return {ok:false,how:rw.status==='missing_template'?'no-template':'missing'}};
 const add=(key,cls,label,rule,st,extra)=>out.push(Object.assign({key,cls,label,rule:rule||'',ok:!!st.ok,how:st.how||'',mandatory:cls==='before'||cls==='circumstance'},extra||{}));
 const R=x=>home?x:L('rule for this license type not reviewed','norma de este tipo de licencia no revisada');
 const health=row('cfs600');const exam=health.doc&&health.doc.dateOn;
 add('cfs600','before',L('Medical report (CFS 600): on file, signed by the health professional and checked by the director','Informe médico (CFS 600): archivado, firmado por el profesional de salud y revisado por la directora'),R('2007.12(b)(2), 2007.14(c)'),{ok:health.status==='verified'||health.status==='expiring',how:health.status||'missing'});
 if(exam&&start){const six=new Date(start+'T12:00');six.setMonth(six.getMonth()-6);if(new Date(exam+'T12:00')<six)add('cfs600date','before',L('Medical report is dated more than 6 months before the start date','El informe médico tiene fecha de más de 6 meses antes del inicio'),R('2007.14(c)'),{ok:false,how:'too-old'})}
 add('cfs428','before',L('Child information record (CFS 428)','Expediente de información del niño (CFS 428)'),R('2007.12(b)(3), 2007.24'),signed('cfs428',[],'cfs428'));
 add('cfs593e','before',L('Consent for emergency medical care (CFS 593)','Consentimiento para atención médica de emergencia (CFS 593)'),R('2007.24'),signed('cfs593e',['c593.emergency'],'cfs593'));
 add('late','before',L('Late pick-up policy signed by the parent','Política de recogida tardía firmada por el padre/madre'),R('2007.12(h)'),signed('late',[],'late'));
 add('cfs581','before',L('Receipt of the licensing standards summary (CFS 581)','Recibo del resumen de normas de licencia (CFS 581)'),R('2007.24'),signed('cfs581',[],'cfs581'));
 add('discipline','before',L('Behavior support (discipline) policy given to the parents','Política de apoyo de conducta (disciplina) entregada a los padres'),R('2007.12(j)'),signed('discipline',[],'discipline'));
 add('notice30','before',L('Written 30-day notice about the birth certificate, given at enrollment','Aviso escrito de 30 días sobre el acta de nacimiento, entregado al inscribir'),R('2007.12(b)(3)'),signed('notice30',[],'notice30'));
 const pk=(r.pickups||[]).some(p=>p.name&&!(p.notFor||[]).includes(c.id));
 add('cfs593p','circumstance',L('Written list of people allowed to pick up (CFS 593)','Lista escrita de personas autorizadas para recoger (CFS 593)'),R('2007.12(d)–(f)'),pk?signed('cfs593p',['c593.pickup'],'cfs593'):{ok:true,how:'na'},{applies:pk,why:pk?'':L('Only the parents pick up','Solo los padres recogen')});
 const meds=(c.health||{}).meds==='yes';
 add('meds','circumstance',L('Written permission for medicine','Permiso escrito para medicinas'),R('2007.14(e), 2007.24'),meds?signed('meds',['c593.rxMed','c593.otcMed']):{ok:true,how:'na'},{applies:meds,why:meds?'':L('The family said no medicine at daycare','La familia dijo que no hay medicinas en la guardería')});
 const tr=li.transports;
 if(tr==='unknown')add('transport','awaiting',L('Transportation consent — does the daycare ever drive children?','Consentimiento de transporte — ¿la guardería lleva niños en auto?'),R('2007.24'),signed('transport',['tpl:transport'],'transport'),{applies:true});
 else add('transport','circumstance',L('Transportation consent (the daycare drives children)','Consentimiento de transporte (la guardería lleva niños en auto)'),R('2007.24'),tr==='yes'?signed('transport',['tpl:transport'],'transport'):{ok:true,how:'na'},{applies:tr==='yes',why:tr==='yes'?'':L('The daycare does not drive children','La guardería no lleva niños en auto')});
 const restr=(r.restrictions||[]).some(p=>p.name);
 add('custody','policy',L('Court order or custody papers','Orden judicial o papeles de custodia'),L('daycare policy when someone is not allowed','política cuando alguien no está autorizado'),restr?{ok:['verified','uploaded'].includes(row('custody').status),how:row('custody').status}:{ok:true,how:'na'},{applies:restr,why:restr?L('Someone is listed as not allowed to pick up','Hay alguien en la lista de no autorizados'):L('No one is listed as not allowed','No hay nadie en la lista de no autorizados')});
 const bc=row('birth');add('birth','deadline',L('Birth certificate (copy made, original returned)','Acta de nacimiento (copia hecha, original devuelto)'),R('2007.12(b)(3)'),{ok:['verified','uploaded'].includes(bc.status),how:bc.status},{due:start?addDays(start,30):'',dueDays:30});
 add('medical','awaiting',L('Emergency Medical Plan (daycare form)','Plan de emergencia médica (formulario de la guardería)'),L('licensing to confirm if this is the plan in 2007.14','licencia debe confirmar si es el plan de 2007.14'),signed('medical',[],'medical'));
 add('emergencycard','awaiting',L('Emergency Card (daycare form, may repeat CFS 593)','Tarjeta de emergencia (formulario de la guardería, puede repetir el CFS 593)'),L('document not supplied yet','documento todavía no entregado'),signed('emergencycard',[],'emergencycard'));
 for(const [k,en,es] of [['agreement','Enrollment Agreement (inactive until approved)','Contrato de inscripción (inactivo hasta aprobarlo)'],['handbook','Parent Handbook acknowledgment','Acuse de recibo del Manual para padres'],['application','Enrollment Application','Solicitud de inscripción']])
  add(k,'policy',L(en,es),L('daycare policy','política de la guardería'),signed(k,[],k));
 add('immun','optional',L('Immunization record (supporting; the CFS 600 must show immunizations)','Registro de vacunas (apoyo; el CFS 600 debe mostrar las vacunas)'),'',{ok:['verified','uploaded'].includes(row('immun').status),how:row('immun').status});
 add('consent','optional',L('Photo and topical-product permissions (unchecked unless the parent says yes)','Permisos de fotos y productos tópicos (sin marcar salvo que el padre diga sí)'),'',{ok:true,how:'optional'});
 for(const o of out){if(o.cls==='policy'&&!o.ok&&o.applies!==false&&ex[o.key])o.excepted=ex[o.key];if(!home&&['before','circumstance','deadline'].includes(o.cls))o.unreviewed=true}
 return out}
function addDays(d,n){const t=new Date(d+'T12:00');t.setDate(t.getDate()+n);return t.toISOString().slice(0,10)}
/* does this item stop approval? legal items can never be waived; awaiting items stop production approval only */
function blocks(o){if(o.ok)return false;if(o.cls==='before'||o.cls==='circumstance')return o.applies!==false;if(o.cls==='policy')return o.applies!==false&&!o.excepted;if(o.cls==='awaiting')return LIVE();return false}
function globalBlocks(){const li=lic(),out=[];
 if(!li.confirmed)out.push({key:'license',cls:'before',ok:false,global:true,mandatory:true,label:L('License type not confirmed in Office → Setup','Tipo de licencia no confirmado en Oficina → Configuración'),rule:L('production approval is locked until it is','la aprobación real queda bloqueada hasta confirmarlo')});
 return out}
function blockers(reqs){const own=reqs.filter(blocks);return LIVE()?globalBlocks().concat(own):own}

/* consent decisions that look inconsistent: flagged for the director, never changed */
function consentFlags(c){const a=c.answers||{},s=c.sigs||{},out=[];const yn=k=>a[k]||'';
 if(yn('c593.trips')&&yn('consent.trips')&&yn('c593.trips')!==yn('consent.trips'))out.push(L('Field trips: CFS 593 says “'+yn('c593.trips')+'” but the daycare consent says “'+yn('consent.trips')+'”.','Salidas: el CFS 593 dice «'+yn('c593.trips')+'» pero el consentimiento de la guardería dice «'+yn('consent.trips')+'».'));
 if((s['tpl:transport']||[]).length&&yn('c593.trips')==='no')out.push(L('Transportation consent is signed, but field trips were declined on CFS 593. Confirm what travel is allowed.','Firmó el consentimiento de transporte, pero rechazó las salidas en el CFS 593. Confirme qué traslados se permiten.'));
 if(yn('consent.topical')==='yes'&&yn('c593.otcMed')==='no')out.push(L('Topical products (like sunscreen) allowed, but over-the-counter medicine declined on CFS 593. Both stay as answered; check they match what the family wants.','Permitió productos tópicos (como bloqueador), pero rechazó medicinas sin receta en el CFS 593. Quedan como contestó; revise que sea lo que quiere la familia.'));
 if((s['medical']||[]).length&&!(s['c593.emergency']||[]).length)out.push(L('Emergency Medical Plan signed, but the CFS 593 emergency consent is not signed.','Firmó el Plan de emergencia médica, pero no el consentimiento de emergencia del CFS 593.'));
 return out}

/* ---------- approval: repeat-safe, survives a reload in the middle ---------- */
async function approve(r,c,form){if(approve.busy)return;approve.busy=true;try{
 c.enroll=c.enroll||{};if(c.enroll.approvedAt&&kidOf(c.id)){WK.toast(L('Already approved.','Ya está aprobada.'));return}
 Object.assign(c.enroll,{approvedStart:form.start,schedule:form.schedule,approvedBy:form.by||'Administrator (PIN)',op:{at:new Date(now()).toISOString(),token:Math.random().toString(36).slice(2)}});
 await WKR.putReg(r);await finishApproval(r,c);WK.toast(L('Enrollment approved.','Inscripción aprobada.'))}finally{approve.busy=false}}
async function finishApproval(r,c){const e=c.enroll;let k=kidOf(c.id);const fresh=!k;
 const base=WKR.kidFromReg(r,c);
 if(!k){k=Object.assign(base,{fictional:!!r.fictional,createdFrom:r.id})}
 const guards=r.guardians.filter(g=>g.first||g.last);
 Object.assign(k,{first:c.first,last:c.last,dob:c.dob,startDate:e.approvedStart,status:e.approvedStart<=today()?'active':'scheduled',enrollId:r.enrollmentId,
  schedule:e.schedule,parents:base.parents,phone:base.phone,pickups:r.pickups.filter(p=>p.name&&!(p.notFor||[]).includes(c.id)).map(p=>p.name).join(', '),
  pickupAlert:r.restrictions.some(p=>p.name),notes:base.notes,familyId:r.familyId||r.id});
 (k.statusLog=k.statusLog||[]).push({at:new Date(now()).toISOString(),to:k.status,why:'approved'});
 placeKid(k);WK.save();
 e.approvedAt=e.approvedAt||new Date(now()).toISOString();delete e.op;
 if(r.status!=='approved'){r.status='approved';r.approvedAt=Date.now()}r.history.push({at:Date.now(),what:'enrollment approved',child:c.id,start:e.approvedStart});
 await WKR.putReg(r);
 /* keep the signed originals as they were signed */
 try{for(const lang of new Set(Object.values(c.sigs||{}).flat().map(s=>s.lang||'en')))await WKR.generate(r,c,lang,true)}catch(x){}
 act(fresh?'enrollment approved':'approval finished after reload',c.id,'start '+e.approvedStart+(k.status==='scheduled'?' (scheduled)':' (active)'))}

/* ---------- billing: configured first, switched on separately, never before its date ---------- */
const FEE_KEYS=[['registration','Registration fee','Cuota de inscripción'],['annual','Annual registration fee','Cuota anual de inscripción'],['deposit','Security deposit','Depósito de garantía'],['specialEvent','Special-event fee','Cuota de evento especial']];
function approvedFee(key){const f=WKR.settings().fees[key];return f&&f.approved&&+f.amount>0?+f.amount:null}
function activateBilling(k,cfg){if(!cfg.rateType||!(+cfg.rate>=0)||!cfg.from)throw new Error(L('Choose the rate, amount and first billing date.','Elija la tarifa, el monto y la primera fecha de cobro.'));
 const prev={rateType:k.rateType,rate:k.rate,billingFrom:k.billingFrom};
 Object.assign(k,{rateType:cfg.rateType,rate:+cfg.rate,billingFrom:cfg.from,billing:Object.assign({},cfg,{activatedAt:new Date(now()).toISOString(),terms:JSON.parse(JSON.stringify(WKR.settings().fees))})});
 let added=0;for(const [key,en] of FEE_KEYS){if(!cfg.fees||!cfg.fees[key])continue;const amt=approvedFee(key);if(amt==null)continue;
  const due=cfg.feeDates&&cfg.feeDates[key]||cfg.from;const id='fee-'+k.id+'-'+key+'-'+(key==='annual'?due.slice(0,4):'once');
  if(fees().some(x=>x.id===id&&!x.removed))continue;fees().push({id,kid:k.id,type:key,label:en,amount:amt,date:due,created:new Date(now()).toISOString(),fictional:!!k.fictional});added++}
 WK.save();act('billing activated',k.id,cfg.rateType+' '+cfg.rate+' from '+cfg.from+(added?' · '+added+' one-time fee(s)':''));return{prev,added}}
function activateCcap(k,c){if(!c.caseNo||!c.from)throw new Error(L('Enter the case number and the approval start date from the CCAP certificate.','Escriba el número de caso y la fecha de aprobación del certificado de CCAP.'));
 Object.assign(k,{payer:'ccap',caseNo:c.caseNo,copay:+c.copay||0,ccapRate:+c.rate||0,ccapDays:+c.days||5,ccapFrom:c.from,ccapTo:c.to||'',ccapConfirmedAt:new Date(now()).toISOString()});WK.save();act('CCAP settings activated',k.id,'case '+c.caseNo+' from '+c.from)}

/* late pick-up: every switched-on policy is kept with its start date, so older days keep the older rule */
const lateHist=()=>{const s=WKR.settings();return s.lateHistory=s.lateHistory||[]};
const prevLate=window.WKLateFee;
window.WKLateFee=(min,day,unit,amt)=>{const h=lateHist().filter(x=>x.effective<=day).sort((a,b)=>a.effective.localeCompare(b.effective));const r=h[h.length-1];
 if(r)return lateFee(min,r.rule);return prevLate?prevLate(min,day,unit,amt):Math.ceil(min/unit)*amt};
function lateFee(min,rule){if(!(min>0))return 0;if(rule.method==='initial'){const a=+rule.initialAmt||0,m=+rule.initialMin||0,p=+rule.perMinAmt||0;return Math.round((a+Math.max(0,min-m)*p)*100)/100}
 const u=Math.max(1,+rule.flatMin||1);return Math.round(Math.ceil(min/u)*(+rule.flatAmt||0)*100)/100}
function switchOnLate(rule,effective){if(!effective)throw new Error('date');const h=lateHist();if(h.some(x=>x.effective===effective))throw new Error(L('A policy already starts on that date.','Ya hay una política que empieza esa fecha.'));
 h.push({effective,rule:JSON.parse(JSON.stringify(rule)),at:new Date(now()).toISOString()});WKR.saveSet();act('late pick-up policy switched on',effective,rule.method)}

/* ---------- pickup at check-out (teacher side only; restriction details stay in the child file) ---------- */
function authorized(k){return [...String(k.parents||'').split(','),...String(k.pickups||'').split(',')].map(x=>x.trim()).filter(Boolean)}
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const WK8={pickupNote:k=>`<div class="p8pick"><b>${esc(L('May pick up','Pueden recoger'))}:</b> ${esc(authorized(k).join(', ')||'—')}${k.pickupAlert?`<div class="p8warn">⚠ ${esc(L('A pickup restriction is on file. Check the child file before releasing the child to anyone not listed.','Hay una restricción de recogida archivada. Revise el expediente antes de entregar al niño a alguien que no está en la lista.'))}</div>`:''}</div>`};
window.WK8=WK8;
/* a parent writing an unknown name in "Someone else picking up today?" is flagged for the director */
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-act=pnsave]');if(!b)return;const i=document.querySelector('[data-pn=pickup]');const name=i&&i.value.trim();if(!name)return;
 const h=document.querySelector('#modal .who h3');const k=S().kids.find(x=>h&&h.textContent.startsWith(x.first));if(!k)return;
 if(!authorized(k).some(a=>norm(a)===norm(name)||norm(a).includes(norm(name)))){const f=S().pickupFlags=S().pickupFlags||[];f.push({id:'pf'+now(),kid:k.id,name,day:today(),at:new Date(now()).toISOString(),open:true});WK.save();act('pickup to review',k.id,name)}},true);

/* ---------- screens ---------- */
const CACHE={};
function view(key,fn){const st=CACHE[key]||(CACHE[key]={html:null,busy:false,skip:false});if(st.skip){st.skip=false;return st.html}
 if(!st.busy){st.busy=true;fn().then(h=>{st.busy=false;if(h!==st.html){st.html=h;if(location.hash.slice(1)===key){st.skip=true;WK.render();after(key)}}}).catch(e=>{st.busy=false;try{console.error('WKVIEW',key,e&&e.stack)}catch(_){}st.html=`<div class="empty"><h3>${esc(L('Could not open this','No se pudo abrir'))}</h3><p class="mute">${esc(e.message)}</p></div>`;if(location.hash.slice(1)===key){st.skip=true;WK.render()}})}
 return st.html??`<div class="empty"><h3>${esc(L('Opening…','Abriendo…'))}</h3></div>`}
function refresh(){for(const k in CACHE)CACHE[k].skip=false;if(/^(approve-|upcoming|activekids|activity|office|file-|enrollments|enroll-)/.test(location.hash.slice(1)))WK.render()}
const head=(t,back)=>`<div class="head"><h2>${esc(t)}</h2><div class="row">${back?`<a href="#${back}"><button>← ${esc(back==='office'?L('Office','Oficina'):L('Back','Atrás'))}</button></a>`:''}</div></div>`;
const tbl=rows=>`<table><tbody>${rows.filter(x=>x[1]!==''&&x[1]!=null).map(x=>`<tr><th>${esc(x[0])}</th><td>${x[2]?x[1]:esc(x[1])}</td></tr>`).join('')||`<tr><td class="mute">${esc(L('Nothing recorded','Nada registrado'))}</td></tr>`}</tbody></table>`;
const DAYS=[['mon','Mon','Lun'],['tue','Tue','Mar'],['wed','Wed','Mié'],['thu','Thu','Jue'],['fri','Fri','Vie']];

async function vApprove(regId,cid){const r=await WKR.getReg(regId);if(!r)return '<div class="empty"><h3>Not found</h3></div>';const c=r.children.find(x=>x.id===cid);if(!c)return '<div class="empty"><h3>Not found</h3></div>';
 if(!r.reviewStarted){r.reviewStarted=Date.now();r.history.push({at:Date.now(),what:'review started'});await WKR.putReg(r)}
 const kids=WKT()?await WKT().allChildren():[];const ch=kids.find(x=>x.id===c.id);const ev=ch?ch.eval:null;const reqs=requirements(r,c,ev);const bl=blockers(reqs);const flags=consentFlags(c);
 const e=c.enroll||{};const k=kidOf(c.id);const sch=e.schedule||c.schedule||{days:[]};const start=e.approvedStart||c.startDate||'';
 const h=c.health||{};const rel=g=>WKR.relLabel?WKR.relLabel(g.relationship):g.relationship;
 const tile=(t,b)=>`<div class="panel" style="margin-top:14px"><h3>${esc(t)}</h3>${b}</div>`;
 const HOW={esig:L('signed on the tablet','firmado en la tableta'),'esig-test':L('signed on the tablet — counts for fictional tests only; electronic signatures await licensing confirmation','firmado en la tableta — cuenta solo en pruebas ficticias; las firmas electrónicas esperan confirmación de licencia'),'esig-unconfirmed':L('signed on the tablet, but electronic signatures are not confirmed by licensing yet — keep a signed paper copy','firmado en la tableta, pero licencia aún no confirma firmas electrónicas — guarde una copia en papel firmada'),paper:L('signed paper copy on file','copia en papel firmada en el expediente'),verified:L('checked by the director','revisado por la directora'),'no-template':L("the director's document has not been supplied yet",'la directora todavía no ha entregado el documento'),na:L('does not apply','no aplica')};
 const clsBadge=o=>`<span class="rgbadge" style="background:${RCLS[o.cls][2]}">${esc(L(RCLS[o.cls][0],RCLS[o.cls][1]))}</span>`;
 const reqRow=o=>{const bl=blocks(o);const state=o.ok?(o.applies===false?`<span class="rgbadge" style="background:#eef1f5">${esc(L('Does not apply','No aplica'))}</span>`:`<span class="rgbadge" style="background:#d8f3e3">${esc(L('Done','Listo'))}</span>`):o.excepted?`<span class="rgbadge" style="background:#fff1c2">${esc(L('Exception','Excepción'))}</span> <small>${esc(o.excepted.reason)}</small>`:o.cls==='deadline'?`<span class="rgbadge" style="background:#fff1c2">${esc(L('Due','Vence'))} ${esc(fmtD(o.due))}</span>`:bl?`<span class="rgbadge" style="background:#ffd9cf">${esc(o.mandatory?L('Missing — cannot be waived','Falta — no se puede omitir'):L('Missing','Falta'))}</span>`:`<span class="rgbadge" style="background:#efe2ff">${esc(L('Open','Pendiente'))}</span>`;
  const why=[o.how&&HOW[o.how]?HOW[o.how]:'',o.why||'',o.unreviewed?L('rules for this license type not reviewed — awaiting licensing confirmation','normas de este tipo de licencia no revisadas — en espera de confirmación'):''].filter(Boolean).join(' · ');
  const paperBtn=!k&&!o.ok&&o.how==='esig-unconfirmed'?`<button type="button" data-p9paper="${o.key}">${esc(L('Signed paper copy is in the file','La copia en papel firmada está en el expediente'))}</button>`:'';
  const exForm=!o.ok&&o.cls==='policy'&&!o.excepted&&!k?`<form class="row" data-p8f="except" data-k="${o.key}"><input name="why" placeholder="${esc(L('Reason for an exception (required)','Motivo de la excepción (obligatorio)'))}" style="min-width:240px"><button type="submit">${esc(L('Allow with reason','Permitir con motivo'))}</button></form>`:'';
  return `<div class="rgdoc ${o.ok?'ok':''}"><div class="rgdocm"><b>${esc(o.label)}</b><span>${state} ${o.rule?`<small class="mute">${esc(o.rule)}</small>`:''}${why?`<br><small class="mute">${esc(why)}</small>`:''}</span></div>${paperBtn}${exForm}</div>`};
 const reqTiles=['before','circumstance','deadline','policy','awaiting','optional'].map(cl=>{const list=reqs.filter(o=>o.cls===cl);return list.length?`<h4 style="margin:14px 0 6px">${clsBadge({cls:cl})} <small class="mute">${list.filter(o=>o.ok||o.excepted).length}/${list.length}</small></h4>${cl==='before'?`<p class="mute bksm">${esc(L('Required by the licensing rules before the first day. An exception can never replace these.','Exigido por las normas de licencia antes del primer día. Una excepción nunca reemplaza esto.'))}</p>`:cl==='awaiting'?`<p class="mute bksm">${esc(L('Shown for information in testing. On the real tablet these stop approval until licensing confirms them.','En pruebas se muestran como información. En la tableta real impiden aprobar hasta que licencia los confirme.'))}</p>`:''}${list.map(reqRow).join('')}`:''}).join('');
 const legal=reqs.filter(o=>(o.cls==='before'||o.cls==='circumstance')&&o.applies!==false);const legalDone=legal.filter(o=>o.ok).length;
 const li=lic();const licBanner=!li.confirmed?`<div class="banner"><span><b>${esc(L('License type not confirmed.','Tipo de licencia no confirmado.'))}</b> ${esc(LIVE()?L('Approval is locked until the license type is confirmed in Office → Setup.','La aprobación está bloqueada hasta confirmar el tipo de licencia en Oficina → Configuración.'):L('Development copy: approvals here are tests with fictional families only. The real app will not approve anyone until the license type is confirmed.','Copia de desarrollo: aquí las aprobaciones son pruebas con familias ficticias. La app real no aprobará a nadie hasta confirmar el tipo de licencia.'))}</span><a href="#setup"><button>${esc(L('Open setup','Abrir configuración'))}</button></a></div>`:'';
 const glob=LIVE()?globalBlocks():[];
 return `<div class="head"><div class="who"><div class="av" style="background:#ffc533">${esc((c.first[0]||'')+(c.last[0]||''))}</div><div><h2 style="margin:0">${esc(c.first+' '+c.last)}</h2><span class="mute">${esc(L('Enrollment approval','Aprobación de inscripción'))} · ${esc(r.enrollmentId||'')} ${r.fictional?'· '+esc(L('fictional test family','familia ficticia de prueba')):''}</span></div></div>
 <div class="row"><a href="#enroll-${r.id}"><button>← ${esc(L('Registration','Inscripción'))}</button></a><a href="#file-${c.id}"><button>${esc(L('Child file','Expediente'))}</button></a></div></div>
 <div class="p7stats"><div><b>${ebadge(statusOfChild(r,c,reqs))}</b><span>${esc(L('Enrollment status','Estado de inscripción'))}</span></div><div><b>${legalDone}/${legal.length}</b><span>${esc(L('Legal items done before the first day','Requisitos legales listos antes del primer día'))}</span></div><div><b>${bl.length}</b><span>${esc(L('Items blocking approval','Puntos que impiden aprobar'))}</span></div><div><b>${flags.length}</b><span>${esc(L('Consent answers to review','Consentimientos por revisar'))}</span></div></div>
 <div class="two">${tile(L('Child','Niño'),tbl([[L('Date of birth','Fecha de nacimiento'),fmtD(c.dob)],[L('Child ID','Número del niño'),c.id],[L('Requested start date','Fecha de inicio pedida'),fmtD(c.startDate)]]))}
 ${tile(L('Parents and guardians','Padres y tutores'),tbl(r.guardians.filter(g=>g.first).map(g=>[rel(g),[g.first,g.last].join(' ')+' · '+[g.cell,g.home].filter(Boolean).join(' / ')])))}</div>
 <div class="two">${tile(L('Emergency contacts (not pickup)','Contactos de emergencia (no recogen)'),tbl(r.emergency.filter(p=>p.name).map(p=>[p.relationship||'',p.name+' · '+(p.phone||'')])))}
 ${tile(L('Authorized pickup','Personas autorizadas para recoger'),tbl([...r.pickups.filter(p=>p.name&&!(p.notFor||[]).includes(c.id)).map(p=>[p.relationship||'',p.name+' · '+(p.phone||'')]),...r.restrictions.filter(p=>p.name).map(p=>[`⚠ ${L('NOT allowed','NO autorizado')}`,p.name+(p.relationship?' · '+p.relationship:'')])]))}</div>
 ${tile(L('Medical information (as written by the family or doctor)','Información médica (tal como la escribió la familia o el médico)'),tbl([[L('Allergies','Alergias'),h.allergies||''],[L('Diet','Dieta'),h.diet||''],[L('Medical conditions','Condiciones médicas'),h.medical||''],[L('Medicines','Medicinas'),h.meds==='yes'?(h.medList||L('Yes','Sí')):h.meds==='no'?L('No','No'):''],[L('Doctor','Médico'),[h.docName,h.docPhone].filter(Boolean).join(' · ')]]))}
 ${flags.length?tile(L('Consent answers to review','Consentimientos por revisar'),`<p class="mute">${esc(L('Nothing was changed. A declined permission stays declined.','No se cambió nada. Un permiso rechazado sigue rechazado.'))}</p>${flags.map(f=>`<div class="rgwarn">${esc(f)}</div>`).join('')}`):''}
 ${licBanner}${tile(L('Paperwork, by type of requirement','Papeles, por tipo de requisito'),`<p class="mute bksm">${esc(L('This list helps the director keep track. It is not an official licensing decision.','Esta lista ayuda a la directora a llevar control. No es una decisión oficial de licencia.'))}</p>`+reqTiles)}
 ${k?tile(L('Approved','Aprobada'),`<p>${esc(L('Approved on','Aprobada el'))} ${esc(new Date(e.approvedAt).toLocaleString())} · ${esc(e.approvedBy||'')}. ${esc(L('Start date','Fecha de inicio'))}: <b>${esc(fmtD(k.startDate))}</b> · ${ebadge(k.status)}</p><div class="row"><a href="#file-${c.id}"><button class="btn-blue">${esc(L('Open the child file','Abrir el expediente'))}</button></a></div>`)
 :tile(L('Start date and schedule','Fecha de inicio y horario'),`<form class="form" data-p8f="approve" data-r="${r.id}" data-c="${c.id}">
  <label>${esc(L('Approved start date','Fecha de inicio aprobada'))}<input type="date" name="start" value="${esc(start)}" required></label>
  <label>${esc(L('Approved by','Aprobada por'))}<input name="by" value="${esc(WKR.settings().providerName||'')}" placeholder="${esc(L('Director name','Nombre de la directora'))}"></label>
  <div class="wide"><b>${esc(L('Days','Días'))}</b><div class="chips">${DAYS.map(d=>`<label class="rgcheck"><input type="checkbox" name="d-${d[0]}" ${(sch.days||[]).includes(d[0])?'checked':''}> ${esc(L(d[1],d[2]))}</label>`).join('')}</div></div>
  <label>${esc(L('Expected arrival','Llegada esperada'))}<input type="time" name="in" value="${esc(sch.dropoff||'')}"></label><label>${esc(L('Expected departure','Salida esperada'))}<input type="time" name="out" value="${esc(sch.pickup||'')}"></label>
  <label>${esc(L('Enrollment','Inscripción'))}<select name="type"><option value="full" ${sch.type==='full'?'selected':''}>${esc(L('Full time','Tiempo completo'))}</option><option value="part" ${sch.type!=='full'?'selected':''}>${esc(L('Part time','Medio tiempo'))}</option></select></label>
  <p class="wide mute">${esc(L('Billing and CCAP are set up separately after approval and stay off until you switch them on.','Los cobros y CCAP se preparan aparte después de aprobar y quedan apagados hasta que usted los active.'))}</p>
  <div class="row wide"><button class="btn-go" type="submit" ${bl.length?'disabled':''}>${esc(L('Approve enrollment','Aprobar inscripción'))}</button>${bl.length?`<span class="rgerr">${esc(L('Resolve the items above first.','Primero resuelva los puntos de arriba.'))}${glob.length?' '+esc(glob.map(g=>g.label).join(' · ')):''}</span>`:''}</div></form>`)}`}
function statusOfChild(r,c,reqs){const k=kidOf(c.id);if(k)return k.status||'active';
 if(['not_started','in_progress'].includes(r.status))return 'draft';if(r.status==='archived')return 'archived';
 if(!r.reviewStarted)return 'submitted';if(reqs)return blockers(reqs).length?(blockers(reqs).some(o=>o.mandatory)?'awaiting_docs':'missing_info'):'ready';
 return WKR.statusOf(r)==='missing'?'missing_info':'under_review'}

async function vUpcoming(){const list=kidsOff().filter(k=>k.status==='scheduled').sort((a,b)=>a.startDate.localeCompare(b.startDate));
 return `${head(L('Upcoming Enrollments','Inscripciones próximas'),'office')}<p class="mute">${esc(L('Approved children appear in attendance on their start date, when the app is opened on or after that day.','Los niños aprobados aparecen en asistencia en su fecha de inicio, al abrir la app ese día o después.'))} ${esc(L('Time zone','Zona horaria'))}: ${esc(tz())} · ${esc(L('today','hoy'))} ${esc(fmtD(today()))}</p>
 <table class="stack"><thead><tr><th>${esc(L('Child','Niño'))}</th><th>${esc(L('Start date','Fecha de inicio'))}</th><th>${esc(L('Schedule','Horario'))}</th><th></th></tr></thead><tbody>${list.map(k=>`<tr><td><b>${esc(k.first+' '+k.last)}</b></td><td>${esc(fmtD(k.startDate))}</td><td>${esc(((k.schedule||{}).days||[]).join(' ')+' '+((k.schedule||{}).dropoff||'')+'–'+((k.schedule||{}).pickup||''))}</td><td><a href="#file-${k.id}"><button>${esc(L('Open file','Abrir expediente'))}</button></a><button data-p8="move" data-id="${k.id}">${esc(L('Change start date','Cambiar fecha de inicio'))}</button></td></tr>`).join('')||`<tr><td colspan="4" class="mute">${esc(L('No upcoming enrollments.','No hay inscripciones próximas.'))}</td></tr>`}</tbody></table>`}
async function vActive(){const on=S().kids.slice().sort((a,b)=>(a.last+a.first).localeCompare(b.last+b.first));const off=kidsOff().filter(k=>k.status!=='scheduled');
 const row=k=>`<tr><td><b>${esc(k.first+' '+k.last)}</b></td><td>${ebadge(k.status||'active')}${k.status?'':` <small class="mute">${esc(L('existing record','registro existente'))}</small>`}</td><td>${esc(fmtD(k.startDate||''))}</td><td><a href="#file-${k.id}"><button>${esc(L('Open file','Abrir expediente'))}</button></a></td></tr>`;
 return `${head(L('Active Children','Niños activos'),'office')}<table class="stack"><thead><tr><th>${esc(L('Child','Niño'))}</th><th>${esc(L('Status','Estado'))}</th><th>${esc(L('Start date','Fecha de inicio'))}</th><th></th></tr></thead><tbody>${on.map(row).join('')}</tbody></table>
 ${off.length?`<h3 style="margin-top:18px">${esc(L('Not on the roster','Fuera de la lista'))}</h3><table class="stack"><tbody>${off.map(row).join('')}</tbody></table>`:''}`}
function isolation(){let live=false;try{live=localStorage.getItem('daycare-cache-v2')!==null}catch(e){}const sep=!/7stevecarrasco\.github\.io$/.test(location.hostname)&&location.hostname!=='localhost';
 return{origin:location.origin,separateOrigin:sep,liveRecordsVisible:live}}
async function vActivity(){const a=acts().slice().reverse();const iso=isolation();
 return `${head(L('Activity history','Historial de actividad'),'office')}<p class="mute">${esc(L('Kept on this tablet. It is a helpful record, not a tamper-proof audit log: someone with the unlocked tablet could change browser data.','Se guarda en esta tableta. Es un registro útil, no un registro a prueba de cambios: alguien con la tableta desbloqueada podría cambiar los datos del navegador.'))}</p>
 <div class="panel"><b>${esc(L('Isolation check','Revisión de aislamiento'))}:</b> ${esc(L('origin','origen'))} <code>${esc(iso.origin)}</code> · ${iso.separateOrigin?esc(L('separate from the live app','separado de la app real')):`<span class="rgbadge" style="background:#ffd9cf">${esc(L('same website as the live app — not isolated yet','mismo sitio que la app real — todavía no está aislado'))}</span>`} · ${esc(L('live records visible here','registros reales visibles aquí'))}: <b>${iso.liveRecordsVisible?esc(L('yes','sí')):esc(L('no','no'))}</b></div><table class="stack"><thead><tr><th>${esc(L('When','Cuándo'))}</th><th>${esc(L('What','Qué'))}</th><th>${esc(L('Record','Registro'))}</th><th>${esc(L('Details','Detalles'))}</th><th>${esc(L('Who','Quién'))}</th></tr></thead><tbody>${a.slice(0,400).map(x=>`<tr><td>${esc(new Date(x.at).toLocaleString())}</td><td>${esc(x.what)}</td><td><code>${esc(x.id)}</code></td><td>${esc(x.detail)}</td><td>${esc(x.by)}</td></tr>`).join('')||`<tr><td colspan="5" class="mute">${esc(L('Nothing yet.','Nada todavía.'))}</td></tr>`}</tbody></table>`}

/* extra panels inside the Phase 7 child file */
async function filePanels(id){const k=kidOf(id);const regs=await WKR.allRegs();let r=null,c=null;for(const x of regs){const y=x.children.find(z=>z.id===id);if(y){r=x;c=y}}
 const out=[];const st=k?(k.status||'active'):(r&&c?statusOfChild(r,c):'');
 const btn=(a,t,cls='')=>`<button class="${cls}" data-p8="${a}" data-id="${id}">${esc(t)}</button>`;
 out.push(`<div class="panel" style="margin-top:14px"><h3>${esc(L('Enrollment','Inscripción'))}</h3>${tbl([[L('Status','Estado'),ebadge(st),1],[L('Start date','Fecha de inicio'),fmtD(k&&k.startDate)],[L('Last day','Último día'),fmtD(k&&k.endDate)],[L('Schedule','Horario'),k&&k.schedule?((k.schedule.days||[]).join(' ')+' · '+(k.schedule.dropoff||'')+'–'+(k.schedule.pickup||'')+' · '+(k.schedule.type==='full'?L('full time','tiempo completo'):L('part time','medio tiempo'))):''],[L('Record','Registro'),k&&!k.status?L('Child who was already attending; add old paperwork little by little','Niño que ya asistía; agregue papeles antiguos poco a poco'):'']])}
 <div class="row">${r&&c&&!k?`<a href="#approve-${r.id}~${c.id}"><button class="btn-go">${esc(L('Review and approve','Revisar y aprobar'))}</button></a>`:''}
 ${k&&['active','scheduled'].includes(k.status||'active')?btn('inactive',L('Temporarily inactive','Inactivo por ahora'))+btn('withdraw',L('Record withdrawal','Registrar retiro')):''}${k&&['inactive','withdrawn'].includes(k.status)?btn('reactivate',L('Reactivate','Reactivar'),'btn-go')+btn('archive',L('Archive','Archivar')):''}${k&&k.status==='archived'?btn('reactivate',L('Reactivate','Reactivar')):''}</div></div>`);
 if(k){const auth=authorized(k);
  out.push(`<div class="two" style="margin-top:14px"><div class="panel"><h3>${esc(L('Pickup','Recogida'))}</h3>${tbl([[L('May pick up','Pueden recoger'),auth.join(', ')],[L('Restriction on file','Restricción archivada'),k.pickupAlert?L('Yes — details in the registration','Sí — detalles en la inscripción'):L('No','No')]])}${r?`<h4>${esc(L('Emergency contacts (not pickup)','Contactos de emergencia (no recogen)'))}</h4>${tbl(r.emergency.filter(p=>p.name).map(p=>[p.relationship||'',p.name+' · '+(p.phone||'')]))}`:''}
  ${(S().pickupFlags||[]).filter(f=>f.kid===id&&f.open).map(f=>`<div class="rgwarn">${esc(L('Someone not on the list was named for pickup','Se nombró a alguien que no está en la lista para recoger'))}: <b>${esc(f.name)}</b> · ${esc(fmtD(f.day))} <button class="rgsm" data-p8="flagok" data-id="${f.id}">${esc(L('Reviewed','Revisado'))}</button></div>`).join('')}</div>
  <div class="panel"><h3>${esc(L('Medical and allergies','Médico y alergias'))}</h3>${c?tbl([[L('Allergies','Alergias'),c.health.allergies],[L('Diet','Dieta'),c.health.diet],[L('Medical conditions','Condiciones médicas'),c.health.medical],[L('Doctor','Médico'),[c.health.docName,c.health.docPhone].filter(Boolean).join(' · ')]]):tbl([[L('Notes / allergies','Notas / alergias'),k.notes||'']])}<p class="mute bksm">${esc(L('Shown as written; the app never changes medical instructions.','Se muestra tal como se escribió; la app nunca cambia instrucciones médicas.'))}</p></div></div>`);
  if(c){const fl=consentFlags(c);if(fl.length)out.push(`<div class="panel" style="margin-top:14px"><h3>${esc(L('Consent answers to review','Consentimientos por revisar'))}</h3>${fl.map(f=>`<div class="rgwarn">${esc(f)}</div>`).join('')}</div>`)}
  const S0=WKR.settings();const feeRows=FEE_KEYS.map(([key,en,es])=>{const a=approvedFee(key);return `<label class="rgcheck"><input type="checkbox" name="fee-${key}" ${a==null?'disabled':''}> ${esc(L(en,es))} ${a==null?`<small class="mute">${esc(L('not confirmed by the director','no confirmada por la directora'))}</small>`:'$'+a.toFixed(2)}</label>`}).join('');
  const myFees=fees().filter(x=>x.kid===id&&!x.removed);
  out.push(`<div class="two" style="margin-top:14px"><div class="panel"><h3>${esc(L('Billing','Cobros'))}</h3>${k.billing?tbl([[L('Rate','Tarifa'),'$'+(+k.rate).toFixed(2)+' '+({weekly:L('per week attended','por semana asistida'),monthly:L('per month','por mes'),daily:L('per day attended','por día asistido'),hourly:L('per hour','por hora')}[k.rateType]||k.rateType)],[L('Billing starts','Cobro empieza'),fmtD(k.billingFrom)],[L('Switched on','Activado'),new Date(k.billing.activatedAt).toLocaleString()],[L('One-time charges','Cargos únicos'),myFees.map(x=>x.label+' $'+x.amount.toFixed(2)+' '+fmtD(x.date)).join('; ')]])
   :`<form class="form" data-p8f="billing" data-id="${id}"><label>${esc(L('Rate type','Tipo de tarifa'))}<select name="rateType"><option value="weekly">${esc(L('Weekly (per week attended)','Semanal (por semana asistida)'))}</option><option value="monthly">${esc(L('Monthly','Mensual'))}</option><option value="daily">${esc(L('Daily','Diaria'))}</option><option value="hourly">${esc(L('Hourly','Por hora'))}</option></select></label>
   <label>${esc(L('Amount ($)','Monto ($)'))}<input name="rate" type="number" step="0.01" min="0"></label><label>${esc(L('First billing date','Primera fecha de cobro'))}<input type="date" name="from" value="${esc(k.startDate||'')}"></label>
   <div class="wide">${feeRows}</div><p class="wide mute">${esc(L('Nothing is charged until you switch it on. Days before the first billing date are never charged. Past bills do not change.','No se cobra nada hasta que lo active. Los días antes de la primera fecha de cobro nunca se cobran. Las cuentas pasadas no cambian.'))}</p>
   <div class="row wide"><button class="btn-go" type="submit">${esc(L('Switch on billing','Activar cobros'))}</button></div></form>`}</div>
   <div class="panel"><h3>CCAP</h3>${k.payer==='ccap'?tbl([[L('Case','Caso'),k.caseNo],[L('Approved from','Aprobado desde'),fmtD(k.ccapFrom)],[L('Until','Hasta'),fmtD(k.ccapTo)],[L('Co-pay / month','Copago / mes'),'$'+(+k.copay||0).toFixed(2)],[L('Days per week','Días por semana'),k.ccapDays]])
   :`<form class="form" data-p8f="ccap" data-id="${id}"><p class="wide mute">${esc(L('Only if the family has a CCAP certificate. Copy the numbers from the certificate; the app does not guess eligibility or rates.','Solo si la familia tiene certificado de CCAP. Copie los datos del certificado; la app no adivina si califica ni las tarifas.'))}</p>
   <label>${esc(L('Case number','Número de caso'))}<input name="caseNo"></label><label>${esc(L('Approved from','Aprobado desde'))}<input type="date" name="from"></label><label>${esc(L('Approved until','Aprobado hasta'))}<input type="date" name="to"></label>
   <label>${esc(L('Days per week authorized','Días por semana autorizados'))}<input name="days" type="number" min="1" max="7" value="5"></label><label>${esc(L('Family co-pay per month ($)','Copago mensual ($)'))}<input name="copay" type="number" step="0.01" min="0"></label><label>${esc(L('Daily rate on the certificate ($)','Tarifa diaria del certificado ($)'))}<input name="rate" type="number" step="0.01" min="0"></label>
   <label class="rgcheck wide"><input type="checkbox" name="ok"> ${esc(L('I copied these from the CCAP certificate','Copié estos datos del certificado de CCAP'))}</label><div class="row wide"><button type="submit">${esc(L('Switch on CCAP','Activar CCAP'))}</button></div></form>`}</div></div>`)}
 return out.join('')}

/* ---------- routing ---------- */
const prevRoute=window.WKRoute;
window.WKRoute=h=>{if(document.body.classList.contains('regmode'))return prevRoute?prevRoute(h):null;
 const gate=(k,w,fn)=>!window.WKAdmin||!WKAdmin.ok()?WKAdmin.card(w):view(k,fn);
 if(h.startsWith('approve-'))return gate(h,L('Enrollment approval','Aprobación de inscripción'),()=>{const [a,b]=h.slice(8).split('~');return vApprove(a,b)});
 if(h==='upcoming')return gate(h,L('Upcoming Enrollments','Inscripciones próximas'),vUpcoming);
 if(h==='activekids')return gate(h,L('Active Children','Niños activos'),vActive);
 if(h==='activity')return gate(h,L('Activity history','Historial de actividad'),vActivity);
 return prevRoute?prevRoute(h):null};
function after(h){if(h.startsWith('file-'))injectFile(h.slice(5))}
let injecting=null;
async function injectFile(id){const host=document.querySelector('.p7sum');const old=document.getElementById('p8panels');if(!host||(old&&old.dataset.id===id)||injecting===id)return;injecting=id;
 try{const html=await filePanels(id);const h2=document.querySelector('.p7sum');const o2=document.getElementById('p8panels');if(o2)o2.remove();if(!h2||location.hash.slice(1)!=='file-'+id)return;const d=document.createElement('div');d.id='p8panels';d.dataset.id=id;d.innerHTML=html;h2.after(d)}catch(e){console.error('panels',e)}finally{injecting=null}}
const prevAfter=window.WKAfter;
window.WKAfter=h=>{if(prevAfter)prevAfter(h);if(document.body.classList.contains('regmode'))return;
 if(h.startsWith('file-')&&WKAdmin.ok())setTimeout(()=>injectFile(h.slice(5)),60);
 /* the existing child profile gets one button to the complete file */
 if(h.startsWith('kid-')){const row=document.querySelector('#app .head .row');if(row&&!document.getElementById('p8file')){const a=document.createElement('a');a.id='p8file';a.href='#file-'+h.slice(4);a.innerHTML=`<button type="button">${esc(L('Complete child file','Expediente completo'))}</button>`;row.prepend(a)}}
 if(h.startsWith('enroll-'))setTimeout(()=>injectEnroll(h.slice(7)),80)
 if(h==='enrollsettings')setTimeout(injectLate,80)};
function injectLate(){if(document.getElementById('p8late')||!WKAdmin.ok())return;const host=document.querySelector('#app');if(!host)return;const s=WKR.settings();const r=s.late;
 const mins=[1,14,15,16,30,61];const d=document.createElement('div');d.id='p8late';d.className='panel';d.style.marginTop='14px';
 const hist=lateHist().slice().sort((a,b)=>b.effective.localeCompare(a.effective));
 d.innerHTML=`<h3>${esc(L('Late pick-up: preview and switch on','Recogida tardía: vista previa y activar'))}</h3><p class="mute">${esc(L('Fictional examples with the numbers typed above. Each switched-on policy keeps its own start date, so days before it keep the older rule.','Ejemplos ficticios con los números de arriba. Cada política activada guarda su fecha, así que los días anteriores usan la regla anterior.'))}</p>
 <table><thead><tr><th>${esc(L('Minutes late','Minutos tarde'))}</th>${mins.map(m=>`<th>${m}</th>`).join('')}</tr></thead><tbody><tr><td>${esc(r.method==='initial'?L('Initial charge + per minute','Cargo inicial + por minuto'):L('Flat per minute','Fijo por minuto'))}</td>${mins.map(m=>`<td>$${lateFee(m,r).toFixed(2)}</td>`).join('')}</tr></tbody></table>
 <div class="row" style="margin-top:8px"><label>${esc(L('Starts on','Empieza el'))}<input type="date" id="p8lfrom" value="${esc(today())}"></label><button class="btn-go" data-p8l="on" ${r.approved?'':'disabled'}>${esc(L('Switch on this policy','Activar esta política'))}</button>${r.approved?'':`<span class="mute">${esc(L('Tick Approved first.','Primero marque Aprobado.'))}</span>`}</div>
 ${hist.length?`<h4>${esc(L('Policies switched on','Políticas activadas'))}</h4>${tbl(hist.map(x=>[fmtD(x.effective),x.rule.method==='initial'?'$'+x.rule.initialAmt+' / '+x.rule.initialMin+' min + $'+x.rule.perMinAmt+'/min':'$'+x.rule.flatAmt+' / '+x.rule.flatMin+' min']))}`:''}`;
 host.appendChild(d)}
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-p8l]');if(!b||!WKAdmin.ok())return;const d=$('#p8lfrom').value;
 if(!confirm(L('Switch on this late pick-up policy from '+fmtD(d)+'? Earlier days keep their rule.','¿Activar esta política desde '+fmtD(d)+'? Los días anteriores conservan su regla.')))return;
 try{switchOnLate(WKR.settings().late,d);WK.toast(L('Late pick-up policy switched on.','Política activada.'));const x=$('#p8late');if(x)x.remove();injectLate()}catch(e){WK.toast(e.message)}});
async function injectEnroll(regId){const r=await WKR.getReg(regId);if(!r||document.getElementById('p8enr'))return;const host=document.querySelector('#app .head');if(!host)return;
 const d=document.createElement('div');d.id='p8enr';d.className='panel';d.style.marginTop='12px';
 d.innerHTML=`<h3>${esc(L('Approve each child','Aprobar a cada niño'))}</h3>${r.children.filter(c=>c.first).map(c=>`<div class="rgdoc"><div class="rgdocm"><b>${esc(c.first+' '+c.last)}</b><span>${ebadge(statusOfChild(r,c))}</span></div><a href="#approve-${r.id}~${c.id}"><button class="btn-go">${esc(L('Review and approve','Revisar y aprobar'))}</button></a></div>`).join('')}`;host.after(d)}

/* ---------- actions ---------- */
async function regAndChild(id){for(const r of await WKR.allRegs()){const c=r.children.find(x=>x.id===id);if(c)return{r,c}}return{}}
document.addEventListener('submit',async ev=>{const f=ev.target.closest&&ev.target.closest('form[data-p8f]');if(!f)return;ev.preventDefault();if(!WKAdmin.ok()){WKAdmin.prompt('This needs the administrator.');return}
 const t=f.dataset.p8f;try{
 if(t==='except'){const why=f.why.value.trim();if(why.length<8){WK.toast(L('Write the reason (at least a few words).','Escriba el motivo (unas palabras al menos).'));return}const [rid,cid]=location.hash.slice(9).split('~');const r=await WKR.getReg(rid);const c=r.children.find(x=>x.id===cid);
  c.enroll=c.enroll||{};c.enroll.exceptions=c.enroll.exceptions||{};c.enroll.exceptions[f.dataset.k]={reason:why,at:new Date(now()).toISOString()};await WKR.putReg(r);act('requirement exception',cid,f.dataset.k+': '+why);refresh()}
 if(t==='approve'){const fd=Object.fromEntries(new FormData(f));if(!fd.start){WK.toast(L('Choose the start date.','Elija la fecha de inicio.'));return}
  const r=await WKR.getReg(f.dataset.r);const c=r.children.find(x=>x.id===f.dataset.c);const kids=WKT()?await WKT().allChildren():[];const ch=kids.find(x=>x.id===c.id);
  c.enroll=c.enroll||{};c.enroll.approvedStart=fd.start;if(blockers(requirements(r,c,ch&&ch.eval)).length){WK.toast(L('Some required items are still open.','Faltan puntos obligatorios.'));return}
  const days=DAYS.map(d=>d[0]).filter(d=>fd['d-'+d]);f.querySelector('[type=submit]').disabled=true;
  await approve(r,c,{start:fd.start,by:fd.by,schedule:{days,dropoff:fd.in,pickup:fd.out,type:fd.type}});refresh()}
 if(t==='billing'){const k=kidOf(f.dataset.id);const fd=Object.fromEntries(new FormData(f));const cfg={rateType:fd.rateType,rate:fd.rate,from:fd.from,fees:Object.fromEntries(FEE_KEYS.map(x=>[x[0],!!fd['fee-'+x[0]]]))};
  if(fd.rate===''||fd.rate==null){WK.toast(L('Enter the amount.','Escriba el monto.'));return}
  if(!confirm(L('Switch on billing for '+k.first+' from '+fmtD(fd.from)+'? Past bills will not change.','¿Activar cobros para '+k.first+' desde '+fmtD(fd.from)+'? Las cuentas pasadas no cambian.')))return;
  const r=activateBilling(k,cfg);WK.toast(L('Billing switched on.','Cobros activados.')+(r.added?' '+r.added+' '+L('one-time charge(s) added.','cargo(s) único(s) agregado(s).'):''));refresh();location.hash='file-'+k.id}
 if(t==='ccap'){const k=kidOf(f.dataset.id);const fd=Object.fromEntries(new FormData(f));if(!fd.ok){WK.toast(L('Check that the numbers come from the certificate.','Confirme que los datos vienen del certificado.'));return}activateCcap(k,fd);WK.toast(L('CCAP switched on.','CCAP activado.'));refresh()}
 }catch(e){WK.toast(e.message)}});
document.addEventListener('click',async ev=>{const b=ev.target.closest&&ev.target.closest('[data-p8]');if(!b)return;if(!WKAdmin.ok()){WKAdmin.prompt('This needs the administrator.');return}
 const a=b.dataset.p8,k=kidOf(b.dataset.id);const log=(to,why)=>{(k.statusLog=k.statusLog||[]).push({at:new Date(now()).toISOString(),to,why})};
 if(a==='inactive'){const why=prompt(L('Reason (kept in the history)','Motivo (queda en el historial)'));if(why===null)return;k.status='inactive';k.inactiveFrom=today();log('inactive',why);placeKid(k);WK.save();act('child set inactive',k.id,why)}
 if(a==='withdraw'){const d=prompt(L('Last day of care (YYYY-MM-DD)','Último día de cuidado (AAAA-MM-DD)'),today());if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(d))return;k.endDate=d;if(d<today()){k.status='withdrawn'}log(d<today()?'withdrawn':'withdrawal scheduled','last day '+d);placeKid(k);WK.save();act('withdrawal recorded',k.id,'last day '+d)}
 if(a==='archive'){if(!confirm(L('Archive this child? History, bills, CCAP and documents are kept.','¿Archivar a este niño? Se guarda el historial, cobros, CCAP y documentos.')))return;k.status='archived';log('archived','');placeKid(k);WK.save();act('child archived',k.id,'')}
 if(a==='reactivate'){k.status='active';delete k.endDate;delete k.inactiveFrom;log('active','reactivated');placeKid(k);WK.save();act('child reactivated',k.id,'')}
 if(a==='move'){const d=prompt(L('New start date (YYYY-MM-DD)','Nueva fecha de inicio (AAAA-MM-DD)'),k.startDate);if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(d))return;act('start date changed',k.id,k.startDate+' → '+d);k.startDate=d;k.status=d<=today()?'active':'scheduled';placeKid(k);WK.save()}
 if(a==='flagok'){const f=(S().pickupFlags||[]).find(x=>x.id===b.dataset.id);if(f){f.open=false;f.reviewedAt=new Date(now()).toISOString();WK.save();act('pickup reviewed',f.kid,f.name)}}
 const el=document.getElementById('p8panels');if(el)el.remove();refresh()});

/* backup and restore events in the history */
document.addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-bk=backup],[data-bk=restore]');if(b)act(b.dataset.bk==='backup'?'backup started':'restore started','','')},true);

window.WK8=Object.assign(WK8,{refresh,blocks,globalBlocks,lic,RCLS,isolation,tick,today,todayTZ,setNow:t=>{NOW=t},acts,act,requirements,blockers,consentFlags,approve,finishApproval,activateBilling,activateCcap,switchOnLate,lateFee,authorized,statusOfChild,placeKid,allKids,FEE_KEYS});
WK.addES({"$25 for the first 15 minutes, then $1 per minute.": "$25 por los primeros 15 minutos y luego $1 por minuto.", "(to confirm)": "(por confirmar)", "Active Children": "Niños activos", "Upcoming Enrollments": "Inscripciones próximas", "What was approved, changed and backed up": "Qué se aprobó, cambió y respaldó", "Activity history": "Historial de actividad", "on today's roster": "en la lista de hoy", "starting soon": "empiezan pronto", "pickups to review": "recogidas por revisar", "to check": "por revisar", "Add unsigned translated reference copies to printed child files": "Agregar copias de referencia traducidas sin firma a los expedientes impresos", "As printed on the IDEC license": "Tal como aparece en la licencia de IDEC", "Daycare name (used everywhere in the app and on paperwork)": "Nombre de la guardería (se usa en toda la app y en los papeles)", "active": "activo", "draft": "borrador", "missing": "falta", "Language": "Idioma", "Last verified": "Última revisión", "Fictional example with the numbers typed above:": "Ejemplo ficticio con los números de arriba:", "Late payment fee": "Cargo por pago tarde", "Not in either contract": "No está en ningún contrato", "Weekly tuition": "Cuota semanal", "Monthly tuition": "Cuota mensual", "Sibling discount (%)": "Descuento por hermanos (%)", "Official wording is never changed.": "El texto oficial nunca se cambia.", "Page": "Página", "Prices for one child stay in that child's Billing settings, as today.": "Los precios de un niño se siguen poniendo en los cobros de ese niño, como ahora.", "Proposed in the supplied contract (not active):": "Propuesto en el contrato entregado (no activo):", "This PDF has its own fill-in boxes": "Este PDF tiene sus propias casillas", "e.g. $250 per week full time": "ej. $250 por semana tiempo completo", "Requirement to confirm": "Requisito por confirmar", "state forms page": "página de formularios del estado", "Required": "Obligatorio", "Optional": "Opcional", "Only in some cases": "Solo en algunos casos", "Child full name": "Nombre completo del niño", "Child first name": "Nombre del niño", "Child last name": "Apellido del niño", "Child birth date": "Fecha de nacimiento del niño", "Child sex": "Sexo del niño", "Home address": "Domicilio", "Start date": "Fecha de inicio", "Parent 1 name": "Nombre del padre/madre 1", "Parent 1 relationship": "Parentesco 1", "Parent 1 phone": "Teléfono 1", "Parent 1 address": "Dirección 1", "Parent 2 name": "Nombre del padre/madre 2", "Parent 2 relationship": "Parentesco 2", "Parent 2 phone": "Teléfono 2", "Emergency contact": "Contacto de emergencia", "Emergency contact phone": "Teléfono de emergencia", "Doctor": "Médico", "Doctor phone": "Teléfono del médico", "Daycare name": "Nombre de la guardería", "Daycare address": "Dirección de la guardería", "Today's date": "Fecha de hoy", "Signature 1": "Firma 1", "Signature 1 date": "Fecha de firma 1", "Signature 2": "Firma 2", "Signature 2 date": "Fecha de firma 2", "Check mark when permission is Yes": "Marca si el permiso es Sí", "— not used —": "— no se usa —", "Signature: parent": "Firma: padre/madre", "Signature: caregiver": "Firma: proveedora", "English only (official)": "Solo en inglés (oficial)", "Weekly (per week attended)": "Semanal (por semana asistida)",'per month':'por mes','of about 5 MB':'de unos 5 MB','Lock':'Bloquear','Administrator · Lock now':'Administradora · Bloquear ahora','Complete child file':'Expediente completo','This needs the administrator.':'Esto necesita a la administradora.',
 'This backup comes from the development copy or holds fictional test records, so the live app will not restore it. Nothing was changed.':'Este respaldo viene de la copia de desarrollo o tiene registros ficticios de prueba, así que la app real no lo restaura. No se cambió nada.'});
})();
