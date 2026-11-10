/* ================= lesson workspace ================= */
function chunksOf(l){const out=[];for(const b of l.blocks){const ss=b.t.replace(/\s*\n\s*/g,' ').split(/(?<=[.؟!؛])\s+/);let buf='';
  for(const s of ss){if(buf&&(buf+' '+s).length>240){out.push({t:buf.trim(),p:b.p,v:b.v});buf=s}else buf+=(buf?' ':'')+s}
  if(buf.trim())out.push({t:buf.trim(),p:b.p,v:b.v})}return out}
let ttsOn=false;
function stopTTS(){ttsOn=false;try{speechSynthesis.cancel()}catch(e){}}
function speakI(){
  if(!ttsOn||cur.v!=='lesson')return;
  const c=cur.ch[cur.i];if(!c){ttsOn=false;ttsMark();return}
  ttsMark();let u;try{u=new SpeechSynthesisUtterance(c.t)}catch(e){ttsOn=false;return}u.lang='ar';u.rate=.92;
  u.onend=()=>{if(ttsOn&&cur.i<cur.ch.length-1){cur.i++;briefRender();speakI()}else{ttsOn=false;ttsMark()}};u.onerror=()=>{ttsOn=false;ttsMark()};speechSynthesis.speak(u)}
function ttsMark(){const b=$('#tts');if(b)b.textContent=ttsOn?'■ إيقاف':'🔊 استماع'}
function toggleTTS(){
  if(!('speechSynthesis'in window)){$('#lmsg').textContent='المتصفح لا يدعم القراءة الصوتية.';return}
  if(ttsOn){stopTTS();ttsMark();return}
  try{if(!speechSynthesis.getVoices().some(v=>v.lang.toLowerCase().startsWith('ar')))$('#lmsg').textContent='لم أجد صوتاً عربياً على هذا الجهاز؛ قد يُقرأ النص بصوت غير عربي.'}catch(e){}
  ttsOn=true;speakI()}
function lesson(){
  const l=C.lessons.find(x=>x.id===cur.id),s=subj(l.subjectId),mapped=L3(l),labs=MODS.filter(m=>m.subject_slug===s.slug);
  if(!cur.ch){cur.ch=chunksOf(l);cur.i=0;cur.ai=null}
  prog.last=l.id;if(l.blocks.length)setLesson(l.id,10);
  const ch=C.chapters.find(c=>c.id===l.chapterId);
  let h=bar(s.name)+`<div class="eyebrow">${esc(ch?ch.n+'. '+ch.title:'')}</div><h2 style="color:var(--fg);font-size:20px;margin:2px 0 12px;font-weight:700">${esc(l.title)}</h2>`;
  if(mapped.length)h+=`<section class="hero sm" style="height:250px"><div class="scene" id="lscene"></div><div class="over"><div class="eyebrow">◈ مجسّم مرتبط بهذا الدرس</div><b style="font-size:17px">${esc(mapped[0].title)}</b><div class="row" style="margin-top:8px">${mapped.map(m=>`<button class="cta" onclick='go({v:"m3d",id:"${m.id}"})'>ادخل: ${esc(m.title)} ›</button>`).join('')}</div></div></section>`;
  else{const col=HUES[C.subjects.indexOf(s)%HUES.length];
    h+=`<section class="glass gh" style="--gc:${col}"><span style="color:${col};display:flex">${gly(SUBG[s.slug]||'cpu')}</span><div><div class="eyebrow">مساحة الدرس</div><b>${esc(s.name)}</b><div class="pg">${pages(l.pages[0],l.pages[1])}</div>${labs.length?`<div class="row" style="margin-top:8px">${labs.map(m=>`<button class="cta" onclick='go({v:"lab",id:"${m.id}"})'>جرّب: ${esc(m.title)}</button>`).join('')}</div>`:''}</div></section>`}
  if(!l.blocks.length)return h+'<p class="pg">لا يوجد نص منشور لهذا الدرس.</p>';
  h+=`<div class="brief" id="brief"></div><div class="pg" id="lmsg"></div>`+
  `<section class="glass companion"><div class="eyebrow" style="color:var(--violet)">◈ المعلّم الذكي — يجيب من نص هذا الدرس فقط</div><div class="chat" id="chat"></div><div class="row" style="margin:8px 0"><button class="pill" onclick="askL('بسّط لي المقطع الحالي بكلماتك دون إضافة معلومات.')">بسّط المقطع</button><button class="pill" onclick="askL('ما الفكرة الرئيسية في المقطع الحالي؟ ثم اسألني سؤالاً واحداً يقودني للاكتشاف.')">ساعدني أكتشف</button><button class="pill" onclick="aiCheck()">اختبرني</button></div><div class="row"><input class="inp" id="lq" placeholder="اسأل عن هذا الدرس…" onkeydown="if(event.key==='Enter')askL()"><button class="btn" onclick="askL()">أرسل</button></div><div id="aicheck"></div></section>`;
  return h}
