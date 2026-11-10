const {open}=require('./tlib');
const models=['system_unit','hdd_lab','memory_lab','motherboard_lab','cooling_lab'];
(async()=>{
 const J=require(require('path').resolve(__dirname,'../../../mobile/assets/content/models3d.json'));
 let bad=0;
 for(const id of models){
  const m=J.models.find(x=>x.id===id); const sims=(m.sims||[]).filter(s=>s.scene);
  const {b,p,logs}=await open(id);
  for(const s of sims){
   const r=await p.evaluate(async(sid)=>{
     const out=[]; live.runSimulation(sid); await new Promise(r=>setTimeout(r,400));
     const q=live.state.ss; const n=q.steps.length;
     for(let i=0;i<n;i++){ live.state.ss.auto=false; live.state.ss.paused=true; // freeze, jump
       // call via data-ssgo button
       document.querySelector('[data-ssgo="'+i+'"]').click(); await new Promise(r=>setTimeout(r,250));
       const v=live.viewer, so=v.simObj;
       const lanes=so?so.routes.map(r=>({n:r.lanes.length,fin:r.lanes.every(l=>l.sp.position.toArray().every(Number.isFinite))})):[];
       out.push({i,label:q.steps[i].label,wantR:(q.steps[i].routes||[]).length,gotR:lanes.length,fin:lanes.every(l=>l.fin),wantM:(q.steps[i].marks||[]).length,gotM:so?so.marks.length:0,cells:!!(so&&so.cells),spin:!!v.spinOn,active:(q.steps[i].active||[]).length});
     }
     return {level:live.state.path.slice(-1)[0],out};
   },s.id);
   console.log(`[${id}] ${s.id} level=${r.level}`);
   for(const o of r.out){const ok=o.wantR===o.gotR&&o.wantM===o.gotM&&o.fin; if(!ok)bad++; console.log('  ',ok?'OK ':'BAD',JSON.stringify(o));}
  }
  console.log(logs.filter(l=>!/ERR_FAILED/.test(l)).join('\n')||'  (no page errors)'); await b.close();
 }
 console.log('BAD stages:',bad);
})();
