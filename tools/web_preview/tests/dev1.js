/* developer accounts: real links only, one icon per platform, each opens the account (new tab); data from content/developer.json */
const { chromium } = require('playwright');let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await ctx.route(/instagram\.com|facebook\.com/,r=>r.fulfill({status:200,contentType:'text/html',body:'<title>ok</title>'})); /* the sandbox has no internet: answer the account pages locally, the URL is what is checked */
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 await p.evaluate(()=>{prog.stage=C.grades[0].id;save();enterApp();setTab('profile');cur.pf='dev';render()});await p.waitForSelector('#acc_dev .devlink');
 const L=await p.$$eval('#acc_dev .devlink',e=>e.map(a=>({href:a.getAttribute('href'),target:a.target,rel:a.rel,label:a.querySelector('b').textContent,handle:(a.querySelector('small')||{}).textContent||'',icon:!!a.querySelector('.dvic svg'),h:Math.round(a.getBoundingClientRect().height)})));
 console.log(JSON.stringify(L));
 ok(L.length===2,'exactly the two real accounts are shown (no empty tiles)');
 ok(L[0].label==='Instagram'&&L[0].href==='https://www.instagram.com/m_555v/'&&L[0].handle==='@m_555v','Instagram → https://www.instagram.com/m_555v/ (@m_555v)');
 ok(L[1].label==='Facebook'&&L[1].href==='https://www.facebook.com/share/1Hu6AkqE18/','Facebook → https://www.facebook.com/share/1Hu6AkqE18/');
 ok(L.every(x=>x.icon),'each account has its own icon');ok(L.every(x=>x.target==='_blank'&&/noopener/.test(x.rel)),'links open in a new tab (noopener)');ok(L.every(x=>x.h>=44),'tap targets ≥ 44 px');
 ok(!(await p.$('#acc_dev .devlink.off'))&&!/غير مضاف بعد/.test(await p.textContent('#acc_dev')),'no «غير مضاف بعد» placeholder');
 const icons=await p.$$eval('#acc_dev .dvic svg',e=>e.map(s=>s.innerHTML));ok(icons[0]!==icons[1],'the two icons differ (one per platform)');
 for(const [i,u] of [[0,'instagram.com/m_555v'],[1,'facebook.com/share/1Hu6AkqE18']]){const [np]=await Promise.all([ctx.waitForEvent('page'),p.click(`#acc_dev .devlink >> nth=${i}`)]);await np.waitForLoadState().catch(()=>{});ok(np.url().includes(u),'tapping opens '+np.url());await np.close()}
 await (await p.$('#acc_dev')).screenshot({path:'/tmp/shots/dev.png'});
 console.log(logs.join('\n')||'no page errors');console.log(fails?'FAILED '+fails:'ALL PASS');await b.close();process.exit(fails?1:0)})();
