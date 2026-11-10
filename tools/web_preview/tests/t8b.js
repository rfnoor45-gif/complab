const {open}=require('./tlib');
(async()=>{const {b,p}=await open('system_unit');
 const r=await p.evaluate(async()=>{live.goToLevel('su_gpu');await new Promise(r=>setTimeout(r,1500));live.select('gpu_vram');await new Promise(r=>setTimeout(r,100));live.openExplain();await new Promise(r=>setTimeout(r,200));const ex=document.querySelector('#l3d-explain')||document.querySelector('.l3d-explain');return ex.innerText});
 console.log(r); await b.close();})();
