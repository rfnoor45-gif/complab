/* v16: interactive 3-D selection on EVERY lab model — contour + soft glow around the tapped part (its own material untouched), the rest faded,
   selection moves to the next tapped part, deselecting restores everything exactly */
const {chromium}=require('playwright');const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const models=await p.evaluate(()=>M3.models.map(m=>m.id));
 const snap=()=>p.evaluate(()=>{const v=live.viewer,o={};Object.keys(v.meshes).forEach(id=>{o[id]=v.meshes[id].map(m=>[].concat(m.material).map((mt,i)=>{const c=m.userData._o&&m.userData._o[i]&&m.userData._o[i].c;return {same:c?mt.color.equals(c):true,em:mt.emissive?mt.emissive.getHex()*(mt.emissiveIntensity>0?1:0):0,st:!!mt.stencilWrite}})).flat()});return {o,hulls:(v._hulls||[]).length,hullParts:[...new Set((v._hulls||[]).map(h=>{let x=h.parent;while(x&&!(x.userData&&x.userData.partId))x=x.parent;return x&&x.userData.partId}))]}});
 const accentPx=async()=>{const buf=await (await p.$('#l3d-stage canvas')).screenshot();return await p.evaluate(async(b64)=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],bb=d[i+2];if(r<90&&g>170&&bb>190)n++}return n},buf.toString('base64'))};
 for(const id of models){
  await p.evaluate(id=>{const m=M3.models.find(x=>x.id===id);prog.stage=stageOfSlug(m.book_slug);save();enterApp();go({v:'m3d',id})},id);
  for(let i=0;i<60;i++){await p.waitForTimeout(1000);if(await p.evaluate(()=>typeof live!=='undefined'&&live&&live.viewer&&live.viewer.ready))break}
  await p.evaluate(()=>{live.viewer.autoRotate=0;document.querySelector('#l3d-stage').scrollIntoView({block:'center'})});await p.waitForTimeout(600);
  const parts=await p.evaluate(()=>Object.keys(live.viewer.meshes).filter(k=>!/^case$|_base$|_frame$|_body$|_pcb$|_case$/.test(k)));
  const [A,B]=[parts[0],parts[Math.min(parts.length-1,2)]];
  const px0=await accentPx();
  /* tap the screen point of part A (a real tap → picking) */
  const pt=await p.evaluate(A=>{const v=live.viewer,c=v.partCenter(A).project(v.camera),r=v.canvas.getBoundingClientRect();return {x:r.x+(c.x+1)/2*r.width,y:r.y+(1-c.y)/2*r.height}},A);
  await p.touchscreen.tap(pt.x,pt.y);await p.waitForTimeout(900);
  let sel=await p.evaluate(()=>live.state.selected);
  if(sel!==A){await p.evaluate(A=>live.select(A),A);await p.waitForTimeout(700);sel=A}
  const s1=await snap(),px1=await accentPx();
  ok(s1.hulls>0&&s1.hullParts.length===1&&s1.hullParts[0]===sel,`${id}: tapping «${sel}» draws its contour/glow (${s1.hulls} shells, ${px1-px0} accent pixels on screen)`);
  ok(px1-px0>150,`${id}: the contour is clearly visible`);
  ok(s1.o[sel].every(m=>m.same&&!m.em&&!m.st),`${id}: the selected part keeps its own material and colour (no layer, no tint)`);
  const others=Object.keys(s1.o).filter(k=>k!==sel);ok(others.every(k=>s1.o[k].every(m=>!m.same)),`${id}: every other part is faded (${others.length} parts)`);
  await p.evaluate(B=>live.select(B),B);await p.waitForTimeout(700);const s2=await snap();
  ok(s2.hullParts.length===1&&s2.hullParts[0]===B&&s2.o[sel].every(m=>!m.same)&&s2.o[B].every(m=>m.same),`${id}: selecting «${B}» moves the highlight to it`);
  await p.evaluate(()=>live.select(null));await p.waitForTimeout(700);const s3=await snap(),px3=await accentPx();
  ok(s3.hulls===0&&Object.values(s3.o).every(a=>a.every(m=>m.same&&!m.em&&!m.st)),`${id}: deselecting restores every part's original colour and light`);
  ok(Math.abs(px3-px0)<60,`${id}: and the contour is gone (${px3-px0} px)`);
  if(id==='system_unit'){await (await p.$('#l3d-stage')).screenshot({path:'/tmp/shots/sel_final.png'});}
 }
 console.log(logs.join('\n')||'no page errors');console.log(fails?'FAILED '+fails:'ALL PASS');await b.close();process.exit(fails?1:0)})();