function lessonAfter(){
  const l=C.lessons.find(x=>x.id===cur.id),m=L3(l);if(m.length)mountScene($('#lscene'),m[0].root,{rot:.3,zoom:.8});
  if($('#brief'))briefRender()}
function briefRender(){
  const c=cur.ch[cur.i],n=cur.ch.length,last=cur.i>=n-1,l=C.lessons.find(x=>x.id===cur.id),fin=(prog.lessons[l.id]||0)>=100;
  setLesson(l.id,Math.max(prog.lessons[l.id]||0,Math.min(90,(cur.i+1)/n*90)));
  $('#brief').innerHTML=`<div class="row" style="justify-content:space-between"><span class="pg">${cur.i+1} / ${n}</span><span class="pg">${pages(c.p[0],c.p[1])}</span></div><div class="bar" style="margin:6px 0 10px"><i style="width:${(cur.i+1)/n*100}%"></i></div><p>${esc(c.t)}</p>${c.v?'<div class="pg" style="color:var(--warn);margin-top:8px">⚠ يشير هذا المقطع إلى شكل أو جدول غير مضمّن.</div>':''}
  <div class="row" style="margin-top:14px"><button class="btn alt" ${cur.i?'':'disabled'} onclick="stepL(-1)">‹ السابق</button><button class="btn" ${last?'disabled':''} onclick="stepL(1)">التالي ›</button><button class="btn alt" id="tts" onclick="toggleTTS()">${ttsOn?'■ إيقاف':'🔊 استماع'}</button>${last?`<button class="cta" ${fin?'disabled':''} onclick="finishL()">${fin?'تم الإكمال ✓':'أنهيت الدرس ✓'}</button>`:''}</div><div class="pg" style="margin-top:8px">نص مستخرج آلياً (OCR) وقد يحتوي أخطاء — راجع الكتاب المطبوع.</div>`}
