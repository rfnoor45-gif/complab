const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.__prompts=[];window.claude={use:async(n)=>{if(n!=='sample')return null;return async(msgs,o)=>{window.__prompts.push((Array.isArray(msgs)?msgs.map(m=>m.content).join('\n'):msgs));await new Promise(r=>setTimeout(r,200));return {text:'جواب تجريبي عن المكوّن.'}}}}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(600);
 const open=async(id)=>{await p.evaluate((id)=>{const m=M3.models.find(x=>x.id===id);prog.stage=stageOfSlug(m.book_slug);prog.me={fullName:'محمد علي',username:'mohammed1'};save();enterApp();go({v:'m3d',id})},id);
  for(let i=0;i<45;i++){await p.waitForTimeout(800);if(await p.evaluate(()=>typeof live!=='undefined'&&live&&live.viewer&&live.viewer.ready))break}};
 const rect=s=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,hidden:e.hidden||getComputedStyle(e).display==='none'}},s);
 await open('system_unit');
 await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));await p.waitForTimeout(400);
 // 1. only two buttons inside the lab box
 const btns=await p.$$eval('#l3d-stage button',e=>e.filter(x=>x.offsetParent!==null).map(x=>x.id));
 ok('lab box has exactly 3 buttons: teardown + restore + fullscreen (top-left)',btns.length===3&&btns.includes('l3d-td-out')&&btns.includes('l3d-td-in')&&btns.includes('l3d-fs'),btns.join(','));
 ok('no fab / trash / light / info / reset / free inside lab',await p.evaluate(()=>!document.querySelector('.l3d-fab,.l3d-trash,#l3d-light,#l3d-reset,#l3d-resetall,#l3d-free,.l3d-restore')&&(!document.querySelector('#l3d-info')||(document.querySelector('#l3d-info').hidden&&document.querySelector('#l3d-info').tagName!=='BUTTON'))));
 ok('no text inside the lab box besides the part tag',await p.evaluate(()=>{const s=document.querySelector('#l3d-stage');return !s.querySelector('.l3d-cap,.l3d-banner,.l3d-ai')}));
 // 2. assistant button beside explain, below the lab
 const st=await rect('#l3d-stage'),ex=await rect('#l3d-explainbtn'),ai=await rect('#l3d-aibtn');
 ok('«اسأل المساعد» + «التعريف والشرح» below the lab box',ex&&ai&&ex.y>=st.y+st.h-1&&ai.y>=st.y+st.h-1,JSON.stringify([ex&&ex.y,ai&&ai.y,st.y+st.h]));
 ok('the two buttons are side by side',Math.abs(ex.y-ai.y)<4&&Math.abs(ex.x-ai.x)>60);
 ok('assistant button text',await p.evaluate(()=>/اسأل المساعد/.test(document.querySelector('#l3d-aibtn').textContent)&&/التعريف والشرح/.test(document.querySelector('#l3d-explainbtn').textContent)));
 // 3. gestures inside the stage: drag rotates, page doesn't scroll
 const cdp=await ctx.newCDPSession(p);
 const swipe=async(x0,y0,x1,y1)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x0,y:y0}]});for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10}]});await p.waitForTimeout(16)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(250)};
 const a0=await p.evaluate(()=>live.viewer.sph.az),s0=await p.evaluate(()=>scrollY);await swipe(st.x+st.w/2-60,st.y+st.h/2,st.x+st.w/2+70,st.y+st.h/2+30);
 ok('touch drag rotates the model, page stays',Math.abs((await p.evaluate(()=>live.viewer.sph.az))-a0)>0.1&&(await p.evaluate(()=>scrollY))===s0);
 // 4. explain without selection = general explanation with part chips
 await p.click('#l3d-explainbtn');await p.waitForTimeout(300);
 ok('explain with nothing selected opens a general explanation',await p.evaluate(()=>{const e=document.querySelector('#l3d-explain');return !e.hidden&&e.querySelectorAll('[data-pickpart]').length>3}));
 await p.click('[data-pickpart="mb"]');await p.waitForTimeout(500);
 ok('picking a part from the explanation selects it',await p.evaluate(()=>live.state.selected==='mb'));
 // 5. teardown of the selected component (motherboard has an inner level)
 await p.click('#l3d-td-out');
 for(let i=0;i<30;i++){await p.waitForTimeout(400);if(await p.evaluate(()=>live.state.path.slice(-1)[0]==='su_mb'&&!live.teardown().assembled))break}
 const tdState=await p.evaluate(()=>({lvl:live.state.path.slice(-1)[0],assembled:live.teardown().assembled,n:live.teardown().order.length}));
 ok('teardown opens the selected component and separates its parts',tdState.lvl==='su_mb'&&!tdState.assembled&&tdState.n>5,JSON.stringify(tdState));
 // 6. assistant opens OUTSIDE the lab, state kept
 await p.evaluate(()=>{const c=live.context();live.select(c.componentsAtThisLevel[2].id)});await p.waitForTimeout(400);
 const selBefore=await p.evaluate(()=>live.state.selected),azBefore=await p.evaluate(()=>live.viewer.sph.az);
 await p.click('#l3d-aibtn');await p.waitForTimeout(700);
 const pan=await rect('#l3d-aipanel'),st2=await rect('#l3d-stage');
 ok('assistant panel opens outside the lab box',pan&&!pan.hidden&&(pan.y>=st2.y+st2.h-1),JSON.stringify([pan&&pan.y,st2.y+st2.h]));
 ok('chat shows the selected component',await p.evaluate(()=>{const sel=live.context().selected;return !!sel&&document.querySelector('#l3d-aipanel').textContent.includes(sel.ar)}));
 await p.waitForTimeout(1500);
 const tx=await p.evaluate(()=>{const i=document.querySelector('#l3d-aipanel textarea,#l3d-aipanel input[type=text]');return !!i});ok('chat input present',tx);
 await p.evaluate(()=>{const i=document.querySelector('#l3d-aipanel textarea,#l3d-aipanel input[type=text]');i.value='ما وظيفة هذا الجزء؟';i.dispatchEvent(new Event('input',{bubbles:true}))});
 await p.evaluate(()=>{const f=document.querySelector('#l3d-aipanel .cu-send,#l3d-aipanel [type=submit],#l3d-aipanel button[aria-label*=إرسال]');f&&f.click()});await p.waitForTimeout(1800);
 const selName=await p.evaluate(()=>live.context().selected.ar);
 ok('the assistant request carries the selected component',await p.evaluate(n=>window.__prompts.some(t=>t.includes(n)),selName),selName);
 await p.click('#l3d-aibtn');await p.waitForTimeout(400);
 ok('closing the assistant keeps selection, camera and teardown state',await p.evaluate(()=>document.querySelector('#l3d-aipanel').hidden)&&(await p.evaluate(()=>live.state.selected))===selBefore&&Math.abs((await p.evaluate(()=>live.viewer.sph.az))-azBefore)<1e-6&&!(await p.evaluate(()=>live.teardown().assembled)));
 await p.click('#l3d-aibtn');await p.waitForTimeout(500);
 ok('re-opening the assistant keeps the conversation',await p.evaluate(()=>document.querySelector('#l3d-aipanel').textContent.includes('جواب تجريبي')));
 await p.click('#l3d-aibtn');await p.waitForTimeout(300);
 // 7. restore
 await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));await p.click('#l3d-td-in');
 for(let i=0;i<30;i++){await p.waitForTimeout(400);if(await p.evaluate(()=>live.state.path.slice(-1)[0]==='system_unit'))break}
 await p.waitForFunction(()=>live.teardown().assembled,null,{timeout:150000,polling:500}).catch(()=>{});await p.waitForTimeout(600);
 const rs=await p.evaluate(()=>({lvl:live.state.path.slice(-1)[0],assembled:live.teardown().assembled,sel:live.state.selected}));
 ok('restore reassembles and returns to the original component level',rs.lvl==='system_unit'&&rs.assembled,JSON.stringify(rs));
 ok('restore keeps the original component selected',rs.sel==='mb');
 // 8. leaf teardown/restore on a level
 await p.evaluate(()=>live.select(null));await p.click('#l3d-td-out');await p.waitForTimeout(3500);
 ok('teardown with nothing selected separates the level',!(await p.evaluate(()=>live.teardown().assembled)));
 await p.click('#l3d-td-in');for(let i=0;i<80;i++){await p.waitForTimeout(500);if(await p.evaluate(()=>live.teardown().assembled))break}
 ok('restore after leaf teardown assembles again',await p.evaluate(()=>live.teardown().assembled));
 await p.screenshot({path:'tests/w1_lab.png'});
 console.log(R.join('\n'));console.log(logs.filter(l=>!/ERR_FAILED/.test(l)).join('\n')||'no page errors');await b.close();
})();
