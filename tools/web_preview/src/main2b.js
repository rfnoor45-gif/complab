/* ================= missions ================= */
const MISSIONS=[
 {id:'lab_pick',ic:'◎',grp:'lab',t:'حدّد وحدة السيطرة',d:'ادخل مختبر المعالج، افتح المعالج الدقيق، ثم المس وحدة السيطرة المنطقية (CU).',xp:40},
 {id:'lab_td',ic:'✦',grp:'lab',t:'فكّك المعالج',d:'في مختبر المعالج، افتح تبويب «تفكيك» وشغّل التفكيك حتى تنفصل كل أجزاء المستوى.',xp:40},
 {id:'lab_sim',ic:'▶',grp:'lab',t:'شغّل دورة التعليمة',d:'في مختبر المعالج، ادخل المعالج الدقيق، افتح «محاكاة» وأكمل أطوار T0–T5.',xp:50},
 {id:'order',ic:'⇢',grp:'play',t:'رتّب أطوار التنفيذ',d:'رتّب ستة أحداث لدورة ADD A,B كما تحدث داخل المعالج.',xp:50},
 {id:'alu_zero',ic:'Z',grp:'play',t:'علم الصفر ZF',d:'A=9. اختر عملية وقيمة B تجعل الناتج صفراً فيرتفع ZF.',xp:40,a:9,flag:'zf',hint:'فكّر: ما العملية التي تعطي صفراً عندما يتساوى المدخلان؟ وهل هناك عملية لا تحتاج B أصلاً؟'},
 {id:'alu_carry',ic:'C',grp:'play',t:'علم الحمل CF',d:'A=200. اجعل CF=1. تذكّر أن الحمل يصاحب الجمع والطرح والمقارنة فقط.',xp:50,a:200,flag:'cf',hint:'8 خانات تتّسع حتى 255. ماذا يحدث إذا تجاوز ناتج الجمع هذا الحد؟'},
 {id:'alu_neg',ic:'S',grp:'play',t:'علم الإشارة SF',d:'A=3. اجعل خانة الإشارة (الخانة الأعلى للناتج) تساوي 1.',xp:50,a:3,flag:'sf',hint:'جرّب طرح عدد أكبر من 3، وراقب الخانة الأولى من الناتج الثنائي.'},
 {id:'gates',ic:'⊕',grp:'play',t:'ألغاز البوابات',d:'اختر البوابة التي يطابق جدول صدقها الجدول المطلوب (3 جولات).',xp:60},
];
const missionById=id=>MISSIONS.find(m=>m.id===id);
function completeMission(id){if(prog.mis[id])return;prog.mis[id]=1;const m=missionById(id);award('mis:'+id,m.xp,'أنجزت المهمة: '+m.t);save()}
function startMission(id){const m=missionById(id);if(m.grp==='lab')go({v:'m3d',id:'cpu_lab',mission:id});else go({v:'chal',id})}
const missionTile=m=>`<button class="tile ${prog.mis[m.id]?'d':''}" onclick="startMission('${m.id}')"><span class="ico">${prog.mis[m.id]?'✓':m.ic}</span><span><b>${esc(m.t)}</b><small>${esc(m.d)}</small></span><span class="xp">${m.xp} XP</span></button>`;
/* ================= home ================= */
const PORTALS=()=>{
  const P=[];const m3=id=>M3.models.find(m=>m.id===id);
  const cl=m3('cpu_lab'),su=m3('system_unit');
  if(cl)P.push({go:{v:'m3d',id:'cpu_lab'},t:cl.title,s:'تفكيك • محاكاة • ALU',g:'cpu',tags:['3D','SIM'],c:['#0b3a52','#07101e'],glow:'rgba(34,211,238,.4)',gc:'#22d3ee',key:'cpu_lab'});
  if(su)P.push({go:{v:'m3d',id:'system_unit'},t:su.title,s:'فكّ الحاسوب قطعة قطعة',g:'board',tags:['3D'],c:['#1a2c5c','#07101e'],glow:'rgba(59,130,246,.45)',gc:'#60a5fa',key:'system_unit'});
  const ml={cpu_cycle:['cpu','SIM','#2a1d5c','rgba(139,92,246,.45)','#a78bfa'],logic_gates:['gate','LAB','#0b3a52','rgba(34,211,238,.4)','#22d3ee'],topologies:['net','LAB','#1a2c5c','rgba(59,130,246,.45)','#60a5fa'],osi_layers:['layers','SIM','#2a1d5c','rgba(139,92,246,.45)','#a78bfa']};
  MODS.forEach(m=>{const x=ml[m.id];if(x)P.push({go:{v:'lab',id:m.id},t:m.title,s:m.kind==='osi'?'ارسل بيانات عبر الطبقات':m.kind==='logic_gates'?'بوابات وجداول صدق حيّة':m.kind==='topologies'?'اقطع وصلة وشاهد الأثر':'خطوة بخطوة',g:x[0],tags:[x[1]],c:[x[2],'#07101e'],glow:x[3],gc:x[4],key:m.id})});
  return P};