function stepL(d){cur.i=Math.max(0,Math.min(cur.ch.length-1,cur.i+d));cur.ai=null;if($('#aicheck'))$('#aicheck').innerHTML='';briefRender()}
function finishL(){setLesson(cur.id,100);award('les:'+cur.id,20,'أنهيت الدرس');briefRender()}
/* lesson companion: sees only this lesson's text; guides instead of dumping answers */
const chatAdd=(cls,t)=>{const c=$('#chat');const d=document.createElement('div');d.className='msg '+cls;d.textContent=t;c.appendChild(d);c.scrollTop=c.scrollHeight;return d};
let busyL=false;
async function askL(q){
  const inp=$('#lq');q=(q||inp.value||'').trim();if(!q||busyL)return;inp.value='';busyL=true;chatAdd('me',q);const b=chatAdd('ai','…');
  try{
    const sample=await claude.use('sample');if(!sample){b.textContent='المعلّم الذكي متاح عند فتح الصفحة داخل Claude.';busyL=false;return}
    const l=C.lessons.find(x=>x.id===cur.id),bk=(C.books.find(x=>x.slug===(subj(l.subjectId)||{}).slug)||{}).title||'';
    const text=cur.ch.map((c,i)=>(i===cur.i?'>>> [المقطع الحالي] ':'')+`(${pages(c.p[0],c.p[1])}) ${c.t}`).join('\n').slice(0,7000);
    const hist=(cur.hist=cur.hist||[]).slice(-3).map(h=>`س: ${h.q}\nج: ${h.a}`).join('\n');
    const prompt=['أنت معلّم تقني لطلاب التعليم المهني في العراق. أجب بالعربية الفصحى المبسّطة وبإيجاز.',
      'المصدر الوحيد المسموح: نص الدرس أدناه (مستخرج آلياً من الكتاب وقد يحتوي أخطاء OCR). لا تستعمل أي معلومة تقنية من خارجه حتى لو كنت تعرفها.',
      'إن لم يغطِّ النص السؤال فقل: "لم يتناول هذا الدرس هذه النقطة" وأرشد الطالب لمراجعة الكتاب. لا تخمّن.',
      `اذكر المصدر بصيغة (${bk}، ص رقم) حسب أرقام الصفحات في النص. إن بدا النص مشوّهاً فنبّه الطالب.`,
      'شجّع الاكتشاف: اشرح ثم اطرح سؤالاً قصيراً واحداً يقود الطالب للخطوة التالية، ولا تعطِ كل الإجابة دفعة واحدة إن كان السؤال تدريباً.',
      `عنوان الدرس: ${l.title}`,'--- نص الدرس ---',text,'--- سجل المحادثة ---',hist||'(لا يوجد)','--- سؤال الطالب ---',q].join('\n');
    const r=await sample(prompt,{cache:false,modelTier:'quick',onText:({text})=>{b.textContent=text}});
    b.textContent=r.text||'لم يصل رد.';cur.hist.push({q,a:r.text});
  }catch(e){b.textContent=e&&e.code==='not_granted'?'لم تُمنح صلاحية المعلّم الذكي.':e&&e.code==='rate_limited'?'طلبات كثيرة الآن. انتظر قليلاً.':'تعذّر الوصول إلى المعلّم الذكي الآن.'}
  busyL=false}
async function aiCheck(){
  const box=$('#aicheck');box.innerHTML='<p class="pg">جارٍ توليد سؤال من المقطع الحالي…</p>';
  try{
    if(window.Remote&&Remote.on){const c=cur.ch[cur.i],l=C.lessons.find(x=>x.id===cur.id),s=l&&subj(l.subjectId);const r=await rmQuiz(s&&s.slug,[c.p[0],c.p[1]]);
      if(r.status!=='ok'){box.innerHTML='<p class="pg">'+esc(r.answer||'تعذّر توليد سؤال الآن.')+'</p>';return}
      cur.ai={q:r.item.stem,options:r.item.options,answer:r.item.answer,why:r.item.explanation,i:cur.i,pick:null};aiDraw();return}
    const sample=await claude.use('sample');if(!sample){box.innerHTML='<p class="pg">المعلّم الذكي متاح عند فتح الصفحة داخل Claude.</p>';return}
    const c=cur.ch[cur.i];
    const j=await sample.json(['اكتب سؤال اختيار من متعدد واحداً بالعربية يختبر فهم المقطع التالي فقط، دون أي معلومة من خارجه.','أعد JSON فقط بالشكل: {"q":"...","options":["..","..","..",".."],"answer":0,"why":"جملة تشرح الإجابة من النص"} حيث answer فهرس الإجابة الصحيحة (0-3) والخيارات الأربعة متقاربة المعقولية.','--- المقطع ---',c.t].join('\n'),{cache:false,modelTier:'quick'});
    if(!j||typeof j.q!=='string'||!Array.isArray(j.options)||j.options.length!==4||!Number.isInteger(j.answer)||j.answer<0||j.answer>3)throw new Error('bad');
    cur.ai={...j,i:cur.i,pick:null};aiDraw()
  }catch(e){box.innerHTML='<p class="pg">تعذّر توليد سؤال الآن.</p>'}}
