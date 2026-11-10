const {open}=require('./tlib');
const shots=[['system_unit','power_dist',2],['system_unit','airflow',1],['system_unit','gpu_frame',1],['system_unit','hdd_read',2],['system_unit','ssd_rw',2],['system_unit','psu_conv',2],['system_unit','cooler_heat',3],['motherboard_lab','mb_buses',1]];
(async()=>{
 const byModel={}; shots.forEach(s=>(byModel[s[0]]=byModel[s[0]]||[]).push(s));
 for(const id in byModel){ const {b,p}=await open(id);
  for(const [,sid,k] of byModel[id]){
   await p.evaluate(async([sid,k])=>{live.runSimulation(sid);await new Promise(r=>setTimeout(r,500));live.state.ss.auto=false;live.state.ss.paused=true;document.querySelector('[data-ssgo="'+k+'"]').click();await new Promise(r=>setTimeout(r,300));live.state.ss.p=0.55;live.viewer.simP=0.55;live.viewer.dirty=true;document.querySelector('#l3d-stage').scrollIntoView({block:'start'});await new Promise(r=>setTimeout(r,700));},[sid,k]);
   await (await p.$('#l3d-stage')).screenshot({path:`t5_${sid}_${k}.png`});
  } await b.close(); }
})();
