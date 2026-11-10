/* ================= v9: library stage switcher, breadcrumbs, back navigation ================= */
/* ---- stage switcher: the library card opens a sheet with every stage; progress/XP/achievements are never touched ---- */
const stgOpen=()=>{if($('#stgov'))return;const gs=gradesSorted(),prev=prog.prevStage&&prog.prevStage!==prog.stage&&C.grades.find(g=>g.id===prog.prevStage);
  const d=document.createElement('div');d.id='stgov';d.className='pfback';d.onclick=e=>{if(e.target===d)stgClose()};
  d.innerHTML=`<section class="pfsheet stgsheet" role="dialog" aria-modal="true" aria-labelledby="stgh"><header><b id="stgh">اختر الصف الدراسي</b><button class="ib" aria-label="إغلاق" onclick="stgClose()">✕</button></header>
  <p class="pg" style="margin:0 0 10px">تتغيّر الكتب والدروس والمختبرات فور اختيارك. تقدّمك ونقاطك (XP) وإنجازاتك محفوظة لكل صف ولا تُحذف.</p>
  <div class="stg-list">${gs.map(g=>{const st=stageStyle(g),s=stageStats(g),sel=prog.stage===g.id;
    return `<button class="stg-card ${sel?'sel':''}" style="--sc:${st.c};--sc2:${st.c2}" data-stage="${g.id}" aria-current="${sel}" onclick="stgPick('${g.id}')"><span class="stg-n">${st.n}</span><span class="stg-b"><b>${esc(g.name)}</b><small>${s.books} ${s.books===1?'كتاب':'كتب'} • ${s.lessons} درساً • ${s.labs} مختبر</small><span class="stg-bar"><i style="width:${s.lessons?Math.round(s.done/s.lessons*100):0}%"></i></span><small>${s.done}/${s.lessons} دروس مكتملة</small></span>${sel?'<span class="stg-ok">الحالي</span>':'<span class="stg-go">›</span>'}</button>`}).join('')}</div>
  ${prev?`<button class="btn alt" id="stgprev" onclick="stgPick('${prev.id}')">↩ العودة إلى ${esc(prev.name)}</button>`:''}</section>`;
  document.body.appendChild(d);const f=d.querySelector('.stg-card.sel')||d.querySelector('.stg-card');if(f)f.focus()};
const stgClose=()=>{const d=$('#stgov');if(d)d.remove()};
const stgPick=id=>{const old=prog.stage;stgClose();if(id===old)return;prog.prevStage=old;selectStage(id)};
document.addEventListener('keydown',e=>{if(e.key==='Escape')stgClose()});
const _home=home;
home=function(){let h=_home();
  return h.replace(/<section class="lib-hero"([^>]*)>([\s\S]*?)<\/section>/,(m,a,inner)=>`<button type="button" class="lib-hero lib-btn"${a} id="stgbtn" aria-haspopup="dialog" aria-label="تغيير الصف الدراسي" onclick="stgOpen()">${inner}<span class="lh-chg">تغيير الصف ⌄</span></button>`)};
/* ---- breadcrumbs: المكتبة ‹ المادة ‹ الدرس. Every ancestor is a real link that unwinds the history stack (no jump to the home page) ---- */
function crumbTo(v,id){
  let i=-1;for(let k=stack.length-1;k>=0;k--){const e=stack[k];if(e&&e.v===v&&(v==='home'||e.id===id)){i=k;break}}
  if(i>=0){cur=stack[i];stack.length=i}
  else if(v==='home'){stack=[];cur={v:'home'};tab='home'}
  else{stack=[{v:'home'}];cur={v,id}}
  render();scrollTo(0,cur._y||0)}
function crumbsFor(){
  const items=[{t:'المكتبة',v:'home'}];
  if(cur.v==='subject'){const s=subj(cur.id);items.push({t:s.name})}
  else if(cur.v==='lesson'){const l=C.lessons.find(x=>x.id===cur.id),s=subj(l.subjectId);items.push({t:s.name,v:'subject',id:s.id},{t:l.title})}
  else if(cur.v==='m3d'){const m=M3.models.find(x=>x.id===cur.id),s=m&&bySlug(m.book_slug);if(s)items.push({t:s.name,v:'subject',id:s.id});items.push({t:m?m.title:''})}
  else if(cur.v==='lab'){const m=MODS.find(x=>x.id===cur.id),s=m&&bySlug(m.subject_slug);if(s)items.push({t:s.name,v:'subject',id:s.id});items.push({t:m?m.title:''})}
  else if(cur.v==='quiz'){const s=bySlug(cur.slug);if(s)items.push({t:s.name,v:'subject',id:s.id});items.push({t:'اختبار سريع'})}
  else return '';
  return `<nav class="crumbs" aria-label="مسار التنقل">${items.map((c,i)=>i===items.length-1?`<span aria-current="page">${esc(c.t)}</span>`:`<button type="button" onclick='crumbTo(${JSON.stringify(c.v)},${JSON.stringify(c.id||null)})'>${esc(c.t)}</button><i aria-hidden="true">‹</i>`).join('')}</nav>`}
const withCrumbs=name=>{const f=window[name]||eval(name);const w=function(){const h=f.apply(this,arguments),c=crumbsFor(),i=h.indexOf('</header>');return c&&i>=0?h.slice(0,i+9)+c+h.slice(i+9):h};return w};
subject=withCrumbs('subject');lesson=withCrumbs('lesson');m3d=withCrumbs('m3d');lab=withCrumbs('lab');quiz=withCrumbs('quiz');
