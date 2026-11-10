/* ================= v3: entry experience, stage selection, stage library, textbook-bound assistant ================= */
const ABSTAIN=Grounding.ABSTAIN_MESSAGE;
const stageObj=()=>C.grades.find(g=>g.id===prog.stage);
const gradesSorted=()=>C.grades.slice().sort((a,b)=>a.order-b.order);
const stageOfSlug=slug=>(bySlug(slug)||{}).gradeId;
const stageSubjects=()=>C.subjects.filter(s=>s.gradeId===prog.stage).sort((a,b)=>a.order-b.order);
const stageSlugs=()=>stageSubjects().map(s=>s.slug);
const inStage=slug=>stageOfSlug(slug)===prog.stage;
const MISSION_BOOK={lab_pick:'microprocessors-g3',lab_td:'microprocessors-g3',lab_sim:'microprocessors-g3',order:'microprocessors-g3',alu_zero:'microprocessors-g3',alu_carry:'microprocessors-g3',alu_neg:'microprocessors-g3',gates:'logic-design-g2'};
const stageMissions=()=>MISSIONS.filter(m=>inStage(MISSION_BOOK[m.id]));
const STAGE_STYLE=[{c:'#22d3ee',c2:'#0b3a52',n:'01'},{c:'#60a5fa',c2:'#1a2c5c',n:'02'},{c:'#a78bfa',c2:'#2a1d5c',n:'03'}];
const stageStyle=g=>STAGE_STYLE[Math.max(0,gradesSorted().findIndex(x=>x.id===g.id))%3];
const stageStats=g=>{const ss=C.subjects.filter(s=>s.gradeId===g.id);const ls=ss.flatMap(s=>lessonsOf[s.id]||[]);const done=ls.filter(l=>(prog.lessons[l.id]||0)>=100).length;
  const labs=M3.models.filter(m=>stageOfSlug(m.book_slug)===g.id).length+MODS.filter(m=>stageOfSlug(m.subject_slug)===g.id).length;return {books:ss.length,lessons:ls.length,done,labs}};
function selectStage(id){if(!C.grades.some(g=>g.id===id))return;const changed=prog.stage!==id;prog.stage=id;if(changed){prog.book=null;AS.lesson=null}save();toast(`تم حفظ مرحلتك: ${stageObj().name}`);stack=[];tab='home';cur={v:'home'};render();scrollTo(0,0)}
function enterApp(){if(prog.stage&&stageObj()){stack=[];tab='home';cur={v:'home'}}else cur={v:'stages'};render();scrollTo(0,0)}
function changeStage(){stack=[];cur={v:'stages',change:true};render();scrollTo(0,0)}

/* ---------- landing ---------- */
function landing(){
  return `<section class="land" aria-label="شاشة الدخول"><canvas id="lcanvas" aria-hidden="true"></canvas><div class="land-vig"></div>
  <div class="land-top"><span class="sysdot"></span><span>SYSTEM ONLINE</span><span class="sp"></span><span>CYBERLAB · 3.0</span></div>
  <div class="land-core" id="lcore" aria-hidden="true"></div>
  <div class="land-body"><div class="eyebrow">IMMERSIVE · COMPUTER LAB</div><h1 class="land-t">مختبر الحاسوب</h1>
   <p class="land-s">فكّك الأجهزة بيدك، المس كل قطعة، وشاهد كيف تعمل — بمجسّمات حقيقية وشرح تقني دقيق، مرتبطاً بكتابك المدرسي.</p>
   <div class="land-feats"><span>مجسّمات تفاعلية</span><span>محاكاة حيّة</span><span>مساعدان ذكيّان</span></div>
   <button class="cta big" onclick="enterApp()">${prog.stage?'متابعة':'ادخل المختبر'} <span aria-hidden="true">›</span></button>
   <div class="land-credit" aria-label="الاعتماد">${esc((DEV&&DEV.credit)||'تصميم وتطوير : محمد عذال')}</div>
   <div class="land-foot">التعليم المهني · الحاسوب وتقنية المعلومات</div></div></section>`}
