/* ================= v14: «التحديات» — one simple format: multiple choice (MCQ) =================
   Every question comes from the book data already in challenges.json; nothing is invented:
   - mcq / fill  → as they are (options + answer from the book quiz / text)
   - tf          → «صحيحة / خاطئة»
   - match       → one question per pair: «أي وصف يطابق X؟» (the options are the other descriptions of the same set)
   - order       → «ما الخطوة الأولى في …؟» (the options are the steps of the same set)
   - locate3d    → «أي قطعة يصفها الكتاب: «…»؟» (the options are other parts of the same 3-D model)
   Options are shuffled per question (stable). Tap an option → right/wrong at once + a short explanation + the book page.
   «تلميح» helps WITHOUT giving the answer: 1) the page and the book sentence with the answer words hidden, 2) and 3) remove one wrong option each (never below two options).
   Open / practical exercises (no options) stay available as «تمارين الكتاب» in the previous player; the missions and history segments are unchanged. */
const MQ_SIZE=10;
const mqStr=s=>String(s==null?'':s).trim();
const mqShort=(t,n)=>{t=mqStr(t).replace(/\s+/g,' ');return t.length>n?t.slice(0,n-1).replace(/\s+\S*$/,'')+'…':t};
let MQ_POOL=null,MQ_GEN=-1;
function mqBuild(){
  if(MQ_POOL&&MQ_GEN===prog.ch.gen.length)return MQ_POOL;MQ_GEN=prog.ch.gen.length;const out=[];const base=it=>({src:it.id,origin:it.origin,bookSlug:it.bookSlug,lessonId:it.lessonId,chapterId:it.chapterId,subjectId:it.subjectId,gradeId:it.gradeId,diff:it.diff||2,xp:it.xp||8,source:it.source||{},page:(it.source&&it.source.page)||it.page});
  const byModel={};CH.forEach(it=>{if(it.type==='locate3d'&&it.answerLabel)(byModel[it.model]=byModel[it.model]||new Set()).add(it.answerLabel)});
  chAll().forEach(it=>{
    if((it.type==='mcq'||it.type==='fill')&&Array.isArray(it.options)&&it.options.length>=2&&Number.isInteger(it.answer))
      out.push(Object.assign(base(it),{id:it.id,kind:it.type,stem:it.stem,options:it.options.map(mqStr),answer:it.answer,why:it.explanation}));
    else if(it.type==='tf'&&typeof it.answer==='boolean')
      out.push(Object.assign(base(it),{id:it.id,kind:'tf',stem:it.stem,options:['صحيحة','خاطئة'],answer:it.answer?0:1,why:it.explanation,fixed:true}));
    else if(it.type==='match'&&Array.isArray(it.pairs)&&it.pairs.length>=3)
      it.pairs.forEach((p,k)=>out.push(Object.assign(base(it),{id:it.id+'#m'+k,kind:'match',stem:`أي وصف من الكتاب يطابق «${mqStr(p[0])}»؟`,options:it.pairs.map(q=>mqShort(q[1],160)),answer:k,why:`«${mqStr(p[0])}»: ${mqStr(p[1])}`,xp:Math.max(4,Math.round((it.xp||10)/2))})));
    else if(it.type==='order'&&Array.isArray(it.items)&&it.items.length>=3){
      const topic=mqStr(it.stem).replace(/^رتّب\s*(مراحل|خطوات)?\s*/,'').replace(/\s*من الأولى إلى الأخيرة\s*$/,'');
      out.push(Object.assign(base(it),{id:it.id+'#first',kind:'order',stem:`ما الخطوة الأولى في: ${topic}؟`,options:it.items.map(mqStr),answer:0,why:`الترتيب الصحيح: ${it.items.map(mqStr).join(' ← ')}`}))}
    else if(it.type==='locate3d'&&it.answerLabel&&byModel[it.model]&&byModel[it.model].size>=3){
      const others=[...byModel[it.model]].filter(x=>x!==it.answerLabel);const pick=shuffled(others,it.id).slice(0,3).map(p=>p[0]);
      const q=mqStr((it.source&&it.source.quote)||it.stem.replace(/^[^«]*«|»$/g,''));
      out.push(Object.assign(base(it),{id:it.id+'#q',kind:'part',stem:`أي قطعة يصفها الكتاب بهذه العبارة: «${mqShort(q,220)}»؟`,options:[it.answerLabel].concat(pick),answer:0,why:it.explanation,model:it.model}))}
  });
  /* stable shuffle of the options (the book often lists the right answer first); true/false keeps its natural order */
  out.forEach(q=>{if(q.fixed){q.order=q.options.map((_,i)=>i);return}q.order=shuffled(q.options.map((_,i)=>i),'o'+q.id).map(p=>p[0])});
  return MQ_POOL=out}
