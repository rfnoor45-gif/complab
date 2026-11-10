const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
await ctx.addInitScript(()=>{window.claude={use:async(n)=>n==='sample'?async(m,o)=>({text:'**وحدة الحساب والمنطق (ALU)** هي الجزء الذي ينفّذ العمليات الحسابية والمنطقية.\n\n- الجمع والطرح\n- المقارنة\n\nيعني ببساطة: هي «آلة الحاسبة» داخل المعالج.'}):null}});
const p=await ctx.newPage();await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(600);
await p.evaluate(()=>{const m=M3.models.find(x=>x.id==='cpu_lab');prog.stage=stageOfSlug(m.book_slug);prog.me={fullName:'زينب حسن'};save();enterApp();go({v:'m3d',id:'cpu_lab'})});
for(let i=0;i<40;i++){await p.waitForTimeout(800);if(await p.evaluate(()=>live&&live.viewer&&live.viewer.ready))break}
await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));await p.waitForTimeout(500);await p.screenshot({path:'tests/v1_lab.png'});
await p.evaluate(()=>document.querySelector('#l3d-fab').click());await p.waitForTimeout(300);
await p.evaluate(()=>{});
const r=await p.evaluate(()=>{const e=document.querySelector('#l3d-fab').getBoundingClientRect();return [e.x,e.y]});
await p.evaluate(()=>live.api&&0);
await p.evaluate(()=>{const e=document.querySelector('#l3d-fab');e.dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,bubbles:true,clientX:60,clientY:200}));e.dispatchEvent(new PointerEvent('pointerup',{pointerId:1,bubbles:true,clientX:60,clientY:200}))});await p.waitForTimeout(500);
await p.fill('.cu-form textarea','ما هي وحدة ALU؟');await p.click('.cu-send');await p.waitForTimeout(2200);await p.screenshot({path:'tests/v1_chat.png'});await b.close()})();
