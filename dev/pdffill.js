/* Wise Kids Center — fills the ORIGINAL form PDFs with registration data.
   Official wording, layout, form numbers and revision dates are never changed:
   values are typed into the form's own fields (CFS 428 / CFS 593 English) or
   placed on the blank lines of flat forms. Signatures are drawn on signature lines. */
(function(root){
'use strict';
const WIN_ANSI=/[^\x20-\x7E\u00A0-\u00FF\u2018\u2019\u201C\u201D\u2013\u2014\u2026\u20AC]/g;
const clean=s=>String(s==null?'':s).replace(/[\r\n\t]+/g,' ').replace(WIN_ANSI,'?').trim();

function fitSize(font,text,w,max,min){let s=max;while(s>min&&font.widthOfTextAtSize(text,s)>w)s-=0.5;return s}
function splitLines(font,text,w,size){const words=clean(text).split(/\s+/).filter(Boolean),out=[];let cur='';
  for(const x of words){const t=cur?cur+' '+x:x;if(font.widthOfTextAtSize(t,size)<=w)cur=t;else{if(cur)out.push(cur);cur=x}}if(cur)out.push(cur);return out}

/* keys ending in 2,3 (e.g. h.medical, h.medical2) continue the text of the first line */
function spreadMultiline(entries,values,font){
  const groups={};for(const e of entries){if(e.check||e.rot)continue;if(values[e.k]!=null&&values[e.k]!=='')continue;const m=e.k.match(/^(.*?)(\d)$/);const base=m&&values[m[1]]!==undefined?m[1]:null;if(base){(groups[base]=groups[base]||[]).push(e)}}
  const out=Object.assign({},values);
  for(const [base,extra] of Object.entries(groups)){extra.sort((a,b)=>a.k.localeCompare(b.k,undefined,{numeric:true}));const first=entries.find(e=>e.k===base);const lines=first?[first,...extra]:extra;delete out[base];
    let rest=clean(values[base]);if(!rest)continue;
    lines.forEach((e,i)=>{const w=(e.r?e.r[2]-e.r[0]:e.w||240)-4,size=9;const parts=splitLines(font,rest,w,size);const take=i===lines.length-1?parts.join(' '):parts[0]||'';out[e.k]=take;rest=parts.slice(1).join(' ')})}
  return out}

async function fill(PDFLib,templateBytes,form,values,opts){
  opts=opts||{};const {PDFDocument,StandardFonts,rgb,degrees}=PDFLib;
  const doc=await PDFDocument.load(templateBytes,{updateMetadata:false});
  const font=await doc.embedFont(StandardFonts.Helvetica);
  const pages=doc.getPages();
  const ov=form.overlay||[];
  const vals=spreadMultiline(ov.concat(Object.keys(form.acro||{}).map(k=>({k,w:(form.acroW||{})[k]}))),values,font);
  const filled=[],missingKeys=[];
  if(form.acro){const f=doc.getForm();
    for(const [k,name] of Object.entries(form.acro)){const v=vals[k];if(v==null||v==='')continue;
      try{const tf=f.getTextField(name);tf.setText(clean(v));filled.push(k)}catch(e){missingKeys.push(k)}}
    try{f.updateFieldAppearances(font)}catch(e){}
    if(opts.flatten!==false){try{f.flatten()}catch(e){}}}
  for(const e of ov){const pg=pages[e.p];if(!pg)continue;const H=pg.getHeight();const [x0,y0,x1,y1]=e.r;
    if(e.check){if(vals[e.k]){const cx=(x0+x1)/2,cy=H-(y0+y1)/2;pg.drawLine({start:{x:cx-4,y:cy},end:{x:cx-1,y:cy-4},thickness:1.6,color:rgb(0.05,0.15,0.55)});pg.drawLine({start:{x:cx-1,y:cy-4},end:{x:cx+6,y:cy+6},thickness:1.6,color:rgb(0.05,0.15,0.55)});filled.push(e.k)}continue}
    const sig=opts.signatures&&opts.signatures[e.k];
    if(sig){const img=await doc.embedPng(sig);const rot=e.rot||0;
      if(rot===90){const len=y1-y0,th=x1-x0;const s=Math.min(len/img.width,th/img.height);const w=img.width*s,h=img.height*s;
        pg.drawImage(img,{x:x1,y:H-y1,width:w,height:h,rotate:degrees(90)})}
      else{const w=x1-x0,h=y1-y0;const s=Math.min(w/img.width,h/img.height);pg.drawImage(img,{x:x0,y:H-y1+1,width:img.width*s,height:img.height*s})}
      filled.push(e.k);continue}
    const v=vals[e.k];if(v==null||v==='')continue;const text=clean(v);
    if(e.rot===90){const len=y1-y0;const size=fitSize(font,text,len-4,10,5);pg.drawText(text,{x:x1-3,y:H-y1+2,size,font,color:rgb(0.05,0.15,0.55),rotate:degrees(90)})}
    else{const w=x1-x0;const size=fitSize(font,text,w-2,10,5);pg.drawText(text,{x:x0+1,y:H-y1+2,size,font,color:rgb(0.05,0.15,0.55)})}
    filled.push(e.k)}
  doc.setProducer('Wise Kids Center app (original form, filled)');
  const bytes=await doc.save({useObjectStreams:false});
  return {bytes,filled,missingKeys}}

/* a plain continuation sheet for information that does not fit on an official form (never added to the form itself) */
async function continuation(PDFLib,title,sections){const {PDFDocument,StandardFonts,rgb}=PDFLib;
  const doc=await PDFDocument.create();const font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  let pg=doc.addPage([612,792]),y=740;const line=(t,f,sz)=>{if(y<60){pg=doc.addPage([612,792]);y=740}pg.drawText(clean(t),{x:54,y,size:sz,font:f,color:rgb(0.1,0.1,0.1)});y-=sz+6};
  line(title,bold,14);y-=4;
  for(const s of sections){line(s.heading,bold,11);for(const r of s.rows){for(const l of splitLines(font,r,500,10))line(l,font,10)}y-=6}
  return await doc.save()}

root.WKPdf={fill,continuation,clean};
if(typeof module!=='undefined')module.exports=root.WKPdf;
})(typeof window!=='undefined'?window:globalThis);
