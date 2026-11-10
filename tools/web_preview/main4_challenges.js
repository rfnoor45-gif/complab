/* ================= v4: challenges built from the books ================= */
const CH=D.chal.items;
prog.ch=prog.ch||{};prog.ch.done=prog.ch.done||{};prog.ch.hist=prog.ch.hist||[];prog.ch.gen=prog.ch.gen||[];
const chAll=()=>CH.concat(prog.ch.gen);
const chById=id=>chAll().find(x=>x.id===id);
const TM={mcq:['اختيار من متعدد','☰'],fill:['أكمل الفراغ','▭'],tf:['صح أم خطأ','⇄'],order:['رتّب الخطوات','⇅'],match:['مطابقة','⇋'],locate3d:['حدّد في المجسّم','◎'],open:['سؤال تطبيقي','✎'],task:['تطبيق عملي','⚙']};
const ORIGIN={book_quiz:'سؤال من الكتاب',book_exercise:'تمرين من الكتاب',curated_lab:'مبني على نص موثّق من الكتاب',generated:'مولَّد من نص الكتاب',ai_verified:'مولَّد بالذكاء الاصطناعي · اقتباسه مُتحقَّق منه'};
const DIFF=['','سهل','متوسط','صعب'];
let CF={subject:'',chapter:'',lesson:'',diff:0,seg:'ch',open:false};
const chStage=()=>chAll().filter(x=>x.gradeId===prog.stage);
const chScope=()=>chStage().filter(x=>(!CF.subject||x.subjectId===CF.subject)&&(!CF.chapter||x.chapterId===CF.chapter)&&(!CF.lesson||x.lessonId===CF.lesson)&&(!CF.diff||x.diff===CF.diff));
const chOk=id=>!!(prog.ch.done[id]&&prog.ch.done[id].ok);
function rngOf(seed){let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h+=0x6D2B79F5;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const shuffled=(a,seed)=>{const r=rngOf(seed),x=a.map((v,i)=>[v,i]);for(let i=x.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[x[i],x[j]]=[x[j],x[i]]}return x};

/* ---------- tab: challenges / missions / history ---------- */
const _missionsView=chals;                 // the previous tab (lab missions + generated ALU challenge) is kept as the "المهام" segment
function chalsTab(){
  if(!prog.stage||!stageObj()){cur={v:'stages'};return stages()}
  const seg=CF.seg;
  const head=hud('التحديات')+`<div class="seg" role="tablist">${[['ch','التحديات'],['mis','المهام'],['hist','السجل']].map(([k,t])=>`<button role="tab" aria-selected="${seg===k}" onclick="CF.seg='${k}';render()">${t}</button>`).join('')}</div>`;
  if(seg==='mis')return head+_missionsView().replace(/^<header class="hud">[\s\S]*?<\/header>/,'');
  if(seg==='hist')return head+chHistory();
  const all=chStage(),sc=chScope(),done=sc.filter(x=>chOk(x.id)).length;
  const subs=stageSubjects().filter(s=>all.some(x=>x.subjectId===s.id));
  const chs=CF.subject?(chaptersOf[CF.subject]||[]).filter(c=>all.some(x=>x.chapterId===c.id)):[];
  const les=CF.chapter?(lessonsOf[CF.subject]||[]).filter(l=>l.chapterId===CF.chapter&&all.some(x=>x.lessonId===l.id)):[];
  const types=Object.keys(TM).map(t=>[t,sc.filter(x=>x.type===t).length]).filter(x=>x[1]);
  const left=sc.filter(x=>!chOk(x.id)).length;
  return head+
  `<div class="strip"><div><b>${done}/${sc.length}</b><span>منجز في هذا النطاق</span></div><div><b>${Object.values(prog.ch.done).filter(d=>d.ok).length}</b><span>إجمالي المنجز</span></div><div><b>${prog.xp}</b><span>XP</span></div></div>`+
  `<section class="glass chf"><div class="chf-row"><select class="inp" aria-label="المادة" onchange="CF.subject=this.value;CF.chapter='';CF.lesson='';render()"><option value="">كل مواد ${esc(stageObj().name.replace(/\s*\(.*\)/,''))}</option>${subs.map(s=>`<option value="${s.id}" ${s.id===CF.subject?'selected':''}>${esc(s.name)} (${all.filter(x=>x.subjectId===s.id).length})</option>`).join('')}</select>
    ${chs.length?`<select class="inp" aria-label="الفصل" onchange="CF.chapter=this.value;CF.lesson='';render()"><option value="">كل الفصول</option>${chs.map(c=>`<option value="${c.id}" ${c.id===CF.chapter?'selected':''}>الفصل ${c.n}: ${esc(c.title)}</option>`).join('')}</select>`:''}
    ${les.length?`<select class="inp" aria-label="الدرس" onchange="CF.lesson=this.value;render()"><option value="">كل الدروس</option>${les.map(l=>`<option value="${l.id}" ${l.id===CF.lesson?'selected':''}>${esc(l.title)}</option>`).join('')}</select>`:''}</div>
    <div class="chips">${[0,1,2,3].map(d=>`<button class="pill ${CF.diff===d?'sel':''}" onclick="CF.diff=${d};render()">${d?DIFF[d]:'كل المستويات'}</button>`).join('')}
    <button class="pill ${prog.opts.chTimer?'sel':''}" aria-pressed="${!!prog.opts.chTimer}" onclick="prog.opts.chTimer=!prog.opts.chTimer;save();render()" title="مؤقّت اختياري لكل تحدٍّ">⏱ مؤقّت</button></div></section>`+
  (sc.length?`<div class="chtypes">${types.map(([t,n])=>`<span class="tag" title="${TM[t][0]}"><i>${TM[t][1]}</i> ${TM[t][0]} · ${n}</span>`).join('')}</div>
    <div class="row" style="margin:10px 0"><button class="cta" style="flex:1" onclick="startSession(false)" ${sc.length?'':'disabled'}>${left?`ابدأ جلسة (${Math.min(8,left)} تحدّياً)`:'أعد التحدّيات المنجزة'}</button><button class="pill" onclick="CF.open=!CF.open;render()" aria-expanded="${CF.open}">${CF.open?'إخفاء القائمة':'عرض القائمة'} (${sc.length})</button></div>`
   :`<div class="glass pg" style="margin:10px 0">لا توجد تحدّيات جاهزة لهذا النطاق الضيّق بعد. غيّر الدرس أو الفصل، أو ولّد تحدّياً من نصّ الكتاب بالزر أدناه.</div>`)+
  (CF.open?`<div class="chlist">${sc.map(x=>`<button class="chrow ${chOk(x.id)?'ok':''}" onclick="startSession(false,['${x.id}'])"><i>${TM[x.type][1]}</i><span><b>${esc(x.stem.slice(0,90))}${x.stem.length>90?'…':''}</b><small>${TM[x.type][0]} · ${DIFF[x.diff]} · ${x.xp} XP · ${esc((subj(x.subjectId)||{}).name||'')}</small></span><em>${chOk(x.id)?'✓':'›'}</em></button>`).join('')}</div>`:'')+
  aiGenBox()+
  `<p class="pg" style="margin-top:12px">كل تحدٍّ يحمل مصدره من الكتاب (الصفحة والنص). التحدّيات المكتوبة هنا مبنيّة على أسئلة الكتاب وتمارينه ونصوصه الموثّقة؛ لا نعرض سؤالاً لا يستند إلى نصّ الكتاب.</p>`}
function aiGenBox(){
  if(!CF.subject)return `<div class="glass pg" style="margin-top:10px">اختر مادة لتوليد تحدٍّ إضافي من نصّ كتابها.</div>`;
  const s=subj(CF.subject);
  return `<div class="glass" style="margin-top:10px"><div class="eyebrow" style="color:var(--violet)">◈ تحدٍّ إضافي من نصّ الكتاب</div><p class="pg">يصوغ المساعد الدراسي سؤالاً من مقطع حقيقي في «${esc(s.name)}${CF.lesson?'» (الدرس المحدد)':'»'}، ثم يتحقق التطبيق من أن اقتباسه موجود حرفياً في الصفحة وأن الإجابة الصحيحة مدعومة بنصّه؛ وإلا يُرفض السؤال.</p><button class="btn" id="genbtn" onclick="genAIChallenge()">ولّد تحدياً</button><span class="pg" id="genmsg" style="margin-inline-start:10px"></span></div>`}
function chHistory(){
  const h=prog.ch.hist.slice(0,60);
  if(!h.length)return `<div class="glass pg">لم تُكمل أي تحدٍّ بعد. ابدأ من تبويب «التحديات» وسيظهر سجلّك هنا.</div>`;
  const ok=prog.ch.hist.filter(x=>x.ok).length;
  return `<div class="strip"><div><b>${prog.ch.hist.length}</b><span>محاولة</span></div><div><b>${ok}</b><span>صحيحة</span></div><div><b>${Math.round(100*ok/prog.ch.hist.length)}%</b><span>الدقّة</span></div></div><div class="chlist">${h.map(x=>{const it=chById(x.id);return `<button class="chrow ${x.ok?'ok':'bad'}" ${it?`onclick="startSession(false,['${x.id}'])"`:'disabled'}><i>${x.ok?'✓':'✗'}</i><span><b>${esc(it?it.stem.slice(0,80):'تحدٍّ محذوف')}</b><small>${new Date(x.at).toLocaleDateString('ar-IQ')} · ${it?TM[it.type][0]:''} · ${x.xp?'+'+x.xp+' XP':'بلا نقاط'}</small></span><em>↻</em></button>`}).join('')}</div>`}

/* ---------- session / player ---------- */
let CP=null,cpTimer=0;
function startSession(_x,ids){
  let q=ids||(()=>{const sc=chScope(),fresh=sc.filter(x=>!chOk(x.id)),pool=fresh.length?fresh:sc,by={};pool.forEach(x=>(by[x.type]=by[x.type]||[]).push(x));
    const r=rngOf('s'+Date.now()),lists=Object.values(by).map(a=>shuffled(a,'k'+Math.floor(r()*1e6)).map(p=>p[0].id)),out=[];
    for(let i=0;out.length<8&&lists.some(l=>l[i]);i++)for(const l of lists)if(l[i]&&out.length<8)out.push(l[i]);return out})();
  if(!q.length)return;
  CP={queue:q,i:0,res:[],xp:0,st:null};cpOpen();go({v:'cplay'})}
function cpOpen(){const it=chById(CP.queue[CP.i]);CP.st={it,sel:null,pick:[],map:{},checked:false,ok:null,rated:false,reveal:null,t0:Date.now(),left:(prog.opts.chTimer?(it.timer||45)*(it.type==='order'||it.type==='match'?2:1):0)};cpTick()}
function cpTick(){clearInterval(cpTimer);if(!CP||!CP.st.left)return;cpTimer=setInterval(()=>{if(!CP||CP.st.checked||cur.v!=='cplay'){clearInterval(cpTimer);return}CP.st.left--;const e=$('#cptime');if(e){e.textContent=CP.st.left+'ث';e.classList.toggle('low',CP.st.left<=8)}if(CP.st.left<=0){clearInterval(cpTimer);cpCheck(true)}},1000)}
function cplay(){
  if(!CP)return typeof mqTab==='function'?mqTab():chalsTab(); /* no session (e.g. opened again after it ended) */
  if(CP.done)return cpSummary();
  const s=CP.st,it=s.it,n=CP.queue.length,diffDots='●'.repeat(it.diff)+'○'.repeat(3-it.diff);
  return `<header class="hud"><button class="ib" aria-label="إنهاء الجلسة" onclick="cpQuit()">✕</button><h1>تحدٍّ ${CP.i+1} من ${n}</h1>${s.left?`<span class="cptime" id="cptime">${s.left}ث</span>`:`<span class="cpx">+${it.xp} XP</span>`}</header>
  <div class="cpbar"><i style="width:${Math.round(100*CP.i/n)}%"></i></div>
  <section class="glass cpcard"><div class="cpmeta"><span class="tag"><i>${TM[it.type][1]}</i> ${TM[it.type][0]}</span><span class="tag" title="مستوى الصعوبة">${diffDots} ${DIFF[it.diff]}</span><span class="tag org ${it.origin}">${ORIGIN[it.origin]}</span></div>
  <p class="cpstem" dir="auto">${esc(it.stem)}</p>${cpBody(s,it)}${s.checked?cpResult(s,it):''}</section>
  ${cpActions(s,it)}`}
function cpBody(s,it){
  const dis=s.checked?'disabled':'';
  if(it.type==='mcq'||it.type==='fill')return `<div class="opts">${it.options.map((o,i)=>`<button class="opt ${s.sel===i?'sel':''} ${s.checked?(i===it.answer?'right':(s.sel===i?'wrong':'')):''}" ${dis} onclick="cpSel(${i})" dir="auto">${esc(o)}</button>`).join('')}</div>`;
  if(it.type==='tf')return `<div class="opts two">${[[true,'صحيحة'],[false,'خاطئة']].map(([v,t])=>`<button class="opt ${s.sel===v?'sel':''} ${s.checked?(v===it.answer?'right':(s.sel===v?'wrong':'')):''}" ${dis} onclick="cpSel(${v})">${t}</button>`).join('')}</div>`;
  if(it.type==='order'){const sh=shuffled(it.items,it.id);return `<div class="ordpool">${sh.map(([t,i])=>`<button class="ord ${s.pick.includes(i)?'used':''}" ${dis||s.pick.includes(i)?'disabled':''} onclick="cpPick(${i})" dir="auto">${esc(t)}</button>`).join('')}</div>
    <div class="ordans" aria-label="ترتيبك">${s.pick.length?s.pick.map((i,k)=>`<span class="ordit ${s.checked?(i===k?'right':'wrong'):''}"><b>${k+1}</b>${esc(it.items[i])}</span>`).join(''):'<span class="pg">اضغط الخطوات بالترتيب الذي تراه صحيحاً</span>'}</div>
    ${s.checked?'':`<button class="pill" onclick="CP.st.pick.pop();render()" ${s.pick.length?'':'disabled'}>↶ تراجع</button>`}`}
  if(it.type==='match'){const defs=shuffled(it.pairs.map(p=>p[1]),it.id);return `<div class="match">${it.pairs.map((p,i)=>`<div class="mrow ${s.checked?(String(s.map[i])===String(defs.findIndex(d=>d[1]===i))?'right':'wrong'):''}"><b dir="auto">${esc(p[0])}</b><select class="inp" ${dis} onchange="cpMap(${i},this.value)" dir="auto"><option value="">اختر…</option>${defs.map(([t,j],k)=>`<option value="${k}" ${String(s.map[i])===String(k)?'selected':''}>${esc(t)}</option>`).join('')}</select></div>`).join('')}</div>`}
  if(it.type==='locate3d')return `<p class="pg">ستفتح المجسّم ثلاثي الأبعاد؛ المس القطعة المطلوبة مباشرة داخله. ${s.checked?'':'لا تُحتسب اللمسة الخاطئة نقاطاً سلبية.'}</p>`;
  if(it.type==='open')return `<textarea class="inp" id="cpans" rows="3" placeholder="اكتب جوابك بكلماتك (لا يُرسل إلى أي مكان؛ للمراجعة الذاتية)" ${s.reveal?'disabled':''}></textarea>${s.reveal?`<div class="cpref"><div class="eyebrow">أقرب مقطع في الكتاب</div>${s.reveal.err?`<p class="pg">${esc(s.reveal.err)}</p>`:`<p dir="auto">${esc(s.reveal.text)}</p><span class="chip">${esc(s.reveal.cite)}</span>`}</div>`:''}`;
  if(it.type==='task')return `<p class="pg">تمرين عملي من الكتاب: نفّذه على جهازك ثم أكّد إنجازه.</p>`;
  return ''}
function cpActions(s,it){
  if(s.checked)return `<div class="row cpact"><button class="cta" style="flex:1" onclick="cpNext()">${CP.i+1>=CP.queue.length?'إنهاء وعرض النتيجة':'التالي ›'}</button></div>`;
  if(it.type==='locate3d')return `<div class="row cpact"><button class="cta" style="flex:1" onclick="cpLocate()">افتح المجسّم</button><button class="pill" onclick="cpSkip()">تخطَّ</button></div>`;
  if(it.type==='open'){return s.reveal?`<div class="row cpact"><button class="cta" style="flex:1" onclick="cpRate(true)">أجبتُ إجابة صحيحة</button><button class="btn alt" onclick="cpRate(false)">أحتاج مراجعة</button></div>`:`<div class="row cpact"><button class="cta" style="flex:1" onclick="cpReveal()">اكشف مقطع الكتاب</button><button class="pill" onclick="cpSkip()">تخطَّ</button></div>`}
  if(it.type==='task')return `<div class="row cpact"><button class="cta" style="flex:1" onclick="cpRate(true)">أنجزتُ التمرين</button><button class="btn alt" onclick="cpRate(false)">لم أنجزه بعد</button></div>`;
  const ready=it.type==='order'?CP.st.pick.length===it.items.length:it.type==='match'?it.pairs.every((_,i)=>CP.st.map[i]!==undefined&&CP.st.map[i]!==''):CP.st.sel!==null;
  return `<div class="row cpact"><button class="cta" style="flex:1" onclick="cpCheck()" ${ready?'':'disabled'}>تحقّق</button><button class="pill" onclick="cpSkip()">تخطَّ</button></div>`}
function cpResult(s,it){
  const src=it.source||{};const bonus=s.bonus?` (+${s.bonus} سرعة)`:'';
  const xp=s.gain?`<b class="gain">+${s.gain} XP${bonus}</b>`:(s.ok&&chOk(it.id)&&!s.firstTime?'<small class="pg">أُنجز سابقاً — بلا نقاط جديدة</small>':'');
  return `<div class="cpres ${s.ok?'ok':'no'}" role="status"><b>${s.timeout?'انتهى الوقت':s.self?(s.ok?'أحسنت — تقييمك الذاتي':'لا بأس، راجع المقطع ثم أعد المحاولة'):s.ok?'إجابة صحيحة ✓':'إجابة غير صحيحة ✗'}</b> ${xp}</div>
  ${it.explanation?`<p class="cpexp" dir="auto">${esc(it.explanation)}</p>`:''}
  ${src.page?`<details class="l3d-det" open><summary>📖 المصدر: ${esc(src.book||'')} — ص ${src.page}</summary>${src.quote?`<blockquote dir="auto">${esc(src.quote)}</blockquote>`:''}${src.exercise?`<small class="pg">من: ${esc(src.exercise)}</small>`:''}<button class="pill" style="margin-top:6px" onclick="cpGoLesson()">اذهب إلى الدرس ›</button></details>`:''}`}
function cpMap(i,v){if(CP.st.checked)return;CP.st.map[i]=v;render()}
function cpSel(v){if(CP.st.checked)return;CP.st.sel=v;render()}
function cpPick(i){if(!CP||!CP.st||CP.st.checked||CP.st.pick.includes(i))return;CP.st.pick.push(i);render()}
function cpSkip(){if(!CP||!CP.st)return;const it=CP.st.it;CP.res.push({id:it.id,ok:false,skipped:true});cpAdvance()}
function cpCheck(timeout){if(!CP||!CP.st)return;const s=CP.st,it=s.it;if(s.checked)return;let ok=false;
  if(it.type==='mcq'||it.type==='fill'||it.type==='tf')ok=s.sel===it.answer;
  else if(it.type==='order')ok=s.pick.length===it.items.length&&s.pick.every((v,k)=>v===k);
  else if(it.type==='match'){const defs=shuffled(it.pairs.map(p=>p[1]),it.id);ok=it.pairs.every((_,i)=>String(s.map[i])===String(defs.findIndex(d=>d[1]===i)))}
  s.timeout=!!timeout&&!ok;cpFinish(ok)}
function cpFinish(ok,self){const s=CP.st,it=s.it;clearInterval(cpTimer);s.checked=true;s.ok=ok;s.self=!!self;
  const spent=(Date.now()-s.t0)/1000,limit=(prog.opts.chTimer?(it.timer||45):0);
  const firstTime=!chOk(it.id);s.firstTime=firstTime;let gain=0,bonus=0;
  if(ok&&firstTime){gain=self?Math.floor(it.xp/2):it.xp;if(!self&&limit&&spent<limit/2){bonus=2;gain+=2}}
  if(gain){const b=lvlOf(prog.xp);prog.xp+=gain;toast(`+${gain} XP — تحدٍّ من الكتاب`);const a=lvlOf(prog.xp);if(a>b)toast(`ارتقيت إلى المستوى ${a}: ${rankOf(a)}`,true)}
  s.gain=gain;s.bonus=bonus;CP.xp+=gain;CP.res.push({id:it.id,ok,self:!!self});
  const d=prog.ch.done[it.id]=prog.ch.done[it.id]||{tries:0,ok:false};d.tries++;d.ok=d.ok||ok;d.last=Date.now();
  prog.ch.hist.unshift({id:it.id,ok,xp:gain,at:Date.now(),t:it.type});prog.ch.hist=prog.ch.hist.slice(0,300);
  checkAch();save();hudRefresh();render()}
function cpRate(ok){cpFinish(ok,true)}
function cpNext(){cpAdvance()}
function cpAdvance(){clearInterval(cpTimer);if(!CP)return;CP.i++;if(CP.i>=CP.queue.length){CP.done=true;render();return}cpOpen();render()}
function cpQuit(){clearInterval(cpTimer);CP=null;back()}
function cpGoLesson(){const it=CP.st.it,l=it.lessonId&&C.lessons.find(x=>x.id===it.lessonId);if(l){go({v:'lesson',id:l.id})}else toast('هذا التحدّي غير مرتبط بدرس محدّد')}
async function cpReveal(){if(!CP||!CP.st)return;const s=CP.st,it=s.it,box=$('#cpans');s.myAnswer=box?box.value:'';s.reveal={text:'أبحث في الكتاب…',cite:''};render();
  try{const r=await askGrounded({slug:it.bookSlug,question:it.stem.replace(/[؟?]$/,''),pages:null,retrieveOnly:true});
    s.reveal=r.status==='answered'||r.hit?{text:r.hit.text.slice(0,520)+(r.hit.text.length>520?'…':''),cite:citeLine(r.hit.cite)}:{err:'لم أجد مقطعاً مطابقاً في الكتاب لهذا السؤال.'}}catch(e){s.reveal={err:'تعذّر البحث في الكتاب الآن.'}}
  render();const t=$('#cpans');if(t)t.value=s.myAnswer}
function cpSummary(){
  const ok=CP.res.filter(r=>r.ok).length,n=CP.res.length,bad=CP.res.filter(r=>!r.ok);
  return `<header class="hud"><button class="ib" aria-label="إغلاق" onclick="cpQuit()">✕</button><h1>نتيجة الجلسة</h1><span class="cpx">+${CP.xp} XP</span></header>
  <section class="glass cpsum"><svg viewBox="0 0 80 80" width="120" height="120">${ring(n?ok/n:0,34,6,'#22d3ee')}<text x="40" y="47" text-anchor="middle" font-size="22" font-family="JetBrains Mono,monospace" fill="#e6f1ff">${ok}/${n}</text></svg>
  <div><b>${ok===n&&n?'أداء كامل!':ok>=n/2?'أحسنت':'تحتاج مراجعة'}</b><p class="pg">${n?Math.round(100*ok/n):0}% صحيحة • ${CP.xp} نقطة خبرة جديدة${bad.some(r=>r.skipped)?' • تم تخطّي بعضها':''}</p></div></section>
  ${bad.length?`<h3 class="sec">للمراجعة</h3><div class="chlist">${bad.map(r=>{const it=chById(r.id);return `<div class="chrow bad"><i>✗</i><span><b>${esc(it.stem.slice(0,100))}</b><small>${esc((it.source||{}).book||'')} — ص ${(it.source||{}).page||''}</small></span></div>`}).join('')}</div>`:''}
  <div class="row" style="margin-top:12px">${bad.length?`<button class="cta" style="flex:1" onclick="startSessionRetry()">أعد الخاطئة</button>`:''}<button class="btn alt" style="flex:1" onclick="cpQuit()">عودة للتحديات</button></div>`}
function startSessionRetry(){const q=CP.res.filter(r=>!r.ok&&!r.skipped||r.skipped).map(r=>r.id);CP=null;cur=stack.pop();startSession(false,q)}

/* ---------- locate in 3D: the lab itself judges the tap ---------- */
function cpLocate(){const it=CP.st.it;cur.loc=null;go({v:'m3d',id:it.model,level:it.level,loc:{id:it.id,target:it.target,label:it.answerLabel,tries:0,done:false}})}
function locDone(ok){const L=cur.loc;if(!L||L.done)return;L.done=true;const it=chById(L.id);
  if(CP&&CP.st&&CP.st.it.id===it.id){const s=CP.st;s.checked=true;s.ok=ok;
    const first=!chOk(it.id);let gain=0;if(ok&&first){gain=it.xp;prog.xp+=gain;toast(`+${gain} XP — تحدٍّ من الكتاب`)}s.gain=gain;s.firstTime=first;CP.xp+=gain;CP.res.push({id:it.id,ok});
    const d=prog.ch.done[it.id]=prog.ch.done[it.id]||{tries:0,ok:false};d.tries++;d.ok=d.ok||ok;d.last=Date.now();prog.ch.hist.unshift({id:it.id,ok,xp:gain,at:Date.now(),t:'locate3d'});checkAch();save();hudRefresh()}
  const box=$('#locres');if(box)box.innerHTML=`<div class="cpres ${ok?'ok':'no'}"><b>${ok?'صحيح ✓ — هذه هي «'+esc(L.label)+'»':'انتهت المحاولات — القطعة هي «'+esc(L.label)+'»'}</b></div><button class="cta" onclick="back()">متابعة التحدّي</button>`}
const _labEvent4=labEvent;
labEvent=function(e){_labEvent4(e);
  if(e.type==='inspect'&&cur.v==='m3d'&&cur.loc&&!cur.loc.done){const L=cur.loc;if(e.part===L.target&&(!cur.level||e.level===cur.level))locDone(true);else{L.tries++;if(L.tries>=4)locDone(false);else toast(`ليست هذه القطعة — المحاولة ${L.tries} من 4`)}}};

/* ---------- AI-generated extra challenge (verified against the book text) ---------- */
function cleanBlocks(slug,lessonId){const s=bySlug(slug);let ls=(lessonsOf[s.id]||[]).filter(l=>l.kind==='sec'&&l.blocks.length);if(lessonId)ls=ls.filter(l=>l.id===lessonId);
  const out=[];ls.forEach(l=>l.blocks.forEach(b=>{const t=b.t.replace(/\s*\n\s*/g,' ').trim();if(t.length>220&&t.length<1400&&(t.match(/[ء-ي]/g)||[]).length/t.length>.6)out.push({l,b,t})}));return out}
/** pure validation (also unit-tested): the model's output is only accepted if its quote is verbatim in the passage and the correct option is supported by the passage */
function validateGen(j,passage){
  if(!j||typeof j.stem!=='string'||!Array.isArray(j.options)||j.options.length!==4||!Number.isInteger(j.answer)||j.answer<0||j.answer>3||typeof j.quote!=='string')return 'format';
  const opts=j.options.map(o=>String(o).trim());if(new Set(opts.map(Grounding.normalizeAr)).size!==4||opts.some(o=>!o||o.length>140))return 'options';
  if(j.stem.length<12||j.stem.length>240)return 'stem';
  if(!Grounding.quoteInChunk(j.quote,passage))return 'quote';
  const tk=Grounding.tokenize(opts[j.answer]);if(tk.length){const pt=new Set(Grounding.tokenize(passage));if(tk.filter(w=>pt.has(w)).length/tk.length<.5)return 'unsupported'}
  return null}
async function genAIChallenge(){
  const btn=$('#genbtn'),msg=$('#genmsg');if(!btn||btn.disabled)return;const s=subj(CF.subject);btn.disabled=true;msg.textContent='أصيغ السؤال وأتحقق منه…';
  if(window.Remote&&Remote.on){try{const l=CF.lesson&&C.lessons.find(x=>x.id===CF.lesson),pg=l&&Array.isArray(l.pages)&&l.pages.length===2?l.pages:null;
      const r=await rmQuiz(s.slug,pg);if(r.status!=='ok'){msg.textContent=r.answer||'تعذّر التوليد الآن.';btn.disabled=false;return}
      const j=r.item,why=validateGen(j,r.passage.text);if(why){msg.textContent='رُفض السؤال لأنه لم يجتز التحقق من نص الكتاب ('+why+'). حاول مرة أخرى.';btn.disabled=false;return}
      const made={id:'g_'+Math.abs([...(j.stem+(r.passage.page||0))].reduce((a,c)=>(a*31+c.charCodeAt(0))|0,7)).toString(36),type:'mcq',origin:'ai_verified',bookSlug:s.slug,lessonId:CF.lesson||null,chapterId:l?l.chapterId:null,subjectId:s.id,gradeId:s.gradeId,page:r.passage.page,diff:2,xp:8,timer:45,stem:j.stem,options:j.options.map(String),answer:j.answer,explanation:j.explanation||'',source:{book:r.passage.book||(C.books.find(b=>b.slug===s.slug)||{}).title||s.name,page:r.passage.page,quote:j.quote}};
      if(!prog.ch.gen.some(x=>x.id===made.id)){prog.ch.gen.unshift(made);prog.ch.gen=prog.ch.gen.slice(0,60);save()}
      startSession(false,[made.id])}catch(e){msg.textContent=e&&e.message||'تعذّر التوليد الآن.';btn.disabled=false}return}
  try{const sample=await claude.use('sample');if(!sample)throw {code:'nosample'};
    const pool=cleanBlocks(s.slug,CF.lesson||null);if(!pool.length){msg.textContent='لا توجد مقاطع نظيفة كافية في هذا النطاق.';btn.disabled=false;return}
    const r=rngOf('g'+Date.now());let made=null,why='';
    for(let k=0;k<3&&!made;k++){const p=pool[Math.floor(r()*pool.length)];
      const prompt=`أنت تصمّم سؤال اختيار من متعدد لطالب مهني. استعمل المقطع التالي فقط ولا تضف أي معلومة من خارجه.\nالمقطع:\n${p.t}\n\nأعد JSON فقط بالشكل: {"stem":"نص السؤال","options":["أ","ب","ج","د"],"answer":رقم الخيار الصحيح من 0 إلى 3,"explanation":"سبب الإجابة بجملة واحدة","quote":"جملة منسوخة حرفياً من المقطع (6 كلمات فأكثر) تدعم الإجابة الصحيحة"}. يجب أن يكون خيار واحد فقط صحيحاً بحسب المقطع، والخيارات الأخرى معقولة لكنها خاطئة بحسبه.`;
      const out=await sample([{role:'user',content:prompt}],{cache:false,modelTier:'quick'});let j=null;try{const m=(out.text||'').match(/\{[\s\S]*\}/);j=JSON.parse(m?m[0]:out.text)}catch(e){}
      why=validateGen(j,p.t);if(!why){const l=p.l;made={id:'g_'+Math.abs([...(j.stem+p.b.p[0])].reduce((a,c)=>(a*31+c.charCodeAt(0))|0,7)).toString(36),type:'mcq',origin:'ai_verified',bookSlug:s.slug,lessonId:l.id,chapterId:l.chapterId,subjectId:s.id,gradeId:s.gradeId,page:p.b.p[0],diff:2,xp:8,timer:45,stem:j.stem.trim(),options:j.options.map(String),answer:j.answer,explanation:(j.explanation||'').trim(),source:{book:(C.books.find(b=>b.slug===s.slug)||{}).title||s.name,page:p.b.p[0],quote:j.quote.trim()}}}}
    if(!made){msg.textContent='رُفض ما صاغه المساعد لأنه لم يجتز التحقق من النص ('+why+'). حاول مرة أخرى.';btn.disabled=false;return}
    if(!prog.ch.gen.some(x=>x.id===made.id)){prog.ch.gen.unshift(made);prog.ch.gen=prog.ch.gen.slice(0,60);save()}
    startSession(false,[made.id])}
  catch(e){msg.textContent=e&&e.code==='nosample'?'التوليد متاح عند فتح الصفحة داخل Claude.':e&&e.code==='not_granted'?'لم تُمنح صلاحية المساعد.':'تعذّر التوليد الآن.';btn.disabled=false}}

/* ---------- wiring ---------- */
chals=chalsTab;
window.EXTRA_VIEWS=Object.assign(window.EXTRA_VIEWS||{},{cplay});
const _m3dAfter4=m3dAfter;
m3dAfter=function(){const m=M3.models.find(x=>x.id===cur.id),s=bySlug(m.book_slug),b=C.books.find(x=>x.slug===m.book_slug)||{};
  live=Learn3D.mount($('#m3d-root'),m,{tutor:askTutor,chat:window.labChatOpts&&window.labChatOpts(),tutorLabel:'مساعد المختبر التقني',tutorBasis:'معرفة تقنية عامة',theme:{accent:'#22d3ee'},onEvent:labEvent,lesson:{book:b.title||(s&&s.name),title:cur.lessonTitle||null},startLevel:cur.level||undefined,catalog:M3.catalog||[],thumbUrl:it=>'thumbs/'+it.thumb+'.jpg',
    onPickItem:it=>{if(M3.models.some(x=>x.id===it.model)){const keep=cur.lessonTitle;go({v:'m3d',id:it.model,level:it.level,lessonTitle:keep});window.scrollTo({top:0,behavior:'smooth'})}},
    onOpenModel:id=>{if(M3.models.some(x=>x.id===id))go({v:'m3d',id})}})};
const _m3d4=m3d;
m3d=function(){const m=M3.models.find(x=>x.id===cur.id),ms=cur.mission&&missionById(cur.mission),L=cur.loc;
  return bar(m.title)+(L?`<div class="objective loc">◎ ${esc(chById(L.id).stem)}<div id="locres"></div></div>`:`<div class="pg" style="margin:0 0 4px">المصدر: ${esc((C.books.find(x=>x.slug===m.book_slug)||{}).title||'')} — ${pages(m.pages[0],m.pages[1])}</div>`)+(ms?`<div class="objective">◎ ${esc(ms.d)}</div>`:'')+`<div id="m3d-root"></div>`};
