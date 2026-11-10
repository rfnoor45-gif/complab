/* ================= v5: real chat for both assistants (bubbles, history per student, name, follow-ups, fallbacks) ================= */
const CHAT_NAME=()=>{try{return Grounding.firstName((me()||{}).fullName||'')||''}catch(e){return ''}};
const chatUid=()=>{try{return PFAPI.uid()}catch(e){return 'guest'}};
/* signed in to the assistant server (PWA): the student's history lives in Supabase (ai_conversations / ai_messages); otherwise in this browser */
const chatStore=()=>(window.Remote&&Remote.on&&Remote.signedIn())?Remote.chatStore():Learn3D.Chat.localStore(chatUid());
window.labChatOpts=()=>({store:chatStore(),userKey:chatUid(),studentName:CHAT_NAME,studentInfo:()=>({stage:(stageObj()||{}).name||null})});
const SMALL=/^(شكرا|شكراً|شكرًا|مشكور|مشكورة|تسلم|يسلمو|عاش|ممتاز|تمام|اوكي|أوكي|ok|thanks|هلا|اهلا|أهلا|أهلاً|مرحبا|مرحباً|هلو|السلام عليكم|صباح الخير|مساء الخير)[\s!.،؟?]*$/i;
function smallTalk(t,name){if(!SMALL.test(String(t).trim()))return null;const n=name?' '+name:'';
  return /شكر|مشكور|تسلم|عاش|يسلمو|thanks/i.test(t)?`العفو${n}! سعيد أنني ساعدتك. اسألني متى شئت، وإن بقي شيء غامض سنعيده معاً بطريقة أبسط.`:`أهلاً${n}! تفضّل، اسألني عن أي موضوع في كتابك وسأشرحه لك خطوة بخطوة.`}
/** one answer = ONE model call, streamed (answer flow v2, shared with the Edge Function). The assistant page has NO book picker: unless a caller pins a book (o.slug: «اسأل» from the reader / a summary),
 *  the best-matching book of the student's stage is chosen per question → other stage books → trusted external search → general knowledge, each plainly labelled. */
async function academicAnswer(o){
  if(window.Remote&&Remote.on)return rmAcademic(o); /* PWA: the server answers from the stage's books (citations, abstains without evidence) */
  const name=CHAT_NAME(),st=Grounding.smallTalk(o.text,name);if(st)return {text:st,meta:null};
  const hist=o.history||[],clar=Grounding.clarification(o.text,hist.length>0,name);if(clar)return {text:clar,meta:null,calls:0};
  const sample=await claude.use('sample');if(!sample)return {text:'المساعد الذكي متاح عند فتح الصفحة داخل Claude.',meta:null};
  const persona=Grounding.personaLine(name||null,Grounding.shouldUseName(o.count||0));
  const bookName=s=>{const b=C.books.find(x=>x.slug===s)||{},sb=bySlug(s)||{};return b.title||sb.name||s};
  const ask=async a=>{const r=await sample([{role:'user',content:a.system+'\n\n'+a.user}],{cache:false,modelTier:'default',onText:t=>{if(a.onText&&t&&t.text)a.onText(t.text)}});return (r.text||'').trim()};
  const all=stageSubjects().map(s=>({slug:s.slug,title:bookName(s.slug),idx:bookIndex(s.slug)}));
  const pin=o.slug&&all.find(x=>x.slug===o.slug);
  const res=await Grounding.answerFlow({own:pin?pin.idx:null,siblings:all.filter(x=>!pin||x.slug!==pin.slug).map(x=>({title:x.title,idx:x.idx})),ask,catalog:()=>smCatalog(all)},{question:o.text,hist,pages:pin?o.pages||null:null,persona,ownTitle:pin?pin.title:''},{onText:t=>{if(o.onText&&t)o.onText(t)}});
  const meta={understood:res.understood,basis:res.basis,label:res.label};if(res.citations.length)meta.cites=res.citations.map(citeLine);
  return {text:res.answer,meta,calls:res.calls}}
