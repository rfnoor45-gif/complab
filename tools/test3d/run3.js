const { chromium } = require('playwright'); const path=require('path');
(async()=>{
 const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:400,height:900}})).newPage(); const errs=[];
 p.on('pageerror',e=>errs.push(String(e)));
 await p.goto('http://127.0.0.1:8765/work/t3d/harness2.html?m=system_unit'); await p.waitForFunction(()=>window.ready); await p.waitForTimeout(300);
 const res={}; const ok=(k,v)=>{res[k]=v;console.log(v?'PASS':'FAIL',k)};
 ok('system_unit still mounts with 8 parts',await p.evaluate(()=>lab.viewer.spec.parts.length===8));
 const pt=await p.evaluate(()=>{const be=lab.viewer.backend;for(let y=5;y<be.H;y+=4)for(let x=5;x<be.W;x+=4)if(be.pick(x,y)==='cpu')return [x,y]});
 const r=await p.evaluate(()=>{const r=document.querySelector('#l3d-stage canvas').getBoundingClientRect();return [r.left,r.top]});
 await p.mouse.click(r[0]+pt[0],r[1]+pt[1]); ok('select CPU, info from book p.22',/عقل/.test(await p.locator('#l3d-info').textContent())&&/ص 22/.test(await p.locator('#l3d-info').textContent()));
 ok('no drill button for a flat model',await p.locator('#l3d-drill').count()===0);
 await p.click('[data-mode="teardown"]'); await p.evaluate(()=>{const s=document.querySelector('#l3d-speed');s.value=3;s.dispatchEvent(new Event('input'))});
 await p.click('#l3d-out'); await p.waitForTimeout(5000); ok('teardown complete',await p.evaluate(()=>lab.teardown().apart));
 await p.click('#l3d-in'); await p.waitForTimeout(5000); ok('reassemble complete',await p.evaluate(()=>lab.teardown().assembled));
 await p.click('[data-mode="simulate"]'); ok('honest message when no simulation exists',/لا توجد محاكاة/.test(await p.locator('#l3d-modepanel').textContent()));
 ok('no tutor panel when none configured',await p.locator('.l3d-ai').count()===0);
 ok('no page errors',errs.length===0);
 const f=Object.entries(res).filter(([,v])=>!v).map(([k])=>k); console.log(f.length?'FAILED: '+f.join('; '):'ALL PASS '+Object.keys(res).length); await b.close();})();
