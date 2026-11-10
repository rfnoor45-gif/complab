/* v14 item 6: the networks hub in EVERY stage, linked to that stage's own book (stage 3: «مختبر وشبكات الإنترنت»), stage chips to open the other stages */
const { chromium } = require('playwright');
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))logs.push('CERR '+m.text())});
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const stages=await p.evaluate(()=>gradesSorted().map(g=>g.id));
 const tiles=[];for(const id of stages)tiles.push(await p.evaluate((id)=>{prog.stage=id;save();const t=stageLabs().find(x=>x.key==='nethub');return t?t.go.id:null},id));
 ok('every stage has the hub, each linked to its own networking book',tiles.join()==='comm-networks-g1,computer-networks-g2,internet-lab-g3',tiles.join());
 await p.evaluate((id)=>{prog.stage=id;save();enterApp();go({v:'nethub'})},stages[2]);await p.waitForSelector('#nh-root .nh-tp');
 const tps=await p.$$eval('#nh-root .nh-tp',e=>e.map(x=>x.dataset.topic));
 ok('stage 3 opens its own topic list (12 topics, book order)',tps.length===12&&tps[0]==='intro'&&tps.includes('wire'),tps.join(','));
 ok('the header names stage 3 and its book',/المرحلة الثالثة — مختبر وشبكات الإنترنت/.test(await p.textContent('#nh-root .nh-top')));
 await p.evaluate(()=>__nethub.setSpeed(8));
 const bad=[];
 for(const t of tps){await p.click(`.nh-tp[data-topic="${t}"]`);await p.waitForTimeout(250);
   const r=await p.evaluate(()=>({svg:!!document.querySelector('#nh-sc svg'),refs:document.querySelector('.nh-refs').textContent,err:!!document.querySelector('#nh-body .bad')}));
   if(!r.svg||r.err)bad.push(t+':scene');if(t!=='ipaddr'&&!/ص \d+/.test(r.refs))bad.push(t+':ref')}
 ok('every stage-3 topic draws its interactive scene and (except IP) shows the book section with its page',bad.length===0,bad.join(','));
 await p.click('.nh-tp[data-topic="topo"]');await p.waitForTimeout(200);
 ok('topology points to the book\'s own section «طوبوغرافيا الشبكات» ص 39–50',/طوبوغرافيا الشبكات Network Topology ص 39–50/.test(await p.textContent('.nh-refs')),await p.textContent('.nh-refs'));
 // a scene really works in stage 3: send a packet in the devices/rsh scene
 await p.click('.nh-tp[data-topic="rsh"]');await p.waitForTimeout(300);const l0=await p.textContent('#nh-live');const btn=await p.$('#nh-ctl button:has-text("أرسل إطاراً")');ok('controls exist in a stage-3 scene',!!btn);
 if(btn){await btn.click();await p.waitForTimeout(3500);const l1=await p.textContent('#nh-live');ok('«أرسل إطاراً» really sends: «ما يحدث الآن» changes',l1!==l0&&l1.length>10,l1.slice(0,90))}
 // stage chips
 const chips=await p.$$eval('.nh-stg',e=>e.map(x=>x.textContent.trim()));
 ok('three stage chips, the student\'s own stage marked',chips.length===3&&/مرحلتك/.test(chips[2]),chips.join(' | '));
 await p.click('.nh-stg[data-stage="comm-networks-g1"]');await p.waitForTimeout(400);
 ok('a stage chip opens the stage-1 hub (its 6 topics)',(await p.$$eval('#nh-root .nh-tp',e=>e.length))===6&&await p.evaluate(()=>cur.id==='comm-networks-g1'));
 await p.click('.nh-tp[data-topic="intro"]');await p.waitForTimeout(300);ok('the stage-1 scene works after switching',await p.evaluate(()=>!!document.querySelector('#nh-sc svg')));
 await p.click('.nh-stg[data-stage="internet-lab-g3"]');await p.waitForTimeout(400);ok('and back to stage 3',(await p.$$eval('#nh-root .nh-tp',e=>e.length))===12);
 console.log(logs.join('\n')||'no page errors');const f=R.filter(x=>x.startsWith('FAIL')).length;console.log(f?f+' FAILED':'0 FAILED');await b.close();process.exit(f?1:0)})();
