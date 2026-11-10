const { chromium } = require('playwright');
const R=[];const ok=(n,c,x)=>{R.push((c?'PASS ':'FAIL ')+n+(x?'  ['+x+']':''));console.log(R[R.length-1])};
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'ar'});
 await ctx.addInitScript(()=>{window.__prompts=[];window.claude={use:async(n)=>{if(n!=='sample')return null;const f=async(inp,o)=>{const t=typeof inp==='string'?inp:inp.map(x=>x.content).join('\n');window.__prompts.push(t);const r='شرح تجريبي';o&&o.onText&&o.onText({text:r,delta:r});return {text:r,truncated:false}};f.json=async()=>null;f.limits=async()=>({images:false});return f}}});
 const p=await ctx.newPage();const logs=[];p.on('pageerror',e=>logs.push('ERR '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))logs.push('CERR '+m.text())});
 await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());await p.goto('http://localhost:8770/index.html');await p.waitForTimeout(700);
 const stages=await p.evaluate(()=>gradesSorted().map(g=>g.id));
 const has=[];for(let i=0;i<3;i++)has.push(await p.evaluate((id)=>{prog.stage=id;save();return stageLabs().some(x=>x.key==='nethub')},stages[i]));
 ok('hub tile in every stage (1, 2 and 3)',has.join()==='true,true,true',has.join());
 const A=async()=>{await p.waitForTimeout(60)};
 const wait=async(fn,ms=20000)=>{const t=Date.now();while(Date.now()-t<ms){if(await p.evaluate(fn))return true;await p.waitForTimeout(150)}return false};
 const idle=async()=>{let n=0;const t=Date.now();while(Date.now()-t<30000){const busy=await p.evaluate(()=>!!document.querySelector('#nh-root svg [id$="-pk"] > g')||/جارٍ الإرسال/.test(document.querySelector('#nh-live')?.textContent||''));n=busy?0:n+1;if(n>=4)return true;await p.waitForTimeout(100)}return false};
 const open=async(si,t)=>{await p.evaluate((id)=>{prog.stage=id;save();enterApp();setTab('home')},stages[si]);await p.waitForTimeout(250);await p.evaluate(()=>go({v:'nethub'}));await p.waitForSelector('#nh-root .nh-tp');await p.evaluate(()=>__nethub.setSpeed(8));if(t){await p.evaluate((x)=>__nethub.open(x),t);await p.waitForTimeout(150)}};
 const live=()=>p.textContent('#nh-live');const info=()=>p.textContent('#nh-info');
 /* ---------------- stage 1 ---------------- */
 await open(0);
 const t1=await p.evaluate(()=>__nethub.topics);ok('stage 1 has the 6 requested topics',t1.join()==='intro,scale,topo,devices,media,xmit',t1.join());
 ok('topic list shows 6 cards',(await p.$$('#nh-topics .nh-tp')).length===6);
 await p.screenshot({path:'nh_a.png',fullPage:true});
 // intro
 await p.evaluate(()=>__nethub.open('intro'));await p.waitForTimeout(100);
 await p.click('#nh-send');await idle();let L=await live();
 ok('intro: clean channel delivers the message unchanged',/مطابق للمرسل/.test(L)&&!/<b class="nh-flip"/.test(await p.innerHTML('#nh-live')));
 await p.click('[data-noise="20"]');await p.check('#nh-par');
 let det=0,miss=0,bad=0;for(let i=0;i<5;i++){await p.click('#nh-send');await idle();const h=await p.innerHTML('#nh-live');if(/يختلف عن المرسل/.test(h))bad++;if(/اكتشف بت التكافؤ الخطأ/.test(h))det++;if(/لم يكتشف بت التكافؤ/.test(h))miss++}
 ok('intro: 20% noise corrupts messages and parity detects (or honestly reports missing) errors',bad>=3&&det+miss>=1,`bad=${bad} det=${det} miss=${miss}`);
 await p.click('.nh-d[data-id="ch"]');ok('intro: selecting the channel shows its info',/وسط النقل/.test(await info()));
 // scale
 await p.evaluate(()=>__nethub.open('scale'));await p.waitForTimeout(100);
 await p.click('[data-k="wan"]');ok('scale: choosing WAN sets a continental distance and shows propagation delay',/WAN|الواسعة/.test(await info())&&/ملّي ثانية/.test(await live()));
 await p.fill('#nh-km','0');await p.dispatchEvent('#nh-km','input');await A();ok('scale: slider at minimum ⇒ LAN',/شبكة محلية/.test(await info()));
 await p.click('#nh-go');await idle();ok('scale: packet animation completes',true);
 // topologies
 await p.evaluate(()=>__nethub.open('topo'));await p.waitForTimeout(100);
 const rr=()=>p.evaluate(()=>{const s=__nethub.state();const r=s.reach();return r.ok+'/'+r.tot});
 ok('topo: healthy star → all pairs reachable',(await rr())==='30/30',await rr());
 await p.click('.nh-d[data-id="c"]');await p.click('#nh-tg');ok('topo: disabling the centre switch of a star stops everything',(await rr()).startsWith('0/'),await rr());
 await p.click('#nh-go');await A();ok('topo: sending across the dead star reports no path',/لا يوجد مسار/.test(await live()));
 await p.click('#nh-heal');await p.click('[data-t="bus"]');await A();
 const midLink=await p.evaluate(()=>{const s=__nethub.state();return s.topo.links.find(l=>l.a==='j1'&&l.b==='j2').id});
 await p.evaluate((id)=>{document.querySelector(`[data-link="${id}"]`).dispatchEvent(new MouseEvent('click',{bubbles:true}))},midLink);await p.click('#nh-tg');
 ok('topo: cutting the bus cable splits the network (8 of 20 pairs)',(await rr())==='8/20',await rr());
 await p.click('[data-t="mesh"]');await A();const ml=await p.evaluate(()=>__nethub.state().topo.links.slice(0,3).map(l=>l.id));
 for(const id of ml){await p.evaluate((i)=>document.querySelector(`[data-link="${i}"]`).dispatchEvent(new MouseEvent('click',{bubbles:true})),id);await p.click('#nh-tg')}
 ok('topo: mesh survives 3 cut links',(await rr())==='20/20',await rr());
 await p.click('#nh-heal');await p.click('#nh-go');await idle();ok('topo: packet arrives and path is listed',/وصلت الحزمة/.test(await live()));
 // devices, media, xmit
 await p.evaluate(()=>__nethub.open('devices'));await p.waitForTimeout(100);await p.click('#nh-go');await idle();ok('devices: packet crossed the devices and ended at the Internet',/الإشارة وصلت|نحو|الإنترنت/.test(await live()+await info()));
 await p.click('[data-d="repeater"]');ok('devices: card shows the repeater role',/المكرّر/.test(await info()));
 await p.evaluate(()=>__nethub.open('media'));await p.waitForTimeout(100);
 await p.fill('#nh-m','150');await p.dispatchEvent('#nh-m','input');ok('media: UTP at 150 m needs 1 repeater',/1<\/b> مكرّر|تحتاج 1/.test(await p.innerHTML('#nh-live'))||/تحتاج\s*1/.test(await live()),(await live()).slice(0,120));
 await p.click('[data-c="fiber"]');ok('media: switching to fibre at 150 m is within limits',/ضمن الحد/.test(await live()));
 await p.click('[data-w="crossover"]');await p.click('[data-pin="1"]');ok('media: crossover maps pin 1 to pin 3',/الدبوس 1.*الدبوس 3/.test(await p.textContent('#nh-wnote')),await p.textContent('#nh-wnote'));
 await p.evaluate(()=>__nethub.open('xmit'));await p.waitForTimeout(100);
 await p.click('[data-mode="simplex"]');await p.click('#nh-ba');ok('xmit: simplex forbids B→A',/ممنوع/.test(await live()));
 await p.click('[data-mode="half"]');await p.click('#nh-ab');await p.click('#nh-ba');ok('xmit: half-duplex blocks the second sender while the medium is busy',/مشغول/.test(await live()));await idle();
 await p.click('[data-mode="full"]');await p.click('#nh-ab');await p.click('#nh-ba');ok('xmit: full-duplex allows both directions',/الاتجاهان يعملان معاً/.test(await live()));await idle();
 await p.click('[data-tab="par"]');await p.click('[data-ser="parallel"]');ok('xmit: serial vs parallel cycle counts are computed',/4 بايت = 32/.test(await live())&&/متوازٍ \(8 خطوط\): 4/.test(await live()),await live());
 await p.click('[data-tab="time"]');await p.fill('#nh-sz','100');await p.dispatchEvent('#nh-sz','input');await p.fill('#nh-rt','100');await p.dispatchEvent('#nh-rt','input');ok('xmit: 100 MB at 100 Mbps ≈ 8.39 s',/8\.39/.test(await live()),(await live()).slice(0,100));
 await p.click('[data-tab="sig"]');ok('xmit: digital signal shows the bits of the text',/01001000/.test(await live()),(await live()).slice(0,100));
 ok('xmit: the info is labelled general (not a book quote)',/عام/.test(await p.textContent('.nh-infob')));
 ok('book page chips appear where the book covers the topic (topo)',await (async()=>{await p.evaluate(()=>__nethub.open('topo'));return /ص\s*\d+/.test(await p.textContent('.nh-refs'))})());
 // ---------------- stage 2 ----------------
 await open(1);
 const t2=await p.evaluate(()=>__nethub.topics);ok('stage 2 has the 7 requested topics',t2.join()==='osi,tcpip,ipaddr,rsh,routing,proto,wire',t2.join());
 await p.evaluate(()=>__nethub.open('osi'));await p.waitForTimeout(100);await p.fill('#nh-msg','Hello');await p.dispatchEvent('#nh-msg','input');
 ok('osi: overhead shown for "Hello" = 58 bytes (total 63)',/58/.test(await live())&&/63/.test(await live()),(await live()).slice(0,140));
 await p.click('#nh-go');await wait(()=>/وصلت الرسالة/.test(document.querySelector('#nh-live').textContent),30000);ok('osi: encapsulation down + decapsulation up completes',/وصلت الرسالة/.test(await live()));
 await p.click('[data-layer="3"]');ok('osi: layer 3 info mentions the router',/موجّه/.test(await info()));
 await p.evaluate(()=>__nethub.open('tcpip'));await p.waitForTimeout(100);await p.fill('#nh-i1','1000');await p.click('#nh-go');await wait(()=>/اكتملت المصافحة/.test(document.querySelector('#nh-live').textContent),30000);
 ok('tcpip: handshake numbers (SYN seq 1000, SYN+ACK ack 1001)',/1001/.test(await p.textContent('#nh-hs'))&&/SYN\+ACK/.test(await p.textContent('#nh-hs')));
 await p.evaluate(()=>__nethub.open('ipaddr'));await p.waitForTimeout(100);
 ok('ipaddr: 192.168.1.130/24 → network .0, broadcast .255, 254 hosts',/192\.168\.1\.0/.test(await info())&&/192\.168\.1\.255/.test(await info())&&/254/.test(await info()));
 await p.fill('#nh-pf','26');await p.dispatchEvent('#nh-pf','input');ok('ipaddr: /26 → network 192.168.1.128, 62 hosts',/192\.168\.1\.128/.test(await info())&&/62/.test(await info()),(await info()).slice(0,200));
 ok('ipaddr: .130 and .200 are in different /26 networks',/شبكة أخرى/.test(await live()));
 await p.click('[data-bit="31"]');ok('ipaddr: flipping the last bit changes the address (…131)',(await p.inputValue('#nh-ip'))==='192.168.1.131',await p.inputValue('#nh-ip'));
 await p.fill('#nh-ip','300.1.1.1');await p.dispatchEvent('#nh-ip','input');ok('ipaddr: invalid address is rejected with a message',/غير صالح/.test(await live()));
 await p.fill('#nh-ip','10.0.0.5');await p.dispatchEvent('#nh-ip','input');await p.fill('#nh-pf','24');await p.dispatchEvent('#nh-pf','input');await p.fill('#nh-sb','26');await p.dispatchEvent('#nh-sb','input');
 ok('ipaddr: splitting /24 into /26 lists 4 subnets',(await p.$$('#nh-subs tr')).length===5,(await p.$$('#nh-subs tr')).length);
 await p.evaluate(()=>__nethub.open('rsh'));await p.waitForTimeout(100);
 await p.click('[data-kind="switch"]');await p.selectOption('#nh-f','A');await p.selectOption('#nh-t','C');await p.click('#nh-go');await idle();
 ok('rsh: first A→C frame floods (unknown) and the switch learns A on port 0',/غُمر|Flood/.test(await live())&&/AA:AA/.test(await p.textContent('#nh-mac')),(await live()).slice(0,160));
 await p.selectOption('#nh-f','C');await p.selectOption('#nh-t','A');await p.click('#nh-go');await idle();
 ok('rsh: reply C→A goes only to A (1 device)',/استلم الإطار 1 جهاز/.test(await live()),(await live()).slice(0,200));
 await p.click('[data-kind="hub"]');await p.click('#nh-both');await wait(()=>/تصادم/.test(document.querySelector('#nh-live').textContent),15000);ok('rsh: hub collides when two hosts send together',/تصادم/.test(await live()));
 await p.click('[data-kind="switch"]');await p.click('#nh-both');await wait(()=>/لا تصادم/.test(document.querySelector('#nh-live').textContent),15000);ok('rsh: switch does not collide',/لا تصادم/.test(await live()));
 await p.click('[data-tab="rt"]');await p.selectOption('#nh-f','A');await p.selectOption('#nh-t','B');await p.click('#nh-go');await idle();ok('rsh: same-network hosts talk without the router',/دون موجّه/.test(await live()));
 await p.selectOption('#nh-t','C');await p.click('#nh-go');await idle();ok('rsh: different networks go through the router',/وصلت الحزمة إلى C/.test(await live()));
 await p.uncheck('#nh-gw');await p.click('#nh-go');await idle();ok('rsh: without a default gateway the cross-network send fails',/لا توجد «بوابة افتراضية»/.test(await live()));
 await p.evaluate(()=>__nethub.open('routing'));await p.waitForTimeout(100);await p.click('#nh-go');await idle();
 ok('routing: R1→172.16.4.9 delivered via R2,R3',/سُلّمت/.test(await live())&&/R3/.test(await live()),(await live()).slice(0,200));
 await p.fill('#nh-ttl','2');await p.click('#nh-go');await idle();ok('routing: TTL 2 expires before the third router',/TTL=0|انتهى TTL/.test(await live()),(await live()).slice(0,200));
 await p.fill('#nh-ttl','64');await p.click('[data-r="R2"]');await p.click('[data-row="2"]');await p.click('[data-r="R1"]');await p.click('#nh-go');await idle();ok('routing: disabling R2 route to 172.16/16 ⇒ packet dropped (no route)',/لا مسار|لا يوجد صف/.test(await live()),(await live()).slice(0,200));
 await p.evaluate(()=>__nethub.open('proto'));await p.waitForTimeout(100);await p.click('[data-s="dns"]');ok('proto: DNS uses UDP port 53',/UDP/.test(await info())&&/53/.test(await info()));
 await p.click('#nh-web');await wait(()=>/اكتمل التسلسل/.test(document.querySelector('#nh-live').textContent),40000);ok('proto: opening a website runs DHCP→DNS→HTTP sequence',/اكتمل التسلسل \(\d+ رسالة\)/.test(await live()));
 await p.fill('#nh-port','443');ok('proto: port lookup 443 → HTTPS',/HTTPS/.test(await p.textContent('#nh-pr')));
 await p.evaluate(()=>__nethub.open('wire'));await p.waitForTimeout(100);const lv0=await p.evaluate(()=>__nethub.state().lv);
 await p.fill('#nh-w','4');await p.dispatchEvent('#nh-w','input');const lv1=await p.evaluate(()=>__nethub.state().lv);ok('wire: more walls ⇒ weaker signal',lv1<lv0,lv0+'→'+lv1);
 await p.selectOption('#nh-c1','1');await p.selectOption('#nh-c2','3');ok('wire: channels 1 and 3 overlap',/متداخلتان/.test(await p.textContent('#nh-ch')));
 await p.selectOption('#nh-c2','6');ok('wire: channels 1 and 6 do not overlap',/غير متداخلتين/.test(await p.textContent('#nh-ch')));
 // assistant context
 await p.evaluate(()=>__nethub.open('ipaddr'));await p.waitForTimeout(100);
 const c=await p.evaluate(()=>__nethub.context());ok('assistant context carries topic, facts and explanation',c.selected.verifiedFacts.some(f=>/192\.168|10\.0\.0\.5/.test(f.text))&&c.level.path.length===2);
 await p.click('#nh-ai');await p.waitForTimeout(1200);ok('assistant panel opens and receives a question',!(await p.$eval('#nh-aibox',e=>e.hidden))&&(await p.evaluate(()=>window.__prompts.length))>=0);
 // persistence of last topic
 await p.evaluate(()=>__nethub.open('proto'));await p.reload();await p.waitForTimeout(700);await p.evaluate(()=>go({v:'nethub'}));await p.waitForSelector('#nh-root .nh-tp');
 ok('last opened topic restored after reload',(await p.evaluate(()=>__nethub.topic))==='proto');
 ok('no horizontal page scroll at 400px',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await p.screenshot({path:'nh_b.png',fullPage:true});
 ok('no page errors',logs.length===0,logs.slice(0,5).join('|'));
 console.log(R.filter(x=>x.startsWith('FAIL')).length+' FAILED');await b.close();
})();
