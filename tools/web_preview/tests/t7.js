const {open}=require('./tlib');
const J=require(require('path').resolve(__dirname,'../../../mobile/assets/content/models3d.json'));
let bad=0;
(async()=>{
 for(const m of J.models){
  const {b,p,logs}=await open(m.id);
  for(const lid of Object.keys(m.levels)){
   const lv=m.levels[lid];
   const r=await p.evaluate(async(lid)=>{
     live.goToLevel(lid); await new Promise(r=>setTimeout(r,2500));
     for(let i=0;i<30&&!live.viewer.ready;i++)await new Promise(r=>setTimeout(r,500));
     live.setMode('teardown'); const v=live.viewer, t=live.teardown(); t.setSpeed(3);
     const T=window.THREE||null;
     const cen=()=>{const o={};for(const id of t.order){const ms=v.meshes[id]||[];if(!ms.length){o[id]=null;continue}let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];ms.forEach(me=>{me.updateWorldMatrix(true,false);const bb=new (me.geometry.boundingBox.constructor)().copy(me.geometry.boundingBox||(me.geometry.computeBoundingBox(),me.geometry.boundingBox)).applyMatrix4(me.matrixWorld);[bb.min,bb.max].forEach(q=>{[q.x,q.y,q.z].forEach((c,k)=>{mn[k]=Math.min(mn[k],c);mx[k]=Math.max(mx[k],c)})})});o[id]=mn.map((c,k)=>(c+mx[k])/2)}return o};
     const a0=cen(); document.querySelector('#l3d-out').click();
     for(let i=0;i<120&&!t.apart;i++)await new Promise(r=>setTimeout(r,500));
     await new Promise(r=>setTimeout(r,300));
     const a1=cen(); const apart=t.apart;
     let moved=0,nomesh=[],nan=0,maxd=0; const d=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2]);
     for(const id of t.order){ if(!a0[id]){nomesh.push(id);continue} if(a1[id].some(Number.isNaN))nan++; const dd=d(a0[id],a1[id]); maxd=Math.max(maxd,dd); if(dd>1e-3)moved++; }
     // select every part while apart
     let selOK=0,selBad=[]; for(const id of t.order){ live.select(id); await new Promise(r=>setTimeout(r,60)); if(live.state.selected===id||(live.state.selected&&live.state.selected.id===id))selOK++; else selBad.push(id); }
     live.select(null);
     document.querySelector('#l3d-in').click();
     for(let i=0;i<120&&!t.assembled;i++)await new Promise(r=>setTimeout(r,500));
     await new Promise(r=>setTimeout(r,300));
     const a2=cen(); let back=0; for(const id of t.order){ if(a0[id]&&a2[id]&&d(a0[id],a2[id])<1e-2)back++; }
     const movers=t.parts.filter(q=>q.explode&&q.explode.some(x=>Math.abs(x)>1e-6)).length; /* the base of a part (explode 0,0,0) stays in place by design */
     return {n:t.order.length,movers,apart,moved,nomesh,nan,maxd:+maxd.toFixed(2),selOK,selBad,back,assembled:t.assembled};
   },lid);
   const ok=r.apart&&r.assembled&&r.nan===0&&r.nomesh.length===0&&r.selOK===r.n&&r.back===r.n&&r.moved>=r.movers&&r.movers>=r.n-1; /* every part designed to move does move; at most one fixed base */
   if(!ok)bad++;
   console.log(ok?'OK ':'BAD',m.id,lid,lv.kind||'',JSON.stringify(r));
   if(m.id==='system_unit'&&lid==='system_unit'){ await p.evaluate(()=>{live.setMode('teardown');document.querySelector('#l3d-out').click();live.teardown().setSpeed(3)}); await p.waitForTimeout(16000); await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'})); await p.waitForTimeout(500); await (await p.$('#l3d-stage')).screenshot({path:'t7_su_apart.png'}); await p.evaluate(()=>document.querySelector('#l3d-in').click()); await p.waitForTimeout(14000);}
  }
  console.log(logs.filter(l=>!/ERR_FAILED/.test(l)).join('\n')||'  (no page errors)'); await b.close();
 }
 console.log('BAD levels:',bad);
})();
