/* Wise Kids Center — Phase 7: Document & Policy Manager, digital child files, Inspection Center, reminders.
   Everything stays on this tablet. Templates the director imports are stored locally and never published. */
(function(){
'use strict';
const WK=window.WK,WKR=window.WKReg;if(!WK||!WKR)return;
const esc=WK.esc,$=s=>document.querySelector(s),tr=WK.tr;
const REG_DB='wise-kids-'+WK.env+'-reg';
const TODAY=()=>WK.todayKey();
const fmtD=s=>{if(!s)return '';const m=String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[2]+'/'+m[3]+'/'+m[1]:s};
const addMonths=(d,n)=>{const x=new Date(d+'T12:00');x.setMonth(x.getMonth()+n);return x.toISOString().slice(0,10)};
const addDays=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
const daysTo=d=>Math.round((new Date(d+'T12:00')-new Date(TODAY()+'T12:00'))/864e5);
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* ---------- local database (same database as registrations) ---------- */
function rdb(){return new Promise((ok,no)=>{const r=indexedDB.open(REG_DB,2);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('regs'))d.createObjectStore('regs',{keyPath:'id'});if(!d.objectStoreNames.contains('templates'))d.createObjectStore('templates',{keyPath:'key'});if(!d.objectStoreNames.contains('requests'))d.createObjectStore('requests',{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
async function all(store){const d=await rdb();const v=await new Promise((ok,no)=>{const q=d.transaction(store).objectStore(store).getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});d.close();return v}
async function put(store,obj){const d=await rdb();await new Promise((ok,no)=>{const t=d.transaction(store,'readwrite');t.objectStore(store).put(JSON.parse(JSON.stringify(obj)));t.oncomplete=ok;t.onerror=()=>no(t.error)});d.close()}

/* ---------- the document registry: every requirement in one place ---------- */
const CATS_DEFAULT=[['enrollment','Enrollment paperwork'],['medical','Medical records'],['identity','Identification and permissions'],['policies','Policies and agreements'],['other','Other']];
const SRC={cfs428:'https://dcfs.illinois.gov/content/dam/soi/en/web/dcfs/documents/about-us/policy-rules-and-forms/documents/cfs-400/cfs428.pdf',cfs593:'https://dcfs.illinois.gov/content/dam/soi/en/web/dcfs/documents/about-us/policy-rules-and-forms/documents/cfs-500/cfs593.pdf',cfs600:'https://dcfs.illinois.gov/content/dam/soi/en/web/dcfs/documents/about-us/policy-rules-and-forms/documents/cfs-600/cfs-600.pdf',cfs1050:'https://dcfs.illinois.gov/content/dam/soi/en/web/dcfs/documents/about-us/policy-rules-and-forms/documents/cfs-1000/cfs-1050-51-summary-for-dch.pdf'};
const bundled=(fid,label)=>({id:'v-'+fid,lang:fid.endsWith('-es')?'es':'en',source:'bundled',ref:'forms/'+fid+'.pdf',fid,label,status:'active',mappingReviewed:true,created:Date.parse('2026-12-29')});
/* type: form = a document the family signs; family = a document the family brings; handout = read only */
const SEED=[
 {key:'cfs428',type:'form',kind:'state',cat:'enrollment',title:['CFS 428 Application/Record of Child Information','CFS 428 Expediente de información del niño'],requirement:'required',signers:'parent+provider',expiresMonths:0,official:{no:'CFS 428',rev:'Rev. 4/2001',url:SRC.cfs428,verified:'2026-12-30',langs:'English (fillable); Spanish (flat copy)'},versions:[bundled('cfs428-en','Rev. 4/2001'),bundled('cfs428-es','Rev. 4/2001 (CFS 428/S)')]},
 {key:'cfs593',type:'form',kind:'state',cat:'identity',title:['CFS 593 Consents to Day Care Providers','CFS 593 Consentimientos para proveedores de cuidado diurno'],requirement:'required',signers:'parents (each section separate)',expiresMonths:0,official:{no:'CFS 593',rev:'Rev 7/2007',url:SRC.cfs593,verified:'2026-12-30',langs:'English (fillable); Spanish CFS 593/S'},versions:[bundled('cfs593-en','Rev 7/2007'),bundled('cfs593-es','Rev 7/2007 (CFS 593/S)')]},
 {key:'cfs581',type:'form',kind:'state',cat:'policies',title:['CFS 581 Verification of Receipt (licensing standards summary)','CFS 581 Verificación de recibo (resumen de normas)'],requirement:'required',signers:'up to 2 parents',expiresMonths:0,official:{no:'CFS 581 (with CFS 1050-51)',rev:'Rev. 12/2000 (summary rev 2/2020)',url:SRC.cfs1050,verified:'2026-12-30',langs:'English only official form; the summary itself exists in Spanish'},versions:[bundled('cfs581-en','Rev. 12/2000')]},
 {key:'cfs600',type:'family',kind:'state',cat:'medical',title:['CFS 600 Certificate of Child Health Examination','CFS 600 Certificado de examen de salud'],requirement:'required',signers:'health professional (never the parent)',expiresMonths:24,uploadCat:'health',official:{no:'CFS 600 / IL444-4737',rev:'R-01-12 · Rev 11/2013',url:SRC.cfs600,verified:'2026-12-30',langs:'English only official form'},versions:[bundled('cfs600-en','IL444-4737 (R-01-12)')]},
 {key:'immun',type:'family',kind:'family',cat:'medical',title:['Immunization record','Registro de vacunas'],requirement:'optional',signers:'none',expiresMonths:0,uploadCat:'immun',versions:[]},
 {key:'birth',type:'family',kind:'family',cat:'identity',title:['Birth certificate (copy)','Acta de nacimiento (copia)'],requirement:'required',signers:'none',expiresMonths:0,dueDays:30,uploadCat:'birth',versions:[]},
 {key:'custody',type:'family',kind:'family',cat:'identity',title:['Court order or custody papers','Orden judicial o papeles de custodia'],requirement:'conditional',condition:'restrictions',signers:'none',uploadCat:'other',versions:[]},
 {key:'ccapcert',type:'family',kind:'family',cat:'enrollment',title:['CCAP certificate','Certificado de CCAP'],requirement:'conditional',condition:'ccap',signers:'none',uploadCat:'ccap',versions:[]},
 {key:'discipline',type:'form',kind:'daycare',cat:'policies',title:['Discipline Policy','Política de disciplina'],requirement:'required',signers:'1 parent',expiresMonths:0,versions:[]},
 {key:'late',type:'form',kind:'daycare',cat:'policies',title:['Late Pick-Up Policy','Política de recogida tardía'],requirement:'required',signers:'up to 2 parents',expiresMonths:0,versions:[]},
 {key:'medical',type:'form',kind:'daycare',cat:'policies',title:['Emergency Medical Plan','Plan de emergencia médica'],requirement:'required',signers:'1 parent',expiresMonths:0,versions:[]},
 {key:'consent',type:'form',kind:'daycare',cat:'identity',title:['Parental consent forms (trips, photos, topical products)','Formularios de consentimiento (salidas, fotos, productos tópicos)'],requirement:'optional',signers:'one signature per permission',expiresMonths:0,versions:[]},
 {key:'agreement',type:'form',kind:'daycare',cat:'enrollment',title:['Enrollment Agreement (Parent Contract)','Contrato de inscripción'],requirement:'required',signers:'parents + Wise Kids representative',expiresMonths:0,note:'Not shown to parents until the director approves the complete terms.',versions:[]},
 {key:'handbook',type:'form',kind:'daycare',cat:'policies',title:['Parent Handbook acknowledgment','Acuse de recibo del Manual para padres'],requirement:'required',toConfirm:true,signers:'1 parent',versions:[]},
 {key:'emergencycard',type:'form',kind:'daycare',cat:'enrollment',title:['Emergency Card','Tarjeta de emergencia'],requirement:'required',toConfirm:true,signers:'1 parent',versions:[]},
 {key:'transport',type:'form',kind:'daycare',cat:'identity',title:['Transportation Consent','Consentimiento de transporte'],requirement:'required',signers:'1 parent',versions:[]},
 {key:'notice30',type:'form',kind:'daycare',cat:'identity',title:['Birth Certificate 30-Day Notice','Aviso de 30 días del acta de nacimiento'],requirement:'required',signers:'1 parent',versions:[]},
 {key:'application',type:'form',kind:'daycare',cat:'enrollment',title:['Enrollment Application','Solicitud de inscripción'],requirement:'required',toConfirm:true,signers:'1 parent',versions:[]},
 {key:'checklist',type:'handout',kind:'daycare',cat:'other',title:['Child File Checklist (internal)','Lista del expediente del niño (interna)'],requirement:'optional',signers:'none',versions:[]},
 {key:'supplies',type:'handout',kind:'daycare',cat:'other',title:['School Supply List','Lista de útiles escolares'],requirement:'optional',signers:'none',versions:[]}];
let REG={},CATS=CATS_DEFAULT.slice(),MAP=null;
async function loadMap(){if(!MAP)MAP=await (await fetch('forms/map.json')).json();return MAP}
async function load(){const list=await all('templates');const have=Object.fromEntries(list.map(t=>[t.key,t]));
 for(const s of SEED){if(!have[s.key]){const t=JSON.parse(JSON.stringify(s));t.created=Date.now();t.history=[{at:Date.now(),what:'added'}];await put('templates',t);have[s.key]=t}
  else{/* keep the director's changes; refresh the bundled official versions only */const t=have[s.key];for(const v of s.versions)if(!t.versions.find(x=>x.id===v.id))t.versions.push(v)}}
 REG=have;const c=(REG.__cats&&REG.__cats.list)||null;if(c)CATS=c;return REG}
const ready=load().then(()=>{WK.render();return REG});
const tplList=()=>Object.values(REG).filter(t=>t.key!=='__cats');
const T=a=>Array.isArray(a)?(WK.lang()==='es'?a[1]:a[0]):a;
const activeVersion=(t,lang)=>t&&t.versions.find(v=>v.status==='active'&&v.lang===lang);
const regKeyOf=k=>k.startsWith('c593.')?'cfs593':k.startsWith('consent.')?'consent':k.startsWith('tpl:')?k.slice(4):k;

/* template bytes and field positions for a form id like "discipline-es" */
async function get(fid){const lang=fid.endsWith('-es')?'es':'en';const key=fid.replace(/-(en|es)$/,'');const t=REG[key];const v=activeVersion(t,lang);if(!v)return null;
 let bytes=null;if(v.source==='bundled'){const r=await fetch(v.ref);if(!r.ok)return null;bytes=await r.arrayBuffer()}else{const f=await WK.vault.vFileBytes(v.ref);if(!f)return null;bytes=f.bytes}
 let form=v.mapping;if(!form&&v.source==='bundled'){const M=await loadMap();form=M.forms[v.fid]}
 return{bytes,form:form||{overlay:[]},version:v,template:t}}
const available=fid=>{const key=fid.replace(/-(en|es)$/,'');return !!activeVersion(REG[key],fid.endsWith('-es')?'es':'en')};

/* ---------- requirements: what each child needs and where it stands ---------- */
const STATUS={missing_template:['Missing template','#e9eef7'],missing_family:['Missing family document','#ffd9cf'],uploaded:['Uploaded','#fff1c2'],awaiting:['Awaiting verification','#fff1c2'],verified:['Verified','#d8f3e3'],signature:['Signature required','#ffd9cf'],expiring:['Expiring soon','#ffe7b3'],expired:['Expired','#ffc4b5'],na:['Not applicable','#eef0f4'],archived:['Archived','#eee'],optional:['Optional — not provided','#eef0f4'],signed:['Signed electronically','#d8f3e3']};
const GOOD=['verified','signed','expiring'];
/* a child can be in the class (roster) or in a registration; both use the same stable child ID */
async function childIndex(){const regs=await WKR.allRegs();const out={};
 for(const k of WK.S.kids)out[k.id]={id:k.id,first:k.first,last:k.last,dob:k.dob||'',roster:k,reg:null,regChild:null};
 for(const r of regs){if(r.status==='archived')continue;for(const c of r.children){if(!c.first&&!c.last)continue;const e=out[c.id]||(out[c.id]={id:c.id,first:c.first,last:c.last,dob:c.dob,roster:null});e.reg=r;e.regChild=c;e.status=WKR.statusOf(r)}}
 return out}
function applies(t,ch){if(t.requirement==='conditional'){const r=ch.reg;if(t.condition==='restrictions')return !!(r&&r.restrictions&&r.restrictions.filter(x=>x.name).length);if(t.condition==='ccap')return !!((r&&r.payer==='ccap')||(ch.roster&&ch.roster.payer==='ccap'));return false}return true}
function eSigs(ch,key){const c=ch.regChild;if(!c)return [];const out=[];for(const [k,a] of Object.entries(c.sigs||{}))if(regKeyOf(k)===key)out.push(...a);return out}
function evaluate(ch,metas){const rows=[];const mine=metas.filter(m=>m.childId===ch.id);
 for(const t of tplList()){if(t.type==='handout')continue;
  const docs=mine.filter(m=>!m.archived&&(m.req===t.key||(t.uploadCat&&!m.req&&m.category===t.uploadCat&&!/^generated:/.test(m.note||''))));
  const old=mine.filter(m=>m.archived&&m.req===t.key);
  const row={key:t.key,title:T(t.title),cat:t.cat,requirement:t.requirement,docs,old,sigs:eSigs(ch,t.key),template:t};
  if(!applies(t,ch)){row.status='na';rows.push(row);continue}
  const best=docs.slice().sort((a,b)=>(b.verifiedAt||0)-(a.verifiedAt||0)||b.uploadedAt-a.uploadedAt)[0];
  const exp=best&&(best.expires||(t.expiresMonths&&best.dateOn?addMonths(best.dateOn,t.expiresMonths):''));
  if(best){row.doc=best;row.expires=exp||'';
   if(best.status!=='verified')row.status=best.req?'awaiting':'uploaded';
   else if(exp&&daysTo(exp)<0)row.status='expired';else if(exp&&daysTo(exp)<=30)row.status='expiring';else row.status='verified'}
  else if(row.sigs.length&&t.type==='form')row.status='signed';
  else if(t.type==='form'&&!t.versions.some(v=>v.status==='active'))row.status=t.requirement==='optional'?'optional':'missing_template';
  else if(t.requirement==='optional')row.status='optional';
  else row.status=t.type==='family'?'missing_family':'signature';
  if(t.key==='birth'&&!best&&ch.regChild&&ch.regChild.startDate){row.due=addDays(ch.regChild.startDate,30);row.note='Due '+fmtD(row.due)}
  rows.push(row)}
 const req=rows.filter(r=>r.requirement!=='optional'&&r.status!=='na');const done=req.filter(r=>GOOD.includes(r.status));
 return{rows,pct:req.length?Math.round(done.length/req.length*100):100,done:done.length,total:req.length}}
async function allChildren(){const idx=await childIndex();const metas=await WK.vault.vAllMeta();return Object.values(idx).map(ch=>Object.assign(ch,{eval:evaluate(ch,metas)}))}
const badge=s=>`<span class="rgbadge" style="background:${(STATUS[s]||['','#eee'])[1]}">${esc((STATUS[s]||[s])[0])}</span>`;

/* ---------- reminders (local only; the app must be opened to see them) ---------- */
function reminderList(kids){const S=WKR.settings();const days=(S.remind&&S.remind.days)||[30,14,7];const out=[];
 for(const ch of kids)for(const r of ch.eval.rows){const d=r.expires||r.due;if(!d||r.status==='na')continue;const n=daysTo(d);if(r.renewedAt)continue;
  if(n<0)out.push({ch,r,n,level:'overdue'});else if(n===0)out.push({ch,r,n,level:'today'});else if(n<=Math.max(...days))out.push({ch,r,n,level:days.filter(x=>n<=x).sort((a,b)=>a-b)[0]+' days'})}
 return out.sort((a,b)=>a.n-b.n)}

/* ---------- screens ---------- */
const head=(title,back)=>`<div class="head"><h2>${esc(title)}</h2><div class="row">${back?`<a href="#${back}"><button>← ${back==='office'?'Office':'Back'}</button></a>`:''}<button data-p7="lock">Lock</button></div></div>`;
function vOffice(kids,regs){const rem=reminderList(kids);const pend=regs.filter(r=>r.status==='submitted').length;const missing=kids.reduce((s,c)=>s+c.eval.rows.filter(r=>['missing_family','signature'].includes(r.status)&&r.requirement==='required').length,0);
 const tile=(href,icon,title,sub,col)=>`<a class="p7tile" href="#${href}" style="--c:${col}"><span class="p7ic" aria-hidden="true">${icon}</span><b>${esc(title)}</b><small>${sub}</small></a>`;
 return `${head('Office')}<p class="mute">Everything for enrollment and paperwork, on this tablet only.</p><div class="p7tiles">
 <button type="button" class="p7tile" data-rg="newfam" style="--c:#1f8a52"><span class="p7ic" aria-hidden="true">✚</span><b>Register New Family</b><small><span>Hand the tablet to a family</span></small></button>${tile('enrollments','✉','Pending Enrollments',`<b>${pend}</b> <span>waiting for review</span>`,'#2563d9')}
 ${tile('childfiles','📁','Child Files',`<b>${kids.length}</b> <span>children</span>`,'#ffb020')}${tile('missing','?','Missing Documents',`<b>${missing}</b> <span>required items open</span>`,'#ff7a5c')}
 ${tile('reminders','⏰','Expiring Documents',`<b>${rem.length}</b> <span>need attention</span>`,'#b18cff')}${tile('docmanager','✎','Document & Policy Manager','<span>Templates, languages, field positions</span>','#22b07d')}
 ${tile('inspection','✔','Inspection Center','<span>Find any paper fast</span>','#ff6b9a')}${tile('enrollsettings','$','Enrollment Settings','<span>Fees stay off until confirmed</span>','#7cc4ff')}${tile('backup','⛁','Backup & Restore','<span>Save to the external drive</span>','#5c6577')}</div>`}

function pctBar(p){return `<div class="p7bar" role="img" aria-label="${p}%"><span style="width:${p}%"></span></div>`}
function vChildFiles(kids,q){q=(q||'').toLowerCase();const list=kids.filter(c=>!q||(c.first+' '+c.last).toLowerCase().includes(q)).sort((a,b)=>(a.last+a.first).localeCompare(b.last+b.first));
 return `${head('Child Files','office')}<label class="p7search">Search by child<input id="p7q" value="${esc(q)}" placeholder="Name"></label>
 <div class="p7cards">${list.map(c=>`<a class="p7card" href="#file-${c.id}"><div class="av" style="background:#ffc533">${esc((c.first[0]||'?')+(c.last[0]||''))}</div><div><b>${esc(c.first+' '+c.last)}</b><small>${c.roster?'<span>In the class</span>':'<span>Registration</span> · '+esc(c.status||'')}</small>${pctBar(c.eval.pct)}<small>${c.eval.done}/${c.eval.total} <span>required items done</span></small></div></a>`).join('')||'<p class="mute">No children match.</p>'}</div>`}

const CAT_ORDER=['enrollment','medical','identity','policies','other'];
function vFile(ch){const e=ch.eval;const c=ch.regChild,k=ch.roster,r=ch.reg;
 const byCat={};for(const row of e.rows)(byCat[row.cat]=byCat[row.cat]||[]).push(row);
 const docRow=row=>`<div class="rgdoc p7row ${GOOD.includes(row.status)?'ok':''}"><div class="rgdocm"><b>${esc(row.title)}</b><span>${badge(row.status)} ${row.requirement==='optional'?'<small class="mute">Optional</small>':row.template.toConfirm?'<small class="mute">Requirement to confirm</small>':''}</span>
  <small class="mute">${row.doc?`<span>Added</span> ${esc(new Date(row.doc.uploadedAt).toLocaleDateString())}${row.doc.dateOn?` · <span>signed or dated</span> ${esc(fmtD(row.doc.dateOn))}`:''}${row.expires?` · <span>expires</span> ${esc(fmtD(row.expires))}`:''}${row.doc.status==='verified'?` · <span>verified</span> ${esc(new Date(row.doc.verifiedAt||row.doc.statusAt||Date.now()).toLocaleDateString())}`:''}`:''}${row.sigs.length?` <span>${row.sigs.length} electronic signature(s)</span>`:''}${row.note?' · '+esc(row.note):''}</small>
  <div class="row">${row.doc?`<button data-dv="preview" data-doc="${row.doc.id}">Open</button><button data-dv="download" data-doc="${row.doc.id}">Download</button><button data-dv="print" data-doc="${row.doc.id}">Print</button>${row.doc.status==='verified'?'':`<button class="btn-blue" data-p7="verify" data-doc="${row.doc.id}" data-c="${ch.id}">Mark verified</button>`}`:''}
  <button data-p7="addpaper" data-c="${ch.id}" data-req="${row.key}">${row.doc?'Replace':'Add paper copy'}</button>${row.template.type==='form'?`<button data-p7="request" data-c="${ch.id}" data-req="${row.key}">Request new signature</button>`:''}${(row.expires||row.due)?`<button data-p7="renewed" data-c="${ch.id}" data-req="${row.key}">Renewal done</button>`:''}</div>
  ${row.old.length?`<details><summary><span>Older versions</span> (${row.old.length})</summary>${row.old.map(m=>`<div><button class="rgsm" data-dv="preview" data-doc="${m.id}">${esc(m.name)}</button> <small class="mute">${esc(new Date(m.uploadedAt).toLocaleDateString())}</small></div>`).join('')}</details>`:''}</div></div>`;
 const info=[['Date of birth',fmtD(ch.dob)],['Child ID',ch.id],['Status',k?'In the class':(ch.status||'')],['Start date',c?fmtD(c.startDate):''],['Schedule',c?(c.schedule.days.join(' ')+' '+(c.schedule.dropoff||'')+'–'+(c.schedule.pickup||'')):''],['Room',k?k.room:'']].filter(x=>x[1]);
 const fam=r?[...r.guardians.map(g=>[WKR.relLabel?WKR.relLabel(g.relationship):g.relationship,[g.first,g.last].join(' ')+' · '+[g.cell,g.home].filter(Boolean).join(' / ')]),['Emergency',r.emergency.filter(p=>p.name).map(p=>p.name+' ('+p.phone+')').join('; ')],['May pick up',r.pickups.filter(p=>p.name).map(p=>p.name).join(', ')||'Parents only'],['NOT allowed',r.restrictions.filter(p=>p.name).map(p=>p.name).join(', ')]]:k?[['Parents',k.parents],['Phone',k.phone],['Can also pick up',k.pickups]]:[];
 const att=k?WK.S.log.filter(x=>x.kid===k.id):[];const pays=k?(WK.S.pay||[]).filter(p=>p.kid===k.id||p.fam===k.id):[];
 const reps=k?Object.values(WK.S.rep||{}).filter(d=>d&&d[k.id]).length:0;
 return `<div class="head"><div class="who"><div class="av" style="background:#ffc533">${esc((ch.first[0]||'?')+(ch.last[0]||''))}</div><div><h2 style="margin:0">${esc(ch.first+' '+ch.last)}</h2><span class="mute"><span>Complete child file</span> · ${esc(WK.S.center)}</span></div></div>
 <div class="row"><a href="#childfiles"><button>← Child Files</button></a><button class="btn-blue" data-p7="print" data-c="${ch.id}">Print Complete Child File</button><button class="btn-go" data-p7="secure" data-c="${ch.id}">Download Secure Child File</button></div></div>
 <div class="panel p7sum"><div><b>${e.pct}%</b> <span>of required paperwork is done</span> (${e.done}/${e.total})</div>${pctBar(e.pct)}<small class="mute">Administrative completion only. This is not a licensing determination.</small><div id="p7out-${ch.id}"></div></div>
 <div class="two" style="margin-top:14px"><div class="panel"><h3>Child information</h3><table><tbody>${info.map(x=>`<tr><th>${esc(x[0])}</th><td>${esc(x[1])}</td></tr>`).join('')}</tbody></table></div>
 <div class="panel"><h3>Family information</h3><table><tbody>${fam.filter(x=>x[1]).map(x=>`<tr><th>${esc(x[0])}</th><td>${esc(x[1])}</td></tr>`).join('')||'<tr><td class="mute">Nothing recorded yet</td></tr>'}</tbody></table></div></div>
 ${CAT_ORDER.filter(cat=>byCat[cat]).map(cat=>`<div class="panel" style="margin-top:14px"><h3>${esc((CATS.find(x=>x[0]===cat)||[0,cat])[1])}</h3>${byCat[cat].map(docRow).join('')}</div>`).join('')}
 ${k?`<div class="panel" style="margin-top:14px"><h3>Existing daycare records</h3><table><tbody><tr><th>Attendance events</th><td>${att.length} · <a href="#kid-${k.id}">Open</a></td></tr><tr><th>Check-in and check-out signatures</th><td>${att.filter(x=>x.sig).length}</td></tr><tr><th>Daily reports</th><td>${reps}</td></tr><tr><th>Payments recorded</th><td>${pays.length} · <a href="#billing">Billing</a></td></tr><tr><th>CCAP</th><td>${k.payer==='ccap'?'Yes'+(k.caseNo?' · case '+esc(k.caseNo):''):'No'}</td></tr></tbody></table><p class="mute bksm">These stay exactly as they are; the child file only reads them.</p></div>`:''}
 <div class="panel" style="margin-top:14px"><h3>Document history</h3><details><summary><span>Signature history</span> (${c?Object.values(c.sigs).flat().length:0})</summary>${c?Object.values(c.sigs).flat().map(s=>`<div class="rgsigrow"><img alt="" src="${s.png}"><small>${esc(s.docTitle)} · ${esc(s.name)} · ${esc(new Date(s.at).toLocaleString())} · ${esc((s.lang||'en').toUpperCase())}</small></div>`).join(''):''}</details>
 <details><summary>Requests for new signatures</summary><div id="p7req-${ch.id}"></div></details></div>
 <div class="row" style="margin-top:12px"><button data-p7="rawzip" data-c="${ch.id}">Unencrypted ZIP for a computer…</button></div>`}

function vInspection(kids,q){q=(q||'').toLowerCase();const list=kids.filter(c=>!q||(c.first+' '+c.last).toLowerCase().includes(q));
 const cnt=(c,s)=>c.eval.rows.filter(r=>s.includes(r.status)&&r.requirement!=='optional').length;const rem=reminderList(kids);
 return `${head('Inspection Center','office')}<p class="mute">Find any child's paperwork quickly. Completion here is administrative, not an official licensing result.</p>
 <div class="row"><label class="p7search" style="flex:2">Search by child<input id="p7iq" value="${esc(q)}" placeholder="Name"></label><button class="btn-blue" data-p7="inspprint">Print inspection checklist</button><label class="filebtn">Open a secure child file<input type="file" hidden id="p7open" accept=".wkchild"></label></div>
 <div class="p7stats"><div><b>${kids.length}</b><span>children</span></div><div><b>${kids.reduce((s,c)=>s+cnt(c,['missing_family','signature']),0)}</b><span>missing</span></div><div><b>${kids.reduce((s,c)=>s+cnt(c,['expired']),0)}</b><span>expired</span></div><div><b>${kids.reduce((s,c)=>s+cnt(c,['awaiting','uploaded']),0)}</b><span>awaiting verification</span></div><div><b>${rem.length}</b><span>upcoming renewals</span></div></div>
 <table class="stack"><thead><tr><th>Child</th><th>Completion</th><th>Missing</th><th>Expired</th><th>To verify</th><th></th></tr></thead><tbody>${list.map(c=>`<tr><td><b>${esc(c.first+' '+c.last)}</b></td><td>${c.eval.pct}% ${pctBar(c.eval.pct)}</td><td>${cnt(c,['missing_family','signature'])}</td><td>${cnt(c,['expired'])}</td><td>${cnt(c,['awaiting','uploaded'])}</td><td><a href="#file-${c.id}"><button>Open file</button></a><button data-p7="print" data-c="${c.id}">Print file</button></td></tr>`).join('')}</tbody></table><div id="p7secure"></div>`}

function vMissing(kids){const rows=[];for(const c of kids)for(const r of c.eval.rows)if(['missing_family','signature','missing_template'].includes(r.status)&&r.requirement==='required')rows.push({c,r});
 const tplMissing=tplList().filter(t=>t.type==='form'&&!t.versions.some(v=>v.status==='active'));
 return `${head('Missing Documents','office')}<div class="panel"><h3>Templates the daycare still has to provide</h3><p class="mute">A missing template is the daycare's paper, not the family's.</p>${tplMissing.map(t=>`<div class="rgdoc"><div class="rgdocm"><b>${esc(T(t.title))}</b><small class="mute">${esc(t.requirement)}${t.toConfirm?' · requirement to confirm':''}</small></div><a href="#tpl-${t.key}"><button>Add template</button></a></div>`).join('')||'<p class="mute">None.</p>'}</div>
 <div class="panel" style="margin-top:14px"><h3>Missing from families</h3><table class="stack"><thead><tr><th>Child</th><th>Document</th><th>Status</th><th></th></tr></thead><tbody>${rows.filter(x=>x.r.status!=='missing_template').map(x=>`<tr><td>${esc(x.c.first+' '+x.c.last)}</td><td>${esc(x.r.title)}</td><td>${badge(x.r.status)}</td><td><a href="#file-${x.c.id}"><button>Open file</button></a></td></tr>`).join('')}</tbody></table></div>`}

function vReminders(kids){const rem=reminderList(kids);const S=WKR.settings();const days=(S.remind&&S.remind.days)||[30,14,7];
 return `${head('Expiring Documents','office')}<p class="mute">Reminders appear when the app is opened; no texts or emails are sent.</p>
 <div class="panel"><form class="row" data-p7f="remind"><span>Remind me</span>${[30,14,7].map(n=>`<label class="rgcheck"><input type="checkbox" name="d${n}" ${days.includes(n)?'checked':''}> ${n} <span>days before</span></label>`).join('')}<button type="submit">Save</button></form></div>
 <table class="stack" style="margin-top:12px"><thead><tr><th>Child</th><th>Document</th><th>Date</th><th>When</th><th></th></tr></thead><tbody>${rem.map(x=>`<tr class="p7rem-${x.n<0?'over':x.n<=7?'soon':'later'}"><td>${esc(x.ch.first+' '+x.ch.last)}</td><td>${esc(x.r.title)}</td><td>${esc(fmtD(x.r.expires||x.r.due))}</td><td>${x.n<0?`<b>${-x.n} <span>days overdue</span></b>`:x.n===0?'<b>Today</b>':`${x.n} <span>days</span>`}</td><td><a href="#file-${x.ch.id}"><button>Open file</button></a><button data-p7="addpaper" data-c="${x.ch.id}" data-req="${x.r.key}">Upload replacement</button><button data-p7="request" data-c="${x.ch.id}" data-req="${x.r.key}">Request signature</button><button data-p7="renewed" data-c="${x.ch.id}" data-req="${x.r.key}">Renewal done</button></td></tr>`).join('')||'<tr><td colspan="5" class="mute">Nothing is expiring.</td></tr>'}</tbody></table>`}

/* Document & Policy Manager */
function tplStatus(t){if(t.type==='family')return '<span class="rgbadge" style="background:#eef0f4">Family brings it</span>';
 const a=['en','es'].map(l=>{const v=activeVersion(t,l);if(l==='es'&&!v&&t.kind==='state'&&/English only/.test(t.official&&t.official.langs||''))return '<span class="rgbadge" style="background:#eef0f4">English only (official)</span>';const d=t.versions.find(x=>x.lang===l&&x.status==='draft');return v?`<span class="rgbadge" style="background:#d8f3e3">${l.toUpperCase()} active</span>`:d?`<span class="rgbadge" style="background:#fff1c2">${l.toUpperCase()} draft</span>`:`<span class="rgbadge" style="background:#ffd9cf">${l.toUpperCase()} missing</span>`});return a.join(' ')}
function vManager(){const byCat={};for(const t of tplList())(byCat[t.cat]=byCat[t.cat]||[]).push(t);
 return `${head('Document & Policy Manager','office')}<p class="mute">Add or update paperwork without any programming. Imported documents stay on this tablet and are never published online.</p>
 <div class="row"><button class="btn-go" data-p7="newtpl">Add a new document</button><button data-p7="newcat">New category</button></div>
 ${CATS.filter(c=>byCat[c[0]]).map(c=>`<div class="panel" style="margin-top:14px"><h3>${esc(c[1])}</h3><table class="stack"><thead><tr><th>Document</th><th>Required</th><th>Languages</th><th></th></tr></thead><tbody>${byCat[c[0]].map(t=>`<tr><td><b>${esc(T(t.title))}</b>${t.official?`<br><small class="mute">${esc(t.official.no+' · '+t.official.rev)}</small>`:''}</td><td>${esc({required:'Required',optional:'Optional',conditional:'Only in some cases'}[t.requirement])}${t.toConfirm?' <small class="mute">(to confirm)</small>':''}</td><td>${tplStatus(t)}</td><td><a href="#tpl-${t.key}"><button>Open</button></a></td></tr>`).join('')}</tbody></table></div>`).join('')}`}
function vTemplate(t,done){if(!t)return '<div class="empty"><h3>Not found</h3></div>';const isOff=t.kind==='state';
 return `${head(T(t.title),'docmanager')}
 <div class="two"><div class="panel"><h3>About this document</h3><form class="form" data-p7f="tplset" data-k="${t.key}">
  <label>Name (English)<input name="en" value="${esc(t.title[0])}" ${isOff?'readonly':''}></label><label>Name (Español)<input name="es" value="${esc(t.title[1])}" ${isOff?'readonly':''}></label>
  <label class="wide">Description<input name="desc" value="${esc(t.desc||t.note||'')}"></label>
  <label>Category<select name="cat">${CATS.map(c=>`<option value="${c[0]}" ${t.cat===c[0]?'selected':''}>${esc(c[1])}</option>`).join('')}</select></label>
  <label>Required?<select name="requirement">${[['required','Required'],['optional','Optional'],['conditional','Only in some cases']].map(o=>`<option value="${o[0]}" ${t.requirement===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select></label>
  <label>Only when<select name="condition"><option value="">—</option><option value="restrictions" ${t.condition==='restrictions'?'selected':''}>Family listed a pickup restriction</option><option value="ccap" ${t.condition==='ccap'?'selected':''}>Paid through CCAP</option></select></label>
  <label>Who signs<select name="signers">${['none','1 parent','up to 2 parents','parents (each section separate)','parents + Wise Kids representative','parent+provider','health professional (never the parent)','one signature per permission'].map(o=>`<option ${t.signers===o?'selected':''}>${o}</option>`).join('')}</select></label>
  <label>Renew every (months, 0 = never)<input name="exp" type="number" min="0" value="${esc(t.expiresMonths||0)}"></label>
  <label class="rgcheck wide"><input type="checkbox" name="sign" ${t.signInRegistration?'checked':''} ${t.type!=='form'||isOff||['discipline','late','medical','consent','agreement'].includes(t.key)?'disabled':''}> Families sign it in the registration form (after it is active)</label>
  <div class="row wide"><button type="submit">Save</button></div></form>
  ${t.official?`<table class="bksm"><tbody><tr><th>Official form</th><td>${esc(t.official.no)}</td></tr><tr><th>Revision</th><td>${esc(t.official.rev)}</td></tr><tr><th>Languages</th><td>${esc(t.official.langs)}</td></tr><tr><th>Source</th><td><a href="${esc(t.official.url)}" target="_blank" rel="noopener">state forms page</a></td></tr><tr><th>Last verified</th><td>${esc(fmtD(t.official.verified))}</td></tr></tbody></table><p class="mute bksm">Official wording is never changed.</p>`:''}</div>
 <div class="panel"><h3>Versions</h3>${t.versions.length?`<table class="stack"><thead><tr><th>Language</th><th>Version</th><th>Status</th><th></th></tr></thead><tbody>${t.versions.map(v=>`<tr><td>${v.lang==='es'?'Español':'English'}</td><td>${esc(v.label||'')}<br><small class="mute">${esc(new Date(v.created).toLocaleDateString())}${v.sha256?' · '+esc(v.sha256.slice(0,10)):''}</small></td><td>${badge(v.status==='active'?'verified':v.status==='archived'?'archived':'awaiting').replace(/Verified|Archived|Awaiting verification/,v.status==='active'?'Active':v.status==='archived'?'Archived':'Draft')}${v.mappingReviewed?'':' <small class="mute">positions not reviewed</small>'}</td>
  <td><button data-p7="tplview" data-k="${t.key}" data-v="${v.id}">Preview</button>${t.type!=='family'?`<a href="#map-${t.key}-${v.id}"><button>Field positions</button></a>`:''}${v.status!=='active'?`<button class="btn-go" data-p7="activate" data-k="${t.key}" data-v="${v.id}" ${v.mappingReviewed||t.type==='family'||t.type==='handout'?'':'disabled title="Review field positions first"'}>Activate</button>`:''}${v.status!=='archived'&&v.source!=='bundled'?`<button data-p7="archivev" data-k="${t.key}" data-v="${v.id}">Archive</button>`:''}</td></tr>`).join('')}</tbody></table>`:'<p class="mute">No template yet.</p>'}
  <form class="form" data-p7f="upv" data-k="${t.key}" style="margin-top:10px"><label>Language<select name="lang"><option value="en">English</option><option value="es">Español</option></select></label><label>Version name<input name="label" placeholder="e.g. Rev. 01/2027"></label><label class="filebtn wide">Upload a template (PDF)<input type="file" name="f" hidden accept="application/pdf"></label></form>
  <p class="mute bksm">A new upload starts as a draft. Signed copies of older versions are kept; nothing already signed is replaced.</p>
  <h3>Completion</h3><p>${done?`<b>${done.done}</b> <span>of</span> <b>${done.total}</b> <span>children have it</span>`:''}</p><button data-p7="requestall" data-k="${t.key}">Request updated signatures from all families</button></div></div>`}

/* field-position editor */
const KEYS=[['child.name','Child full name'],['child.first','Child first name'],['child.last','Child last name'],['child.dob','Child birth date'],['child.sex','Child sex'],['child.address','Home address'],['child.start','Start date'],['g1.name','Parent 1 name'],['g1.relationship','Parent 1 relationship'],['g1.phone','Parent 1 phone'],['g1.address','Parent 1 address'],['g2.name','Parent 2 name'],['g2.relationship','Parent 2 relationship'],['g2.phone','Parent 2 phone'],['notify.name','Emergency contact'],['notify.phone','Emergency contact phone'],['doc.name','Doctor'],['doc.phone','Doctor phone'],['center.name','Daycare name'],['center.address','Daycare address'],['today','Today\'s date'],['sig1','Signature 1'],['date1','Signature 1 date'],['sig2','Signature 2'],['date2','Signature 2 date'],['check.yes','Check mark when permission is Yes']];
let ED=null;
const keyLabel=k=>{const f=KEYS.find(x=>x[0]===k);if(f)return f[1];return k.replace(/^g1\./,'Parent 1 ').replace(/^g2\./,'Parent 2 ').replace(/^sign\./,'Signature: ').replace(/^child\./,'Child ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[._]/g,' ')};
async function openEditor(key,vid){const t=REG[key];const v=t&&t.versions.find(x=>x.id===vid);if(!v)return '<div class="empty"><h3>Not found</h3></div>';
 const bytes=v.source==='bundled'?await (await fetch(v.ref)).arrayBuffer():(await WK.vault.vFileBytes(v.ref)).bytes;
 await WK.lib('vendor/pdf-lib.min.js');let acro=[];try{const d=await PDFLib.PDFDocument.load(bytes);acro=d.getForm().getFields().filter(f=>f instanceof PDFLib.PDFTextField||f instanceof PDFLib.PDFCheckBox).map(f=>f.getName())}catch(e){}
 let form=v.mapping;if(!form&&v.source==='bundled'){const M=await loadMap();form=JSON.parse(JSON.stringify(M.forms[v.fid]||{overlay:[]}))}form=form||{overlay:[]};form.overlay=form.overlay||[];
 ED={key,vid,t,v,bytes,form,acro,page:0,sel:-1};return editorHTML()}
function editorHTML(){const {t,v,form,acro}=ED;const opts=KEYS.concat(Object.keys(form.acro||{}).filter(k=>!KEYS.find(x=>x[0]===k)).map(k=>[k,keyLabel(k)]));const cur=n=>(Object.entries(form.acro||{}).find(e=>e[1]===n)||[])[0];
 return `${head('Field positions — '+T(t.title)+' ('+(v.lang==='es'?'Español':'English')+')','tpl-'+t.key)}
 <p class="mute">Tell the app where each answer goes. Wording and layout of the original stay exactly as they are.</p>
 ${acro.length?`<div class="panel"><h3>This PDF has its own fill-in boxes (${acro.length})</h3><table class="stack"><tbody>${acro.slice(0,120).map(n=>`<tr><td><code>${esc(n)}</code></td><td><select data-acro="${esc(n)}"><option value="">— not used —</option>${opts.map(k=>`<option value="${k[0]}" ${cur(n)===k[0]?'selected':''}>${esc(k[1])}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`:''}
 <div class="panel" style="margin-top:12px"><div class="row"><span><b>Place fields on the page</b> — <span>choose what to place, then tap the page.</span></span></div>
 <div class="row"><label>What<select id="edkey">${KEYS.map(k=>`<option value="${k[0]}">${esc(k[1])}</option>`).join('')}</select></label><label>Text size<input id="edsize" type="number" min="6" max="16" value="10"></label>
  <button data-p7="edauto">Find signature lines</button>${ED.recognized?`<span class="rgbadge" style="background:#d8f3e3">Recognized the original document; positions filled in</span>`:''}</div>
 <div class="row"><button data-p7="edpg" data-d="-1">← Page</button><b id="edpgn">${ED.page+1}</b><button data-p7="edpg" data-d="1">Page →</button><button class="btn-red" data-p7="eddel">Delete selected</button></div>
 <div id="edwrap" class="p7ed"><canvas id="edcv"></canvas><div id="edlayer"></div></div>
 <div class="row"><button data-p7="edprev">Preview with a fictional family</button><button class="btn-blue" data-p7="edsave">Save positions</button><label class="rgcheck"><input type="checkbox" id="edrev" ${v.mappingReviewed?'checked':''}> I checked every position in the preview</label></div></div>`}
let edScale=1;
async function edRender(){if(!ED)return;await WK.lib('vendor/pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.min.js';
 const pdf=await pdfjsLib.getDocument({data:new Uint8Array(ED.bytes.slice(0))}).promise;ED.pages=pdf.numPages;ED.page=Math.max(0,Math.min(ED.page,pdf.numPages-1));const pg=await pdf.getPage(ED.page+1);
 const wrap=$('#edwrap');if(!wrap)return;const W=Math.min(wrap.clientWidth||800,900);const vp0=pg.getViewport({scale:1});edScale=W/vp0.width;const vp=pg.getViewport({scale:edScale});ED.pageH=vp0.height;
 const cv=$('#edcv');cv.width=vp.width;cv.height=vp.height;await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;$('#edpgn').textContent=(ED.page+1)+' / '+pdf.numPages;edBoxes()}
function edBoxes(){const L=$('#edlayer');if(!L)return;const lab=keyLabel;
 L.innerHTML=ED.form.overlay.map((e,i)=>e.p!==ED.page?'':`<div class="p7box ${/^sig/.test(e.k)?'sig':e.check?'chk':''} ${ED.sel===i?'on':''}" data-i="${i}" style="left:${e.r[0]*edScale}px;top:${e.r[1]*edScale}px;width:${(e.r[2]-e.r[0])*edScale}px;height:${(e.r[3]-e.r[1])*edScale}px">${esc(lab(e.k))}</div>`).join('')}
function edAdd(x,y){const k=$('#edkey').value;const size=+$('#edsize').value||10;const isSig=/^sig/.test(k),isChk=k==='check.yes';const w=isSig?150:isChk?12:150,h=isSig?22:isChk?12:size+2;
 const px=x/edScale,py=y/edScale;ED.form.overlay.push(Object.assign({k,p:ED.page,r:[px,py-h,px+w,py],size},isChk?{check:1}:{}));ED.sel=ED.form.overlay.length-1;edBoxes()}
async function edAuto(){await WK.lib('vendor/pdf.min.js');const pdf=await pdfjsLib.getDocument({data:new Uint8Array(ED.bytes.slice(0))}).promise;let n=0,sigN=0;
 for(let p=1;p<=pdf.numPages;p++){const pg=await pdf.getPage(p);const H=pg.getViewport({scale:1}).height;const tc=await pg.getTextContent();
  for(const it of tc.items){const s=it.str||'';const re=/_{4,}/g;let m;const x0=it.transform[4],y=it.transform[5],w=it.width||0,h=Math.abs(it.transform[3])||10;if(!s.length)continue;
   while((m=re.exec(s))){const a=x0+w*m.index/s.length,b=x0+w*(m.index+m[0].length)/s.length;const before=s.slice(0,m.index).toLowerCase();
    const isDate=/(date|fecha)\s*:?\s*$/.test(before),isSig=/(sign|firma)/.test(before),isChild=/(child|niñ|menor)/.test(before),isName=/(name|nombre)/.test(before);if(isSig)sigN++;const k=isDate?'date'+Math.max(1,sigN):isSig?'sig'+sigN:isName?(isChild?'child.name':'g1.name'):isChild?'child.name':'g1.name';
    ED.form.overlay.push({k,p:p-1,r:isSig?[a,H-y-h-12,b,H-y-2]:[a+4,H-y-h,b,H-y-2],size:10});n++}}}
 edBoxes();WK.toast(n+' '+tr('lines found. Check each one.'))}
async function edPreview(){await WK.lib('vendor/pdf-lib.min.js');const v=sampleValues();const png=await samplePng();const sigs={};for(const e of ED.form.overlay)if(/^sig|sign\./.test(e.k)&&!/date/.test(e.k))sigs[e.k]=png;
 const r=await WKPdf.fill(PDFLib,ED.bytes.slice(0),ED.form,v,{signatures:sigs});WK.vault.previewBytes(r.bytes,'Preview with a fictional family')}
function sampleValues(){const o={'child.name':'Sample Child (fictional)','child.first':'Sample','child.last':'Child','child.dob':'01/15/2023','child.sex':'F','child.address':'123 Sample St, Berwyn, IL 60402','child.start':'02/01/2027','g1.name':'Ana Sample','g1.relationship':ED&&ED.v.lang==='es'?'Madre':'Mother','g1.phone':'708-555-0100','g1.address':'123 Sample St, Berwyn, IL','g2.name':'Luis Sample','g2.relationship':ED&&ED.v.lang==='es'?'Padre':'Father','g2.phone':'708-555-0101','notify.name':'Rosa Sample','notify.phone':'708-555-0102','doc.name':'Dr. Sample','doc.phone':'708-555-0103','center.name':WK.S.center,'center.address':WKR.settings().address||'','today':fmtD(TODAY()),'date1':fmtD(TODAY()),'date2':fmtD(TODAY()),'check.yes':true};
 for(const e of (ED?ED.form.overlay:[]))if(o[e.k]===undefined&&!/^sig/.test(e.k))o[e.k]=e.check?true:'Sample';return o}
async function samplePng(){const cv=document.createElement('canvas');cv.width=300;cv.height=70;const x=cv.getContext('2d');x.strokeStyle='#14205a';x.lineWidth=4;x.beginPath();x.moveTo(10,50);for(let i=0;i<10;i++)x.lineTo(20+i*28,i%2?15:55);x.stroke();return new Uint8Array(await (await fetch(cv.toDataURL('image/png'))).arrayBuffer())}
async function edSave(){const t=ED.t,v=t.versions.find(x=>x.id===ED.vid);v.mapping=JSON.parse(JSON.stringify(ED.form));v.mappingReviewed=!!($('#edrev')&&$('#edrev').checked);v.mappedAt=Date.now();t.history=t.history||[];t.history.push({at:Date.now(),what:'field positions saved ('+v.lang+')'+(v.mappingReviewed?' and reviewed':'')});await put('templates',t);REG[t.key]=t;WK.toast(tr('Positions saved.'))}

/* ---------- printing and secure export of one child's file ---------- */
async function childBundle(ch,lang){const out=[];const r=ch.reg,c=ch.regChild;
 if(r&&c){const gen=await WKR.generate(r,c,lang,false);out.push(...gen.map(g=>({kind:'form',name:g.name,bytes:g.bytes,type:'application/pdf',ref:g.reference})))}
 const metas=(await WK.vault.vAllMeta()).filter(m=>m.childId===ch.id&&!m.archived&&!/^generated:/.test(m.note||''));
 for(const m of metas){const f=await WK.vault.vFileBytes(m.id);if(f)out.push({kind:'upload',name:m.name,bytes:new Uint8Array(f.bytes),type:m.type,meta:m})}
 return out}
async function printPacket(ch){await WK.lib('vendor/pdf-lib.min.js');const {PDFDocument,StandardFonts,rgb}=PDFLib;const lang=(ch.reg&&ch.reg.lang)||'en';
 const doc=await PDFDocument.create();const font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);const clean=WKPdf.clean;
 const page=()=>doc.addPage([612,792]);let pg,y;const line=(t,f=font,s=11,c=rgb(.11,.14,.2))=>{if(y<60){pg=page();y=740}pg.drawText(clean(t).slice(0,110),{x:54,y,size:s,font:f,color:c});y-=s+7};
 pg=page();pg.drawRectangle({x:0,y:700,width:612,height:92,color:rgb(.15,.39,.85)});pg.drawText(clean(WK.S.center),{x:54,y:740,size:26,font:bold,color:rgb(1,1,1)});pg.drawText('Complete child file',{x:54,y:714,size:14,font,color:rgb(1,1,1)});
 y=650;line(ch.first+' '+ch.last,bold,22);line('Date of birth: '+fmtD(ch.dob));line('Child ID: '+ch.id);line('Printed: '+new Date().toLocaleString());y-=10;
 line('Administrative completion: '+ch.eval.pct+'% of required items ('+ch.eval.done+'/'+ch.eval.total+').');line('This is not a licensing determination. Paper originals remain the official records',font,10);line('until the licensing representative confirms electronic records are accepted.',font,10);
 const items=await childBundle(ch,lang);const parts=[];const skipped=[];
 for(const it of items){if(it.type==='application/pdf'){try{const src=await PDFDocument.load(it.bytes,{ignoreEncryption:true});const pages=await doc.copyPages(src,src.getPageIndices());parts.push({name:it.name,start:doc.getPageCount()+1+2});for(const p of pages)doc.addPage(p);continue}catch(e){skipped.push(it.name+' (could not be combined)');continue}}
  if(/^image\/(jpeg|png)$/.test(it.type)){const img=it.type==='image/png'?await doc.embedPng(it.bytes):await doc.embedJpg(it.bytes);const p=doc.addPage([612,792]);const s=Math.min(532/img.width,712/img.height);p.drawImage(img,{x:40,y:40+(712-img.height*s),width:img.width*s,height:img.height*s});parts.push({name:it.name,start:doc.getPageCount()+2});continue}
  skipped.push(it.name+' ('+it.type+' — download it separately)')}
 /* index and checklist pages go right after the cover */
 const idx=doc.insertPage(1,[612,792]);let iy=740;const il=(t,f=font,s=11)=>{idx.drawText(clean(t).slice(0,100),{x:54,y:iy,size:s,font:f,color:rgb(.11,.14,.2)});iy-=s+7};
 il('Document index',bold,16);for(const p of parts)il('p. '+p.start+'   '+p.name,font,10);if(skipped.length){iy-=6;il('Not combined into this packet (separate files):',bold,11);skipped.forEach(s=>il('- '+s,font,10))}
 const ck=doc.insertPage(2,[612,792]);let cy=740;const cl=(t,f=font,s=10)=>{ck.drawText(clean(t).slice(0,105),{x:54,y:cy,size:s,font:f,color:rgb(.11,.14,.2)});cy-=s+6};
 cl('Completion checklist',bold,16);for(const r of ch.eval.rows)cl((GOOD.includes(r.status)?'[x] ':'[ ] ')+r.title+' — '+STATUS[r.status][0]+(r.expires?' (expires '+fmtD(r.expires)+')':'')+(r.requirement==='optional'?' (optional)':''));
 cy-=8;cl('Missing documents',bold,13);ch.eval.rows.filter(r=>['missing_family','signature','missing_template'].includes(r.status)&&r.requirement==='required').forEach(r=>cl('- '+r.title+' — '+STATUS[r.status][0]));
 const bytes=await doc.save();return{bytes,parts,skipped}}
async function secureFile(ch){const items=await childBundle(ch,(ch.reg&&ch.reg.lang)||'en');
 const index=items.map(it=>({name:it.name,kind:it.kind,type:it.type,size:it.bytes.length,ref:it.ref||false,verified:it.meta?it.meta.status==='verified':null,req:it.meta?it.meta.req||it.meta.category:null}));
 const blob=await WK.bk.makeChildFile({child:{id:ch.id,first:ch.first,last:ch.last,dob:ch.dob},center:WK.S.center,created:new Date().toISOString(),checklist:ch.eval.rows.map(r=>({title:r.title,status:STATUS[r.status][0],expires:r.expires||''})),index},items.map(i=>i.bytes));return{blob,count:items.length}}
async function rawZip(ch){await WK.lib('vendor/fflate.min.js');const items=await childBundle(ch,(ch.reg&&ch.reg.lang)||'en');const files={};const seen={};
 for(const it of items){let n=(it.kind==='form'?'Completed forms/':'Family documents/')+it.name.replace(/[\/\\]/g,'_');if(seen[n])n=n.replace(/(\.\w+)$/,' ('+(++seen[n])+')$1');seen[n]=seen[n]||1;files[n]=[it.bytes,{level:0}]}
 const z=fflate.zipSync(files);return new Blob([z],{type:'application/zip'})}
function saveBlob(b,name){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},60000)}
const safeName=s=>String(s).replace(/[^\p{L}\p{N} .()-]/gu,'').trim();

/* ---------- routing ---------- */
const CACHE={};
function view(key,fn){const st=CACHE[key]||(CACHE[key]={html:null,busy:false,skip:false});if(st.skip){st.skip=false;return st.html}
 if(!st.busy){st.busy=true;fn().then(h=>{st.busy=false;if(h!==st.html){st.html=h;if(location.hash.slice(1)===key){st.skip=true;WK.render();after(key)}}}).catch(e=>{st.busy=false;st.html=`<div class="empty"><h3>Could not open this</h3><p class="mute">${esc(e.message)}</p></div>`;if(location.hash.slice(1)===key){st.skip=true;WK.render()}})}
 return st.html??'<div class="empty"><h3>Opening…</h3></div>'}
let Q='',QI='';
const prevRoute=window.WKRoute;
window.WKRoute=h=>{const base=prevRoute?prevRoute(h):null;if(base!=null&&!/^(office|childfiles|file-|inspection|missing|reminders|docmanager|tpl-|map-)/.test(h))return base;
 if(document.body.classList.contains('regmode'))return base;
 const gate=(k,w,fn)=>!window.WKAdmin||!WKAdmin.ok()?WKAdmin.card(w):view(k,fn);
 if(h==='office')return gate(h,'Office',async()=>{await ready;return vOffice(await allChildren(),await WKR.allRegs())});
 if(h==='childfiles')return gate(h,'Child Files',async()=>{await ready;return vChildFiles(await allChildren(),Q)});
 if(h.startsWith('file-'))return gate(h,'Child Files',async()=>{await ready;const ch=(await allChildren()).find(c=>c.id===h.slice(5));return ch?vFile(ch):'<div class="empty"><h3>Child not found</h3></div>'});
 if(h==='inspection')return gate(h,'Inspection Center',async()=>{await ready;return vInspection(await allChildren(),QI)});
 if(h==='missing')return gate(h,'Missing Documents',async()=>{await ready;return vMissing(await allChildren())});
 if(h==='reminders')return gate(h,'Expiring Documents',async()=>{await ready;return vReminders(await allChildren())});
 if(h==='docmanager')return gate(h,'Document & Policy Manager',async()=>{await ready;return vManager()});
 if(h.startsWith('tpl-'))return gate(h,'Document & Policy Manager',async()=>{await ready;const t=REG[h.slice(4)];let done=null;if(t){const kids=await allChildren();const rows=kids.map(c=>c.eval.rows.find(r=>r.key===t.key)).filter(r=>r&&r.status!=='na');done={done:rows.filter(r=>GOOD.includes(r.status)).length,total:rows.length}}return vTemplate(t,done)});
 if(h.startsWith('map-'))return gate(h,'Document & Policy Manager',async()=>{await ready;const m=h.slice(4).match(/^(.+?)-(v-.+|ver.+)$/);return m?await openEditor(m[1],m[2]):'<div class="empty"><h3>Not found</h3></div>'});
 return base};
function after(h){const q=$('#p7q')||$('#p7iq');if(q&&document.activeElement!==q&&(Q||QI)){q.focus();q.setSelectionRange(q.value.length,q.value.length)}if(h.startsWith('map-')&&ED)setTimeout(edRender,0);if(h.startsWith('file-'))showRequests(h.slice(5))}
const prevAfter=window.WKAfter;
window.WKAfter=h=>{if(prevAfter)prevAfter(h);if(document.body.classList.contains('regmode'))return;
 const cv0=$('#edcv');if(h.startsWith('map-')&&ED&&cv0&&!cv0.width)setTimeout(edRender,0);
 const bar=document.getElementById('regbar');if(bar&&!document.getElementById('p7office')){const a=document.createElement('a');a.href='#office';a.id='p7office';a.innerHTML='<button type="button" class="btn-blue">Office</button>';bar.appendChild(a);
  if(remCount){const r=document.createElement('a');r.href='#reminders';r.className='regnew regdue';r.id='p7rem';r.innerHTML=`<b>${remCount}</b> <span>${remCount>1?'documents need renewal':'document needs renewal'}</span>`;bar.prepend(r)}}};
let remCount=0;async function refreshRem(){try{await ready;const n=reminderList(await allChildren()).length;if(n!==remCount){remCount=n;const h=location.hash.slice(1)||'today';if(h==='today'||h==='kids'){const old=document.getElementById('regbar');if(old)old.remove();WK.render()}}}catch(e){}}
setInterval(refreshRem,6000);setTimeout(refreshRem,1500);
async function showRequests(id){const box=document.getElementById('p7req-'+id);if(!box)return;const rq=(await all('requests')).filter(x=>x.childId===id);box.innerHTML=rq.map(x=>`<div>${esc(new Date(x.at).toLocaleDateString())} — ${esc((REG[x.req]?T(REG[x.req].title):x.req))}: ${esc(x.reason||'')} · <b>${x.status==='open'?'Open':'Done'}</b></div>`).join('')||'<p class="mute">None.</p>'}
const refresh=k=>{for(const x in CACHE)CACHE[x].skip=false;WK.render()};

/* ---------- actions ---------- */
document.addEventListener('input',ev=>{if(ev.target.id==='p7q'){Q=ev.target.value;clearTimeout(window.__p7t);window.__p7t=setTimeout(()=>{delete CACHE.childfiles;WK.render();const i=$('#p7q');if(i){i.focus();i.setSelectionRange(Q.length,Q.length)}},300)}
 if(ev.target.id==='p7iq'){QI=ev.target.value;clearTimeout(window.__p7t);window.__p7t=setTimeout(()=>{delete CACHE.inspection;WK.render();const i=$('#p7iq');if(i){i.focus();i.setSelectionRange(QI.length,QI.length)}},300)}});
document.addEventListener('change',async ev=>{const t=ev.target;
 if(t.dataset.acro!=null&&ED){ED.form.acro=ED.form.acro||{};for(const [k,n] of Object.entries(ED.form.acro))if(n===t.dataset.acro)delete ED.form.acro[k];if(t.value)ED.form.acro[t.value]=t.dataset.acro}
 if(t.closest&&t.closest('form[data-p7f=upv]')&&t.name==='f'&&t.files[0]){const f=t.closest('form');const key=f.dataset.k;const file=t.files[0];t.value='';await uploadVersion(key,file,f.lang.value,f.label.value)}
 if(t.id==='p7open'&&t.files[0]){const file=t.files[0];t.value='';const pw=prompt(tr('Backup password or recovery key'));if(!pw)return;try{const p=await WK.bk.openChildFile(file,pw);const box=$('#p7secure');window.__p7open=p;
   box.innerHTML=`<div class="panel" style="margin-top:12px"><h3>${esc(p.meta.child.first+' '+p.meta.child.last)}</h3><p class="mute">${esc(p.meta.center)} · ${esc(new Date(p.meta.created).toLocaleString())} · <span>every file checked</span></p>${p.meta.index.map((x,i)=>`<div class="rgdoc"><div class="rgdocm"><b>${esc(x.name)}</b><small class="mute">${esc(x.kind)} · ${WK.fmtSize(x.size)}</small></div><button data-p7="openfile" data-i="${i}">Save</button></div>`).join('')}</div>`}catch(e){WK.toast(tr({password:'That password or recovery key does not open this file.',damaged:'This file is damaged, incomplete or was changed.',notbackup:'That is not a Wise Kids child file.'}[e.message]||'That did not work.'))}}});
async function uploadVersion(key,file,lang,label){const t=REG[key];try{const m=await WK.vault.vSave(file,{childId:'_templates',category:'other',note:'template:'+key+':'+lang});
 const M=await loadMap();let mapping=null,recognized=false;for(const [fid,meta] of Object.entries(M.meta))if(meta.sha256===m.sha256&&M.forms[fid]){mapping=JSON.parse(JSON.stringify(M.forms[fid]));recognized=fid}
 const v={id:uid('ver'),lang,source:'vault',ref:m.id,sha256:m.sha256,label:label||file.name,status:'draft',mapping,mappingReviewed:false,recognized,created:Date.now()};
 t.versions.push(v);t.history=t.history||[];t.history.push({at:Date.now(),what:'draft uploaded ('+lang+')'});await put('templates',t);REG[key]=t;WK.toast(tr(recognized?'Uploaded. The original was recognized and field positions were filled in for review.':'Uploaded as a draft. Set the field positions next.'));refresh()}catch(e){WK.toast(tr(WK.vault.VERR[e.message]||'That did not work.'))}}
document.addEventListener('submit',async ev=>{const f=ev.target.closest&&ev.target.closest('form[data-p7f]');if(!f)return;ev.preventDefault();
 if(f.dataset.p7f==='tplset'){const t=REG[f.dataset.k];if(t.kind!=='state')t.title=[f.en.value,f.es.value];t.desc=f.desc.value;t.cat=f.cat.value;t.requirement=f.requirement.value;t.condition=f.condition.value;t.signers=f.signers.value;t.expiresMonths=+f.exp.value||0;if(f.sign&&!f.sign.disabled)t.signInRegistration=f.sign.checked;t.history.push({at:Date.now(),what:'settings changed'});await put('templates',t);WK.toast(tr('Saved'));refresh()}
 if(f.dataset.p7f==='remind'){const S=WKR.settings();S.remind={days:[30,14,7].filter(n=>f['d'+n].checked)};WKR.saveSet();WK.toast(tr('Saved'));refresh()}});
document.addEventListener('pointerdown',ev=>{if(!ED)return;const box=ev.target.closest&&ev.target.closest('.p7box');const layer=ev.target.closest&&ev.target.closest('#edlayer');if(!layer)return;ev.preventDefault();
 const L=$('#edlayer').getBoundingClientRect();
 if(box){const i=+box.dataset.i;ED.sel=i;const e=ED.form.overlay[i];const sx=ev.clientX,sy=ev.clientY,r0=e.r.slice();
  const mv=m=>{const dx=(m.clientX-sx)/edScale,dy=(m.clientY-sy)/edScale;e.r=[r0[0]+dx,r0[1]+dy,r0[2]+dx,r0[3]+dy];box.style.left=e.r[0]*edScale+'px';box.style.top=e.r[1]*edScale+'px'};
  const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);edBoxes()};addEventListener('pointermove',mv);addEventListener('pointerup',up);edBoxes();return}
 edAdd(ev.clientX-L.left,ev.clientY-L.top)});
document.addEventListener('click',async ev=>{const b=ev.target.closest&&ev.target.closest('[data-p7]');if(!b)return;const a=b.dataset.p7,d=b.dataset;
 if(!WKAdmin.ok()&&a!=='lock'){WKAdmin.prompt('This needs the administrator.');return}
 const kids=async()=>await allChildren(),findC=async id=>(await kids()).find(c=>c.id===id);
 if(a==='lock'){WKAdmin.lock();return}
 if(a==='verify'){const m=await WK.vault.vMeta(d.doc);m.status='verified';m.verifiedAt=Date.now();m.verifyHistory=(m.verifyHistory||[]).concat({at:Date.now(),what:'verified'});await WK.vault.vPutMeta(m);WK.vault.resetCache();refresh()}
 if(a==='addpaper'){const ch=await findC(d.c);const t=REG[d.req];WK.modal(`<h3>${esc(T(t.title))}</h3><p class="mute">${esc(ch.first+' '+ch.last)} · <span>Add a paper copy or a photo. It is linked to this child only.</span></p>
  <form class="form" id="p7pf"><label class="filebtn wide">Choose a file or take a photo<input type="file" name="f" hidden accept="application/pdf,image/*"></label><p class="wide mute" id="p7fn"></p>
  <label>Date signed or issued<input type="date" name="on"></label><label>Expires (if any)<input type="date" name="exp"></label><label class="rgcheck wide"><input type="checkbox" name="ver"> I checked this document</label>
  <div class="row wide"><button type="button" data-act="close">Cancel</button><button class="btn-go" type="submit">Save to the child file</button></div><p class="rgerr wide" id="p7err"></p></form>`);
  $('#p7pf').f.onchange=e=>{$('#p7fn').textContent=e.target.files[0]?e.target.files[0].name:''};
  $('#p7pf').onsubmit=async e=>{e.preventDefault();const f=e.target;const file=f.f.files[0];if(!file){$('#p7err').textContent=tr('Choose a file first.');return}
   try{const prev=(await WK.vault.vAllMeta()).find(m=>m.childId===ch.id&&m.req===t.key&&!m.archived);
    const m=await WK.vault.vSave(file,{childId:ch.id,category:t.uploadCat||(t.cat==='medical'?'health':'agreement'),note:'paper:'+t.key,replaces:prev?prev.id:undefined});
    m.req=t.key;m.dateOn=f.on.value||'';m.expires=f.exp.value||(t.expiresMonths&&f.on.value?addMonths(f.on.value,t.expiresMonths):'');if(f.ver.checked){m.status='verified';m.verifiedAt=Date.now()}m.verifyHistory=[{at:Date.now(),what:f.ver.checked?'added and verified':'added'}];
    await WK.vault.vPutMeta(m);if(ch.roster){const k=WK.kid(ch.id);k.docs=k.docs||[];const old=k.docs.find(x=>x.vault===(prev&&prev.id));if(old){old.vault=m.id;old.name=m.name;if(m.expires)old.exp=m.expires}else k.docs.push({id:'d'+Date.now().toString(36),vault:m.id,name:m.name,cat:m.category,added:TODAY(),...(m.expires?{exp:m.expires}:{})});WK.putKid(k);WK.save()}
    for(const q of (await all('requests')).filter(x=>x.childId===ch.id&&x.req===t.key&&x.status==='open')){q.status='done';q.doneAt=Date.now();await put('requests',q)}
    WK.modal('');WK.vault.resetCache();WK.toast(tr('Saved to the child file.'));refresh()}catch(x){$('#p7err').textContent=tr(WK.vault.VERR[x.message]||'That did not work.')}}}
 if(a==='request'){const reason=prompt(tr('Why is a new signature needed?'),tr('Updated document'));if(reason===null)return;await put('requests',{id:uid('rq'),childId:d.c,req:d.req,reason,at:Date.now(),status:'open'});WK.toast(tr('Request saved. It shows in the child file until a new copy is added.'));refresh()}
 if(a==='requestall'){const reason=prompt(tr('Why is a new signature needed?'),tr('New version of the document'));if(reason===null)return;const ks=await kids();let n=0;for(const c of ks){await put('requests',{id:uid('rq'),childId:c.id,req:d.k,reason,at:Date.now(),status:'open'});n++}WK.toast(n+' '+tr('requests saved.'))}
 if(a==='renewed'){const ch=await findC(d.c);const row=ch.eval.rows.find(r=>r.key===d.req);if(row&&row.doc){row.doc.renewedAt=Date.now();row.doc.verifyHistory=(row.doc.verifyHistory||[]).concat({at:Date.now(),what:'renewal marked done'});await WK.vault.vPutMeta(row.doc)}WK.toast(tr('Marked as renewed.'));refresh()}
 if(a==='print'){b.disabled=true;const old=b.textContent;b.textContent=tr('Preparing…');try{const ch=await findC(d.c);const r=await printPacket(ch);window.__p7last={b:new Blob([r.bytes],{type:'application/pdf'}),name:safeName('Child file - '+ch.last+' '+ch.first+' - '+TODAY())+'.pdf'};
   const box=$('#p7out-'+ch.id)||$('#p7secure');if(box)box.innerHTML=`<div class="rgok">${tr('Printable child file ready')} (${r.parts.length} ${tr('documents')}${r.skipped.length?', '+r.skipped.length+' '+tr('kept as separate files'):''}). <button class="btn-blue" data-p7="savelast">${tr('Open or save the PDF')}</button></div>`;saveBlob(window.__p7last.b,window.__p7last.name)}catch(e){WK.toast('Could not make the file: '+e.message)}finally{b.disabled=false;b.textContent=old}}
 if(a==='secure'){const ch=await findC(d.c);b.disabled=true;const old=b.textContent;b.textContent=tr('Locking the file…');try{const r=await secureFile(ch);window.__p7last={b:r.blob,name:safeName('Child file - '+ch.last+' '+ch.first+' - '+TODAY())+'.wkchild'};
   const box=$('#p7out-'+ch.id);if(box)box.innerHTML=`<div class="rgok">${tr('Locked child file ready')} (${r.count} ${tr('documents')}). ${tr('It opens with the backup password or the printed recovery key, in Inspection Center → Open a secure child file.')} <button class="btn-blue" data-p7="savelast">${tr('Save the file')}</button></div>`;saveBlob(window.__p7last.b,window.__p7last.name)}catch(e){WK.toast(tr(e.message==='setup'?'Create the backup password in Backup & Restore first.':'Could not make the file.'))}finally{b.disabled=false;b.textContent=old}}
 if(a==='savelast'&&window.__p7last)saveBlob(window.__p7last.b,window.__p7last.name);
 if(a==='rawzip'){if(!confirm(tr('This ZIP is NOT encrypted. Anyone who gets the file can read this child\'s private records. Only use it to copy the file to a computer you control. Continue?')))return;const ch=await findC(d.c);const z=await rawZip(ch);window.__p7last={b:z,name:safeName('Child file UNENCRYPTED - '+ch.last+' '+ch.first)+'.zip'};const box=$('#p7out-'+ch.id);if(box)box.innerHTML=`<div class="rgwarn">${tr('Unencrypted ZIP ready. Keep it only on a computer you control.')} <button data-p7="savelast">${tr('Save the file')}</button></div>`;saveBlob(z,window.__p7last.name)}
 if(a==='openfile'&&window.__p7open){const p=window.__p7open;const x=p.meta.index[+d.i];saveBlob(new Blob([p.files[+d.i]],{type:x.type}),x.name)}
 if(a==='inspprint'){await WK.lib('vendor/pdf-lib.min.js');const {PDFDocument,StandardFonts,rgb}=PDFLib;const doc=await PDFDocument.create();const f=await doc.embedFont(StandardFonts.Helvetica),fb=await doc.embedFont(StandardFonts.HelveticaBold);let pg=doc.addPage([612,792]),y=740;
  const ln=(t,ft=f,s=10)=>{if(y<50){pg=doc.addPage([612,792]);y=740}pg.drawText(WKPdf.clean(t).slice(0,110),{x:40,y,size:s,font:ft,color:rgb(.1,.1,.1)});y-=s+5};
  ln(WK.S.center+' — inspection checklist',fb,16);ln('Printed '+new Date().toLocaleString()+'. Administrative summary, not a licensing determination.');y-=6;
  for(const c of await kids()){ln(c.first+' '+c.last+' — '+c.eval.pct+'% ('+c.eval.done+'/'+c.eval.total+')',fb,11);for(const r of c.eval.rows.filter(r=>r.status!=='na'))ln('   '+(GOOD.includes(r.status)?'[x] ':'[ ] ')+r.title+' — '+STATUS[r.status][0]+(r.expires?' · exp '+fmtD(r.expires):''),f,9);y-=4}
  saveBlob(new Blob([await doc.save()],{type:'application/pdf'}),safeName('Inspection checklist - '+TODAY())+'.pdf')}
 if(a==='tplview'){const t=REG[d.k],v=t.versions.find(x=>x.id===d.v);const bytes=v.source==='bundled'?await (await fetch(v.ref)).arrayBuffer():(await WK.vault.vFileBytes(v.ref)).bytes;WK.vault.previewBytes(new Uint8Array(bytes),T(t.title))}
 if(a==='activate'){const t=REG[d.k],v=t.versions.find(x=>x.id===d.v);if(!v.mappingReviewed&&t.type==='form'){WK.toast(tr('Review the field positions first.'));return}
  if(t.key==='agreement'&&!confirm(tr('Activate the Enrollment Agreement? Only do this after the director approved every term, including fees.')))return;
  for(const o of t.versions)if(o.lang===v.lang&&o.status==='active'&&o.id!==v.id){o.status='archived';o.archivedAt=Date.now()}v.status='active';v.activatedAt=Date.now();t.history.push({at:Date.now(),what:'activated '+v.lang+' '+v.label});await put('templates',t);REG[t.key]=t;WK.toast(tr('Active. Earlier signed copies are kept.'));refresh()}
 if(a==='archivev'){const t=REG[d.k],v=t.versions.find(x=>x.id===d.v);v.status='archived';v.archivedAt=Date.now();t.history.push({at:Date.now(),what:'archived '+v.lang+' '+v.label});await put('templates',t);refresh()}
 if(a==='newtpl'){const name=prompt(tr('Name of the new document (English)'));if(!name)return;const key='doc'+Date.now().toString(36);const t={key,type:'form',kind:'daycare',cat:'other',title:[name,name],requirement:'optional',signers:'1 parent',expiresMonths:0,versions:[],created:Date.now(),history:[{at:Date.now(),what:'added'}]};await put('templates',t);REG[key]=t;location.hash='tpl-'+key}
 if(a==='newcat'){const name=prompt(tr('Name of the new category'));if(!name)return;CATS.push(['cat'+Date.now().toString(36),name]);await put('templates',{key:'__cats',list:CATS,versions:[]});refresh()}
 if(a==='edpg'){ED.page+=+d.d;ED.sel=-1;edRender()}
 if(a==='eddel'&&ED.sel>=0){ED.form.overlay.splice(ED.sel,1);ED.sel=-1;edBoxes()}
 if(a==='edauto')edAuto();
 if(a==='edprev')edPreview();
 if(a==='edsave')edSave();
});

window.WKTpl={ready,get,available,list:tplList,reg:()=>REG,regKeyOf,evaluate,allChildren,reminderList,printPacket,secureFile,STATUS,
 extraDocs:()=>tplList().filter(t=>t.signInRegistration&&t.type==='form'&&t.versions.some(v=>v.status==='active'))};

WK.addES({'Office':'Oficina','Lock':'Bloquear','Everything for enrollment and paperwork, on this tablet only.':'Todo para inscripciones y papeles, solo en esta tableta.','Pending Enrollments':'Inscripciones pendientes','waiting for review':'esperando revisión','Child Files':'Expedientes','children':'niños','Missing Documents':'Documentos que faltan','required items open':'pendientes obligatorios',
 'Expiring Documents':'Documentos por vencer','need attention':'necesitan atención','Document & Policy Manager':'Administrador de documentos y políticas','Templates, languages, field positions':'Plantillas, idiomas, posiciones','Inspection Center':'Centro de inspección','Find any paper fast':'Encuentre cualquier papel rápido','Fees stay off until confirmed':'Las cuotas no se usan hasta confirmarlas','Save to the external drive':'Guardar en el disco externo','Hand the tablet to a family':'Entregar la tableta a una familia',
 'Search by child':'Buscar por niño','In the class':'En la clase','Registration':'Inscripción','required items done':'obligatorios listos','Complete child file':'Expediente completo','Print Complete Child File':'Imprimir expediente completo','Download Secure Child File':'Descargar expediente protegido',
 'of required paperwork is done':'de los papeles obligatorios está listo','Administrative completion only. This is not a licensing determination.':'Solo avance administrativo. No es una determinación de licencia.','Child information':'Información del niño','Family information':'Información de la familia','Date of birth':'Fecha de nacimiento','Child ID':'Número del niño','Start date':'Fecha de inicio','Schedule':'Horario','Room':'Salón',
 'Enrollment paperwork':'Papeles de inscripción','Medical records':'Registros médicos','Identification and permissions':'Identificación y permisos','Policies and agreements':'Políticas y acuerdos','Existing daycare records':'Registros de la guardería','Attendance events':'Entradas y salidas','Check-in and check-out signatures':'Firmas de entrada y salida','Payments recorded':'Pagos registrados',
 'These stay exactly as they are; the child file only reads them.':'Estos quedan exactamente igual; el expediente solo los lee.','Document history':'Historial de documentos','Requests for new signatures':'Solicitudes de firmas nuevas','Unencrypted ZIP for a computer…':'ZIP sin cifrar para una computadora…',
 'Missing template':'Falta la plantilla','Missing family document':'Falta documento de la familia','Uploaded':'Subido','Awaiting verification':'Esperando revisión','Signature required':'Falta firma','Expiring soon':'Vence pronto','Expired':'Vencido','Optional — not provided':'Opcional — no entregado','Signed electronically':'Firmado electrónicamente',
 'Add paper copy':'Agregar copia en papel','Replace':'Reemplazar','Request new signature':'Pedir firma nueva','Renewal done':'Renovación lista','Older versions':'Versiones anteriores','Enrollment Settings':'Ajustes de inscripción','The family lost the code':'La familia perdió el código','Register New Family':'Inscribir una familia nueva','← Child Files':'← Expedientes','← Office':'← Oficina','← Back':'← Atrás','Signature history':'Historial de firmas','Billing':'Cobros','Unencrypted ZIP for a computer…':'ZIP sin cifrar para una computadora…','Optional':'Opcional','Requirement to confirm':'Requisito por confirmar','Added':'Agregado','signed or dated':'firmado o fechado','expires':'vence','verified':'revisado',
 'Find any child\'s paperwork quickly. Completion here is administrative, not an official licensing result.':'Encuentre rápido los papeles de cualquier niño. El avance es administrativo, no un resultado oficial de licencia.','Print inspection checklist':'Imprimir lista de inspección','Open a secure child file':'Abrir un expediente protegido','missing':'faltan','expired':'vencidos','awaiting verification':'por revisar','upcoming renewals':'renovaciones próximas',
 'Completion':'Avance','Missing':'Faltan','To verify':'Por revisar','Open file':'Abrir expediente','Print file':'Imprimir expediente','Templates the daycare still has to provide':'Plantillas que la guardería aún debe dar','A missing template is the daycare\'s paper, not the family\'s.':'Una plantilla que falta es papel de la guardería, no de la familia.','Add template':'Agregar plantilla','Missing from families':'Faltan de las familias',
 'Reminders appear when the app is opened; no texts or emails are sent.':'Los recordatorios aparecen al abrir la app; no se envían mensajes ni correos.','Remind me':'Recordarme','days before':'días antes','Upload replacement':'Subir reemplazo','Request signature':'Pedir firma','days overdue':'días de atraso','days':'días','Nothing is expiring.':'Nada está por vencer.',
 'Add or update paperwork without any programming. Imported documents stay on this tablet and are never published online.':'Agregue o actualice papeles sin programar. Los documentos importados se quedan en esta tableta y nunca se publican en línea.','Add a new document':'Agregar un documento nuevo','New category':'Categoría nueva','Document':'Documento','Required':'Obligatorio','Languages':'Idiomas','Family brings it':'Lo trae la familia','English only (official)':'Solo en inglés (oficial)','Only in some cases':'Solo en algunos casos',
 'About this document':'Sobre este documento','Name (English)':'Nombre (inglés)','Name (Español)':'Nombre (español)','Description':'Descripción','Category':'Categoría','Required?':'¿Obligatorio?','Only in some cases':'Solo en algunos casos','Only when':'Solo cuando','Family listed a pickup restriction':'La familia anotó una restricción de recogida','Paid through CCAP':'Pagado con CCAP','Who signs':'Quién firma','Renew every (months, 0 = never)':'Renovar cada (meses, 0 = nunca)',
 'Families sign it in the registration form (after it is active)':'Las familias lo firman en la inscripción (cuando esté activo)','Versions':'Versiones','Preview':'Vista previa','Field positions':'Posiciones de los campos','Activate':'Activar','Archive':'Archivar','No template yet.':'Aún no hay plantilla.','Version name':'Nombre de la versión','Upload a template (PDF)':'Subir una plantilla (PDF)',
 'A new upload starts as a draft. Signed copies of older versions are kept; nothing already signed is replaced.':'Lo que se sube empieza como borrador. Las copias firmadas de versiones anteriores se guardan; nada firmado se reemplaza.','children have it':'niños lo tienen','of':'de','Request updated signatures from all families':'Pedir firmas nuevas a todas las familias',
 'Tell the app where each answer goes. Wording and layout of the original stay exactly as they are.':'Indique dónde va cada respuesta. El texto y el diseño del original quedan exactamente igual.','Place fields on the page':'Colocar campos en la página','choose what to place, then tap the page.':'elija qué colocar y toque la página.','What':'Qué','Text size':'Tamaño de letra','Find signature lines':'Buscar líneas de firma','Delete selected':'Borrar seleccionado',
 'Preview with a fictional family':'Vista previa con una familia ficticia','Save positions':'Guardar posiciones','I checked every position in the preview':'Revisé cada posición en la vista previa','Positions saved.':'Posiciones guardadas.','lines found. Check each one.':'líneas encontradas. Revise cada una.',
 'Printable child file ready':'Expediente para imprimir listo','documents':'documentos','kept as separate files':'quedaron como archivos aparte','Open or save the PDF':'Abrir o guardar el PDF','Locked child file ready':'Expediente protegido listo','Save the file':'Guardar el archivo','Unencrypted ZIP ready. Keep it only on a computer you control.':'ZIP sin cifrar listo. Guárdelo solo en una computadora que usted controle.','Preparing…':'Preparando…','Locking the file…':'Protegiendo el archivo…',
 'It opens with the backup password or the printed recovery key, in Inspection Center → Open a secure child file.':'Se abre con la contraseña de respaldo o la clave de recuperación impresa, en Centro de inspección → Abrir un expediente protegido.','Create the backup password in Backup & Restore first.':'Primero cree la contraseña de respaldo en Respaldo y restauración.',
 'Add a paper copy or a photo. It is linked to this child only.':'Agregue una copia en papel o una foto. Queda ligada solo a este niño.','Choose a file or take a photo':'Elija un archivo o tome una foto','Date signed or issued':'Fecha de firma o emisión','Expires (if any)':'Vence (si aplica)','I checked this document':'Revisé este documento','Save to the child file':'Guardar en el expediente','Saved to the child file.':'Guardado en el expediente.','Choose a file first.':'Primero elija un archivo.',
 'Uploaded. The original was recognized and field positions were filled in for review.':'Subido. Se reconoció el original y las posiciones quedaron listas para revisar.','Uploaded as a draft. Set the field positions next.':'Subido como borrador. Ahora coloque los campos.','Active. Earlier signed copies are kept.':'Activo. Las copias firmadas anteriores se guardan.','Review the field positions first.':'Primero revise las posiciones.','Marked as renewed.':'Marcado como renovado.',
 'Request saved. It shows in the child file until a new copy is added.':'Solicitud guardada. Aparece en el expediente hasta que se agregue una copia nueva.','requests saved.':'solicitudes guardadas.','documents need renewal':'documentos necesitan renovación','document needs renewal':'documento necesita renovación','Back':'Atrás','Open':'Abrir','Download':'Descargar','Print':'Imprimir','Mark verified':'Marcar revisado','Save':'Guardar','Saved':'Guardado','None.':'Ninguno.','Nothing recorded yet':'Nada registrado aún',
 'Required':'Obligatorio','Parent Handbook acknowledgment':'Acuse del Manual para padres','Backup password or recovery key':'Contraseña de respaldo o clave de recuperación','Why is a new signature needed?':'¿Por qué se necesita una firma nueva?','Updated document':'Documento actualizado','New version of the document':'Versión nueva del documento','Name of the new document (English)':'Nombre del documento nuevo (inglés)','Name of the new category':'Nombre de la categoría nueva'});
})();
