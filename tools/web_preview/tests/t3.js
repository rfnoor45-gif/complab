const {open}=require('./tlib');
(async()=>{const {b,p,logs}=await open('system_unit');
 const ss=()=>p.evaluate(()=>{const q=live.state.ss;const v=live.viewer;const pk=v.simObj?v.simObj.routes.map(r=>({n:r.lanes.length,pos:r.lanes[0].sp.position.toArray().map(x=>+x.toFixed(2)),vis:r.lanes[0].sp.visible})):null;return q?{id:q.id,i:q.i,p:+q.p.toFixed(2),running:q.running,auto:q.auto,paused:q.paused,speed:q.speed,fin:q.finished,routes:pk,cells:!!(v.simObj&&v.simObj.cells),marks:v.simObj?v.simObj.marks.length:0,spin:v.spinOn}:null});
 await p.click('#l3d-tabs button[data-mode=simulate]'); await p.waitForTimeout(1200);
 console.log('tab opened:',JSON.stringify(await ss()));
 await p.evaluate(()=>document.querySelector('#l3d-stage').scrollIntoView({block:'start'})); await p.waitForTimeout(400);
 await p.screenshot({path:'t3_0.png'});
 await p.click('#l3d-ssplay'); await p.waitForTimeout(900); const a=await ss(); await p.waitForTimeout(900); const c=await ss();
 console.log('PLAY t=0.9s',JSON.stringify(a)); console.log('PLAY t=1.8s',JSON.stringify(c));
 console.log('TEST8 packets move in scene:',a.routes&&c.routes&&JSON.stringify(a.routes)!==JSON.stringify(c.routes)||a.i!==c.i);
 // go through stages: wait until stage 2 (address route)
 for(let k=0;k<3;k++){ await p.waitForFunction(()=>live.state.ss&&live.state.ss.i>=1,null,{timeout:150000}); }
 await p.waitForTimeout(1500); await p.screenshot({path:'t3_1.png'}); console.log('stage',JSON.stringify(await ss()));
 // pause
 await p.click('#l3d-ssplay'); const pa=await ss(); await p.waitForTimeout(1500); const pb=await ss(); console.log('PAUSE',JSON.stringify({a:pa.p,b:pb.p,i:pa.i,j:pb.i,paused:pb.paused}),'frozen:',pa.p===pb.p&&pa.i===pb.i);
 await p.click('#l3d-ssplay'); await p.waitForTimeout(1200); const pc=await ss(); console.log('RESUME',JSON.stringify({p:pc.p,i:pc.i,paused:pc.paused}),'advancing:',pc.p!==pb.p||pc.i!==pb.i);
 await p.click('#l3d-ssplay'); // pause again then step
 await p.click('#l3d-ssnext'); await p.waitForTimeout(300); const n1=await ss(); await p.click('#l3d-ssnext'); await p.waitForTimeout(300); const n2=await ss(); await p.click('#l3d-ssprev'); await p.waitForTimeout(300); const n3=await ss();
 console.log('NEXT/NEXT/PREV stages',pb.i,'->',n1.i,'->',n2.i,'->',n3.i);
 await p.click('#l3d-ssrestart'); await p.waitForTimeout(500); const rs=await ss(); console.log('RESTART',JSON.stringify({i:rs.i,p:rs.p,running:rs.running,paused:rs.paused}));
 await p.click('#l3d-ssspd'); const sp=await ss(); console.log('SPEED',sp.speed);
 // cell stage screenshot: jump to stage 'decode' (index 3)
 await p.evaluate(()=>{const q=live.state.ss;q.paused=true;});
 for(let i=0;i<4;i++){await p.click('#l3d-ssnext');await p.waitForTimeout(200)}
 await p.waitForTimeout(800); console.log('at',JSON.stringify(await ss())); await p.screenshot({path:'t3_2.png'});
 console.log(logs.join('\n')||'no errors'); await b.close();})();
