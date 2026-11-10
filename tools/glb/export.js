const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const names=process.argv.slice(2).map(s=>s.split(':')); const outDir=require('path').resolve(__dirname,'../../mobile/assets/3d/glb'); fs.mkdirSync(outDir,{recursive:true});
 const IDX=fs.existsSync(outDir+'/index.json')?JSON.parse(fs.readFileSync(outDir+'/index.json')):{};
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
 const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',e.message)); await p.goto(require('url').pathToFileURL(require('path').join(__dirname,'build_glb.html')).href);
 for(const [n,mt] of names){ const r=await p.evaluate(([n,mt])=>window.exportGLB(n,mt?+mt:undefined),[n,mt]); const buf=Buffer.from(r.b64,'base64'); if(r.layout) fs.writeFileSync(`${outDir}/${n}.layout.json`,JSON.stringify(r.layout)); fs.writeFileSync(`${outDir}/${n}.glb`,buf); const _pc=IDX[n]&&IDX[n].camera; IDX[n]=r.idx; if(_pc) IDX[n].camera=_pc; if(n==='hdd_open'&&!IDX[n].camera) IDX[n].camera={az:0.3,el:0.82}; if(r.layout) IDX[n].layout=r.layout; console.log(n,(buf.length/1024).toFixed(0)+' KB'); }
 fs.writeFileSync(outDir+'/index.json',JSON.stringify(IDX)); await b.close();})();
