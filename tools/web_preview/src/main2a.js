const D=JSON.parse(document.getElementById('data').textContent);
const C=D.cur, MODS=D.mods.modules, QS=D.quiz.questions, M3=D.m3d;
document.documentElement.lang='ar';document.documentElement.dir='rtl';
{const st=document.createElement('style');st.textContent=Learn3D.css;document.head.appendChild(st)}
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pages=(a,b)=>a==null?'':(b==null||a===b?`ص ${a}`:`ص ${a}–${b}`);
const subj=id=>C.subjects.find(s=>s.id===id);
const bySlug=slug=>C.subjects.find(s=>s.slug===slug);
const LS=C.lessons.slice().sort((a,b)=>a.order-b.order);
const lessonsOf={},chaptersOf={};
LS.forEach(l=>(lessonsOf[l.subjectId]=lessonsOf[l.subjectId]||[]).push(l));
C.chapters.slice().sort((a,b)=>a.n-b.n).forEach(c=>(chaptersOf[c.subjectId]=chaptersOf[c.subjectId]||[]).push(c));
const L3=l=>Learn3D.modelsForLesson(M3,(subj(l.subjectId)||{}).slug,l.pages[0],l.pages[1]);

/* ================= progress / XP / achievements ================= */
let prog={lessons:{},answers:{},xp:0,got:{},mis:{},ach:{},opts:{lite:false},last:null};
try{const r=localStorage.getItem('cyberlab_v2');if(r)Object.assign(prog,JSON.parse(r));else{const o=localStorage.getItem('progress_v1');if(o){const p=JSON.parse(o);prog.lessons=p.lessons||{};prog.answers=p.answers||{}}}}catch(e){}
prog.opts=prog.opts||{lite:false};
const save=()=>{try{localStorage.setItem('cyberlab_v2',JSON.stringify(prog))}catch(e){}};
const LV=120, RANKS=['متدرّب','مستكشف','فنّي','محلّل','مهندس مختبر','معماري أنظمة'];
const lvlOf=xp=>Math.floor(xp/LV)+1, rankOf=l=>RANKS[Math.min(RANKS.length-1,l-1)];
const cnt=p=>Object.keys(prog.got).filter(k=>k.startsWith(p)).length;
const doneLessons=()=>Object.values(prog.lessons).filter(v=>v>=100).length;
const rightAns=()=>Object.values(prog.answers).filter(Boolean).length;
const ACH=[
 {id:'look',ic:'◎',t:'أول فحص',d:'حدّدت جزءاً داخل مجسّم ثلاثي الأبعاد',ok:()=>cnt('insp:')>=1},
 {id:'dive',ic:'⇣',t:'غوّاص أنظمة',d:'دخلت ثلاثة مستويات داخلية',ok:()=>cnt('lvl:')>=3},
 {id:'tear',ic:'✦',t:'مفكِّك',d:'أكملت تفكيك مستوى كامل',ok:()=>cnt('td:')>=1},
 {id:'build',ic:'⬡',t:'مُجمِّع',d:'أعدت تركيب ما فكّكته',ok:()=>cnt('ra:')>=1},
 {id:'sim',ic:'▶',t:'مشغّل محاكاة',d:'أنهيت محاكاتين مختلفتين',ok:()=>cnt('sim:')>=2},
 {id:'flags',ic:'⚑',t:'سيّد الأعلام',d:'أنجزت مهام ZF وCF وSF',ok:()=>prog.mis.alu_zero&&prog.mis.alu_carry&&prog.mis.alu_neg},
 {id:'logic',ic:'⊕',t:'عقل منطقي',d:'حللت ألغاز البوابات الثلاثة',ok:()=>prog.mis.gates},
 {id:'order',ic:'⇢',t:'مسار التنفيذ',d:'رتّبت أطوار دورة التعليمة',ok:()=>prog.mis.order},
 {id:'reader',ic:'☰',t:'قارئ مثابر',d:'أنهيت خمسة دروس',ok:()=>doneLessons()>=5},
 {id:'scholar',ic:'✓',t:'متفوّق',d:'عشرون إجابة صحيحة',ok:()=>rightAns()>=20},
 {id:'xp500',ic:'★',t:'مهندس',d:'بلغت 500 نقطة خبرة',ok:()=>prog.xp>=500},
];
let toastQ=[],toastBusy=false;
function toast(msg,ach){if(toastQ.length>2)toastQ.shift();toastQ.push([msg,ach]);if(!toastBusy)nextToast()}
function nextToast(){const t=toastQ.shift();const el=$('#toast');if(!t){toastBusy=false;el.innerHTML='';return}toastBusy=true;el.className='toast'+(t[1]?' ach':'');el.innerHTML=`<div>${esc(t[0])}</div>`;setTimeout(nextToast,2300)}
function award(key,xp,label){
  if(prog.got[key])return false;prog.got[key]=1;const before=lvlOf(prog.xp);prog.xp+=xp;
  toast(`+${xp} XP — ${label}`);
  const after=lvlOf(prog.xp);if(after>before)toast(`ارتقيت إلى المستوى ${after}: ${rankOf(after)}`,true);
  checkAch();save();hudRefresh();return true;
}
function checkAch(){for(const a of ACH){if(!prog.ach[a.id]&&a.ok()){prog.ach[a.id]=1;toast(`إنجاز جديد: ${a.t}`,true);prog.got['ach:'+a.id]=1;prog.xp+=25}}}
function setLesson(id,p){if(p>(prog.lessons[id]||0)){prog.lessons[id]=p;save()}}
/* ================= glyphs ================= */
const GL={
 cpu:'<rect x="18" y="18" width="28" height="28" rx="4"/><rect x="26" y="26" width="12" height="12" rx="2"/><path d="M24 10v8M32 10v8M40 10v8M24 46v8M32 46v8M40 46v8M10 24h8M10 32h8M10 40h8M46 24h8M46 32h8M46 40h8"/>',
 board:'<rect x="8" y="12" width="48" height="40" rx="4"/><rect x="16" y="20" width="14" height="14" rx="2"/><path d="M38 22h12M38 30h12M16 42h32"/><circle cx="44" cy="40" r="2"/>',
 gate:'<path d="M16 18h14a14 14 0 0 1 0 28H16z"/><path d="M6 25h10M6 39h10M44 32h14"/>',
 net:'<circle cx="32" cy="14" r="5"/><circle cx="12" cy="46" r="5"/><circle cx="52" cy="46" r="5"/><circle cx="32" cy="36" r="4"/><path d="M32 19v13M29 39l-13 5M35 39l13 5"/>',
 layers:'<path d="M32 10l22 10-22 10-22-10z"/><path d="M10 32l22 10 22-10M10 44l22 10 22-10"/>',
 globe:'<circle cx="32" cy="32" r="22"/><ellipse cx="32" cy="32" rx="10" ry="22"/><path d="M10 32h44M14 20h36M14 44h36"/>',
 gear:'<circle cx="32" cy="32" r="9"/><circle cx="32" cy="32" r="20" stroke-dasharray="6 5"/>',
 win:'<rect x="8" y="12" width="48" height="40" rx="5"/><path d="M8 24h48"/><circle cx="16" cy="18" r="1.5"/><circle cx="22" cy="18" r="1.5"/><path d="M18 34h20M18 42h12"/>',
 home:'<path d="M10 30L32 12l22 18v22H10z"/><path d="M26 52V38h12v14"/>',
 map:'<path d="M8 16l16-6 16 6 16-6v38l-16 6-16-6-16 6z"/><path d="M24 10v38M40 16v38"/>',
 target:'<circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="12"/><circle cx="32" cy="32" r="3"/>',
 user:'<circle cx="32" cy="22" r="10"/><path d="M12 54c2-12 10-18 20-18s18 6 20 18"/>',
};
const gly=(k,cls='g')=>`<svg class="${cls}" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GL[k]||GL.cpu}</svg>`;
const SUBG={'microprocessors-g3':'cpu','pc-maintenance-g3':'gear','pc-assembly-g1':'board','internet-lab-g3':'globe','comm-networks-g1':'net','computer-apps-g1':'win','logic-design-g2':'gate','computer-networks-g2':'net','pc-maintenance-g2':'gear'};
const HUES=['#22d3ee','#3b82f6','#8b5cf6','#06b6d4','#60a5fa','#a78bfa','#22d3ee','#3b82f6','#8b5cf6'];
const ring=(p,r,w,col)=>{const c=2*Math.PI*r;return `<circle cx="40" cy="40" r="${r}" fill="none" stroke="rgba(129,151,181,.28)" stroke-width="${w}"/><circle cx="40" cy="40" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(c*Math.max(p,.0001)).toFixed(1)} ${c.toFixed(1)}" ${p<=0?'opacity="0"':''} transform="rotate(-90 40 40)" style="filter:drop-shadow(0 0 4px ${col})"/>`};
function subjProg(s){const L=lessonsOf[s.id]||[];if(!L.length)return 0;return L.filter(l=>(prog.lessons[l.id]||0)>=100).length/L.length}
function orb(s,i){const col=HUES[(C.subjects.indexOf(s))%HUES.length];
  return `<button class="orb" onclick='go({v:"subject",id:"${s.id}"})'><svg viewBox="0 0 80 80" width="78" height="78">${ring(subjProg(s),36,3.5,col)}<g transform="translate(20 20) scale(.625)" style="color:${col}"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${GL[SUBG[s.slug]||'cpu']}</g></g></svg><span>${esc(s.name)}</span></button>`}
