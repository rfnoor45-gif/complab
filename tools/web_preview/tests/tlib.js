const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
exports.open=async function(id,level){
  const b=await chromium.launch({args}); const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
  await ctx.addInitScript(()=>{window.claude={use:async()=>null}}); const p=await ctx.newPage(); const logs=[]; p.on('pageerror',e=>logs.push('ERR '+e.message)); p.on('console',m=>{if(m.type()==='error')logs.push('console.error:'+m.text().slice(0,200))});
  await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort()); await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(600);
  await p.evaluate(([id,level])=>{const m=M3.models.find(x=>x.id===id);prog.stage=stageOfSlug(m.book_slug);save();enterApp();go({v:'m3d',id,level})},[id,level]);
  for(let i=0;i<40;i++){await p.waitForTimeout(1000);if(await p.evaluate(()=>typeof live!=='undefined'&&live&&live.viewer&&live.viewer.ready))break;}
  const cdp=await ctx.newCDPSession(p);
  const swipe=async(x0,y0,x1,y1,steps=12)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x0,y:y0}]});for(let i=1;i<=steps;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x0+(x1-x0)*i/steps,y:y0+(y1-y0)*i/steps}]});await p.waitForTimeout(16)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300)};
  return {b,p,logs,swipe,cdp};
};
