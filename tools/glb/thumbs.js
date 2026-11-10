// Renders one real contact-shot per lab component (from the same procedural models that are exported to GLB) -> /tmp/thumbs/<key>.png
const {chromium}=require('playwright');const fs=require('fs');
const SET={system_unit:{az:-62,el:14,zoom:1.75},mb:{az:30,el:50,zoom:1.75},cpu:{az:30,el:40,zoom:1.75},ram:{az:25,el:35,zoom:1.75},psu:{az:40,el:30,zoom:1.75},hdd:{az:-35,el:45,zoom:1.75,explode:0.5},ssd:{az:35,el:35,zoom:1.75},gpu:{az:30,el:30,zoom:1.75},cooler:{az:35,el:30,zoom:1.75},fan:{az:30,el:35,zoom:1.75},optical:{az:35,el:25,zoom:1.75},floppy:{az:35,el:25,zoom:1.75}};
(async()=>{fs.mkdirSync('/tmp/thumbs',{recursive:true});
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
 const p=await b.newPage({viewport:{width:1100,height:620}}); p.on('pageerror',e=>console.log('ERR',e.message)); await p.goto(require('url').pathToFileURL(require('path').join(__dirname,'build_glb.html')).href);
 for(const [n,o] of Object.entries(SET)){await p.evaluate(([n,o])=>window.render(n,o),[n,o]); await p.locator('#c').screenshot({path:`/tmp/thumbs/${n}.png`}); console.log(n);}
 await b.close();})();
