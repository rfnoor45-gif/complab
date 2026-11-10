/* ================= stage 6-9: "ملفي" with expandable sections, real student profile, credits, developer info ================= */
const DEV=D.dev||{};
const DEVP=DEV.developer||{};
/* generic line icons per platform (not the brands' logos): camera = Instagram, people = Facebook, paper plane = Telegram … ; unknown id → a link icon */
const DEV_IC={instagram:'<rect x="3" y="6" width="18" height="14" rx="4"/><circle cx="12" cy="13" r="3.6"/><path d="M8 6l1.5-2.5h5L16 6"/><circle cx="17.3" cy="9.3" r=".6"/>',
  facebook:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.6 3-5.6 6-5.6s5.4 2 6 5.6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.6 14.6c2.6.2 4.7 1.9 5.4 5.4"/>',
  telegram:'<path d="M21 4L3 11l6 2.2L17 7l-6 7.4.4 5.6 3-4 4.6 3.4z"/>',youtube:'<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M10 9.5v5l4.5-2.5z"/>',
  tiktok:'<path d="M9 21a4 4 0 1 1 0-8M13 3v13a4 4 0 0 1-4 4M13 3c.6 2.8 2.6 4.6 5.5 4.8"/>',x:'<path d="M4 4l16 16M20 4L4 20"/>',github:'<path d="M9 19c-4 1.3-4-2-6-2.5M15 21v-3.5a3 3 0 0 0-.9-2.3c3-.3 6-1.4 6-6.5a5 5 0 0 0-1.4-3.5 4.6 4.6 0 0 0-.1-3.5s-1.1-.3-3.6 1.4a12.4 12.4 0 0 0-6.5 0C6 1.4 4.9 1.7 4.9 1.7a4.6 4.6 0 0 0-.1 3.5A5 5 0 0 0 3.4 8.7c0 5.1 3 6.2 6 6.5a3 3 0 0 0-.9 2.3V21"/>',
  whatsapp:'<path d="M4 20l1.3-4A8 8 0 1 1 8.4 19z"/><path d="M9 9.5c.3 2.4 2.1 4.3 4.5 4.8l1.2-1.2 1.8.8"/>',email:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',website:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>'};
