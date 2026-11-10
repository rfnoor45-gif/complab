/* v14 item 3: neutral fixed lighting — no tone-mapping curve or exposure boost, white lights only, no glow (emissive) on any part, also when selected; colours kept */
const {open}=require('./tlib');let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{const res=[];
 for(const id of ['system_unit','cpu_lab','motherboard_lab']){const {b,p,logs}=await open(id);await p.waitForTimeout(1500);
  const r=await p.evaluate(()=>{const v=live.viewer,T=THREE;let em=0,meshes=0,cols=new Set();v.world.traverse(o=>{if(!o.isMesh)return;meshes++;[].concat(o.material).forEach(m=>{if(m.emissive&&(m.emissive.getHex()!==0&&m.emissiveIntensity>0))em++;if(m.color)cols.add(m.color.getHexString())})});
    const lights=[];v.scene.traverse(o=>{if(o.isLight){lights.push({c:o.color.getHexString(),g:o.groundColor?o.groundColor.getHexString():null,i:+o.intensity.toFixed(2)})}});
    return {tm:v.renderer.toneMapping===T.NoToneMapping,ex:v.renderer.toneMappingExposure,em,meshes,cols:cols.size,lights}});
  const parts=await p.evaluate(()=>Object.keys(live.viewer.meshes).filter(k=>!/ghost/.test(k)).slice(0,3));
  await p.evaluate(id=>live.select(id),parts[0]);await p.waitForTimeout(600);
  const sel=await p.evaluate(()=>{let em=0;live.viewer.world.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>{if(m.emissive&&m.emissive.getHex()!==0&&m.emissiveIntensity>0)em++})});return em});
  const t0=await p.evaluate(()=>live.viewer.frames||0);await p.waitForTimeout(1500);const t1=await p.evaluate(()=>live.viewer.frames||0);
  res.push({id,...r,selEm:sel,idleFrames:t1-t0});await p.screenshot({path:'/tmp/shots/light_'+id+'.png'});await b.close()}
 for(const r of res){
  ok(r.tm&&r.ex===1,`${r.id}: no tone-mapping curve, exposure 1`);
  ok(r.lights.every(l=>l.c==='ffffff'&&(l.g===null||/^([0-9a-f]{2})\1\1$/.test(l.g))),`${r.id}: every light is pure white / neutral grey (no blue or amber tint): ${r.lights.map(l=>l.c+(l.g?'/'+l.g:'')).join(',')}`);
  ok(r.em===0,`${r.id}: no part glows (emissive) — ${r.meshes} meshes, ${r.cols} distinct colours kept`);
  ok(r.selEm===0,`${r.id}: selecting a part adds no emissive tint on the part itself (the highlight is a separate outline)`);
  ok(r.idleFrames<=2,`${r.id}: no pulsing highlight while a part is selected (frames rendered while idle: ${r.idleFrames})`)}
 console.log(fails?'FAILED '+fails:'ALL PASS');process.exit(fails?1:0)})();
