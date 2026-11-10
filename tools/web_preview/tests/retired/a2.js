const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const b = await chromium.launch({ args });
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale:'ar' });
  await ctx.addInitScript(()=>{ window.__calls=[]; window.__mode='valid';
    const sample=async(input,opts)=>{ const prompt=typeof input==='string'?input:input.map(x=>x.content).join('\n'); window.__calls.push(prompt);
      const m=/\[1\]\n([\s\S]*?)(\n\n\[2\]|\n\nسياق|\n\nسؤال)/.exec(prompt); const p1=m?m[1]:''; const words=p1.split(/\s+/).filter(Boolean);
      if(window.__mode==='valid') return {text:JSON.stringify({insufficient:false,answer:'جواب مبسّط من المقطع.',evidence:[{n:1,quote:words.slice(2,10).join(' ')}]})};
      if(window.__mode==='invented') return {text:JSON.stringify({insufficient:false,answer:'معلومة من خارج الكتاب.',evidence:[{n:1,quote:'هذه جملة مخترعة تماماً لا وجود لها في الكتاب أبداً'}]})};
      if(window.__mode==='noevidence') return {text:JSON.stringify({insufficient:false,answer:'جواب بلا دليل.',evidence:[]})};
      return {text:'{"insufficient":true}'}; };
    sample.json=async()=>({}); window.claude={use:async(n)=>n==='sample'?sample:null}; });
  const p = await ctx.newPage(); const logs=[]; p.on('console', m => m.type()!=='warning'&&!/Failed to load resource/.test(m.text())&&logs.push(m.type()+': '+m.text())); p.on('pageerror', e => logs.push('ERR '+e.stack));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.abort());
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(1500);
  await p.tap('.cta.big'); await p.tap('.stg-card:nth-child(3)'); await p.waitForTimeout(600);
  console.log('stage3 books', await p.evaluate(()=>[...document.querySelectorAll('.bk .bk-i b')].join?[...document.querySelectorAll('.bk .bk-i b')].map(x=>x.textContent):0));
  // assistant tab, scope = chosen book
  await p.tap('nav.tabs button:nth-child(2)'); await p.waitForTimeout(500);
  console.log('scope book', await p.evaluate(()=>prog.book), await p.textContent('.scope b'));
  async function ask(q,mode){ await p.evaluate(m=>window.__mode=m,mode); const n0=await p.evaluate(()=>__calls.length); await p.fill('#asq',q); await p.tap('.companion .btn'); await p.waitForFunction(()=>!asBusy,null,{timeout:15000}); await p.waitForTimeout(200);
    const t=await p.evaluate(()=>[...document.querySelectorAll('#chat .msg.ai')].pop().textContent); const calls=(await p.evaluate(()=>__calls.length))-n0; return {t:t.slice(0,170),modelCalls:calls}; }
  const slug=await p.evaluate(()=>prog.book); console.log('slug',slug);
  console.log('1 in-book, valid evidence ->', JSON.stringify(await ask('ما وظيفة عداد البرنامج؟','valid')));
  console.log('2 out-of-scope (never reaches model) ->', JSON.stringify(await ask('ما عاصمة فرنسا؟','valid')));
  console.log('3 in-book but INVENTED quote ->', JSON.stringify(await ask('ما وظيفة عداد البرنامج؟','invented')));
  console.log('4 in-book, no evidence ->', JSON.stringify(await ask('ما وظيفة عداد البرنامج؟','noevidence')));
  console.log('5 model says insufficient ->', JSON.stringify(await ask('ما وظيفة عداد البرنامج؟','insufficient')));
  // switching book changes scope: ask the same question in another book of the stage
  const others=await p.evaluate(()=>stageSubjects().map(s=>s.slug)); const other=others.find(x=>x!==slug); await p.evaluate(s=>setBook(s),other); await p.waitForTimeout(400);
  console.log('scope after switch', await p.evaluate(()=>prog.book), 'history cleared for new book', await p.evaluate(()=>document.querySelectorAll('#chat .msg').length===0));
  console.log('same question in other book ->', JSON.stringify(await ask('ما وظيفة عداد البرنامج؟','valid')));
  // prompt passages never come from other books
  const prompts=await p.evaluate(()=>__calls.slice()); console.log('model prompts sent:',prompts.length);
  console.log(logs.slice(0,8).join('\n'));
  await b.close();
})();
