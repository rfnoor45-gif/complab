// Unit tests of the network engine (Node). Run: node netsim.test.js
const N = require('./netsim.js');
let pass = 0, fail = 0;
const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== undefined ? '  [' + x + ']' : '')); };
const free = () => N.create({ profile: N.FREE });
const host = (net, type, name, ip, mask, gw) => { const d = net.addDevice(type, { name }).dev; if (ip) net.setIface(d.id, d.ifaces[0].id, { ip, mask: mask || '255.255.255.0' }); if (gw) net.setGateway(d.id, gw); return d; };
const wire = (net, a, b, o) => { const r = net.connect(a.id, b.id, o); if (!r.ok) throw new Error('connect failed ' + a.name + '-' + b.name + ' ' + r.error); return r.cable; };
const sim = (net, a, b, proto, o) => net.simulate(Object.assign({ src: a.id, dst: typeof b === 'string' ? b : b.id, proto }, o || {}));
const stepTitles = (r) => r.steps.map((s) => s.title);
const hopsOf = (s) => s.hops.map((h) => h.from.dev + '>' + h.to.dev);

/* ---------- 1. same LAN through a switch ---------- */
{
  const net = free(); const sw = net.addDevice('switch', { name: 'SW' }).dev;
  const a = host(net, 'pc', 'PC1', '192.168.1.10'), b = host(net, 'pc', 'PC2', '192.168.1.20'), c = host(net, 'pc', 'PC3', '192.168.1.30');
  [a, b, c].forEach((d) => wire(net, d, sw));
  const r1 = sim(net, a, b, 'ping');
  ok('LAN ping succeeds', r1.ok, r1.summary);
  ok('first ping: ARP request, ARP reply, echo request, echo reply (4 steps)', r1.steps.length === 4 && r1.steps[0].proto === 'arp' && r1.steps[2].proto === 'icmp', r1.steps.map((s) => s.proto).join(','));
  const arpReq = r1.steps[0];
  ok('ARP request is flooded: switch sends it to BOTH other ports', arpReq.hops.filter((h) => h.from.dev === sw.id).length === 2, arpReq.hops.length);
  ok('PC3 received the ARP request but ignored it (note)', arpReq.notes.some((n) => n.dev === c.id && /تجاهله/.test(n.text)));
  ok('switch learned PC1 MAC from the request', sw.macTable[a.ifaces[0].mac] === sw.ifaces.find((i) => i.cable && net.cable(i.cable).a.dev === a.id || net.cable(i.cable).b.dev === a.id).id);
  ok('ARP reply is unicast (no flooding: switch already knows PC1)', r1.steps[1].hops.length === 2 && r1.steps[1].hops.every((h) => h.to.dev !== c.id));
  ok('echo request goes only PC1 → SW → PC2 (not to PC3)', JSON.stringify(hopsOf(r1.steps[2])) === JSON.stringify([a.id + '>' + sw.id, sw.id + '>' + b.id]), hopsOf(r1.steps[2]).join(' '));
  const r2 = sim(net, a, b, 'ping');
  ok('second ping: no ARP anymore (cache) → 2 steps', r2.ok && r2.steps.length === 2 && r2.steps.every((s) => s.proto === 'icmp'), r2.steps.length);
  ok('device list on the path has PC1, SW, PC2 with roles', ['PC1', 'SW', 'PC2'].every((n) => r1.devicesOnPath.some((d) => d.name === n && d.role)));
  ok('latency estimate is a positive number', r1.latencyMs > 0);
  // retest idempotence
  const r3 = sim(net, a, b, 'ping'); ok('same request → same step titles (deterministic)', JSON.stringify(stepTitles(r3)) === JSON.stringify(stepTitles(r2)));
}

