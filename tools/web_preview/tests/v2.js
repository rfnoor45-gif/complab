const { chromium } = require('playwright');const fs=require('fs');const {execSync}=require('child_process');
const R=[];const ok=(n,c,x)=>R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+String(x).slice(0,160)+']':''));
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.__prompts=[];window.__stream=0;window.claude={use:async(n)=>{if(n!=='sample')return null;return async(msgs,o)=>{const t=msgs.map(m=>m.content).join('\n');window.__prompts.push(t);
   const m=t.match(/المقاطع:\n\[1\]\n([^\n]+)/);const full=m?'##OK##\nبحسب الكتاب: '+m[1].split(/\s+/).slice(0,14).join(' ')+' [1]':'هذه معلومة عامة تجريبية (ليست من الكتاب).';
   for(let k=1;k<=4;k++){await new Promise(r=>setTimeout(r,90));if(o&&o.onText){window.__stream++;o.onText({text:full.slice(0,Math.ceil(full.length*k/4))})}}
   return {text:full}}}}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/fonts|favicon|ERR_FAILED/.test(m.text()))logs.push('console.error:'+m.text().slice(0,160))});
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const S=(slug)=>`prog.stage=stageOfSlug('${slug}');prog.me={fullName:'زينب حسن',username:'zainab1'};prog.xp=137;save();enterApp();`;
 await p.evaluate(S('pc-assembly-g1'));await p.waitForTimeout(400);
 const tabs=await p.$$eval('#tabs button span',e=>e.map(x=>x.textContent));ok('bottom nav has «الكتب»',tabs.includes('الكتب'),tabs.join('|'));
 await p.evaluate(()=>setTab('books'));await p.waitForTimeout(1500);
 let cards=await p.$$eval('.bkcard',e=>e.map(x=>x.querySelector('b').textContent));ok('stage-1 shelf = 3 real books',cards.length===3,cards.join(' | '));
 const slugs=await p.$$eval('.bkcard',e=>e.map(x=>x.getAttribute('onclick')));ok('only stage-1 slugs',slugs.every(s=>/pc-assembly-g1|comm-networks-g1|computer-apps-g1/.test(s)),slugs.join(' '));
 await p.waitForTimeout(800);ok('covers actually loaded',(await p.$$eval('.bkcover img',e=>e.map(i=>i.naturalWidth>50))).every(Boolean));
 await p.screenshot({path:'tests/v2_shelf.png'});
 await p.evaluate(()=>openBook('pc-assembly-g1'));await p.waitForSelector('.rdimg',{timeout:20000});await p.waitForTimeout(800);
 let st=await p.evaluate(()=>({pg:cur.pg,n:BK.data['pc-assembly-g1'].pages[cur.pg-1].n,total:BK.data['pc-assembly-g1'].pdf_pages}));ok('reader opens at first content page',st.pg===3,JSON.stringify(st));
 // sprite alignment: compare rendered element with the real page image
 const cmp=async(pdfPage)=>{await p.evaluate(n=>{rdGo(n)},pdfPage);await p.waitForTimeout(900);await p.addStyleTag({content:'#tabs{display:none!important}'});const el=await p.$('.rdimg');await el.scrollIntoViewIfNeeded();await p.waitForTimeout(150);await el.screenshot({path:'tests/v2_pg.png'});
   const f=`${process.env.BOOKS_OUT||'books_out'}/pc-assembly-g1/pages/${String(pdfPage).padStart(3,'0')}.webp`; if(!require('fs').existsSync(f))return 'skip';
   return execSync(`python3 -c "
from PIL import Image,ImageChops,ImageStat
a=Image.open('tests/v2_pg.png').convert('L').resize((90,128));b=Image.open('${f}').convert('L').resize((90,128))
print(round(ImageStat.Stat(ImageChops.difference(a,b)).mean[0],1))"`).toString().trim()};
 for(const n of [3,10,80,81,86,200]){const r=await cmp(n);if(r==='skip'){console.log('SKIP page '+n+' sprite check (needs the original page images: set BOOKS_OUT)');continue}const d=parseFloat(r);ok('page '+n+' image == real PDF page (sprite mapping)',d<14,'diff '+d)}
 // printed number
 await p.evaluate(()=>rdGo(80));await p.waitForTimeout(500);ok('printed page number shown (pdf 80 -> ص 78)',(await p.textContent('.rdpos small')).includes('78'),await p.textContent('.rdpos small'));
 // next / prev
 await p.click('.rdnav .ib:first-child');await p.waitForTimeout(500);ok('next page',(await p.evaluate(()=>cur.pg))===81);
 await p.click('.rdnav .ib:last-child');await p.waitForTimeout(500);ok('previous page',(await p.evaluate(()=>cur.pg))===80);
 // jump by printed number
 await p.fill('#rdn','120');await p.dispatchEvent('#rdn','change');await p.waitForTimeout(600);ok('jump to printed page 120',(await p.evaluate(()=>BK.data['pc-assembly-g1'].pages[cur.pg-1].n))===120);
 // chapter list
 await p.click('#rdlistb');await p.waitForTimeout(300);const ch=await p.$$('.rdchap');ok('chapter/lesson list has entries',ch.length>=50,ch.length);
 await ch[5].click();await p.waitForTimeout(600);const want=await p.evaluate(()=>BK.data['pc-assembly-g1'].outline[5].pdf_start);ok('chapter jump lands on its page',(await p.evaluate(()=>cur.pg))===want,want);
 // search
 await p.click('.rdtop .pill:nth-child(2)');await p.fill('#rdq','اللوحة الأم');await p.press('#rdq','Enter');await p.waitForTimeout(700);
 const hits=await p.$$('.rdhit');ok('search finds pages',hits.length>3,hits.length);
 const first=await p.evaluate(()=>BK.res[0].i+1);await hits[0].click();await p.waitForTimeout(600);ok('tapping a hit opens that page',(await p.evaluate(()=>cur.pg))===first);
 ok('hit page really contains the term (OCR text)',(await p.evaluate(()=>norm6(BK.data['pc-assembly-g1'].pages[cur.pg-1].t).includes('اللوحه الام'))));
 await p.click('.rdtop .pill:nth-child(3)');await p.waitForTimeout(400);ok('text mode shows page text',(await p.$$eval('.rdtxt p',e=>e.length))>0);await p.click('.rdtop .pill:nth-child(3)');
 await p.evaluate(()=>{rdSearchBox()});
 await p.screenshot({path:'tests/v2_reader.png'});
 // back to list; progress remembered
 await p.evaluate(()=>{back()});await p.waitForTimeout(1200);
 const go=await p.$$eval('.bkgo',e=>e.map(x=>x.textContent));ok('shelf remembers last page ("تابع من")',go.some(x=>/تابع من/.test(x)),go.join('|'));
 // persistence across reload
 await p.reload();await p.waitForTimeout(800);await p.evaluate(()=>{enterApp();setTab('books')});await p.waitForTimeout(1500);
 ok('reading position survives reload',(await p.$$eval('.bkgo',e=>e.map(x=>x.textContent))).some(x=>/تابع من/.test(x)));
 // stage switch
 const xp0=await p.evaluate(()=>prog.xp);await p.evaluate(()=>{selectStage(stageOfSlug('logic-design-g2'));setTab('books')});await p.waitForTimeout(1500);
 cards=await p.$$eval('.bkcard',e=>e.map(x=>x.getAttribute('onclick')));ok('stage 2 shelf = its 3 books only',cards.length===3&&cards.every(s=>/logic-design-g2|computer-networks-g2|pc-maintenance-g2/.test(s)),cards.join(' '));
 ok('XP/progress kept after stage change',(await p.evaluate(()=>prog.xp))===xp0,xp0);
 ok('stage-1 reading position kept in profile data',(await p.evaluate(()=>!!(prog.books&&prog.books['pc-assembly-g1']&&prog.books['pc-assembly-g1'].page))));
 ok('cannot open a book of another stage',await p.evaluate(()=>{const c=cur.v;openBook('pc-assembly-g1');return cur.v===c}));
 // ---- assistant chat (academic)
 await p.evaluate(()=>{selectStage(stageOfSlug('pc-assembly-g1'));prog.book='pc-assembly-g1';setTab('assistant')});await p.waitForTimeout(900);
 ok('assistant is a chat (greeting uses name)',(await p.textContent('.cu-empty h4')).includes('زينب'),await p.textContent('.cu-empty h4'));
 await p.evaluate(()=>{window.__prompts.length=0;window.__stream=0});await p.fill('.cu-form textarea','ما هي اللوحة الأم؟');await p.click('.cu-send');
 let sawLive=false;for(let i=0;i<30;i++){await p.waitForTimeout(100);if(await p.evaluate(()=>!!document.querySelector('.cu-row[data-id="live"]')))sawLive=true}await p.waitForTimeout(800);
 ok('answer appears progressively (streaming bubble before the final one)',sawLive&&(await p.evaluate(()=>window.__stream))>=3);
 ok('a book answer costs exactly ONE model call',(await p.evaluate(()=>window.__prompts.length))===1,String(await p.evaluate(()=>window.__prompts.length)));
 let tx=await p.evaluate(()=>({ai:[...document.querySelectorAll('.cu-row.ai .cu-tx')].map(x=>x.textContent),cites:document.querySelectorAll('.cu-src.book .cu-chip').length,lab:document.querySelectorAll('.cu-lab').length}));
 ok('answer from the student\'s book with page citation chips',tx.cites>=1&&tx.lab===0,JSON.stringify(tx).slice(0,200));
 const pr=await p.evaluate(()=>window.__prompts.join('\n====\n'));ok('prompt has friendly persona + student name (1st answer)',/زينب/.test(pr)&&/مدرّس/.test(pr));
 // stage-wide (no book picker): a question about the motherboard is answered from the book that covers it, whatever book was last opened — and without a misleading "other book" warning
 await p.evaluate(()=>{prog.book='comm-networks-g1';save();render()});await p.waitForTimeout(900);
 await p.fill('.cu-form textarea','ما هي اللوحة الأم وما مكوناتها؟');await p.click('.cu-send');await p.waitForTimeout(3500);
 let lab=await p.evaluate(()=>[...document.querySelectorAll('.cu-lab')].map(x=>x.textContent));
 const cit=await p.evaluate(()=>[...document.querySelectorAll('.cu-row.ai')].pop().querySelector('.cu-src.book')?.textContent||'');
 ok('stage-wide: the right book is picked automatically (assembly), no "other book" label',lab.length===0&&/تجميع/.test(cit),cit.slice(0,80)+' | '+lab.join('|'));
 // general fallback
 await p.fill('.cu-form textarea','كيف تعمل تقنية البلوكتشين؟');await p.click('.cu-send');await p.waitForTimeout(3500);
 lab=await p.evaluate(()=>[...document.querySelectorAll('.cu-lab')].map(x=>x.textContent));
 ok('not in any book -> labelled general knowledge (never silence, no fake source)',lab.some(x=>/معرفة تقنية عامة/.test(x)),lab.join('|').slice(-120));
 ok('no fabricated page references in that answer',(await p.evaluate(()=>{const r=[...document.querySelectorAll('.cu-row.ai')].pop();return !r.querySelector('.cu-src')})));
 // follow-up understanding
 await p.fill('.cu-form textarea','وشلون يشتغل؟');await p.click('.cu-send');await p.waitForTimeout(3000);
 const pr2=await p.evaluate(()=>window.__prompts.slice(-3).join('\n'));ok('follow-up prompt carries earlier conversation',/المحادثة السابقة/.test(pr2)&&/البلوكتشين/.test(pr2));
 // history
 ok('conversation saved per student',(await p.evaluate(async()=>(await chatStore().list('study')).length))>=1);
 await p.evaluate(()=>{render()});await p.waitForTimeout(1200);ok('after re-render the same conversation is reopened with its messages',(await p.evaluate(()=>document.querySelectorAll('.cu-row.me').length))>=2);
 await p.screenshot({path:'tests/v2_assist.png'});
 // ---- profile photo
 await p.evaluate(()=>{setTab('profile');cur.pfe=true;render()});await p.waitForTimeout(500);
 const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const x=c.getContext('2d');x.fillStyle='#e11';x.fillRect(0,0,400,300);x.fillStyle='#16f';x.fillRect(100,0,200,300);return c.toDataURL('image/png').split(',')[1]});
 fs.writeFileSync('tests/_ph.png',Buffer.from(png,'base64'));
 await p.setInputFiles('#pf_file','tests/_ph.png');await p.waitForTimeout(900);
 ok('preview shown before saving',await p.evaluate(()=>!!document.querySelector('.phprev img')&&!prog.me.avatar),'avatar still '+await p.evaluate(()=>prog.me.avatar));
 const xp1=await p.evaluate(()=>prog.xp);await p.click('#pf_save');await p.waitForTimeout(900);
 ok('photo saved + profile avatar key',await p.evaluate(()=>prog.me.avatar==='photo'&&!!photoGet()));ok('XP untouched by photo save',(await p.evaluate(()=>prog.xp))===xp1);
 ok('photo is a small square',await p.evaluate(async()=>{const im=new Image();im.src=photoGet();await im.decode();return im.width===256&&im.height===256&&photoGet().length<60000}),await p.evaluate(()=>photoGet().length));
 await p.reload();await p.waitForTimeout(800);await p.evaluate(()=>{enterApp();setTab('profile')});await p.waitForTimeout(600);ok('photo persists after reload (header avatar is an <img>)',await p.evaluate(()=>!!document.querySelector('.pfhead .av.ph img')));
 // bad file types / sizes
 fs.writeFileSync('tests/_bad.txt','hello');await p.evaluate(()=>{cur.pfe=true;render()});await p.waitForTimeout(300);
 await p.setInputFiles('#pf_file',{name:'x.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF')});await p.waitForTimeout(400);ok('unsupported type rejected with message',/غير مدعوم/.test(await p.textContent('#pf_photostat')));
 await p.setInputFiles('#pf_file',{name:'big.jpg',mimeType:'image/jpeg',buffer:Buffer.alloc(11*1024*1024)});await p.waitForTimeout(400);ok('oversize rejected with message',/كبيرة/.test(await p.textContent('#pf_photostat')));
 await p.setInputFiles('#pf_file',{name:'broken.png',mimeType:'image/png',buffer:Buffer.from('notanimage')});await p.waitForTimeout(600);ok('non-image bytes rejected with a message',/غير مدعوم|تعذّر فتح/.test(await p.textContent('#pf_photostat')));
 // offline save keeps old photo
 await p.setInputFiles('#pf_file','tests/_ph.png');await p.waitForTimeout(800);const old=await p.evaluate(()=>photoGet());await ctx.setOffline(true);await p.evaluate(()=>Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true}));
 await p.evaluate(()=>{window.__oldPh=photoGet()});await p.click('#pf_save');await p.waitForTimeout(900);
 ok('offline upload fails with a clear message',/لا يوجد اتصال/.test(await p.textContent('#pf_stat')+await p.textContent('#pf_photostat')),await p.textContent('#pf_stat'));
 ok('previous photo kept after failed upload',(await p.evaluate(()=>photoGet()))===old);
 await ctx.setOffline(false);await p.evaluate(()=>Object.defineProperty(navigator,'onLine',{get:()=>true,configurable:true}));
 // delete
 await p.evaluate(()=>{cur.pfe=true;cur.pfd=null;render()});await p.waitForTimeout(300);await p.click('.phbtns .btn.alt');await p.waitForTimeout(300);ok('delete staged (message)',/ستُحذف/.test(await p.textContent('#pf_photostat')));
 await p.click('#pf_save');await p.waitForTimeout(900);ok('photo deleted after save',await p.evaluate(()=>!photoGet()&&prog.me.avatar!=='photo'));
 // name + username edit still unique
 ok('XP + books progress untouched at the end',(await p.evaluate(()=>prog.xp))===xp1);
 console.log(R.join('\n'));console.log(logs.join('\n')||'no page errors');await b.close();
})().catch(e=>{console.log(R.join('\n'));console.log('FATAL',e.message.slice(0,400));process.exit(1)});
