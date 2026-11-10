/* v14 item 5: challenges = simple MCQ (options, instant right/wrong + short explanation + page), «تلميح» that never reveals the answer */
const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const stats=await p.evaluate(()=>{const P=mqBuild();const by={};C.grades.forEach(g=>by[g.name]=P.filter(q=>q.gradeId===g.id).length);
   const bad=P.filter(q=>!(q.options.length>=2&&q.answer>=0&&q.answer<q.options.length&&q.order.length===q.options.length&&new Set(q.options).size===q.options.length));
   const firstRight=P.filter(q=>!q.fixed&&q.order[0]===q.answer).length/P.filter(q=>!q.fixed).length;
   const kinds={};P.forEach(q=>kinds[q.kind]=(kinds[q.kind]||0)+1);return {n:P.length,by,bad:bad.map(q=>q.id).slice(0,5),firstRight,kinds}});
 ok('every challenge with options becomes a valid MCQ (2–4 distinct options, one correct)',stats.bad.length===0,JSON.stringify(stats.bad));
 ok('every stage has MCQ questions',Object.values(stats.by).every(n=>n>=20),JSON.stringify(stats.by));
 ok('kinds converted: mcq, fill, tf, match, order, part',['mcq','fill','tf','match','order','part'].every(k=>stats.kinds[k]>0),JSON.stringify(stats.kinds));
 ok('options are shuffled (the right answer is not always first)',stats.firstRight<0.5,stats.firstRight.toFixed(2));
 await p.evaluate(()=>{localStorage.clear();prog.stage=C.grades[0].id;save();enterApp();setTab('chals')});await p.waitForSelector('#mq-start');
 ok('the tab is simple: one start button, subject chips, three segments',await p.$$eval('.seg button',e=>e.map(x=>x.textContent).join('|'))==='الأسئلة|المهام|السجل'&&!!await p.$('.mqsubs .pill'),await p.$$eval('.seg button',e=>e.map(x=>x.textContent).join('|')));
 await p.click('#mq-start');await p.waitForSelector('.mqopt');
 ok('a session of 10 MCQ questions starts',await p.evaluate(()=>MQ.queue.length===10&&cur.v==='mqplay'));
 const q=await p.evaluate(()=>{const s=MQ.st;return {n:s.q.options.length,ans:s.q.answer,fixed:!!s.q.fixed,kind:s.q.kind}});
 ok('options are shown as large buttons (≥44 px)',await p.$$eval('.mqopt',e=>e.every(x=>x.getBoundingClientRect().height>=44)));
 // hint 1 never reveals
 await p.click('#mq-hint');await p.waitForSelector('.mqhintbox');
 const hint=await p.textContent('.mqhintbox');const ansText=await p.evaluate(()=>MQ.st.q.options[MQ.st.q.answer]);
 ok('hint 1 points to the book page and does not contain the answer text',/راجع/.test(hint)&&!(ansText.length>3&&hint.includes(ansText)),hint.slice(0,140));
 ok('no option is marked right/wrong after a hint',await p.$$eval('.mqopt.right,.mqopt.wrong',e=>e.length)===0);
 if(!q.fixed&&q.n>2){await p.click('#mq-hint');await p.waitForTimeout(150);const left=await p.$$eval('.mqopt',e=>e.map(x=>+x.dataset.i));
   ok('hint 2 removes exactly one WRONG option (the right one stays)',left.length===q.n-1&&left.includes(q.ans),JSON.stringify(left));
   for(let k=0;k<4;k++){const dis=await p.$eval('#mq-hint',e=>e.disabled);if(dis)break;await p.click('#mq-hint');await p.waitForTimeout(100)}
   const left2=await p.$$eval('.mqopt',e=>e.map(x=>+x.dataset.i));ok('hints never go below two options and the right one always stays',left2.length===2&&left2.includes(q.ans),JSON.stringify(left2))}
 // answer wrong
 const wrongI=await p.evaluate(()=>{const s=MQ.st;return s.q.order.find(i=>i!==s.q.answer&&!s.gone.includes(i))});
 await p.click(`.mqopt[data-i="${wrongI}"]`);await p.waitForSelector('#mq-res');
 const res=await p.evaluate(()=>({r:document.querySelector('#mq-res').textContent,right:!!document.querySelector('.mqopt.right'),wrong:!!document.querySelector('.mqopt.wrong'),exp:(document.querySelector('.cpexp')||{}).textContent||'',src:(document.querySelector('.mqsrc')||{}).textContent||'',corr:(document.querySelector('.mqright')||{}).textContent||''}));
 ok('a wrong pick shows «غير صحيحة», marks the right option and the wrong pick',/غير صحيحة/.test(res.r)&&res.right&&res.wrong);
 ok('it shows the correct answer, a short explanation (≤260 chars) and the book page',/الإجابة الصحيحة/.test(res.corr)&&res.exp.length>5&&res.exp.length<=262&&/ص \d+/.test(res.src),res.exp.length+' '+res.src);
 ok('options are locked after answering',await p.$$eval('.mqopt',e=>e.every(x=>x.disabled)));
 // next: answer right
 await p.click('#mq-next');await p.waitForSelector('.mqopt:not([disabled])');const xp0=await p.evaluate(()=>prog.xp);
 const right=await p.evaluate(()=>MQ.st.q.answer);await p.click(`.mqopt[data-i="${right}"]`);await p.waitForSelector('#mq-res');
 ok('a right pick shows «صحيحة ✓» and gives XP (full XP without hints)',/إجابة صحيحة/.test(await p.textContent('#mq-res'))&&(await p.evaluate(()=>prog.xp))-xp0===await p.evaluate(()=>MQ.st.q.xp));
 // finish quickly
 for(let k=2;k<10;k++){await p.click('#mq-next');await p.waitForSelector('.mqopt:not([disabled])');const a=await p.evaluate(()=>MQ.st.q.answer);await p.click(`.mqopt[data-i="${a}"]`);await p.waitForSelector('#mq-res')}
 await p.click('#mq-next');await p.waitForSelector('.cpsum');
 ok('the summary shows 9/10 and lists the wrong one for review with its answer',/9\/10/.test(await p.textContent('.cpsum'))&&(await p.$$eval('.chlist .chrow.bad',e=>e.length))===1);
 await p.click('#mq-retry');await p.waitForSelector('.mqopt');ok('«أعد الخاطئة» starts a session with just that question',await p.evaluate(()=>MQ.queue.length===1));
 await p.evaluate(()=>mqQuit());await p.waitForTimeout(200);await p.evaluate(()=>{CF.seg='hist';render()});ok('history lists the answers',(await p.$$eval('.chlist .chrow',e=>e.length))>=10);
 // all kinds render (tf two buttons, part, match, order)
 for(const k of ['tf','part','match','order']){const id=await p.evaluate(k=>{const q=mqBuild().find(x=>x.kind===k);prog.stage=q.gradeId;return q.id},k);
   await p.evaluate(id=>{MQ=null;mqStart([id])},id);await p.waitForSelector('.mqopt');const n=await p.$$eval('.mqopt',e=>e.length);ok(`${k} question renders as MCQ (${n} options)`,k==='tf'?n===2:n>=3)}
 // exercise link still reaches the open/task player
 await p.evaluate(()=>{MQ=null;prog.stage=C.grades.find(g=>chStage().length||true).id;CF.seg='q';setTab('chals')});
 const hasEx=await p.$('.mqex');ok('the book\'s open/practical exercises remain reachable',!!hasEx);
 console.log(logs.join('\n')||'no page errors');const f=R.filter(x=>x.startsWith('FAIL')).length;console.log(f?f+' FAILED':'0 FAILED');await b.close();process.exit(f?1:0)})();