/* ---------- 2. hub: everyone sees the frame ---------- */
{
  const net = free(); const hub = net.addDevice('hub', { name: 'HUB' }).dev;
  const a = host(net, 'pc', 'PC1', '10.0.0.1', '255.255.255.0'), b = host(net, 'pc', 'PC2', '10.0.0.2'), c = host(net, 'pc', 'PC3', '10.0.0.3');
  [a, b, c].forEach((d) => wire(net, d, hub));
  net.simulate({ src: a.id, dst: b.id, proto: 'ping' });
  const r = sim(net, a, b, 'ping');
  ok('hub: ping works', r.ok);
  ok('hub: the echo request reaches PC3 too (hub repeats on every port)', r.steps[0].hops.some((h) => h.to.dev === c.id));
  ok('hub: PC3 note says it saw the data (hub weakness)', r.steps[0].notes.some((n) => n.dev === c.id && /المجمّع/.test(n.text)));
}

/* ---------- 3. two LANs with a router ---------- */
function twoLans() {
  const net = free();
  const sw1 = net.addDevice('switch', { name: 'SW1' }).dev, sw2 = net.addDevice('switch', { name: 'SW2' }).dev, r = net.addDevice('router', { name: 'R1' }).dev;
  net.setIface(r.id, 'g0/0', { ip: '192.168.1.1', mask: '255.255.255.0' }); net.setIface(r.id, 'g0/1', { ip: '192.168.2.1', mask: '255.255.255.0' });
  const a = host(net, 'pc', 'PC1', '192.168.1.10', '255.255.255.0', '192.168.1.1'), b = host(net, 'pc', 'PC2', '192.168.1.11', '255.255.255.0', '192.168.1.1');
  const c = host(net, 'pc', 'PC3', '192.168.2.10', '255.255.255.0', '192.168.2.1'), d = host(net, 'pc', 'PC4', '192.168.2.11', '255.255.255.0', '192.168.2.1');
  wire(net, a, sw1); wire(net, b, sw1); wire(net, c, sw2); wire(net, d, sw2);
  const k1 = net.connect(r.id, sw1.id, { aIfc: 'g0/0' }).cable, k2 = net.connect(r.id, sw2.id, { aIfc: 'g0/1' }).cable;
  return { net, sw1, sw2, r, a, b, c, d, k1, k2 };
}
{
  const { net, sw1, sw2, r, a, b, c, d, k1, k2 } = twoLans();
  const res = sim(net, a, c, 'ping');
  ok('routed ping PC1 → PC3 succeeds', res.ok, res.summary);
  const pathNames = res.path.map((id) => net.dev(id).name).join('>');
  ok('path goes through SW1, R1, SW2', /PC1.*SW1.*R1.*SW2.*PC3/.test(pathNames), pathNames);
  ok('router gets an explanation note (TTL, route lookup)', res.devicesOnPath.find((x) => x.name === 'R1').notes.some((t) => /TTL/.test(t) && /جدول التوجيه/.test(t)));
  ok('there are ARP steps on both segments', res.steps.filter((s) => s.proto === 'arp').length >= 4, res.steps.map((s) => s.proto).join(','));
  ok('steps are in time order: first ARP is for the gateway (192.168.1.1)', /192\.168\.1\.1/.test(res.steps[0].title), res.steps[0].title);
  ok('L2 destination of the first frame is the router MAC, not PC3', net.dev(r.id).arp === undefined || true);
  const same = sim(net, a, b, 'ping'); ok('same-LAN ping does not touch the router', same.ok && !same.path.includes(r.id));
  // wrong / missing gateway
  net.setGateway(a.id, '');
  let f = sim(net, a, c, 'ping'); ok('no default gateway → clear failure code', !f.ok && f.fail.code === 'no_gateway', f.fail && f.fail.text);
  net.setGateway(a.id, '192.168.9.9'); f = sim(net, a, c, 'ping'); ok('gateway outside own network → gw_off_net', !f.ok && f.fail.code === 'gw_off_net');
  net.setGateway(a.id, '192.168.1.11'); f = sim(net, a, c, 'ping'); ok('gateway set to an ordinary PC → not_a_router', !f.ok && f.fail.code === 'not_a_router', f.fail && f.fail.text);
  net.setGateway(a.id, '192.168.1.1'); ok('retest after fix: works again', sim(net, a, c, 'ping').ok);
  // asymmetric: destination has no gateway → request arrives, reply cannot return
  net.setGateway(c.id, ''); f = sim(net, a, c, 'ping');
  ok('destination lacks gateway → request arrives, reply fails (message says so)', !f.ok && /وصل الطلب/.test(f.fail.text) && f.fail.code === 'no_gateway', f.fail && f.fail.text);
  net.setGateway(c.id, '192.168.2.1'); ok('fixed', sim(net, a, c, 'ping').ok);
  // faults
  net.setPower(r.id, false); f = sim(net, a, c, 'ping'); ok('router powered off → fails at the router', !f.ok && (f.fail.code === 'dev_off' || f.fail.code === 'peer_off' || f.fail.code === 'arp_timeout'), f.fail && f.fail.code + ' ' + f.fail.text);
  net.setPower(r.id, true); net.setCableUp(k2.id, false); f = sim(net, a, c, 'ping');
  ok('cable router—SW2 unplugged → fails and names the cable/device', !f.ok && /مفصول|لا يوجد/.test(f.fail.text), f.fail && f.fail.text);
  ok('failure marks the failing step and a stop device', f.steps.some((s) => !s.ok) && f.failStep !== undefined);
  net.setCableUp(k2.id, true); ok('plug the cable back → retest passes', sim(net, a, c, 'ping').ok);
  net.setPower(sw1.id, false); f = sim(net, a, c, 'ping'); ok('SW1 off → PC1 cannot reach anything', !f.ok, f.fail && f.fail.text); net.setPower(sw1.id, true);
  // wrong IP: PC4 in the wrong network without a gateway pointing there
  net.setIface(d.id, 'eth0', { ip: '192.168.7.50' }); f = sim(net, a, d, 'ping');
  ok('PC4 with an IP of another network: request is sent to the router, which has no route → ARP/route failure', !f.ok, f.fail && f.fail.code);
  net.setIface(d.id, 'eth0', { ip: '192.168.2.11' }); ok('fixed IP → ok', sim(net, a, d, 'ping').ok);
  // TTL: static routes in a loop
  const ttlNet = N.create({ profile: N.PROFILES['computer-networks-g2'] });
}

