const { chromium } = require('playwright'); const path=require('path');
(async()=>{
 const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:400,height:900}})).newPage(); const errs=[];
 p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
 await p.goto('http://127.0.0.1:8765/work/t3d/harness2.html'); await p.waitForFunction(()=>window.ready);
 const res={}; const ok=(k,v)=>{res[k]=v;console.log(v?'PASS':'FAIL',k)};
 const T=()=>p.evaluate(()=>document.querySelector('#l3d-info').textContent);
 const shot=n=>p.screenshot({path:path.resolve(__dirname,n)});
 const clickPart=async id=>{const pt=await p.evaluate(id=>{const be=lab.viewer.backend;for(let y=5;y<be.H;y+=4)for(let x=5;x<be.W;x+=4)if(be.pick(x,y)===id)return [x,y];return null},id); if(!pt) return false; const bx=await p.evaluate(()=>{const r=document.querySelector('#l3d-stage canvas').getBoundingClientRect();return [r.left,r.top]}); await p.mouse.click(bx[0]+pt[0],bx[1]+pt[1]); return true};
 const level=()=>p.evaluate(()=>lab.state.path.join('>'));
 await p.waitForTimeout(300); await shot('c0.png');
 ok('starts at level 0 (computer)', await level()==='cpu_computer');
 ok('click CPU selects it',(await clickPart('cpu'))&&(await T()).includes('وحدة المعالجة المركزية'));
 ok('cpu info cites book pages',/المعالجات الدقيقة.*ص 8/.test(await T()));
 ok('drill button offered',await p.locator('#l3d-drill').count()===1);
 await p.click('#l3d-drill'); ok('entered level 1 (microprocessor)',await level()==='cpu_computer>cpu_micro');
 ok('breadcrumb shows path',(await p.locator('.l3d-crumb').allTextContents()).join('|')==='الحاسب الدقيق|المعالج الدقيق');
 await shot('c1.png');
 ok('level-1 parts clickable (alu,cu,acc)',(await clickPart('alu'))&&(await clickPart('cu'))&&(await clickPart('acc')));
 await clickPart('acc'); ok('accumulator info is from p.13',/المركم/.test(await T())&&/ص 13/.test(await T()));
 // teardown at level 1 is independent
 await p.click('[data-mode="teardown"]'); await p.evaluate(()=>{const s=document.querySelector('#l3d-speed');s.value=3;s.dispatchEvent(new Event('input'))});
 await p.click('#l3d-out'); await p.waitForTimeout(6000);
 ok('teardown level1 complete',await p.evaluate(()=>lab.teardown().apart)); await shot('c2_teardown.png');
 // go deeper into ALU
 await p.click('[data-sel="alu"]'); await p.click('#l3d-drill'); ok('entered level 2 (ALU)',await level()==='cpu_computer>cpu_micro>cpu_alu');
 ok('level 2 teardown starts assembled (independent)',await p.evaluate(()=>lab.teardown().assembled));
 ok('level 2 is a different scene',await p.evaluate(()=>lab.viewer.spec.id==='cpu_alu'));
 const okc=await clickPart('adder'); const tx=await T(); console.log('DBG',okc,tx.slice(0,80)); ok('ALU internals selectable (adder)',okc&&/الجامع التام/.test(tx));
 await p.click('#l3d-back'); ok('back returns to level 1',await level()==='cpu_computer>cpu_micro');
 ok('level 1 teardown state kept',await p.evaluate(()=>lab.teardown().apart));
 // simulation: cycle at level 1
 await p.click('[data-mode="simulate"]'); ok('cycle sim available at level 1',await p.locator('#l3d-simplay').count()===1);
 await p.click('#l3d-simstep'); ok('step 1 shows T0 + claim with page',/T0/.test(await p.locator('#l3d-simview').textContent())&&/ص 29/.test(await p.locator('#l3d-simview').textContent()));
 ok('flow drawn from pc to mar',await p.evaluate(()=>lab.viewer.backend.flows.some(f=>f.from==='pc'&&f.to==='mar')));
 for(let i=0;i<5;i++) await p.click('#l3d-simstep');
 const txt=await p.locator('#l3d-simview').textContent(); ok('final step: A=7 and PC=202',/A7/.test(txt.replace(/\s/g,''))&&/PC202/.test(txt.replace(/\s/g,'')));
 await shot('c3_sim_end.png');
 await p.click('#l3d-simreset'); ok('restart clears sim',await p.evaluate(()=>lab.state.sim===null&&lab.viewer.backend.flows.length===0));
 await p.click('#l3d-simplay'); await p.evaluate(()=>{});
 await p.waitForTimeout(500); const i0=await p.evaluate(()=>lab.state.sim.i);
 await p.evaluate(()=>{const s=document.querySelector('#l3d-simspeed');s.value=3;s.dispatchEvent(new Event('input'))});
 await p.click('#l3d-simplay'); const frozen=await p.evaluate(()=>lab.state.sim.i); await p.waitForTimeout(2800); ok('pause freezes simulation',await p.evaluate(f=>lab.state.sim.i===f,frozen));
 await p.click('#l3d-simplay'); await p.waitForTimeout(3500); ok('resume advances automatically',await p.evaluate(f=>lab.state.sim.i>f,frozen));
 // ALU sim in level 2
 await p.click('[data-sel="alu"]'); await p.click('[data-mode="explore"]'); await p.click('#l3d-drill');
 await p.click('[data-mode="simulate"]'); ok('alu sim panel at level 2',await p.locator('#l3d-aluop').count()===1);
 await p.selectOption('#l3d-aluop','sub'); await p.fill('#l3d-alua','3'); await p.fill('#l3d-alub','5'); await p.dispatchEvent('#l3d-alub','change');
 for(let i=0;i<4;i++) await p.click('#l3d-simstep');
 const a=(await p.locator('#l3d-simview').textContent()).replace(/\s/g,''); ok('3-5 => result 254, ZF0 SF1 CF1',/الناتج254/.test(a)&&/ZF0/.test(a)&&/SF1/.test(a)&&/CF1/.test(a)); await shot('c4_alu.png');
 ok('flows reach status register',await p.evaluate(()=>lab.viewer.backend.flows.some(f=>f.to==='sr')));
 // cmp does not write A
 await p.selectOption('#l3d-aluop','cmp'); await p.dispatchEvent('#l3d-aluop','change'); for(let i=0;i<4;i++) await p.click('#l3d-simstep');
 ok('cmp leaves A unchanged (A3) and no flow into accumulator',/A3/.test((await p.locator('#l3d-simview').textContent()).replace(/\s/g,''))&&!(await p.evaluate(()=>lab.viewer.backend.flows.some(f=>f.to==='acc'))));
 // AI tutor: context awareness + guided simulation
 await p.click('[data-mode="explore"]'); await clickPart('adder');
 await p.fill('#l3d-q','ما وظيفة هذا الجزء؟'); await p.click('#l3d-send'); await p.waitForTimeout(300);
 const c=await p.evaluate(()=>window.calls[0]);
 ok('tutor context has level, selected component and verified facts',c.ctx.level.id==='cpu_alu'&&c.ctx.selected.id==='adder'&&c.ctx.selected.verifiedFacts.length>0&&c.ctx.selected.verifiedFacts[0].source.includes('ص'));
 ok('tutor context lists sims and student level',c.ctx.availableSimulations.length===2&&c.ctx.studentLevel==='mid');
 ok('prompt forbids outside facts and mentions conceptual model',/لا تستعمل أي معلومة تقنية من خارج/.test(c.prompt)&&/مخطط كتلي تعليمي/.test(c.prompt));
 await p.selectOption('#l3d-stu','beginner'); await p.click('[data-ask^="أرني"]'); await p.waitForTimeout(500);
 ok('AI-guided: tutor tool started a real simulation',await p.evaluate(()=>!!lab.state.sim&&lab.state.mode==='simulate'));
 ok('context after sim reports the active step',await p.evaluate(()=>window.calls[1].ctx.studentLevel==='beginner'&&lab.context().simulation&&lab.context().simulation.id==='cycle'&&lab.context().simulation.step===1&&lab.context().level.id==='cpu_micro'));
 ok('no page errors',errs.length===0); if(errs.length)console.log(errs);
 const f=Object.entries(res).filter(([,v])=>!v).map(([k])=>k); console.log(f.length?'FAILED: '+f.join('; '):'ALL PASS '+Object.keys(res).length); await b.close();})();