function landingAfter(){
  const cv=$('#lcanvas');if(!cv)return;const ctx=cv.getContext('2d');let W=0,H=0,dpr=Math.min(devicePixelRatio||1,2),raf=0,t=0;
  const lite=prog.opts.lite||matchMedia('(prefers-reduced-motion:reduce)').matches;
  const N=lite?0:34,P=Array.from({length:N},()=>({x:Math.random(),y:Math.random(),vx:(Math.random()-.5)*.00018,vy:(Math.random()-.5)*.00018,r:Math.random()*1.4+.5}));
  const fit=()=>{const b=cv.getBoundingClientRect();W=b.width;H=b.height;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);draw()};
  function draw(){ctx.clearRect(0,0,W,H);
    // perspective floor grid (the "lab floor") — slowly scrolling lines toward the viewer
    const hy=H*.58,vx=W/2;ctx.lineWidth=1;
    for(let i=-14;i<=14;i++){ctx.strokeStyle=`rgba(34,211,238,${.16-Math.abs(i)*.008})`;ctx.beginPath();ctx.moveTo(vx+i*14,hy);ctx.lineTo(vx+i*W*.14,H);ctx.stroke()}
    for(let k=0;k<12;k++){const f=((k+(t*.0002*60%1))/12),y=hy+(H-hy)*f*f;ctx.strokeStyle=`rgba(59,130,246,${.05+f*.16})`;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
    // drifting nodes joined by faint links
    for(const p of P){p.x=(p.x+p.vx*16+1)%1;p.y=(p.y+p.vy*16+1)%1}
    for(let i=0;i<N;i++){const a=P[i];for(let j=i+1;j<N;j++){const b=P[j],dx=(a.x-b.x)*W,dy=(a.y-b.y)*H,d=Math.hypot(dx,dy);if(d<110){ctx.strokeStyle=`rgba(34,211,238,${.14*(1-d/110)})`;ctx.beginPath();ctx.moveTo(a.x*W,a.y*H);ctx.lineTo(b.x*W,b.y*H);ctx.stroke()}}
      ctx.fillStyle='rgba(125,211,252,.7)';ctx.beginPath();ctx.arc(a.x*W,a.y*H,a.r,0,7);ctx.fill()}}
  const loop=ts=>{t=ts||0;draw();raf=requestAnimationFrame(loop)};
  fit();const ro=new ResizeObserver(fit);ro.observe(cv);if(!lite)raf=requestAnimationFrame(loop);
  scenes.push(()=>{cancelAnimationFrame(raf);ro.disconnect()});
  // the centre piece is a real 3D model (the CPU package GLB), slowly turning; falls back to a glyph without WebGL
  const core=$('#lcore');
  try{const v=new Learn3D.GLViewer(core,null,{theme:{accent:'#22d3ee'}});if(v.failed)throw 0;v.canvas.style.pointerEvents='none';v.setSpec(Learn3D.specFor({levels:{x:{scene:{glb:'cpu'},parts:[]}}},'x'));v.autoRotate=lite?0:.35;
    scenes.push(()=>v.dispose())}catch(e){core.innerHTML=`<span style="color:var(--accent);display:flex;justify-content:center;opacity:.8">${gly('cpu').replace('class="g"','style="width:120px;height:120px"')}</span>`}}

