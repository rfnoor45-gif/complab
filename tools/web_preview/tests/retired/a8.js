const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, locale:'ar' });
  await ctx.addInitScript(()=>{window.claude={use:async()=>null}});
  const p = await ctx.newPage(); const logs=[]; p.on('console', m => m.type()==='error'&&!/Failed to load resource/.test(m.text())&&logs.push(m.text())); p.on('pageerror', e => logs.push('ERR '+e.stack));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r=>r.abort());
  const T=(l,v)=>console.log(l.padEnd(46),v);
  await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(1000);
  // pre-existing progress (must survive everything below)
  await p.evaluate(()=>{prog.stage=gradesSorted()[2].id;prog.xp=77;const L=C.lessons.find(l=>inStage((subj(l.subjectId)||{}).slug));prog.lessons[L.id]=100;prog.ch.done['x_old']={tries:1,ok:true};save();enterApp()});
  await p.waitForTimeout(400);
  T('home credit footer:',await p.evaluate(()=>document.querySelector('.creditfoot')?.textContent));
  await p.screenshot({path:'p_home.png',fullPage:false});
  await p.evaluate(()=>{window.scrollTo(0,99999)});await p.screenshot({path:'p_home_bottom.png'});
  await p.evaluate(()=>setTab('profile')); await p.waitForTimeout(300);
  T('profile: credit footer present?',await p.evaluate(()=>!!document.querySelector('.creditfoot')));
  T('profile: sections:',await p.evaluate(()=>[...document.querySelectorAll('.acch b')].map(x=>x.textContent).join(' | ')));
  await p.screenshot({path:'p_profile.png'});
  // open every section
  const ids=['me','stage','chstage','prog','ach','set','about','dev'];
  for(const k of ids){await p.click(`.acc:nth-child(${ids.indexOf(k)+1}) .acch`);await p.waitForTimeout(120);
    const open=await p.evaluate(()=>[...document.querySelectorAll('.acc.open')].length);if(open!==1)T('!! open count '+k,open);
    if(k!=='me')await p.screenshot({path:`p_sec_${k}.png`})}
  T('sections each opened (1 at a time):','ok');
  // developer links
  T('dev: real <a> links / disabled placeholders:',await p.evaluate(()=>document.querySelectorAll('a.devlink').length+' / '+document.querySelectorAll('.devlink.off').length));
  T('dev: name+bio:',await p.evaluate(()=>document.querySelector('.devhead b').textContent+' — '+document.querySelector('.accb p').textContent));
  await p.click('.acc:nth-child(7) .acch');await p.waitForTimeout(100);
  T('about credit exact:',await p.evaluate(()=>document.querySelector('.credit b').textContent==='تصميم وتطوير : محمد عذال'));
  // ---- register new username
  await p.click('.acc:nth-child(1) .acch');await p.waitForTimeout(100);
  await p.fill('#pf_name','محمد علي حسن');await p.fill('#pf_user','Mohammed_01');await p.waitForTimeout(700);
  T('live status (free name):',await p.textContent('#pf_stat'));
  await p.click('.avb:nth-child(3)');await p.waitForTimeout(100);
  T('draft kept after avatar pick:',await p.evaluate(()=>document.querySelector('#pf_name').value+' / '+document.querySelector('#pf_user').value));
  await p.screenshot({path:'p_form.png'});
  await p.click('#pf_save');await p.waitForTimeout(500);
  T('saved profile:',await p.evaluate(()=>JSON.stringify({n:prog.me.fullName,u:prog.me.username,a:prog.me.avatar})));
  T('header shows:',await p.evaluate(()=>document.querySelector('.pfwho').textContent.replace(/\s+/g,' ')));
  // ---- name already taken (another account owns it)
  await p.evaluate(()=>{const r=PFAPI.reg();r['taken_name']='another-account';PFAPI.setReg(r)});
  await p.fill('#pf_user','Taken_Name');await p.waitForTimeout(700);
  T('live status (taken):',await p.textContent('#pf_stat'));
  await p.click('#pf_save');await p.waitForTimeout(500);
  const msg=await p.textContent('#pf_stat');
  T('save refused with exact text:',msg==='اسم المستخدم مستخدم بالفعل، يرجى اختيار اسم آخر.'?'EXACT ✓':'MISMATCH: '+msg);
  T('profile unchanged after refusal:',await p.evaluate(()=>prog.me.username));
  // invalid + reserved
  await p.fill('#pf_user','ab');await p.waitForTimeout(500);T('invalid format:',await p.textContent('#pf_stat'));
  await p.fill('#pf_user','admin');await p.waitForTimeout(700);T('reserved:',await p.textContent('#pf_stat'));
  // ---- change username; old released; progress untouched
  await p.fill('#pf_user','mo.ali');await p.waitForTimeout(700);T('change -> live:',await p.textContent('#pf_stat'));
  await p.click('#pf_save');await p.waitForTimeout(500);
  T('after rename:',await p.evaluate(()=>prog.me.username+' | registry has old? '+('mohammed_01' in PFAPI.reg())+' | has new? '+('mo.ali' in PFAPI.reg())));
  T('another account can now take the released name:',await p.evaluate(async()=>{const u=prog.uid;prog.uid='second-device';const r=await PFAPI.check('mohammed_01');prog.uid=u;return r.ok}));
  // ---- persistence + progress preserved
  await p.reload();await p.waitForTimeout(900);
  T('after reload profile/xp/stage/lesson/challenge:',await p.evaluate(()=>JSON.stringify({u:prog.me&&prog.me.username,xp:prog.xp,stage:!!stageObj(),lessons:doneLessons(),chdone:!!prog.ch.done.x_old})));
  // ---- change stage button, progress kept
  await p.evaluate(()=>{enterApp();setTab('profile')});await p.waitForTimeout(200);
  await p.click('.acc:nth-child(3) .acch');await p.click('.accb .cta');await p.waitForTimeout(300);
  T('change-stage opens stage picker:',await p.evaluate(()=>cur.v+' change='+!!cur.change));
  await p.evaluate(()=>selectStage(gradesSorted()[0].id));await p.waitForTimeout(300);
  T('after switching stage: xp/profile intact:',await p.evaluate(()=>prog.xp+' / '+prog.me.username+' / lessons '+doneLessons()));
  // ---- settings: timer toggle + reset keeps profile/stage
  await p.evaluate(()=>setTab('profile'));await p.click('.acc:nth-child(6) .acch');await p.waitForTimeout(100);
  await p.click('.accb label:nth-of-type(2) .pill');await p.waitForTimeout(150);
  T('timer toggled:',await p.evaluate(()=>prog.opts.chTimer));
  await p.click('.accb .btn.alt');await p.waitForTimeout(100);await p.click('.accb .btn:not(.alt)');await p.waitForTimeout(200);
  T('after reset: xp / profile / stage kept:',await p.evaluate(()=>prog.xp+' / '+prog.me.username+' / '+!!stageObj()+' / opts '+JSON.stringify(prog.opts)));
  await p.screenshot({path:'p_after_reset.png'});
  T('console errors:',logs.length?logs.join('\n'):'none');
  await b.close();
})();