const gradeName=id=>(C.grades.find(g=>g.id===id)||{}).name||'';
/* ================= chrome ================= */
function rankPill(){const l=lvlOf(prog.xp),p=(prog.xp%LV)/LV;return `<svg viewBox="0 0 80 80">${ring(p,34,6,'#22d3ee')}<text x="40" y="49" text-anchor="middle" font-size="28" font-family="JetBrains Mono,monospace" fill="#e6f1ff">${l}</text></svg><b>${prog.xp} XP</b>`}
function hudRefresh(){const e=$('#rankpill');if(e)e.innerHTML=rankPill()}
const LOGO='<svg class="logo" viewBox="0 0 64 64" fill="none" stroke="#22d3ee" stroke-width="3" stroke-linejoin="round"><path d="M32 6l22 13v26L32 58 10 45V19z" style="filter:drop-shadow(0 0 5px #22d3ee)"/><path d="M32 22l11 6.5v13L32 48l-11-6.5v-13z" stroke="#8b5cf6"/></svg>';
function hud(title,backBtn){return `<header class="hud">${backBtn?`<button class="ib backb" aria-label="رجوع" onclick="back()"><span aria-hidden="true">→</span><em>رجوع</em></button>`:LOGO}<h1>${esc(title)}</h1><button class="rank" id="rankpill" aria-label="ملفي" onclick="setTab('profile')">${rankPill()}</button></header>`}
const bar=t=>hud(t,true);
let stack=[],cur={v:'home'},tab='home';
const TABS=[['home','المحطة','home'],['map','الخريطة','map'],['chals','التحديات','target'],['profile','ملفي','user']];
function drawTabs(){$('#tabs div').innerHTML=TABS.map(t=>`<button aria-current="${t[0]===tab}" onclick="setTab('${t[0]}')">${gly(t[2],'')}<span>${t[1]}</span></button>`).join('')}
function setTab(t){tab=t;stack=[];cur={v:t};render();scrollTo(0,0)}
function go(n){cur._y=scrollY;stack.push(cur);cur=n;render();scrollTo(0,0)}
function back(){if(stack.length){cur=stack.pop();render();scrollTo(0,cur._y||0)}else setTab(tab)}
/* scenes: live 3D viewers that must be disposed on navigation */
let scenes=[],live=null;
function mountScene(el,lid,o={}){const spec=Learn3D.assets.level(lid);if(!spec||!el)return;
  const lite=prog.opts.lite;const th={accent:'#22d3ee',line:'rgba(120,200,255,.7)',holo:true,neon:true};
  const v=new Learn3D.Viewer(el,spec,{backend:'canvas',theme:th,autoRotate:lite?0:(o.rot??.25)});if(o.zoom){v.cam.r*=o.zoom;v.home.r=v.cam.r}let tm=0,t=0;
  if(o.cycle){const S=Learn3D.Sims.CYCLE_STEPS;const f=()=>{const s=S[t++%S.length];v.setActive(s.active);v.setFlows(s.flows)};f();if(!lite)tm=setInterval(f,1800)}
  scenes.push(()=>{clearInterval(tm);v.dispose()});return v}
function render(){
  scenes.forEach(f=>f());scenes=[];if(live){live.dispose();live=null}
  if(cur.v!=='lesson')stopTTS();
  document.body.classList.toggle('lite',!!prog.opts.lite);
  const V={home,map,chals,profile,subject,lesson,quiz,lab,m3d,chal};
  $('#app').innerHTML=V[cur.v]();drawTabs();
  const A={home:homeAfter,lesson:lessonAfter,m3d:m3dAfter,chals:null}[cur.v];if(A)A();labHooks();
}
function claim(m,id){const c=m.claims[id];if(!c)return'';return `<div class="claim"><p>${esc(c.text)}</p><span class="chip">${esc(c.book)} — ص ${c.page}</span></div>`}
function caveat(m){return m.caveat?`<div class="warn">${esc(m.caveat)}</div>`:''}