function aiDraw(){const a=cur.ai,p=a.pick!=null;$('#aicheck').innerHTML=`<div class="warn">سؤال مولَّد آلياً من نص المقطع — لم يراجعه معلّم بشري.</div><div class="q" style="font-size:17px">${esc(a.q)}</div>`+a.options.map((o,k)=>`<button class="opt ${p?(k===a.answer?'right':k===a.pick?'wrong':''):''}" ${p?'disabled':''} onclick="aiPick(${k})">${esc(o)}</button>`).join('')+(p?`<p>${a.pick===a.answer?'<b class="ok">إجابة صحيحة</b>':'<b class="no">ليست الصحيحة</b>'} — ${esc(a.why||'')}</p>`:'')}
function aiPick(k){if(!cur.ai||cur.ai.pick!=null)return;cur.ai.pick=k;if(k===cur.ai.answer)award('ai:'+cur.id+':'+cur.ai.i,5,'إجابة صحيحة عن المقطع');aiDraw()}
/* ================= quiz ================= */
let qz={i:0,ok:0,pick:null,gain:0};
function quiz(){
  if(cur.fresh!==false){qz={i:0,ok:0,pick:null,gain:0};cur.fresh=false}
  const qs=QS.filter(q=>q.bookSlug===cur.slug),s=bySlug(cur.slug);
  if(qz.i>=qs.length)return bar('نتيجة الاختبار')+`<div class="glass" style="text-align:center;margin-top:20px"><div class="eyebrow">${esc(s.name)}</div><div style="font-size:46px;font-family:var(--mono);color:var(--accent)">${qz.ok}<small style="font-size:20px;color:var(--muted)"> / ${qs.length}</small></div><p>+${qz.gain} XP في هذه الجولة</p><div class="row" style="justify-content:center"><button class="cta" onclick="cur.fresh=true;render()">أعد الاختبار</button><button class="cta ghost" onclick="back()">رجوع</button></div></div>`;
  const q=qs[qz.i],a=qz.pick!=null;
  return bar('اختبار: '+s.name)+`<div class="stepper">${qs.map((_,k)=>`<i class="${k<=qz.i?'on':''}"></i>`).join('')}</div><div class="q">${esc(q.stem)}</div>`+
   q.options.map((o,k)=>`<button class="opt ${a?(k===q.answer?'right':k===qz.pick?'wrong':''):''}" ${a?'disabled':''} onclick="pickAns(${k})">${esc(o)}</button>`).join('')+
   (a?`<div class="glass" style="margin-top:12px"><b class="${qz.pick===q.answer?'ok':'no'}">${qz.pick===q.answer?'إجابة صحيحة':'إجابة خاطئة'}</b><p style="margin:6px 0">${esc(q.explanation)}</p><span class="chip">${esc(q.source.book)} — ص ${q.page}</span><div style="margin-top:12px"><button class="cta" onclick="qz.i++;qz.pick=null;render()">${qz.i+1>=qs.length?'النتيجة':'السؤال التالي ›'}</button></div></div>`:'')}
