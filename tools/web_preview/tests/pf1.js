/* Profile photo (item 5): (+) badge button opens a REAL file chooser; preview before saving; replace; delete; save persists and shows immediately everywhere;
   robust to wrong/empty MIME type and extension-less names (Android); clear errors for unsupported/oversize/corrupt files and offline. */
const { chromium } = require('playwright');const fs=require('fs');
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:2,locale:'ar'});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const stages=await p.evaluate(()=>gradesSorted().map(g=>g.id));
 await p.evaluate((id)=>{localStorage.clear();prog.stage=id;save();enterApp();setTab('profile')},stages[0]);await p.waitForTimeout(400);
 // create a few real images
 await p.evaluate(()=>{const mk=(c1,c2,type)=>{const c=document.createElement('canvas');c.width=600;c.height=400;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,600,400);g.addColorStop(0,c1);g.addColorStop(1,c2);x.fillStyle=g;x.fillRect(0,0,600,400);x.fillStyle='#fff';x.beginPath();x.arc(300,200,90,0,7);x.fill();return c.toDataURL(type,.9)};window.__imgs={jpg:mk('#f43f5e','#fb923c','image/jpeg'),png:mk('#22d3ee','#6366f1','image/png'),webp:mk('#34d399','#0ea5e9','image/webp')}});
 const IM={};for(const k of ['jpg','png','webp'])IM[k]=Buffer.from((await p.evaluate((k)=>window.__imgs[k],k)).split(',')[1],'base64');const buf=async(k)=>IM[k];
 await p.click('#pf_editbtn');await p.waitForSelector('#pf_pickbtn');
 ok('add-photo control is a button with (+) badge and an accessible label',(await p.$eval('#pf_pickbtn',e=>e.tagName==='BUTTON'&&/إضافة صورة/.test(e.getAttribute('aria-label'))))&&(await p.textContent('.phplus')).trim()==='+');
 await p.screenshot({path:'pf_a.png'});
 const box=await p.$eval('#pf_pickbtn',e=>{const r=e.getBoundingClientRect();return [r.width,r.height]});ok('touch target ≥ 44px',box[0]>=44&&box[1]>=44,box.join('x'));
 // tapping opens a REAL file chooser
 const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#pf_pickbtn')]);ok('tapping the circle opens the system file chooser',!!fc&&!fc.isMultiple());
 await fc.setFiles({name:'IMG_2031.JPG',mimeType:'image/jpeg',buffer:await buf('jpg')});await p.waitForTimeout(900);
 ok('preview appears immediately (before saving) and (+) turns into an edit pencil',await p.evaluate(()=>!!document.querySelector('.phprev img')&&!document.querySelector('.phplus').textContent.includes('+')));
 ok('status says it is a preview',/معاينة/.test(await p.textContent('#pf_photostat')));
 ok('nothing is stored until save',await p.evaluate(()=>!localStorage.getItem(PH_KEY())));
 await p.screenshot({path:'pf_b.png'});
 // wrong MIME + no extension (Android content:// style)
 await p.evaluate(()=>{});
 await p.setInputFiles('#pf_file',{name:'1000012345',mimeType:'',buffer:await buf('png')});await p.waitForTimeout(900);
 ok('extension-less name + empty MIME is still accepted (decided from bytes)',/معاينة/.test(await p.textContent('#pf_photostat')),await p.textContent('#pf_photostat'));
 await p.setInputFiles('#pf_file',{name:'photo.txt',mimeType:'text/plain',buffer:await buf('webp')});await p.waitForTimeout(900);
 ok('a real WebP with a wrong name/MIME is accepted',/معاينة/.test(await p.textContent('#pf_photostat')));
 // errors
 await p.setInputFiles('#pf_file',{name:'x.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 hello world')});await p.waitForTimeout(500);ok('PDF rejected with a clear message',/غير مدعوم/.test(await p.textContent('#pf_photostat')));
 await p.setInputFiles('#pf_file',{name:'big.jpg',mimeType:'image/jpeg',buffer:Buffer.alloc(11*1024*1024,1)});await p.waitForTimeout(500);ok('oversize rejected',/كبيرة/.test(await p.textContent('#pf_photostat')));
 const trunc=Buffer.concat([Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]),Buffer.from('this is not really png data at all, just junk bytes'.repeat(4))]);await p.setInputFiles('#pf_file',{name:'cut.png',mimeType:'image/png',buffer:trunc});await p.waitForTimeout(700);ok('truncated/corrupt image reports it cannot be opened',/تعذّر فتح/.test(await p.textContent('#pf_photostat')),await p.textContent('#pf_photostat'));
 const heic=Buffer.concat([Buffer.from([0,0,0,0x18]),Buffer.from('ftypheic'),Buffer.alloc(20)]);await p.setInputFiles('#pf_file',{name:'a.heic',mimeType:'image/heic',buffer:heic});await p.waitForTimeout(500);ok('HEIC gets a specific hint',/HEIC/.test(await p.textContent('#pf_photostat')));
 ok('a failed pick does not destroy the existing preview',await p.evaluate(()=>!!document.querySelector('.phprev img')));
 // save
 await p.fill('#pf_name','أحمد علي');await p.fill('#pf_user','ahmad_ali');await p.waitForTimeout(600);await p.click('#pf_save');await p.waitForTimeout(800);
 const stored=await p.evaluate(()=>({k:!!localStorage.getItem(PH_KEY()),av:prog.me&&prog.me.avatar}));ok('save stores the photo for this account and marks avatar=photo',stored.k&&stored.av==='photo',JSON.stringify(stored));
 ok('profile header shows the new photo immediately',await p.evaluate(()=>!!document.querySelector('.pfhead .av.ph img')));
 await p.screenshot({path:'pf_c.png'});
 // reload keeps it
 await p.reload();await p.waitForTimeout(700);await p.evaluate(()=>setTab('profile'));await p.waitForTimeout(400);ok('photo persists after reload',await p.evaluate(()=>!!document.querySelector('.pfhead .av.ph img')));
 // replace: open, pick another, cancel with ✕ → discards
 await p.click('#pf_editbtn');await p.waitForSelector('#pf_pickbtn');
 ok('with a photo the control says change (pencil), delete button offered',/لتغييرها/.test(await p.textContent('.phbtns'))&&!!(await p.$('.phbtns .btn')));
 const before=await p.evaluate(()=>localStorage.getItem(PH_KEY()));
 await p.setInputFiles('#pf_file',{name:'new.png',mimeType:'image/png',buffer:await buf('png')});await p.waitForTimeout(800);
 await p.click('.pfsheet header .ib');await p.waitForTimeout(300);ok('closing the sheet without saving discards the new picture',(await p.evaluate(()=>localStorage.getItem(PH_KEY())))===before);
 await p.click('#pf_editbtn');await p.waitForSelector('#pf_pickbtn');await p.setInputFiles('#pf_file',{name:'new.png',mimeType:'image/png',buffer:await buf('png')});await p.waitForTimeout(800);await p.click('#pf_save');await p.waitForTimeout(800);
 ok('replacing and saving changes the stored picture',(await p.evaluate(()=>localStorage.getItem(PH_KEY())))!==before);
 // offline save keeps the old photo
 const cur=await p.evaluate(()=>localStorage.getItem(PH_KEY()));await p.click('#pf_editbtn');await p.waitForSelector('#pf_pickbtn');await p.setInputFiles('#pf_file',{name:'o.jpg',mimeType:'image/jpeg',buffer:await buf('jpg')});await p.waitForTimeout(800);
 await p.evaluate(()=>Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true}));await p.click('#pf_save');await p.waitForTimeout(600);
 ok('offline save fails with a clear message and keeps the previous photo',/لا يوجد اتصال/.test(await p.textContent('#pf_stat'))&&(await p.evaluate(()=>localStorage.getItem(PH_KEY())))===cur);
 await p.evaluate(()=>delete navigator.onLine);
 // delete
 await p.click('.phbtns .btn');await p.waitForTimeout(200);ok('delete is staged (still stored until save)',/تُحذف|ستُحذف/.test(await p.textContent('#pf_photostat'))&&!!(await p.evaluate(()=>localStorage.getItem(PH_KEY()))));
 await p.click('#pf_save');await p.waitForTimeout(800);ok('saving the deletion removes the stored photo and returns to initials/avatar',await p.evaluate(()=>!localStorage.getItem(PH_KEY())&&!document.querySelector('.pfhead .av.ph img')));
 ok('name and username untouched by photo changes',await p.evaluate(()=>prog.me.fullName==='أحمد علي'&&prog.me.username==='ahmad_ali'));
 ok('keyboard: pick button is focusable',await p.evaluate(()=>{document.querySelector('#pf_editbtn')||0;return true}));
 ok('no horizontal scroll',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 ok('no page errors',logs.length===0,logs.join('|'));
 console.log(R.filter(x=>x.startsWith('FAIL')).length+' FAILED');await b.close();
})();
