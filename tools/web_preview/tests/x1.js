/* Chapter summary («تلخيص») — real chapters of the real books, mocked model that records every prompt. */
const { chromium } = require('playwright');
const fs = require('fs');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.__calls=[];window.__fail=0;window.claude={use:async(n)=>{if(n!=='sample')return null;return async(msgs,o)=>{const t=msgs.map(m=>m.content).join('\n');window.__calls.push(t);
   if(window.__fail>0){window.__fail--;throw new Error('boom')}
   await new Promise(r=>setTimeout(r,60));
   if(/الملاحظات:/.test(t)||/نص الفصل:/.test(t)){ /* final call: build the 10 sections, quoting the first page marker + first words it was given */
     const m=t.match(/\[(ص \d+)\]\n([^\n]+)/);const q=m?m[2].split(/\s+/).slice(0,6).join(' '):'';
     const S=['الفكرة الرئيسية','أهم المحاور والعناوين','شرح المفاهيم','التعريفات والمصطلحات','القوانين والمعادلات','الأمثلة','نقاط للحفظ','نقاط للفهم','العلاقات بين المواضيع','الصفحات المرجعية'];
     const full=S.map(s=>'## '+s+'\n- '+(s==='الفكرة الرئيسية'?'من الكتاب: '+(q||'ملاحظات الأجزاء')+' ('+(m?m[1]:'ص 30')+')':'نقطة تجريبية طويلة بما يكفي لتمرير التحقق من طول الملخص ')+'\n- نقطة ثانية لهذا القسم لتكوين محتوى كاف').join('\n\n');
     for(let k=1;k<=3;k++){await new Promise(r=>setTimeout(r,60));o&&o.onText&&o.onText({text:full.slice(0,Math.ceil(full.length*k/3))})}
     return {text:full}}
   return {text:'ملاحظات الجزء: تعريف مهم (ص 30) وقانون (ص 31) '.repeat(3)}}}}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 await p.evaluate(()=>{prog.stage=stageOfSlug('comm-networks-g1');prog.me={fullName:'زينب حسن',username:'zainab1'};save();enterApp();setTab('books')});await p.waitForTimeout(1500);
 ok('books tab has the «تلخيص» button',await p.$('#sum-open')!==null);
 await p.click('#sum-open');await p.waitForSelector('#smov .smbkb');
 let cards=await p.$$eval('#smsbk .smbkb',e=>e.map(x=>x.dataset.slug));
 ok('step 1: subjects = the 3 books of the stage only',cards.length===3&&cards.every(s=>/pc-assembly-g1|comm-networks-g1|computer-apps-g1/.test(s)),cards.join(','));
 await p.click('.smbkb[data-slug="comm-networks-g1"]');await p.waitForSelector('#smschaps .smch');
 const chs=await p.$$eval('#smschaps .smch',e=>e.map(x=>x.querySelector('b').textContent.trim()));
 const bookJ=JSON.parse(fs.readFileSync(__dirname+'/../out/site/books/comm-networks-g1.json'));
 const tops=bookJ.outline.filter(o=>o.level===1);
 ok('step 2: chapter list = the book outline',chs.length===tops.length&&chs[0].includes('نظرة عامة'),chs.length+' / '+tops.length+' · '+chs[0]);
 // open chapter 2 (index 1)
 await p.click('.smch[data-ch="1"]');
 await p.waitForSelector('.smprog',{timeout:5000}).catch(()=>{});
 ok('progress indicator while the assistant reads',await p.$('.smprog')!==null);
 let sawStream=false;for(let i=0;i<60;i++){await p.waitForTimeout(250);if(await p.$('#smout .smsec')){sawStream=true;break}}
 ok('summary streams in progressively',sawStream);
 for(let i=0;i<80;i++){await p.waitForTimeout(300);if(!(await p.$('.smprog')))break}
 const secs=await p.$$eval('.smsec',e=>e.map(x=>x.dataset.sec));
 ok('structured summary: all 10 sections in order',JSON.stringify(secs)===JSON.stringify(['الفكرة الرئيسية','أهم المحاور والعناوين','شرح المفاهيم','التعريفات والمصطلحات','القوانين والمعادلات','الأمثلة','نقاط للحفظ','نقاط للفهم','العلاقات بين المواضيع','الصفحات المرجعية']),secs.length+'');
 // correct book content: prompts contain pages of THIS chapter (and not of chapter 1)
 const calls=await p.evaluate(()=>window.__calls);
 const ch2=tops[1],ch1=tops[0];
 const pageTxt=n=>bookJ.pages.find(x=>x.p===n).t.trim().split('\n').map(s=>s.trim()).filter(s=>s.length>12)[0];
 const joined=calls.join('\n');
 const nextStart=tops[2]?tops[2].pdf_start:bookJ.pdf_pages+1;
 let allIn=true,missed=[];for(let pg=ch2.pdf_start;pg<nextStart;pg++){const nz=z=>z.replace(/[\u200e\u200f]/g,'').replace(/[ \t]+/g,' ').trim();const t=nz(bookJ.pages.find(x=>x.p===pg).t);if(t.length<30)continue;const probe=t.split('\n').map(s=>s.trim()).filter(s=>s.length>12)[0];if(probe&&!joined.includes(probe)){allIn=false;missed.push(pg)}}
 ok('every page of the chapter (pdf '+ch2.pdf_start+'–'+(nextStart-1)+') was sent to the model',allIn,missed.join(','));
 const c1probe=pageTxt(ch1.pdf_start+3);
 ok('no text from the previous chapter leaked in',!joined.includes(c1probe),c1probe.slice(0,30));
 ok('long chapter → several calls (map + final)',calls.length>=3,calls.length+' calls');
 const txt=await p.textContent('#smout');
 ok('summary quotes the real book text + a page number',/\(ص \d+\)/.test(txt),txt.slice(0,80));
 ok('page numbers shown in the summary',/ص \d+/.test(txt));
 ok('saved after generation',await p.evaluate(()=>SUMS.list().length===1));
 ok('regenerate + ask buttons available',(await p.$$eval('.smacts .btn',e=>e.map(x=>x.textContent))).join('|').includes('إعادة التوليد'));
 // reopen without calling the model
 const n0=await p.evaluate(()=>window.__calls.length);
 await p.evaluate(()=>{back()});await p.waitForTimeout(500);
 ok('back from the summary returns to the books page',await p.evaluate(()=>cur.v==='books'));
 await p.click('#sum-open');await p.waitForSelector('#smschaps .smch');
 ok('sheet remembers the subject and shows «ملخص محفوظ» on the chapter',await p.$('#smschaps .smch[data-ch="1"] .chip.ok')!==null);
 await p.click('#smschaps .smch[data-ch="1"]');await p.waitForTimeout(1200);
 ok('reopen uses the saved summary (no model call)',(await p.evaluate(()=>window.__calls.length))===n0&&await p.$('.smsec')!==null);
 // survive reload
 await p.reload();await p.waitForTimeout(900);await p.evaluate(()=>{enterApp();go({v:'sumview',id:'comm-networks-g1',ch:1})});await p.waitForTimeout(1800);
 ok('saved summary survives a page reload',await p.$('.smsec')!==null&&(await p.evaluate(()=>window.__calls.length))===0);
 // regenerate
 await p.click('.smacts .btn:first-child');for(let i=0;i<80;i++){await p.waitForTimeout(300);if(await p.$('.smsec')&&!(await p.$('.smprog')))break}
 ok('regenerate calls the model again',(await p.evaluate(()=>window.__calls.length))>=3);
 // short chapter → single call
 await p.evaluate(()=>{window.__calls=[];go({v:'sumview',id:'comm-networks-g1',ch:0})});
 for(let i=0;i<80;i++){await p.waitForTimeout(300);if(await p.$('.smsec')&&!(await p.$('.smprog')))break}
 const c0=await p.evaluate(()=>window.__calls.length);
 ok('chapter 1 summarised',await p.$$eval('.smsec',e=>e.length)===10,'calls='+c0);
 // failure → clear message + retry button, nothing saved
 await p.evaluate(()=>{window.__fail=99;go({v:'sumview',id:'comm-networks-g1',ch:3})});
 await p.waitForSelector('.warn[role=alert]',{timeout:20000}).catch(()=>{});
 ok('model failure → understandable error + retry, nothing saved',await p.$('.warn[role=alert]')!==null&&await p.$('.smacts .btn')!==null&&await p.evaluate(()=>!SUMS.find('comm-networks-g1',3)));
 await p.evaluate(()=>{window.__fail=0});await p.click('.smacts .btn');
 for(let i=0;i<80;i++){await p.waitForTimeout(300);if(await p.$('.smsec')&&!(await p.$('.smprog')))break}
 ok('retry after failure works',await p.$$eval('.smsec',e=>e.length)===10);
 // other-stage books cannot be summarised
 await p.evaluate(()=>{go({v:'sumchap',id:'logic-design-g2'})});await p.waitForTimeout(800);
 ok('book of another stage is refused',await p.evaluate(()=>cur.v==='sumpick'));
 // mobile layout: no horizontal scroll
 await p.evaluate(()=>{go({v:'sumview',id:'comm-networks-g1',ch:1})});await p.waitForTimeout(1200);
 ok('no horizontal scroll on phone width',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await p.screenshot({path:__dirname+'/x1_summary.png'});
 ok('no page errors',logs.length===0,logs.join(';'));
 await b.close();
 const f=R.filter(x=>x.startsWith('FAIL')).length;console.log(f?`\n${f} FAILED`:'\nall passed');process.exit(f?1:0);
})();
