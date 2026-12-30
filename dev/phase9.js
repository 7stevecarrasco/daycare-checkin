/* Wise Kids Center — Phase 9 (development copy only)
   Guided setup inside Office, backup routine log, paper-copy confirmation for signatures,
   and a repeat-safe migration helper that is only ever run on fictional legacy records here. */
(function(){'use strict';
const esc=WK.esc,L=(en,es)=>WK.lang()==='es'?es:en,R=()=>window.WKReg;
const now=()=>Date.now();

/* ---------- settings defaults added in Phase 9 (nothing financial becomes active) ---------- */
function ensure(){const s=R().settings();let ch=false;const def=(o,k,v)=>{if(o[k]===undefined){o[k]=v;ch=true}return o[k]};
 const li=def(s,'license',{});def(li,'number','');def(li,'confirmed',false);def(li,'confirmedOn','');def(li,'confirmedBy','');def(li,'esig',false);def(li,'esigOn','');def(li,'transports','unknown');
 const c=def(s,'contact',{});def(c,'email','');
 const h=def(s,'hours',{});def(h,'open','');def(h,'close','');def(h,'days','');def(h,'approved',false);
 const sc=def(s,'schedules',{});def(sc,'full','');def(sc,'part','');def(sc,'approved',false);
 const f=s.fees;def(f,'returnedCheck',{amount:'',approved:false});def(f,'latePayWeekly',{amount:'',approved:false});
 const cc=def(s,'ccap',{});def(cc,'accepts','');def(cc,'notes','');def(cc,'approved',false);
 def(s,'setup',{});
 if(ch)R().saveSet();return s}

/* ---------- guided setup ---------- */
const STEPS=[['daycare','Daycare and license','Guardería y licencia'],['contact','Contact information','Información de contacto'],['hours','Operating hours','Horario de operación'],
 ['schedules','Attendance schedules','Horarios de asistencia'],['fees','Fees and tuition','Cuotas y colegiatura'],['latepickup','Late pick-up fees','Cargos por recogida tardía'],
 ['vacation','Billing and vacation','Cobros y vacaciones'],['ccap','CCAP','CCAP'],['paperwork','Required paperwork','Papeles obligatorios'],['policies','Approved policy versions','Versiones aprobadas de políticas'],['backups','Backups','Respaldos']];
const PROPOSED={registration:'$250',annual:'$250 (Sept 1)',deposit:'$400',latePay:'$40',latePayWeekly:'$40 per week',returnedCheck:'$40',specialEvent:'3 × $25'};
function inp(path,label,opt){const o=path.split('.').reduce((a,k)=>a&&a[k],R().settings());return `<label class="${opt&&opt.wide?'wide':''}">${esc(label)}<input data-sp="${path}" value="${esc(o==null?'':o)}" ${opt&&opt.type?`type="${opt.type}"`:''} ${opt&&opt.ph?`placeholder="${esc(opt.ph)}"`:''}>${opt&&opt.hint?`<small class="mute">${esc(opt.hint)}</small>`:''}</label>`}
function chk(path,label){const o=path.split('.').reduce((a,k)=>a&&a[k],R().settings());return `<label class="rgcheck wide"><input type="checkbox" data-spb="${path}" ${o?'checked':''}> ${esc(label)}</label>`}
function feeRow(k,label){const f=R().settings().fees[k]||{};return `<tr><th>${esc(label)}${PROPOSED[k]?`<br><small class="mute">${esc(L('Proposed in the contract review (not active):','Propuesto en la revisión del contrato (no activo):'))} ${esc(PROPOSED[k])}</small>`:''}</th><td><input type="number" min="0" step="0.01" inputmode="decimal" data-sp="fees.${k}.amount" value="${esc(f.amount||'')}" placeholder="${esc(L('Not set','Sin definir'))}"></td><td><label class="rgcheck"><input type="checkbox" data-spb="fees.${k}.approved" ${f.approved?'checked':''}> ${esc(L('Confirmed by the director','Confirmado por la directora'))}</label></td></tr>`}
function tplState(key){try{const t=WKTpl.reg()[key];if(!t)return ['missing',L('Not set up','Sin configurar')];const a=(t.versions||[]).find(v=>v.status==='active');
 if(a)return [a.fictional||t.fictional?'test':'ok',(a.fictional||t.fictional?L('Test only (fictional)','Solo prueba (ficticio)'):L('Approved version','Versión aprobada'))+(a.label?' · '+a.label:'')];return ['pending',L('Pending — document not supplied','Pendiente — documento no entregado')]}catch(e){return ['missing','?']}}
function stepBody(k){const s=ensure();
 if(k==='daycare')return `<div class="form"><label class="wide">${esc(L('Name used in the app and on paperwork','Nombre usado en la app y en los papeles'))}<input data-center="1" value="${esc(WK.S.center)}"></label>
  ${inp('legalName',L('Legal name on the license','Nombre legal en la licencia'),{wide:1,ph:L('As printed on the license','Como aparece en la licencia')})}
  <label class="wide">${esc(L('License type','Tipo de licencia'))}<select data-sp="classification">${[['unconfirmed',L('Not confirmed yet','Todavía no confirmado')],['home',L('Day care home','Hogar de cuidado diurno')],['group',L('Group day care home','Hogar de cuidado diurno en grupo')],['center',L('Day care center','Centro de cuidado diurno')]].map(o=>`<option value="${o[0]}" ${s.classification===o[0]?'selected':''}>${esc(o[1])}</option>`).join('')}</select><small class="mute">${esc(L('Kept separate from the business name. The paperwork rules in this app were checked for day care homes only.','Se guarda aparte del nombre del negocio. Las reglas de papeles de esta app se revisaron solo para hogares de cuidado diurno.'))}</small></label>
  ${inp('license.number',L('License number','Número de licencia'))}${inp('license.confirmedBy',L('Licensing representative who confirmed it','Representante de licencia que lo confirmó'))}${inp('license.confirmedOn',L('Date confirmed in writing','Fecha de confirmación por escrito'),{type:'date'})}
  ${chk('license.confirmed',L('The licensing representative confirmed the license type in writing','La representante de licencia confirmó el tipo de licencia por escrito'))}
  <p class="wide mute bksm">${esc(L('Until this is confirmed, the real app will not approve any enrollment.','Hasta confirmarlo, la app real no aprobará ninguna inscripción.'))}</p></div>`;
 if(k==='contact')return `<div class="form">${inp('providerName',L('Provider named on CFS 593','Proveedor nombrado en el CFS 593'),{wide:1})}${inp('address',L('Daycare address','Dirección de la guardería'),{wide:1})}${inp('phone',L('Phone number on paperwork','Teléfono en los papeles'))}${inp('contact.email',L('Email (optional)','Correo (opcional)'))}
  <p class="wide mute bksm">${esc(L('Both contracts list (708) 955-6177. Confirm it is still the right number.','Los dos contratos dicen (708) 955-6177. Confirme que sigue siendo el número correcto.'))}</p></div>`;
 if(k==='hours')return `<div class="form">${inp('hours.open',L('Opens','Abre'),{type:'time'})}${inp('hours.close',L('Closes','Cierra'),{type:'time'})}${inp('hours.days',L('Days open','Días abiertos'),{wide:1,ph:L('Monday to Friday','Lunes a viernes')})}${chk('hours.approved',L('Hours confirmed by the director','Horario confirmado por la directora'))}</div>`;
 if(k==='schedules')return `<div class="form">${inp('schedules.full',L('Full time means…','Tiempo completo significa…'),{wide:1,ph:L('e.g. 5 days, up to 10 hours a day','p. ej. 5 días, hasta 10 horas al día')})}${inp('schedules.part',L('Part time means…','Medio tiempo significa…'),{wide:1})}${chk('schedules.approved',L('Schedule definitions confirmed','Definiciones de horario confirmadas'))}<p class="wide mute bksm">${esc(L("Each child's own days and times are set when the enrollment is approved.","Los días y horas de cada niño se fijan al aprobar la inscripción."))}</p></div>`;
 if(k==='fees')return `<div class="banner"><span>${esc(L('Amounts stay inactive until each one is marked confirmed. Nothing is charged to past attendance.','Las cantidades quedan inactivas hasta marcar cada una como confirmada. No se cobra nada a asistencia pasada.'))}</span></div>
  <table class="rgfees"><tbody>${feeRow('registration',L('Registration fee','Cuota de inscripción'))}${feeRow('annual',L('Annual registration fee','Cuota anual de inscripción'))}${feeRow('deposit',L('Security deposit','Depósito de garantía'))}${feeRow('weekly',L('Weekly tuition','Colegiatura semanal'))}${feeRow('monthly',L('Monthly tuition','Colegiatura mensual'))}${feeRow('latePay',L('Late payment fee','Cargo por pago tardío'))}${feeRow('latePayWeekly',L('Late payment fee, each additional week','Cargo por pago tardío, cada semana adicional'))}${feeRow('returnedCheck',L('Returned check fee','Cargo por cheque devuelto'))}${feeRow('specialEvent',L('Special-event fee','Cuota de evento especial'))}</tbody></table>`;
 if(k==='latepickup'){const l=s.late;return `<p>${esc(L('Method','Método'))}: <b>${esc(l.method)}</b> · ${esc(L('confirmed','confirmado'))}: <b>${l.approved?L('yes','sí'):L('no','no')}</b> · ${esc(L('switched on','activado'))}: <b>${l.active?L('yes','sí'):L('no','no')}</b></p><p class="mute bksm">${esc(L('Proposed in the contract review (not active): $25 for the first 15 minutes, then $1 per minute.','Propuesto en la revisión del contrato (no activo): $25 por los primeros 15 minutos y luego $1 por minuto.'))}</p><a href="#enrollsettings"><button>${esc(L('Open late pick-up settings and preview','Abrir ajustes y vista previa de recogida tardía'))}</button></a>`}
 if(k==='vacation')return `<div class="form"><label>${esc(L('Billing cycle','Ciclo de cobro'))}<select data-sp="billing.cycle"><option value="">${esc(L('Not confirmed','Sin confirmar'))}</option><option value="weekly" ${s.billing.cycle==='weekly'?'selected':''}>${esc(L('Weekly','Semanal'))}</option><option value="monthly" ${s.billing.cycle==='monthly'?'selected':''}>${esc(L('Monthly','Mensual'))}</option></select></label>
  ${inp('billing.noticeDays',L('Statement sent how many days before due','Días antes del vencimiento para enviar el estado de cuenta'),{type:'number'})}${inp('billing.dueDays',L('Payment due (days)','Pago vence (días)'),{type:'number'})}${chk('billing.approved',L('Billing terms confirmed','Términos de cobro confirmados'))}
  ${inp('vacation.weeks',L('Free vacation weeks per year','Semanas de vacaciones sin cobro por año'),{type:'number'})}${inp('vacation.after',L('After how many months enrolled','Después de cuántos meses inscrito'),{type:'number'})}${chk('vacation.approved',L('Vacation terms confirmed','Términos de vacaciones confirmados'))}</div>`;
 if(k==='ccap')return `<div class="form"><label class="wide">${esc(L('Does the daycare accept CCAP?','¿La guardería acepta CCAP?'))}<select data-sp="ccap.accepts"><option value="">${esc(L('Not confirmed','Sin confirmar'))}</option><option value="yes" ${s.ccap.accepts==='yes'?'selected':''}>${esc(L('Yes','Sí'))}</option><option value="no" ${s.ccap.accepts==='no'?'selected':''}>${esc(L('No','No'))}</option></select></label>
  ${inp('ccap.notes',L('Notes (rates come from each certificate, never from this app)','Notas (las tarifas vienen de cada certificado, nunca de esta app)'),{wide:1})}${chk('ccap.approved',L('CCAP settings confirmed','Ajustes de CCAP confirmados'))}<p class="wide mute bksm">${esc(L("CCAP is switched on per child in the child's file, after the certificate is checked.","CCAP se activa para cada niño en su expediente, después de revisar el certificado."))}</p></div>`;
 if(k==='paperwork'){const pend=[['handbook','Parent Handbook','Manual para padres'],['emergencycard','Emergency Card','Tarjeta de emergencia'],['transport','Transportation Consent','Consentimiento de transporte'],['application','Enrollment Application','Solicitud de inscripción'],['notice30','Birth Certificate 30-Day Notice','Aviso de 30 días del acta de nacimiento'],['supplies','School Supply List','Lista de útiles escolares']];
  return `<div class="form"><label class="wide">${esc(L('Does the daycare ever drive children (field trips, school pick-up)?','¿La guardería lleva niños en auto (salidas, recoger en la escuela)?'))}<select data-sp="license.transports">${[['unknown',L('Not confirmed','Sin confirmar')],['yes',L('Yes','Sí')],['no',L('No','No')]].map(o=>`<option value="${o[0]}" ${s.license.transports===o[0]?'selected':''}>${esc(o[1])}</option>`).join('')}</select></label>
  ${chk('license.esig',L('Licensing confirmed in writing that electronic signatures and digital child files are accepted','Licencia confirmó por escrito que se aceptan firmas electrónicas y expedientes digitales'))}${inp('license.esigOn',L('Date of that written confirmation','Fecha de esa confirmación por escrito'),{type:'date'})}</div>
  <p class="mute bksm">${esc(L('Until then, paper signatures and uploaded signed copies stay the official records.','Hasta entonces, las firmas en papel y las copias firmadas subidas siguen siendo los registros oficiales.'))}</p>
  <table class="stack"><thead><tr><th>${esc(L('Document','Documento'))}</th><th>${esc(L('Status','Estado'))}</th></tr></thead><tbody>${pend.map(p=>{const st=tplState(p[0]);return `<tr><td>${esc(L(p[1],p[2]))}</td><td><span class="rgbadge" style="background:${st[0]==='ok'?'#d8f3e3':st[0]==='test'?'#efe2ff':'#fff1c2'}">${esc(st[1])}</span></td></tr>`}).join('')}</tbody></table>
  <div class="row"><a href="#docmanager"><button>${esc(L('Import, map and approve in the Document & Policy Manager','Importar, ubicar y aprobar en el Administrador de documentos'))}</button></a></div>`}
 if(k==='policies'){let list=[];try{list=Object.values(WKTpl.reg()).filter(t=>t&&t.type==='form')}catch(e){}
  return `<table class="stack"><thead><tr><th>${esc(L('Form','Formulario'))}</th><th>${esc(L('Active version','Versión activa'))}</th></tr></thead><tbody>${list.map(t=>{const st=tplState(t.key);return `<tr><td>${esc(Array.isArray(t.title)?L(t.title[0],t.title[1]):t.title)}</td><td>${esc(st[1])}</td></tr>`}).join('')}</tbody></table><p class="mute bksm">${esc(L('Agreements stay inactive until the director approves every term.','Los contratos siguen inactivos hasta que la directora apruebe cada término.'))}</p>`}
 if(k==='backups'){const m=WK.bk.meta();const last=(m.hist||[]).find(h=>h.ok);const dr=(m.drive||[])[0];
  return `${WK.bk.due()?`<div class="banner"><span>${esc(last?L('A backup is overdue.','Un respaldo está atrasado.'):L('This tablet has never been backed up.','Esta tableta nunca se ha respaldado.'))}</span><button type="button" data-bkgo="1">${esc(L('Back up now','Respaldar ahora'))}</button></div>`:''}
  <p>${esc(L('Last backup','Último respaldo'))}: <b>${last?esc(new Date(last.at).toLocaleString()):esc(L('never','nunca'))}</b> · ${esc(L('reminder every','recordatorio cada'))} <b>${esc(m.every||7)}</b> ${esc(L('days','días'))}</p>
  <p>${esc(L('Last drive routine recorded','Última rutina del disco registrada'))}: <b>${dr?esc(new Date(dr.at).toLocaleString()):esc(L('never','nunca'))}</b></p>
  <form class="form" data-p9f="drive"><p class="wide"><b>${esc(L('Weekly drive routine — tick each step you actually did:','Rutina semanal del disco — marque cada paso que sí hizo:'))}</b></p>
  ${[['make','Create an encrypted backup (Back up now)','Crear un respaldo cifrado (Respaldar ahora)'],['save','Save it to the external drive','Guardarlo en el disco externo'],['verify','Verify the backup','Verificar el respaldo'],['second','Keep a second encrypted copy somewhere else','Guardar una segunda copia cifrada en otro lugar'],['recovery','Recovery key stored safely (not with the drive)','Clave de recuperación guardada en lugar seguro (no con el disco)'],['eject','Safely disconnect the drive','Desconectar el disco de forma segura']].map(x=>`<label class="rgcheck wide"><input type="checkbox" name="${x[0]}"> ${esc(L(x[1],x[2]))}</label>`).join('')}
  <div class="row wide"><button type="submit" class="btn-blue">${esc(L('Record this routine','Registrar esta rutina'))}</button><a href="#backup"><button type="button">${esc(L('Open Backup & Restore','Abrir Respaldo y restauración'))}</button></a></div>
  <p class="wide mute bksm">${esc(L('The app cannot see the external drive. Saving to it is done by hand; this only records what you tell it.','La app no puede ver el disco externo. Guardar en él se hace a mano; esto solo registra lo que usted indique.'))}</p></form>`}
 return ''}
function vSetup(step){const s=ensure();const done=STEPS.filter(x=>s.setup[x[0]]).length;const cur=STEPS.find(x=>x[0]===step)||STEPS[0];const i=STEPS.indexOf(cur);
 return `<div class="head"><h2>${esc(L('Setup','Configuración'))}</h2><div class="row"><a href="#office"><button>← ${esc(L('Office','Oficina'))}</button></a></div></div>
 <p class="mute">${esc(L('Review each part with the director. Marking a part reviewed does not switch on any fee or agreement.','Revise cada parte con la directora. Marcar una parte como revisada no activa ninguna cuota ni contrato.'))} <b>${done}/${STEPS.length}</b> ${esc(L('reviewed','revisadas'))}</p>
 <div class="p9steps">${STEPS.map((x,j)=>`<a href="#setup-${x[0]}" class="p9step ${x===cur?'on':''} ${s.setup[x[0]]?'ok':''}"><span>${s.setup[x[0]]?'✓':j+1}</span>${esc(L(x[1],x[2]))}</a>`).join('')}</div>
 <div class="panel" style="margin-top:14px"><h3>${i+1}. ${esc(L(cur[1],cur[2]))}</h3>${stepBody(cur[0])}
 <div class="row" style="margin-top:14px">${i>0?`<a href="#setup-${STEPS[i-1][0]}"><button>← ${esc(L('Back','Atrás'))}</button></a>`:''}<button type="button" class="btn-go" data-p9="reviewed" data-k="${cur[0]}">${s.setup[cur[0]]?esc(L('Reviewed ✓ — next','Revisada ✓ — siguiente')):esc(L('Mark reviewed and continue','Marcar revisada y continuar'))}</button></div></div>`}
function officeTile(){const s=ensure();const done=STEPS.filter(x=>s.setup[x[0]]).length;
 return `<a class="p7tile" href="#setup" style="--c:#0ea5a4"><span class="p7ic" aria-hidden="true">⚙</span><b>${esc(L('Setup','Configuración'))}</b><small><b>${done}/${STEPS.length}</b> <span>${esc(L('parts reviewed','partes revisadas'))}</span>${s.classification==='unconfirmed'||!s.license.confirmed?` · <span>${esc(L('license type not confirmed','tipo de licencia sin confirmar'))}</span>`:''}</small></a>`}
function officeBanner(){if(!WK.bk||!WK.bk.due())return '';const m=WK.bk.meta();const last=(m.hist||[]).find(h=>h.ok);
 return `<div class="banner"><span><b>${esc(L('Backup overdue.','Respaldo atrasado.'))}</b> ${esc(last?L('Last backup','Último respaldo')+': '+new Date(last.at).toLocaleDateString():L('This tablet has never been backed up.','Esta tableta nunca se ha respaldado.'))}</span><button type="button" data-bkgo="1">${esc(L('Back up now','Respaldar ahora'))}</button></div>`}

/* ---------- routes and events ---------- */
const prev=window.WKRoute;
window.WKRoute=h=>{if(document.body.classList.contains('regmode'))return prev?prev(h):null;
 if(h==='setup'||h.startsWith('setup-'))return !WKAdmin.ok()?WKAdmin.card(L('Setup','Configuración')):vSetup(h.slice(6));
 return prev?prev(h):null};
document.addEventListener('click',async ev=>{const b=ev.target.closest&&ev.target.closest('[data-p9],[data-p9paper]');if(!b)return;
 if(!WKAdmin.ok()){WKAdmin.prompt('This needs the administrator.');return}
 if(b.dataset.p9==='reviewed'){const s=ensure();s.setup[b.dataset.k]={at:new Date().toISOString()};R().saveSet();act('setup reviewed','',b.dataset.k);const i=STEPS.findIndex(x=>x[0]===b.dataset.k);location.hash='setup-'+(STEPS[i+1]||STEPS[i])[0];WK.render();return}
 if(b.dataset.p9paper){const [rid,cid]=location.hash.slice(9).split('~');const r=await R().getReg(rid);const c=r&&r.children.find(x=>x.id===cid);if(!c)return;
  if(!confirm(L('Confirm: a paper copy of this document, signed by the parent, is in the child\'s file.','Confirme: una copia en papel de este documento, firmada por el padre/madre, está en el expediente del niño.')))return;
  c.enroll=c.enroll||{};c.enroll.paper=c.enroll.paper||{};c.enroll.paper[b.dataset.p9paper]={at:new Date().toISOString(),by:'Administrator (PIN)'};await R().putReg(r);act('paper copy confirmed',cid,b.dataset.p9paper);
  if(window.WK8&&WK8.refresh)WK8.refresh();else{location.hash=location.hash;WK.render()}}});
document.addEventListener('submit',ev=>{const f=ev.target.closest&&ev.target.closest('form[data-p9f=drive]');if(!f)return;ev.preventDefault();if(!WKAdmin.ok())return;
 const steps={};for(const k of ['make','save','verify','second','recovery','eject'])steps[k]=!!f[k].checked;
 if(!Object.values(steps).some(Boolean)){WK.toast(L('Tick the steps you did.','Marque los pasos que hizo.'));return}
 const m=WK.bk.meta();m.drive=[{at:Date.now(),steps}].concat(m.drive||[]).slice(0,52);WK.bk.saveMeta();
 const miss=Object.entries(steps).filter(e=>!e[1]).length;WK.toast(miss?L('Recorded. Some steps were not done.','Registrado. Faltaron algunos pasos.'):L('Routine recorded.','Rutina registrada.'));WK.render()});
function act(what,child,detail){try{if(window.WK8&&WK8.act)WK8.act(what,child,detail)}catch(e){}}

/* ---------- migration helper (repeat-safe; demonstrated only on fictional legacy records) ----------
   It never changes child IDs, attendance, signatures, daily reports, payments, CCAP fields, photos or settings.
   It only adds what the new version needs: a status for existing children and empty new lists. */
const SCHEMA=9;
function migrate(legacy,at){const S=JSON.parse(JSON.stringify(legacy||{}));const rep={added:[],untouched:true};
 if((S.schemaVersion||0)>=SCHEMA)return {S,report:{alreadyMigrated:true,added:[]}};
 for(const k of S.kids||[]){if(!k.status){k.status='active';rep.added.push('status:'+k.id)}}
 for(const key of ['kidsOff','pickupFlags'])if(!Array.isArray(S[key])){S[key]=[];rep.added.push(key)}
 if(S.fees===undefined){S.fees=[];rep.added.push('fees')}   /* one-time charges list (same type the billing code expects) */
 S.schemaVersion=SCHEMA;S.migrations=(S.migrations||[]).concat([{to:SCHEMA,at:at||new Date().toISOString()}]);
 return {S,report:rep}}
/* compare before/after: everything that existed must be byte-identical except the fields migration adds */
function verifyMigration(before,after){const problems=[];const j=x=>JSON.stringify(x);
 const ids=a=>(a||[]).map(k=>k.id);
 if(j(ids(before.kids))!==j(ids(after.kids)))problems.push('child IDs or order changed');
 for(const k of before.kids||[]){const a=(after.kids||[]).find(x=>x.id===k.id);if(!a){problems.push('missing child '+k.id);continue}
  const b2=Object.assign({},a);if(!k.status)delete b2.status;if(j(k)!==j(b2))problems.push('child changed '+k.id)}
 for(const key of Object.keys(before))if(key!=='kids'&&j(before[key])!==j(after[key]))problems.push('changed: '+key);
 return {ok:!problems.length,problems}}
window.WK9={ensure,STEPS,migrate,verifyMigration,SCHEMA,officeTile,officeBanner,vSetup};

WK.addES({'Setup':'Configuración','of the legal items needed before attendance are done':'de los requisitos legales para asistir están listos','Daycare-policy items open':'Pendientes de política de la guardería','Awaiting licensing confirmation':'En espera de confirmación de licencia','Due later':'Vencen después','Submitted — review each child':'Enviada — revise a cada niño','Ready for review':'Lista para revisar','Missing information':'Falta información','In progress':'En proceso','Not started':'Sin empezar','Submitted':'Enviada','Approved':'Aprobada'});
})();
