/* v14 item 7: the gates lab is a real interactive system — choose gate, toggle 0/1, instant output, truth table, signal flow inside the gate, discover by experiment.
   Runs in the web preview AND in the Flutter WebView page (mobile/assets/logic/viewer.html → startGateExplorer). */
const { chromium } = require('playwright');const path=require('path');
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 await p.evaluate(()=>{localStorage.clear();prog.stage=stageOfSlug('logic-design-g2');save();enterApp()});
 ok('the gates lab tile is in stage 2',await p.evaluate(()=>stageLabs().some(x=>x.go&&x.go.v==='lab'&&x.go.id==='logic_gates')));
 await p.evaluate(()=>go({v:'lab',id:'logic_gates'}));await p.waitForSelector('#gx-svg .gx-in');
 const S=()=>p.evaluate(()=>__gatex.state);
 const gates=await p.$$eval('.gx-gb',e=>e.map(x=>x.dataset.g));ok('all seven gates can be chosen',gates.join()==='AND,OR,NOT,NAND,NOR,XOR,XNOR',gates.join());
 const T={AND:[0,0,0,1],OR:[0,1,1,1],NAND:[1,1,1,0],NOR:[1,0,0,0],XOR:[0,1,1,0],XNOR:[1,0,0,1]};
 const bad=[];
 for(const g of Object.keys(T)){await p.click(`.gx-gb[data-g="${g}"]`);
   for(const [k,[a,bb]] of [[0,[0,0]],[1,[0,1]],[2,[1,0]],[3,[1,1]]]){
     const s0=await S();if(s0.ins[0]!==a)await p.click('#gx-btns [data-in="0"]');const s1=await S();if(s1.ins[1]!==bb)await p.click('#gx-btns [data-in="1"]');
     const s=await S();const shown=await p.textContent('.gx-out');const lamp=await p.evaluate(()=>document.querySelector('.gx-lamp text:last-of-type').textContent);
     const curRow=await p.$eval('.gx-tt tr.cur',e=>e.dataset.row);
     if(s.out!==T[g][k]||!shown.includes(String(T[g][k]))||!lamp.includes(String(T[g][k]))||curRow!==`${a}${bb}`)bad.push(`${g}(${a}${bb})=${s.out}/${shown}/${lamp}/${curRow}`)}}
 ok('toggling inputs gives the right output INSTANTLY for every gate and every row (button, lamp and highlighted table row agree)',bad.length===0,bad.slice(0,3).join(' | '));
 await p.click('.gx-gb[data-g="NOT"]');let s=await S();ok('NOT has one input',s.n===1&&(await p.$$eval('#gx-btns [data-in]',e=>e.length))===1);
 const n0=s.out;await p.click('#gx-svg .gx-in[data-in="0"]');s=await S();ok('tapping the switch inside the drawing toggles it too',s.out!==n0);
 await p.click('.gx-gb[data-g="AND"]');await p.click('[data-n="3"]');s=await S();ok('AND can take 3 inputs; its table has 8 rows',s.n===3&&(await p.$$eval('.gx-tt tbody tr',e=>e.length))===8);
 await p.click('.gx-tt tr[data-row="111"]');s=await S();ok('tapping a table row sets those inputs (111 → Y = 1)',s.ins.join('')==='111'&&s.out===1);
 ok('the Boolean expression is shown for the gate',/Y = A · B · C/.test(await p.textContent('.gx-expr')));
 ok('the book text with its page number is shown',/ص \d+/.test(await p.textContent('.gx-book')),await p.textContent('.gx-book'));
 ok('«ما يحدث الآن» explains the output',/كل المداخل 1، لذلك Y = 1/.test(await p.textContent('#gx-now')));
 // inside view: switches (AND) — wires carry real values
 await p.click('[data-n="2"]');await p.click('.gx-tt tr[data-row="10"]');await p.click('[data-view="inside"]');
 const inAND=await p.evaluate(()=>({on:document.querySelectorAll('#gx-svg .gx-w.on:not(.gx-ctl)').length,red:[...document.querySelectorAll('#gx-svg .gx-c line')].map(l=>l.getAttribute('stroke'))}));
 ok('inside AND: A closed, B open (red) → current stops at B',inAND.red.join()==='#22d3ee,#fb7185',JSON.stringify(inAND));
 await p.click('.gx-tt tr[data-row="11"]');ok('inside AND with 11: current reaches the lamp',await p.evaluate(()=>document.querySelector('#gx-svg .gx-lamp circle').getAttribute('fill')==='#fde68a'));
 // inside XOR: internal node badges equal the real sub-results
 await p.click('.gx-gb[data-g="XOR"]');await p.click('.gx-tt tr[data-row="11"]');
 const xb=await p.$$eval('#gx-svg .gx-b text',e=>e.map(x=>x.textContent).join(''));ok('inside XOR for 11: A·B=1, A+B=1, (A·B)\'=0 → Y=0',xb==='110'&&(await S()).out===0,xb);
 await p.click('.gx-tt tr[data-row="01"]');const xb2=await p.$$eval('#gx-svg .gx-b text',e=>e.map(x=>x.textContent).join(''));ok('inside XOR for 01: A·B=0, A+B=1, (A·B)\'=1 → Y=1',xb2==='011'&&(await S()).out===1,xb2);
 await p.click('.gx-gb[data-g="NAND"]');await p.click('.gx-tt tr[data-row="11"]');ok('inside NAND: the AND stage shows 1 and the NOT turns it to Y = 0',(await p.$$eval('#gx-svg .gx-b text',e=>e.map(x=>x.textContent).join('')))==='1'&&(await S()).out===0);
 // trace
 await p.click('[data-trace]');await p.waitForTimeout(100);const t1=await S();const later=await p.$$eval('#gx-svg .later',e=>e.length);
 ok('«تتبّع الإشارة» starts at the inputs: later stages are dimmed, the output waits (…)',t1.trace===0&&later>0&&/…/.test(await p.textContent('.gx-out')));
 await p.waitForTimeout(3800);ok('…and finishes at the output',(await S()).trace===-1&&!(await p.$('#gx-svg .later')));
 // discover mode
 await p.click('[data-mode="discover"]');s=await S();ok('discover mode hides the gate (name and symbol)',s.mode==='discover'&&s.shown===null&&/؟/.test(await p.textContent('#gx-svg')));
 ok('the table shows only the tried row',(await p.$$eval('.gx-tt td.y',e=>e.filter(x=>x.textContent!=='؟').length))===1);
 const secret=s.disc.secret;const wrongG=['AND','OR','NAND','NOR','XOR','XNOR'].find(k=>k!==secret);
 for(const r of ['01','10','11'])await p.click(`.gx-tt tr[data-row="${r}"]`);
 ok('after trying all rows the table is complete',(await p.$$eval('.gx-tt td.y',e=>e.filter(x=>x.textContent!=='؟').length))===4);
 await p.click(`[data-guess="${wrongG}"]`);ok('a wrong guess is refuted with a row the student tried (evidence, not the answer)',/ليست/.test(await p.textContent('.gx-msg'))&&!(await p.textContent('.gx-msg')).includes(secret+'.'),await p.textContent('.gx-msg'));
 await p.click(`[data-guess="${secret}"]`);ok('the right guess is confirmed',/صحيح/.test(await p.textContent('.gx-msg'))&&(await S()).disc.solved);
 await p.click('[data-explore]');s=await S();ok('«افتحها في الاستكشاف» opens that gate',s.mode==='explore'&&s.gate===secret);
 // persists
 await p.reload();await p.waitForTimeout(800);await p.evaluate(()=>{enterApp();go({v:'lab',id:'logic_gates'})});await p.waitForSelector('#gx-svg .gx-in');ok('the chosen gate is remembered after a reload',(await S()).gate===secret);
 // the Flutter WebView page
 const fp=await ctx.newPage();fp.on('pageerror',e=>logs.push('VIEWER '+e.message));
 const mod=await p.evaluate(()=>JSON.stringify(MODS.find(x=>x.id==='logic_gates')));
 await fp.goto('file://'+path.resolve(__dirname,'../../../mobile/assets/logic/viewer.html'));await fp.waitForTimeout(400);
 await fp.evaluate(m=>startGateExplorer(m),mod);await fp.waitForSelector('#gx-svg .gx-in');
 await fp.click('.gx-gb[data-g="OR"]');await fp.click('#gx-btns [data-in="1"]');const fs=await fp.evaluate(()=>__gatex.state);
 ok('the same explorer runs in the Flutter WebView page (viewer.html): OR with B = 1 → Y = 1, book text shown',fs.gate==='OR'&&fs.out===1&&/ص \d+/.test(await fp.textContent('.gx-book')));
 console.log(logs.join('\n')||'no page errors');const f=R.filter(x=>x.startsWith('FAIL')).length;console.log(f?f+' FAILED':'0 FAILED');await b.close();process.exit(f?1:0)})();
