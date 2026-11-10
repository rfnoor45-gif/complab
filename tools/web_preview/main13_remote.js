/* ================= v18: real assistant server (Supabase) for the web / PWA build =================
   Active ONLY when the page carries a public config (window.COMPLAB_CONFIG from /config.js, PWA build). Inside the Claude preview
   there is no config and every feature keeps working exactly as before.
   What lives in the browser: the project URL and the PUBLISHABLE key (public by design; Row Level Security protects the data) and
   the signed-in student's own session. The model key, the service key and the books' full text stay on the server.
   - sign-in / sign-up / sign-out: Supabase Auth (email + password), the same accounts as the Flutter app
   - every assistant request: POST /functions/v1/study-assistant  (headers: apikey = publishable key, Authorization = the student's access token)
   - chat history: ai_conversations / ai_messages (RLS: own rows only) — the server writes both turns of every exchange itself
   - summaries: generated and stored by the server (book_summaries); this browser keeps a copy for the history list */
window.Remote=(function(){
  const CFG=window.COMPLAB_CONFIG||null;
  const URLB=CFG&&String(CFG.supabaseUrl||'').replace(/\/+$/,''),KEY=CFG&&String(CFG.supabasePublishableKey||'').trim(),FN=(CFG&&CFG.assistantFunction)||'study-assistant';
  /* a secret key must never be in a page: refuse to run with one (sb_secret_… or a legacy service_role JWT) */
  const jwtRole=k=>{try{const p=k.split('.');if(p.length!==3)return null;return JSON.parse(atob(p[1].replace(/-/g,'+').replace(/_/g,'/'))).role||null}catch(e){return null}};
  const keyOk=k=>!!k&&(/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(k)||jwtRole(k)==='anon');
  const urlOk=u=>/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/.test(u||'')||/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u||'');
  let problem=null;
  if(CFG){if(!urlOk(URLB))problem='رابط مشروع Supabase في config.js غير صالح.';else if(/^sb_secret_/.test(KEY)||jwtRole(KEY)==='service_role')problem='config.js يحوي مفتاحاً سرياً! استبدله بالمفتاح العام (Publishable) فوراً.';else if(!keyOk(KEY))problem='المفتاح العام في config.js غير صالح.'}
  if(problem)console.error('[CompLab] '+problem);
  const ON=!!CFG&&!problem;
  const SK='complab_auth_v1';let S=null;try{S=JSON.parse(localStorage.getItem(SK)||'null')}catch(e){S=null}
  const subs=new Set();const emit=()=>subs.forEach(f=>{try{f()}catch(e){}});
  const saveS=s=>{S=s;try{if(s)localStorage.setItem(SK,JSON.stringify(s));else localStorage.removeItem(SK)}catch(e){}emit()};
  const base={apikey:KEY,'content-type':'application/json'};
  const err=(code,message,extra)=>Object.assign(new Error(message||code),{code},extra||{});
  const AR={invalid_credentials:'البريد أو كلمة المرور غير صحيحة.',email_not_confirmed:'لم تؤكّد بريدك بعد. افتح رسالة التأكيد ثم سجّل الدخول.',user_already_exists:'هذا البريد مسجّل مسبقاً. سجّل الدخول به.',weak_password:'كلمة المرور ضعيفة: 6 أحرف على الأقل.',over_email_send_rate_limit:'طلبات كثيرة. انتظر قليلاً ثم أعد المحاولة.',over_request_rate_limit:'طلبات كثيرة. انتظر قليلاً ثم أعد المحاولة.',signup_disabled:'إنشاء الحسابات مغلق حالياً في المشروع.',validation_failed:'تحقّق من البريد وكلمة المرور.'};
  async function auth(path,body,token,method){
    let r;try{r=await fetch(URLB+'/auth/v1/'+path,{method:method||'POST',headers:token?{...base,authorization:'Bearer '+token}:base,body:method==='GET'?undefined:JSON.stringify(body||{})})}catch(e){throw err('network','تعذّر الاتصال بالخادم. تحقّق من الإنترنت.')}
    let j=null;try{j=await r.json()}catch(e){}
    if(!r.ok){const c=(j&&(j.error_code||j.code||j.error))||('http_'+r.status);throw err(c,AR[c]||(r.status===400&&/invalid/i.test(String(j&&(j.msg||j.error_description||'')))?AR.invalid_credentials:'تعذّر إكمال العملية ('+(j&&(j.msg||j.error_description)||r.status)+').'))}
    return j}
  const asSession=j=>j&&j.access_token?{access_token:j.access_token,refresh_token:j.refresh_token,expires_at:j.expires_at||Math.floor(Date.now()/1000)+(j.expires_in||3600),user:{id:j.user&&j.user.id,email:j.user&&j.user.email}}:null;
  let refreshing=null;
  async function refresh(){if(!S||!S.refresh_token)return null;if(refreshing)return refreshing;
    refreshing=(async()=>{try{const s=asSession(await auth('token?grant_type=refresh_token',{refresh_token:S.refresh_token}));saveS(s);return s}catch(e){if(e.code!=='network')saveS(null);return null}finally{refreshing=null}})();return refreshing}
  async function token(){if(!S)return null;if((S.expires_at||0)-60<Date.now()/1000){const s=await refresh();return s&&s.access_token}return S.access_token}
  async function signIn(email,password){const s=asSession(await auth('token?grant_type=password',{email:String(email).trim(),password}));if(!s)throw err('no_session','لم تُنشأ جلسة.');saveS(s);afterSignIn();return s}
  /* links in Supabase e-mails (confirm sign-up, reset password) come back to THIS page (it must be listed in Auth > URL Configuration) */
  const back=()=>encodeURIComponent(location.origin+location.pathname);
  async function signUp(email,password){const j=await auth('signup?redirect_to='+back(),{email:String(email).trim(),password});const s=asSession(j);if(s){saveS(s);afterSignIn();return {session:true}}return {session:false}}
  async function recover(email){await auth('recover?redirect_to='+back(),{email:String(email).trim()});return true}
  async function updatePassword(password){const t=await token();if(!t)throw err('signed_out','انتهت صلاحية الرابط. اطلب رابطاً جديداً.');await auth('user',{password},t,'PUT');return true}
  /** the page opened from a Supabase e-mail link: #access_token=…&refresh_token=…&type=signup|recovery|magiclink|email_change, or #error=…&error_description=… */
  async function fromRedirect(){
    const h=location.hash||'';if(!/(^#|&)(access_token|error_description|error_code)=/.test(h))return null;
    const q=new URLSearchParams(h.slice(1));const clean=()=>{try{history.replaceState(null,'',location.pathname+location.search)}catch(e){location.hash=''}};clean();
    if(q.get('error')||q.get('error_code')){const c=q.get('error_code')||q.get('error');return {type:'error',message:c==='otp_expired'?'انتهت صلاحية الرابط أو استُعمل من قبل. اطلب رابطاً جديداً.':'تعذّر إكمال العملية من الرابط: '+(q.get('error_description')||c)}}
    const at=q.get('access_token'),rt=q.get('refresh_token');if(!at)return null;
    let u=null;try{u=await auth('user',null,at,'GET')}catch(e){return {type:'error',message:e.message}}
    saveS({access_token:at,refresh_token:rt,expires_at:+q.get('expires_at')||Math.floor(Date.now()/1000)+(+q.get('expires_in')||3600),user:{id:u&&u.id,email:u&&u.email}});afterSignIn();
    return {type:q.get('type')||'signup'}}
  async function signOut(){const t=S&&S.access_token;saveS(null);if(t)try{await auth('logout',{},t)}catch(e){}}
  /* Data API (PostgREST) as the student */
  async function rest(method,path,body,prefer,_again){
    const t=await token();if(!t)throw err('signed_out','سجّل الدخول أولاً.');
    let r;try{r=await fetch(URLB+'/rest/v1/'+path,{method,headers:{...base,authorization:'Bearer '+t,...(prefer?{prefer}:{})},body:body==null?undefined:JSON.stringify(body)})}catch(e){throw err('network','تعذّر الاتصال بالخادم.')}
    if(r.status===401&&!_again&&await refresh())return rest(method,path,body,prefer,true);
    if(!r.ok){let j=null;try{j=await r.json()}catch(e){}throw err('http_'+r.status,(j&&j.message)||('HTTP '+r.status))}
    if(r.status===204)return null;const tx=await r.text();return tx?JSON.parse(tx):null}
  /* the assistant (SSE). Resolves with the final {t:'done'|'error'} event, or with the JSON body of a non-stream answer (errors, needs_context …). */
  async function ask(body,o,_again){
    o=o||{};const t=await token();if(!t)throw err('signed_out','سجّل الدخول لاستخدام المساعد الذكي.');
    let r,tries=0;
    for(;;){try{r=await fetch(URLB+'/functions/v1/'+FN,{method:'POST',headers:{...base,authorization:'Bearer '+t},body:JSON.stringify({...body,stream:true}),signal:o.signal});break}
      catch(e){if(o.signal&&o.signal.aborted)throw err('aborted','أُوقف.');if(++tries>1)throw err('network','تعذّر الاتصال بخادم المساعد. تحقّق من الإنترنت.');await new Promise(z=>setTimeout(z,900))}}
    if(r.status===401&&!_again&&await refresh())return ask(body,o,true);
    if(r.status===401){saveS(null);throw err('signed_out','انتهت جلستك. سجّل الدخول مرة أخرى.')}
    const ct=r.headers.get('content-type')||'';
    if(!/event-stream/.test(ct)){let j=null;try{j=await r.json()}catch(e){}
      if(!j)throw err('http_'+r.status,'لم يصل رد من خادم المساعد ('+r.status+').');
      if(!j.status&&j.error)throw err('http_'+r.status,j.error);
      return {t:r.ok?'done':'error',...j,http:r.status}}
    const rd=r.body.getReader(),dec=new TextDecoder();let buf='',last=null,idle=Date.now();
    const wd=setInterval(()=>{if(Date.now()-idle>(o.idleMs||100000)){try{rd.cancel()}catch(e){}}},3000);
    try{for(;;){const {value,done}=await rd.read();if(done)break;idle=Date.now();buf+=dec.decode(value,{stream:true});
      let i;while((i=buf.indexOf('\n\n'))>=0){const blk=buf.slice(0,i);buf=buf.slice(i+2);
        const line=blk.split('\n').filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');if(!line)continue;
        let ev;try{ev=JSON.parse(line)}catch(e){continue}
        if(o.onEvent)try{o.onEvent(ev)}catch(e){}
        if(ev.t==='done'||ev.t==='error'||ev.t==='continue')last=ev}}}
    catch(e){if(o.signal&&o.signal.aborted)throw err('aborted','أُوقف.');throw err('network','انقطع الاتصال أثناء الرد.')}
    finally{clearInterval(wd)}
    if(!last)throw err('incomplete','انقطع الرد قبل اكتماله.');return last}
  /* chat history store (same interface as Learn3D.Chat.localStore) */
  const mode=k=>k==='lab'||k==='tech'?'tech':'study',ms=t=>Date.parse(t)||0;
  const cite=c=>`${c.book||''}${c.chapter?' — '+c.chapter:''}${c.section?' — '+c.section:''} — ص ${c.pages||''}`;
  const metaFor=(m,c)=>{const o=m&&typeof m==='object'?{...m}:{};if(Array.isArray(c)&&c.length)o.cites=c.map(cite);return Object.keys(o).length?o:null};
  async function storeCall(op,a){
    const uid=S&&S.user&&S.user.id;if(!uid)throw err('signed_out','سجّل الدخول أولاً.');
    if(op==='list'){const rows=await rest('GET','ai_conversations?select=id,mode,title,updated_at,scope,ai_messages(count)&mode=eq.'+mode(a.kind)+'&order=updated_at.desc&limit=60');
      return (rows||[]).map(r=>({id:r.id,kind:a.kind,title:r.title||'محادثة',updated:ms(r.updated_at),count:(r.ai_messages&&r.ai_messages[0]&&r.ai_messages[0].count)||0,scope:r.scope||null}))}
    if(op==='get'){const c=(await rest('GET','ai_conversations?select=id,mode,title,scope&id=eq.'+encodeURIComponent(a.id)))||[];if(!c[0])return null;
      const m=await rest('GET','ai_messages?select=id,role,body,citations,meta,created_at&conversation_id=eq.'+encodeURIComponent(a.id)+'&order=created_at.asc')||[];
      return {id:c[0].id,kind:c[0].mode==='tech'?'lab':'study',title:c[0].title,scope:c[0].scope,messages:m.map(x=>({id:x.id,role:x.role,text:x.body,ts:ms(x.created_at),meta:metaFor(x.meta,x.citations)}))}}
    if(op==='create'){const r=await rest('POST','ai_conversations?select=id,title,scope',{user_id:uid,mode:mode(a.kind),title:a.title,scope:a.scope||null},'return=representation');return {id:r[0].id,kind:a.kind,title:r[0].title,scope:r[0].scope}}
    if(op==='rename'){await rest('PATCH','ai_conversations?id=eq.'+encodeURIComponent(a.id),{title:a.title},'return=minimal');return null}
    if(op==='remove'){await rest('DELETE','ai_conversations?id=eq.'+encodeURIComponent(a.id),null,'return=minimal');return null}
    throw err('op','unknown op')}
  let storeObj=null;const chatStore=()=>storeObj||(storeObj=Learn3D.Chat.remoteStore(storeCall));
  /* the student's stage (and name) on the profile: the server answers from THIS stage's books only */
  let lastSync='';
  async function syncProfile(){if(!signedIn()||typeof prog==='undefined')return;const g=prog.stage,n=(prog.me&&prog.me.fullName)||null,k=g+'|'+n+'|'+S.user.id;if(!g||k===lastSync)return;
    try{await rest('POST','profiles?on_conflict=id',{id:S.user.id,grade_id:g,...(n?{display_name:n}:{})},'resolution=merge-duplicates,return=minimal');lastSync=k}catch(e){console.warn('[CompLab] profile sync',e.message)}}
  /* ---------- student progress across devices ----------
     lessons → student_progress (the same rows the Flutter app writes); everything else of the web app (XP, achievements, missions,
     challenges, answers, reading positions) → student_state.state. Merging never loses progress: union of done items, max of numbers. */
  const PK=['lessons','answers','xp','got','mis','ach','ch','books','last'];
  const snap=()=>{const o={};PK.forEach(k=>{if(prog[k]!==undefined)o[k]=prog[k]});return o};
  const uniqBy=(a,f)=>{const s=new Set();return a.filter(x=>{const k=f(x);if(s.has(k))return false;s.add(k);return true})};
  function mergeState(a,b){a=a||{};b=b||{};const o={...a};
    const mx=(x,y)=>Math.max(+x||0,+y||0);
    o.xp=mx(a.xp,b.xp);
    o.lessons={...(b.lessons||{})};for(const k in (a.lessons||{}))o.lessons[k]=mx(a.lessons[k],o.lessons[k]);
    for(const k of ['answers','got','mis','ach'])o[k]={...(b[k]||{}),...(a[k]||{})};
    const ca=a.ch||{},cb=b.ch||{},done={...(cb.done||{})};for(const k in (ca.done||{})){const x=ca.done[k]||{},y=done[k];done[k]=!y?x:{...y,...x,tries:mx(x.tries,y.tries),ok:!!(x.ok||y.ok),last:mx(x.last,y.last)}}
    o.ch={...cb,...ca,done,hist:uniqBy([...(ca.hist||[]),...(cb.hist||[])],h=>JSON.stringify(h)).sort((x,y)=>(y.at||y.ts||0)-(x.at||x.ts||0)).slice(0,300),gen:uniqBy([...(ca.gen||[]),...(cb.gen||[])],g=>g.id).slice(0,60)};
    o.books={...(b.books||{})};for(const k in (a.books||{}))if(!o.books[k]||((a.books[k]||{}).at||0)>=((o.books[k]||{}).at||0))o.books[k]=a.books[k];
    o.last=a.last||b.last||null;return o}
  let lastPush='',pulled=false,pushing=false;
  async function pullProgress(){if(!signedIn()||typeof prog==='undefined')return false;
    try{const [st,pr]=await Promise.all([rest('GET','student_state?select=state,updated_at&user_id=eq.'+S.user.id),rest('GET','student_progress?select=lesson_id,completion_percent&user_id=eq.'+S.user.id)]);
      const remote=(st&&st[0]&&st[0].state)||{};remote.lessons={...(remote.lessons||{})};(pr||[]).forEach(r=>{remote.lessons[r.lesson_id]=Math.max(+remote.lessons[r.lesson_id]||0,Math.round(+r.completion_percent||0))});
      const before=JSON.stringify(snap()),m=mergeState(snap(),remote);PK.forEach(k=>{if(m[k]!==undefined)prog[k]=m[k]});pulled=true;
      if(JSON.stringify(snap())!==before){save();try{render()}catch(e){}}
      await pushProgress(true);return true}catch(e){console.warn('[CompLab] progress pull',e.message);return false}}
  async function pushProgress(force){if(!signedIn()||!pulled||pushing||typeof prog==='undefined')return;const s=snap(),k=JSON.stringify(s);if(!force&&k===lastPush)return;pushing=true;
    try{const prevL=lastPush?(JSON.parse(lastPush).lessons||{}):{};const rows=Object.entries(s.lessons||{}).filter(([id,v])=>/^[0-9a-f-]{36}$/.test(id)&&(force||prevL[id]!==v)).map(([id,v])=>({user_id:S.user.id,lesson_id:id,completion_percent:Math.max(0,Math.min(100,+v||0)),updated_at:new Date().toISOString()}));
      await rest('POST','student_state?on_conflict=user_id',{user_id:S.user.id,state:s,updated_at:new Date().toISOString()},'resolution=merge-duplicates,return=minimal');
      for(let i=0;i<rows.length;i+=200)await rest('POST','student_progress?on_conflict=user_id,lesson_id',rows.slice(i,i+200),'resolution=merge-duplicates,return=minimal');
      lastPush=k}catch(e){console.warn('[CompLab] progress push',e.message)}finally{pushing=false}}
  if(ON){setInterval(()=>{pushProgress()},20000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')pushProgress()})}
  function afterSignIn(){lastSync='';lastPush='';pulled=false;syncProfile();pullProgress();try{window.smPull&&smPull()}catch(e){}}
  const signedIn=()=>!!(S&&S.access_token&&S.user&&S.user.id);
  if(ON&&S)setTimeout(()=>{token().then(()=>{if(signedIn())afterSignIn()})},0);
  return {on:ON,configured:()=>ON,problem:()=>problem,signedIn,user:()=>S&&S.user,signIn,signUp,signOut,recover,updatePassword,fromRedirect,token,rest,ask,chatStore,syncProfile,pullProgress,pushProgress,mergeState,cite,onChange:f=>{subs.add(f);return()=>subs.delete(f)}};
})();

/* ---------- account UI: profile section + sign-in sheet ---------- */
const RM=()=>window.Remote&&Remote.on?Remote:null;
const RM_NEED='سجّل الدخول لاستخدام المساعد الذكي: افتح «ملفّي» ← «الحساب والمزامنة». حسابك يحفظ محادثاتك وملخصاتك على الخادم.';
let RMS={tab:'in',busy:false,msg:'',cls:''};
const RMT={in:['تسجيل الدخول','دخول'],up:['حساب جديد','إنشاء الحساب'],reset:['استعادة كلمة المرور','إرسال رابط الاستعادة'],newpw:['كلمة مرور جديدة','حفظ كلمة المرور']};
function rmSheet(){const t=RMS.tab,pw=t!=='reset',em=t!=='newpw';return `<div class="pfback" id="rm_back" onclick="if(event.target===this)rmClose()"><section class="pfsheet rmsheet" role="dialog" aria-modal="true" aria-labelledby="rm_t">
  <h3 id="rm_t">${RMT[t][0]}</h3><p class="pg">${t==='reset'?'اكتب بريدك، وسيصلك رابط لتعيين كلمة مرور جديدة.':t==='newpw'?'اكتب كلمة المرور الجديدة لحسابك.':'حساب «مختبر الحاسوب» نفسه في التطبيق والويب. تُحفظ عليه محادثاتك وملخصاتك وتقدّمك.'}</p>
  ${t==='in'||t==='up'?`<div class="seg rmseg" role="tablist"><button type="button" role="tab" aria-selected="${t==='in'}" class="${t==='in'?'on':''}" onclick="rmTab('in')">دخول</button><button type="button" role="tab" aria-selected="${t==='up'}" class="${t==='up'?'on':''}" onclick="rmTab('up')">حساب جديد</button></div>`:''}
  <form id="rm_form" onsubmit="event.preventDefault();rmSubmit()">${em?`<label class="rmf"><span>البريد الإلكتروني</span><input id="rm_email" type="email" dir="ltr" autocomplete="email" inputmode="email" required></label>`:''}
  ${pw?`<label class="rmf"><span>${t==='newpw'?'كلمة المرور الجديدة':'كلمة المرور'}</span><input id="rm_pw" type="password" dir="ltr" autocomplete="${t==='in'?'current-password':'new-password'}" minlength="6" required></label>`:''}
  ${t==='up'||t==='newpw'?`<label class="rmf"><span>تأكيد كلمة المرور</span><input id="rm_pw2" type="password" dir="ltr" autocomplete="new-password" minlength="6" required></label>`:''}
  ${t==='in'?`<button type="button" class="rmlink" onclick="rmTab('reset')">نسيت كلمة المرور؟</button>`:t==='reset'?`<button type="button" class="rmlink" onclick="rmTab('in')">رجوع إلى تسجيل الدخول</button>`:''}
  <div id="rm_msg" class="pfstat ${RMS.cls}" role="status">${esc(RMS.msg)}</div>
  <div class="row rmacts"><button class="cta" id="rm_go" type="submit" ${RMS.busy?'disabled':''}>${RMS.busy?'لحظة…':RMT[t][1]}</button><button class="cta ghost" type="button" onclick="rmClose()">إلغاء</button></div></form></section></div>`}
function rmOpen(tab){if(!RM())return;RMS={tab:tab||'in',busy:false,msg:'',cls:''};rmClose(true);document.body.insertAdjacentHTML('beforeend',rmSheet());setTimeout(()=>{const e=$('#rm_email')||$('#rm_pw');if(e)e.focus()},50)}
function rmClose(quiet){const b=$('#rm_back');if(b)b.remove()}
function rmTab(t,msg,cls){const e=($('#rm_email')||{}).value||'';RMS.tab=t;RMS.msg=msg||'';RMS.cls=cls||'';const b=$('#rm_back');if(b){b.outerHTML=rmSheet();const n=$('#rm_email');if(n)n.value=e}}
async function rmSubmit(){if(RMS.busy)return;const t=RMS.tab,e=(($('#rm_email')||{}).value||'').trim(),p=($('#rm_pw')||{}).value||'',p2=($('#rm_pw2')||{}).value;const st=(c,m)=>{RMS.cls=c;RMS.msg=m;const x=$('#rm_msg');if(x){x.className='pfstat '+c;x.textContent=m}};
  if(t!=='newpw'&&!/^\S+@\S+\.\S+$/.test(e))return st('bad','اكتب بريداً إلكترونياً صحيحاً.');
  if(t!=='reset'&&p.length<6)return st('bad','كلمة المرور 6 أحرف على الأقل.');
  if((t==='up'||t==='newpw')&&p!==p2)return st('bad','كلمتا المرور غير متطابقتين.');
  RMS.busy=true;const g=$('#rm_go');if(g){g.disabled=true;g.textContent='لحظة…'}
  try{if(t==='in'){await Remote.signIn(e,p);rmClose();toast('تم تسجيل الدخول');rerenderAfterAuth();return}
    if(t==='up'){const r=await Remote.signUp(e,p);RMS.busy=false;if(r.session){rmClose();toast('تم إنشاء الحساب وتسجيل الدخول');rerenderAfterAuth()}else{rmTab('in','أُنشئ الحساب. افتح رسالة التأكيد في بريدك (وانظر في مجلد الرسائل غير المرغوبة)، ثم سجّل الدخول هنا.','ok');const n=$('#rm_email');if(n)n.value=e}return}
    if(t==='reset'){await Remote.recover(e);RMS.busy=false;rmTab('in','إن كان البريد مسجّلاً فسيصله رابط الاستعادة خلال دقائق. افتحه على هذا الجهاز.','ok');const n=$('#rm_email');if(n)n.value=e;return}
    if(t==='newpw'){await Remote.updatePassword(p);rmClose();toast('تم حفظ كلمة المرور الجديدة');rerenderAfterAuth();return}}
  catch(x){st('bad',x.message||'تعذّر إكمال العملية.')}
  RMS.busy=false;const g2=$('#rm_go');if(g2){g2.disabled=false;g2.textContent=RMT[RMS.tab][1]}}
/* opened from a Supabase e-mail link (confirm account / reset password) */
if(window.Remote&&Remote.on)setTimeout(async()=>{const r=await Remote.fromRedirect();if(!r)return;
  if(r.type==='error'){toast(r.message);return}
  if(r.type==='recovery'){rmOpen('newpw');return}
  toast(r.type==='signup'?'تم تأكيد بريدك وتسجيل دخولك':'تم تسجيل الدخول');rerenderAfterAuth()},0);
async function rmOut(){await Remote.signOut();toast('تم تسجيل الخروج');rerenderAfterAuth()}
function rerenderAfterAuth(){const y=scrollY;if(window.__asChat)window.__asChat=null;render();scrollTo(0,y)}
const secAcct=()=>{const R=RM();if(!R)return '';const u=R.signedIn()&&R.user();
  return u?`<div class="kv"><b dir="ltr">${esc(u.email||'')}</b><small class="pg">مسجّل الدخول · محادثاتك مع المساعد وملخصاتك وتقدّمك الدراسي محفوظة على حسابك.</small></div><div class="row" style="margin-top:10px"><button class="cta ghost" onclick="rmOut()">تسجيل الخروج</button></div>`
    :`<p class="pg">سجّل الدخول ليعمل المساعد الذكي ويُحفظ سجل محادثاتك وملخصاتك وتقدّمك على حسابك، فتجدها على أي جهاز (الحساب نفسه في التطبيق).</p><div class="row" style="margin-top:10px"><button class="cta" onclick="rmOpen('in')">تسجيل الدخول</button><button class="cta ghost" onclick="rmOpen('up')">حساب جديد</button></div>`};
if(RM()){if(typeof SECS!=='undefined'&&!SECS.some(s=>s[0]==='acct'))SECS.unshift(['acct','globe','الحساب والمزامنة']);if(typeof SEC_BODY!=='undefined')SEC_BODY.acct=secAcct}
if(RM())Remote.onChange(()=>{storeReset()});
function storeReset(){try{window.__asChat=null}catch(e){}}

/* ---------- the assistants, through the server ---------- */
/** academic (book-bound) answer. o = {slug?, text, pages?, history, convId, onText} → {text, meta} like academicAnswer */
async function rmAcademic(o){
  const R=RM();if(!R.signedIn())return {text:RM_NEED,meta:null};
  R.syncProfile();
  const s=o.slug?bySlug(o.slug):null;
  const body={question:o.text,grade_id:prog.stage||undefined,subject_id:s&&s.id||undefined,pages:Array.isArray(o.pages)&&o.pages.length===2?o.pages:undefined,conversation_id:o.convId||undefined,history:(o.history||[]).slice(-6)};
  const ev=await R.ask(body,{onEvent:e=>{if(e.t==='text'&&o.onText&&e.text)o.onText(e.text)}});
  if(ev.t==='error')return {text:ev.answer||'تعذّر إكمال الطلب الآن.',meta:null};
  const meta={understood:ev.understood||null,basis:ev.basis||null,label:ev.label||null};if(ev.citations&&ev.citations.length)meta.cites=ev.citations.map(R.cite);
  return {text:ev.answer||'لم يصل رد.',meta,status:ev.status,citations:ev.citations||[],conv:ev.conversation_id||null}}
/** technical lab assistant: general knowledge + the open lab context (selected part, level, simulation) */
async function rmLab(lc,q,turns,convId,onText){
  const R=RM();if(!R.signedIn())return RM_NEED;
  const ev=await R.ask({mode:'lab',question:q,context:lc,history:(turns||[]).slice(-6),conversation_id:convId||undefined},{onEvent:e=>{if(e.t==='text'&&onText&&e.text)onText(e.text)}});
  return (ev.answer||'').trim()||'لم يصل رد.'}
/** one practice MCQ written by the server from the student's own book (checked there and again here) */
async function rmQuiz(slug,pages){const R=RM();if(!R.signedIn())return {status:'signed_out',answer:RM_NEED};const s=bySlug(slug);
  return R.ask({mode:'quiz',subject_id:s&&s.id,grade_id:prog.stage||undefined,pages:pages||undefined})}

/* ---------- summaries: generated + stored by the server; the history list in this browser mirrors the student's server rows ---------- */
async function smPull(){const R=RM();if(!R||!R.signedIn()||typeof SUMS==='undefined')return;
  try{const rows=await R.rest('GET','book_summaries?select=id,scope_key,chapter_index,chapter_title,title,page_from,page_to,body,meta,book_title,subject_id,subject_name,created_at,updated_at&order=updated_at.desc&limit=200')||[];
    const slugOf=id=>{const s=(C.subjects||[]).find(x=>x.id===id);return s&&s.slug};let n=0;
    rows.forEach(r=>{const slug=slugOf(r.subject_id);if(!slug||!r.scope_key)return;const loc=SUMS.find(slug,r.scope_key);if(loc&&loc.server_id===r.id&&loc.body===r.body)return;
      SUMS.upsert({slug,scope:r.scope_key,chapter_index:r.chapter_index,book_title:r.book_title,subject_name:r.subject_name,chapter_title:r.chapter_title,title:r.title,page_from:r.page_from,page_to:r.page_to,body:r.body,meta:r.meta||{},server_id:r.id});n++});
    if(n&&cur&&(cur.v==='sumhist'))render()}catch(e){console.warn('[CompLab] summaries pull',e.message)}}
window.smPull=smPull;
/** server summary of one scope ('ch:<i>' | 'pg:<a>-<b>'); progress/text arrive as events; a «continue» event is followed by the next request with its state */
async function rmSummarize(slug,sc,R0,cb){
  const R=RM(),s=bySlug(slug);if(!R.signedIn())throw Object.assign(new Error(RM_NEED),{code:'signed_out'});
  R.syncProfile();
  const body={mode:'summarize',subject_id:s&&s.id,grade_id:prog.stage||undefined,regenerate:!!cb.regen,...(sc.startsWith('pg:')?{page_from:R0.from,page_to:R0.to}:{chapter_index:+sc.slice(3)})};
  for(let step=0;step<40;step++){
    const ev=await R.ask(body,{signal:cb.signal,idleMs:110000,onEvent:e=>{if(e.t==='progress')cb.onPhase({phase:e.phase,done:e.done,total:e.total,frac:e.frac,single:e.single});else if(e.t==='text'&&e.text)cb.onText(e.text)}});
    if(ev.t==='continue'){body.state=ev.state;continue}
    if(ev.t==='error'||ev.status!=='answered')throw Object.assign(new Error(ev.answer||'تعذّر إكمال التلخيص.'),{code:ev.status||'error',server:true});
    return ev}
  throw Object.assign(new Error('استغرق التلخيص وقتاً أطول من المتوقع. أعد المحاولة.'),{code:'too_long',server:true})}
