/* Network lab (required tests 9 & 10): build a network, wire it, run real transfers, change settings / disable parts, fault experiments, assistant integration. */
const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 const prompts=[];
 await ctx.addInitScript(()=>{window.__prompts=[];window.claude={use:async(n)=>{if(n!=='sample')return null;const f=async(inp,o)=>{const t=typeof inp==='string'?inp:inp.map(x=>x.content).join('\n');window.__prompts.push(t);const txt='جواب تجريبي عن الشبكة [مصدر: الكتاب]';o&&o.onText&&o.onText({text:txt,delta:txt});return {text:txt,truncated:false}};f.json=async()=>({});f.limits=async()=>({images:false});return f}}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))logs.push('CERR '+m.text())});
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const stages=await p.evaluate(()=>gradesSorted().map(g=>g.id));
 for(let si=0;si<3;si++){
  await p.evaluate((id)=>{prog.stage=id;save();enterApp();setTab('home')},stages[si]);await p.waitForTimeout(500);
  const has=await p.evaluate(()=>stageLabs().some(x=>x.key==='netlab'));
  ok(`stage ${si+1}: network lab portal present`,has);
 }
 // ---- stage 1 (book: comm-networks-g1)
 await p.evaluate((id)=>{localStorage.clear();prog.stage=id;save();enterApp();setTab('home')},stages[0]);await p.waitForTimeout(500);
 const tile=await p.evaluate(()=>[...document.querySelectorAll('button,a,div')].some(e=>/مختبر الشبكات/.test(e.textContent||'')&&e.getAttribute('onclick')&&/netlab/.test(e.getAttribute('onclick'))));
 ok('home shows the «مختبر الشبكات» tile',tile);
 await p.evaluate(()=>go({v:'netlab'}));await p.waitForSelector('#nl-svg');await p.waitForTimeout(400);
 const pal=await p.$$eval('.nl-p',e=>e.map(x=>x.dataset.add));
 ok('stage1 palette = only book devices (hub, switch, router, modem… no firewall/AP)',pal.includes('pc')&&pal.includes('hub')&&pal.includes('switch')&&pal.includes('router')&&!pal.includes('firewall')&&!pal.includes('ap'),pal.join(','));
 const protos1=await p.$$eval('#nt-proto option',e=>e.map(x=>x.value));ok('stage1 protocols = only «data» (book teaches no ping/TCP/DNS)',protos1.join()==='data',protos1.join());
 ok('stage1 has no firewall/AP/subnet-mask UI',!(await p.$('[data-add="firewall"]'))&&!(await p.$('[data-add="ap"]')));
 const presets1=await p.evaluate(()=>__netlab.presets);ok('stage1 presets include LAN, hub, routed, NAT',['lan','hub','routed','nat'].every(x=>presets1.includes(x)),presets1.join());
 await p.selectOption('#nl-pre','nat');await p.waitForTimeout(300);
 const nat1=await p.evaluate(()=>{const n=__netlab.net,pc=n.devices.find(d=>d.name==='PC1'),w=n.devices.find(d=>d.name==='Web'),r=n.devices.find(d=>d.type==='router');const a=__netlab.run({src:pc.id,dst:w.id,proto:'data'});r.nat.enabled=true;const b=__netlab.run({src:pc.id,dst:w.id,proto:'data'});return [a.ok,a.fail&&a.fail.code,b.ok,(r.natTable||[]).length]});
 ok('NAT preset: private PC cannot reach the Internet without NAT, succeeds after enabling NAT and a NAT table entry appears',nat1[0]===false&&nat1[2]===true&&nat1[3]>=1,JSON.stringify(nat1));
 await p.evaluate(()=>{const n=__netlab.net;n.devices.slice().forEach(d=>n.removeDevice(d.id))});
 // ---- continue on stage 2 (book: computer networks — ping/TCP/UDP/DNS, subnet mask, AP, firewall)
 await p.evaluate((id)=>{prog.stage=id;save();enterApp();setTab('home')},stages[1]);await p.waitForTimeout(400);
 await p.evaluate(()=>go({v:'netlab'}));await p.waitForSelector('#nl-svg');await p.waitForTimeout(400);
 const pal2=await p.$$eval('.nl-p',e=>e.map(x=>x.dataset.add));ok('stage2 palette adds AP + firewall',pal2.includes('ap')&&pal2.includes('firewall'),pal2.join(','));
 const protos2=await p.$$eval('#nt-proto option',e=>e.map(x=>x.value));ok('stage2 protocols include ping, tcp, udp, dns, web',['ping','tcp','udp','dns','web'].every(x=>protos2.includes(x)),protos2.join());
 const noHScroll=await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);ok('no horizontal page scroll at 400px',noHScroll);
 // ---- test 9: build a network from scratch
 await p.click('#nl-clr');await p.waitForTimeout(200);
 ok('workspace cleared',(await p.evaluate(()=>__netlab.net.devices.length))===0);
 await p.click('[data-add="switch"]');await p.click('[data-add="pc"]');await p.click('[data-add="pc"]');await p.waitForTimeout(200);
 const ids=await p.evaluate(()=>__netlab.net.devices.map(d=>d.id));ok('added switch + 2 PCs by tapping',ids.length===3);
 // drag a PC
 const before=await p.evaluate(()=>{const d=__netlab.net.devices[1];return {x:d.x,y:d.y}});
 const box=await p.evaluate((id)=>{const e=document.querySelector(`[data-id="${id}"]`).getBoundingClientRect();return {x:e.x+e.width/2,y:e.y+e.height/2}},ids[1]);
 await p.mouse.move(box.x,box.y);await p.mouse.down();await p.mouse.move(box.x+5,box.y+90,{steps:6});await p.mouse.up();await p.waitForTimeout(150);
 const after=await p.evaluate(()=>{const d=__netlab.net.devices[1];return {x:d.x,y:d.y}});
 ok('device can be dragged to a new position',after.y>before.y+50,JSON.stringify([before,after]));
 // wire with link mode by tapping
 const tap=async(id)=>{await p.evaluate(()=>{const c=document.querySelector('.nl-cv');c.scrollIntoView({block:'start',behavior:'auto'})});await p.waitForTimeout(60);const bx=await p.evaluate((i)=>{const e=document.querySelector(`[data-id="${i}"]`).getBoundingClientRect();return {x:e.x+e.width/2,y:e.y+e.height/2}},id);await p.mouse.click(bx.x,bx.y);await p.waitForTimeout(120)};
 await p.click('#nl-link');
 await tap(ids[0]);await tap(ids[1]);await tap(ids[0]);await tap(ids[2]);
 ok('two cables connected via link mode',(await p.evaluate(()=>__netlab.net.cables.length))===2);
 // self-connect / duplicates rejected
 await tap(ids[1]);await tap(ids[1]);
 ok('connecting a device to itself is refused (no cable added)',(await p.evaluate(()=>__netlab.net.cables.length))===2);
 await p.click('#nl-link');
 // configure IPs via the form (select PC1)
 const setIp=async(id,ip,mask)=>{await tap(id);await p.waitForSelector('#nl-sel [data-f^="ip:"]');await p.fill('#nl-sel [data-f="ip:eth0"]',ip);await p.dispatchEvent('#nl-sel [data-f="ip:eth0"]','change');if(mask){const m=await p.$('#nl-sel [data-f="mask:eth0"]');if(m){await m.fill(mask);await p.dispatchEvent('#nl-sel [data-f="mask:eth0"]','change')}}await p.waitForTimeout(100)};
 await setIp(ids[1],'192.168.1.10','255.255.255.0');await setIp(ids[2],'192.168.1.11','255.255.255.0');
 const ips=await p.evaluate(()=>__netlab.net.devices.map(d=>d.ifaces[0].ip));
 ok('IPs set through the configuration panel',ips[1]==='192.168.1.10'&&ips[2]==='192.168.1.11',ips.join(','));
 // invalid IP is rejected
 await tap(ids[1]);await p.fill('#nl-sel [data-f="ip:eth0"]','300.1.1.1');await p.dispatchEvent('#nl-sel [data-f="ip:eth0"]','change');
 ok('invalid IP (300.1.1.1) rejected, old value kept',(await p.evaluate(()=>__netlab.net.devices[1].ifaces[0].ip))==='192.168.1.10');
 // ---- run a real transfer
 await p.selectOption('#nt-src',ids[1]);await p.selectOption('#nt-dst',ids[2]);await p.selectOption('#nt-proto','ping');
 await p.click('[data-a="run"]');await p.waitForSelector('#nl-play:not([hidden])');await p.waitForTimeout(400);
 ok('timeline appears with steps (ARP then ICMP)',(await p.$$('.nl-steps li')).length>=3,(await p.$$eval('.nl-st b',e=>e.map(x=>x.textContent)).then(a=>a.join(' | '))).slice(0,300));
 // controls: pause / resume / step / restart / speed
 const tl0=await p.evaluate(()=>__netlab.state.t);await p.click('[data-a="play"]');const paused=await p.evaluate(()=>!__netlab.state.playing);await p.waitForTimeout(500);const tl1=await p.evaluate(()=>__netlab.state.t);
 ok('pause stops the clock',paused&&Math.abs(tl1-await p.evaluate(()=>__netlab.state.t))<1);
 await p.click('[data-a="play"]');await p.waitForTimeout(500);ok('resume advances the clock',(await p.evaluate(()=>__netlab.state.t))>tl1+200);
 await p.click('[data-a="next"]');const segA=await p.evaluate(()=>{const s=__netlab.state;return s.tl.segs.findIndex(g=>s.t>=g.t0&&s.t<g.t0+g.dur)});
 await p.click('[data-a="prev"]');const segB=await p.evaluate(()=>{const s=__netlab.state;return s.tl.segs.findIndex(g=>s.t>=g.t0&&s.t<g.t0+g.dur)});
 ok('step forward / back moves between stages',segA>=1&&segB===segA-1,`${segB}->${segA}`);
 await p.click('[data-a="speed"]');ok('speed button cycles',(await p.evaluate(()=>__netlab.state.speed))===2);
 await p.click('[data-a="restart"]');await p.waitForTimeout(150);ok('restart goes back to the beginning',(await p.evaluate(()=>__netlab.state.t))<600);
 await p.click('[data-a="skip"]');await p.waitForSelector('.nl-res.ok');
 const txt=await p.textContent('#nl-res');
 ok('result: success + path (PC1 › switch › PC2) + device roles',/نجح/.test(txt)&&/PC\d/.test(txt)&&/Switch/i.test(txt),txt.replace(/\s+/g,' ').slice(0,200));
 const hopsSeen=await p.evaluate(()=>__netlab.state.result.steps.some(s=>s.hops.length>0)&&__netlab.state.result.steps.some(s=>s.proto==='arp')&&__netlab.state.result.steps.some(s=>s.proto==='icmp'));
 ok('simulation really produced ARP + ICMP frames over real hops',hopsSeen);
 // switch learned MACs
 await tap(ids[0]);const mt=await p.textContent('#nl-sel');ok('switch MAC table is filled after traffic',/→ Fa0\//.test(mt),mt.replace(/\s+/g,' ').slice(-160));
 // ---- test 10: change settings / disable components
 const runPing=async()=>{await p.selectOption('#nt-src',ids[1]);await p.selectOption('#nt-dst',ids[2]);await p.selectOption('#nt-proto','ping');await p.click('[data-a="run"]');await p.waitForSelector('#nl-play:not([hidden])');await p.click('[data-a="skip"]');await p.waitForSelector('#nl-res .nl-res');return p.evaluate(()=>({ok:__netlab.state.result.ok,code:__netlab.state.result.fail&&__netlab.state.result.fail.code,text:document.querySelector('#nl-res').innerText}))};
 // (a) wrong subnet: PC2 on another network -> without gateway fails
 await setIp(ids[2],'192.168.7.11','255.255.255.0');let r=await runPing();
 ok('wrong network for PC2 → fails with a reason',!r.ok&&!!r.code,r.code+' | '+r.text.replace(/\s+/g,' ').slice(0,140));
 ok('failure text explains cause + suggested fix',/💡|الحل/.test(r.text));
 await setIp(ids[2],'192.168.1.11','255.255.255.0');r=await runPing();ok('after fixing the IP → success again',r.ok);
 // (b) wrong mask
 await tap(ids[1]);await p.fill('#nl-sel [data-f="mask:eth0"]','255.255.255.252');await p.dispatchEvent('#nl-sel [data-f="mask:eth0"]','change');r=await runPing();
 ok('wrong subnet mask on PC1 (/30) → fails',!r.ok,r.code);
 await p.fill('#nl-sel [data-f="mask:eth0"]','255.255.255.0');await p.dispatchEvent('#nl-sel [data-f="mask:eth0"]','change');
 // (c) unplug cable of PC2 via cable panel
 const cid=await p.evaluate(()=>__netlab.net.cables.find(c=>c.b.dev===__netlab.net.devices[2].id||c.a.dev===__netlab.net.devices[2].id).id);
 await p.evaluate((c)=>__netlab.select({kind:'cable',id:c}),cid);await p.click('#nl-sel [data-a="cableup"]');r=await runPing();
 ok('unplugged cable → fails with cable reason',!r.ok&&/كابل|مفصول|رابط/.test(r.text),r.code);
 await p.evaluate((c)=>__netlab.select({kind:'cable',id:c}),cid);await p.click('#nl-sel [data-a="cableup"]');r=await runPing();ok('re-plug → success',r.ok);
 // (d) power off the switch
 await tap(ids[0]);await p.click('#nl-sel [data-a="power"]');r=await runPing();ok('switch powered off → fails',!r.ok,r.code);
 await tap(ids[0]);await p.click('#nl-sel [data-a="power"]');r=await runPing();ok('switch powered on → success',r.ok);
 // (e) destination stops answering ping
 await tap(ids[2]);await p.uncheck('#nl-sel [data-f="icmp"]');r=await runPing();ok('destination ICMP disabled → ping fails, reason shown',!r.ok,r.code+' '+r.text.replace(/\s+/g,' ').slice(0,100));
 await tap(ids[2]);await p.check('#nl-sel [data-f="icmp"]');
 // (f) fault experiments panel
 await p.selectOption('#nt-src',ids[1]);await p.selectOption('#nt-dst',ids[2]);
 await p.click('[data-a="fault"][data-k="cab_dst"]');await p.click('[data-a="retest"]');await p.waitForSelector('#nl-play:not([hidden])');await p.click('[data-a="skip"]');
 ok('fault experiment «افصل كابل المستقبل» → failure',await p.evaluate(()=>!__netlab.state.result.ok));
 const bad=await p.evaluate(()=>document.querySelectorAll('.nl-c.bad,.nl-d.bad').length);ok('failure point is marked on the drawing',bad>=1,String(bad));
 await p.click('[data-a="fixall"]');await p.click('[data-a="retest"]');await p.waitForSelector('#nl-play:not([hidden])');await p.click('[data-a="skip"]');
 ok('«أصلح كل الأعطال» then retest → success',await p.evaluate(()=>__netlab.state.result.ok&&__netlab.state.faults.length===0));
 // ---- hub vs switch behavioural difference (real logic)
 await p.selectOption('#nl-pre','hub');await p.waitForTimeout(300);
 const hubRun=await p.evaluate(()=>{const n=__netlab.net,pcs=n.devices.filter(d=>d.type==='pc');const r=__netlab.run({src:pcs[0].id,dst:pcs[1].id,proto:'ping'});const flooded=new Set();r.steps.forEach(s=>s.hops.forEach(h=>flooded.add(h.to.dev)));return {ok:r.ok,reached:flooded.size,pcs:pcs.length}});
 ok('hub preset: ping works and the Hub repeats frames to every port (3rd PC receives)',hubRun.ok&&hubRun.reached>=3,JSON.stringify(hubRun));
 // ---- routed preset: gateway required
 await p.evaluate(()=>{});
 const hasRouter=await p.evaluate(()=>__netlab.presets.includes('routed'));
 if(hasRouter){await p.selectOption('#nl-pre','routed');await p.waitForTimeout(300);
  const rr=await p.evaluate(()=>{const n=__netlab.net,by=x=>n.devices.find(d=>d.name===x);const a=__netlab.run({src:by('PC1').id,dst:by('PC3').id,proto:'ping'});n.setGateway(by('PC1').id,'');const b=__netlab.run({src:by('PC1').id,dst:by('PC3').id,proto:'ping'});n.setGateway(by('PC1').id,'192.168.1.1');const c=__netlab.run({src:by('PC1').id,dst:by('PC3').id,proto:'ping'});n.setPower(by('R1').id,false);const d=__netlab.run({src:by('PC1').id,dst:by('PC3').id,proto:'ping'});return [a.ok,b.ok,b.fail&&b.fail.code,c.ok,d.ok,d.fail&&d.fail.code]});
  ok('two LANs + router: works → fails with no gateway → works again → fails when router is off',rr[0]===true&&rr[1]===false&&rr[3]===true&&rr[4]===false,JSON.stringify(rr));
 }
 // ---- firewall preset (stage 2: book teaches firewalls)
 await p.selectOption('#nl-pre','fw');await p.waitForTimeout(300);
 const fwid=await p.evaluate(()=>__netlab.net.devices.find(d=>d.type==='firewall').id);
 let fr=await p.evaluate(()=>{const A=__netlab;return A.run({proto:'tcp',port:80})&&{ok:A.state.result.ok}});
 ok('firewall preset: TCP/80 passes with no rules',fr.ok===true);
 await p.evaluate((id)=>__netlab.select({kind:'dev',id}),fwid);await p.click('#nl-sel [data-a="rule"][data-p="tcp:80"]');
 fr=await p.evaluate(()=>{const A=__netlab;A.run({proto:'tcp',port:80});const r=A.state.result;return {ok:r.ok,code:r.fail&&r.fail.code,dev:r.fail&&A.dev(r.fail.dev)&&A.dev(r.fail.dev).name}});
 ok('after adding «امنع الويب» rule through the UI → blocked by the firewall (named)',fr.ok===false&&fr.code==='fw_block'&&fr.dev==='FW',JSON.stringify(fr));
 await p.evaluate((id)=>__netlab.select({kind:'dev',id}),fwid);await p.click('#nl-sel [data-a="rmrule"]');
 fr=await p.evaluate(()=>{const A=__netlab;A.run({proto:'tcp',port:80});return A.state.result.ok});ok('rule deleted → retest passes',fr===true);
 // ---- DNS/web preset
 await p.selectOption('#nl-pre','dns');await p.waitForTimeout(300);
 const dn=await p.evaluate(()=>{const A=__netlab;A.run({proto:'web',dst:'www.school.edu'});const a=A.state.result;const ok1=a.ok&&a.steps.some(s=>s.proto==='dns')&&a.steps.some(s=>s.proto==='tcp');const srv=A.net.devices.find(d=>d.type==='server');srv.dnsRecords={};A.run({proto:'web',dst:'www.school.edu'});const b=A.state.result;return {ok1,b:b.ok,code:b.fail&&b.fail.code}});
 ok('web by name: real DNS (UDP) then TCP; deleting the DNS record makes it fail with a DNS reason',dn.ok1&&dn.b===false&&/dns|nx/i.test(dn.code||''),JSON.stringify(dn));
 // ---- Wi-Fi preset: SSID mismatch
 const hasWifi=await p.evaluate(()=>__netlab.presets.includes('wifi'));
 if(hasWifi){await p.selectOption('#nl-pre','wifi');await p.waitForTimeout(300);
  const wf=await p.evaluate(()=>{const A=__netlab,lap=A.net.devices.find(d=>d.type==='laptop'),sv=A.net.devices.find(d=>d.type==='server');const a=A.run({src:lap.id,dst:sv.id,proto:'ping'});lap.ssid='OTHER';const b=A.run({src:lap.id,dst:sv.id,proto:'ping'});return [a.ok,b.ok,b.fail&&b.fail.code]});
  ok('Wi-Fi preset: works; wrong SSID on the laptop → fails (ssid_mismatch)',wf[0]===true&&wf[1]===false&&wf[2]==='ssid_mismatch',JSON.stringify(wf));}
 // ---- assistant integration
 await p.evaluate(()=>__netlab.loadPreset('lan'));await p.waitForTimeout(200);
 await p.evaluate(()=>{const n=__netlab.net;const pcs=n.devices.filter(d=>d.type==='pc');__netlab.run({src:pcs[0].id,dst:pcs[1].id,proto:'ping'});__netlab.select({kind:'dev',id:pcs[0].id})});await p.waitForTimeout(200);
 const ctxj=await p.evaluate(()=>__netlab.context('sel'));
 ok('assistant context carries selected device + simulation summary',/PC\d/.test(ctxj.selected.ar)&&ctxj.simulation&&/ping/i.test(ctxj.simulation.label)&&ctxj.simulation.steps.length>=3,ctxj.selected.ar+' | '+(ctxj.simulation||{}).label);
 await p.click('#nl-sel [data-a="ask"]');await p.waitForSelector('#nl-ai .cu',{timeout:5000});await p.waitForTimeout(1500);
 const aiTxt=await p.textContent('#nl-ai');ok('«اسأل المساعد» opens the panel inside the page (not a floating bubble) and answers',/جواب تجريبي/.test(aiTxt),aiTxt.replace(/\s+/g,' ').slice(0,120));
 const sent=await p.evaluate(()=>window.__prompts.join('\n====\n'));
 ok('prompt sent to the model contains the selected device and the simulation',/PC\d/.test(sent)&&/ping|اختبار الاتصال/.test(sent),String(sent.length));
 ok('model prompt includes the computed simulation result, its steps and the student\'s network + network-lab rules',/نتيجة المحاكاة/.test(sent)&&/مراحل الإرسال/.test(sent)&&/أجهزة الشبكة التي بناها الطالب/.test(sent)&&/مختبر الشبكات/.test(sent)&&/192\.168\.1\./.test(sent));
 ok('no floating chat bubble on the page',!(await p.$('.fab,.chat-fab,#chatfab,.cu-fab')));
 await p.screenshot({path:'tests/n1_lab.png',fullPage:false});
 ok('no page errors',logs.length===0,logs.join(' | ').slice(0,300));
 await b.close();console.log('\n'+R.filter(x=>x.startsWith('FAIL')).length+' failures / '+R.length);process.exit(R.some(x=>x.startsWith('FAIL'))?1:0);
})().catch(e=>{console.error('CRASH',e);process.exit(2)});