function pickAns(k){const qs=QS.filter(q=>q.bookSlug===cur.slug),q=qs[qz.i];qz.pick=k;const ok=k===q.answer;if(ok){qz.ok++;if(award('q:'+q.id,10,'إجابة صحيحة'))qz.gain+=10}prog.answers[q.id]=ok;save();render()}
/* ================= challenges ================= */
function chals(){
  const g=MISSIONS.filter(m=>m.grp==='lab'),p=MISSIONS.filter(m=>m.grp==='play');
  return hud('التحديات')+`<div class="strip"><div><b>${MISSIONS.filter(m=>prog.mis[m.id]).length}/${MISSIONS.length}</b><span>مهام منجزة</span></div><div><b>${prog.xp}</b><span>XP</span></div></div>`+
  `<h3 class="sec">داخل المجسّمات<small>تُحتسب تلقائياً أثناء الاستكشاف</small></h3>${g.map(missionTile).join('')}`+
  `<h3 class="sec">ساحة التحدّي<small>المحاكي يتحقق من الحل</small></h3>${p.map(missionTile).join('')}`+
  `<h3 class="sec">تحدٍّ جديد كل مرة</h3><button class="tile" onclick='go({v:"chal",id:"aigen"})'><span class="ico" style="background:rgba(139,92,246,.18);color:var(--violet)">◈</span><span><b>ولّد لي تحدياً بالمعلّم الذكي</b><small>يصيغ المعلّم المهمة، ويتحقق محاكي ALU من حلّك</small></span><span class="xp">30 XP</span></button>`}
let ch={op:'add',b:0,res:null,hint:false},gq={r:0,pick:null,ok:null},od={picked:[],bad:false};
const ALU=()=>Learn3D.Sims;
const FLAGN={zf:'ZF — علم الصفر',sf:'SF — علم الإشارة',cf:'CF — علم الحمل'};
function chal(){
  if(cur.fresh!==false){cur.fresh=false;ch={op:'add',b:0,res:null,hint:false};gq={r:0,pick:null,ok:null};od={picked:[],bad:false}}
  const id=cur.id;
  if(id==='order')return orderView();
  if(id==='gates')return gatesView();
  if(id==='aigen')return aigenView();
  return bar(missionById(id).t)+aluBoard(missionById(id),!!prog.mis[id])}
function aluBoard(c,done){
  window.__c=c;
  const S=ALU(),op=S.ALU_OPS.find(o=>o.id===ch.op),r=ch.res,hit=r&&((c.flag==='zf'&&r.zf===1)||(c.flag==='sf'&&r.sf===1)||(c.flag==='cf'&&r.cf===1));
  const reg=(n,v,tg)=>`<div class="reg ${v?'on':''}"><b>${n}${tg?' ◎':''}</b>${v==null?'—':v}</div>`;
  return `<div class="objective">${esc(c.d)}</div><div class="pg">الهدف: رفع ${FLAGN[c.flag]}</div>
  <div class="board"><span class="chip" style="direction:ltr">A = ${c.a} = ${S.bin8(c.a)}</span>
  <label>العملية <select onchange="ch.op=this.value;ch.res=null;render()">${S.ALU_OPS.map(o=>`<option value="${o.id}" ${o.id===ch.op?'selected':''}>${esc(o.ar)}</option>`).join('')}</select></label>
  ${op.bin?`<label>B <input type="number" inputmode="numeric" min="0" max="255" value="${ch.b}" style="width:84px" oninput="ch.b=Math.max(0,Math.min(255,+this.value||0));ch.res=null"></label>`:`<span class="pg">هذه العملية لا تستعمل B</span>`}
  <button class="cta" onclick="runAlu()">نفّذ</button></div>`+
  (r?`<div class="glass"><div class="pg">الناتج</div><div class="out ${hit?'one':''}" style="font-size:18px">${S.bin8(r.result)} = ${r.result}${r.write?'':' (لا يُخزَّن في A)'}</div><div class="row" style="margin-top:10px">${reg('ZF',r.zf,c.flag==='zf')}${reg('SF',r.sf,c.flag==='sf')}${reg('CF',r.cf,c.flag==='cf')}</div>${r.cf==null?'<div class="pg" style="margin-top:6px">CF لا يتأثر بهذه العملية (يصاحب الجمع والطرح والمقارنة فقط).</div>':''}</div>`+(hit?`<div class="glass" style="border-color:var(--ok);margin-top:10px"><b class="ok">✓ نجحت — تحقّق منها المحاكي نفسه</b><div class="row" style="margin-top:10px"><button class="cta" onclick="back()">رجوع للتحديات</button><button class="cta ghost" onclick="ch.res=null;render()">جرّب حلاً آخر</button></div></div>`:`<div class="pg" style="margin-top:8px">لم يرتفع ${FLAGN[c.flag]} بعد. غيّر العملية أو B وأعد المحاولة.</div>`):'')+
  (c.hint?`<div style="margin-top:12px">${ch.hint?`<div class="warn">${esc(c.hint)}</div>`:`<button class="pill" onclick="ch.hint=true;render()">تلميح</button>`}</div>`:'')+
  (c.src?`<div class="warn">${esc(c.src)}</div>`:'')}
