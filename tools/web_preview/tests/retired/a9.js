const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
(async () => {
  const b = await chromium.launch({ args });
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale:'ar' });
  await ctx.addInitScript(()=>{ window.__calls=[];
    const sample=async(input,o)=>{ const prompt=typeof input==='string'?input:input.map(x=>x.content).join('\n'); window.__calls.push(prompt);
      if(/مساعد المختبر التقني|لست مقيّداً بالكتاب/.test(prompt)){ const t='الذاكرة الافتراضية تستخدم جزءاً من القرص كامتداد للرام. (محاكاة)'; o&&o.onText&&o.onText({text:t}); return {text:t}; }
      const m=/\[1\]\n([\s\S]*?)(\n\n\[2\]|\n\nسياق|\n\nسؤال)/.exec(prompt); const words=(m?m[1]:'').split(/\s+/).filter(Boolean);
      return {text:JSON.stringify({insufficient:false,answer:'إجابة من المقاطع المعطاة.',evidence:[{n:1,quote:words.slice(0,8).join(' ')}]})}; };
    window.claude={use:async(n)=>n==='sample'?sample:null}; });
  const p = await ctx.newPage(); const logs=[]; p.on('pageerror', e => logs.push('ERR '+e.stack));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.abort());
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(1200);
  
  const Q=[['pc-maintenance-g3','ليش نحط معجون حراري بين المعالج والمبرد'],['pc-maintenance-g3','شنو فايدة المبرد بالحاسبه'],['pc-maintenance-g3','وضيفة مجهز القدرة شنو'],['pc-maintenance-g3','شنو الفرق بين الرام و الروم'],['pc-maintenance-g3','عاصمة فرنسا'],['pc-assembly-g1','كيف اركب المعالج على اللوحه الام']];
  for(const [slug,q] of Q){
    await p.evaluate((s)=>{prog.stage=stageOfSlug(s);save();enterApp();setTab('assistant');setBook(s)},slug); await p.waitForTimeout(400);
    const n0=await p.evaluate(()=>__calls.length);
    await p.fill('#asq',q); await p.tap('.companion .btn'); await p.waitForTimeout(1800);
    const r=await p.evaluate(()=>{const m=[...document.querySelectorAll('#chat .msg.ai')].pop();return m?m.innerText.replace(/\n/g,' | '):null});
    console.log('\nQ['+slug+']:',q,'\n  ->',(r||'').slice(0,330),'\n  model calls:',(await p.evaluate(()=>__calls.length))-n0);
  }
  // technical lab assistant, question not in any book
  await p.evaluate(()=>{const m=M3.models.find(x=>x.id==='system_unit');prog.stage=stageOfSlug(m.book_slug);save();enterApp();go({v:'m3d',id:'system_unit'})}); await p.waitForFunction(()=>live&&live.viewer.ready,null,{timeout:60000});
  await p.waitForTimeout(1500); console.log('ai btn candidates:',await p.evaluate(()=>[...document.querySelectorAll('[id^=l3d-ai],[data-act=ai],.l3d-aibtn')].map(e=>e.id||e.className).slice(0,8))); await p.evaluate(()=>live.openAI()); await p.waitForTimeout(500);
  await p.fill('#l3d-q','شنو الفرق بين NVMe و SATA وليش الـ NVMe أسرع؟'); await p.tap('#l3d-send');
  await p.waitForFunction(()=>[...document.querySelectorAll('#l3d-chat .l3d-msg.ai')].length>=1&&!/…$/.test([...document.querySelectorAll('#l3d-chat .l3d-msg.ai')].pop().textContent),null,{timeout:15000});
  const pr=await p.evaluate(()=>__calls[__calls.length-1]);
  console.log('\nLAB tech Q (NVMe vs SATA): answered by model:', (await p.evaluate(()=>[...document.querySelectorAll('#l3d-chat .l3d-msg.ai')].pop().textContent)).slice(0,100),'| prompt not book-restricted:',/لست مقيّداً بالكتاب/.test(pr)&&!/المقاطع:/.test(pr),'| refusal wording absent:',!/لم يتناول الكتاب/.test(await p.evaluate(()=>document.querySelector('#l3d-chat').innerText)));
  console.log('errors:',logs.join('\n')||'none'); await b.close();
})();
