/* v9 items 1: library stage switcher + topic navigation (back, breadcrumbs, scroll position) */
const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join('|')));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const st=await p.evaluate(()=>gradesSorted().map(g=>({id:g.id,name:g.name})));
 await p.evaluate((id)=>{localStorage.clear();prog.stage=id;prog.xp=320;const L=C.lessons.filter(l=>inStage((subj(l.subjectId)||{}).slug))[0];prog.lessons[L.id]=100;prog.ach.demo=1;save();enterApp()},st[2].id);await p.waitForTimeout(500);
 const before=await p.evaluate(()=>({xp:prog.xp,les:JSON.stringify(prog.lessons),ach:JSON.stringify(prog.ach),slugs:stageSlugs().join()}));
 // ---- 1. change stage from the library card
 const heroTxt=await p.textContent('#stgbtn');ok('library card is a button showing the current stage + «تغيير الصف»',/تغيير الصف/.test(heroTxt)&&heroTxt.includes(st[2].name),heroTxt.replace(/\s+/g,' ').slice(0,80));
 await p.click('#stgbtn');await p.waitForSelector('#stgov .stg-card');
 const cards=await p.$$eval('#stgov .stg-card',e=>e.map(x=>x.dataset.stage));ok('sheet lists every available stage',cards.length===st.length&&st.every(s=>cards.includes(s.id)),cards.length+'');
 const cur0=await p.$eval('#stgov .stg-card.sel',e=>e.dataset.stage);ok('current stage is marked',cur0===st[2].id);
 const w=await p.$eval('#stgov .pfsheet',e=>e.getBoundingClientRect().width);ok('sheet fits the phone width',w<=400,String(w));
 await p.click(`#stgov [data-stage="${st[0].id}"]`);await p.waitForTimeout(400);
 const after=await p.evaluate(()=>({stage:prog.stage,xp:prog.xp,les:JSON.stringify(prog.lessons),ach:JSON.stringify(prog.ach),slugs:stageSlugs().join(),h1:document.querySelector('.hud h1').textContent,books:[...document.querySelectorAll('.shelf .bk')].length,ov:!!document.querySelector('#stgov')}));
 ok('library content switched at once (title, books) and the sheet closed',after.stage===st[0].id&&after.h1.includes(st[0].name)&&after.books>=1&&after.slugs!==before.slugs&&!after.ov,after.h1+' / '+after.books+' books');
 ok('XP, lesson progress and achievements untouched by the stage change',after.xp===before.xp&&after.les===before.les&&after.ach===before.ach);
 await p.reload();await p.waitForTimeout(700);await p.evaluate(()=>enterApp());await p.waitForTimeout(300);const kept=await p.evaluate(()=>prog.stage);ok('after reload the chosen stage is still the active one',kept===st[0].id);
 await p.click('#stgbtn');await p.waitForSelector('#stgprev');const prevTxt=await p.textContent('#stgprev');ok('«العودة إلى الصف السابق» button shown',prevTxt.includes(st[2].name),prevTxt.trim());
 await p.click('#stgprev');await p.waitForTimeout(400);ok('one tap returns to the previous stage',(await p.evaluate(()=>prog.stage))===st[2].id);
 // ---- 2. topic navigation
 await p.evaluate(()=>{window.scrollTo(0,0)});
 const sid=await p.evaluate(()=>stageSubjects()[0].id);
 await p.evaluate(()=>window.scrollTo(0,120));const y0=await p.evaluate(()=>scrollY);
 await p.evaluate((id)=>go({v:'subject',id}),sid);await p.waitForTimeout(300);
 const bb=await p.$eval('.hud .backb',e=>({t:e.textContent.trim(),w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}));
 ok('clear «رجوع» button at the top of the topic page',/رجوع/.test(bb.t)&&bb.h>=36,JSON.stringify(bb));
 const cr1=await p.$$eval('.crumbs > *',e=>e.map(x=>x.textContent.trim()).filter(x=>x!=='‹'));ok('breadcrumb on subject page: المكتبة ‹ المادة',cr1.length===2&&cr1[0]==='المكتبة',cr1.join(' > '));
 await p.evaluate(()=>{const c=document.querySelector('.chapter .ct');c&&c.click()});await p.waitForTimeout(200);
 const lid=await p.evaluate(()=>{const e=document.querySelector('.lchip');return e?e.getAttribute('onclick').match(/id:"([^"]+)"/)[1]:null});
 await p.evaluate(()=>window.scrollTo(0,260));const y1=await p.evaluate(()=>scrollY);
 await p.evaluate((id)=>go({v:'lesson',id}),lid);await p.waitForTimeout(400);
 const cr2=await p.$$eval('.crumbs > *',e=>e.map(x=>x.textContent.trim()).filter(x=>x!=='‹'));ok('breadcrumb on lesson page: المكتبة ‹ المادة ‹ الدرس',cr2.length===3&&cr2[0]==='المكتبة',cr2.join(' > '));
 // click the subject crumb → back on the subject list (not home), chapter still open, scroll restored
 await p.click('.crumbs button:nth-of-type(2)');await p.waitForTimeout(300);
 const s1=await p.evaluate(()=>({v:cur.v,open:Object.values(cur.open||{}).some(Boolean),y:scrollY,depth:stack.length}));
 ok('crumb «المادة» returns to the topic list, not to home',s1.v==='subject'&&s1.depth===1,JSON.stringify(s1));
 ok('opened chapter and scroll position preserved',s1.open&&Math.abs(s1.y-y1)<40,`${s1.y} vs ${y1}`);
 await p.click('.hud .backb');await p.waitForTimeout(300);
 const s2=await p.evaluate(()=>({v:cur.v,y:scrollY}));ok('back from the topic returns to the library at the previous scroll position',s2.v==='home'&&Math.abs(s2.y-y0)<40,JSON.stringify(s2)+' vs '+y0);
 // pick a different topic right after
 const sid2=await p.evaluate(()=>stageSubjects()[1]&&stageSubjects()[1].id);
 if(sid2){await p.evaluate((id)=>go({v:'subject',id}),sid2);await p.waitForTimeout(200);ok('another topic can be opened straight away',(await p.evaluate(()=>cur.v==='subject'&&cur.id))===sid2)}
 // lesson → back keeps lesson state (progress)
 await p.evaluate((id)=>go({v:'lesson',id}),lid);await p.waitForTimeout(300);const pr=await p.evaluate((id)=>prog.lessons[id],lid);
 await p.click('.hud .backb');await p.waitForTimeout(200);ok('lesson progress survives navigating away and back',(await p.evaluate((id)=>prog.lessons[id],lid))===pr&&pr>0);
 // crumb from lab / 3D page
 const mid=await p.evaluate(()=>{const m=M3.models.find(x=>inStage(x.book_slug));return m&&m.id});
 if(mid){await p.evaluate((id)=>go({v:'m3d',id}),mid);await p.waitForSelector('.l3d-stage,.l3d',{timeout:8000}).catch(()=>{});const c3=await p.$$eval('.crumbs > *',e=>e.map(x=>x.textContent.trim()).filter(x=>x!=='‹'));ok('3D lab page has breadcrumbs too',c3.length>=2&&c3[0]==='المكتبة',c3.join(' > '))}
 const hs=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);ok('no horizontal scroll',hs);
 ok('no page errors',logs.length===0,logs.join(' | ').slice(0,300));
 await b.close();console.log('\n'+R.filter(x=>x.startsWith('FAIL')).length+' failures / '+R.length);process.exit(R.some(x=>x.startsWith('FAIL'))?1:0);
})().catch(e=>{console.error('CRASH',e);process.exit(2)});