const devIcon=id=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${DEV_IC[id]||'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'}</svg>`;
const RESERVED=['admin','administrator','root','support','moderator','system','official','teacher','staff'];
const UNAME_RE=/^[a-z][a-z0-9_.]{2,19}$/;
const unorm=s=>String(s||'').trim().toLowerCase();
const uvalid=u=>UNAME_RE.test(u)&&!/\.\./.test(u)&&!/\.$/.test(u);
const PF_MSG={
  username_taken:'اسم المستخدم مستخدم بالفعل، يرجى اختيار اسم آخر.',
  invalid_username:'اسم المستخدم: من 3 إلى 20 حرفاً لاتينياً صغيراً أو أرقاماً أو _ أو . ويبدأ بحرف.',
  username_reserved:'هذا الاسم محجوز، اختر اسماً آخر.',
  invalid_name:'اكتب اسمك الكامل (حرفان على الأقل).',
  not_authenticated:'سجّل الدخول أولاً لحفظ الملف الشخصي.',
  photo_offline:'لا يوجد اتصال بالإنترنت، لم تُرفع الصورة. بقيت صورتك السابقة كما هي، ويمكنك إعادة المحاولة عند عودة الاتصال.',
  photo_store:'تعذّر حفظ الصورة (مساحة التخزين ممتلئة). جرّب صورة أصغر.',
  error:'تعذّر الحفظ الآن. حاول لاحقاً.'};
/* Backend adapter. In the real app these two calls are the Supabase RPCs username_available / set_profile (migration 0006),
   where a UNIQUE index decides conflicts. In this web preview there is no server, so the adapter keeps a registry in this browser only. */
const tick=()=>new Promise(r=>setTimeout(r,120));
const PFAPI={
  uid(){if(!prog.uid){prog.uid='dev-'+Math.random().toString(36).slice(2,10)+Date.now().toString(36);save()}return prog.uid},
  reg(){try{return JSON.parse(localStorage.getItem('cyberlab_unames')||'{}')}catch(e){return {}}},
  setReg(r){try{localStorage.setItem('cyberlab_unames',JSON.stringify(r))}catch(e){}},
  async check(u){await tick();const n=unorm(u);
    if(!uvalid(n))return {ok:false,error:'invalid_username'};
    if(RESERVED.includes(n))return {ok:false,error:'username_reserved'};
    const r=this.reg();if(r[n]&&r[n]!==this.uid())return {ok:false,error:'username_taken'};return {ok:true}},
  async save(p){await tick();const n=unorm(p.username),fn=String(p.fullName||'').trim();
    if(fn.length<2||fn.length>60)return {ok:false,error:'invalid_name'};
    const c=await this.check(n);if(!c.ok)return c;
    const r=this.reg();if(r[n]&&r[n]!==this.uid())return {ok:false,error:'username_taken'};   // the claim itself re-checks: a concurrent winner makes this fail
    const old=prog.me&&prog.me.username;if(old&&old!==n&&r[old]===this.uid())delete r[old];
    r[n]=this.uid();this.setReg(r);
    /* photo: undefined = keep, null = delete, string = new image. Real app: upload to the private "avatars" bucket under <uid>/ then RPC set_avatar(path). */
    let key=p.avatar||null;
    if(p.photo===null){try{localStorage.removeItem(PH_KEY())}catch(e){}if(key==='photo')key=''}
    else if(typeof p.photo==='string'){if(!navigator.onLine)return {ok:false,error:'photo_offline'};try{localStorage.setItem(PH_KEY(),p.photo)}catch(e){return {ok:false,error:'photo_store'}}key='photo'}
    return {ok:true,username:n,full_name:fn,avatar_key:key,changed:old!==n}}
};
const AVATARS=[['a1','cpu','#22d3ee'],['a2','board','#60a5fa'],['a3','gate','#a78bfa'],['a4','net','#34d399'],['a5','layers','#f472b6'],['a6','globe','#fbbf24'],['a7','gear','#fb923c'],['a8','target','#f87171']];
const initials=n=>{const w=String(n||'').trim().split(/\s+/).filter(Boolean);return w.length?(w[0][0]+(w[1]?w[1][0]:'')):'؟'};
const PH_KEY=()=>'cyberlab_photo_'+PFAPI.uid();
function photoGet(){try{return localStorage.getItem(PH_KEY())||null}catch(e){return null}}
function avatarEl(av,name,size){if(av==='photo'){const u=photoGet();if(u)return `<span class="av ph" style="width:${size}px;height:${size}px"><img src="${u}" alt="" width="${size}" height="${size}"></span>`}
  const a=AVATARS.find(x=>x[0]===av);
  return a?`<span class="av" style="--avc:${a[2]};width:${size}px;height:${size}px">${gly(a[1],'g')}</span>`:`<span class="av ini" style="width:${size}px;height:${size}px;font-size:${Math.round(size*.38)}px">${esc(initials(name))}</span>`}
const me=()=>prog.me||{};
const SECS=[['prog','target','التقدم الدراسي'],['ach','win','التحديات والإنجازات'],['set','gear','الإعدادات'],['about','globe','حول التطبيق'],['dev','cpu','معلومات المطور']];
let pfTok=0,pfT=0;
function pfDraft(){const n=$('#pf_name'),u=$('#pf_user');if(n&&u){cur.pfd=Object.assign(cur.pfd||{},{name:n.value,user:u.value})}return cur.pfd}
function pfOpen(k){pfDraft();cur.pf=cur.pf===k?null:k;const y=scrollY;render();scrollTo(0,y)}
function pfTimer(){prog.opts.chTimer=!prog.opts.chTimer;save();const y=scrollY;render();scrollTo(0,y)}
function pfAv(k){pfDraft();cur.pfd=Object.assign(cur.pfd||{},{av:k,photo:photoGet()||(cur.pfd&&cur.pfd.photo)?null:undefined});const y=scrollY;render();scrollTo(0,y)}
function pfStat(cls,t){const e=$('#pf_stat');if(!e)return;e.className='pfstat '+cls;e.textContent=t}
function pfLive(){pfDraft();const u=unorm((cur.pfd||{}).user),tok=++pfTok;clearTimeout(pfT);
  if(!u){pfStat('','');return}
  if(me().username===u){pfStat('ok','اسمك الحالي');return}
  if(!uvalid(u)){pfStat('bad',PF_MSG.invalid_username);return}
  pfStat('wait','جارٍ التحقق من التوفّر…');
  pfT=setTimeout(async()=>{const r=await PFAPI.check(u);if(tok!==pfTok)return;pfStat(r.ok?'ok':'bad',r.ok?'متاح ✓':PF_MSG[r.error]||PF_MSG.error)},300)}
async function pfSave(){const d=pfDraft()||{},btn=$('#pf_save');if(btn)btn.disabled=true;pfTok++;pfStat('wait','جارٍ الحفظ…');
  const res=await PFAPI.save({fullName:d.name,username:d.user,avatar:d.av!==undefined?d.av:me().avatar,photo:d.photo});
  if(!res.ok){pfStat('bad',PF_MSG[res.error]||PF_MSG.error);if(btn)btn.disabled=false;return}
  prog.me={fullName:res.full_name,username:res.username,avatar:res.avatar_key,at:Date.now()};save();cur.pfd=null;cur.pfe=false;toast('تم حفظ ملفك الشخصي');render()}

/* ---- profile photo: pick from the device, square-crop + shrink on the device, preview before saving, staged delete, clear errors ---- */
const PH_TYPES=['image/jpeg','image/png','image/webp','image/gif'],PH_MAX=10*1024*1024;
function pfPhotoStat(cls,t){const e=$('#pf_photostat');if(e){e.className='pfstat '+cls;e.textContent=t}}
/* file type is decided from the picture's own first bytes (some mobile browsers report an empty or wrong MIME type, and Android names often lack an extension) */
async function pfSniff(f){try{const b=new Uint8Array(await f.slice(0,12).arrayBuffer());const at=(i,sig)=>sig.every((v,k)=>b[i+k]===v);
  if(at(0,[0xFF,0xD8,0xFF]))return 'jpeg';if(at(0,[0x89,0x50,0x4E,0x47]))return 'png';if(at(0,[0x52,0x49,0x46,0x46])&&at(8,[0x57,0x45,0x42,0x50]))return 'webp';if(at(0,[0x47,0x49,0x46,0x38]))return 'gif';if(at(0,[0x42,0x4D]))return 'bmp';
  if(b.length>=12&&at(4,[0x66,0x74,0x79,0x70]))return 'heic';return null}catch(e){return null}}
async function pfDecode(f){try{return await createImageBitmap(f,{imageOrientation:'from-image'})}catch(e){}
  try{return await createImageBitmap(f)}catch(e){}
  return await new Promise((res,rej)=>{const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);res(im)};im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('decode'))};im.src=u})}
function pfFile(){const i=$('#pf_file');if(i)i.click()}
async function pfPick(inp){const f=inp.files&&inp.files[0];inp.value='';if(!f)return;pfDraft();
  if(f.size>PH_MAX){pfPhotoStat('bad','الصورة كبيرة جداً (الحد 10 ميغابايت). اختر صورة أصغر.');return}
  const kind=await pfSniff(f);
  if(!kind){pfPhotoStat('bad','نوع الملف غير مدعوم. اختر صورة بصيغة JPG أو PNG أو WebP.');return}
  if(kind==='heic'){pfPhotoStat('bad','صور HEIC لا يفتحها هذا المتصفح. التقط الصورة بصيغة JPEG أو اختر صورة أخرى.');return}
  pfPhotoStat('wait','جارٍ تجهيز الصورة…');
  try{const bmp=await pfDecode(f),bw=bmp.width||bmp.naturalWidth,bh=bmp.height||bmp.naturalHeight;if(!bw||!bh)throw new Error('size');const S=256,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),m=Math.min(bw,bh),sx=(bw-m)/2,sy=(bh-m)/2;x.drawImage(bmp,sx,sy,m,m,0,0,S,S);if(bmp.close)bmp.close();
    let url=c.toDataURL('image/webp',.85);if(!url.startsWith('data:image/webp'))url=c.toDataURL('image/jpeg',.85);
    cur.pfd=Object.assign(cur.pfd||{},{photo:url,av:'photo'});const y=scrollY;render();scrollTo(0,y);setTimeout(()=>pfPhotoStat('ok','هذه معاينة الصورة. اضغط «حفظ» لاعتمادها.'),0)}
  catch(e){pfPhotoStat('bad','تعذّر فتح هذه الصورة. جرّب صورة أخرى.')}}
function pfPhotoDel(){pfDraft();cur.pfd=Object.assign(cur.pfd||{},{photo:null,av:''});const y=scrollY;render();scrollTo(0,y);setTimeout(()=>pfPhotoStat('ok','ستُحذف الصورة عند الضغط على «حفظ».'),0)}
const pfPhotoNow=d=>d.photo===null?null:(typeof d.photo==='string'?d.photo:(me().avatar==='photo'?photoGet():null));
const secMe=()=>{const m=me(),d=cur.pfd||{name:m.fullName||'',user:m.username||'',av:m.avatar||''};const av=d.av!==undefined?d.av:(m.avatar||'');
  return `<div class="pfform"><label class="lbl" for="pf_name">الاسم الكامل</label><input id="pf_name" class="inp" autocomplete="name" maxlength="60" value="${esc(d.name)}" placeholder="مثال: اسمك الثلاثي" dir="auto" oninput="pfDraft()">
  <label class="lbl" for="pf_user">اسم المستخدم (فريد)</label><input id="pf_user" class="inp" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20" value="${esc(d.user)}" placeholder="abc_123" dir="ltr" oninput="pfLive()">
  <div id="pf_stat" class="pfstat" role="status" aria-live="polite"></div>
  <div class="lbl">الصورة الشخصية <small class="pg">(اختيارية)</small></div>
  <div class="phbox"><button type="button" class="phpick" id="pf_pickbtn" aria-label="${pfPhotoNow(d)?'تغيير الصورة الشخصية':'إضافة صورة شخصية'}" onclick="pfFile()"><span class="phprev">${pfPhotoNow(d)?`<span class="av ph" style="width:92px;height:92px"><img src="${pfPhotoNow(d)}" alt="معاينة صورتك" width="92" height="92"></span>`:avatarEl(av==='photo'?'':av,d.name,92)}</span><span class="phplus" aria-hidden="true">${pfPhotoNow(d)?gly('pen',''):'+'}</span></button>
    <div class="phbtns"><span>${pfPhotoNow(d)?'المس الصورة لتغييرها':'المس الدائرة لإضافة صورتك'}</span><small class="pg">JPG أو PNG أو WebP حتى 10 ميغابايت. تُقصّ إلى مربع تلقائياً.</small>${pfPhotoNow(d)?`<button type="button" class="btn alt" onclick="pfPhotoDel()">حذف الصورة</button>`:''}</div><input type="file" id="pf_file" accept="image/*" class="vh" onchange="pfPick(this)" tabindex="-1" aria-hidden="true"></div>
  <div id="pf_photostat" class="pfstat" role="status" aria-live="polite"></div>
  <div class="lbl">أو اختر صورة رمزية</div>
  <div class="avs"><button class="avb ${!av&&!pfPhotoNow(d)?'sel':''}" aria-pressed="${!av&&!pfPhotoNow(d)}" aria-label="الأحرف الأولى" onclick="pfAv('')">${avatarEl('',d.name,40)}</button>${AVATARS.map(a=>`<button class="avb ${av===a[0]?'sel':''}" aria-pressed="${av===a[0]}" aria-label="صورة ${a[0]}" onclick="pfAv('${a[0]}')">${avatarEl(a[0],'',40)}</button>`).join('')}</div>
  <div class="row"><button class="cta" id="pf_save" style="flex:1" onclick="pfSave()">حفظ</button></div>
  <p class="pg" style="margin:8px 0 0">اسم المستخدم فريد على مستوى التطبيق، ويمكنك تغييره لاحقاً. تقدّمك وإنجازاتك لا تتأثّر بتغييره.</p>
  <p class="pg pvnote">معاينة الويب: يتحقق التفرّد داخل هذا المتصفح فقط. في التطبيق الحقيقي يفرضه Supabase بفهرس UNIQUE في قاعدة البيانات.</p></div>`};
const secStage=()=>{const g=stageObj(),ss=stageSubjects();return g?`<div class="kv"><b>${esc(g.name)}</b><small class="pg">${ss.length} ${ss.length===1?'كتاب':'كتب'}: ${ss.map(s=>esc(s.name)).join('، ')}</small></div><p class="pg">تظهر كتب هذه المرحلة ومختبراتها وتحدّياتها فقط.</p>`:'<p class="pg">لم تختر مرحلة بعد.</p>'};
const secChStage=()=>`<p class="pg">يمكنك الانتقال إلى مرحلة أخرى في أي وقت. <b>تقدّمك ونقاطك وإنجازاتك وملفك الشخصي تبقى محفوظة</b> وتعود إليك عند الرجوع إلى المرحلة.</p><div class="row"><button class="cta" style="flex:1" onclick="changeStage()">اختر مرحلة أخرى</button></div>`;
const secProg=()=>{const lv=lvlOf(prog.xp),p=(prog.xp%LV)/LV,ans=Object.values(prog.answers);
  return `<div class="gh" style="display:flex;gap:14px;align-items:center"><svg viewBox="0 0 80 80" width="76" height="76" style="flex:none">${ring(p,34,5,'#22d3ee')}<text x="40" y="48" text-anchor="middle" font-size="26" font-family="JetBrains Mono,monospace" fill="#e6f1ff">${lv}</text></svg><div><div class="eyebrow">المستوى ${lv}</div><b style="font-size:18px">${rankOf(lv)}</b><div class="pg">${prog.xp%LV} / ${LV} للمستوى التالي</div></div></div>
  <div class="strip"><div><b>${prog.xp}</b><span>XP</span></div><div><b>${doneLessons()}</b><span>دروس</span></div><div><b>${rightAns()}/${ans.length}</b><span>إجابات صحيحة</span></div><div><b>${cnt('lvl:')+cnt('insp:')}</b><span>فحوص مختبر</span></div></div>
  ${stageSubjects().map(s=>{const L=lessonsOf[s.id]||[],dn=L.filter(l=>(prog.lessons[l.id]||0)>=100).length;return `<div class="pbar"><span>${esc(s.name)}</span><small>${dn}/${L.length}</small><div class="bar"><i style="width:${L.length?dn/L.length*100:0}%"></i></div></div>`}).join('')}`};
const secAch=()=>{const all=chStage(),dn=all.filter(x=>chOk(x.id)).length,h=prog.ch.hist.slice(0,5),byId={};chAll().forEach(x=>byId[x.id]=x);
  return `<div class="strip"><div><b>${dn}/${all.length}</b><span>تحدّيات منجزة</span></div><div><b>${Object.keys(prog.ach).length}/${ACH.length}</b><span>إنجازات</span></div></div>
  <div class="row"><button class="pill" onclick="setTab('chals')">افتح التحديات ›</button></div>
  ${h.length?`<div class="eyebrow" style="margin-top:10px">آخر المحاولات</div>${h.map(x=>{const it=byId[x.id];return `<div class="hrow ${x.ok?'ok':'no'}"><i>${x.ok?'✓':'✗'}</i><span dir="auto">${esc(it?(it.stem||it.title||it.prompt||'تحدٍّ'):'تحدٍّ')}</span>${x.xp?`<b>+${x.xp}</b>`:''}</div>`}).join('')}`:'<p class="pg">لم تجرِ أي تحدٍّ بعد.</p>'}
  <div class="eyebrow" style="margin-top:12px">الإنجازات</div><div class="badges">${ACH.map(a=>`<div class="badge ${prog.ach[a.id]?'on':''}"><i>${a.ic}</i><b>${a.t}</b><small>${a.d}</small></div>`).join('')}</div>`};
const secSet=()=>`<label class="row" style="justify-content:space-between"><span><b>وضع توفير الأداء</b><br><small class="pg">يوقف التدوير التلقائي والتمويه الزجاجي</small></span><button class="pill ${prog.opts.lite?'sel':''}" onclick="toggleLite()">${prog.opts.lite?'مفعّل':'متوقف'}</button></label>
  <label class="row" style="justify-content:space-between;margin-top:12px"><span><b>مؤقّت التحدّيات</b><br><small class="pg">وقت لكل سؤال ونقاط سرعة إضافية</small></span><button class="pill ${prog.opts.chTimer?'sel':''}" onclick="pfTimer()">${prog.opts.chTimer?'مفعّل':'متوقف'}</button></label>
  <div class="row" style="margin-top:14px">${cur.rst?`<span class="no">سيُمسح تقدّمك ونقاطك وتحدّياتك (يبقى ملفك ومرحلتك). تأكيد؟</span><button class="btn" style="background:var(--bad)" onclick="resetAll()">نعم، امسح</button><button class="btn alt" onclick="cur.rst=false;render()">إلغاء</button>`:`<button class="btn alt" onclick="cur.rst=true;render()">إعادة ضبط التقدّم</button>`}</div>`;
const secAbout=()=>`<div class="aboutbrand">${LOGO}<div><b>مختبر الحاسوب</b><small class="pg">الإصدار 3.0 · معاينة ويب</small></div></div>
  <p dir="auto">تطبيق تعليمي لطلبة التعليم المهني (الحاسوب وتقنية المعلومات): دروس من الكتب الرسمية، مجسّمات ثلاثية الأبعاد ومحاكاة، تحدّيات، ومساعدان منفصلان — مساعد دراسي من الكتب فقط، ومساعد تقني للمختبر.</p>
  <div class="credit"><b>${esc(DEV.credit||'')}</b><p class="pg" dir="auto">${esc(DEV.ownership||'')}</p></div>
  <div class="warn">معاينة على الويب: نصوص الدروس مستخرجة آلياً (OCR) وقد تحتوي أخطاء. الجداول والرسومات غير مضمّنة. شرح المجسّمات والمحاكاة مبنيّ على ادّعاءات تحقّقنا منها من صفحات الكتب. أسئلة المعلّم الذكي المولّدة آلياً غير مراجَعة.</div>`;
const secDev=()=>{const links=(DEVP.links||[]).filter(l=>/^https:\/\//.test(l.url||'')); /* only real accounts are shown (no empty tiles); edit them in content/developer.json */
  return `<div class="devhead">${DEVP.photo?`<img class="av" style="width:64px;height:64px" alt="" src="${esc(DEVP.photo)}">`:avatarEl('',DEVP.name,64)}<div><b style="font-size:17px">${esc(DEVP.name||'')}</b><small class="pg">${esc(DEVP.title||'')}</small></div></div>
  ${DEVP.bio?`<p dir="auto">${esc(DEVP.bio)}</p>`:''}
  ${links.length?`<div class="devlinks">${links.map(l=>`<a class="devlink" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" data-dev="${esc(l.id)}" aria-label="فتح حساب ${esc(l.label)} في نافذة جديدة"><span class="dvic" aria-hidden="true">${devIcon(l.id)}</span><span class="dvtx"><b>${esc(l.label)}</b>${l.handle?`<small dir="ltr">${esc(l.handle)}</small>`:''}</span><span class="dvgo">فتح الحساب ›</span></a>`).join('')}</div>`:''}`};
const SEC_BODY={prog:secProg,ach:secAch,set:secSet,about:secAbout,dev:secDev};
GL.pen='<path d="M12 52l4-14L42 12a5 5 0 017 7L23 45z"/><path d="M38 16l10 10"/>';
/* edit sheet: opened by the small edit button next to the name (or by «أكمل ملفك»); closing it without saving discards the draft */
function pfEdit(){cur.pfd=null;cur.pfe=true;render();setTimeout(()=>{const n=$('#pf_name');if(n)n.focus()},60)}
function pfClose(){cur.pfe=false;cur.pfd=null;render()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&cur&&cur.pfe)pfClose()});
const pfSheet=()=>`<div class="pfback" onclick="if(event.target===this)pfClose()"><section class="pfsheet" role="dialog" aria-modal="true" aria-labelledby="pf_h"><header><b id="pf_h">تعديل الملف الشخصي</b><button class="ib" aria-label="إغلاق" onclick="pfClose()">✕</button></header>${secMe()}</section></div>`;
profile=function(){const m=me(),lv=lvlOf(prog.xp);
  return hud('ملفّي')+
  `<section class="glass pfhead">${avatarEl(m.avatar,m.fullName,64)}<div class="pfwho"><div class="pfnm"><b dir="auto">${esc(m.fullName||'طالب جديد')}</b><button class="pfedit" id="pf_editbtn" aria-label="تعديل الملف الشخصي" onclick="pfEdit()">${gly('pen','')}</button></div>${m.username?`<span class="pfun" dir="ltr">@${esc(m.username)}</span>`:`<button class="pill" onclick="pfEdit()">أكمل ملفك الشخصي ›</button>`}<small class="pg">المستوى ${lv} · ${rankOf(lv)} · ${prog.xp} XP</small></div></section>`+
  `<div class="accs">${SECS.map(([k,ic,t])=>{const open=cur.pf===k;return `<section class="acc ${open?'open':''}"><button class="acch" aria-expanded="${open}" aria-controls="acc_${k}" onclick="pfOpen('${k}')"><span class="ico">${gly(ic,'g')}</span><b>${t}</b><span class="chev" aria-hidden="true">⌄</span></button>${open?`<div class="accb" id="acc_${k}">${SEC_BODY[k]()}</div>`:''}</section>`}).join('')}</div>`+(cur.pfe?pfSheet():'')};
/* reset clears learning progress only; profile, username claim, stage and settings stay */
resetAll=function(){const keep={stage:prog.stage,book:prog.book,me:prog.me,uid:prog.uid,opts:prog.opts,books:prog.books};prog=Object.assign({lessons:{},answers:{},xp:0,got:{},mis:{},ach:{},last:null,ch:{done:{},hist:[],gen:[]}},keep);save();cur.rst=false;render()};
/* credit line: shown once, small, on the start screen next to the enter arrow (and inside "حول التطبيق"); not on other pages */
