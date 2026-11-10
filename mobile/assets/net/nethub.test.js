const L=require('./nethub_logic.js');let n=0,f=0;const ok=(name,c,x)=>{n++;if(!c){f++;console.log('FAIL',name,x===undefined?'':JSON.stringify(x))}};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// IPv4
let s=L.subnet('192.168.10.77',24);ok('/24 net',s.net==='192.168.10.0'&&s.broadcast==='192.168.10.255'&&s.first==='192.168.10.1'&&s.last==='192.168.10.254'&&s.hosts===254&&s.mask==='255.255.255.0',s);
s=L.subnet('172.16.5.130',26);ok('/26',s.net==='172.16.5.128'&&s.broadcast==='172.16.5.191'&&s.hosts===62&&s.mask==='255.255.255.192',s);
s=L.subnet('10.1.2.3',8);ok('/8',s.net==='10.0.0.0'&&s.hosts===16777214&&s.broadcast==='10.255.255.255');
ok('/30',L.subnet('10.0.0.5',30).hosts===2);ok('/31',L.subnet('10.0.0.4',31).hosts===2);ok('/32',L.subnet('10.0.0.4',32).hosts===1);ok('/0',L.subnet('1.2.3.4',0).net==='0.0.0.0');
ok('invalid ip',L.subnet('256.1.1.1',24)===null&&L.subnet('1.2.3',24)===null&&L.subnet('a.b.c.d',8)===null);ok('invalid prefix',L.subnet('1.1.1.1',33)===null&&L.subnet('1.1.1.1',-1)===null);
ok('isNet/isBroadcast flags',L.subnet('192.168.1.0',24).isNet&&L.subnet('192.168.1.255',24).isBroadcast&&!L.subnet('192.168.1.5',24).isNet);
ok('bits split',L.subnet('192.168.1.5',24).netBits.length===24&&L.subnet('192.168.1.5',24).hostBits==='00000101');
ok('classes',L.ipClass('10.0.0.1')==='A'&&L.ipClass('172.16.0.1')==='B'&&L.ipClass('192.168.0.1')==='C'&&L.ipClass('224.0.0.1')==='D'&&L.ipClass('250.1.1.1')==='E');
ok('kinds',L.ipKind('10.2.3.4')==='private'&&L.ipKind('172.20.0.1')==='private'&&L.ipKind('172.32.0.1')==='public'&&L.ipKind('192.168.1.1')==='private'&&L.ipKind('8.8.8.8')==='public'&&L.ipKind('127.0.0.1')==='loopback'&&L.ipKind('169.254.1.1')==='linklocal');
ok('same network',L.sameNetwork('192.168.1.10','192.168.1.200',24)===true&&L.sameNetwork('192.168.1.10','192.168.2.10',24)===false&&L.sameNetwork('192.168.0.10','192.168.1.10',23)===true&&L.sameNetwork('192.168.1.10','192.168.2.10',23)===false);
ok('mask→prefix',L.maskToPrefix('255.255.255.0')===24&&L.maskToPrefix('255.255.255.192')===26&&L.maskToPrefix('255.0.255.0')===null&&L.maskToPrefix('255.255.255.255')===32&&L.maskToPrefix('0.0.0.0')===0);
// routing
const T=[{dst:'0.0.0.0',prefix:0,via:'R2',iface:'e1'},{dst:'10.0.0.0',prefix:8,via:'R3',iface:'e2'},{dst:'10.1.0.0',prefix:16,via:'R2',iface:'e1'},{dst:'192.168.1.0',prefix:24,via:null,iface:'e0'}];
ok('lpm picks most specific',L.lookup(T,'10.1.2.3').idx===2&&L.lookup(T,'10.9.9.9').idx===1&&L.lookup(T,'8.8.8.8').idx===0&&L.lookup(T,'192.168.1.9').idx===3);
ok('lpm candidates listed',eq(L.lookup(T,'10.1.2.3').candidates,[2,1,0]),L.lookup(T,'10.1.2.3'));
T[0].on=false;ok('disabled row ignored',L.lookup(T,'8.8.8.8').row===null);T[0].on=true;
const RT={R1:{table:[{dst:'192.168.1.0',prefix:24,via:null},{dst:'0.0.0.0',prefix:0,via:'R2'}]},R2:{table:[{dst:'10.0.0.0',prefix:8,via:'R3'},{dst:'192.168.1.0',prefix:24,via:'R1'}]},R3:{table:[{dst:'10.0.0.0',prefix:8,via:null}]}};
let r=L.routePacket(RT,'R1','10.5.5.5',64);ok('route R1→R2→R3 delivered, TTL drops by 1/hop',r.ok&&r.hops.length===3&&r.hops[0].ttl===64&&r.hops[1].ttl===63&&r.hops[2].ttl===62,r);
r=L.routePacket(RT,'R1','10.5.5.5',1);ok('TTL expiry drops the packet',!r.ok&&r.why==='ttl',r);
r=L.routePacket(RT,'R3','8.8.8.8',64);ok('no route',!r.ok&&r.why==='noroute',r);
const LOOP={A:{table:[{dst:'0.0.0.0',prefix:0,via:'B'}]},B:{table:[{dst:'0.0.0.0',prefix:0,via:'A'}]}};r=L.routePacket(LOOP,'A','9.9.9.9',64);ok('routing loop detected (before TTL runs out)',!r.ok&&(r.why==='loop'||r.why==='ttl'),r.why);
// switch / hub
let sw=L.makeSwitch('switch',4);const A='AA',B='BB',C='CC',BC='FF:FF:FF:FF:FF:FF';
let o=L.forward(sw,0,A,B);ok('unknown dest floods, learns source',eq(o.out,[1,2,3])&&o.flood&&o.learned.mac===A&&sw.table[A]===0&&o.reason==='unknown',o);
o=L.forward(sw,1,B,A);ok('reply goes only to learned port',eq(o.out,[0])&&!o.flood&&o.reason==='known',o);
o=L.forward(sw,0,A,B);ok('now A→B is unicast to port 1 only',eq(o.out,[1])&&!o.flood&&o.learned===null,o);
o=L.forward(sw,2,C,BC);ok('broadcast always floods',eq(o.out,[0,1,3])&&o.reason==='broadcast');
sw.table[C]=0;o=L.forward(sw,0,A,C);ok('same-port dest is filtered',o.out.length===0&&o.reason==='filtered');
o=L.forward(sw,3,A,B);ok('host moved ports → table updated',o.learned&&o.learned.moved&&sw.table[A]===3,o);
const hub=L.makeSwitch('hub',4);o=L.forward(hub,0,A,B);ok('hub floods everything, learns nothing',eq(o.out,[1,2,3])&&Object.keys(hub.table).length===0);
o=L.forward(hub,0,A,B);ok('hub still floods the second time',eq(o.out,[1,2,3]));
// topologies
for(const k of ['bus','star','ring','mesh','tree']){const t=L.topology(k);const R=L.reach(t,{},{});ok(k+': healthy → all ordered pairs reachable',R.ok===R.tot&&R.tot>0,R);
 const ids=new Set(t.nodes.map(x=>x.id));ok(k+': links reference real nodes',t.links.every(l=>ids.has(l.a)&&ids.has(l.b)));}