function runAlu(){const c=window.__c;const r=ALU().aluOp(ch.op,c.a,ch.b);ch.res=r;const hit=(c.flag==='zf'&&r.zf===1)||(c.flag==='sf'&&r.sf===1)||(c.flag==='cf'&&r.cf===1);
  if(hit){if(c.mission!==false&&missionById(c.id))completeMission(c.id);else award('aic:'+c.a+c.flag,c.xp||30,'تحدٍّ مولَّد')}render()}
/* gates */
const GROUNDS=[{t:[1,0,0,0],n:'جولة 1'},{t:[0,1,1,0],n:'جولة 2'},{t:[1,1,1,0],n:'جولة 3'}];
function gatesView(){
  const m=MODS.find(x=>x.kind==='logic_gates'),G=m.gates.filter(g=>g.inputs===2),R=GROUNDS[Math.min(gq.r,2)];
  if(gq.r>=GROUNDS.length)return bar('ألغاز البوابات')+`<div class="glass" style="text-align:center"><b class="ok">✓ حللت الجولات الثلاث</b><div class="row" style="justify-content:center;margin-top:12px"><button class="cta" onclick="back()">رجوع</button></div></div>`;
  const pick=gq.pick!=null?G[gq.pick]:null,rows=[[0,0],[0,1],[1,0],[1,1]];
  const outs=pick?rows.map(x=>+GATE[pick.id](x.map(Boolean))):null,match=outs&&outs.every((o,i)=>o===R.t[i]);
  return bar('ألغاز البوابات')+`<div class="stepper">${GROUNDS.map((_,k)=>`<i class="${k<=gq.r?'on':''}"></i>`).join('')}</div><div class="objective">${R.n}: اختر البوابة التي يطابق جدول صدقها العمود «المطلوب».</div>
  <div class="chips">${G.map((g,k)=>`<button class="pill ${gq.pick===k?'sel':''}" onclick="gq.pick=${k};render()">${esc(g.name)}</button>`).join('')}</div>
  <table class="tt"><tr><th>A</th><th>B</th><th>المطلوب</th><th>${pick?esc(pick.name):'اختيارك'}</th></tr>${rows.map((x,i)=>`<tr><td>${x[0]}</td><td>${x[1]}</td><td>${R.t[i]}</td><td class="${outs?(outs[i]===R.t[i]?'ok':'no'):''}">${outs?outs[i]+(outs[i]===R.t[i]?' ✓':' ✗'):'—'}</td></tr>`).join('')}</table>
  <div class="row"><button class="cta" ${match?'':'disabled'} onclick="gq.r++;gq.pick=null;if(gq.r>=GROUNDS.length)completeMission('gates');render()">${match?'تأكيد والانتقال ›':'طابق كل الصفوف'}</button></div><div class="pg" style="margin-top:8px">جداول الصدق محسوبة برمجياً من تعريف البوابة.</div>`}