/* ---------- stage selection ---------- */
function stages(){
  const gs=gradesSorted();
  return `<section class="stg"><div class="eyebrow">STEP 01 / SELECT STAGE</div><h2>اختر مرحلتك الدراسية</h2><p class="pg">هذه هي الصفوف الموجودة فعلاً في منهج «الحاسوب وتقنية المعلومات» المحمّل. اختيارك يُحفظ، وتُفتح لك مكتبة هذه المرحلة فقط.</p>
  <div class="stg-list">${gs.map(g=>{const st=stageStyle(g),s=stageStats(g),sel=prog.stage===g.id;
    return `<button class="stg-card ${sel?'sel':''}" style="--sc:${st.c};--sc2:${st.c2}" onclick="selectStage('${g.id}')" aria-label="${esc(g.name)}"><span class="stg-n">${st.n}</span><span class="stg-b"><b>${esc(g.name)}</b><small>${s.books} ${s.books===1?'كتاب':'كتب'} • ${s.lessons} درساً • ${s.labs} مختبر</small>
    <span class="stg-bar"><i style="width:${s.lessons?Math.round(s.done/s.lessons*100):0}%"></i></span><small>${s.done}/${s.lessons} دروس مكتملة</small></span>${sel?'<span class="stg-ok">مرحلتك الحالية</span>':'<span class="stg-go">›</span>'}</button>`}).join('')}</div>
  ${cur.change&&prog.stage?`<button class="btn alt" onclick="enterApp()">إلغاء — البقاء في ${esc(stageObj().name)}</button>`:''}
  <p class="pg" style="margin-top:14px">لا توجد في قاعدة المنهج مراحل متوسطة أو إعدادية؛ المعروض هو ما هو متوفر من الكتب فقط.</p></section>`}

/* ---------- covers: generated visual identity per book (not a scan of the printed cover) ---------- */
function cover(s,big){
  const i=C.subjects.indexOf(s),g=C.grades.find(x=>x.id===s.gradeId),st=stageStyle(g),hue=HUES[i%HUES.length];
  return `<div class="cover ${big?'big':''}" style="--hc:${hue};--hc2:${st.c2}"><svg viewBox="0 0 120 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="cg${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${st.c2}"/><stop offset="1" stop-color="#050a14"/></linearGradient></defs><rect width="120" height="160" fill="url(#cg${i})"/>
  <g stroke="${hue}" stroke-opacity=".28" stroke-width=".8" fill="none"><path d="M0 120h30l8-8h40l8 8h34M0 132h22l10 10h56l10-10h22M60 160v-22"/><circle cx="38" cy="112" r="2"/><circle cx="82" cy="112" r="2"/></g>
  <g transform="translate(36 22) scale(.75)" style="color:${hue}"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 4px ${hue})">${GL[SUBG[s.slug]||'cpu']}</g></g></svg>
  <span class="cv-g">${esc(g.name.replace(/\s*\(.*\)/,''))}</span><b>${esc(s.name)}</b></div>`}
function bookCard(s){const L=lessonsOf[s.id]||[],d=L.filter(l=>(prog.lessons[l.id]||0)>=100).length,chs=(chaptersOf[s.id]||[]).length;
  const has3=M3.models.some(m=>m.book_slug===s.slug),hasL=MODS.some(m=>m.subject_slug===s.slug);
  return `<button class="bk" onclick='go({v:"subject",id:"${s.id}"})' aria-label="${esc(s.name)}">${cover(s)}<span class="bk-i"><b>${esc((C.books.find(b=>b.slug===s.slug)||{}).title||s.name)}</b><small>${chs} فصول • ${L.length} دروس</small><span class="stg-bar"><i style="width:${L.length?Math.round(d/L.length*100):0}%"></i></span><small>${d}/${L.length} مكتملة</small>${has3||hasL?`<span class="tags">${has3?'<span class="tag">3D</span>':''}${hasL?'<span class="tag">LAB</span>':''}</span>`:''}</span></button>`}

