const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const b = await chromium.launch({ args });
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale:'ar' });
  await ctx.addInitScript(()=>{ window.__mode='good';
    const sample=async(input)=>{ const prompt=typeof input==='string'?input:input.map(x=>x.content).join('\n');
      if(/تصمّم سؤال اختيار/.test(prompt)){ const psg=/المقطع:\n([\s\S]*?)\n\nأعد JSON/.exec(prompt)[1]; const w=psg.split(/\s+/);
        const q=__mode==='good'?w.slice(5,13).join(' '):'جملة مخترعة تماماً لا وجود لها في أي كتاب مدرسي';
        const ans=w.slice(5,9).join(' ');
        return {text:JSON.stringify({stem:'سؤال تجريبي مبني على المقطع؟',options:[ans,'خيار خاطئ أول','خيار خاطئ ثان','خيار خاطئ ثالث'],answer:0,explanation:'من المقطع.',quote:q})}; }
      return {text:'x'}; };
    window.claude={use:async(n)=>n==='sample'?sample:null}; });
  const p = await ctx.newPage(); const logs=[]; p.on('console', m => m.type()==='error'&&!/Failed to load resource/.test(m.text())&&logs.push(m.text())); p.on('pageerror', e => logs.push('ERR '+e.stack));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.abort());
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(1200);
  // 1) per stage / subject availability
  const cov=await p.evaluate(()=>gradesSorted().map(g=>{prog.stage=g.id;return {stage:g.name,total:chStage().length,subjects:stageSubjects().map(s=>[s.name,chAll().filter(x=>x.subjectId===s.id).length])}}));
  console.log(JSON.stringify(cov,null,0));
  await p.evaluate(()=>{prog.stage=gradesSorted()[2].id;save();enterApp();setTab('chals')}); await p.waitForTimeout(500);
  console.log('tab shows count strip:', await p.evaluate(()=>document.querySelector('.mqhero').textContent.replace(/\s+/g,' ')), '| "no challenges" message present:', await p.evaluate(()=>/لا توجد تحديات لهذه المرحلة/.test(document.body.textContent)));
  await p.screenshot({path:'c_tab.png'});
  // 2) session: answer by type
  await p.evaluate(()=>startSession(false)); await p.waitForTimeout(400);
  const seen=[]; const xp0=await p.evaluate(()=>prog.xp);
  for(let k=0;k<8;k++){
    const t=await p.evaluate(()=>CP&&!CP.done&&CP.st.it.type); if(!t)break; seen.push(t);
    if(t==='locate3d'){ await p.evaluate(()=>cpSkip()); await p.waitForTimeout(150); continue }
    if(t==='open'){ await p.click('.cpact .cta'); await p.waitForFunction(()=>CP.st.reveal&&CP.st.reveal.text!=='أبحث في الكتاب…',null,{timeout:8000}); console.log('open reveal:',await p.evaluate(()=>JSON.stringify(CP.st.reveal).slice(0,160))); await p.click('.cpact .cta'); await p.waitForTimeout(150); await p.click('.cpact .cta'); await p.waitForTimeout(150); continue }
    if(t==='task'){ await p.click('.cpact .cta'); await p.waitForTimeout(150); await p.click('.cpact .cta'); await p.waitForTimeout(150); continue }
    if(t==='mcq'||t==='fill'){ const a=await p.evaluate(()=>CP.st.it.answer); await p.click(`.opt:nth-child(${a+1})`) }
    if(t==='tf'){ const a=await p.evaluate(()=>CP.st.it.answer); await p.click(`.opt:nth-child(${a?1:2})`) }
    if(t==='order'){ const n=await p.evaluate(()=>CP.st.it.items.length); for(let i=0;i<n;i++){ const idx=await p.evaluate((i)=>{const it=CP.st.it;const sh=shuffled(it.items,it.id);return sh.findIndex(x=>x[1]===i)},i); await p.click(`.ordpool .ord:nth-child(${idx+1})`) } }
    if(t==='match'){ const n=await p.evaluate(()=>CP.st.it.pairs.length); for(let i=0;i<n;i++){ const k=await p.evaluate((i)=>{const it=CP.st.it;const d=shuffled(it.pairs.map(p=>p[1]),it.id);return d.findIndex(x=>x[1]===i)},i); await p.selectOption(`.mrow:nth-child(${i+1}) select`,String(k)) } }
    await p.click('.cpact .cta'); await p.waitForTimeout(200);
    const res=await p.evaluate(()=>document.querySelector('.cpres b').textContent); console.log(t.padEnd(6),'->',res);
    await p.click('.cpact .cta'); await p.waitForTimeout(150);
  }
  console.log('types seen:',seen.join(','),'| xp gained:',(await p.evaluate(()=>prog.xp))-xp0,'| history:',await p.evaluate(()=>prog.ch.hist.length));
  console.log('summary screen:',await p.evaluate(()=>document.querySelector('.cpsum b')&&document.querySelector('.cpsum b').textContent));
  await p.screenshot({path:'c_sum.png'});
  // wrong answer + repeat of an already-solved challenge gives no XP
  await p.evaluate(()=>{cpQuit()}); 
  const id=await p.evaluate(()=>chAll().find(x=>x.type==='mcq'&&x.gradeId===prog.stage&&chOk(x.id))?.id);
  const before=await p.evaluate(()=>prog.xp); await p.evaluate((id)=>startSession(false,[id]),id); await p.waitForTimeout(200);
  const a=await p.evaluate(()=>CP.st.it.answer); await p.click(`.opt:nth-child(${a+1})`); await p.click('.cpact .cta'); await p.waitForTimeout(200);
  console.log('repeat solved challenge xp delta:',(await p.evaluate(()=>prog.xp))-before);
  await p.screenshot({path:'c_card.png'});
  // order challenge screenshot
  await p.evaluate(()=>{cpQuit();const id=chAll().find(x=>x.type==='order'&&x.gradeId===prog.stage).id;startSession(false,[id])}); await p.waitForTimeout(300); await p.screenshot({path:'c_order.png'});
  // timer
  await p.evaluate(()=>{cpQuit();prog.opts.chTimer=true;startSession(false)}); await p.waitForTimeout(1500);
  console.log('timer shown:',await p.evaluate(()=>document.querySelector('#cptime')&&document.querySelector('#cptime').textContent)); await p.evaluate(()=>{prog.opts.chTimer=false;cpQuit()});
  // 3) locate in 3D
  const loc=await p.evaluate(()=>chAll().find(x=>x.type==='locate3d'&&x.gradeId===prog.stage));
  await p.evaluate((id)=>startSession(false,[id]),loc.id); await p.waitForTimeout(300); await p.click('.cpact .cta');
  await p.waitForFunction(()=>live&&live.viewer.ready,null,{timeout:60000}); await p.waitForTimeout(500);
  console.log('lab opened at level',await p.evaluate(()=>live.state.path.join('>')),'target',loc.target);
  await p.evaluate(()=>live.select('__nope__')); 
  const wrong=await p.evaluate((t)=>{const lv=live.state; const parts=live.context().componentsAtThisLevel.filter(c=>c.id!==t); live.select(parts[0].id); return {tries:cur.loc.tries,done:cur.loc.done}},loc.target);
  await p.evaluate((t)=>live.select(t),loc.target); await p.waitForTimeout(500);
  console.log('wrong tap ->',JSON.stringify(wrong),'| correct tap done:',await p.evaluate(()=>cur.loc.done),'| result box:',await p.evaluate(()=>document.querySelector('#locres').textContent));
  await p.screenshot({path:'c_locate.png'});
  await p.click('#locres .cta'); await p.waitForTimeout(300);
  console.log('back in player, checked:',await p.evaluate(()=>CP.st.checked&&CP.st.ok));
  // 4) AI-generated extra challenge: verified one accepted, invented quote rejected
  await p.evaluate(()=>{cpQuit();CF.subject=MQF.subject=stageSubjects()[0].id;CF.chapter='';CF.lesson='';CF.seg='q';setTab('chals')}); await p.waitForTimeout(300);
  await p.evaluate(()=>{window.__mode='bad'}); await p.click('#genbtn'); await p.waitForTimeout(1500);
  console.log('invented quote ->',await p.evaluate(()=>document.querySelector('#genmsg').textContent),'| gen saved:',await p.evaluate(()=>prog.ch.gen.length));
  await p.evaluate(()=>{window.__mode='good'}); await p.click('#genbtn'); await p.waitForTimeout(1800);
  console.log('verified quote -> in player:',await p.evaluate(()=>cur.v), '| origin tag:', await p.evaluate(()=>document.querySelector('.tag.org')&&document.querySelector('.tag.org').textContent),'| gen saved:',await p.evaluate(()=>prog.ch.gen.length));
  // 5) persistence across reload
  const snap=await p.evaluate(()=>({done:Object.keys(prog.ch.done).length,hist:prog.ch.hist.length,xp:prog.xp,stage:prog.stage}));
  await p.reload(); await p.waitForTimeout(1200);
  console.log('persisted before:',JSON.stringify(snap),'after reload:',JSON.stringify(await p.evaluate(()=>({done:Object.keys(prog.ch.done).length,hist:prog.ch.hist.length,xp:prog.xp,stage:prog.stage}))));
  console.log('errors:',logs.length?logs.join('\n'):'none');
  await b.close();
})();
