/* ================= v6: «الكتب» tab — the real uploaded books of the student's stage, readable in the app ================= */
const BK={idx:null,data:{},loading:{},q:'',res:null,mode:'img',zoom:1,pending:null};
async function bkIndex(){if(BK.idx)return BK.idx;try{const r=await fetch('books/index.json');BK.idx=r.ok?await r.json():[]}catch(e){BK.idx=[]}return BK.idx}
async function bkLoad(slug){if(BK.data[slug])return BK.data[slug];if(BK.loading[slug])return BK.loading[slug];
  return BK.loading[slug]=fetch('books/'+slug+'.json').then(r=>{if(!r.ok)throw new Error('http '+r.status);return r.json()}).then(d=>{d.nidx=d.pages.map(p=>norm6(p.t));BK.data[slug]=d;return d}).finally(()=>{delete BK.loading[slug]})}
const norm6=t=>String(t||'').replace(/[\u064B-\u065F\u0670\u0640\u200e\u200f]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/\s+/g,' ').toLowerCase();
const bkProg=slug=>{prog.books=prog.books||{};return prog.books[slug]=prog.books[slug]||{page:null,at:0}};
const bkShown=p=>p.n?('صفحة '+p.n):(p.p===1?'الغلاف':p.p===2?'صفحة تمهيدية':'PDF '+p.p);
/* ---- shelf ---- */
function books(){
  if(!prog.stage||!stageObj()){cur={v:'stages'};return stages()}
  const g=stageObj();
  return hud('الكتب')+`<section class="glass scope"><div class="eyebrow">مكتبتك</div><b>${esc(g.name)}</b><div class="pg">كتب مرحلتك الدراسية فقط.</div><button class="btn" id="sum-open" onclick="go({v:'sumpick'})" style="margin-top:10px;width:100%">${gly('layers','')} تلخيص فصل من كتاب</button></section><div id="bkshelf" class="bkshelf"><div class="pg" style="padding:20px;text-align:center">جارٍ تحميل الكتب…</div></div>`}
async function booksAfter(){
  const host=$('#bkshelf');if(!host)return;const all=await bkIndex();const mine=all.filter(b=>inStage(b.slug)).sort((a,b)=>stageSubjects().findIndex(s=>s.slug===a.slug)-stageSubjects().findIndex(s=>s.slug===b.slug));
  if(!host.isConnected)return;
  if(!mine.length){host.innerHTML='<div class="warn">لا توجد كتب مرفوعة لهذه المرحلة بعد.</div>';return}
  host.innerHTML=mine.map(b=>{const s=bySlug(b.slug)||{},p=bkProg(b.slug),last=p.page,tot=b.pdf_pages,pct=last?Math.round(last/tot*100):0;
    return `<button class="bkcard" onclick="openBook('${b.slug}')" aria-label="افتح كتاب ${esc(b.catalog_title||b.title)}"><span class="bkcover"><img src="books/${b.slug}_cover.webp" alt="" loading="lazy" width="120" height="170"></span>
      <span class="bkmeta"><b dir="auto">${esc(b.catalog_title||b.title)}</b><small>${esc(s.name||b.subject)} · ${esc(stageObj().name)}</small><small>${tot} صفحة${b.indexed_pages<tot?` · مفهرس ${b.indexed_pages}`:' · مفهرس بالكامل للبحث'}</small>
      <span class="bkbar" aria-hidden="true"><i style="width:${pct}%"></i></span><small class="bkgo">${last?'تابع من '+bkShown(BK.data[b.slug]?BK.data[b.slug].pages[last-1]:{p:last}):'ابدأ القراءة'} ›</small></span></button>`}).join('')}
function openBook(slug,page){if(!inStage(slug))return;go({v:'reader',id:slug,page:page||null})}
/* ---- reader ---- */
function reader(){
  const slug=cur.id;if(!inStage(slug)){cur={v:'books'};return books()}
  const s=bySlug(slug)||{};
  return bar(s.name||'كتاب')+`<div id="rd" class="rd"><div class="pg" style="padding:30px;text-align:center">جارٍ فتح الكتاب…</div></div>`}
async function readerAfter(){
  const slug=cur.id,host=$('#rd');if(!host)return;let d;
  try{d=await bkLoad(slug)}catch(e){host.innerHTML='<div class="warn">تعذّر تحميل الكتاب. تحقّق من الاتصال ثم أعد المحاولة.</div><button class="btn" onclick="render()">إعادة المحاولة</button>';return}
  if(!host.isConnected)return;
  const pr=bkProg(slug);BK.q='';BK.res=null;BK.mode='img';BK.zoom=1;
  cur.pg=Math.min(d.pdf_pages,Math.max(1,cur.page||pr.page||3));
  drawReader()}
