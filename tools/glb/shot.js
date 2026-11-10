const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [,, name, out, optsJson]=process.argv; const o=JSON.parse(optsJson||'{}');
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
 const p=await b.newPage({viewport:{width:1100,height:620}}); p.on('console',m=>console.log('console:',m.text())); p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto(require('url').pathToFileURL(require('path').join(__dirname,'build_glb.html')).href);
 const r=await p.evaluate(([n,o])=>window.render(n,o),[name,o]); console.log(JSON.stringify(r));
 await p.locator('#c').screenshot({path:out}); await b.close();})();