/* cycle ordering */
const ODSTEPS=['نسخ عنوان التعليمة من PC إلى MAR','قراءة التعليمة من الذاكرة إلى MBR وزيادة PC','نقل التعليمة من MBR إلى IR','فك شفرة التعليمة في وحدة السيطرة','السماح بجلب محتوى B','الجمع A ← A+B وتخزين الناتج في A'];
const ODSHUF=[3,0,5,2,4,1];
function orderView(){
  const next=od.picked.length,done=next>=6;
  return bar('رتّب أطوار التنفيذ')+`<div class="objective">المس الأحداث بالترتيب الذي تحدث به داخل المعالج في دورة التعليمة ADD A,B.</div><div class="seq">${ODSHUF.map(i=>`<button class="${od.picked.includes(i)?'used':''}" ${od.picked.includes(i)?'disabled':''} onclick="odPick(${i})">${esc(ODSTEPS[i])}</button>`).join('')}</div>
  ${od.bad?'<div class="warn">ليس هذا هو الحدث التالي — فكّر في ما يحتاجه كل طور من الطور الذي قبله.</div>':''}
  <div class="glass"><div class="pg">تسلسلك (${next}/6)</div>${od.picked.map((i,k)=>`<div class="osi on"><i>T${k}</i><span>${esc(ODSTEPS[i])}</span></div>`).join('')||'<div class="pg">—</div>'}</div>
  ${done?`<div class="glass" style="border-color:var(--ok);margin-top:10px"><b class="ok">✓ ترتيب صحيح</b><p class="pg">راجع الدورة حيّة داخل مختبر المعالج ← المعالج الدقيق ← محاكاة. المصدر: المعالجات الدقيقة ص 28–31.</p><div class="row"><button class="cta" onclick='go({v:"m3d",id:"cpu_lab",mission:"lab_sim"})'>شاهدها في المجسّم ›</button><button class="cta ghost" onclick="back()">رجوع</button></div></div>`:''}`}
function odPick(i){if(od.picked.length>=6)return;if(i===od.picked.length){od.picked.push(i);od.bad=false;if(od.picked.length===6)completeMission('order')}else od.bad=true;render()}
/* AI-generated challenge: the model writes the framing; the simulator is the judge */
function solvable(a,flag){const S=ALU();for(const o of S.ALU_OPS)for(let b=0;b<(o.bin?256:1);b++){const r=S.aluOp(o.id,a,b);if((flag==='zf'&&r.zf)||(flag==='sf'&&r.sf)||(flag==='cf'&&r.cf===1))return true}return false}
function localChal(){const F=['zf','sf','cf'],f=F[Math.floor(Math.random()*3)];let a;do{a=Math.floor(Math.random()*256)}while(!solvable(a,f));
  return {id:'aigen',a,flag:f,d:`A=${a}. ارفع ${FLAGN[f]} بعملية واحدة.`,xp:30,hint:'جرّب عدة عمليات وراقب الأعلام والخانات الثنائية.',mission:false,src:'تحدٍّ من المولّد المحلي (بلا ذكاء اصطناعي).'}}
async function genChal(){
  cur.busy=true;cur.c=null;render();let c=null;
  try{const sample=await claude.use('sample');if(sample){
    const j=await sample.json(['ولّد تحدياً لمحاكي وحدة الحساب والمنطق ذي 8 خانات (قيم 0–255).','أعد JSON فقط: {"a":عدد صحيح 0-255,"flag":"zf" أو "sf" أو "cf","story":"جملة عربية قصيرة (≤120 حرفاً) تصوغ المهمة بأسلوب مشوّق دون ذكر الحل ودون معلومات تقنية غير مؤكدة"}','العلم المطلوب رفعه هو الهدف، ويجب أن يكون ممكناً. لا تضف شيئاً خارج JSON.'].join('\n'),{cache:false,modelTier:'quick'});
    if(j&&Number.isInteger(j.a)&&j.a>=0&&j.a<=255&&['zf','sf','cf'].includes(j.flag)&&typeof j.story==='string'&&solvable(j.a,j.flag))c={id:'aigen',a:j.a,flag:j.flag,d:`A=${j.a}. ${j.story.slice(0,160)}`,xp:30,hint:'جرّب عدة عمليات وراقب الأعلام والخانات الثنائية.',mission:false,src:'صيغة المهمة من المعلّم الذكي (غير مراجَعة). التحقق من الحل يتم بالمحاكي نفسه، وليس بالذكاء الاصطناعي.'}}}catch(e){}
  cur.busy=false;cur.c=c||localChal();ch={op:'add',b:0,res:null,hint:false};render()}
