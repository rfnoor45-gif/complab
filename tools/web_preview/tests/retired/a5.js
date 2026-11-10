const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const b = await chromium.launch({ args });
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale:'ar' });
  await ctx.addInitScript(()=>{ window.__calls=[];
    const sample=async(input,o)=>{ const prompt=typeof input==='string'?input:input.map(x=>x.content).join('\n'); window.__calls.push(prompt);
      if(/مساعد المختبر التقني/.test(prompt)){ const t='مبرد المعالج يتكوّن من مشتت حراري ومروحة. (إجابة تجريبية من محاكاة الاختبار)'; o&&o.onText&&o.onText({text:t}); return {text:t}; }
      const m=/\[1\]\n([\s\S]*?)(\n\n\[2\]|\n\nسياق|\n\nسؤال)/.exec(prompt); const words=(m?m[1]:'').split(/\s+/).filter(Boolean);
      return {text:JSON.stringify({insufficient:false,answer:'شرح مبسّط من المقاطع المعطاة.',evidence:[{n:1,quote:words.slice(0,8).join(' ')}]})}; };
    window.claude={use:async(n)=>n==='sample'?sample:null}; });
  const p = await ctx.newPage(); const logs=[]; p.on('console', m => m.type()==='error'&&!/Failed to load resource/.test(m.text())&&logs.push(m.text())); p.on('pageerror', e => logs.push('ERR '+e.stack));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.abort());
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(1200);
  await p.tap('.cta.big'); await p.tap('.stg-card:nth-child(3)'); await p.waitForTimeout(600);
  await p.evaluate(()=>go({v:'m3d',id:'cooling_lab'})); await p.waitForFunction(()=>live&&live.viewer.ready,null,{timeout:60000}); await p.waitForTimeout(800);
  await p.screenshot({path:'b_lab0.png'});
  const pt=await p.evaluate(()=>{const q=live.viewer.pointOn('cooler_fan');return q&&{x:q.x,y:q.y}});
  await p.evaluate(()=>{const r=document.querySelector('#l3d-stage').getBoundingClientRect(); if(r.top<0||r.bottom>innerHeight) scrollTo(0,scrollY+r.top-70)}); await p.waitForTimeout(300);
  const pt2=await p.evaluate(()=>{const q=live.viewer.pointOn('cooler_fan');return q&&{x:q.x,y:q.y}});
  await p.touchscreen.tap(pt2.x,pt2.y); await p.waitForTimeout(800);
  console.log('selected',await p.evaluate(()=>live.state.selected));
  await p.screenshot({path:'b_lab_sel.png'});
  // technical assistant
  await p.tap('#l3d-aibtn'); await p.waitForFunction(()=>document.querySelectorAll('#l3d-chat .l3d-msg.ai').length&&!/…$/.test([...document.querySelectorAll('#l3d-chat .l3d-msg.ai')].pop().textContent),null,{timeout:15000});
  console.log('LAB AI bubble:', (await p.evaluate(()=>[...document.querySelectorAll('#l3d-chat .l3d-msg.ai')].pop().textContent)).slice(0,120));
  let prompt=await p.evaluate(()=>__calls[__calls.length-1]);
  console.log('lab prompt: general-knowledge system', /لست مقيّداً بالكتاب المدرسي/.test(prompt), '| NOT book-restricted (no passages block)', !/المقاطع:/.test(prompt), '| selected part in context', /الجزء المحدد: مروحة المعالج/.test(prompt));
  // dialect question inside the lab
  await p.fill('#l3d-q','شلون يشتغل هلجزء'); await p.tap('#l3d-send'); await p.waitForFunction(()=>document.querySelectorAll('#l3d-chat .l3d-msg.ai').length>=2&&!/…$/.test([...document.querySelectorAll('#l3d-chat .l3d-msg.ai')].pop().textContent),null,{timeout:15000});
  prompt=await p.evaluate(()=>__calls[__calls.length-1]);
  console.log('dialect rewritten in lab prompt:', /كيف يعمل مروحة المعالج/.test(prompt) || /كيف يعمل/.test(prompt), '| original kept:', /شلون يشتغل هلجزء/.test(prompt), '| previous turn included as history:', /ما هو «مروحة المعالج»/.test(prompt));
  console.log('action chips:', await p.evaluate(()=>[...document.querySelectorAll('.l3d-act')].map(x=>x.textContent.trim())));
  await p.screenshot({path:'b_lab_ai.png'});
  await p.tap('#l3d-aiclose'); await p.waitForTimeout(200);
  // explain (book) panel
  await p.tap('#l3d-explainbtn'); await p.waitForTimeout(600); await p.screenshot({path:'b_lab_explain.png'});
  console.log('explain has book chips:', await p.evaluate(()=>document.querySelectorAll('#l3d-explain .l3d-chip').length));
  // academic assistant must stay book-bound: out-of-book question abstains without calling the model
  const before=await p.evaluate(()=>__calls.length);
  await p.evaluate(()=>{setTab('assistant');setBook('pc-maintenance-g3')}); await p.waitForTimeout(500);
  await p.fill('#asq','شنو عاصمة فرنسا'); await p.tap('.companion .btn'); await p.waitForTimeout(1200);
  console.log('academic out-of-book ->', (await p.evaluate(()=>[...document.querySelectorAll('#chat .msg.ai')].pop().textContent)).slice(0,120), '| model calls made:', (await p.evaluate(()=>__calls.length))-before);
  await p.fill('#asq','شنو وظيفة مجهز القدره'); await p.tap('.companion .btn'); await p.waitForTimeout(1500);
  console.log('academic dialect in-book ->', (await p.evaluate(()=>[...document.querySelectorAll('#chat .msg.ai')].pop().textContent)).replace(/\n/g,' | ').slice(0,300));
  await p.screenshot({path:'b_assist.png'});
  console.log('errors:',logs.length?logs.join('\n'):'none');
  await b.close();
})();
