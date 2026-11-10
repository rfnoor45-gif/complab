const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const b = await chromium.launch({ args });
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale:'ar' });
  await ctx.addInitScript(()=>{ window.__calls=[]; 
    const sample=async(input)=>{ const prompt=typeof input==='string'?input:input.map(x=>x.content).join('\n'); window.__calls.push(prompt);
      const m=/\[1\]\n([\s\S]*?)(\n\n\[2\]|\n\nسياق|\n\nسؤال)/.exec(prompt); const words=(m?m[1]:'').split(/\s+/).filter(Boolean);
      return {text:JSON.stringify({insufficient:false,answer:'شرح مبسّط من المقاطع المعطاة.',evidence:[{n:1,quote:words.slice(0,8).join(' ')}]})}; };
    window.claude={use:async(n)=>n==='sample'?sample:null}; });
  const p = await ctx.newPage(); const logs=[]; p.on('console', m => m.type()!=='warning'&&!/Failed to load resource/.test(m.text())&&logs.push(m.type()+': '+m.text())); p.on('pageerror', e => logs.push('ERR '+e.stack));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.abort());
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(1200);
  await p.tap('.cta.big'); await p.tap('.stg-card:nth-child(2)'); await p.waitForTimeout(600);
  console.log('stage2 labs', await p.evaluate(()=>[...document.querySelectorAll('.portal b')].map(x=>x.textContent)));
  // open HDD lab through its portal
  await p.evaluate(()=>go({v:'m3d',id:'hdd_lab'})); await p.waitForFunction(()=>live&&live.viewer.ready,null,{timeout:60000}); await p.waitForTimeout(600);
  console.log('lab source line:', await p.evaluate(()=>document.querySelector('#app .pg').textContent));
  await p.click('#l3d-td'); await p.waitForFunction(()=>{const t=live.teardown();return t.order.every(i=>t.p[i]>=0.999)},null,{timeout:90000}); await p.waitForTimeout(400);
  const pt=await p.evaluate(()=>{const q=live.viewer.pointOn('hdd_platters');return q&&{x:q.x,y:q.y}}); 
  await p.evaluate(()=>{const r=document.querySelector('#l3d-stage').getBoundingClientRect(); if(r.top<0||r.bottom>innerHeight) scrollTo(0,scrollY+r.top-70)}); await p.waitForTimeout(300);
  const pt2=await p.evaluate(()=>{const q=live.viewer.pointOn('hdd_platters');return q&&{x:q.x,y:q.y}});
  await p.touchscreen.tap(pt2.x,pt2.y); await p.waitForTimeout(700);
  console.log('selected',await p.evaluate(()=>live.state.selected));
  await p.tap('#l3d-aibtn'); await p.waitForFunction(()=>document.querySelectorAll('#l3d-chat .l3d-msg.ai').length&&!/…$/.test([...document.querySelectorAll('#l3d-chat .l3d-msg.ai')].pop().textContent),null,{timeout:15000});
  console.log('AI bubble:', (await p.evaluate(()=>[...document.querySelectorAll('#l3d-chat .l3d-msg.ai')].pop().textContent)).slice(0,260));
  const prompt=await p.evaluate(()=>__calls[__calls.length-1]); console.log('prompt has component & scope:', /الجزء المحدد: .*أقراص|الجزء المحدد/.test(prompt), '| passages from selected book only (hdd/platter text):', /القرص|الأقراص/.test(prompt), '| len',prompt.length);
  console.log(prompt.slice(prompt.indexOf('المقاطع:'),prompt.indexOf('المقاطع:')+260).replace(/\n/g,' '));
  await p.screenshot({path:'a_lab_ai.png'});
  // lesson hero
  await p.evaluate(()=>{const l=C.lessons.find(x=>L3(x).length&&inStage((subj(x.subjectId)||{}).slug));window.__l=l&&l.id;if(l)go({v:'lesson',id:l.id})}); await p.waitForTimeout(2500);
  console.log('lesson with 3D hero', await p.evaluate(()=>__l), 'canvas in hero', await p.evaluate(()=>!!document.querySelector('#lscene canvas')));
  await p.screenshot({path:'a_lesson.png'});
  console.log(logs.slice(0,8).join('\n'));
  await b.close();
})();