function homeFirst(){}
function home(){
  const nm=MISSIONS.find(m=>!prog.mis[m.id]),last=prog.last&&C.lessons.find(l=>l.id===prog.last);
  const mdone=MISSIONS.filter(m=>prog.mis[m.id]).length,adone=Object.keys(prog.ach).length;
  return hud('مختبر الحاسوب')+
  `<section class="hero" aria-label="مشهد حي للمعالج"><div class="scene" id="hscene"></div><div class="over"><div class="eyebrow">LIVE · MICROPROCESSOR</div><h2>شاهد المعالج وهو ينفّذ تعليمة</h2><div class="row"><button class="cta" onclick='go({v:"m3d",id:"cpu_lab"})'>ادخل المختبر ›</button><button class="cta ghost" onclick="setTab('chals')">المهام</button></div></div></section>`+
  `<div class="strip"><div><b>${lvlOf(prog.xp)}</b><span>${rankOf(lvlOf(prog.xp))}</span></div><div><b>${mdone}/${MISSIONS.length}</b><span>مهام</span></div><div><b>${adone}/${ACH.length}</b><span>إنجازات</span></div></div>`+
  (nm?`<h3 class="sec">مهمتك التالية</h3>${missionTile(nm)}`:`<div class="glass">أنجزت كل مهام المختبر. تابع الدروس أو ولّد تحدياً جديداً من تبويب التحديات.</div>`)+
  (last?`<button class="tile" onclick='go({v:"lesson",id:"${last.id}"})'><span class="ico">☰</span><span><b>تابع: ${esc(last.title)}</b><small>${esc((subj(last.subjectId)||{}).name)} • ${pages(last.pages[0],last.pages[1])}</small></span></button>`:'')+
  `<h3 class="sec">بوابات المختبر<small>اسحب ›</small></h3><div class="portals">`+PORTALS().map(p=>`<button class="portal" style="--c1:${p.c[0]};--c2:${p.c[1]};--glow:${p.glow};--gc:${p.gc}" onclick='go(${JSON.stringify(p.go)})'>${prog.got['open:'+p.key]?'<span class="done">✓</span>':''}${gly(p.g)}<span><b>${esc(p.t)}</b><small>${esc(p.s)}</small><span class="tags">${p.tags.map(t=>`<span class="tag">${t}</span>`).join('')}</span></span></button>`).join('')+`</div>`+
  `<h3 class="sec">مجالاتك<small>الحلقة = تقدّمك</small></h3><div class="orbs">${C.subjects.slice().sort((a,b)=>a.order-b.order).map(orb).join('')}</div>`;
}
function homeAfter(){mountScene($('#hscene'),'cpu_micro',{rot:.22,cycle:true,zoom:.78})}
/* ================= map (curriculum) ================= */
function map(){
  let h=hud('خريطة المنهج');
  for(const g of C.grades.slice().sort((a,b)=>a.order-b.order)){
    const ss=C.subjects.filter(s=>s.gradeId===g.id).sort((a,b)=>a.order-b.order);if(!ss.length)continue;
    h+=`<h3 class="sec">${esc(g.name)}<small>${ss.length} مواد</small></h3>`;
    h+=ss.map(s=>{const L=lessonsOf[s.id]||[],d=L.filter(l=>(prog.lessons[l.id]||0)>=100).length,col=HUES[C.subjects.indexOf(s)%HUES.length];
      const has3=M3.models.some(m=>m.book_slug===s.slug),hasL=MODS.some(m=>m.subject_slug===s.slug);
      return `<button class="tile" onclick='go({v:"subject",id:"${s.id}"})'><svg viewBox="0 0 80 80" width="54" height="54" style="flex:none">${ring(L.length?d/L.length:0,34,5,col)}<g transform="translate(20 20) scale(.625)" style="color:${col}"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${GL[SUBG[s.slug]||'cpu']}</g></g></svg><span><b>${esc(s.name)}</b><small>${(chaptersOf[s.id]||[]).length} فصول • ${d}/${L.length} دروس</small>${has3||hasL?`<span class="tags">${has3?'<span class="tag">3D</span>':''}${hasL?'<span class="tag">LAB</span>':''}</span>`:''}</span></button>`}).join('')}
  return h}
