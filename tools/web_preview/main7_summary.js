/* ================= v7: «تلخيص» — chapter summaries from the student's own stage book =================
   Flow: Books → تلخيص → choose book → choose chapter → the assistant reads EVERY page of the chapter (map: notes per chunk, reduce: one structured summary)
   → structured sections with page numbers → saved per student (reopen without regenerating) → «إعادة التوليد». Logic is the shared Grounding.summarizeChapter. */
const SM={abort:null,running:null,text:'',phase:null,pct:0,last:0,timer:null,stall:false,target:0,shown:0,raf:0};
/* v14: a summary has a SCOPE — 'ch:<chapter index>' (a whole chapter) or 'pg:<from>-<to>' (printed pages chosen by the student, e.g. «لخص الصفحات من 7 إلى 12»).
   Every scope is its own saved summary (title + book + page range) and is reopened from «سجل الملخصات» directly by its id — no book reload, no reprocessing. */
const smSc=(x)=>typeof x==='number'||/^\d+$/.test(String(x))?'ch:'+x:String(x);
const smScopeOf=c=>c.sc?smSc(c.sc):smSc(c.ch);
const smKey=(slug,sc)=>slug+'#'+smSc(sc);
const smPg=(a,b)=>a===b?'ص '+a:'ص '+a+'–'+b;
/* ---- the student's summaries (سجل الملخصات). In the real app this is the Supabase table `book_summaries` (migrations 0008/0009/0010: one row per student + book + scope, RLS: own rows only,
   written by the Edge Function, readable/deletable by the student). The web preview has no server, so SUMS is the same thing in this browser: rows of the same shape, keyed by the student's id and kept
   OUTSIDE the lesson-progress object — so «إعادة ضبط التقدّم» or signing out and in again does not erase them. ---- */
const SUMS={
  rows:null,owner:null,key(){return 'cyberlab_sums:'+(window.Remote&&Remote.on&&Remote.signedIn()?'sb:'+Remote.user().id:PFAPI.uid())},
  load(){const k=this.key();if(this.rows&&this.owner===k)return this.rows;this.owner=k;this.rows=null;let r=[];try{r=JSON.parse(localStorage.getItem(this.key())||'[]')}catch(e){}this.rows=Array.isArray(r)?r:[];
    const old=prog.sums;if(old&&!prog.sumsMoved){Object.keys(old).forEach(k=>{const [slug,i]=[k.slice(0,k.lastIndexOf('#')),+k.slice(k.lastIndexOf('#')+1)];const v=old[k];if(!this.rows.some(x=>x.slug===slug&&x.chapter_index===i))
        this.rows.push({id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),slug,chapter_index:i,book_title:(bySlug(slug)||{}).name||slug,subject_name:(bySlug(slug)||{}).name||'',chapter_title:'',body:v.text,meta:{chunks:v.chunks,chars:v.chars,label:v.label,warnings:v.warnings||[]},created_at:v.at||Date.now(),updated_at:v.at||Date.now()})});prog.sumsMoved=true;save();this.persist()}
    this.rows.forEach(r=>{if(!r.scope)r.scope='ch:'+r.chapter_index;if(!r.title)r.title=r.chapter_title||''}); /* rows saved before v14 are chapter summaries */
    return this.rows},
  persist(){try{localStorage.setItem(this.key(),JSON.stringify(this.rows||[]));return true}catch(e){return false}},
  find(slug,sc){sc=smSc(sc);return this.load().find(x=>x.slug===slug&&x.scope===sc)||null},
  byId(id){return this.load().find(x=>x.id===id)||null},
  /** insert or replace (one row per book + scope, the first creation date is kept); false when the browser refused to store it */
  upsert(r){const rows=this.load(),sc=r.scope||('ch:'+r.chapter_index),o=rows.find(x=>x.slug===r.slug&&x.scope===sc),now=Date.now();r=Object.assign({},r,{scope:sc});
    const bak=o?Object.assign({},o):null;
    if(o)Object.assign(o,r,{updated_at:now});else rows.push(Object.assign({id:'s'+now.toString(36)+Math.random().toString(36).slice(2,6),created_at:now,updated_at:now},r));
    if(this.persist())return true;if(o){Object.keys(o).forEach(k=>delete o[k]);Object.assign(o,bak)}else rows.pop();return false},
  remove(id){const rows=this.load(),k=rows.findIndex(x=>x.id===id);if(k<0)return false;const sid=rows[k].server_id;rows.splice(k,1);
    if(sid&&window.Remote&&Remote.on&&Remote.signedIn())Remote.rest('DELETE','book_summaries?id=eq.'+encodeURIComponent(sid),null,'return=minimal').catch(()=>toast('تعذّر حذف الملخص من الخادم، سيظهر مجدداً بعد المزامنة.'));
    return this.persist()},
  list(){return this.load().slice().sort((a,b)=>b.updated_at-a.updated_at)}
};
const smNorm=t=>String(t||'').replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase();
const smStore=()=>{const o={};SUMS.load().forEach(r=>{o[smKey(r.slug,r.scope)]=1});return o};
/** the old record shape the views use */
const smRec=r=>r?{id:r.id,text:r.body,at:r.updated_at,created:r.created_at,chunks:r.meta&&r.meta.chunks,chars:r.meta&&r.meta.chars,label:r.meta&&r.meta.label,warnings:(r.meta&&r.meta.warnings)||[]}:null;
const smSaved=(slug,sc)=>smRec(SUMS.find(slug,sc));
/** what a scope covers in this book: the chapter object the summariser reads, its title, and the chapter it belongs to */
function smResolve(d,sc){const chs=Grounding.chapters(d.outline,d.pdf_pages);sc=smSc(sc);
  if(sc.startsWith('pg:')){const [a,b]=sc.slice(3).split('-').map(Number);const ch=PageRange.rangeChapter(d.pages,a,b);
    if(!ch){const bd=PageRange.printedBounds(d.pages);return {err:bd?`هذه الصفحات (${smPg(a,b)}) غير موجودة في الكتاب. صفحاته المرقّمة من ${bd.min} إلى ${bd.max}.`:'لا توجد صفحات مرقّمة في هذا الكتاب.'}}
    const home=Math.max(0,chs.findIndex(c=>c.pdfStart<=ch.pdfStart&&ch.pdfStart<=c.pdfEnd));return {ch,home,homeTitle:(chs[home]||{}).title||'',title:ch.title,from:a,to:b}}
  const i=+sc.slice(3),ch=chs[i];if(!ch)return {err:'هذا الفصل غير موجود في الكتاب.'};return {ch,home:i,homeTitle:ch.title,title:ch.title,from:null,to:null}}
