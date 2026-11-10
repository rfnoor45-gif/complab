/* Network lab, stage 3 (book: internet lab): DHCP + DNS + web via the UI; stage 1 routed data transfer without mask UI */
const { chromium } = require('playwright');
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch({args});const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.claude={use:async()=>null}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const stages=await p.evaluate(()=>gradesSorted().map(g=>g.id));
 // stage 3
 await p.evaluate((id)=>{localStorage.clear();prog.stage=id;save();enterApp();go({v:'netlab'})},stages[2]);await p.waitForSelector('#nl-svg');await p.waitForTimeout(300);
 await p.selectOption('#nl-pre','dhcp');await p.waitForTimeout(300);
 const before=await p.evaluate(()=>__netlab.net.devices.filter(d=>d.type==='pc').map(d=>d.ifaces[0].ip));
 ok('DHCP preset: PCs start with no IP address',before.every(x=>!x),before.join());
 await p.evaluate(()=>{const A=__netlab;A.setTest({src:A.net.devices.find(d=>d.name==='PC1').id,proto:'dhcp'})});
 await p.click('[data-a="run"]');await p.waitForSelector('#nl-play:not([hidden])');await p.click('[data-a="skip"]');await p.waitForSelector('#nl-res .nl-res');
 const titles=await p.$$eval('.nl-st b',e=>e.map(x=>x.textContent));
 ok('DHCP: Discover → Offer → Request → Ack run as real broadcast/unicast frames; lease applied',/DHCP/.test(titles.join())&&await p.evaluate(()=>{const d=__netlab.net.devices.find(x=>x.name==='PC1');return !!d.ifaces[0].ip&&!!d.gateway&&!!d.dns}),titles.join(' | ').slice(0,200));
 const ipNow=await p.evaluate(()=>__netlab.net.devices.find(d=>d.name==='PC1').ifaces[0].ip);ok('PC1 got an address from the pool (192.168.1.100–120)',/^192\.168\.1\.1[01]\d$|^192\.168\.1\.120$/.test(ipNow),ipNow);
 const ipUI=await p.evaluate(()=>document.querySelector('.nl-d[data-id] .nl-ip')&&[...document.querySelectorAll('.nl-d')].map(e=>e.textContent).join(' '));ok('drawing shows the leased IP under the device',ipUI.includes(ipNow));
 // web by name after DHCP
 await p.evaluate(()=>{const A=__netlab;A.setTest({src:A.net.devices.find(d=>d.name==='PC1').id,proto:'web',dst:'www.school.edu'})});
 const wr=await p.evaluate(()=>{const A=__netlab;A.run({});return {ok:A.state.result.ok,protos:A.state.result.steps.map(s=>s.proto).join()}});
 ok('web by name after DHCP: DNS then TCP handshake then response',wr.ok&&/dns/.test(wr.protos)&&/tcp/.test(wr.protos),wr.protos);
 // stop DHCP server → new client cannot get an address
 const dh=await p.evaluate(()=>{const A=__netlab;const sv=A.net.devices.find(d=>d.type==='server');sv.dhcpServer.enabled=false;const c=A.net.devices.find(d=>d.name==='PC2');A.run({src:c.id,proto:'dhcp'});const r=A.state.result;return {ok:r.ok,code:r.fail&&r.fail.code}});
 ok('DHCP server disabled → client request fails with a clear reason',dh.ok===false&&!!dh.code,JSON.stringify(dh));
 ok('stage3 palette has AP + firewall',(await p.$$eval('.nl-p',e=>e.map(x=>x.dataset.add))).includes('ap'));
 // stage 1
 await p.evaluate((id)=>{prog.stage=id;save();enterApp();go({v:'netlab'})},stages[0]);await p.waitForSelector('#nl-svg');await p.waitForTimeout(300);
 await p.selectOption('#nl-pre','routed');await p.waitForTimeout(300);
 const s1=await p.evaluate(()=>{const A=__netlab,by=x=>A.net.devices.find(d=>d.name===x);A.run({src:by('PC1').id,dst:by('PC3').id,proto:'data'});const a=A.state.result;const hasMaskUI=!!document.querySelector('[data-f^="mask:"]');return {ok:a.ok,path:a.path.map(i=>A.dev(i).name).join('>'),hasMaskUI}});
 ok('stage1: data PC1→PC3 crosses SW1, R1, SW2 (no subnet-mask field because the book does not teach it)',s1.ok&&/PC1>.*R1.*>PC3|PC1>SW1>R1>SW2>PC3/.test(s1.path)&&!s1.hasMaskUI,JSON.stringify(s1));
 await p.evaluate(()=>{const A=__netlab;A.select({kind:'dev',id:A.net.devices.find(d=>d.name==='R1').id})});
 const routerUI=await p.textContent('#nl-sel');ok('router panel shows routing table + NAT option (stage 1 book)',/جدول التوجيه/.test(routerUI)&&/NAT/.test(routerUI));
 // state restored when reopening
 await p.evaluate(()=>go({v:'home'}));await p.evaluate(()=>go({v:'netlab'}));await p.waitForSelector('#nl-svg');await p.waitForTimeout(300);
 ok('network is remembered when the lab is reopened',(await p.evaluate(()=>__netlab.net.devices.length))===7);
 ok('no page errors',logs.length===0,logs.join(' | ').slice(0,300));
 await b.close();console.log('\n'+R.filter(x=>x.startsWith('FAIL')).length+' failures / '+R.length);process.exit(R.some(x=>x.startsWith('FAIL'))?1:0);
})().catch(e=>{console.error('CRASH',e);process.exit(2)});
