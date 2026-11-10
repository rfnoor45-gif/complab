const {open}=require('./tlib');
const J=require(require('path').resolve(__dirname,'../../../mobile/assets/content/models3d.json'));
let bad=0,total=0;
(async()=>{
 for(const m of J.models){
  const {b,p,logs}=await open(m.id);
  for(const lid of Object.keys(m.levels)){
   const res=await p.evaluate(async(lid)=>{
     live.goToLevel(lid); await new Promise(r=>setTimeout(r,1200));
     live.setMode('explore'); const ids=live.state.path&&Object.keys({}); const lv=live.context().componentsAtThisLevel; const out=[];
     for(const c of lv){ live.select(c.id); await new Promise(r=>setTimeout(r,80));
       const b=document.querySelector('#l3d-explain-btn,[data-act="explain"],#l3d-more'); 
       live.openExplain&&live.openExplain(); await new Promise(r=>setTimeout(r,120));
       const ex=document.querySelector('#l3d-explain')||document.querySelector('.l3d-explain'); const txt=ex?ex.innerText:'';
       out.push({id:c.id,len:txt.length,hasTech:!!(ex&&ex.querySelector('.l3d-tech')),noBook:/لم يتناول الكتاب/.test(txt),secs:(ex?ex.querySelectorAll('h4,h5,.l3d-sec').length:0),short:txt.slice(0,80).replace(/\n/g,' | ')});
       live.closeExplain&&live.closeExplain(); }
     return out;
   },lid);
   for(const r of res){ total++; const ok=r.len>250&&!r.noBook&&r.hasTech; if(!ok){bad++;console.log('BAD',m.id,lid,JSON.stringify(r));} }
  }
  console.log(m.id,'checked'); await b.close();
 }
 console.log('total',total,'bad',bad);
})();