function aigenView(){
  if(cur.busy)return bar('تحدٍّ مولَّد')+`<div class="glass" style="text-align:center"><div class="eyebrow" style="color:var(--violet)">◈ المعلّم يصمّم تحدياً…</div></div>`;
  if(!cur.c)return bar('تحدٍّ مولَّد')+`<div class="glass"><b>تحدٍّ جديد في كل مرة</b><p class="pg">يصوغ المعلّم الذكي مهمة على محاكي وحدة الحساب والمنطق، ثم يتحقق المحاكي — لا الذكاء الاصطناعي — من حلّك. إن لم يتوفّر المعلّم نستعمل مولّداً محلياً ونذكر ذلك.</p><button class="cta" onclick="genChal()">ولّد تحدياً</button></div>`;
  return bar('تحدٍّ مولَّد')+aluBoard(cur.c,false)+`<div class="row" style="margin-top:12px"><button class="cta ghost" onclick="genChal()">تحدٍّ آخر</button></div>`}
/* ================= labs (3D) ================= */
function m3d(){const m=M3.models.find(x=>x.id===cur.id),ms=cur.mission&&missionById(cur.mission);return bar(m.title)+(ms?`<div class="objective">◎ ${esc(ms.d)}</div>`:'')+`<div id="m3d-root"></div>`}
function m3dAfter(){const m=M3.models.find(x=>x.id===cur.id);
  live=Learn3D.mount($('#m3d-root'),m,{backend:'canvas',tutor:askTutor,dockTutor:true,theme:{accent:'#22d3ee',line:'rgba(120,200,255,.7)',holo:true,neon:true},onEvent:labEvent})}
function labEvent(e){
  const k=e.model+':';
  if(e.type==='inspect'){award('insp:'+k+e.level+':'+e.part,2,'فحصت جزءاً');if(e.model==='cpu_lab'&&e.level==='cpu_micro'&&e.part==='cu')completeMission('lab_pick')}
  else if(e.type==='level'&&e.depth>1)award('lvl:'+k+e.level,10,'دخلت مستوى داخلياً');
  else if(e.type==='teardown_done'){award('td:'+k+e.level,15,'أكملت التفكيك');if(e.model==='cpu_lab')completeMission('lab_td')}
  else if(e.type==='reassembled')award('ra:'+k+e.level,10,'أعدت التركيب');
  else if(e.type==='sim_done'){award('sim:'+e.sim,25,'أنهيت المحاكاة');if(e.sim==='cycle')completeMission('lab_sim')}
  checkAch();save()}
function labHooks(){
  if(cur.v==='lab'||cur.v==='m3d')award('open:'+cur.id,5,'دخلت مختبراً جديداً');
  if(cur.v==='lab'){const m=MODS.find(x=>x.id===cur.id);
    if(m.kind==='cpu_cycle'&&cpu&&cpu.ph>=6)award('lab:cycle',20,'أنهيت دورة الجلب والتنفيذ');
    if(m.kind==='osi'&&osi.step>=m.layers.length-1)award('lab:osi',20,'عبرت كل طبقات OSI');
    if(m.kind==='logic_gates'&&lg.in.some(Boolean))award('lab:gate:'+m.gates[lg.g].id,4,'جرّبت بوابة');
    if(m.kind==='topologies'&&tp.s!=null)award('lab:topo:'+tp.t+':'+tp.s,6,'جرّبت سيناريو عطل')}}