/* ---------- library (home) for the selected stage only ---------- */
function stageLabs(){
  const P=[],ml={cpu_cycle:['cpu','SIM','#2a1d5c','rgba(139,92,246,.45)','#a78bfa'],logic_gates:['gate','LAB','#0b3a52','rgba(34,211,238,.4)','#22d3ee'],topologies:['net','LAB','#1a2c5c','rgba(59,130,246,.45)','#60a5fa'],osi_layers:['layers','SIM','#2a1d5c','rgba(139,92,246,.45)','#a78bfa']};
  const GM={system_unit:'board',cpu_lab:'cpu',hdd_lab:'gear',memory_lab:'board',motherboard_lab:'board',cooling_lab:'gear'};
  M3.models.filter(m=>inStage(m.book_slug)).forEach(m=>P.push({go:{v:'m3d',id:m.id},t:m.title,s:m.id==='cpu_lab'?'تفكيك • محاكاة • ALU':'مجسّم حقيقي قابل للتفكيك واللمس',g:GM[m.id]||'cpu',tags:['3D'],c:['#0b3a52','#07101e'],glow:'rgba(34,211,238,.4)',gc:'#22d3ee',key:m.id}));
  MODS.filter(m=>inStage(m.subject_slug)).forEach(m=>{const x=ml[m.id];if(x)P.push({go:{v:'lab',id:m.id},t:m.title,s:m.kind==='osi'?'ارسل بيانات عبر الطبقات':m.kind==='logic_gates'?'بوابات وجداول صدق حيّة':m.kind==='topologies'?'اقطع وصلة وشاهد الأثر':'خطوة بخطوة',g:x[0],tags:[x[1]],c:[x[2],'#07101e'],glow:x[3],gc:x[4],key:m.id})});
  return P}
function home(){
  if(!prog.stage||!stageObj()){cur={v:'stages'};return stages()}
  const g=stageObj(),st=stageStyle(g),ss=stageSubjects(),s=stageStats(g),last=prog.last&&C.lessons.find(l=>l.id===prog.last&&inStage((subj(l.subjectId)||{}).slug));
  const ms=stageMissions(),nm=ms.find(m=>!prog.mis[m.id]),labs=stageLabs();
  return `<header class="hud">${LOGO}<h1>مكتبة ${esc(g.name)}</h1><button class="rank" id="rankpill" aria-label="ملفي" onclick="setTab('profile')">${rankPill()}</button></header>`+
  `<section class="lib-hero" style="--sc:${st.c};--sc2:${st.c2}"><span class="lh-n">${st.n}</span><div><div class="eyebrow">YOUR STAGE</div><b>${esc(g.name)}</b><div class="pg">${s.books} ${s.books===1?'كتاب':'كتب'} • ${s.lessons} درساً • ${s.labs} مختبر</div></div></section>`+
  `<div class="strip"><div><b>${s.done}/${s.lessons}</b><span>دروس</span></div><div><b>${lvlOf(prog.xp)}</b><span>${rankOf(lvlOf(prog.xp))}</span></div><div><b>${ms.filter(m=>prog.mis[m.id]).length}/${ms.length}</b><span>مهام</span></div></div>`+
  (last?`<button class="tile" onclick='go({v:"lesson",id:"${last.id}"})'><span class="ico">☰</span><span><b>تابع: ${esc(last.title)}</b><small>${esc((subj(last.subjectId)||{}).name)} • ${pages(last.pages[0],last.pages[1])}</small></span></button>`:'')+
  `<h3 class="sec">كتب المرحلة<small>${ss.length} ${ss.length===1?'كتاب':'كتب'}</small></h3><div class="shelf">${ss.map(bookCard).join('')}</div>`+
  (labs.length?`<h3 class="sec">مختبرات هذه المرحلة<small>اسحب ›</small></h3><div class="portals">`+labs.map(p=>`<button class="portal" style="--c1:${p.c[0]};--c2:${p.c[1]};--glow:${p.glow};--gc:${p.gc}" onclick='go(${JSON.stringify(p.go)})'>${prog.got['open:'+p.key]?'<span class="done">✓</span>':''}${gly(p.g)}<span><b>${esc(p.t)}</b><small>${esc(p.s)}</small><span class="tags">${p.tags.map(t=>`<span class="tag">${t}</span>`).join('')}</span></span></button>`).join('')+`</div>`:`<div class="glass pg" style="margin-top:12px">لا توجد مختبرات ثلاثية الأبعاد لكتب هذه المرحلة بعد.</div>`)+
  (nm?`<h3 class="sec">مهمتك التالية</h3>${missionTile(nm)}`:'')}