/* ---- 1) choose the subject/book ---- */
function sumpick(){
  if(!prog.stage||!stageObj()){cur={v:'stages'};return stages()}
  return bar('تلخيص الفصول')+`<section class="glass scope"><div class="eyebrow">الخطوة ١ من ٣</div><b>اختر المادة</b><div class="pg">يقرأ المساعد الفصل كاملاً من كتاب مرحلتك (${esc(stageObj().name)}) ثم يلخّصه لك بأقسام واضحة وأرقام صفحات.</div></section><div id="smbooks" class="bkshelf"><div class="pg" style="padding:20px;text-align:center">جارٍ تحميل الكتب…</div></div>`}
async function sumpickAfter(){
  const host=$('#smbooks');if(!host)return;const all=await bkIndex();const mine=all.filter(b=>inStage(b.slug)).sort((a,b)=>stageSubjects().findIndex(s=>s.slug===a.slug)-stageSubjects().findIndex(s=>s.slug===b.slug));
  if(!host.isConnected)return;if(!mine.length){host.innerHTML='<div class="warn">لا توجد كتب مرفوعة لهذه المرحلة بعد.</div>';return}
  host.innerHTML=mine.map(b=>{const s=bySlug(b.slug)||{},n=Object.keys(smStore()).filter(k=>k.startsWith(b.slug+'#')).length;
    return `<button class="bkcard" data-slug="${b.slug}" onclick="go({v:'sumchap',id:'${b.slug}'})"><span class="bkcover"><img src="books/${b.slug}_cover.webp" alt="" loading="lazy" width="120" height="170"></span><span class="bkmeta"><b dir="auto">${esc(b.catalog_title||b.title)}</b><small>${esc(s.name||b.subject)}</small><small>${n?n+' ملخص محفوظ':'لا توجد ملخصات محفوظة'}</small><span class="bkgo">اختر الفصل ›</span></span></button>`}).join('')}
/* ---- 2) choose the chapter (or a page range) ---- */
function sumchap(){
  const slug=cur.id;if(!inStage(slug)){cur={v:'sumpick'};return sumpick()}
  const s=bySlug(slug)||{};
  return bar(s.name||'الفصول')+`<section class="glass scope"><div class="eyebrow">الخطوة ٢ من ٣</div><b>اختر الفصل أو نطاق صفحات</b></section><div id="smrange-host"></div><div id="smchaps" class="smchaps"><div class="pg" style="padding:20px;text-align:center">جارٍ تحميل فصول الكتاب…</div></div>`}
async function sumchapAfter(){
  const slug=cur.id,host=$('#smchaps');if(!host)return;let d;
  try{d=await bkLoad(slug)}catch(e){host.innerHTML='<div class="warn">تعذّر تحميل الكتاب. تحقّق من الاتصال.</div><button class="btn" onclick="render()">إعادة المحاولة</button>';return}
  if(!host.isConnected)return;const chs=Grounding.chapters(d.outline,d.pdf_pages);
  const rh=$('#smrange-host');if(rh)rh.innerHTML=smRangeHtml(slug,d);
  host.innerHTML=chs.map(c=>{const sv=smSaved(slug,c.idx),pg=c.pageStart?`ص ${c.pageStart}–${c.pageEnd}`:`PDF ${c.pdfStart}–${c.pdfEnd}`;
    return `<button class="smch" data-ch="${c.idx}" onclick="go({v:'sumview',id:'${slug}',ch:${c.idx}})"><span class="smn">${c.idx+1}</span><span class="smt"><b dir="auto">${esc(c.title.replace(/^\d+\.\s*/,''))}</b><small>${pg} · ${c.pdfEnd-c.pdfStart+1} صفحة</small></span>${sv?'<span class="chip ok">ملخص محفوظ</span>':''}<span class="smgo">›</span></button>`}).join('')}
/* ---- page range: a natural-language request («لخص الصفحات من 7 إلى 12», typos and Arabic digits are fine) or the two numbers ---- */
function smRangeHtml(slug,d){const bd=PageRange.printedBounds(d.pages)||{min:1,max:d.pdf_pages};
  return `<form class="smrange" id="smrange" data-slug="${slug}" data-min="${bd.min}" data-max="${bd.max}" onsubmit="smRangeGo(event)" novalidate>
    <label class="smlab" for="smcmd">اكتب طلبك أو حدّد الصفحات</label>
    <input id="smcmd" class="smcmd" type="text" dir="rtl" autocomplete="off" enterkeyhint="go" placeholder="مثال: لخص الصفحات من 7 إلى 12" oninput="smCmdInput(this.value)" aria-describedby="smcmdmsg">
    <div class="smpgs"><label>من صفحة<input id="smpf" type="number" inputmode="numeric" min="${bd.min}" max="${bd.max}" oninput="smPgInput()"></label><label>إلى صفحة<input id="smpt" type="number" inputmode="numeric" min="${bd.min}" max="${bd.max}" oninput="smPgInput()"></label><button class="btn" type="submit" id="smrgo">لخّص</button></div>
    <div id="smcmdmsg" class="smcmdmsg" role="status" aria-live="polite">صفحات الكتاب المرقّمة من ${bd.min} إلى ${bd.max} · الحد الأقصى ${PageRange.MAX_RANGE_PAGES} صفحة</div></form>`}
