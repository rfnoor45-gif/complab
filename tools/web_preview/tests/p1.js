/* v11 items 2-3 + 6: assistant = full-page chat (no book picker), keyboard-safe layout, contextual suggestions, stage-wide book choice */
const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.__prompts=[];window.claude={use:async()=>{const f=async(msgs,o)=>{const t=msgs[msgs.length-1].content;window.__prompts.push(t);
   let r;if(/المقاطع:/.test(t)){const m=t.match(/المقاطع:\n\[1\]\n([^\n]{40,300})/);r='##OK##\nبحسب الكتاب: '+(m?m[1]:'')+' [1]'}else r='هذه إجابة عامة قصيرة.';
   if(o&&o.onText)o.onText({text:r,delta:r});return {text:r}};return f}}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join('|')));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const st=await p.evaluate(()=>gradesSorted().map(g=>({id:g.id,name:g.name})));
 await p.evaluate((id)=>{localStorage.clear();prog.stage=id;save();enterApp()},st[0].id);await p.waitForTimeout(400);
 // ---- 3. opens directly on the chat page
 await p.evaluate(()=>setTab('assistant'));await p.waitForSelector('#aschat .cu-form textarea');await p.waitForTimeout(500);
 const ui=await p.evaluate(()=>({scope:!!document.querySelector('.scope'),sel:document.querySelectorAll('#app select').length,pills:document.querySelectorAll('#app .pill').length,head:!!document.querySelector('.cu-head .cu-ti b'),title:document.querySelector('.cu-ti b').textContent,newb:!!document.querySelector('.cu-head [data-a=new]'),hist:!!document.querySelector('.cu-head [data-a=hist]'),ta:!!document.querySelector('.cu-form textarea'),send:!!document.querySelector('.cu-send'),sug:document.querySelectorAll('.cu-sug .cu-sg').length,warn:!!document.querySelector('#app .warn'),bodyOv:getComputedStyle(document.body).overflow,sc:document.documentElement.scrollHeight<=innerHeight+1}));
 ok('assistant opens straight on the chat: no book/lesson card, no pickers',!ui.scope&&ui.sel===0&&ui.pills===0&&!ui.warn,JSON.stringify(ui));
 ok('chat header has title + icon, new-chat and history buttons; input + send; suggestions',ui.head&&ui.title==='المساعد الدراسي'&&ui.newb&&ui.hist&&ui.ta&&ui.send&&ui.sug>=3);
 ok('page does not scroll (chat fills the screen)',ui.sc);
 const geo=async()=>p.evaluate(()=>{const r=s=>{const e=document.querySelector(s);if(!e||e.offsetParent===null&&getComputedStyle(e).position!=='fixed')return null;const q=e.getBoundingClientRect();return {t:Math.round(q.top),b:Math.round(q.bottom),l:Math.round(q.left),r:Math.round(q.right),h:Math.round(q.height)}};
   const vv=window.visualViewport;return {vh:Math.round(vv.height),page:r('.as-page'),head:r('.cu-head'),log:r('.cu-log'),sug:(()=>{const e=document.querySelector('.cu-sug');return e&&getComputedStyle(e).display!=='none'&&!e.hidden?r('.cu-sug'):null})(),form:r('.cu-form'),send:r('.cu-send'),ta:r('.cu-form textarea'),nav:(()=>{const e=document.querySelector('nav.tabs');return getComputedStyle(e).display==='none'?null:r('nav.tabs')})(),kb:document.body.classList.contains('kb'),sw:document.documentElement.scrollWidth}});
 let g=await geo();
 ok('no keyboard: input sits above the bottom nav, nothing overlaps',g.nav&&g.form.b<=g.nav.t+1&&g.sug&&g.sug.b<=g.form.t+1&&g.log.b<=(g.sug?g.sug.t:g.form.t)+1,JSON.stringify({form:g.form,nav:g.nav}));
 // ---- 4/5. keyboard on several screens (Android-style resize: the viewport shrinks)
 for(const [W,H,KBH] of [[400,800,340],[360,640,290],[412,915,380],[320,568,260],[400,800,560]]){
   await p.setViewportSize({width:W,height:H});await p.waitForTimeout(250);
   await p.click('.cu-form textarea');await p.waitForTimeout(150);
   await p.setViewportSize({width:W,height:H-KBH});await p.waitForTimeout(350);
   g=await geo();
   const inView=g.form&&g.form.b<=g.vh+1&&g.send&&g.send.b<=g.vh&&g.send.t>=0&&g.ta.t>=0;
   ok(`[${W}x${H}, keyboard ${KBH}px] input + send visible right above the keyboard`,g.kb&&inView&&g.form.b>=g.vh-24,JSON.stringify({vh:g.vh,form:g.form}));
   ok(`[${W}x${H}] message area shrank, header still visible, no overlap, no sideways scroll`,g.log.h>=60&&g.head.t>=0&&g.log.b<=g.form.t+1&&g.head.b<=g.log.t+1&&g.sw<=W,JSON.stringify({log:g.log,head:g.head}));
   ok(`[${W}x${H}] bottom nav and suggestions hidden while typing`,g.nav===null&&g.sug===null);
   await p.evaluate(()=>document.activeElement.blur());await p.setViewportSize({width:W,height:H});await p.waitForTimeout(400);
   g=await geo();
   ok(`[${W}x${H}] keyboard closed: nav + suggestions back, input above nav`,!g.kb&&g.nav&&g.sug&&g.form.b<=g.nav.t+1,JSON.stringify({nav:g.nav,sug:g.sug&&g.sug.t,form:g.form.b}));
 }
 // typing a long multi-line text in the keyboard state: textarea grows upwards, still inside the screen
 await p.setViewportSize({width:400,height:800});await p.waitForTimeout(200);await p.click('.cu-form textarea');await p.setViewportSize({width:400,height:460});await p.waitForTimeout(300);
 await p.fill('.cu-form textarea','سطر أول\nسطر ثاني\nسطر ثالث\nسطر رابع\nسطر خامس\nسطر سادس');await p.waitForTimeout(200);g=await geo();
 ok('a long multi-line draft keeps the input and send inside the visible area',g.form.b<=g.vh+1&&g.form.t>=g.head.b&&g.send.b<=g.vh&&g.log.h>=40,JSON.stringify({form:g.form,vh:g.vh,log:g.log.h}));
 await p.fill('.cu-form textarea','');await p.evaluate(()=>document.activeElement.blur());await p.setViewportSize({width:400,height:800});await p.waitForTimeout(300);
 // ---- 6. contextual suggestions + the book is chosen per question
 const sugs=async()=>p.$$eval('.cu-sug .cu-sg',e=>e.map(x=>x.textContent));
 const gen0=await sugs();ok('empty chat: general educational suggestions',gen0.length>=3&&gen0.some(x=>/أجزاء الحاسوب|يعمل الحاسوب|العتاد/.test(x)),gen0.join(' | '));
 const ask=async q=>{await p.fill('.cu-form textarea',q);await p.click('.cu-send');await p.waitForFunction(()=>!document.querySelector('.cu-send').disabled&&document.querySelectorAll('.cu-row.ai').length>0,null,{timeout:8000});await p.waitForTimeout(500)};
 await ask('وشلون يشتغل الراوتر؟');
 let s1=await sugs();ok('after a networks question the suggestions are about networks',s1.length>=3&&s1.every(x=>/شبك|IP|DNS|الإنترنت|الموجّه|الشبكات|الجهاز/.test(x)),s1.join(' | '));
 const cites1=await p.$$eval('.cu-src.book .cu-chip',e=>e.map(x=>x.textContent));
 const used1=await p.evaluate(()=>window.__prompts[window.__prompts.length-1].slice(0,0)+window.__asChat.messages().slice(-1)[0].meta.cites.join('|'));
 ok('the book was chosen automatically from the question (networks book) and cited with a page',/\d/.test(used1)&&(await p.evaluate(()=>window.__asChat.messages().slice(-1)[0].meta.basis))==='book',used1);
 await ask('طيب شنو الرام؟');
 const s2=await sugs();ok('topic change → suggestions change to memory',s2.length>=3&&s2.some(x=>/RAM|الذاكرة|الكاش/.test(x))&&!s2.some(x=>/DNS|الموجّه/.test(x)),s2.join(' | '));
 const before=await p.evaluate(()=>window.__prompts.length);await p.click('.cu-sug .cu-sg');await p.waitForTimeout(100);
 ok('tapping a suggestion sends it',await p.evaluate(()=>window.__asChat.busy||document.querySelectorAll('.cu-row.me').length>=3));
 await p.waitForFunction(()=>!document.querySelector('.cu-send').disabled,null,{timeout:8000});
 // clarification for a vague first question (new chat): no model call
 await p.click('.cu-head [data-a=new]');await p.waitForTimeout(200);const n0=await p.evaluate(()=>window.__prompts.length);
 await ask('اشرح لي هذا');const n1=await p.evaluate(()=>window.__prompts.length);
 const last=await p.evaluate(()=>window.__asChat.messages().slice(-1)[0].text);
 ok('a vague first question gets a short clarifying question, not a guess (no model call)',n1===n0&&/أي موضوع/.test(last),last);
 // any topic without choosing a book; follow-up with context works
 await p.click('.cu-head [data-a=new]');await p.waitForTimeout(200);await ask('ما هي اللوحة الأم؟');
 const c3=await p.evaluate(()=>window.__asChat.messages().slice(-1)[0].meta.cites.join('|'));ok('a hardware question is answered from the assembly book',/تجميع|ص/.test(c3),c3);
 await ask('وشنو وظيفتها؟');const lastP=await p.evaluate(()=>window.__prompts[window.__prompts.length-1]);
 ok('follow-up "وظيفتها" keeps the topic (the motherboard) in the question sent on',/اللوحة الأم|لوحة/.test(lastP));
 // questions about the books themselves come from the catalogue: no model call, real titles/chapters
 await p.click('.cu-head [data-a=new]');await p.waitForTimeout(200);
 const k0=await p.evaluate(()=>window.__prompts.length);await ask('شنو الكتب الموجودة عندي؟');
 const bl=await p.evaluate(()=>window.__asChat.messages().slice(-1)[0].text);const k1=await p.evaluate(()=>window.__prompts.length);
 ok('«ما هي كتبي؟» lists the 3 real books of the stage with no model call',k1===k0&&/تجميع الحاسوب/.test(bl)&&/مبادئ الاتصالات والشبكات/.test(bl)&&/تطبيقات الحاسوب/.test(bl),bl.slice(0,60));
 await ask('ما هي فصول كتاب مبادئ الاتصالات والشبكات؟');
 const bc=await p.evaluate(()=>window.__asChat.messages().slice(-1)[0].text);const bookJ=await p.evaluate(async()=>{const d=await bkLoad('comm-networks-g1');return Grounding.chapters(d.outline,d.pdf_pages).map(c=>c.title.replace(/^\d+\.\s*/,''))});
 ok('its chapter list is the real outline of that book',bookJ.length>=3&&bookJ.every(t=>bc.includes(t.slice(0,12)))&&(await p.evaluate(()=>window.__prompts.length))===k1,bc.slice(0,80));
 await ask('هل تقدر تشوف كتاب تجميع الحاسوب؟');
 const bs=await p.evaluate(()=>window.__asChat.messages().slice(-1)[0].text);ok('«can you see book X» → yes, available and indexed (never "I cannot see it")',/نعم/.test(bs)&&!/لا أستطيع|لا استطيع/.test(bs),bs.slice(0,70));
 // history: previous chats are listed and reopen
 await p.click('.cu-head [data-a=hist]');await p.waitForSelector('.cu-hi');const nh=await p.$$eval('.cu-hi',e=>e.length);ok('history lists previous chats',nh>=3,String(nh));
 await p.click('.cu-hi .cu-open');await p.waitForTimeout(400);ok('opening an old chat restores its messages',(await p.evaluate(()=>window.__asChat.messages().length))>=2);
 // pinned book from the reader/summary «اسأل»
 const slug='pc-assembly-g1';
 await p.evaluate((s)=>{window.__asPending={slug:s,text:'اشرح لي بتفصيل أكثر فصل «اللوحة الأم»',pages:[74,78]};setTab('home');setTab('assistant')},slug);await p.waitForTimeout(900);
 await p.waitForTimeout(600);const pinned=await p.evaluate(()=>window.__asChat.messages().slice(-1)[0].meta);ok('«اسأل» from a summary/reader still pins that book',pinned&&pinned.cites&&pinned.cites.length>0&&/تجميع/.test(pinned.cites[0]),JSON.stringify(pinned&&pinned.cites));
 ok('no page errors',logs.length===0,logs.join(' ; ').slice(0,300));
 await b.close();const f=R.filter(x=>x.startsWith('FAIL')).length;console.log(f?`${f} FAILED`:`all ${R.length} checks passed`);process.exit(f?1:0);
})();