function rdChap(d,p){let c=null;for(const o of d.outline){const ps=o.pdf_start;if(ps&&ps<=p&&o.level===1)c=o}return c}
function drawReader(){
  const slug=cur.id,d=BK.data[slug],host=$('#rd');if(!d||!host)return;const p=cur.pg,pg=d.pages[p-1],pr=bkProg(slug);pr.page=p;pr.at=Date.now();save();
  const ch=rdChap(d,p),sp=d.img,i=p-1,sh=Math.floor(i/sp.per),k=i%sp.per,c=k%sp.cols,r=Math.floor(k/sp.cols);
  const bx=sp.cols>1?c/(sp.cols-1)*100:0,by=r/1*100;
  host.innerHTML=`<div class="rdtop"><button class="pill" onclick="rdToggleList()" id="rdlistb" aria-expanded="false">${gly('layers','')} الفهرس</button><button class="pill ${BK.res?'sel':''}" onclick="rdSearchBox()">بحث في الكتاب</button><button class="pill ${BK.mode==='txt'?'sel':''}" onclick="rdMode()">${BK.mode==='txt'?'صورة الصفحة':'نص الصفحة'}</button><button class="pill" onclick="rdAsk()">اسأل عن الصفحة</button></div>
    <div class="rdlist" id="rdlist" hidden>${d.outline.map(o=>`<button class="rdchap l${o.level}" onclick="rdGo(${o.pdf_start})"><span dir="auto">${esc(o.title)}</span><small>${o.page_start?'ص '+o.page_start:''}</small></button>`).join('')}</div>
    <div class="rdsearch" id="rdsearch" ${BK.res?'':'hidden'}><form onsubmit="rdSearch(event)"><input class="inp" id="rdq" type="search" placeholder="ابحث في «${esc(d.catalog_title||d.title)}»…" value="${esc(BK.q)}" aria-label="كلمة البحث"><button class="btn">بحث</button></form><div id="rdres">${BK.res?rdResHtml(d):''}</div></div>
    <div class="rdnav"><button class="ib" onclick="rdGo(${p+1})" ${p>=d.pdf_pages?'disabled':''} aria-label="الصفحة التالية">›</button><span class="rdpos"><input id="rdn" class="inp" inputmode="numeric" value="${pg.n||''}" placeholder="${pg.n?'':'—'}" aria-label="رقم الصفحة" onchange="rdJump(this.value)" ${pg.n?'':'disabled'}><small>${bkShown(pg)} / ${d.pdf_pages-d.offset} ${ch?'· '+esc(ch.title.replace(/^\d+\.\s*/,'')):''}</small></span><button class="ib" onclick="rdGo(${p-1})" ${p<=1?'disabled':''} aria-label="الصفحة السابقة">‹</button></div>
    <div class="rdview" id="rdview">${BK.mode==='txt'?`<article class="rdtxt" dir="rtl"><div class="pg">النص المستخرج آلياً (OCR) — قد يحتوي أخطاء. الصفحة الحقيقية في وضع «صورة الصفحة».</div>${rdTextHtml(pg.t)}</article>`
      :`<div class="rdimgw"><div class="rdzoom" id="rdzoom" style="width:${BK.zoom*100}%"><div class="rdimg" role="img" aria-label="صفحة ${pg.n||p} من الكتاب" style="aspect-ratio:${sp.w}/${sp.h};background-image:url(books/${slug}_s${String(sh).padStart(2,'0')}.webp);background-size:${sp.cols*100}% ${200}%;background-position:${bx}% ${by}%"></div></div></div>
      <div class="rdz"><button class="ib" onclick="rdZoom(-.25)" aria-label="تصغير">−</button><span>${Math.round(BK.zoom*100)}%</span><button class="ib" onclick="rdZoom(.25)" aria-label="تكبير">+</button></div>`}</div>
    <div class="rdfoot">${pg.f?'<span class="chip">تحتوي صوراً/أشكالاً</span>':''}${pg.tb?'<span class="chip">قد تحتوي جدولاً</span>':''}</div>`;
  const v=$('#rdview');if(v){let x0=null;v.addEventListener('touchstart',e=>{x0=(e.touches.length===1&&BK.zoom<=1)?e.touches[0].clientX:null},{passive:true});
    v.addEventListener('touchend',e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>70)rdGo(cur.pg+(dx>0?1:-1))},{passive:true})}   /* Arabic book: swipe right = next page */
  [sh,sh+1].forEach(n=>{if(n*sp.per<d.pdf_pages){const im=new Image();im.src=`books/${slug}_s${String(n).padStart(2,'0')}.webp`}});
}
const rdTextHtml=t=>String(t||'').split(/\n{2,}/).map(x=>'<p>'+esc(x).replace(/\n/g,'<br>')+'</p>').join('')||'<p class="pg">لا يوجد نص مستخرج لهذه الصفحة.</p>';
function rdGo(p){const d=BK.data[cur.id];if(!d)return;p=Math.max(1,Math.min(d.pdf_pages,p|0));if(p===cur.pg)return;cur.pg=p;drawReader();window.scrollTo({top:Math.max(0,($('#rd').getBoundingClientRect().top+scrollY)-60)})}
function rdJump(v){const d=BK.data[cur.id];const n=parseInt(v,10);if(!n)return;const i=d.pages.findIndex(x=>x.n===n);if(i<0){toast('لا توجد صفحة بهذا الرقم');drawReader();return}rdGo(i+1)}
function rdToggleList(){const l=$('#rdlist'),b=$('#rdlistb');l.hidden=!l.hidden;b.setAttribute('aria-expanded',String(!l.hidden))}
function rdMode(){BK.mode=BK.mode==='txt'?'img':'txt';drawReader()}
function rdZoom(dz){BK.zoom=Math.max(1,Math.min(2.5,BK.zoom+dz));drawReader()}
function rdSearchBox(){const s=$('#rdsearch');s.hidden=!s.hidden;if(!s.hidden)$('#rdq').focus()}
function rdSearch(e){e.preventDefault();const d=BK.data[cur.id],q=$('#rdq').value.trim();BK.q=q;if(q.length<2){BK.res=null;drawReader();return}
  const ws=norm6(q).split(' ').filter(w=>w.length>1),out=[];
  d.nidx.forEach((t,i)=>{let sc=0;for(const w of ws){const m=t.split(w).length-1;if(!m){sc=0;break}sc+=m}if(sc>0)out.push({i,sc})});
  out.sort((a,b)=>b.sc-a.sc||a.i-b.i);BK.res=out.slice(0,40).map(o=>({i:o.i,snip:snippet(d.pages[o.i].t,ws)}));BK.resTotal=out.length;drawReader();const r=$('#rdsearch');if(r)r.hidden=false}
