const {open}=require('./tlib');
(async()=>{const {b,p}=await open('system_unit');
 await p.evaluate(async()=>{live.runSimulation('mem_path');await new Promise(r=>setTimeout(r,500));live.state.ss.auto=false;live.state.ss.paused=true;document.querySelector('[data-ssgo="4"]').click();await new Promise(r=>setTimeout(r,300));live.state.ss.p=0.5;live.viewer.simP=0.5;live.viewer.dirty=true;document.querySelector('#l3d-stage').scrollIntoView({block:'start'});await new Promise(r=>setTimeout(r,700));});
 await (await p.$('#l3d-stage')).screenshot({path:'t6.png'}); await b.close();})();
