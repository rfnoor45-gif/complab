/* PWA readiness (what PWABuilder / Chrome check) + the app still works as a standalone site WITHOUT Claude, online and offline */
const { chromium } = require('playwright');const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};const BASE='http://localhost:8790';
(async()=>{const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|fonts\.g/.test(m.text()))logs.push('CERR '+m.text())});
 await p.goto(BASE+'/?source=pwa');await p.waitForTimeout(1500);
 /* 1) manifest as Chrome parses it + installability (the same engine PWABuilder's Android package relies on) */
 const cdp=await ctx.newCDPSession(p);const am=await cdp.send('Page.getAppManifest');const inst=await cdp.send('Page.getInstallabilityErrors').catch(e=>({err:e.message}));
 ok(am.url.endsWith('/manifest.webmanifest')&&(!am.errors||!am.errors.length),'manifest found and parsed with no errors '+JSON.stringify(am.errors||[]));
 const m=JSON.parse(am.data);
 ok(m.name==='مختبر الحاسوب'&&m.short_name==='مختبر الحاسوب','name / short_name = «مختبر الحاسوب»');
 ok(/com\.complab\.education/.test(m.id),'id carries com.complab.education ('+m.id+')');
 ok(m.start_url&&m.scope==='/'&&m.display==='standalone'&&m.lang==='ar'&&m.dir==='rtl'&&/^#[0-9a-f]{6}$/i.test(m.theme_color)&&/^#[0-9a-f]{6}$/i.test(m.background_color)&&m.description&&m.categories.includes('education'),'start_url, scope, display standalone, lang/dir, colours, description, categories');
 /* every icon / screenshot exists with the declared size */
 const imgs=[...m.icons,...(m.screenshots||[])];const dims=await p.evaluate(async(list)=>Promise.all(list.map(async x=>{const r=await fetch(x.src);if(!r.ok)return {src:x.src,status:r.status};const bl=await r.blob();const bm=await createImageBitmap(bl);return {src:x.src,type:bl.type,size:bm.width+'x'+bm.height,want:x.sizes,purpose:x.purpose}})),imgs);
 ok(dims.every(d=>d.size===d.want&&d.type==='image/png'),'every icon/screenshot is a PNG of its declared size: '+dims.map(d=>d.src.split('/').pop()+' '+d.size).join(', '));
 ok(['192x192','512x512'].every(s=>m.icons.some(i=>i.sizes===s&&i.purpose==='any'))&&['192x192','512x512'].every(s=>m.icons.some(i=>i.sizes===s&&i.purpose==='maskable')),'192 and 512 icons, both «any» and «maskable»');
 ok(!inst.err&&inst.installabilityErrors.length===0,'Chrome reports the app INSTALLABLE (no installability errors) '+JSON.stringify(inst.installabilityErrors||inst.err));
 /* 2) service worker */
 const sw=await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;return {scope:r.scope,state:r.active&&r.active.state,script:r.active&&r.active.scriptURL}});
 ok(sw.state==='activated'&&sw.scope===BASE+'/'&&/\/sw\.js$/.test(sw.script),'service worker active for the whole site '+JSON.stringify(sw));
 await p.reload();await p.waitForTimeout(1200);ok(await p.evaluate(()=>!!navigator.serviceWorker.controller),'after a reload the page is controlled by the service worker');
 const ck=await p.evaluate(async()=>{const ks=await caches.keys();const out={};for(const k of ks){out[k]=(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)}return out});
 ok(Object.keys(ck).some(k=>/^complab-shell-/.test(k))&&Object.values(ck).flat().includes('/index.html'),'app shell cached: '+Object.keys(ck).join(', '));
 /* 3) the site works WITHOUT Claude: books, a 3-D lab, the network lab, the assistant answers honestly */
 ok(await p.evaluate(()=>typeof window.claude==='object'&&typeof claude.use==='function'),'standalone shim present (no window.claude outside Claude)');
 await p.evaluate(()=>{localStorage.clear();prog.stage=C.grades[0].id;save();enterApp();setTab('books')});await p.waitForSelector('#bkshelf .bkcard',{timeout:15000});
 const bk=await p.$$eval('#bkshelf .bkcard',e=>e.length);ok(bk>=2,'books shelf loads ('+bk+' books)');
 await p.evaluate(()=>go({v:'m3d',id:'system_unit'}));let ready=false;for(let i=0;i<60&&!ready;i++){await p.waitForTimeout(1000);ready=await p.evaluate(()=>typeof live!=='undefined'&&live&&live.viewer&&live.viewer.ready)}
 ok(ready,'3-D lab (system unit) loads its GLB from the PWA');
 await p.evaluate(()=>live.select('gpu'));await p.waitForTimeout(600);ok(await p.evaluate(()=>live.viewer._hulls.length>0),'selection outline works');
 await p.evaluate(()=>go({v:'nethub',id:'comm-networks-g1'}));await p.waitForSelector('#nh-root .nh-tp');ok(true,'networks lab opens');
 await p.evaluate(()=>{setTab('assistant')});await p.waitForTimeout(800);
 const txt=await p.evaluate(async()=>{const r=await askGrounded({slug:'comm-networks-g1',question:'ما هي الشبكة المحلية؟',pages:null}).catch(e=>({answer:'ERR '+e.message}));return (r&&(r.answer||r.text))||JSON.stringify(r)});
 ok(/سجّل الدخول لاستخدام المساعد|غير متاح: إعدادات خادم المساعد/.test(txt)||/ص \d+/.test(txt),'the assistant does not crash; signed out it asks to sign in (v18: the PWA is connected to the assistant server), never a fake answer: '+String(txt).slice(0,90));
 /* 4) offline: the cached app, the visited book and the visited 3-D model still open */
 await p.evaluate(()=>go({v:'books'}));await p.waitForTimeout(500);
 await ctx.setOffline(true);await p.reload();await p.waitForTimeout(2000);
 ok(await p.evaluate(()=>typeof enterApp==='function'&&document.body.innerText.length>100),'OFFLINE: the app opens from the cache');
 await p.evaluate(()=>{enterApp();setTab('books')});await p.waitForSelector('#bkshelf .bkcard',{timeout:15000}).catch(()=>{});ok((await p.$$eval('#bkshelf .bkcard',e=>e.length))>=2,'OFFLINE: the book shelf');
 await p.evaluate(()=>go({v:'m3d',id:'system_unit'}));ready=false;for(let i=0;i<60&&!ready;i++){await p.waitForTimeout(1000);ready=await p.evaluate(()=>typeof live!=='undefined'&&live&&live.viewer&&(live.viewer.ready||live.viewer.failed))}
 ok(ready&&await p.evaluate(()=>live.viewer.ready),'OFFLINE: the 3-D model opened before loads from the cache');
 const np=await ctx.newPage();await np.goto(BASE+'/some/deep/link').catch(()=>{});await np.waitForTimeout(800);ok(/مختبر الحاسوب/.test(await np.title()),'OFFLINE: any in-scope navigation falls back to the cached app');
 await ctx.setOffline(false);
 /* 5) files PWABuilder looks for */
 const sws=await p.evaluate(async()=>(await (await fetch('/sw.js')).text()));ok(/addEventListener\('fetch'/.test(sws)&&/addEventListener\('install'/.test(sws),'sw.js has install + fetch handlers (offline support)');
 console.log(logs.join('\n')||'no page errors');console.log(fails?'FAILED '+fails:'ALL PASS');await b.close();process.exit(fails?1:0)})();