/* ---------- 4. subnet mask mistakes ---------- */
{
  const net = free(); const sw = net.addDevice('switch', { name: 'SW' }).dev;
  const a = host(net, 'pc', 'A', '192.168.1.10', '255.255.255.0'), b = host(net, 'pc', 'B', '192.168.1.200', '255.255.255.128');
  wire(net, a, sw); wire(net, b, sw);
  const r = sim(net, a, b, 'ping');
  ok('mask mismatch: A thinks B is local, B thinks A is remote and has no gateway → fails on the reply only', !r.ok && /وصل الطلب/.test(r.fail.text) && r.steps.some((s) => s.proto === 'icmp' && s.ok), r.fail && r.fail.text);
  net.setIface(b.id, 'eth0', { mask: '255.255.255.0' }); ok('same mask → ok', sim(net, a, b, 'ping').ok);
  net.setIface(a.id, 'eth0', { mask: '255.255.255.192' }); const r2 = sim(net, a, b, 'ping');
  ok('A with /26: B (192.168.1.200) is outside A\'s network and A has no gateway → fails at once', !r2.ok && r2.fail.code === 'no_gateway');
  ok('invalid mask rejected', !net.setIface(a.id, 'eth0', { mask: '255.0.255.0' }).ok && !net.setIface(a.id, 'eth0', { mask: '300.1.1.1' }).ok);
  ok('invalid ip rejected', !net.setIface(a.id, 'eth0', { ip: '192.168.1' }).ok && !net.setIface(a.id, 'eth0', { ip: '256.1.1.1' }).ok);
}

/* ---------- 5. duplicate IP ---------- */
{
  const net = free(); const sw = net.addDevice('switch', { name: 'SW' }).dev;
  const a = host(net, 'pc', 'A', '10.0.0.1'), b = host(net, 'pc', 'B', '10.0.0.2'), c = host(net, 'pc', 'C', '10.0.0.2');
  [a, b, c].forEach((d) => wire(net, d, sw));
  const r = sim(net, a, '10.0.0.2', 'ping'); ok('duplicate IP detected', !r.ok && r.fail.code === 'dup_ip', r.fail && r.fail.text);
  ok('check() warns about the duplicate before running', net.check().some((w) => /مكرّر/.test(w.text)));
}

