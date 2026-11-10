/* «ملفي» simplification: student card + small edit button + edit sheet; no profile/stage/change-stage sections in the UI; stage data kept. */
const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 await p.evaluate(()=>{prog.stage=gradesSorted()[1].id;prog.xp=245;prog.me={fullName:'زينب حسن علي',username:'zainab1'};save();enterApp();setTab('profile')});await p.waitForTimeout(500);
 const stage0=await p.evaluate(()=>prog.stage);
 const titles=await p.$$eval('.acch b',e=>e.map(x=>x.textContent.trim()));
 ok('removed from UI: profile / stage / change-stage sections',!titles.some(t=>/^الملف الشخصي$|^المرحلة الدراسية$|^تغيير المرحلة$/.test(t)),titles.join(' | '));
 ok('kept: progress, challenges/achievements, settings, about, developer',titles.length===5&&/التقدم/.test(titles[0])&&/التحديات|الإنجازات/.test(titles[1])&&/الإعدادات/.test(titles[2]),titles.join(' | '));
 const card=await p.textContent('.pfhead');
 ok('student card shows name, @username, level and XP',/زينب حسن علي/.test(card)&&/@zainab1/.test(card)&&/المستوى/.test(card)&&/245 XP/.test(card),card.replace(/\s+/g,' '));
 ok('card shows a photo/avatar element',await p.$('.pfhead .av')!==null);
 const eb=await p.$eval('#pf_editbtn',e=>{const r=e.getBoundingClientRect();const n=document.querySelector('.pfnm b').getBoundingClientRect();return {w:r.width,h:r.height,near:Math.abs(r.top-n.top)<30}});
 ok('small edit button beside the name',eb.w<=36&&eb.h<=36&&eb.near,JSON.stringify(eb));
 ok('no stage UI anywhere in profile',!/تغيير المرحلة|المرحلة الدراسية/.test(await p.evaluate(()=>document.body.innerText)));
 await p.evaluate(()=>go({v:'home'}));await p.evaluate(()=>{setTab('home')});await p.waitForTimeout(400);
 ok('home has no «تغيير المرحلة» button',!/تغيير المرحلة/.test(await p.evaluate(()=>document.body.innerText)));
 await p.evaluate(()=>setTab('profile'));await p.waitForTimeout(300);
 // ---- edit sheet
 await p.click('#pf_editbtn');await p.waitForSelector('.pfsheet');
 const has=await p.evaluate(()=>({name:!!document.querySelector('#pf_name'),user:!!document.querySelector('#pf_user'),file:!!document.querySelector('#pf_file'),save:!!document.querySelector('#pf_save'),dlg:document.querySelector('.pfsheet').getAttribute('role')}));
 ok('edit UI: full name, username, photo upload, save',has.name&&has.user&&has.file&&has.save&&has.dlg==='dialog',JSON.stringify(has));
 ok('fields prefilled',(await p.inputValue('#pf_name'))==='زينب حسن علي'&&(await p.inputValue('#pf_user'))==='zainab1');
 // cancel discards
 await p.fill('#pf_name','اسم مؤقت');await p.click('.pfsheet header .ib');await p.waitForTimeout(300);
 ok('closing without saving discards the draft',await p.evaluate(()=>!document.querySelector('.pfsheet')&&prog.me.fullName==='زينب حسن علي'));
 // change name + username
 await p.click('#pf_editbtn');await p.waitForSelector('.pfsheet');
 await p.fill('#pf_name','زينب حسن الموسوي');await p.fill('#pf_user','Zainab_Ali');await p.waitForTimeout(700);
 ok('live username check',/متاح/.test(await p.textContent('#pf_stat')),await p.textContent('#pf_stat'));
 await p.click('#pf_save');await p.waitForTimeout(700);
 ok('name + username saved and shown on the card; sheet closed',await p.evaluate(()=>!document.querySelector('.pfsheet')&&prog.me.fullName==='زينب حسن الموسوي'&&prog.me.username==='zainab_ali'&&/@zainab_ali/.test(document.querySelector('.pfhead').textContent)&&/الموسوي/.test(document.querySelector('.pfhead').textContent)));
 // taken
 await p.evaluate(()=>{const r=PFAPI.reg();r['taken_x']='other';PFAPI.setReg(r)});
 await p.click('#pf_editbtn');await p.waitForSelector('.pfsheet');await p.fill('#pf_user','taken_x');await p.click('#pf_save');await p.waitForTimeout(600);
 ok('taken username refused with the exact message, sheet stays open',(await p.textContent('#pf_stat'))==='اسم المستخدم مستخدم بالفعل، يرجى اختيار اسم آخر.'&&await p.$('.pfsheet')!==null&&await p.evaluate(()=>prog.me.username==='zainab_ali'));
 // upload photo
 await p.fill('#pf_user','zainab_ali');
 await p.setInputFiles('#pf_file',__dirname+'/_photo.png');await p.waitForTimeout(900);
 ok('photo preview shown before saving; button now says «تغيير الصورة»',await p.evaluate(()=>!!document.querySelector('.phprev img')&&/تغيير الصورة/.test(document.querySelector('#pf_pickbtn').getAttribute('aria-label')||'')));
 await p.click('#pf_save');await p.waitForTimeout(700);
 ok('photo saved → card shows the photo',await p.evaluate(()=>prog.me.avatar==='photo'&&!!document.querySelector('.pfhead .av img')));
 // change photo
 await p.click('#pf_editbtn');await p.waitForSelector('.pfsheet');
 ok('sheet shows current photo with change/delete',await p.evaluate(()=>!!document.querySelector('.phprev img')&&/حذف الصورة/.test(document.querySelector('.phbtns').textContent)));
 // delete photo
 await p.click('.phbtns .btn.alt');await p.waitForTimeout(300);await p.click('#pf_save');await p.waitForTimeout(700);
 ok('photo deleted → card has no photo',await p.evaluate(()=>!document.querySelector('.pfhead .av img')&&prog.me.avatar!=='photo'));
 // stage untouched by all of this, books still filtered
 const st=await p.evaluate(()=>({stage:prog.stage,obj:!!stageObj()}));
 ok('stage data kept and unchanged after editing the profile',st.stage===stage0&&st.obj);
 await p.evaluate(()=>{go({v:'home'});setTab('books')});await p.waitForTimeout(1500);
 ok('books/library still follow the saved stage',(await p.$$('.bkcard')).length>=1&&await p.evaluate(()=>[...document.querySelectorAll('.bkcard')].every(x=>inStage((x.getAttribute('onclick')||'').match(/'([^']+)'/)[1]))));
 // progress / settings / about still open
 await p.evaluate(()=>{setTab('profile')});await p.waitForTimeout(300);
 for(const i of [1,2,3,4,5]){await p.click(`.acc:nth-child(${i}) .acch`);await p.waitForTimeout(150)}
 ok('progress, achievements, settings, about, developer all open',await p.evaluate(()=>document.querySelectorAll('.acc.open').length===1)&&await p.$('.devhead')!==null);
 await p.click('.acc:nth-child(1) .acch');await p.waitForTimeout(200);
 ok('progress section shows XP + level',/245|XP/.test(await p.textContent('.accb')));
 ok('no horizontal scroll',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await p.click('#pf_editbtn');await p.waitForSelector('.pfsheet');await p.waitForTimeout(600);await p.screenshot({path:__dirname+'/y1_sheet.png'});
 ok('no page errors',logs.length===0,logs.join(';'));
 await b.close();const f=R.filter(x=>x.startsWith('FAIL')).length;console.log(f?`\n${f} FAILED`:'\nall passed');process.exit(f?1:0);
})();