/** catalogue of the stage's books (real titles, page counts, chapter titles): answers «ما هي كتبي؟ / ما فصول كتاب كذا؟» without a model call */
async function smCatalog(all){const idx=await bkIndex();return Promise.all(all.map(async x=>{const b=idx.find(i=>i.slug===x.slug)||{};let ch=[];try{const d=await bkLoad(x.slug);ch=Grounding.chapters(d.outline,d.pdf_pages).map(c=>c.title)}catch(e){}return {title:x.title,subject:(bySlug(x.slug)||{}).name,pages:b.pdf_pages,indexedPages:b.indexed_pages,chapters:ch}}))}
/* lab assistant: same persona / follow-up / name rules, context = selected component + level + simulation + lesson */
labTutor=async function(ctx,q,api,hist,onText,extra){
  extra=extra||{};const RMT=window.Remote&&Remote.on;const sample=RMT?null:await claude.use('sample');if(!RMT&&!sample)return 'المساعد الذكي متاح عند فتح الصفحة داخل Claude.';
  const name=Grounding.firstName(extra.studentName||ctx.studentName||'')||'',st=smallTalk(q,name);if(st)return st;
  const sel=ctx.selected,fl=sel&&sel.workingFlow;
  const lc=Grounding.sanitizeLabCtx({selected:sel?{ar:sel.ar,en:sel.en,workingFlow:fl?fl.steps:[],facts:(sel.verifiedFacts||[]).map(f=>f.text)}:null,level:{title:ctx.level&&ctx.level.title,path:ctx.level&&ctx.level.path},
    simulation:ctx.simulation&&ctx.simulation.label?{label:ctx.simulation.label,detail:ctx.simulation.detail,steps:ctx.simulation.steps,ok:ctx.simulation.ok,code:ctx.simulation.code}:null,simulations:(ctx.availableSimulations||[]).map(x=>x.title),net:ctx.net,domain:ctx.domain,studentLevel:ctx.studentLevel});
  const turns=extra.turns||[];(!turns.length&&hist||[]).filter(h=>h&&h.q&&h.a).slice(-4).forEach(h=>{turns.push({role:'user',content:h.q});turns.push({role:'assistant',content:h.a})});
  const fu=Grounding.resolveFollowUp(q,turns),u=Grounding.understand(fu.question,{selected:lc.selected});
  if(u.needsContext)return (name?name+'، ':'')+'اضغط على قطعة في المجسّم أولاً، أو اكتب اسمها في سؤالك (مثلاً: كيف يعمل المبرد؟).';
  if(window.Remote&&Remote.on)return rmLab(lc,q,turns,extra.convId,onText); /* PWA: general technical knowledge + this lab's context, on the server */
  const persona=Grounding.personaLine(name||null,Grounding.shouldUseName(extra.assistantCount||0));
  const m=Grounding.buildLabMessages(q,u,lc,Grounding.sanitizeHistory(turns),persona),msgs=m.messages.map(x=>({role:x.role,content:x.content}));
  msgs[0]={role:'user',content:m.system+'\n\n---\n\n'+msgs[0].content};
  const r=await sample(msgs,{cache:false,modelTier:'default',onText:t=>{if(onText&&t&&t.text)onText(t.text)}});
  return (r.text||'').trim()};
askTutor=labTutor;
/* ---------- academic assistant tab: a FULL-PAGE chat only (title + new chat + history in the chat header, messages, input; no book/lesson picker) ---------- */
assistant=function(){
  if(!prog.stage||!stageObj()){cur={v:'stages'};return stages()}
  return `<div class="as-page" id="aspage"><div class="as-chat" id="aschat"></div></div>`};