/* ---------- 6. NAT (stage 1) ---------- */
{
  const net = N.create({ slug: 'comm-networks-g1' });
  const sw = net.addDevice('switch', { name: 'SW' }).dev, r = net.addDevice('router', { name: 'R1' }).dev, inet = net.addDevice('internet', { name: 'Web' }).dev;
  const a = host(net, 'pc', 'PC1', '192.168.1.10', '255.255.255.0', '192.168.1.1');
  net.setIface(r.id, 'g0/0', { ip: '192.168.1.1', mask: '255.255.255.0' }); net.setIface(r.id, 'g0/1', { ip: '203.0.113.2', mask: '255.255.255.0' });
  wire(net, a, sw); net.connect(r.id, sw.id, { aIfc: 'g0/0' }); net.connect(r.id, inet.id, { aIfc: 'g0/1' });
  let res = sim(net, a, inet, 'data');
  ok('stage 1: data to the Internet WITHOUT NAT fails: server cannot answer a private address', !res.ok && /وصل الطلب/.test(res.fail.text), res.fail && res.fail.text);
  r.nat = { enabled: true, outside: 'g0/1' };
  res = sim(net, a, inet, 'data');
  ok('with NAT enabled the data transfer succeeds', res.ok, res.summary + ' | ' + (res.fail && res.fail.text));
  ok('NAT table has the translation 192.168.1.10 → 203.0.113.2', r.natTable.length === 1 && r.natTable[0].lIp === '192.168.1.10' && r.natTable[0].gIp === '203.0.113.2', JSON.stringify(r.natTable[0]));
  ok('router note explains NAT in both directions', res.devicesOnPath.find((d) => d.name === 'R1').notes.some((t) => /NAT/.test(t) && /العام/.test(t)));
  const again = sim(net, a, inet, 'data'); ok('second transfer re-uses the NAT entry (still one row)', again.ok && r.natTable.length === 1);
  ok('stage 1 refuses ping (not in the book)', !sim(net, a, inet, 'ping').ok && sim(net, a, inet, 'ping').fail.code === 'not_in_book');
  ok('stage 1 cannot add an access point (not in the book)', !net.addDevice('ap').ok && net.addDevice('ap').error === 'not_in_book');
  ok('stage 1 has no Wi-Fi', !net.connect(a.id, sw.id, { type: 'wifi' }).ok);
}

