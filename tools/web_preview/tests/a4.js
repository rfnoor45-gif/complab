const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const b = await chromium.launch({ args });
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, locale:'ar' });
  const p = await ctx.newPage(); const logs=[]; p.on('console', m => m.type()==='error'&&!/Failed to load resource/.test(m.text())&&logs.push(m.text())); p.on('pageerror', e => logs.push('ERR '+e.stack.split('\n').slice(0,3).join('|')));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.abort());
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(1000);
  const steps=[['enter',()=>enterApp()],['pick stage3',()=>selectStage(C.grades.find(g=>g.order===3).id)],['profile',()=>setTab('profile')],['chals',()=>setTab('chals')],['assistant',()=>setTab('assistant')],
   ['subject',()=>go({v:'subject',id:stageSubjects()[0].id})],['quiz',()=>go({v:'quiz',slug:stageSubjects()[0].slug,fresh:true})],['lab modules',()=>go({v:'lab',id:MODS.find(m=>inStage(m.subject_slug)).id})],
   ['chal order',()=>go({v:'chal',id:'order'})],['cpu_lab',()=>go({v:'m3d',id:'cpu_lab'})],['motherboard_lab',()=>go({v:'m3d',id:'motherboard_lab'})],['cooling_lab',()=>go({v:'m3d',id:'cooling_lab'})],['memory_lab',()=>go({v:'m3d',id:'memory_lab'})],['lesson',()=>go({v:'lesson',id:(lessonsOf[stageSubjects()[0].id]||[]).find(l=>l.blocks.length).id})],['change stage',()=>changeStage()]];
  for(const [n,f] of steps){ await p.evaluate(f); await p.waitForTimeout(/lab|m3d|cpu_lab|board|cooling|memory/.test(n)?2500:500); const v=await p.evaluate(()=>cur.v); const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1); console.log(n.padEnd(16),v,overflow?'HORIZONTAL OVERFLOW':'ok'); }
  console.log('errors:',logs.length?logs.join('\n'):'none');
  await b.close();
})();
