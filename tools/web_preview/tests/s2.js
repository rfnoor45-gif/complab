/* v12 items 1-3 (3D lab): parts are real detailed models (not boxes); fixed balanced lighting from every angle; selecting a part never scrolls the page
   and shows the info inside the stage while the model stays rotatable. */
const {open}=require('./tlib');const {execFileSync}=require('child_process');
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
const lum=(files,probe)=>JSON.parse(execFileSync('python3',['-c',`
import sys,json
from PIL import Image
out=[]
for f in sys.argv[2:]:
    im=Image.open(f).convert('L'); w,h=im.size; px=im.load(); probe=sys.argv[1]=='P'
    # background = the most common corner value; model pixels = clearly different from it
    bg=px[3,3]; v=[px[x,y] for y in range(0,h,2) for x in range(0,w,2) if abs(px[x,y]-bg)>(40 if probe else 14) and not (x>w*0.7 and y<h*0.27)]
    n=max(len(v),1); out.append({'n':len(v),'mean':sum(v)/n,'hi':sum(1 for a in v if a>=248)/n,'lo':sum(1 for a in v if a<=22)/n})
print(json.dumps(out))`,probe?'P':'M',...files]).toString());
(async()=>{
 for(const lv of ['cpu_computer','cpu_micro','cpu_alu','cpu_cu']){
  const {b,p,logs,swipe}=await open('cpu_lab',lv);await p.waitForTimeout(3500); /* let the opening camera move finish */
  // ---- 1. real models
  const info=await p.evaluate(()=>{const v=live.viewer,o=[];Object.keys(v.meshes).forEach(id=>{let tri=0,meshes=0,mats=new Set,geos=0;v.meshes[id].forEach(m=>{m.traverse&&m.traverse(x=>{if(x.isMesh){meshes++;const g=x.geometry;tri+=(g.index?g.index.count:g.attributes.position.count)/3;mats.add(x.material.uuid)}})});o.push({id,tri:Math.round(tri),meshes,mats:mats.size})});return o});
  const low=info.filter(x=>x.tri<=24);
  ok(lv+': every part is a modelled shape, not a 12-triangle box ('+info.length+' parts)',info.length>=3&&low.length===0,low.length?'boxes: '+low.map(x=>x.id+':'+x.tri).join(','):'min '+Math.min(...info.map(x=>x.tri))+' tri, total '+info.reduce((a,x)=>a+x.tri,0));
  ok(lv+': parts are built from several materials (housing, metal, markings…) so detail is recognisable',info.filter(x=>x.mats>=2).length>=Math.ceil(info.length*0.6),info.map(x=>x.id+':'+x.mats).join(' '));
  // ---- 2. lighting. (a) probe: a neutral sphere of the same material class replaces the model for a moment; a sphere is rotation-symmetric, so any brightness change between views is the LIGHTING itself.
  const el=await p.$('#l3d-stage');
  await p.evaluate(()=>{const v=live.viewer;v.world.visible=false;const r=v.radius||10;const m=new THREE.Mesh(new THREE.SphereGeometry(r*0.18,48,32),new THREE.MeshStandardMaterial({color:0x8a8f99,roughness:0.55,metalness:0.1}));m.position.copy(v.sph.target?v.sph.target:new THREE.Vector3());window.__probe=m;v.scene.add(m);v.dirty=true});
  const pf=[];let k=0;
  for(const [az,e] of [[0.3,0.6],[1.2,0.6],[2.1,0.6],[3.0,0.6],[3.9,0.6],[4.8,0.6],[5.7,0.6],[0.8,0.2],[3.6,0.2],[2.0,-0.3],[5.0,1.0],[1.5,1.2]]){
    await p.evaluate(([a,e])=>{const v=live.viewer;v.sph.az=a;v.sph.el=e;v.userMoved=true;v._place();v.dirty=true},[az,e]);await p.waitForTimeout(300);
    const f=`/tmp/shots/s2p_${lv}_${k++}.png`;await el.screenshot({path:f});pf.push(f)}
  await p.evaluate(()=>{const v=live.viewer;v.scene.remove(window.__probe);v.world.visible=true;v.dirty=true});
  const PL=lum(pf,true);const pm=PL.map(x=>x.mean);const az7=pm.slice(0,7),mx7=Math.max(...az7),mn7=Math.min(...az7),mxA=Math.max(...pm),mnA=Math.min(...pm);
  ok(lv+': lighting probe — turning all the way around (7 azimuths) changes a neutral sphere by ≤ 12%',mx7/mn7<=1.12,az7.map(x=>x.toFixed(0)).join(',')+'  ratio '+(mx7/mn7).toFixed(2));
  ok(lv+': lighting probe — even looking from the horizon or from below, no view is more than 30% darker than the best (12 positions)',mxA/mnA<=1.30,pm.map(x=>x.toFixed(0)).join(',')+'  ratio '+(mxA/mnA).toFixed(2));
  // (b) the real model itself: nothing blown out, nothing black, from every side (eye-level and above)
  const files=[];let i=0;
  for(const [az,e] of [[0.3,0.5],[1.2,0.5],[2.1,0.5],[3.0,0.5],[3.9,0.5],[4.8,0.5],[5.7,0.5],[2.4,1.2]]){
    await p.evaluate(([a,e])=>{const v=live.viewer;v.sph.az=a;v.sph.el=e;v.userMoved=true;v._place();v.dirty=true},[az,e]);await p.waitForTimeout(300);
    const f=`/tmp/shots/s2_${lv}_${i++}.png`;await el.screenshot({path:f});files.push(f)}
  const L=lum(files);const means=L.map(x=>x.mean);
  ok(lv+': the model itself is clearly visible from every side (mean brightness 35-150 of 255 at all 8 views)',means.every(m=>m>=35&&m<=150),means.map(x=>x.toFixed(0)).join(','));
  ok(lv+': no view blows out (≤ 4% pure white) or goes black (≤ 6% near-black)',L.every(x=>x.hi<=0.04&&x.lo<=0.06),L.map(x=>(x.hi*100).toFixed(1)+'/'+(x.lo*100).toFixed(1)).join(' '));
  const lights=await p.evaluate(()=>{const v=live.viewer;return v.rig.map(r=>r.l.position?r.l.position.toArray().map(n=>+n.toFixed(2)).join(','):'amb')});
  await p.evaluate(()=>{const v=live.viewer;v.sph.az=0.4;v._place();v.dirty=true});const l1=await p.evaluate(()=>live.viewer.rig.map(r=>r.l.position?r.l.position.toArray().map(n=>+n.toFixed(2)).join(','):'amb'));
  await p.evaluate(()=>{const v=live.viewer;v.sph.az=3.3;v._place();v.dirty=true});const l2=await p.evaluate(()=>live.viewer.rig.map(r=>r.l.position?r.l.position.toArray().map(n=>+n.toFixed(2)).join(','):'amb'));
  ok(lv+': the lights stay fixed in the world while the model is rotated (not following the camera)',JSON.stringify(l1)===JSON.stringify(l2));
  // ---- 3. select a part: no scroll, info in stage, still rotatable
  await p.evaluate(()=>{const v=live.viewer;v.sph.az=v.home?v.home.az:0.5;v.sph.el=v.home?v.home.el:0.6;v._place();v.dirty=true});
  await p.evaluate(()=>{window.__scr=[];document.addEventListener('scroll',()=>window.__scr.push(scrollY),true);window.__tr=0;for(const [o,n] of [[Element.prototype,'scrollIntoView'],[window,'scrollTo'],[window,'scrollBy'],[Element.prototype,'scrollTo'],[Element.prototype,'scrollBy']]){const f=o[n];o[n]=function(...a){window.__tr++;return f.apply(this,a)}}});
  const y0=await p.evaluate(()=>scrollY);const ids=await p.evaluate(()=>Object.keys(live.viewer.meshes).filter(id=>live.viewer.project(id)));
  let picked=0,stay=true,infoOk=true,seenInfo='';
  for(const id of ids.slice(0,4)){
    await p.evaluate(id=>{live.viewer.userMoved=false;const v=live.viewer;v.sph.az=v.home&&v.home.az!==undefined?v.home.az:v.sph.az;v._place();v.dirty=true},id);await p.waitForTimeout(250);
    const pt=await p.evaluate(id=>live.viewer.project(id),id);await p.touchscreen.tap(pt.x,pt.y);await p.waitForTimeout(600);
    const s=await p.evaluate(()=>{const i=document.querySelector('#l3d-info');return {y:scrollY,sel:live.state.selected,info:i&&!i.hidden?i.textContent.replace(/\s+/g,' ').trim():'',inStage:!!i&&!i.hidden&&i.getBoundingClientRect().top>=document.querySelector('#l3d-stage').getBoundingClientRect().bottom-1&&!document.querySelector('#l3d-stage').contains(i)}});
    if(s.sel)picked++;if(s.y!==y0)stay=false;if(!s.info||!s.inStage)infoOk=false;seenInfo=s.info.slice(0,60)}
  ok(lv+': selecting parts never moves the page (scroll position unchanged, no scrollTo/scrollIntoView call)',picked>=2&&stay&&(await p.evaluate(()=>window.__tr))===0,'picked '+picked+' y0='+y0+' scrolls='+JSON.stringify(await p.evaluate(()=>window.__scr)));
  ok(lv+': the selected part\'s info appears BELOW and OUTSIDE the lab box',infoOk,seenInfo);
  const az0=await p.evaluate(()=>live.viewer.sph.az);const box=await el.boundingBox();await swipe(box.x+120,box.y+box.height*0.5,box.x+300,box.y+box.height*0.5);
  const az1=await p.evaluate(()=>live.viewer.sph.az);ok(lv+': the model can still be rotated while the info is shown',Math.abs(az1-az0)>0.2&&(await p.evaluate(()=>scrollY))===y0,az0.toFixed(2)+'→'+az1.toFixed(2));
  const real=logs.filter(l=>!/ERR_FAILED/.test(l)); /* ERR_FAILED = the Google-Fonts request the test blocks on purpose */
  ok(lv+': no page errors',real.length===0,real.join(' | '));
  await b.close();
 }
 const f=R.filter(x=>x.startsWith('FAIL'));console.log(f.length?f.length+' FAILED':'all '+R.length+' checks passed');process.exit(f.length?1:0)})();