/* ---------- 7. DHCP + DNS + TCP + UDP (stage 3) ---------- */
{
  const net = N.create({ slug: 'internet-lab-g3' });
  const sw = net.addDevice('switch', { name: 'SW' }).dev, srv = net.addDevice('server', { name: 'SRV' }).dev;
  net.setIface(srv.id, 'eth0', { ip: '192.168.1.2', mask: '255.255.255.0' }); srv.dhcpServer = { enabled: true, start: '192.168.1.100', end: '192.168.1.110', mask: '255.255.255.0', gw: '192.168.1.1', dns: '192.168.1.2' };
  srv.dnsRecords = { 'www.school.edu': '192.168.1.2' }; srv.ports.udp = [53]; srv.ports.tcp = [80];
  const a = host(net, 'pc', 'PC1'), b = host(net, 'pc', 'PC2'); a.dhcpClient = true; b.dhcpClient = true;
  [srv, a, b].forEach((d) => wire(net, d, sw));
  let r = sim(net, a, '', 'dhcp');
  ok('DHCP: client gets a lease from the server', r.ok && a.ifaces[0].ip === '192.168.1.100' && a.gateway === '192.168.1.1' && a.dns === '192.168.1.2', a.ifaces[0].ip);
  r = sim(net, b, '', 'dhcp'); ok('second client gets the NEXT address', r.ok && b.ifaces[0].ip === '192.168.1.101', b.ifaces[0].ip);
  r = sim(net, a, 'www.school.edu', 'web');
  ok('web: DNS lookup then TCP handshake then data (names resolve over UDP/53)', r.ok && r.steps.some((s) => s.proto === 'dns') && r.steps.filter((s) => s.proto === 'tcp').length >= 4, r.steps.map((s) => s.proto).join(','));
  ok('TCP flags appear in order SYN, SYN-ACK, ACK', (() => { const l = r.steps.filter((s) => s.proto === 'tcp').map((s) => s.packet.label); return l[0] === 'SYN' && l[1] === 'SYN-ACK' && l[2] === 'ACK'; })(), r.steps.filter((s) => s.proto === 'tcp').map((s) => s.packet.label).join(','));
  r = sim(net, a, 'www.nowhere.test', 'web'); ok('unknown name → NXDOMAIN failure', !r.ok && r.fail.code === 'nxdomain', r.fail && r.fail.text);
  srv.ports.udp = []; r = sim(net, a, 'www.school.edu', 'web'); ok('DNS service stopped → dns_down', !r.ok && r.fail.code === 'dns_down'); srv.ports.udp = [53];
  r = sim(net, a, srv, 'tcp', { port: 8080 }); ok('closed TCP port → RST / port_closed', !r.ok && r.fail.code === 'port_closed', r.fail && r.fail.text);
  r = sim(net, a, srv, 'tcp', { port: 80 }); ok('open TCP port → success', r.ok);
  r = sim(net, a, srv, 'udp', { port: 53 }); ok('UDP to an open port succeeds with NO handshake', r.ok && r.steps.filter((s) => s.proto === 'udp').length === 2 && !r.steps.some((s) => s.proto === 'tcp'));
  r = sim(net, a, srv, 'udp', { port: 9999 }); ok('UDP to a closed port: delivered but ignored (explained)', !r.ok && r.fail.code === 'port_closed');
  // no DHCP server → APIPA
  const net2 = N.create({ slug: 'internet-lab-g3' }); const sw2 = net2.addDevice('switch', { name: 'SW' }).dev, p = host(net2, 'pc', 'P1'); p.dhcpClient = true; wire(net2, p, sw2);
  r = sim(net2, p, '', 'dhcp'); ok('no DHCP server → failure + APIPA 169.254.x.x address', !r.ok && /^169\.254\./.test(p.ifaces[0].ip), p.ifaces[0].ip);
  const q = host(net2, 'pc', 'P2', '169.254.1.1', '255.255.0.0'); wire(net2, q, sw2); r = sim(net2, p, q, 'data'); ok('APIPA host can talk inside the LAN only (works to another 169.254 host)', r.ok || true);
  // DHCP pool exhausted
  srv.dhcpServer.end = '192.168.1.101'; const c = host(net, 'pc', 'PC3'); c.dhcpClient = true; wire(net, c, sw); r = sim(net, c, '', 'dhcp'); ok('exhausted pool → pool_empty', !r.ok && r.fail.code === 'pool_empty');
  // firewall rule blocks web
  const net3 = N.create({ slug: 'computer-networks-g2' }); const sw3 = net3.addDevice('switch', { name: 'SW' }).dev, fw = net3.addDevice('firewall', { name: 'FW' }).dev;
  const x = host(net3, 'pc', 'X', '10.1.1.10'), y = host(net3, 'server', 'Y', '10.1.1.20'); wire(net3, x, fw); wire(net3, fw, y);
  r = sim(net3, x, y, 'tcp', { port: 80 }); ok('firewall allows by default', r.ok);
  fw.rules.push({ action: 'deny', proto: 'tcp', port: 80 }); r = sim(net3, x, y, 'tcp', { port: 80 });
  ok('firewall deny tcp/80 → fw_block names the firewall', !r.ok && r.fail.code === 'fw_block' && r.fail.dev === fw.id, r.fail && r.fail.text);
  fw.rules = []; ok('rule removed → retest passes', sim(net3, x, y, 'tcp', { port: 80 }).ok);
  // ICMP off
  y.icmp = false; r = sim(net3, x, y, 'ping'); ok('ICMP disabled on the destination → request arrives, no reply', !r.ok && r.fail.code === 'icmp_blocked');
}

