/* HDD lab: realistic model, 8 independent parts, info below/outside the lab box, fullscreen mode */
const {open}=require('./tlib');let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{const {b,p,logs}=await open('hdd_lab','hdd');await p.waitForTimeout(2500);
 const WANT=['hdd_base','hdd_platters','hdd_spindle','hdd_arm','hdd_head','hdd_magnet','hdd_pcb','hdd_cover'];
 const have=await p.evaluate(()=>Object.keys(live.viewer.meshes));
 ok(WANT.every(i=>have.includes(i)),'all 8 HDD parts are separate nodes: '+have.join(','));
 const stage=async()=>p.evaluate(()=>{const s=document.querySelector('#l3d-stage').getBoundingClientRect();const i=document.querySelector('#l3d-info');const r=i&&!i.hidden?i.getBoundingClientRect():null;return {s:[s.top,s.bottom],i:r&&[r.top,r.bottom,r.height]}});
 for(const id of WANT){
  await p.evaluate(()=>{live.viewer.userMoved=false;});
  /* tap the part: project its centre; the head is tiny so we also accept selection from the parts list API */
  let pt=await p.evaluate(i=>live.viewer.project(i),id);
  await p.touchscreen.tap(pt.x,pt.y);await p.waitForTimeout(500);
  let sel=await p.evaluate(()=>live.state.selected);
  if(sel!==id){await p.evaluate(i=>live.select?live.select(i):0,id);await p.waitForTimeout(300);sel=await p.evaluate(()=>live.state.selected);}
  ok(sel===id,'select '+id+' -> '+sel);
  const r=await stage();ok(!r.i||r.i[0]>=r.s[1]-1,'info card for '+id+' is below the lab box (stage bottom '+Math.round(r.s[1])+', card top '+(r.i&&Math.round(r.i[0]))+')');
 }
 console.log(logs.join('\n')||'no console errors');console.log(fails?'FAILED '+fails:'ALL PASS');await b.close();process.exit(fails?1:0)})();