function homeAfter(){}
/* challenges only for the selected stage */
chals=function(){const ms=stageMissions(),g=ms.filter(m=>m.grp==='lab'),p=ms.filter(m=>m.grp==='play'),hasAlu=inStage('microprocessors-g3');
  return hud('التحديات')+`<div class="strip"><div><b>${ms.filter(m=>prog.mis[m.id]).length}/${ms.length}</b><span>مهام منجزة</span></div><div><b>${prog.xp}</b><span>XP</span></div></div>`+
  (g.length?`<h3 class="sec">داخل المجسّمات<small>تُحتسب تلقائياً أثناء الاستكشاف</small></h3>${g.map(missionTile).join('')}`:'')+
  (p.length?`<h3 class="sec">ساحة التحدّي<small>المحاكي يتحقق من الحل</small></h3>${p.map(missionTile).join('')}`:'')+
  (hasAlu?`<h3 class="sec">تحدٍّ جديد كل مرة</h3><button class="tile" onclick='go({v:"chal",id:"aigen"})'><span class="ico" style="background:rgba(139,92,246,.18);color:var(--violet)">◈</span><span><b>ولّد لي تحدياً بالمعلّم الذكي</b><small>يصيغ المعلّم المهمة، ويتحقق محاكي ALU من حلّك</small></span><span class="xp">30 XP</span></button>`:'')+(!ms.length?'<div class="glass pg">لا توجد تحديات لهذه المرحلة بعد.</div>':'')};

/* ================= textbook-bound RAG (same grounding module as the Supabase function) ================= */
const AS={lesson:null,hist:{}};
const idxCache={};
function bookIndex(slug){
  if(idxCache[slug])return idxCache[slug];const s=bySlug(slug),b=C.books.find(x=>x.slug===slug),chunks=[];
  for(const l of lessonsOf[s.id]||[]){if(l.kind==='questions')continue;const ch=C.chapters.find(c=>c.id===l.chapterId);
    l.blocks.forEach((bl,k)=>chunks.push({id:l.id+'#'+k,text:bl.t.replace(/\s*\n\s*/g,' '),pageStart:bl.p[0],pageEnd:bl.p[1],bookTitle:(b||s).title||s.name,chapterTitle:ch?ch.title:null,chapterNumber:ch?ch.n:null,sectionTitle:l.title}))}
  return idxCache[slug]=new Grounding.Index(chunks)}
const citeLine=c=>`${c.book}${c.chapter?' — '+c.chapter:''}${c.section?' — '+c.section:''} — ص ${c.pages}`;
/** Textbook-bound answer. Scope = ONE book (slug). Order of defence: (1) retrieve only inside that book, (2) refuse before the model if the book has nothing relevant,
 *  (3) the model must return verbatim evidence quotes, (4) quotes are verified against the retrieved passage, citations are rebuilt from the passages. */
