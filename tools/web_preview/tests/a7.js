const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:400,height:800}})).newPage();
await p.addInitScript(()=>{window.claude={use:async()=>null}});
await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(1000);
for(let i=0;i<3;i++){await p.evaluate((i)=>{prog.stage=gradesSorted()[i].id;save();enterApp();setTab('chals')},i);await p.waitForTimeout(300);
 console.log(i,await p.evaluate(()=>{const m=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&/لا توجد تحديات/.test(e.textContent));return m.map(e=>e.className+'|'+e.offsetParent+'|'+e.textContent)}));
 await p.evaluate(()=>{const t=[...document.querySelectorAll('.seg button,.segt button')].find(x=>/المهام/.test(x.textContent));t&&t.click()});await p.waitForTimeout(200);
 console.log(' missions seg:',await p.evaluate(()=>document.querySelector('.strip').textContent.replace(/\s+/g,' ')),'| empty msg:',await p.evaluate(()=>/لا توجد تحديات/.test(document.body.textContent)))}
await b.close()})();