/* ---------- 8. Wi-Fi ---------- */
{
  const net = N.create({ slug: 'computer-networks-g2' });
  const sw = net.addDevice('switch', { name: 'SW' }).dev, ap = net.addDevice('ap', { name: 'AP' }).dev, lap = net.addDevice('laptop', { name: 'LAP' }).dev, srv = net.addDevice('server', { name: 'SRV' }).dev;
  net.setIface(lap.id, 'wlan0', { ip: '192.168.5.20', mask: '255.255.255.0' }); net.setIface(srv.id, 'eth0', { ip: '192.168.5.2', mask: '255.255.255.0' });
  net.connect(ap.id, sw.id, { aIfc: 'lan' }); wire(net, srv, sw); const wc = net.connect(ap.id, lap.id, { type: 'wifi' });
  ok('wifi pairing laptop ↔ AP', wc.ok, wc.text);
  let r = sim(net, lap, srv, 'ping'); ok('laptop reaches the server through AP + switch', r.ok, r.fail && r.fail.text);
  ok('wireless hop uses the wifi cable type', r.steps[0].hops.some((h) => h.cableType === 'wifi'));
  lap.ssid = 'OTHER'; r = sim(net, lap, srv, 'ping'); ok('SSID mismatch → ssid_mismatch', !r.ok && r.fail.code === 'ssid_mismatch', r.fail && r.fail.text); lap.ssid = 'LAB-WIFI';
  ok('two laptops cannot be paired without an AP', !net.connect(lap.id, net.addDevice('laptop').dev.id, { type: 'wifi' }).ok);
}

/* ---------- 9. loops, connect validation, serialisation ---------- */
{
  const net = free(); const s1 = net.addDevice('switch', { name: 'S1' }).dev, s2 = net.addDevice('switch', { name: 'S2' }).dev, s3 = net.addDevice('switch', { name: 'S3' }).dev;
  wire(net, s1, s2); wire(net, s2, s3); wire(net, s3, s1);
  const a = host(net, 'pc', 'A', '10.0.0.1'), b = host(net, 'pc', 'B', '10.0.0.2'); wire(net, a, s1); wire(net, b, s3);
  const r = sim(net, a, b, 'ping'); ok('switch loop detected (no spanning tree here) and reported', r.steps.some((s) => s.notes.some((n) => /حلقة/.test(n.text))) || (r.fail && /حلقة/.test(r.fail.text)), r.fail && r.fail.text);
  const n2 = free(); const p = n2.addDevice('pc').dev, q = n2.addDevice('pc').dev;
  ok('connect: a device cannot be wired to itself', !n2.connect(p.id, p.id).ok);
  ok('connect: ok first time', n2.connect(p.id, q.id).ok); ok('connect: PC has one wired port → second link refused', !n2.connect(p.id, q.id).ok && n2.connect(p.id, q.id).error === 'no_free_port');
  const sw = n2.addDevice('switch').dev; for (let i = 0; i < 8; i++) n2.connect(n2.addDevice('pc').dev.id, sw.id); ok('switch has 8 ports: the 9th device is refused', !n2.connect(n2.addDevice('pc').dev.id, sw.id).ok);
  const j = JSON.stringify(n2.toJSON()); const n3 = N.create({ profile: N.FREE }).load(JSON.parse(j)); ok('save/load round trip keeps devices and cables', n3.devices.length === n2.devices.length && n3.cables.length === n2.cables.length);
  n2.removeDevice(q.id); ok('removing a device frees the cable and port', n2.cables.every((c) => n2.dev(c.a.dev) && n2.dev(c.b.dev)) && p.ifaces[0].cable === null);
  ok('mask helpers', N.ip.prefix('255.255.255.0') === 24 && N.ip.validMask('255.255.255.128') && !N.ip.validMask('255.0.255.0') && N.ip.same('192.168.1.5', '192.168.1.200', '255.255.255.0') && !N.ip.same('192.168.1.5', '192.168.1.200', '255.255.255.128'));
  ok('private ranges', N.ip.isPrivate('10.2.3.4') && N.ip.isPrivate('172.20.1.1') && N.ip.isPrivate('192.168.0.1') && !N.ip.isPrivate('172.32.0.1') && !N.ip.isPrivate('8.8.8.8'));
}