ok('link counts: star 6, ring 6, mesh 10, tree 8',L.cableCount(L.topology('star'))===6&&L.cableCount(L.topology('ring'))===6&&L.cableCount(L.topology('mesh'))===10&&L.cableCount(L.topology('tree'))===8);
let t=L.topology('star');let R=L.reach(t,{p0:1},{});ok('star: one PC down → others still talk (5 ends → 20 pairs)',R.ok===20&&R.ends===5,R);
R=L.reach(t,{c:1},{});ok('star: centre switch down → nobody can talk',R.ok===0,R);
t=L.topology('bus');const mid=t.links.find(l=>l.a==='j1'&&l.b==='j2').id;R=L.reach(t,{},{[mid]:1});ok('bus: cut in the middle splits network (2|3 → 2·1·... pairs=2+6=8 of 20)',R.ok===8,R);
t=L.topology('ring');R=L.reach(t,{},{[t.links[0].id]:1});ok('ring: one cut (bidirectional) still fully connected',R.ok===R.tot,R);
R=L.reach(t,{},{[t.links[0].id]:1,[t.links[3].id]:1});ok('ring: two cuts split it',R.ok<R.tot,R);
t=L.topology('mesh');R=L.reach(t,{},{[t.links[0].id]:1,[t.links[1].id]:1,[t.links[2].id]:1});ok('mesh survives 3 cut links',R.ok===R.tot,R);
t=L.topology('tree');R=L.reach(t,{s1:1},{});ok('tree: switch 2 down isolates its 3 PCs, only the other 3 can talk',R.ok===6,R);
ok('path for PC→PC through tree root',eq(L.path(L.topology('tree'),'p0','p5').join(),'p0,s1,r,s2,p5'));
ok('path to a downed node is null',L.path(L.topology('star'),'p0','p1',{p1:1})===null);
// bits / noise / parity
ok('text↔bits roundtrip ascii',L.bitsText(L.textBits('Hi!'))==='Hi!'&&L.textBits('A')==='01000001');
ok('text↔bits roundtrip arabic',L.bitsText(L.textBits('سلام'))==='سلام');
const bits=L.textBits('Hello');let nz=L.noise(bits,0,1);ok('p=0 flips nothing',nz.bits===bits&&nz.flipped.length===0);
nz=L.noise(bits,1,1);ok('p=1 flips everything',nz.flipped.length===bits.length&&nz.bits.split('').every((b,i)=>b!==bits[i]));
ok('noise deterministic per seed',L.noise(bits,.1,7).bits===L.noise(bits,.1,7).bits&&L.noise(bits,.1,7).bits!==L.noise(bits,.1,8).bits);
const pb=L.addParity(bits);ok('parity adds 1 bit per byte, all even',pb.length===bits.length/8*9&&L.checkParity(pb).length===0);
ok('strip parity restores',L.stripParity(pb)===bits);
let fl=pb.split('');fl[3]=fl[3]==='1'?'0':'1';ok('single flip detected in byte 0',eq(L.checkParity(fl.join('')),[0]));
fl=pb.split('');fl[3]=fl[3]==='1'?'0':'1';fl[5]=fl[5]==='1'?'0':'1';ok('two flips in one byte are NOT detected (parity limitation)',L.checkParity(fl.join('')).length===0);
// transfer
ok('100 MB over 100 Mbps = 8.389 s',Math.abs(L.transferSeconds(100,'MB',100,'Mbps')-8.388608)<1e-6);
ok('1 GB over 1 Gbps ≈ 8.59 s',Math.abs(L.transferSeconds(1,'GB',1,'Gbps')-8.589934592)<1e-6);
ok('efficiency scales time',Math.abs(L.transferSeconds(1,'MB',8,'Mbps',.5)-2*L.transferSeconds(1,'MB',8,'Mbps'))<1e-9);
ok('invalid → null',L.transferSeconds(0,'MB',1,'Mbps')===null&&L.transferSeconds(1,'XB',1,'Mbps')===null);
ok('serial vs parallel',L.serialParallel(10,'serial')===80&&L.serialParallel(10,'parallel',8)===10&&L.serialParallel(10,'parallel',4)===20);
ok('fmtSeconds',/ثانية/.test(L.fmtSeconds(5))&&/ملّي/.test(L.fmtSeconds(.002))&&/دقيقة/.test(L.fmtSeconds(125))&&/ساعة/.test(L.fmtSeconds(4000)));
// cables
ok('UTP 80 m ok / 150 m needs 1 repeater',L.cableVerdict('utp',80).ok&&L.cableVerdict('utp',150).repeaters===1&&L.cableVerdict('utp',250).repeaters===2);
ok('fibre reaches further than UTP',L.cableVerdict('fiber',1500).ok&&!L.cableVerdict('utp',1500).ok);
ok('crossover pin map',L.cablePin('crossover',1)===3&&L.cablePin('crossover',2)===6&&L.cablePin('crossover',3)===1&&L.cablePin('crossover',4)===4&&L.cablePin('straight',2)===2);
ok('T568B has 8 wires',L.T568B.length===8);
// OSI
const E=L.encapsulate('Hello');ok('encapsulation: 5 data + TCP20 + IP20 + Eth18 = 63',E.data===5&&E.total===63&&E.overhead===58&&E.bits===504,E);
ok('sizes grow only at layers 4,3,2',E.steps.map(s=>s.bytes).join()==='5,5,5,25,45,63,63');
ok('7 layers numbered 7..1',L.OSI.map(x=>x.n).join()==='7,6,5,4,3,2,1');
// TCP
const H=L.handshake(1000,5000,100);ok('3-way handshake numbers',H[0].flags==='SYN'&&H[0].seq===1000&&H[1].ack===1001&&H[1].seq===5000&&H[2].ack===5001&&H[2].seq===1001);
ok('data ack = isn+1+len',H[4].ack===1101&&H.length===5);
ok('services table: ports',L.SERVICES.http.port===80&&L.SERVICES.https.port===443&&L.SERVICES.dns.port===53&&L.SERVICES.dns.tp==='UDP'&&L.SERVICES.ssh.port===22&&L.SERVICES.smtp.port===25&&L.SERVICES.ftp.port===21);
// wifi
ok('wifi falls with distance and walls',L.wifiLevel(2,0)>L.wifiLevel(20,0)&&L.wifiLevel(10,0)>L.wifiLevel(10,3));
ok('quality bands',L.wifiQuality(-50)==='ممتازة'&&L.wifiQuality(-90)==='لا اتصال'&&L.wifiRate(-90)===0);
ok('channels 1/6/11 do not overlap, 1/3 do',!L.channelOverlap(1,6)&&!L.channelOverlap(6,11)&&L.channelOverlap(1,3)&&L.channelOverlap(6,6));
console.log(f?f+' FAILED of '+n:'ALL PASS ('+n+' checks)');process.exit(f?1:0);