const SMR={pending:null};
function smCmdInput(v){const msg=$('#smcmdmsg'),f=$('#smrange');if(!msg||!f)return;SMR.pending=null;msg.classList.remove('bad','good');
  if(!v.trim()){msg.textContent=`صفحات الكتاب المرقّمة من ${f.dataset.min} إلى ${f.dataset.max} · الحد الأقصى ${PageRange.MAX_RANGE_PAGES} صفحة`;return}
  const r=PageRange.parsePageRequest(v);
  if(!r){msg.textContent='لم أفهم الطلب بعد. اكتب مثلاً: لخص الصفحات من 7 إلى 12، أو لخص الفصل الثاني.';msg.classList.add('bad');return}
  if(r.kind==='error'){msg.textContent=r.message;msg.classList.add('bad');return}
  if(r.kind==='chapter'){const n=document.querySelectorAll('#smchaps .smch,#smschaps .smch').length;
    if(n&&r.chapter>n){msg.textContent=`في هذا الكتاب ${n} فصول فقط.`;msg.classList.add('bad');return}
    SMR.pending={ch:r.chapter-1};msg.textContent=`فهمتُ: الفصل ${r.chapter} كاملاً. اضغط «لخّص».`;msg.classList.add('good');$('#smpf').value='';$('#smpt').value='';return}
  $('#smpf').value=r.from;$('#smpt').value=r.to;smPgCheck(true)}
function smPgInput(){const c=$('#smcmd');if(c&&document.activeElement!==c)c.value='';SMR.pending=null;smPgCheck(false)}
function smPgCheck(fromCmd){const f=$('#smrange'),msg=$('#smcmdmsg');if(!f||!msg)return null;msg.classList.remove('bad','good');
  let a=parseInt(PageRange.normCmd($('#smpf').value),10),b=parseInt(PageRange.normCmd($('#smpt').value),10);if(isNaN(b)&&!isNaN(a))b=a;if(isNaN(a)&&!isNaN(b))a=b;
  if(isNaN(a)){msg.textContent='اكتب رقم الصفحة الأولى والأخيرة.';msg.classList.add('bad');return null}
  if(a>b){const x=a;a=b;b=x}
  const mn=+f.dataset.min,mx=+f.dataset.max;
  if(a<mn||b>mx){msg.textContent=`الصفحات ${smPg(a,b)} خارج الكتاب: صفحاته المرقّمة من ${mn} إلى ${mx}.`;msg.classList.add('bad');return null}
  if(b-a+1>PageRange.MAX_RANGE_PAGES){msg.textContent=`النطاق طويل جداً (${b-a+1} صفحة). الحد الأقصى ${PageRange.MAX_RANGE_PAGES} صفحة.`;msg.classList.add('bad');return null}
  const sv=SUMS.find(f.dataset.slug,'pg:'+a+'-'+b);
  msg.textContent=(fromCmd?'فهمتُ: ':'')+`سيُلخَّص ${a===b?'الصفحة '+a:'من الصفحة '+a+' إلى '+b} (${b-a+1} ${b-a+1===1?'صفحة':'صفحات'}).`+(sv?' يوجد ملخص محفوظ لهذا النطاق وسيُفتح فوراً.':'');msg.classList.add('good');
  return {a,b}}
function smRangeGo(e){if(e)e.preventDefault();const f=$('#smrange');if(!f)return;const slug=f.dataset.slug;
  if(SMR.pending&&SMR.pending.ch!=null){const i=SMR.pending.ch;SMR.pending=null;smSheetClose();go({v:'sumview',id:slug,ch:i});return}
  const c=$('#smcmd');if(c&&c.value.trim()&&!$('#smpf').value)smCmdInput(c.value);
  if(SMR.pending&&SMR.pending.ch!=null)return smRangeGo();
  const r=smPgCheck(false);if(!r){const i=$('#smpf');if(i)i.focus();return}
  smSheetClose();go({v:'sumview',id:slug,sc:'pg:'+r.a+'-'+r.b})}
/* ---- 3) the summary (generate, or show the saved one) ---- */
function sumview(){
  const slug=cur.id;if(!inStage(slug)){cur={v:'sumpick'};return sumpick()}
  return bar(smScopeOf(cur).startsWith('pg:')?'ملخص صفحات':'ملخص الفصل')+`<div id="smv" class="smv"><div class="pg" style="padding:30px;text-align:center">جارٍ التحضير…</div></div>`}
