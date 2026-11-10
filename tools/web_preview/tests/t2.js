const {open}=require('./tlib');
(async()=>{const {b,p,logs,swipe}=await open('system_unit');
 console.log(await p.evaluate(()=>JSON.stringify({cat:(M3.catalog||[]).length,lib:document.querySelector('#l3d-lib')&&document.querySelector('#l3d-lib').outerHTML.slice(0,300),sims:(M3.models[0].sims||[]).length})));
 console.log(logs.join('\n')); await b.close();})();
