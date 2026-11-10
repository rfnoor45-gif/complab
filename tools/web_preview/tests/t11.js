const {open}=require('./tlib');
(async()=>{for(const id of ['system_unit','motherboard_lab','hdd_lab','cpu_lab']){const t0=Date.now();const {b,p}=await open(id);const dt=Date.now()-t0;
 const r=await p.evaluate(async()=>{const v=live.viewer;await new Promise(r=>setTimeout(r,800));const ri=v.renderer&&v.renderer.info;let meshes=0,tris=0;v.root&&v.root.traverse(o=>{if(o.isMesh){meshes++;const g=o.geometry;tris+=(g.index?g.index.count:g.attributes.position.count)/3}});
  return {calls:ri&&ri.render.calls,tri:ri&&ri.render.triangles,meshes,tris:Math.round(tris),geoms:ri&&ri.memory.geometries,tex:ri&&ri.memory.textures,heapMB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1e6):null}});
 console.log(id,'ready in',dt,'ms',JSON.stringify(r)); await b.close();}
 })();