const smSecHtml=txt=>{ /* split on "## heading" lines → collapsible cards, markdown inside */
  const parts=String(txt||'').split(/^##\s+/m);const intro=parts.shift();let h='';
  parts.forEach((p,i)=>{const nl=p.indexOf('\n'),title=(nl<0?p:p.slice(0,nl)).trim(),body=nl<0?'':p.slice(nl+1);h+=`<details class="smsec" ${i<3?'open':''} data-sec="${esc(title)}"><summary>${esc(title)}</summary><div class="smbody cu-md">${Learn3D.Chat.md(body)}</div></details>`});
  return h||`<div class="smbody cu-md">${Learn3D.Chat.md(intro)}</div>`};
const SM_STAGES=['قراءة الفصل','تحليل المحتوى','إنشاء الملخص','حفظ الملخص'];
const smView=()=>Grounding.progressView(SM.phase,SM.text,SM.pct);
/* the progress block: four named stages, a real percentage (counted work only), a moving indicator ONLY while no countable unit exists yet (e.g. the model has not written its first heading) */
function smProgHtml(failedAt){const v=smView(),at=SM_STAGES.indexOf(v.label),pct=failedAt!=null?failedAt:Math.round(SM.shown||0);
  return `<div class="smprog ${failedAt!=null?'fail':''}" role="status" aria-live="polite"><ol class="smsteps" aria-label="مراحل التلخيص">${SM_STAGES.map((n,i)=>`<li class="${i<at||pct>=100?'done':i===at?'on':''}"><i>${i<at||pct>=100?'✓':i+1}</i><span>${n}</span></li>`).join('')}</ol>
   <div class="smbar ${v.determinate||failedAt!=null?'':'indet'}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="تقدّم التلخيص"><i id="smbar" style="width:${pct}%"></i></div>
   <div class="smrow"><b id="smpct">${pct}%</b><span id="smph">${esc(failedAt!=null?'توقّف التلخيص':v.label+(v.detail?' — '+v.detail:''))}</span></div></div>`}
const smPhaseText=p=>{const v=Grounding.progressView(p,SM.text,SM.pct);return v.label+(v.detail?' — '+v.detail:'')};
async function sumviewAfter(){
  const slug=cur.id,sc=smScopeOf(cur),host=$('#smv');if(!host)return;
  /* a saved summary is shown straight from the store — the book is not even loaded */
  const sv0=SUMS.find(slug,sc);if(sv0&&!cur.regen&&SM.running!==smKey(slug,sc)){drawSaved(sv0);return}
  let d;host.innerHTML='<div class="pg" style="padding:30px;text-align:center">جارٍ فتح الكتاب…</div>';
  try{d=await bkLoad(slug)}catch(e){host.innerHTML='<div class="warn">تعذّر تحميل الكتاب. تحقّق من الاتصال.</div><button class="btn" onclick="render()">إعادة المحاولة</button>';return}
  if(!host.isConnected)return;const R=smResolve(d,sc);
  if(R.err){host.innerHTML=`<div class="warn" role="alert">${esc(R.err)}</div><div class="smacts"><button class="btn" onclick="go({v:'sumchap',id:'${slug}'})">اختر نطاقاً آخر</button></div>`;return}
  if(SM.running===smKey(slug,sc)){drawSummary(slug,sc,d,R,null,true);return}
  const regen=!!cur.regen;cur.regen=false;const sv=smSaved(slug,sc);
  if(sv&&!regen){drawSummary(slug,sc,d,R,sv,false);return}
  smGenerate(slug,sc)}
function smHead(d,R){const ch=R.ch,pg=ch.pageStart?(ch.pageStart===ch.pageEnd?`ص ${ch.pageStart}`:`ص ${ch.pageStart}–${ch.pageEnd}`):`PDF ${ch.pdfStart}–${ch.pdfEnd}`;
  return `<section class="glass scope"><div class="eyebrow">${esc(d.catalog_title||d.title)}</div><b dir="auto">${esc(R.title)}</b><div class="pg">${pg}${R.from!=null&&R.homeTitle?' · من فصل: '+esc(R.homeTitle.replace(/^\d+\.\s*/,'')):''}</div></section>`}
function drawSummary(slug,sc,d,R,sv,running,err){
  const host=$('#smv');if(!host)return;
  const act=running?`<button class="btn ghost" onclick="smCancel()">إيقاف</button>`:`<button class="btn" onclick="smRegen('${slug}','${sc}')">${err?'إعادة المحاولة':'إعادة التوليد'}</button><button class="btn ghost" onclick="smAsk('${slug}','${sc}')">اسأل المساعد عن ${R.from!=null?'هذه الصفحات':'الفصل'}</button>`;
  host.innerHTML=smHead(d,R)+(running?smProgHtml():'')+
    (err?`<div class="warn" role="alert">${esc(err)}</div>`:'')+
    `<div id="smout">${running?smSecHtml(SM.text):sv?smSecHtml(sv.text):''}</div>`+
    (sv&&!running?smMetaHtml(sv):'')+
    `<div class="smacts">${act}</div>`}
const smMetaHtml=sv=>`<div class="pg smmeta">قرأ المساعد ${sv.chunks} ${sv.chunks===1?'جزءاً':'أجزاء'} (${sv.chars} حرفاً) من ${esc(sv.label||'')} · ${new Date(sv.at).toLocaleDateString('ar-IQ')}</div>`+(sv.warnings&&sv.warnings.length?`<div class="warn">${sv.warnings.map(esc).join('<br>')}</div>`:'');
/* a saved summary, drawn only from its stored row (title, book, range, sections) */
function drawSaved(r){const host=$('#smv');if(!host)return;const sv=smRec(r),pg=r.page_from?smPg(r.page_from,r.page_to):(r.meta&&r.meta.label)||'';
  host.innerHTML=`<section class="glass scope"><div class="eyebrow">${esc(r.book_title||'')}</div><b dir="auto">${esc(r.title||r.chapter_title||'ملخص')}</b><div class="pg">${esc(pg)}${r.page_from&&r.chapter_title?' · من فصل: '+esc(r.chapter_title.replace(/^\d+\.\s*/,'')):''}</div></section>
    <div class="smsaved" role="status">ملخص محفوظ · أُنشئ ${shDate(r.created_at)}${Math.abs(r.updated_at-r.created_at)>60000?' · حُدّث '+shDate(r.updated_at):''}</div>
    <div id="smout">${smSecHtml(sv.text)}</div>${smMetaHtml(sv)}
    <div class="smacts"><button class="btn" onclick="go({v:'sumview',id:'${r.slug}',sc:'${r.scope}',regen:1})">إعادة التوليد</button><button class="btn ghost" onclick="smAsk('${r.slug}','${r.scope}')">اسأل المساعد عنه</button></div>`}
/** The bar moves smoothly (eased every frame) toward the REAL percentage. It can only chase a number the work has actually reached — it never runs ahead of it — and the displayed % is the same eased value. */
function smAnim(){if(SM.raf)return;const step=()=>{SM.raf=0;const b=$('#smbar');if(!b)return;const t=SM.target||0;let v=SM.shown||0;
    if(v<t){v=Math.min(t,v+Math.max(0.15,(t-v)*0.09));SM.shown=v;b.style.width=v.toFixed(1)+'%';const pc=$('#smpct');if(pc)pc.textContent=Math.round(v)+'%';const pb=$('#smv .smbar');if(pb)pb.setAttribute('aria-valuenow',Math.round(v))}
    if((SM.shown||0)<t-0.01)SM.raf=requestAnimationFrame(step)};SM.raf=requestAnimationFrame(step)}
const smSettle=(to,max)=>new Promise(res=>{const t0=Date.now(),f=()=>{if((SM.shown||0)>=to-0.05||Date.now()-t0>max){res()}else setTimeout(f,40)};f()});
function smBar(){const v=smView();SM.pct=v.pct;SM.target=v.pct;SM.last=Date.now();const host=$('#smv .smprog');if(!host)return;
  const pb=host.querySelector('.smbar');if(pb)pb.classList.toggle('indet',!v.determinate);
  const t=$('#smph');if(t)t.textContent=v.label+(v.detail?' — '+v.detail:'');
  const at=SM_STAGES.indexOf(v.label);host.querySelectorAll('.smsteps li').forEach((li,i)=>{li.className=v.pct>=100||i<at?'done':i===at?'on':'';li.firstChild.textContent=v.pct>=100||i<at?'✓':String(i+1)});smAnim()}
function smRegen(slug,sc){sc=smSc(sc);if(cur.v==='sumview'&&cur.id===slug&&smScopeOf(cur)===sc&&BK.data[slug])smGenerate(slug,sc);else go({v:'sumview',id:slug,sc,regen:1})} /* the previous summary stays stored until the new one is complete and saved */
function smCancel(){if(SM.abort)SM.abort.abort()}
async function smGenerate(slug,sc){
  sc=smSc(sc);const d=BK.data[slug],R=smResolve(d,sc);if(R.err)return;
  if(window.Remote&&Remote.on)return smGenerateRemote(slug,sc,d,R);
  const sample=await claude.use('sample').catch(()=>null);
  if(!sample){drawSummary(slug,sc,d,R,null,false,'التلخيص بالمساعد الذكي متاح عند فتح الصفحة داخل Claude.');return}
  const key=smKey(slug,sc);SM.running=key;SM.text='';SM.phase=null;SM.pct=0;SM.target=0;SM.shown=0;SM.stall=false;SM.last=Date.now();SM.abort=new AbortController();
  clearInterval(SM.timer);const t0=Date.now();SM.timer=setInterval(()=>{ /* never stuck: no real progress for 100 s (or 12 min in all) → stop and say so */ if(Date.now()-SM.last>100000||Date.now()-t0>720000){SM.stall=true;clearInterval(SM.timer);if(SM.abort)SM.abort.abort()}},4000);
  drawSummary(slug,sc,d,R,null,true);
  /* one model call. Never hangs: a call that produces nothing for 60 s (streaming) / 90 s is cut and reported with whatever text it already had; the shared logic retries it once */
  const ask=async(p,o)=>{
    const ac=new AbortController(),fwd=()=>ac.abort();SM.abort.signal.addEventListener('abort',fwd);
    let partial='',lastT=Date.now(),idle=false;const lim=o.stream?60000:90000,wd=setInterval(()=>{if(Date.now()-lastT>lim){idle=true;ac.abort()}},3000);
    try{const r=await sample([{role:'user',content:p.system+'\n\n'+p.user}],{cache:false,modelTier:o.tier||'default',signal:ac.signal,onText:t=>{lastT=Date.now();if(t&&t.text){partial=t.text;if(o.onText)o.onText(t.text)}}});
      lastT=Date.now();return (r.text||'').trim()}
    catch(e){if(SM.abort&&SM.abort.signal.aborted)throw Object.assign(new Error('aborted'),{userAbort:true});throw Object.assign(new Error(idle?'idle':(e&&e.message)||'fail'),{text:(e&&e.text)||partial})}
    finally{clearInterval(wd);SM.abort&&SM.abort.signal.removeEventListener('abort',fwd)}};
  const live=()=>cur.v==='sumview'&&cur.id===slug&&smScopeOf(cur)===sc&&$('#smout');
  let lastDraw=0;
  try{
    const r=await Grounding.summarizeChapter(ask,{book:d.catalog_title||d.title,chapter:R.ch,pages:d.pages,stage:stageObj().name},
      p=>{SM.phase=p;if(live())smBar()},
      t=>{SM.text=t;if(live()&&Date.now()-lastDraw>200){lastDraw=Date.now();$('#smout').innerHTML=smSecHtml(t);smBar()}});
    /* v15: every extracted bullet must be found in the pages that were read (same check as the Edge Function's summarize.ts) */
    { const srcTxt=Grounding.chunkPages(Grounding.chapterPages(d.pages,R.ch)).map(c=>c.text).join(''),gc=GroundCheck.groundCheck(r.text,srcTxt,'لا يوجد في هذا الفصل.');
      if(gc.removed.length){r.text=gc.text;r.warnings=(r.warnings||[]).concat(`حُذفت ${gc.removed.length} ${gc.removed.length===1?'نقطة':'نقاط'} لم أجد ما يدعمها في الصفحات المقروءة.`)} }
    /* ---- save: the summary is written to the student's store and READ BACK before the bar may reach 100 % ---- */
    SM.phase={phase:'save',done:0,total:1};if(live()){smBar();await new Promise(res=>setTimeout(res,150))}
    const okSave=SUMS.upsert({slug,scope:sc,chapter_index:R.home,book_title:d.catalog_title||d.title,subject_name:(bySlug(slug)||{}).name||'',chapter_title:R.homeTitle,title:R.title,page_from:R.from,page_to:R.to,body:r.text,meta:{chunks:r.chunks,chars:r.chars,label:r.label,warnings:r.warnings}});
    const back=okSave&&SUMS.find(slug,sc);if(!back||back.body!==r.text)throw new Error('save_failed');
    SM.phase={phase:'save',done:1,total:1};if(live()){smBar();await smSettle(100,1500)}clearInterval(SM.timer);
    if(live())await new Promise(res=>setTimeout(res,300)); /* the student sees 100 % and «تم حفظ الملخص» before the summary replaces the bar */
    SM.running=null;SM.abort=null;
    if(live()){drawSummary(slug,sc,d,R,smSaved(slug,sc),false);const ok=$('#smv .scope');if(ok)ok.insertAdjacentHTML('afterend','<div class="smdone" role="status">✓ اكتمل التلخيص وحُفظ في «سجل الملخصات».</div>')}else toast('اكتمل الملخص وحُفظ في سجل الملخصات');
  }catch(e){
    const stopped=SM.abort&&SM.abort.signal.aborted&&!SM.stall,stalled=SM.stall;clearInterval(SM.timer);const failPct=SM.pct;SM.running=null;SM.abort=null;SM.stall=false;
    const msg=e&&e.message==='save_failed'?'اكتمل الملخص لكن تعذّر حفظه (مساحة التخزين ممتلئة). لم يُحفظ شيء، اضغط «إعادة المحاولة».':e&&e.message==='no_text'?'لا يوجد نص مقروء في هذه الصفحات من الكتاب، لذلك لن أكتب ملخصاً غير مبني على الكتاب.':stopped?'أُوقف التلخيص.':stalled?'استغرق التلخيص وقتاً أطول من المعتاد وتوقّف. اضغط «إعادة المحاولة».':'تعذّر إكمال التلخيص (انقطاع أو ازدحام). أعد المحاولة.';
    if(live()){const had=smSaved(slug,sc);drawSummary(slug,sc,d,R,had,false,msg);if(!(e&&e.message==='no_text')&&!stopped)$('#smv .smprog')||$('#smv section.scope').insertAdjacentHTML('afterend',smProgHtml(failPct));
      if(!had&&!(e&&e.message==='no_text'))$('#smv').insertAdjacentHTML('beforeend',`<div class="smacts"><button class="btn" onclick="smRegen('${slug}','${sc}')">إعادة المحاولة</button></div>`)}
  }
}
/* PWA: the server reads the chapter / pages from the stage's book (book_pages), writes the summary to the student's account (book_summaries)
   and streams progress; this browser shows it and keeps a copy for the history list. Same progress bar, same stored-before-100 % rule. */
async function smGenerateRemote(slug,sc,d,R){
  const key=smKey(slug,sc);SM.running=key;SM.text='';SM.phase=null;SM.pct=0;SM.target=0;SM.shown=0;SM.stall=false;SM.last=Date.now();SM.abort=new AbortController();
  clearInterval(SM.timer);drawSummary(slug,sc,d,R,null,true);
  const live=()=>cur.v==='sumview'&&cur.id===slug&&smScopeOf(cur)===sc&&$('#smout');let lastDraw=0;
  try{
    const ev=await rmSummarize(slug,sc,R,{regen:!!SUMS.find(slug,sc)||!!cur.regen,signal:SM.abort.signal,onPhase:p=>{SM.phase=p;SM.last=Date.now();if(live())smBar()},onText:t=>{SM.text=t;SM.last=Date.now();if(live()&&Date.now()-lastDraw>200){lastDraw=Date.now();$('#smout').innerHTML=smSecHtml(t);smBar()}}});
    SM.phase={phase:'save',done:1,total:1};if(live()){smBar();await smSettle(100,1500)}
    const m=ev.meta||{};const okSave=SUMS.upsert({slug,scope:sc,chapter_index:R.home,book_title:d.catalog_title||d.title,subject_name:(bySlug(slug)||{}).name||'',chapter_title:R.homeTitle,title:ev.title||R.title,page_from:R.from,page_to:R.to,body:ev.answer,meta:{chunks:m.chunks,chars:m.chars,label:m.label,warnings:m.warnings||[]},server_id:ev.summary_id||null});
    if(!okSave)toast('حُفظ الملخص على حسابك، لكن تعذّر حفظ نسخة في هذا المتصفح.');
    if(live())await new Promise(res=>setTimeout(res,300));SM.running=null;SM.abort=null;
    if(live()){drawSummary(slug,sc,d,R,smSaved(slug,sc)||smRec({id:'tmp',body:ev.answer,updated_at:Date.now(),created_at:Date.now(),meta:m}),false);const ok=$('#smv .scope');if(ok)ok.insertAdjacentHTML('afterend','<div class="smdone" role="status">✓ اكتمل التلخيص وحُفظ في حسابك وفي «سجل الملخصات».</div>')}else toast('اكتمل الملخص وحُفظ في سجل الملخصات');
  }catch(e){
    const stopped=e&&e.code==='aborted';SM.running=null;SM.abort=null;
    const msg=stopped?'أُوقف التلخيص. لم يُحفظ شيء جديد.':e&&e.code==='no_book'?'كتاب هذه المادة لم يُرفع إلى خادم المساعد بعد، لذلك لا يمكن تلخيصه من الخادم الآن.':(e&&e.message)||'تعذّر إكمال التلخيص.';
    if(live()){const had=smSaved(slug,sc);drawSummary(slug,sc,d,R,had,false,msg);if(!had&&!stopped)$('#smv').insertAdjacentHTML('beforeend',`<div class="smacts"><button class="btn" onclick="smRegen('${slug}','${sc}')">إعادة المحاولة</button></div>`)}
  }
}
function smAsk(slug,sc){sc=smSc(sc);const r=SUMS.find(slug,sc);let label,pages=null;
  if(sc.startsWith('pg:')){const [x,y]=sc.slice(3).split('-').map(Number);label=`الصفحات ${x}–${y}`;pages=[x,y]}
  else{const d=BK.data[slug];const ch=d?Grounding.chapters(d.outline,d.pdf_pages)[+sc.slice(3)]:null;label='فصل «'+String((ch&&ch.title)||(r&&r.chapter_title)||'').replace(/^\d+\.\s*/,'')+'»';pages=ch&&ch.pageStart?[ch.pageStart,ch.pageEnd]:null}
  window.__asPending={slug,text:`اشرح لي بتفصيل أكثر ${label}`,pages};prog.book=slug;AS.lesson=null;setTab('assistant')}
function sumsaved(){return bar('ملخص محفوظ')+`<div id="smv" class="smv"></div>`}
function sumsavedAfter(){const r=SUMS.byId(cur.id);const host=$('#smv');if(!host)return;if(!r){host.innerHTML='<div class="shempty"><b>هذا الملخص لم يعد موجوداً</b><p>ربما حُذف. ارجع إلى السجل.</p><button class="btn" onclick="go({v:\'sumhist\'})">سجل الملخصات</button></div>';return}drawSaved(r)}
window.EXTRA_VIEWS=Object.assign(window.EXTRA_VIEWS||{},{sumpick,sumchap,sumview,sumsaved});
window.EXTRA_AFTER=Object.assign(window.EXTRA_AFTER||{},{sumpick:sumpickAfter,sumchap:sumchapAfter,sumview:sumviewAfter,sumsaved:sumsavedAfter});
/* ---- v11: «تلخيص» is a small, elegant entry at the top of «الكتب»; it opens a bottom sheet (subject → chapter). The shelf below is untouched. ---- */
const _books=books;
books=function(){return _books().replace(/<section class="glass scope">[\s\S]*?<\/section>/,`<button type="button" class="sumchip" id="sum-open" aria-haspopup="dialog" onclick="smSheet()"><span class="sci" aria-hidden="true">${gly('layers','')}</span><span class="sct"><b>تلخيص</b><small>لأي فصل من كتبك</small></span><span class="scg" aria-hidden="true">‹</span></button>`)};
window.EXTRA_VIEWS.books=books;
let SMS={slug:null};
const smSheetClose=()=>{const d=$('#smov');if(d)d.remove()};
async function smSheet(){
  if($('#smov'))return;const all=await bkIndex();const mine=all.filter(b=>inStage(b.slug)).sort((a,b)=>stageSubjects().findIndex(s=>s.slug===a.slug)-stageSubjects().findIndex(s=>s.slug===b.slug));
  const d=document.createElement('div');d.id='smov';d.className='pfback';d.onclick=e=>{if(e.target===d)smSheetClose()};
  d.innerHTML=`<section class="pfsheet smsheet" role="dialog" aria-modal="true" aria-labelledby="smsh"><header><b id="smsh">تلخيص فصل</b><button class="ib" aria-label="إغلاق" onclick="smSheetClose()">✕</button></header>
   ${mine.length?`<div class="smlab">١ · المادة</div><div class="smbk" id="smsbk" role="listbox" aria-label="المادة">${mine.map(b=>`<button type="button" role="option" class="smbkb" data-slug="${b.slug}" onclick="smSheetBook('${b.slug}')">${esc((bySlug(b.slug)||{}).name||b.subject||b.title)}</button>`).join('')}</div>
   <div class="smlab">٢ · الفصل أو نطاق صفحات</div><div id="smsrange"></div><div id="smschaps" class="smchaps"><div class="pg" style="padding:14px;text-align:center">اختر المادة أولاً</div></div>`:'<div class="warn">لا توجد كتب مرفوعة لهذه المرحلة بعد.</div>'}</section>`;
  document.body.appendChild(d);
  const first=(SMS.slug&&mine.some(b=>b.slug===SMS.slug))?SMS.slug:(mine.length===1?mine[0].slug:null);if(first)smSheetBook(first)}
async function smSheetBook(slug){
  SMS.slug=slug;document.querySelectorAll('#smsbk .smbkb').forEach(b=>b.classList.toggle('sel',b.dataset.slug===slug));
  const host=$('#smschaps');if(!host)return;host.innerHTML='<div class="pg" style="padding:14px;text-align:center">جارٍ تحميل الفصول…</div>';let d;
  try{d=await bkLoad(slug)}catch(e){if(SMS.slug===slug&&host.isConnected)host.innerHTML=`<div class="warn">تعذّر تحميل الكتاب. تحقّق من الاتصال.</div><button class="btn" onclick="smSheetBook('${slug}')">إعادة المحاولة</button>`;return}
  if(SMS.slug!==slug||!host.isConnected)return;const chs=Grounding.chapters(d.outline,d.pdf_pages);
  const rh=$('#smsrange');if(rh)rh.innerHTML=smRangeHtml(slug,d);
  host.innerHTML=chs.map(c=>{const sv=smSaved(slug,c.idx),pg=c.pageStart?`ص ${c.pageStart}–${c.pageEnd}`:`PDF ${c.pdfStart}–${c.pdfEnd}`;
    return `<button type="button" class="smch" data-ch="${c.idx}" onclick="smSheetGo('${slug}',${c.idx})"><span class="smn">${c.idx+1}</span><span class="smt"><b dir="auto">${esc(c.title.replace(/^\d+\.\s*/,''))}</b><small>${pg}</small></span>${sv?'<span class="chip ok">ملخص محفوظ</span>':''}<span class="smgo">›</span></button>`}).join('')}
function smSheetGo(slug,i){smSheetClose();go({v:'sumview',id:slug,ch:i})}
document.addEventListener('keydown',e=>{if(e.key==='Escape')smSheetClose()});

/* ================= سجل الملخصات: every summary the student creates is saved automatically (book + chapter + dates); list, search, open without regenerating, delete ================= */
const SH={q:'',del:null};
const shDate=t=>new Date(t).toLocaleDateString('ar-IQ',{year:'numeric',month:'short',day:'numeric'});
function shIdea(body){const m=String(body||'').match(/##\s*الفكرة الرئيسية\s*\n([\s\S]*?)(?=\n##\s|$)/);return (m?m[1]:String(body||'')).replace(/[#*_>`-]/g,' ').replace(/\s+/g,' ').trim()}
function shSnippet(r,q){const idea=shIdea(r.body);if(!q)return idea.slice(0,120);const nb=smNorm(r.body),k=nb.indexOf(smNorm(q));
  if(k>=0&&!smNorm(r.chapter_title+' '+r.book_title+' '+r.subject_name).includes(smNorm(q))){const plain=String(r.body).replace(/[#*_>`-]/g,' ').replace(/\s+/g,' ');const at=Math.max(0,smNorm(plain).indexOf(smNorm(q))-40);return '…'+plain.slice(at,at+130)}
  return idea.slice(0,120)}
const shMark=(txt,q)=>{const t=esc(txt);if(!q)return t;const n=smNorm(q).trim();if(!n)return t;const nt=smNorm(txt);const k=nt.indexOf(n);if(k<0)return t;return esc(txt.slice(0,k))+'<mark>'+esc(txt.slice(k,k+n.length))+'</mark>'+esc(txt.slice(k+n.length))};
function shMatches(q){const rows=SUMS.list(),n=smNorm(q).trim();if(!n)return rows;return rows.filter(r=>smNorm([r.book_title,r.subject_name,r.chapter_title,r.title||'',r.page_from?smPg(r.page_from,r.page_to):'',r.body].join(' ')).includes(n))}
function sumhist(){
  if(!prog.stage||!stageObj()){cur={v:'stages'};return stages()}
  return bar('سجل الملخصات')+`<section class="glass scope shhead"><div class="eyebrow">محفوظ في حسابك</div><b>سجل الملخصات</b><div class="pg">كل ملخص تُنشئه يُحفظ هنا تلقائياً. افتحه لتقرأه مجدداً دون إعادة المعالجة.</div></section>
   <div class="shsearch"><input type="search" id="shq" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="ابحث في الملخصات (الكتاب، الفصل، أي كلمة)…" value="${esc(SH.q)}" aria-label="بحث في الملخصات" oninput="shSearch(this.value)"><span id="shcnt" class="shcnt" aria-live="polite"></span></div>
   <div id="shlist" class="shlist"></div>`}
function shDraw(){const host=$('#shlist');if(!host)return;const rows=shMatches(SH.q),all=SUMS.list().length,cnt=$('#shcnt');
  if(cnt)cnt.textContent=all?(SH.q.trim()?rows.length+' من '+all:all+' ملخص'):'';
  if(!all){host.innerHTML=`<div class="shempty"><b>لا توجد ملخصات محفوظة بعد</b><p>اختر «تلخيص» من صفحة الكتب لإنشاء أول ملخص، وسيظهر هنا تلقائياً.</p><button class="btn" onclick="go({v:'books'})">الذهاب إلى الكتب</button></div>`;return}
  if(!rows.length){host.innerHTML=`<div class="shempty"><b>لا نتائج لـ «${esc(SH.q)}»</b><p>جرّب كلمة أخرى أو اسم الكتاب أو عنوان الفصل.</p></div>`;return}
  host.innerHTML=rows.map(r=>{const q=SH.q,conf=SH.del===r.id,upd=Math.abs(r.updated_at-r.created_at)>60000;
    return `<article class="shcard" data-id="${r.id}"><button type="button" class="shopen" onclick="shOpen('${r.id}')" aria-label="فتح ملخص ${esc(r.title||r.chapter_title)}"><span class="shcov"><img src="books/${r.slug}_cover.webp" alt="" loading="lazy" width="46" height="64" onerror="this.style.visibility='hidden'"></span>
      <span class="shtx"><b dir="auto">${shMark((r.title||r.chapter_title||'').replace(/^\d+\.\s*/,'')||'ملخص',q)}</b>${r.page_from?`<span class="chip shpg">${smPg(r.page_from,r.page_to)}</span>`:''}<small dir="auto">${shMark(r.book_title,q)}${r.subject_name&&r.subject_name!==r.book_title?' · '+shMark(r.subject_name,q):''}</small>
      <small class="shdt">أُنشئ ${shDate(r.created_at)}${upd?' · حُدّث '+shDate(r.updated_at):''}</small><span class="shsn" dir="auto">${shMark(shSnippet(r,q),q)}</span></span></button>
      <div class="shact">${conf?`<span class="shq">حذف هذا الملخص نهائياً؟</span><button type="button" class="btn danger" onclick="shDelete('${r.id}')">نعم، احذف</button><button type="button" class="btn ghost" onclick="shAskDel(null)">إلغاء</button>`:`<button type="button" class="btn ghost shdel" onclick="shAskDel('${r.id}')" aria-label="حذف الملخص">حذف</button>`}</div></article>`}).join('')}
function sumhistAfter(){shDraw();if(window.Remote&&Remote.on&&!SM.pulled){SM.pulled=1;smPull().finally(()=>{SM.pulled=0})}}
let _shT=0;function shSearch(v){SH.q=v;SH.del=null;clearTimeout(_shT);_shT=setTimeout(shDraw,120)}
function shAskDel(id){SH.del=id;shDraw()}
function shDelete(id){const ok=SUMS.remove(id);SH.del=null;if(!ok)toast('تعذّر حذف الملخص الآن.');else toast('حُذف الملخص');shDraw()}
function shOpen(id){const r=SUMS.byId(id);if(!r){toast('هذا الملخص لم يعد موجوداً.');shDraw();return}go({v:'sumsaved',id})} /* opens the stored summary itself (by id), never the book */
window.EXTRA_VIEWS.sumhist=sumhist;window.EXTRA_AFTER.sumhist=sumhistAfter;
/* two small entries at the top of «الكتب»: تلخيص (create) and سجل الملخصات (read again) */
const _books2=books;
books=function(){const n=SUMS.list().length,h=_books2();
  return h.replace(/<button type="button" class="sumchip"[\s\S]*?<\/button>/,m=>`<div class="sumchips">${m.replace('class="sumchip"','class="sumchip"')}<button type="button" class="sumchip hist" id="sum-hist" onclick="go({v:'sumhist'})"><span class="sci" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/></svg></span><span class="sct"><b>سجل الملخصات</b><small>${n?n+' ملخص محفوظ':'ملخصاتك السابقة'}</small></span><span class="scg" aria-hidden="true">‹</span></button></div>`)};
window.EXTRA_VIEWS.books=books;