function assistantAfter(){
  const host=$('#aschat');if(!host||!prog.stage)return;
  if(window.Remote&&Remote.on&&!Remote.signedIn()){host.innerHTML=`<div class="cu-empty rmneed">${Learn3D.Chat.avatarSVG(54,'estudy')}<h4>سجّل الدخول لاستخدام المساعد</h4><p>المساعد الدراسي يعمل من خادم «مختبر الحاسوب»: يجيب من كتب مرحلتك مع ذكر الصفحة، ويحفظ محادثاتك على حسابك.</p><div class="row" style="justify-content:center;margin-top:12px"><button class="cta" onclick="rmOpen('in')">تسجيل الدخول</button><button class="cta ghost" onclick="rmOpen('up')">حساب جديد</button></div></div>`;return}
  if(window.Remote&&Remote.on)Remote.syncProfile();
  const store=chatStore(),g=stageObj();
  const ch=Learn3D.Chat.create({container:host,kind:'study',store,resumeLatest:false,autostart:false,scope:{stage:prog.stage,label:g.name},title:'المساعد الدراسي',subtitle:g.name,placeholder:'اسأل عن أي موضوع…',
    studentName:CHAT_NAME,greeting:n=>n?'أهلاً '+n+'!':'أهلاً بك!',intro:'اسألني عن أي موضوع في كتب مرحلتك. أجيبك من الكتب أولاً مع ذكر الصفحة، وإن لم أجده أخبرك بوضوح. نص الكتب مستخرج آلياً وقد يحتوي أخطاء.',
    suggestions:S=>Grounding.suggestionsFor(S.msgs,4),
    ask:async req=>{const pin=AS.pin;AS.pin=null;return academicAnswer({slug:pin&&pin.slug,text:req.text,pages:pin&&pin.pages,history:req.history,convId:req.convId,count:req.assistantCount,onText:req.onText})}});
  Promise.resolve(store.list('study')).then(async l=>{const hit=l.find(c=>!c.scope||!c.scope.slug||stageOfSlug(c.scope.slug)===prog.stage);if(hit)await ch.start({id:hit.id});else await ch.start({fresh:true});
    const pd=window.__asPending;if(pd){window.__asPending=null;AS.pin={slug:pd.slug,pages:pd.pages};ch.newChat();ch.send(pd.text)}});
  window.__asChat=ch;kbFit()}
window.EXTRA_AFTER=Object.assign(window.EXTRA_AFTER||{},{assistant:assistantAfter});
asAsk=function(q){return window.__asChat&&window.__asChat.send(q)};

/* ---------- keyboard / visual viewport: the chat page is sized to the VISIBLE area, so the input sits right above the keyboard on any phone ---------- */
let KB={base:0,w:0,on:false,vh:'',vt:'',nh:''};
function kbFit(){
  const vv=window.visualViewport,h=vv?vv.height:innerHeight,top=vv?vv.offsetTop:0,full=Math.max(innerHeight,h+top);
  if(innerWidth!==KB.w){KB.w=innerWidth;KB.base=0}
  const ae=document.activeElement,typing=!!ae&&/^(TEXTAREA|INPUT)$/.test(ae.tagName);
  if(!typing||full>KB.base)KB.base=Math.max(typing?KB.base:0,full);
  const on=typing&&KB.base-h>110,r=document.documentElement.style;
  const vh=Math.round(h)+'px',vt=Math.round(top)+'px';if(vh!==KB.vh){KB.vh=vh;r.setProperty('--vvh',vh)}if(vt!==KB.vt){KB.vt=vt;r.setProperty('--vvt',vt)} /* touch the root variables only when they changed: each change restyles the whole page */
  const nav=document.getElementById('tabs');if(nav&&!on){const nh=nav.offsetHeight+'px';if(nh!==KB.nh){KB.nh=nh;r.setProperty('--navh',nh)}}
  if(on!==KB.on){KB.on=on;document.body.classList.toggle('kb',on);if(window.__asChat&&window.__asChat.scrollEnd)requestAnimationFrame(()=>window.__asChat.scrollEnd())}}
(function(){const vv=window.visualViewport;if(vv){vv.addEventListener('resize',kbFit);vv.addEventListener('scroll',kbFit)}
  addEventListener('resize',kbFit);addEventListener('orientationchange',kbFit);document.addEventListener('focusin',()=>setTimeout(kbFit,60));document.addEventListener('focusout',()=>setTimeout(kbFit,120))})();
