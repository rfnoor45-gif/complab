const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.__prompts=[];window.claude={use:async(n)=>{if(n!=='sample')return null;const f=async(msgs,o)=>{window.__prompts.push(msgs.map(m=>m.content).join('\n'));await new Promise(r=>setTimeout(r,500));const t='هذا رد تجريبي عن المكوّن.\n\n- نقطة أولى\n- نقطة ثانية\n\n```python\nprint(1)\n```';if(o&&o.onText)o.onText({text:t.slice(0,20)});return {text:t}};return f}}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(600);
 const openLab=async()=>{await p.evaluate(()=>{const m=M3.models.find(x=>x.id==='cpu_lab');prog.stage=stageOfSlug(m.book_slug);prog.me={fullName:'محمد علي',username:'mohammed1'};save();enterApp();go({v:'m3d',id:'cpu_lab'})});
  for(let i=0;i<40;i++){await p.waitForTimeout(800);if(await p.evaluate(()=>typeof live!=='undefined'&&live&&live.viewer&&live.viewer.ready))break}};
 await openLab();
 const rect=async s=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,hidden:e.hidden||getComputedStyle(e).display==='none'}},s);
 const cdp=await ctx.newCDPSession(p);
 const touch=async(pts)=>{for(const [t,x,y,w] of pts){await cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:t==='touchEnd'?[]:[{x,y}]});if(w)await p.waitForTimeout(w)}};
 await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));await p.waitForTimeout(300);
 let f=await rect('#l3d-fab'),t=await rect('.l3d-tools'),st=await rect('#l3d-stage');
 ok('fab visible inside stage',f&&!f.hidden&&f.x>=st.x&&f.x+f.w<=st.x+st.w+1&&f.y>=st.y,JSON.stringify(f));
 const inter=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 ok('fab does not overlap tool buttons',!inter(f,t));
 ok('text only below the box (no caption inside stage)',await p.evaluate(()=>{const s=document.querySelector('#l3d-stage');return !s.querySelector('.l3d-cap,.l3d-banner,.l3d-ai')}));
 // pick a part
 await p.evaluate(()=>{const c=live.context();live.select(c.componentsAtThisLevel[0].id)});await p.waitForTimeout(500);
 // tap fab
 await p.waitForTimeout(900);await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));await p.waitForTimeout(400);f=await rect('#l3d-fab');st=await rect('#l3d-stage');
 await touch([['touchStart',f.x+f.w/2,f.y+f.h/2,60],['touchEnd']]);await p.waitForTimeout(500);
 let pop=await rect('#l3d-fabpop');ok('tap opens popup',pop&&!pop.hidden,JSON.stringify(pop));
 ok('fab hidden while popup open',(await rect('#l3d-fab')).hidden);
 ok('greeting uses student name',(await p.textContent('.cu-empty h4')).includes('محمد'),await p.textContent('.cu-empty h4'));
 ok('context chip shows selected component',(await p.textContent('.cu-ctx')).length>10,(await p.textContent('.cu-ctx')));
 // send
 await p.fill('.cu-form textarea','كيف يعمل؟');await p.click('.cu-send');await p.waitForTimeout(300);
 ok('typing indicator shown',await p.evaluate(()=>!!document.querySelector('.cu-row.typing')));
 await p.waitForTimeout(1500);
 const nb=await p.evaluate(()=>({me:document.querySelectorAll('.cu-row.me').length,ai:document.querySelectorAll('.cu-row.ai:not(.typing)').length,li:document.querySelectorAll('.cu-row.ai li').length,code:document.querySelectorAll('.cu-code').length,typing:document.querySelectorAll('.cu-row.typing').length}));
 ok('bubbles: user + assistant, list + code rendered',nb.me===1&&nb.ai===1&&nb.li===2&&nb.code===1&&nb.typing===0,JSON.stringify(nb));
 const pr=await p.evaluate(()=>window.__prompts[0]);
 ok('prompt carries selected component + student name',/محمد/.test(pr)&&/المعالج|وحدة|ALU|المسجل|السيطرة|ناقل|ذاكرة|CPU|Cache|مسجّل/.test(pr),pr.slice(0,0));
 // follow up uses history
 await p.fill('.cu-form textarea','وما الفرق بينه وبين السابق؟');await p.click('.cu-send');await p.waitForTimeout(1800);
 const pr2=await p.evaluate(()=>window.__prompts[1]);ok('follow-up prompt contains previous turn',/كيف يعمل/.test(pr2),'');
 ok('name not repeated instruction on 2nd answer',!/استخدم اسمه مرة واحدة/.test(pr2));
 // close via header avatar
 await p.click('.cu-avw');await p.waitForTimeout(300);ok('close via avatar -> popup hidden + fab back',(await rect('#l3d-fabpop')).hidden&&!(await rect('#l3d-fab')).hidden);
 f=await rect('#l3d-fab');await touch([['touchStart',f.x+f.w/2,f.y+f.h/2,60],['touchEnd']]);await p.waitForTimeout(400);
 ok('reopen shows previous messages (context kept)',(await p.evaluate(()=>document.querySelectorAll('.cu-row.me').length))===2);
 await p.click('.cu-ib[data-a=close]');await p.waitForTimeout(300);ok('close via X',(await rect('#l3d-fabpop')).hidden&&!(await rect('#l3d-fab')).hidden);
 // drag
 f=await rect('#l3d-fab');const az0=await p.evaluate(()=>live.viewer.sph?live.viewer.sph.az:0);
 const cx=f.x+f.w/2,cy=f.y+f.h/2,tx=st.x+st.w/2-20,ty=st.y+st.h/2;
 await touch([['touchStart',cx,cy,30],...Array.from({length:10},(_,i)=>['touchMove',cx+(tx-cx)*(i+1)/10,cy+(ty-cy)*(i+1)/10,20]),['touchEnd']]);await p.waitForTimeout(300);
 let f2=await rect('#l3d-fab');ok('drag moved avatar',Math.abs(f2.x-f.x)>40&&Math.abs(f2.y-f.y)>40,JSON.stringify([f.x|0,f.y|0,f2.x|0,f2.y|0]));
 ok('drag did not open popup',(await rect('#l3d-fabpop')).hidden);
 ok('drag did not rotate model',Math.abs((await p.evaluate(()=>live.viewer.sph?live.viewer.sph.az:0))-az0)<0.001);
 // model rotate by dragging elsewhere still works
 const azA=await p.evaluate(()=>live.viewer.sph.az);await touch([['touchStart',st.x+60,st.y+st.h-60,30],...Array.from({length:8},(_,i)=>['touchMove',st.x+60+i*18,st.y+st.h-60,16]),['touchEnd']]);
 ok('model still rotates by dragging outside the avatar',Math.abs((await p.evaluate(()=>live.viewer.sph.az))-azA)>0.05);
 // tap again at new position
 f2=await rect('#l3d-fab');await touch([['touchStart',f2.x+f2.w/2,f2.y+f2.h/2,60],['touchEnd']]);await p.waitForTimeout(400);ok('still tappable after move',!(await rect('#l3d-fabpop')).hidden);
 await p.click('.cu-ib[data-a=close]');await p.waitForTimeout(300);
 // long press -> trash
 f2=await rect('#l3d-fab');await touch([['touchStart',f2.x+f2.w/2,f2.y+f2.h/2,700]]);
 let tr=await rect('#l3d-trash');ok('long-press shows trash zone',tr&&!tr.hidden,JSON.stringify(tr));
 const trc={x:tr.x+tr.w/2,y:tr.y+tr.h/2};
 await touch([...Array.from({length:8},(_,i)=>['touchMove',f2.x+f2.w/2+(trc.x-f2.x-f2.w/2)*(i+1)/8,f2.y+f2.h/2+(trc.y-f2.y-f2.h/2)*(i+1)/8,25]),['touchEnd']]);await p.waitForTimeout(400);
 ok('drop on trash hides avatar + trash gone',(await rect('#l3d-fab')).hidden&&(await rect('#l3d-trash')).hidden);
 ok('restore chip visible',!(await rect('#l3d-restore')).hidden);
 // hidden state persists after reload
 await p.reload();await p.waitForTimeout(600);await openLab();
 ok('hidden state persists across reload',(await rect('#l3d-fab')).hidden&&!(await rect('#l3d-restore')).hidden);
 // restore via component panel
 await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));
 await p.evaluate(()=>{const c=live.context();live.select(c.componentsAtThisLevel[1].id)});await p.waitForTimeout(500);
 const lab=await p.textContent('#l3d-aibtn').catch(()=>'' );const ttl=await p.getAttribute('#l3d-aibtn','aria-label');ok('component panel has «اسأل المساعد»',/اسأل المساعد/.test(lab+ttl),lab+'|'+ttl);
 await p.evaluate(()=>document.querySelector('#l3d-aibtn').click());await p.waitForTimeout(1800);
 ok('restored + opened + auto question sent about the selected part',!(await rect('#l3d-fabpop')).hidden&&(await p.evaluate(()=>document.querySelectorAll('.cu-row.me').length))>=1);
 // conversation from before the reload is still the same one
 const msgs=await p.evaluate(()=>document.querySelectorAll('.cu-row.me').length);ok('previous conversation continued after reload (>=3 user msgs)',msgs>=3,'me='+msgs);
 // history drawer
 await p.click('.cu-ib[data-a=hist]');await p.waitForTimeout(300);
 ok('history drawer lists conversation',await p.evaluate(()=>document.querySelectorAll('.cu-hi').length)>=1);
 await p.click('.cu-del');await p.waitForTimeout(200);ok('delete asks for confirmation',await p.evaluate(()=>!!document.querySelector('.cu-conf')));
 await p.click('.cu-no');await p.waitForTimeout(200);ok('cancel keeps it',await p.evaluate(()=>document.querySelectorAll('.cu-hi').length)>=1);
 await p.click('.cu-del');await p.click('.cu-del2');await p.waitForTimeout(300);ok('confirmed delete removes it',await p.evaluate(()=>document.querySelectorAll('.cu-hi').length)===0);
 // isolation: other student
 await p.evaluate(()=>{prog.uid='someone-else';save()});
 ok('another student sees none of those chats',(await p.evaluate(async()=>(await chatStore().list('lab')).length))===0);
 await p.screenshot({path:'tests/v1_pop.png'});
 console.log(R.join('\n'));console.log(logs.join('\n')||'no page errors');await b.close();
})().catch(e=>{console.log(R.join('\n'));console.log('FATAL',e.message);process.exit(1)});
