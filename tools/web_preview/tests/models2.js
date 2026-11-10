/* v15: every 3-D lab really loads its GLB (no 404), tears down + reassembles, rotates and zooms on a phone viewport; every payload in the index is served */
const {chromium}=require('playwright');const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource: net::ERR_FAILED/.test(m.text()))logs.push(m.text())});
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 /* 1) every GLB payload in the index is served and is a real glTF binary */
 const pay=await p.evaluate(async()=>{const out={};for(const n of Object.keys(Learn3D.GLIDX)){try{const r=await fetch('glb/'+n+'.b64.txt',{cache:'no-cache'});if(!r.ok){out[n]='HTTP '+r.status;continue}const t=await r.text();const s=atob(t.slice(0,8));out[n]=s.slice(0,4)==='glTF'?'ok '+Math.round(t.length*0.75/1024)+'KB':'bad magic'}catch(e){out[n]='ERR '+e.message}}return out});
 ok(Object.values(pay).every(v=>/^ok/.test(v)),'every GLB in the index is served and is glTF: '+JSON.stringify(pay));
 const models=await p.evaluate(()=>M3.models.map(m=>m.id));
 for(const id of models){
  await p.evaluate(id=>{const m=M3.models.find(x=>x.id===id);prog.stage=stageOfSlug(m.book_slug);save();enterApp();go({v:'m3d',id})},id);
  let st=null;for(let i=0;i<60;i++){await p.waitForTimeout(1000);st=await p.evaluate(()=>typeof live!=='undefined'&&live&&live.viewer?{ready:!!live.viewer.ready,failed:!!live.viewer.failed,msg:(document.querySelector('.l3d-glmsg')||{}).textContent||''}:null);if(st&&(st.ready||st.failed||/تعذّر/.test(st.msg)))break}
  ok(st&&st.ready&&!/تعذّر|404/.test(st.msg),`${id}: model loads (${st&&st.msg?st.msg:'ready'})`);
  if(!st||!st.ready)continue;
  const info=await p.evaluate(()=>{let tris=0,meshes=0;live.viewer.world.traverse(o=>{if(o.isMesh){meshes++;const g=o.geometry;tris+=(g.index?g.index.count:g.attributes.position.count)/3}});return {parts:Object.keys(live.viewer.meshes).length,meshes,tris:Math.round(tris)}});
  ok(info.parts>=3,`${id}: ${info.parts} selectable parts, ${info.meshes} meshes, ${info.tris} triangles`);
  await p.evaluate(()=>live.teardown().setSpeed(3));await p.evaluate(()=>live.select(null));
  await p.click('#l3d-td-out');await p.waitForFunction(()=>!live.teardown().busy,null,{timeout:90000,polling:300});
  ok(await p.evaluate(()=>live.teardown().apart),`${id}: «تفكيك» separates every part`);
  await p.click('#l3d-td-in');await p.waitForFunction(()=>!live.teardown().busy,null,{timeout:90000,polling:300});await p.waitForTimeout(300);
  ok(await p.evaluate(()=>live.teardown().assembled),`${id}: «إرجاع» reassembles it`);
  const c=await p.evaluate(()=>{const e=document.querySelector('#l3d-stage canvas').getBoundingClientRect();return {x:e.x+e.width/2,y:e.y+e.height/2}});
  await p.evaluate(()=>{document.querySelector('#l3d-stage').scrollIntoView({block:'center'})});await p.waitForTimeout(200);
  const c2=await p.evaluate(()=>{const e=document.querySelector('#l3d-stage canvas').getBoundingClientRect();return {x:e.x+e.width/2,y:e.y+e.height/2}});
  const cdp=await p.context().newCDPSession(p);const a0=await p.evaluate(()=>live.viewer.sph.az);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:c2.x-80,y:c2.y}]});for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:c2.x-80+i*14,y:c2.y}]});await p.waitForTimeout(16)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300);
  ok(Math.abs((await p.evaluate(()=>live.viewer.sph.az))-a0)>0.3,`${id}: swipe rotates`);
  const r0=await p.evaluate(()=>live.viewer.sph.r);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:c2.x-30,y:c2.y,id:1},{x:c2.x+30,y:c2.y,id:2}]});for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:c2.x-30-i*7,y:c2.y,id:1},{x:c2.x+30+i*7,y:c2.y,id:2}]});await p.waitForTimeout(16)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300);
  ok((await p.evaluate(()=>live.viewer.sph.r))<r0-0.05,`${id}: pinch zooms in`);
  await (await p.$('#l3d-stage')).screenshot({path:'/tmp/shots/m_'+id+'.png'});
 }
 console.log(logs.join('\n')||'no page errors');console.log(fails?'FAILED '+fails:'ALL PASS');await b.close();process.exit(fails?1:0)})();
