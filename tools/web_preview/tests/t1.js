const {open}=require('./tlib');
(async()=>{const {b,p,logs,swipe}=await open('system_unit');
 const sy=()=>p.evaluate(()=>Math.round(scrollY)), rect=(q)=>p.evaluate((q)=>{const r=document.querySelector(q).getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),t:Math.round(r.top),h:Math.round(r.height)}},q);
 await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(200);
 // v12+: the component list is opened with its button (it is no longer always on the page)
 if(!(await p.$('.l3d-card')))await p.click('#l3d-libbtn'),await p.waitForTimeout(500);
 // (5) drag outside the lab box: on the component-list cards (vertical swipe up) -> page must scroll
 let r=await rect('.l3d-card'); let s0=await sy(); await swipe(r.x,r.y+10,r.x,r.y-120); let s1=await sy(); console.log('TEST5a vertical swipe on component list: scrollY',s0,'->',s1,'scrolled:',s1>s0);
 // swipe on tabs row downwards (scroll up)
 r=await rect('#l3d-tabs'); s0=await sy(); await swipe(r.x,Math.min(760,r.y),r.x,Math.min(760,r.y)+150); s1=await sy(); console.log('TEST5b swipe on tabs row (page scroll up): scrollY',s0,'->',s1,'scrolled:',s1<s0||s0===0);
 // (4) drag inside the box -> page does not move
 await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'center'})); await p.waitForTimeout(300);
 r=await rect('#l3d-stage'); s0=await sy(); const a0=await p.evaluate(()=>live.viewer.sph.az); await swipe(r.x-50,r.y,r.x+60,r.y+60); await swipe(r.x,r.y-80,r.x,r.y+90); s1=await sy(); const a1=await p.evaluate(()=>live.viewer.sph.az);
 console.log('TEST4 drag inside lab box: scrollY',s0,'->',s1,'unchanged:',s0===s1,'| camera az',a0.toFixed(2),'->',a1.toFixed(2),'rotated:',Math.abs(a1-a0)>0.1);
 // pinch zoom inside box (two touches)
 const cdp=await p.context().newCDPSession(p); const r0=await p.evaluate(()=>live.viewer.sph.r);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x-30,y:r.y,id:1},{x:r.x+30,y:r.y,id:2}]});
 for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:r.x-30-i*8,y:r.y,id:1},{x:r.x+30+i*8,y:r.y,id:2}]});await p.waitForTimeout(16)}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); const r1=await p.evaluate(()=>live.viewer.sph.r); const s2=await sy();
 console.log('pinch zoom: radius',r0.toFixed(1),'->',r1.toFixed(1),'zoomed in:',r1<r0,'| page scrollY unchanged:',s2===s1);
 // tap selects a part (real raycast)
 console.log(logs.join('\n')||'no errors'); await b.close();})();