function snippet(t,ws){const n=norm6(t);let at=-1;for(const w of ws){at=n.indexOf(w);if(at>=0)break}const raw=String(t).replace(/\s+/g,' ');const a=Math.max(0,at-40),s=raw.slice(a,a+130);let h=esc(s);ws.forEach(w=>{h=h.replace(new RegExp('('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','g'),'<mark>$1</mark>')});return (a>0?'… ':'')+h+' …'}
function rdResHtml(d){if(!BK.res.length)return '<div class="pg" style="margin:8px 0">لم أجد «'+esc(BK.q)+'» في نص هذا الكتاب. جرّب كلمة أخرى.</div>';
  return `<div class="pg" style="margin:6px 0">${BK.resTotal} صفحة تحتوي النتيجة${BK.resTotal>BK.res.length?' (أعرض أفضل '+BK.res.length+')':''}</div>`+BK.res.map(r=>`<button class="rdhit" onclick="rdHit(${r.i+1})"><b>${bkShown(d.pages[r.i])}</b><span dir="rtl">${r.snip}</span></button>`).join('')}
function rdHit(p){const sb=$('#rdsearch');cur.pg=p;BK.mode='img';drawReader();const s=$('#rdsearch');if(s)s.hidden=true}
function rdAsk(){const d=BK.data[cur.id],pg=d.pages[cur.pg-1];window.__asPending={slug:cur.id,text:pg.n?`اشرح لي ما ورد في الصفحة ${pg.n} من هذا الكتاب`:'اشرح لي ما ورد في هذه الصفحة',pages:pg.n?[pg.n,pg.n]:null};prog.book=cur.id;AS.lesson=null;setTab('assistant')}
window.EXTRA_VIEWS=Object.assign(window.EXTRA_VIEWS||{},{books,reader});
window.EXTRA_AFTER=Object.assign(window.EXTRA_AFTER||{},{books:booksAfter,reader:readerAfter});
