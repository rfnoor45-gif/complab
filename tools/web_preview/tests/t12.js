const {open}=require('./tlib');
(async()=>{const {b,p}=await open('system_unit');
 await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'}));await p.waitForTimeout(500);
 await (await p.$('#l3d-stage')).screenshot({path:'t12_a.png'});
 // spin check: run power_dist and sample rotor rotation
 const r=await p.evaluate(async()=>{live.runSimulation('power_dist');await new Promise(r=>setTimeout(r,600));const v=live.viewer;const nodes=v._spinNodes||[];const rot0=nodes.map(n=>(n.obj||n).rotation.z+(n.obj||n).rotation.y+(n.obj||n).rotation.x);await new Promise(r=>setTimeout(r,800));const rot1=nodes.map(n=>(n.obj||n).rotation.z+(n.obj||n).rotation.y+(n.obj||n).rotation.x);return {n:nodes.length,changed:rot0.filter((x,i)=>Math.abs(x-rot1[i])>1e-3).length}});
 console.log('spin nodes',JSON.stringify(r));
 await (await p.$('#l3d-stage')).screenshot({path:'t12_b.png'}); await b.close();})();