/* ================= subject ================= */
function subject(){
  const s=subj(cur.id),L=lessonsOf[s.id]||[],chs=chaptersOf[s.id]||[],col=HUES[C.subjects.indexOf(s)%HUES.length];
  const labs=MODS.filter(m=>m.subject_slug===s.slug),m3=M3.models.filter(m=>m.book_slug===s.slug),qn=QS.filter(q=>q.bookSlug===s.slug).length;
  cur.open=cur.open||{};
  let h=bar(s.name)+`<div class="glass gh"><svg viewBox="0 0 80 80" width="84" height="84" style="flex:none">${ring(subjProg(s),36,4,col)}<g transform="translate(20 20) scale(.625)" style="color:${col}"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${GL[SUBG[s.slug]||'cpu']}</g></g></svg><div><div class="eyebrow">${esc(gradeName(s.gradeId))}</div><b style="font-size:17px">${esc(s.name)}</b><div class="pg">${L.filter(l=>(prog.lessons[l.id]||0)>=100).length}/${L.length} دروس مكتملة</div></div></div>`;
  if(m3.length||labs.length||qn){h+=`<h3 class="sec">ابدأ بالتجربة</h3><div class="portals">`+
    m3.map(m=>`<button class="portal" style="--c1:#0b3a52;--c2:#07101e" onclick='go({v:"m3d",id:"${m.id}"})'>${gly(m.id==='cpu_lab'?'cpu':'board')}<span><b>${esc(m.title)}</b><small>مجسّم تفاعلي</small><span class="tags"><span class="tag">3D</span></span></span></button>`).join('')+
    labs.map(m=>`<button class="portal" style="--c1:#2a1d5c;--c2:#07101e;--gc:#a78bfa;--glow:rgba(139,92,246,.45)" onclick='go({v:"lab",id:"${m.id}"})'>${gly(m.kind==='logic_gates'?'gate':m.kind==='osi'?'layers':m.kind==='topologies'?'net':'cpu')}<span><b>${esc(m.title)}</b><small>مختبر تفاعلي</small><span class="tags"><span class="tag">LAB</span></span></span></button>`).join('')+
    (qn?`<button class="portal" style="--c1:#1a2c5c;--c2:#07101e;--gc:#60a5fa" onclick='go({v:"quiz",slug:"${s.slug}",fresh:true})'>${gly('target')}<span><b>اختبار سريع</b><small>${qn} سؤالاً من الكتاب</small><span class="tags"><span class="tag">XP</span></span></span></button>`:'')+`</div>`}
  h+=`<h3 class="sec">مسارات الفصول<small>${chs.length} فصول</small></h3>`;
  for(const ch of chs){const LL=L.filter(l=>l.chapterId===ch.id);if(!LL.length)continue;const open=!!cur.open[ch.id],dn=LL.filter(l=>(prog.lessons[l.id]||0)>=100).length;
    h+=`<div class="chapter"><button class="ct" onclick="toggleCh('${ch.id}')"><span><b>${ch.n}. ${esc(ch.title)}</b><br><small>${dn}/${LL.length} • ${pages(ch.pageStart,ch.pageEnd)}</small></span><span>${open?'⌃':'⌄'}</span></button>
    <div class="dots">${LL.map(l=>`<i class="dot ${(prog.lessons[l.id]||0)>=100?'d':(prog.lessons[l.id]||0)>0?'p':''} ${L3(l).length?'l':''}"></i>`).join('')}</div>`+
    (open?`<div class="lchips">${LL.map(l=>`<button class="lchip ${(prog.lessons[l.id]||0)>=100?'d':''}" onclick='go({v:"lesson",id:"${l.id}"})'>${esc(l.title)}<span class="pg">${pages(l.pages[0],l.pages[1])}${L3(l).length?' <span class="lab">◈ مجسّم</span>':''}</span></button>`).join('')}</div>`:'')+`</div>`}
  if(!L.length)h+='<p class="pg">لا توجد دروس منشورة لهذه المادة بعد.</p>';
  return h}