async function askGrounded({slug,question,pages:pg,lab,extra,retrieveOnly}){
  /* PWA: the server decides (it has the whole book and the conversation, so a follow-up such as «وما وظيفته؟» is understood); one conversation per lesson */
  if(window.Remote&&Remote.on&&!retrieveOnly){const ck=slug+':'+(pg||[]).join('-'),cv=AS.rmConv=AS.rmConv||{};
    if(!cv[ck]&&Remote.signedIn()){try{const l=cur&&cur.v==='lesson'&&C.lessons.find(x=>x.id===cur.id);const c=await Remote.chatStore().create({kind:'study',title:'درس: '+((l&&l.title)||(bySlug(slug)||{}).name||'').slice(0,40),scope:{slug,label:(bySlug(slug)||{}).name||'',lesson:l?l.id:null}});cv[ck]=c.id}catch(e){}}
    const r=await rmAcademic({slug,text:question,pages:pg,convId:cv[ck]});if(r.conv)cv[ck]=r.conv;
    return {status:r.status==='answered'?'answered':(r.status||'other'),answer:(r.meta&&r.meta.label&&r.status!=='answered'?'〔'+r.meta.label+'〕\n':'')+r.text,citations:r.citations||[],understood:r.meta&&r.meta.understood||null}}
  const idx=bookIndex(slug),ex=(extra||[]).map(e=>({chunk:{id:'v:'+e.id,text:e.text,pageStart:e.page,pageEnd:e.page,bookTitle:e.book,chapterTitle:null,chapterNumber:null,sectionTitle:null},score:99}));
  const g=Grounding.gateU(idx,question,lab||null,pg||null,ex.map(e=>e.chunk.text));   // understands dialect/typos, tries synonyms, only then gives up
  const understood=g.u.rewritten!==question?g.u.rewritten:null;
  if(!g.ok)return {status:'abstained',answer:ABSTAIN,citations:[],retrieved:g.hits.length,understood,needsContext:g.u.needsContext};
  if(retrieveOnly)return {status:'retrieved',hit:{text:g.hits[0].chunk.text,cite:Grounding.citationOf(g.hits[0].chunk)},understood};   // used by self-check challenges: the closest passage, no model call
  const hits=ex.concat(g.hits).slice(0,6);
  const sample=await claude.use('sample');if(!sample)return {status:'unavailable',answer:'المساعد الذكي متاح عند فتح الصفحة داخل Claude.',citations:[]};
  const {system,user}=Grounding.buildPrompt(g.u.rewritten,hits,Grounding.labNote(lab||null));
  const r=await sample([{role:'user',content:system+'\n\n'+user}],{cache:false,modelTier:'quick'});
  const res=Grounding.finalize(r.text||'',hits);res.retrieved=hits.length;res.understood=understood;return res}
const fmtAnswer=r=>(r.understood?'↳ فهمتُ سؤالك: «'+r.understood+'»\n\n':'')+(r.status==='answered'?r.answer+'\n\n📖 المصدر:\n'+r.citations.map(c=>'• '+citeLine(c)).join('\n'):r.answer);
const slugOfLabModel=m=>m.book_slug;
/** Technical Lab Assistant (mode "lab"): general technical knowledge, NOT tied to the books, separate history. Same prompt module as the Edge Function. */
async function labTutor(ctx,q,api,hist,onText){
  const sample=await claude.use('sample');if(!sample)return 'المساعد الذكي متاح عند فتح الصفحة داخل Claude.';
  const sel=ctx.selected,fl=sel&&sel.workingFlow;
  const lc=Grounding.sanitizeLabCtx({selected:sel?{ar:sel.ar,en:sel.en,workingFlow:fl?fl.steps:[],facts:(sel.verifiedFacts||[]).map(f=>f.text)}:null,level:{title:ctx.level&&ctx.level.title,path:ctx.level&&ctx.level.path},
    simulation:ctx.simulation&&ctx.simulation.label?{label:ctx.simulation.label}:null,simulations:(ctx.availableSimulations||[]).map(x=>x.title),studentLevel:ctx.studentLevel});
  const u=Grounding.understand(q,{selected:lc.selected});
  if(u.needsContext)return 'اضغط على قطعة في المجسّم أولاً، أو اكتب اسمها في سؤالك (مثلاً: كيف يعمل المبرد؟).';
  const turns=[];(hist||[]).filter(h=>h&&h.q&&h.a).slice(-4).forEach(h=>{turns.push({role:'user',content:h.q});turns.push({role:'assistant',content:h.a})});
  const m=Grounding.buildLabMessages(q,u,lc,Grounding.sanitizeHistory(turns)),msgs=m.messages.map(x=>({role:x.role,content:x.content}));
  msgs[0]={role:'user',content:m.system+'\n\n---\n\n'+msgs[0].content};
  const r=await sample(msgs,{cache:false,modelTier:'default',onText:t=>{if(onText&&t&&t.text)onText(t.text)}});
  return (r.text||'').trim()}