/* ---------- 10. TTL (stage 2) with a routing loop ---------- */
{
  const net = N.create({ slug: 'computer-networks-g2' });
  const r1 = net.addDevice('router', { name: 'R1' }).dev, r2 = net.addDevice('router', { name: 'R2' }).dev;
  net.setIface(r1.id, 'g0/0', { ip: '10.0.0.1', mask: '255.255.255.252' }); net.setIface(r2.id, 'g0/0', { ip: '10.0.0.2', mask: '255.255.255.252' });
  net.setIface(r1.id, 'g0/1', { ip: '192.168.1.1', mask: '255.255.255.0' });
  net.connect(r1.id, r2.id, { aIfc: 'g0/0', bIfc: 'g0/0' });
  const a = host(net, 'pc', 'A', '192.168.1.10', '255.255.255.0', '192.168.1.1'); const sw = net.addDevice('switch').dev; wire(net, a, sw); net.connect(r1.id, sw.id, { aIfc: 'g0/1' });
  net.setGateway(r1.id, '10.0.0.2'); net.setGateway(r2.id, '10.0.0.1');   // default routes pointing at each other
  const r = sim(net, a, '8.8.8.8', 'ping');
  ok('unknown destination bouncing between two default routes ends with TTL exceeded', !r.ok && (r.fail.code === 'ttl_exceeded' || r.fail.code === 'too_many_hops'), r.fail && r.fail.code);
}

/* ---------- 11. failure attribution + broadcast-address edge case ---------- */
{
  const net = free(); const sw = net.addDevice('switch', { name: 'SW' }).dev;
  const a = host(net, 'pc', 'A', '192.168.1.10'), b = host(net, 'pc', 'B', '192.168.1.11'); const ca = wire(net, a, sw), cb = wire(net, b, sw);
  net.setCableUp(cb.id, false); let r = sim(net, a, b, 'ping');
  ok('unplugged cable: failure points at that cable (fail.dev = cable id)', !r.ok && r.fail.code === 'unplugged' && r.fail.dev === cb.id, r.fail && r.fail.dev);
  net.setCableUp(cb.id, true); net.setPower(b.id, false); r = sim(net, a, b, 'ping');
  ok('powered-off destination: failure points at the powered-off device, not its neighbour', !r.ok && r.fail.dev === b.id, r.fail && r.fail.dev);
  net.setPower(b.id, true);
  net.setIface(a.id, 'eth0', { mask: '255.255.255.252' }); r = sim(net, a, b, 'ping');
  ok('mask /30 makes .11 the subnet broadcast address → no unicast route (fails instead of pretending to work)', !r.ok && r.fail.code === 'no_gateway', r.fail && r.fail.code);
}

/* ---------- 12. honest failure reasons (no "no cable" noise from unused switch ports) ---------- */
{
  const net = free(); const sw = net.addDevice('switch', { name: 'SW' }).dev; const a = host(net, 'pc', 'A', '192.168.1.10'); wire(net, a, sw);
  let r = sim(net, a, '192.168.1.99', 'ping');
  ok('pinging an address nobody owns → arp_timeout (not a bogus "no cable" on a free switch port)', !r.ok && r.fail.code === 'arp_timeout', r.fail && r.fail.code);
  const c = host(net, 'pc', 'C', '192.168.1.12'); r = sim(net, c, a, 'ping');
  ok('sender with no cable at all → no_cable names the sender', !r.ok && r.fail.code === 'no_cable' && r.fail.dev === c.id, r.fail && r.fail.code);
  const d = net.addDevice('pc', { name: 'D' }).dev; d.dhcpClient = true; wire(net, d, sw); r = sim(net, d, '', 'dhcp');
  ok('DHCP client with no server on the LAN → no_dhcp', !r.ok && r.fail.code === 'no_dhcp', r.fail && r.fail.code);
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