function toggleCh(id){cur.open[id]=!cur.open[id];const y=scrollY;render();scrollTo(0,y)}
/* ================= profile ================= */
function profile(){
  const lv=lvlOf(prog.xp),p=(prog.xp%LV)/LV,ans=Object.values(prog.answers);
  return hud('ملفّي')+
  `<div class="glass gh"><svg viewBox="0 0 80 80" width="96" height="96" style="flex:none">${ring(p,34,5,'#22d3ee')}<text x="40" y="48" text-anchor="middle" font-size="26" font-family="JetBrains Mono,monospace" fill="#e6f1ff">${lv}</text></svg><div><div class="eyebrow">المستوى ${lv}</div><b style="font-size:20px">${rankOf(lv)}</b><div class="pg">${prog.xp%LV} / ${LV} للمستوى التالي</div><div class="bar" style="margin-top:8px;width:150px"><i style="width:${p*100}%"></i></div></div></div>`+
  `<div class="strip"><div><b>${prog.xp}</b><span>XP</span></div><div><b>${doneLessons()}</b><span>دروس</span></div><div><b>${rightAns()}/${ans.length}</b><span>إجابات صحيحة</span></div><div><b>${cnt('lvl:')+cnt('insp:')}</b><span>فحوص مختبر</span></div></div>`+
  `<h3 class="sec">الإنجازات<small>${Object.keys(prog.ach).length}/${ACH.length}</small></h3><div class="badges">${ACH.map(a=>`<div class="badge ${prog.ach[a.id]?'on':''}"><i>${a.ic}</i><b>${a.t}</b><small>${a.d}</small></div>`).join('')}</div>`+
  `<h3 class="sec">الإعدادات</h3><div class="glass"><label class="row" style="justify-content:space-between"><span><b>وضع توفير الأداء</b><br><small class="pg">يوقف التدوير التلقائي والتمويه الزجاجي (للأجهزة الأضعف)</small></span><button class="pill ${prog.opts.lite?'sel':''}" onclick="toggleLite()">${prog.opts.lite?'مفعّل':'متوقف'}</button></label>
  <div class="row" style="margin-top:14px">${cur.rst?`<span class="no">سيُمسح كل تقدّمك. تأكيد؟</span><button class="btn" style="background:var(--bad)" onclick="resetAll()">نعم، امسح</button><button class="btn alt" onclick="cur.rst=false;render()">إلغاء</button>`:`<button class="btn alt" onclick="cur.rst=true;render()">إعادة ضبط التقدّم</button>`}</div></div>`+
  `<div class="warn">معاينة على الويب: نصوص الدروس مستخرجة آلياً (OCR) وقد تحتوي أخطاء. الجداول والرسومات غير مضمّنة. شرح المجسّمات والمحاكاة مبنيّ على ادّعاءات تحقّقنا منها من صفحات الكتب. أسئلة المعلّم الذكي المولّدة آلياً غير مراجَعة.</div>`}
function toggleLite(){prog.opts.lite=!prog.opts.lite;save();render()}
function resetAll(){prog={lessons:{},answers:{},xp:0,got:{},mis:{},ach:{},opts:prog.opts,last:null};save();cur.rst=false;render()}
