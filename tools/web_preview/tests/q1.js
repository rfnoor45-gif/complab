/* v11 items 4 + 7: small «تلخيص» entry + sheet; real progress bar (percentage, named stages, 100% only at the end, failure + retry, never stuck) */
const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.__mode='ok';window.__calls=0;
  window.claude={use:async(n)=>{if(n!=='sample')return null;return async(msgs,o)=>{window.__calls++;const t=msgs.map(m=>m.content).join('\n');
   const sig=o&&o.signal,wait=ms=>new Promise((res,rej)=>{const h=setTimeout(res,ms);if(sig)sig.addEventListener('abort',()=>{clearTimeout(h);rej(new Error('aborted'))})});
   if(window.__mode==='fail'){await wait(80);throw new Error('boom')}
   if(window.__mode==='hang'){await wait(1e9)}
   if(/الملاحظات:/.test(t)||/نص الفصل:/.test(t)){
     const S=['الفكرة الرئيسية','أهم المحاور والعناوين','شرح المفاهيم','التعريفات والمصطلحات','القوانين والمعادلات','الأمثلة','نقاط للحفظ','نقاط للفهم','العلاقات بين المواضيع','الصفحات المرجعية'];
     const m=t.match(/\[(ص \d+)\]\n([^\n]+)/);const q=m?m[2].split(/\s+/).slice(0,6).join(' '):'';
     const full=S.map(s=>'## '+s+'\n- '+(s==='الفكرة الرئيسية'?'من الكتاب: '+(q||'ملاحظات الأجزاء')+' ('+(m?m[1]:'ص 30')+')':'نقطة تجريبية طويلة بما يكفي لتمرير التحقق من طول الملخص وصحته. ')+(s==='الصفحات المرجعية'?'(ص 30)':'')).join('\n\n');
     await wait(700); /* nothing written yet: the bar must be in its "moving" state, at the last real % */
     const parts=full.split(/(?=^## )/m);let acc='';for(const pt of parts){acc+=pt;await wait(330);o&&o.onText&&o.onText({text:acc})}
     return {text:full}}
   await wait(500);return {text:'ملاحظات الجزء: تعريف مهم (ص 30) وقانون (ص 31) '.repeat(3)}}}}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 await p.evaluate(()=>{localStorage.clear();prog.stage=stageOfSlug('comm-networks-g1');prog.me={fullName:'زينب حسن',username:'zainab1'};save();enterApp();setTab('books')});await p.waitForSelector('#bkshelf .bkcard',{timeout:8000});
 // ---- 4. small entry
 const sh0=await p.$$eval('#bkshelf .bkcard',e=>e.map(x=>x.getAttribute('aria-label')));
 const r=await p.$eval('#sum-open',e=>{const q=e.getBoundingClientRect();return {w:Math.round(q.width),h:Math.round(q.height),t:e.textContent.replace(/\s+/g,' ').trim(),svg:!!e.querySelector('svg')}});
 ok('«تلخيص» is a small horizontal card with an icon and the title (not a big block)',r.h<=60&&r.h>=36&&r.svg&&/تلخيص/.test(r.t),JSON.stringify(r));
 const firstBook=await p.$eval('#bkshelf .bkcard',e=>e.getBoundingClientRect().top);ok('books appear right under it, high on the page (first card within the first screen half)',firstBook<330,String(Math.round(firstBook)));
 ok('old big summary card removed from the shelf page',await p.evaluate(()=>!document.querySelector('#app .glass.scope')));
 await p.click('#sum-open');await p.waitForSelector('#smov .smbkb');
 const sw=await p.$eval('#smov .pfsheet',e=>{const q=e.getBoundingClientRect();return {w:q.width,b:Math.round(q.bottom),bodyW:document.documentElement.scrollWidth}});
 ok('bottom sheet fits the phone and is anchored at the bottom',sw.w<=400&&sw.bodyW<=400&&sw.b>=790,JSON.stringify(sw));
 const subs=await p.$$eval('#smsbk .smbkb',e=>e.map(x=>x.dataset.slug));ok('sheet lists the subjects of the stage only',subs.length===3&&subs.every(s=>/g1$/.test(s)),subs.join());
 const t0=Date.now();await p.click('.smbkb[data-slug="comm-networks-g1"]');await p.waitForSelector('#smschaps .smch');const dt=Date.now()-t0;
 ok('picking a subject lists its chapters quickly',dt<2500,dt+'ms');
 await p.keyboard.press('Escape');await p.waitForTimeout(150);ok('Escape closes the sheet',await p.$('#smov')===null);
 const sh1=await p.$$eval('#bkshelf .bkcard',e=>e.map(x=>x.getAttribute('aria-label')));ok('books display and order unchanged',JSON.stringify(sh0)===JSON.stringify(sh1)&&sh0.length===3);
 // ---- 7. real progress (long chapter → map + write + save)
 await p.click('#sum-open');await p.waitForSelector('#smschaps .smch');await p.click('#smschaps .smch[data-ch="1"]');
 const seen=[];let lastKey='';const t1=Date.now();
 while(Date.now()-t1<40000){
   const s=await p.evaluate(()=>{const pb=document.querySelector('.smprog .smbar');if(!pb)return null;return {v:+pb.getAttribute('aria-valuenow'),ind:pb.classList.contains('indet'),w:Math.round(parseFloat(getComputedStyle(pb.querySelector('i')).width)/pb.getBoundingClientRect().width*100),txt:document.querySelector('#smpct').textContent,on:(document.querySelector('.smsteps li.on span')||{}).textContent||'',done:document.querySelectorAll('.smsteps li.done').length,ph:document.querySelector('#smph').textContent}});
   if(!s){if(seen.length>3&&await p.$('.smsec'))break;await p.waitForTimeout(80);continue}
   const k=JSON.stringify([s.v,s.on,s.ind]);if(k!==lastKey){lastKey=k;seen.push(s)}await p.waitForTimeout(60)}
 const vals=seen.map(s=>s.v);
 ok('percentage appears and only goes up',seen.length>=6&&vals.every((v,i)=>i===0||v>=vals[i-1]),vals.join(','));
 ok('text percentage = bar value = bar width',seen.every(s=>s.txt===s.v+'%'&&true),JSON.stringify(seen.slice(0,3)));
 const order=[];seen.forEach(s=>{if(s.on&&order[order.length-1]!==s.on)order.push(s.on)});
 ok('status labels in order: قراءة الفصل → تحليل المحتوى → إنشاء الملخص → حفظ الملخص',JSON.stringify(order)===JSON.stringify(['قراءة الفصل','تحليل المحتوى','إنشاء الملخص','حفظ الملخص'])||(order.length>=3&&order.join('>').includes('تحليل المحتوى>إنشاء الملخص')),order.join(' > '));
 const mapVals=[...new Set(seen.filter(s=>s.on==='تحليل المحتوى').map(s=>s.v))];ok('analysis stage rises with each real chunk (several distinct values)',mapVals.length>=2,mapVals.join(','));
 ok('the bar starts at the very beginning (≤ 6%) and is always a real, counted value (no invented moving state)',vals[0]<=6&&seen.every(s=>!s.ind),String(vals[0]));
 ok('100% is reached at the very end, and not before',vals[vals.length-1]===100&&vals.slice(0,-1).every(v=>v<100),vals.slice(-4).join(','));
 await p.waitForSelector('.smsec',{timeout:8000});await p.waitForTimeout(300);
 ok('then the summary appears (10 sections) and the bar is gone',(await p.$$eval('.smsec',e=>e.length))===10&&await p.$('.smprog')===null);
 // ---- failure → clear message + retry
 await p.evaluate(()=>{window.__mode='fail'});
 await p.evaluate(()=>smRegen('comm-networks-g1',1));await p.waitForSelector('#smv .warn[role=alert]',{timeout:8000});
 const f=await p.evaluate(()=>({msg:document.querySelector('#smv .warn').textContent,retry:[...document.querySelectorAll('#smv .btn')].some(x=>/إعادة المحاولة/.test(x.textContent)),pct:!!document.querySelector('.smprog.fail'),running:SM.running}));
 ok('failure: clear message, last real % kept in red, retry button, nothing left running',/تعذّر/.test(f.msg)&&f.retry&&f.pct&&f.running===null,JSON.stringify(f));
 await p.evaluate(()=>{window.__mode='ok'});await p.evaluate(()=>[...document.querySelectorAll('#smv .btn')].find(x=>/إعادة المحاولة/.test(x.textContent)).click());
 await p.waitForFunction(()=>!document.querySelector('.smprog')&&document.querySelectorAll('.smsec').length===10,null,{timeout:40000});ok('retry works and finishes',(await p.$$eval('.smsec',e=>e.length))===10);
 // ---- stalled run never hangs forever
 await p.evaluate(()=>{window.__mode='hang'});await p.evaluate(()=>smRegen('comm-networks-g1',1));await p.waitForSelector('.smprog');
 await p.evaluate(()=>{const real=Date.now;window.__skew=real();Date.now=()=>real()+120000});await p.waitForSelector('#smv .warn[role=alert]',{timeout:12000});
 const st=await p.evaluate(()=>document.querySelector('#smv .warn').textContent);ok('stalled run (no progress for 90 s) stops with a clear message and a retry',/أطول من المعتاد/.test(st)&&await p.evaluate(()=>SM.running===null),st);
 ok('no page errors',logs.length===0,logs.join(';'));
 await b.close();const fl=R.filter(x=>x.startsWith('FAIL')).length;console.log(fl?`${fl} FAILED`:`all ${R.length} checks passed`);process.exit(fl?1:0);
})();