askTutor=labTutor;
/* lesson companion: same pipeline, scope = this lesson's book, lesson pages boosted */
askL=async function(q){
  const inp=$('#lq');q=(q||inp.value||'').trim();if(!q||busyL)return;inp.value='';busyL=true;chatAdd('me',q);const b=chatAdd('ai','أبحث في الكتاب…');
  try{const l=C.lessons.find(x=>x.id===cur.id),s=subj(l.subjectId);const r=await askGrounded({slug:s.slug,question:q,pages:l.pages});b.textContent=fmtAnswer(r);(cur.hist=cur.hist||[]).push({q,a:r.answer})}
  catch(e){b.textContent=e&&e.code==='not_granted'?'لم تُمنح صلاحية المعلّم الذكي.':e&&e.code==='rate_limited'?'طلبات كثيرة الآن. انتظر قليلاً.':'تعذّر الوصول إلى المعلّم الذكي الآن.'}
  busyL=false};

/* ---------- assistant tab: the student picks the book; knowledge scope = that book ---------- */
function curBook(){const ss=stageSubjects();let s=ss.find(x=>x.slug===prog.book);if(!s){s=ss[0];prog.book=s&&s.slug}return s}
function setBook(slug){if(!inStage(slug))return;prog.book=slug;AS.lesson=null;save();render()}
function setAsLesson(v){AS.lesson=v||null;render()}
function assistant(){
  if(!prog.stage||!stageObj()){cur={v:'stages'};return stages()}
  const s=curBook(),g=stageObj(),L=lessonsOf[s.id]||[],hist=AS.hist[s.slug]=AS.hist[s.slug]||[],b=C.books.find(x=>x.slug===s.slug)||{};
  const les=AS.lesson?L.find(l=>l.id===AS.lesson):null;
  return hud('المساعد الدراسي')+
  `<section class="glass scope"><div class="eyebrow" style="color:var(--violet)">مساعد دراسي · من الكتاب فقط</div><b>${esc(b.title||s.name)}</b><div class="pg">${esc(g.name)} • المصدر الوحيد لإجابات المساعد${les?` • التركيز على: ${esc(les.title)}`:''}</div>
   <div class="chips">${stageSubjects().map(x=>`<button class="pill ${x.slug===s.slug?'sel':''}" onclick="setBook('${x.slug}')">${esc(x.name)}</button>`).join('')}</div>
   <label class="row" style="margin-top:8px"><span class="pg">الدرس:</span><select class="inp" onchange="setAsLesson(this.value)"><option value="">كل الكتاب</option>${L.filter(l=>l.blocks.length).map(l=>`<option value="${l.id}" ${l.id===AS.lesson?'selected':''}>${esc(l.title)} (${pages(l.pages[0],l.pages[1])})</option>`).join('')}</select></label></section>`+
  `<section class="glass companion"><div class="chat" id="chat" style="max-height:none">${hist.map(m=>`<div class="msg ${m.k}">${esc(m.t)}</div>`).join('')||`<div class="pg">اسأل عن أي موضوع في «${esc(b.title||s.name)}». لن أستعمل غير نصّ هذا الكتاب، وإن لم أجد المعلومة فيه سأقول ذلك صراحةً.</div>`}</div>
   <div class="row" style="margin:8px 0"><button class="pill" onclick="asAsk('ما أهم ما يتناوله هذا الدرس؟')" ${les?'':'disabled'}>لخّص الدرس</button><button class="pill" onclick="asAsk('اشرح لي أبرز مصطلحات هذا الموضوع.')" ${les?'':'disabled'}>المصطلحات</button></div>
   <div class="row"><input class="inp" id="asq" placeholder="اسأل عن ${esc(s.name)}…" onkeydown="if(event.key==='Enter')asAsk()"><button class="btn" onclick="asAsk()">أرسل</button></div></section>
   <div class="warn">الإجابات تُبنى من مقاطع الكتاب المسترجعة ومعها اقتباسات يتحقق التطبيق من وجودها حرفياً في الصفحة المذكورة. نص الكتاب مستخرج آلياً (OCR) وقد يحتوي أخطاء.</div>`}
