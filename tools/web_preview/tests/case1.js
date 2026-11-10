/* system-unit lab (v15: no side cover), teardown, parts manager (show/hide/move each part independently) */
const {open}=require('./tlib');let fails=0;const idle=(p)=>p.waitForFunction(()=>!live.teardown().busy,null,{timeout:60000,polling:300}).then(()=>p.waitForTimeout(200));const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{const {b,p,logs}=await open('system_unit');await p.waitForTimeout(3000);await p.evaluate(()=>live.teardown().setSpeed(3));
 const NEED=['case','case_front','mb','cpu','cooler','mem','psu','hdd','optical','floppy','gpu','ssd','fans','case_cables'];
 const ids=await p.evaluate(()=>Object.keys(live.viewer.meshes));
 ok(NEED.every(i=>ids.includes(i)),'all component families exist as separate nodes: '+(NEED.filter(i=>!ids.includes(i)).join(',')||'ok'));
 ok(!ids.includes('case_panel'),'v15: the large side cover is GONE from the model');
 const rows=await p.$$eval('#l3d-pp [data-pp]',e=>e.map(x=>x.dataset.pp));ok(rows.length>=12&&!rows.includes('case_panel'),'parts manager lists '+rows.length+' parts, no side cover');
 /* nothing stands between the camera and the components: rays from the default view toward the inner parts hit those parts first */
 const vis=await p.evaluate(()=>{const v=live.viewer,T=THREE,rc=new T.Raycaster(),res={};v.camera.updateMatrixWorld();
   for(const id of ['mb','gpu','mem','cooler','psu','hdd']){const c=v.partCenter(id);const dir=c.clone().sub(v.camera.position).normalize();rc.set(v.camera.position,dir);const hit=rc.intersectObjects(v.world.children,true).find(h=>h.object.visible&&!(h.object.material&&h.object.material.transparent&&h.object.material.opacity<0.5));let o=hit&&hit.object;while(o&&!(o.userData&&o.userData.partId))o=o.parent;res[id]=o?o.userData.partId:null}return res});
 ok(Object.values(vis).filter(v=>v!=='case'&&v!=='case_front').length>=5,'from the default view the inner components are seen directly, not a cover: '+JSON.stringify(vis));
 ok(!(await p.$('#l3d-openbtn'))&&!(await p.$('#l3d-fs-open')),'no separate «فتح الصندوق» button');
 const off=()=>p.evaluate(()=>{const r=live.viewer.roots.case_front[0].obj;return r.position.z});
 const x0=await off();
 await p.click('#l3d-td-out');await idle(p);const x1=await off();
 ok(x1>x0+5&&await p.evaluate(()=>live.teardown().apart),'«تفكيك» separates every part (front bezel z '+x0.toFixed(1)+' -> '+x1.toFixed(1)+')');
 await p.click('#l3d-td-in');await idle(p);const x2=await off();ok(Math.abs(x2-x0)<0.3&&await p.evaluate(()=>live.teardown().assembled),'«إرجاع» returns every part');
 /* hide one part */
 await p.evaluate(()=>{document.querySelector('#l3d-pp details').open=true});
 await p.click('[data-ppeye="gpu"]');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>live.viewer.roots.gpu.every(r=>!r.obj.visible))&&await p.evaluate(()=>live.viewer.roots.cpu.every(r=>r.obj.visible)),'hiding GPU hides only the GPU');
 await p.click('[data-ppeye="gpu"]');await p.waitForTimeout(200);ok(await p.evaluate(()=>live.viewer.roots.gpu.every(r=>r.obj.visible)),'showing GPU again');
 /* move one part independently */
 const pos=()=>p.evaluate(()=>{const o=id=>live.viewer.roots[id][0].obj.position.toArray().map(v=>+v.toFixed(2)).join(',');return {psu:o('psu'),mb:o('mb')}});
 const p0=await pos();
 await p.$eval('[data-ppmove="psu"]',e=>{e.value=100;e.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(200);
 const p1=await pos();ok(p1.psu!==p0.psu&&p1.mb===p0.mb,'moving the PSU slider moves only the PSU ('+p0.psu+' -> '+p1.psu+')');
 /* select via the list + name shows */
 await p.click('[data-ppsel="cpu"]');await p.waitForTimeout(400);ok(await p.evaluate(()=>live.state.selected)==='cpu','tapping a name in the list selects that part');
 await p.click('#l3d-td-in');await idle(p);const p2=await pos();ok(p2.psu===p0.psu,'«إرجاع» restores the moved part');
 /* layout: manager is below the stage, outside the box */
 const g=await p.evaluate(()=>({s:document.querySelector('#l3d-stage').getBoundingClientRect().bottom,pp:document.querySelector('#l3d-pp').getBoundingClientRect().top}));ok(g.pp>=g.s,'parts manager sits below the lab box');
 /* fullscreen: the same «تفكيك» opens the case */
 await p.click('#l3d-fs');await p.waitForTimeout(800);ok(await p.isVisible('#l3d-td-out')&&await p.$eval('#l3d-td-out',e=>e.getBoundingClientRect().width<=46),'«تفكيك» is available in full screen as a small icon');
 await p.evaluate(()=>live.select(null));await p.waitForTimeout(200);await p.click('#l3d-td-out');await idle(p);ok((await off())>x0+5,'and works in full screen');
 console.log(logs.filter(l=>!/Failed to load resource/.test(l)).join('\n')||'no console errors');console.log(fails?'FAILED '+fails:'ALL PASS');await b.close();process.exit(fails?1:0)})();
