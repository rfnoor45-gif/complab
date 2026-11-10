const {open}=require('./tlib');
const J=require(require('path').resolve(__dirname,'../../../mobile/assets/content/models3d.json'));
(async()=>{let bad=0;
 for(const [mid,slug] of [['motherboard_lab','pc-maintenance-g3'],['cpu_lab','microprocessors-g3']]){
  const {b,p,logs}=await open(mid); const its=J.catalog.filter(x=>x.book_slug===slug);
  await p.evaluate(()=>document.querySelector('#l3d-libbtn')&&document.querySelector('#l3d-libbtn').click());await p.waitForTimeout(300);console.log(mid,'cards:',await p.evaluate(()=>document.querySelectorAll('[data-lib]').length),'expected',its.length);
  for(const it of its){
   const r=await p.evaluate(async(it)=>{
     if(!document.querySelector('[data-lib]')){const lb=document.querySelector('#l3d-libbtn'); if(lb)lb.click(); await new Promise(r=>setTimeout(r,250));}
     const btn=document.querySelector('[data-lib="'+it.id+'"]'); if(!btn) return {err:'no card'};
     btn.click();
     for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,500)); if(live&&live.viewer&&live.viewer.ready&&live.state.path.slice(-1)[0]===it.level&&!document.querySelector('[data-lib]'))break;}
     return {lvl:live.state.path.slice(-1)[0],ready:live.viewer.ready,closed:!document.querySelector('[data-lib]'),title:document.querySelector('#l3d-crumbs .l3d-crumb')?.innerText};
   },it);
   const ok=!r.err&&r.lvl===it.level&&r.ready&&r.closed; if(!ok)bad++; console.log(ok?'OK ':'BAD',it.id,it.model+'/'+it.level,JSON.stringify(r));
  }
  console.log(logs.filter(l=>!/ERR_FAILED/.test(l)).join(' ')||'no page errors'); await b.close();
 }
 console.log('BAD',bad);})();
