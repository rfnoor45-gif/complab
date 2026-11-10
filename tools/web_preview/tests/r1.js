/* v11 item 5: lab labels — none over parts in normal mode; selected-part name bar at the top of the box; simulation-only paths/bits/arrows/highlights; definition outside the box */
const { chromium } = require('playwright');
const J=require(require('path').resolve(__dirname,'../../../mobile/assets/content/models3d.json'));
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(600);
 const open=async(id)=>{await p.evaluate((id)=>{const m=M3.models.find(x=>x.id===id);prog.stage=stageOfSlug(m.book_slug);save();enterApp();go({v:'m3d',id})},id);
  for(let i=0;i<45;i++){await p.waitForTimeout(700);if(await p.evaluate(()=>typeof live!=='undefined'&&live&&live.viewer&&live.viewer.ready))break}};
 const sprites=()=>p.evaluate(()=>{let n=0,names=[];live.viewer.world.traverse(o=>{if(o.isSprite){n++}});let sg=0;live.viewer.simGroup&&live.viewer.simGroup.traverse(o=>{if(o.isSprite)sg++});return {all:n,sim:sg}});
 const rect=s=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,r:r.right,b:r.bottom,hidden:e.hidden||getComputedStyle(e).display==='none'}},s);
 // ---- 8. no persistent labels, any level of any model (schematic «boxes» levels used to label every block)
 let lvls=0,labelled=[];
 for(const m of J.models){await open(m.id);
  for(const lid of Object.keys(m.levels)){await p.evaluate(async(lid)=>{live.goToLevel(lid);await new Promise(r=>setTimeout(r,1800));for(let i=0;i<30&&!live.viewer.ready;i++)await new Promise(r=>setTimeout(r,400))},lid);
   const s=await sprites();lvls++;if(s.all-s.sim>0)labelled.push(m.id+'/'+lid+':'+(s.all-s.sim));
   const tagHidden=(await rect('#l3d-tag')).hidden;if(!tagHidden)labelled.push(m.id+'/'+lid+': tag visible with no selection')}}
 ok(`no label sprites over the parts in normal mode (${lvls} levels of ${J.models.length} models) and no name bar without a selection`,labelled.length===0,labelled.join(' ; '));
 // ---- selected-part bar
 await open('system_unit');await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));await p.waitForTimeout(400);
 const parts=await p.evaluate(()=>{const lv=M3.models.find(m=>m.id==='system_unit').levels[live.state.path.slice(-1)[0]];return lv.parts.map(x=>({id:x.id,ar:x.ar}))});
 await p.evaluate(id=>live.select(id),parts[0].id);await p.waitForTimeout(500);
 const st=await rect('#l3d-stage'),tg=await rect('#l3d-tag'),t1=await p.textContent('#l3d-tag');
 ok('tapping/selecting a part shows ONLY its name in a bar at the top of the lab box',!tg.hidden&&t1.trim()===parts[0].ar&&tg.y-st.y<20&&tg.y>=st.y,t1+' @'+Math.round(tg.y-st.y));
 const tools=await p.$$eval('.l3d-tools button',e=>e.map(x=>{const r=x.getBoundingClientRect();return {x:r.x,y:r.y,r:r.right,b:r.bottom}}));
 ok('the bar never overlaps the two tool buttons and stays inside the box',tools.every(t=>tg.r<=t.x+1||tg.x>=t.r-1||tg.b<=t.y||tg.y>=t.b)&&tg.x>=st.x&&tg.r<=st.x+st.w,JSON.stringify({tg:[tg.x,tg.r],tools:tools.map(t=>[t.x,t.r])}));
 ok('the bar does not block interaction (pointer-events:none) and is small',await p.evaluate(()=>getComputedStyle(document.querySelector('#l3d-tag')).pointerEvents==='none'&&document.querySelector('#l3d-tag').getBoundingClientRect().height<=36),String(tg.h));
 await p.evaluate(id=>live.select(id),parts[1].id);await p.waitForTimeout(400);const t2=await p.textContent('#l3d-tag');
 ok('selecting another part updates the bar',t2.trim()===parts[1].ar&&t2!==t1,t2);
 const boxText=await p.evaluate(()=>document.querySelector('#l3d-stage').innerText.replace(/\s+/g,' ').trim());
 const card=await p.evaluate(()=>{const c=document.querySelector('#l3d-info'),st=document.querySelector('#l3d-stage');if(!c||c.hidden)return null;const a=c.getBoundingClientRect(),b=st.getBoundingClientRect();return {len:c.innerText.length,h:Math.round(a.height/b.height*100),inside:a.top<b.bottom-1&&a.bottom>b.top+1,below:a.top>=b.bottom-1,name:c.innerText.includes(live.context().selected.ar)}});
 ok('v12: the selected part\'s info is a compact card BELOW and OUTSIDE the lab box, never over the model (name + short definition/function, ≤ 420 chars, ≤ 45% of the box height)',!!card&&!card.inside&&card.below&&card.len<=420&&card.h<=45&&card.name,JSON.stringify(card));
 await p.evaluate(()=>live.select(null));await p.waitForTimeout(300);ok('deselecting hides the bar',(await rect('#l3d-tag')).hidden);
 // ---- 9. definition outside/below the box, short
 await p.evaluate(id=>live.select(id),parts[0].id);await p.waitForTimeout(300);await p.click('#l3d-explainbtn');await p.waitForTimeout(500);
 const ex=await rect('#l3d-explain'),st2=await rect('#l3d-stage'),inside=await p.evaluate(()=>!!document.querySelector('#l3d-stage #l3d-explain'));
 const exTxt=await p.evaluate(()=>document.querySelector('#l3d-explain').innerText.replace(/\s+/g,' ').trim());
 ok('«التعريف والشرح» opens OUTSIDE and BELOW the lab box',!inside&&ex&&!ex.hidden&&ex.y>=st2.y+st2.h-1,JSON.stringify([Math.round(ex.y),Math.round(st2.y+st2.h)]));
 ok('it carries short useful text (a real definition, not a wall)',exTxt.length>=40&&exTxt.length<=900,exTxt.length+' chars: '+exTxt.slice(0,80));
 ok('the lab box holds only the compact info card as text while the explanation is open (≤ 520 chars in all)',await p.evaluate(()=>document.querySelector('#l3d-stage').innerText.length<=520));
 // ---- 10. simulation: paths, buses, direction, bits, highlights — only in simulation mode
 await p.evaluate(()=>live.select(null));await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));
 const before=await sprites();
 await p.click('[data-mode=simulate]');await p.waitForTimeout(1200);
 const steps=await p.evaluate(()=>{const q=live.state&&live.state.ss;return q?q.steps.length:0});
 const seen={routes:0,arrows:0,bits:new Set(),active:0,mark:0,long:[],noArrow:0,stepsWithRoutes:0};
 for(let i=0;i<Math.max(steps,9);i++){
   const r=await p.evaluate(()=>{const v=live.viewer,q=live.state.ss,st=q.steps[q.i];let arrows=0;v.simGroup.traverse(o=>{if(o.userData&&o.userData.arrow)arrows++});
     return {routes:(st.routes||[]).length,arrows,bits:(st.routes||[]).map(r=>r.bits||''),active:(v.active&&v.active.size)||0,marks:(st.marks||[]).map(m=>m.text||''),labels:(st.routes||[]).map(r=>r.label||''),sprites:(()=>{let n=0;v.simGroup.traverse(o=>{if(o.isSprite)n++});return n})(),text:st.text}});
   if(r.routes){seen.stepsWithRoutes++;seen.routes+=r.routes;seen.arrows+=r.arrows;if(r.arrows<3*r.routes)seen.noArrow++}
   await p.evaluate(()=>live.simulationStep());await p.waitForTimeout(80);
   r.bits.join('').split('').forEach(c=>seen.bits.add(c));if(r.active>0)seen.active++;
   r.marks.concat(r.labels).forEach(t=>{if(t.length>34)seen.long.push(t)});
 }
 ok(`simulation mode (${steps} stages): routes with real bit packets (0/1) are drawn`,seen.stepsWithRoutes>=3&&seen.bits.has('0')&&seen.bits.has('1'),[...seen.bits].join('')+' routes '+seen.routes);
 ok('every route has direction arrowheads',seen.arrows>=3*seen.routes&&seen.noArrow===0,seen.arrows+'/'+3*seen.routes);
 ok('participating components are highlighted in the stages that use them',seen.active>=4,seen.active+' stages');
 ok('simulation tags in the 3-D box are short (≤ 34 chars)',seen.long.length===0,seen.long.join(' | '));
 const capOut=await p.evaluate(()=>{const c=document.querySelector('#l3d-cap');return {inStage:!!document.querySelector('#l3d-stage #l3d-cap'),txt:c?c.innerText.length:0}});
 ok('the stage description is outside the box (caption below it)',!capOut.inStage&&capOut.txt>20,JSON.stringify(capOut));
 await p.click('[data-mode=explore]');await p.waitForTimeout(600);const after=await sprites();
 ok('leaving simulation mode removes every path, bit, tag and arrow',after.sim===0&&after.all===before.all&&await p.evaluate(()=>{let a=0;live.viewer.simGroup.traverse(o=>{if(o.userData&&o.userData.arrow)a++});return a===0}),JSON.stringify({before,after}));
 // other scene simulations: every stage resolves its routes (no silently missing path) — same engine as t4, spot check ram_module on the RAM level
 ok('no page errors',logs.length===0,logs.join(';'));
 await b.close();const f=R.filter(x=>x.startsWith('FAIL')).length;console.log(f?`${f} FAILED`:`all ${R.length} checks passed`);process.exit(f?1:0);
})();