const mqById=id=>mqBuild().find(q=>q.id===id);
const mqStage=()=>mqBuild().filter(q=>q.gradeId===prog.stage);
let MQF={subject:''};
const mqScope=()=>mqStage().filter(q=>!MQF.subject||q.subjectId===MQF.subject);
const mqOk=id=>!!(prog.ch.done[id]&&prog.ch.done[id].ok);
const mqExercises=()=>chStage().filter(x=>(x.type==='open'||x.type==='task')&&(!MQF.subject||x.subjectId===MQF.subject));

/* ---------- the tab ---------- */
function mqTab(){
  if(!prog.stage||!stageObj()){cur={v:'stages'};return stages()}
  const seg=CF.seg==='ch'?'q':CF.seg;
  const head=hud('التحديات')+`<div class="seg" role="tablist">${[['q','الأسئلة'],['mis','المهام'],['hist','السجل']].map(([k,t])=>`<button role="tab" aria-selected="${seg===k}" onclick="CF.seg='${k}';render()">${t}</button>`).join('')}</div>`;
  if(seg==='mis')return head+_missionsView().replace(/^<header class="hud">[\s\S]*?<\/header>/,'');
  if(seg==='hist')return head+mqHistory();
  const all=mqStage(),sc=mqScope(),done=sc.filter(q=>mqOk(q.id)).length,left=sc.length-done;
  const subs=stageSubjects().filter(s=>all.some(q=>q.subjectId===s.id));
  const wrong=[...new Set(prog.ch.hist.filter(h=>!h.ok&&mqById(h.id)&&!mqOk(h.id)).map(h=>h.id))].filter(id=>{const q=mqById(id);return q&&q.gradeId===prog.stage&&(!MQF.subject||q.subjectId===MQF.subject)});
  const ex=mqExercises();
  return head+`<section class="glass mqhero"><div class="mqring">${(()=>{const f=sc.length?done/sc.length:0;return `<svg viewBox="0 0 80 80" width="76" height="76" aria-hidden="true">${ring(f,34,6,'#22d3ee')}<text x="40" y="46" text-anchor="middle" font-size="17" font-family="JetBrains Mono,monospace" fill="currentColor">${Math.round(f*100)}%</text></svg>`})()}</div>
     <div class="mqhtx"><b>أسئلة اختيار من متعدد من كتبك</b><span>${done} من ${sc.length} سؤالاً أُجيب عنها صحيحاً${MQF.subject?' في هذه المادة':''}</span><span class="mqxp">${prog.xp} XP</span></div></section>
   <div class="mqsubs" role="radiogroup" aria-label="المادة"><button role="radio" aria-checked="${!MQF.subject}" class="pill ${!MQF.subject?'sel':''}" onclick="MQF.subject='';render()">كل المواد</button>${subs.map(s=>`<button role="radio" aria-checked="${MQF.subject===s.id}" class="pill ${MQF.subject===s.id?'sel':''}" onclick="MQF.subject='${s.id}';render()">${esc(s.name)} <small>${all.filter(q=>q.subjectId===s.id).length}</small></button>`).join('')}</div>
   ${sc.length?`<button class="cta mqgo" id="mq-start" onclick="mqStart()">${left?`ابدأ: ${Math.min(MQ_SIZE,left)} أسئلة`:'أعد الأسئلة (أجبت عنها كلها)'}</button>`:`<div class="glass pg">لا توجد أسئلة جاهزة لهذه المادة بعد.</div>`}
   ${wrong.length?`<button class="btn alt mqgo" id="mq-wrong" onclick="mqStart(${JSON.stringify(wrong.slice(0,MQ_SIZE)).replace(/"/g,'&quot;')})">راجع أخطاءك (${wrong.length})</button>`:''}
   <ul class="mqhow"><li>اختر إجابة واحدة، فتظهر صحتها فوراً مع تفسير قصير وصفحة الكتاب.</li><li>زر «تلميح» يساعدك دون أن يكشف الإجابة: أولاً مكان المعلومة في الكتاب، ثم يحذف خياراً خاطئاً في كل مرة.</li><li>كل الأسئلة من نصوص كتب مرحلتك (${esc(stageObj().name.replace(/\s*\(.*\)/,''))}).</li></ul>
   ${ex.length?`<button class="pill mqex" onclick="startSession(false,${JSON.stringify(ex.slice(0,8).map(x=>x.id)).replace(/"/g,'&quot;')})">تمارين الكتاب المقالية والعملية (${ex.length}) ›</button>`:''}
   ${typeof aiGenBox==='function'&&MQF.subject?(CF.subject=MQF.subject,aiGenBox()):''}`}
function mqHistory(){
  const h=prog.ch.hist.slice(0,60);
  if(!h.length)return `<div class="glass pg">لم تُجب عن أي سؤال بعد. ابدأ من «الأسئلة» وسيظهر سجلّك هنا.</div>`;
  const ok=prog.ch.hist.filter(x=>x.ok).length;
  return `<div class="strip"><div><b>${prog.ch.hist.length}</b><span>إجابة</span></div><div><b>${ok}</b><span>صحيحة</span></div><div><b>${Math.round(100*ok/prog.ch.hist.length)}%</b><span>الدقّة</span></div></div><div class="chlist">${h.map(x=>{const q=mqById(x.id),it=q?null:chById(x.id);const st=q?q.stem:it?it.stem:'سؤال محذوف';
    return `<button class="chrow ${x.ok?'ok':'bad'}" ${q?`onclick="mqStart(['${x.id}'])"`:it?`onclick="startSession(false,['${x.id}'])"`:'disabled'}><i>${x.ok?'✓':'✗'}</i><span><b>${esc(mqShort(st,90))}</b><small>${new Date(x.at).toLocaleDateString('ar-IQ')} · ${x.hints?'بتلميح · ':''}${x.xp?'+'+x.xp+' XP':'بلا نقاط'}</small></span><em>↻</em></button>`}).join('')}</div>`}

/* ---------- the session ---------- */
let MQ=null;
function mqStart(ids){
  let q=ids&&ids.length?ids.filter(id=>mqById(id)):null;
  if(!q){const sc=mqScope(),fresh=sc.filter(x=>!mqOk(x.id)),pool=fresh.length?fresh:sc;q=shuffled(pool.map(x=>x.id),'s'+Date.now()).map(p=>p[0]).slice(0,MQ_SIZE)}
  if(!q.length){toast('لا توجد أسئلة في هذا النطاق');return}
  MQ={queue:q,i:0,res:[],xp:0,st:null};mqOpen();go({v:'mqplay'})}
function mqOpen(){const q=mqById(MQ.queue[MQ.i]);MQ.st={q,picked:null,hint:0,gone:[]}}
function mqplay(){
  if(!MQ)return mqTab();if(MQ.done)return mqSummary();
  const s=MQ.st,q=s.q,n=MQ.queue.length,ans=s.picked!=null;
  const opts=q.order.filter(i=>!s.gone.includes(i)||ans);
  return `<header class="hud"><button class="ib" aria-label="إنهاء" onclick="mqQuit()">✕</button><h1>سؤال ${MQ.i+1} من ${n}</h1><span class="cpx">+${mqGain(q,s)} XP</span></header>
  <div class="cpbar" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${MQ.i}"><i style="width:${Math.round(100*MQ.i/n)}%"></i></div>
  <section class="glass cpcard mqcard"><div class="mqsubj">${esc((subj(q.subjectId)||{}).name||'')}${q.page?` · ص ${q.page}`:''}</div>
   <p class="cpstem" dir="auto" id="mq-stem">${esc(q.stem)}</p>
   <div class="opts mqopts ${q.fixed?'two':''}" role="group" aria-label="الخيارات">${opts.map((i,k)=>{const cls=ans?(i===q.answer?'right':i===s.picked?'wrong':'dim'):'';
     return `<button class="opt mqopt ${cls}" data-i="${i}" ${ans?'disabled':''} onclick="mqPick(${i})" dir="auto"><span class="mqk" aria-hidden="true">${q.fixed?'':'أبجد'[k]||k+1}</span><span class="mqt">${esc(q.options[i])}</span>${ans&&i===q.answer?'<span class="mqm" aria-label="الإجابة الصحيحة">✓</span>':ans&&i===s.picked?'<span class="mqm" aria-label="إجابتك">✗</span>':''}</button>`}).join('')}</div>
   ${!ans&&s.hint?mqHintHtml(q,s):''}
   ${ans?mqResult(q,s):''}</section>
  <div class="row cpact">${ans?`<button class="cta" style="flex:1" id="mq-next" onclick="mqNext()">${MQ.i+1>=n?'النتيجة':'التالي ›'}</button>`:
    `<button class="btn alt mqhint" id="mq-hint" onclick="mqHint()" ${mqHintLeft(q,s)?'':'disabled'}>💡 تلميح${s.hint?` (${s.hint})`:''}</button><button class="pill" onclick="mqSkip()">تخطَّ</button>`}</div>`}
const mqWrongLeft=(q,s)=>q.options.length-1-s.gone.length;
const mqHintLeft=(q,s)=>s.hint===0||(!q.fixed&&mqWrongLeft(q,s)>1);
const mqGain=(q,s)=>s.hint?Math.max(1,Math.round(q.xp/2)):q.xp;
/** hint 1: where to look + the book sentence with the answer words hidden; hints 2+: one wrong option removed each time (at least two options always stay) */
function mqHint(){if(!MQ||!MQ.st)return;const s=MQ.st,q=s.q;if(s.picked!=null||!mqHintLeft(q,s))return;
  if(s.hint>0){const wrong=q.order.filter(i=>i!==q.answer&&!s.gone.includes(i));const drop=shuffled(wrong,'h'+q.id+s.hint)[0][0];s.gone.push(drop)}
  s.hint++;render()}
function mqMask(q){const src=q.source||{};let t=mqStr(src.quote);if(!t)return '';
  const hide=[q.options[q.answer]].concat(q.kind==='match'?[]:[]).map(mqStr).filter(Boolean);
  let masked=t,hit=false;
  hide.forEach(a=>{const words=a.split(/\s+/).filter(w=>w.replace(/[()«»"',.،:]/g,'').length>=3);words.forEach(w=>{const k=w.replace(/[()«»"',.،:؟?]/g,'');if(k.length<3)return;const re=new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g');if(re.test(masked)){hit=true;masked=masked.replace(re,'＿＿＿')}})});
  if(q.kind==='tf'||q.kind==='part')return ''; /* tf: the sentence would decide it by itself; part: the sentence is already the question */
  if(!hit&&q.kind!=='match')return ''; /* nothing could be hidden safely: show only where to look */
  return mqShort(masked,260)}
const mqNA=t=>smNorm(t).replace(/[^\u0621-\u064aa-z0-9 ]/g,' ');
const mqLeaks=(txt,q)=>{const n=' '+mqNA(txt)+' ';return mqNA(q.options[q.answer]).split(/\s+/).filter(w=>w.replace(/^ال/,'').length>=3).some(w=>n.includes(w.replace(/^ال/,'')))};
function mqHintHtml(q,s){const src=q.source||{},m=mqMask(q);let les=q.lessonId&&C.lessons.find(l=>l.id===q.lessonId);if(les&&mqLeaks(les.title,q))les=null; /* a lesson title that names the answer would give it away */
  const where=`راجع ${src.book?'«'+esc(src.book)+'»':'الكتاب'}${src.page?` ص ${src.page}`:''}${les?` — درس «${esc(les.title)}»`:''}.`;
  const tip=q.kind==='tf'?' اقرأ العبارة كلمةً كلمة وقارنها بنص الكتاب في تلك الصفحة: قد تغيّر كلمةٌ واحدة معناها.':q.kind==='part'?' فكّر في وظيفة القطعة الموصوفة، لا في شكلها.':q.kind==='order'?' اسأل نفسك: ما الذي يجب أن يحدث قبل أي شيء آخر؟':'';
  return `<div class="mqhintbox" role="note"><b>💡 تلميح</b><p>${where}${tip}</p>${m?`<blockquote dir="auto">${esc(m)}</blockquote><small class="pg">أُخفيت كلمات الإجابة من نص الكتاب.</small>`:''}${s.gone.length?`<small class="pg">حُذف ${s.gone.length===1?'خيار خاطئ':s.gone.length+' خيارات خاطئة'}.</small>`:''}<small class="pg">استعمال التلميح يمنحك نصف النقاط.</small></div>`}
function mqPick(i){if(!MQ||!MQ.st)return;const s=MQ.st,q=s.q;if(s.picked!=null||s.gone.includes(i))return;s.picked=i;const ok=i===q.answer;s.ok=ok;
  const first=!mqOk(q.id);let gain=0;if(ok&&first){gain=mqGain(q,s);const b=lvlOf(prog.xp);prog.xp+=gain;toast(`+${gain} XP`);const a=lvlOf(prog.xp);if(a>b)toast(`ارتقيت إلى المستوى ${a}: ${rankOf(a)}`,true)}
  s.gain=gain;s.first=first;MQ.xp+=gain;MQ.res.push({id:q.id,ok,hints:s.hint});
  const d=prog.ch.done[q.id]=prog.ch.done[q.id]||{tries:0,ok:false};d.tries++;d.ok=d.ok||ok;d.last=Date.now();
  prog.ch.hist.unshift({id:q.id,ok,xp:gain,at:Date.now(),t:'mcq',hints:s.hint});prog.ch.hist=prog.ch.hist.slice(0,300);
  checkAch();save();hudRefresh();render();const r=$('#mq-res');if(r&&r.scrollIntoView)r.scrollIntoView({block:'nearest',behavior:'smooth'})}
function mqResult(q,s){const src=q.source||{};
  return `<div class="cpres ${s.ok?'ok':'no'}" id="mq-res" role="status"><b>${s.ok?'إجابة صحيحة ✓':'إجابة غير صحيحة ✗'}</b>${s.gain?`<b class="gain">+${s.gain} XP</b>`:s.ok&&!s.first?'<small class="pg">أُجيب عنه سابقاً</small>':''}</div>
   ${s.ok?'':`<p class="mqright">الإجابة الصحيحة: <b dir="auto">${esc(q.options[q.answer])}</b></p>`}
   ${q.why?`<p class="cpexp" dir="auto">${esc(mqShort(q.why.replace(/^الكتاب:\s*/,''),260))}</p>`:''}
   ${src.page?`<div class="mqsrc">📖 ${esc(src.book||'')} — ص ${src.page}${q.lessonId?` <button class="link" onclick="mqLesson()">افتح الدرس</button>`:''}</div>`:''}`}
function mqSkip(){if(!MQ||!MQ.st)return;const q=MQ.st.q;MQ.res.push({id:q.id,ok:false,skipped:true});mqNext()}
function mqNext(){MQ.i++;if(MQ.i>=MQ.queue.length){MQ.done=true;render();return}mqOpen();render();scrollTo(0,0)}
function mqQuit(){MQ=null;CF.seg='q';if(cur.v==='mqplay')back()}
function mqLesson(){const q=MQ.st.q,l=q.lessonId&&C.lessons.find(x=>x.id===q.lessonId);if(l)go({v:'lesson',id:l.id})}
function mqSummary(){const ok=MQ.res.filter(r=>r.ok).length,n=MQ.res.length,bad=MQ.res.filter(r=>!r.ok);
  return `<header class="hud"><button class="ib" aria-label="إغلاق" onclick="mqQuit()">✕</button><h1>النتيجة</h1><span class="cpx">+${MQ.xp} XP</span></header>
  <section class="glass cpsum"><svg viewBox="0 0 80 80" width="120" height="120">${ring(n?ok/n:0,34,6,'#22d3ee')}<text x="40" y="47" text-anchor="middle" font-size="22" font-family="JetBrains Mono,monospace" fill="currentColor">${ok}/${n}</text></svg>
  <div><b>${ok===n&&n?'أداء كامل!':ok>=n/2?'أحسنت':'تحتاج مراجعة'}</b><p class="pg">${n?Math.round(100*ok/n):0}% صحيحة · ${MQ.xp} نقطة خبرة</p></div></section>
  ${bad.length?`<h3 class="sec">للمراجعة</h3><div class="chlist">${bad.map(r=>{const q=mqById(r.id);return `<div class="chrow bad"><i>✗</i><span><b>${esc(mqShort(q.stem,100))}</b><small>الإجابة: ${esc(mqShort(q.options[q.answer],80))}${q.source&&q.source.page?' · ص '+q.source.page:''}</small></span></div>`}).join('')}</div>`:''}
  <div class="row" style="margin-top:12px">${bad.length?`<button class="cta" style="flex:1" id="mq-retry" onclick="mqStart(${JSON.stringify(bad.map(r=>r.id)).replace(/"/g,'&quot;')})">أعد الخاطئة</button>`:''}<button class="btn alt" style="flex:1" onclick="mqQuit()">عودة</button></div>`}

/* ---------- wiring: the challenges tab is now the MCQ tab (the previous player stays for the book's open/practical exercises and the 3-D locate missions) ---------- */
chals=mqTab;
window.EXTRA_VIEWS=Object.assign(window.EXTRA_VIEWS||{},{mqplay,chals:mqTab});
