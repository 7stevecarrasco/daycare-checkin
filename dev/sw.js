/* Wise Kids Center (development copy) — keeps the app's own files on the tablet so it opens and shows
   documents without internet. It only stores the app's code, bundled libraries and blank forms.
   Children's records and documents are never sent anywhere and are never handled here. */
const VERSION='wk-dev-9.0.0';
const CORE=['./','index.html','reg.js','phase7.js','phase8.js','phase9.js','admin.js','pdffill.js','reg.css','forms/map.json'];
const STATIC=['vendor/fonts/fonts.css','vendor/fonts/fredoka-latin-500-normal.woff2','vendor/fonts/fredoka-latin-600-normal.woff2','vendor/fonts/fredoka-latin-700-normal.woff2','vendor/fonts/nunito-latin-400-normal.woff2','vendor/fonts/nunito-latin-600-normal.woff2','vendor/fonts/nunito-latin-700-normal.woff2','vendor/fonts/nunito-latin-800-normal.woff2','vendor/pdf.min.js','vendor/pdf.worker.min.js','vendor/pdf-lib.min.js','vendor/jspdf.umd.min.js','vendor/mammoth.browser.min.js','vendor/fflate.min.js',
 'forms/cfs428-en.pdf','forms/cfs428-es.pdf','forms/cfs593-en.pdf','forms/cfs593-es.pdf','forms/cfs581-en.pdf','forms/cfs1050-51-en.pdf','forms/cfs1050-51-es.pdf','forms/cfs600-en.pdf','forms/cfs600-3-es.pdf'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE.concat(STATIC))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('wk-dev-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.includes('/dev/'))return;   // only the app's own files
 const isStatic=/\/dev\/(vendor|forms)\//.test(u.pathname);
 if(isStatic){e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(e.request,cp))}return res})));return}
 e.respondWith(fetch(e.request).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(e.request,cp))}return res}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))))});