let asBusy=false;
async function asAsk(q){
  const inp=$('#asq');q=(q||(inp&&inp.value)||'').trim();if(!q||asBusy)return;if(inp)inp.value='';const s=curBook(),hist=AS.hist[s.slug]=AS.hist[s.slug]||[],c=$('#chat');
  if(c&&c.querySelector('.pg')&&!hist.length)c.innerHTML='';hist.push({k:'me',t:q});chatAdd('me',q);const bub=chatAdd('ai','أبحث في الكتاب…');asBusy=true;
  try{const les=AS.lesson&&(lessonsOf[s.id]||[]).find(l=>l.id===AS.lesson);const r=await askGrounded({slug:s.slug,question:q,pages:les?les.pages:null});const t=fmtAnswer(r);bub.textContent=t;hist.push({k:'ai',t})}
  catch(e){const t=e&&e.code==='not_granted'?'لم تُمنح صلاحية المعلّم الذكي.':e&&e.code==='rate_limited'?'طلبات كثيرة الآن. انتظر قليلاً.':'تعذّر الوصول إلى المعلّم الذكي الآن.';bub.textContent=t;hist.push({k:'ai',t})}
  asBusy=false}

/* ---------- lab mount (v3 engine) + lesson hero ---------- */
m3dAfter=function(){const m=M3.models.find(x=>x.id===cur.id),s=bySlug(m.book_slug),b=C.books.find(x=>x.slug===m.book_slug)||{};
  live=Learn3D.mount($('#m3d-root'),m,{tutor:askTutor,chat:window.labChatOpts&&window.labChatOpts(),tutorLabel:'مساعد المختبر التقني',tutorBasis:'معرفة تقنية عامة',theme:{accent:'#22d3ee'},onEvent:labEvent,lesson:{book:b.title||(s&&s.name),title:cur.lessonTitle||null},
    onOpenModel:id=>{if(M3.models.some(x=>x.id===id))go({v:'m3d',id})},catalog:M3.catalog||[],thumbUrl:it=>'thumbs/'+it.thumb+'.jpg',startLevel:cur.level,
    onPickItem:it=>{if(M3.models.some(x=>x.id===it.model)){const keep=cur.lessonTitle;go({v:'m3d',id:it.model,level:it.level,lessonTitle:keep});window.scrollTo({top:0,behavior:'smooth'})}}})};
const _lessonAfter=lessonAfter;
lessonAfter=function(){const l=C.lessons.find(x=>x.id===cur.id),m=L3(l);
  if(m.length&&$('#lscene')&&!prog.opts.lite){try{const v=new Learn3D.GLViewer($('#lscene'),null,{theme:{accent:'#22d3ee'}});if(!v.failed){v.canvas.style.pointerEvents='none';const sp=Learn3D.specFor(m[0],m[0].root);if(sp){v.setSpec(sp);v.autoRotate=.3}scenes.push(()=>v.dispose())}}catch(e){}}
  if($('#brief'))briefRender()};
const _m3d=m3d;
m3d=function(){const m=M3.models.find(x=>x.id===cur.id),ms=cur.mission&&missionById(cur.mission),b=C.books.find(x=>x.slug===m.book_slug)||{};
  return bar(m.title)+`<div class="pg" style="margin:0 0 4px">المصدر: ${esc(b.title||'')} — ${pages(m.pages[0],m.pages[1])}</div>`+(ms?`<div class="objective">◎ ${esc(ms.d)}</div>`:'')+`<div id="m3d-root"></div>`};
/* start */
cur={v:'landing'};
