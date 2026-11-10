/* NetHubLogic — pure logic behind the «مختبر الشبكات والاتصالات» topic scenes (no DOM). Everything the scenes display is computed here:
   graph reachability for topologies, MAC learning for hub/switch, longest-prefix routing, IPv4 subnet maths, OSI encapsulation sizes, TCP handshake numbers,
   noise + parity on a bit stream, transfer-time arithmetic, cable-length verdicts. Unit-tested in nethub.test.js. */
(function (g) {
  'use strict';
  const L = {};

  /* ---------------- IPv4 ---------------- */
  const ipInt = (s) => { const p = String(s).trim().split('.'); if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || +x > 255)) return null; return ((+p[0] << 24) | (+p[1] << 16) | (+p[2] << 8) | +p[3]) >>> 0; };
  const intIp = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  const maskOf = (p) => (p <= 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);
  const bin32 = (n) => (n >>> 0).toString(2).padStart(32, '0');
  L.ip = { toInt: ipInt, fromInt: intIp, maskOf, bin32 };
  /** classful class (A/B/C/D/E) + private/special flag, by the first octet rules */
  L.ipClass = (ip) => { const n = ipInt(ip); if (n === null) return null; const f = n >>> 24; return f < 128 ? 'A' : f < 192 ? 'B' : f < 224 ? 'C' : f < 240 ? 'D' : 'E'; };
  L.ipKind = (ip) => { const n = ipInt(ip); if (n === null) return null; const a = n >>> 24, b = (n >>> 16) & 255; if (a === 10) return 'private'; if (a === 172 && b >= 16 && b <= 31) return 'private'; if (a === 192 && b === 168) return 'private'; if (a === 127) return 'loopback'; if (a === 169 && b === 254) return 'linklocal'; if (a >= 224) return 'special'; return 'public'; };
  L.defaultPrefix = (ip) => ({ A: 8, B: 16, C: 24 }[L.ipClass(ip)] || 24);
  /** subnet calculation; returns null when the address or prefix is invalid */
  L.subnet = (ip, prefix) => {
    const a = ipInt(ip); prefix = +prefix; if (a === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null;
    const m = maskOf(prefix), net = (a & m) >>> 0, bc = (net | (~m >>> 0)) >>> 0; const hosts = prefix >= 31 ? (prefix === 32 ? 1 : 2) : Math.pow(2, 32 - prefix) - 2;
    return { ip: intIp(a), prefix, mask: intIp(m), net: intIp(net), broadcast: intIp(bc), first: prefix >= 31 ? intIp(net) : intIp(net + 1), last: prefix >= 31 ? intIp(bc) : intIp(bc - 1), hosts, netBits: bin32(a).slice(0, prefix), hostBits: bin32(a).slice(prefix), bin: bin32(a), maskBin: bin32(m), isNet: a === net, isBroadcast: a === bc && prefix < 31 };
  };
  L.sameNetwork = (ipA, ipB, prefix) => { const a = ipInt(ipA), b = ipInt(ipB); if (a === null || b === null) return null; const m = maskOf(prefix); return ((a & m) >>> 0) === ((b & m) >>> 0); };
  L.maskToPrefix = (mask) => { const n = ipInt(mask); if (n === null) return null; const b = bin32(n); return /^1*0*$/.test(b) ? b.indexOf('0') < 0 ? 32 : b.indexOf('0') : null; };

  /* ---------------- routing: longest prefix match ---------------- */
  /** table rows: {dst:'10.0.1.0', prefix:24, via:'R2'|null(direct), iface:'eth0', on:true}; returns {row, idx, candidates} */
  L.lookup = (table, ip) => {
    const a = ipInt(ip); if (a === null) return { row: null, idx: -1, candidates: [], err: 'invalid' };
    const cand = []; table.forEach((r, i) => { if (r.on === false) return; const m = maskOf(r.prefix); if (((a & m) >>> 0) === ((ipInt(r.dst) & m) >>> 0)) cand.push({ i, r }); });
    cand.sort((x, y) => y.r.prefix - x.r.prefix); const best = cand[0];
    return { row: best ? best.r : null, idx: best ? best.i : -1, candidates: cand.map((c) => c.i) };
  };
  /** forward a packet router by router. routers: {name:{table:[…]}}, ownNets: {name:[cidr…]}; returns hops with TTL */
  L.routePacket = (routers, start, dstIp, ttl) => {
    const hops = []; let cur = start, t = ttl; const seen = {};
    for (let k = 0; k < 16; k++) {
      const r = routers[cur]; if (!r) return { hops, ok: false, why: 'unknown' };
      const lk = L.lookup(r.table, dstIp);
      if (t <= 0) { hops.push({ at: cur, ttl: t, drop: 'ttl' }); return { hops, ok: false, why: 'ttl' }; }
      if (!lk.row) { hops.push({ at: cur, ttl: t, drop: 'noroute' }); return { hops, ok: false, why: 'noroute' }; }
      if (!lk.row.via) { hops.push({ at: cur, ttl: t, row: lk.idx, delivered: true }); return { hops, ok: true, why: 'delivered', final: cur }; }
      hops.push({ at: cur, ttl: t, row: lk.idx, next: lk.row.via }); t -= 1; cur = lk.row.via;
      if (seen[cur + ':' + dstIp] > 1) { hops.push({ at: cur, ttl: t, drop: 'loop' }); return { hops, ok: false, why: 'loop' }; } seen[cur + ':' + dstIp] = (seen[cur + ':' + dstIp] || 0) + 1;
    }
    return { hops, ok: false, why: 'loop' };
  };

  /* ---------------- Ethernet hub / switch ---------------- */
  /** a device with N ports; hosts: port → MAC. send() returns ports the frame leaves on (+ learning events). */
  L.makeSwitch = (kind, nPorts) => ({ kind, n: nPorts, table: {}, log: [] });
  L.forward = (sw, inPort, srcMac, dstMac) => {
    const all = []; for (let p = 0; p < sw.n; p++) if (p !== inPort) all.push(p);
    if (sw.kind === 'hub') return { out: all, learned: null, flood: true, reason: 'hub' };
    let learned = null; if (srcMac && srcMac !== 'FF:FF:FF:FF:FF:FF' && sw.table[srcMac] !== inPort) { learned = { mac: srcMac, port: inPort, moved: sw.table[srcMac] !== undefined }; sw.table[srcMac] = inPort; }
    if (dstMac === 'FF:FF:FF:FF:FF:FF') return { out: all, learned, flood: true, reason: 'broadcast' };
    const p = sw.table[dstMac];
    if (p === undefined) return { out: all, learned, flood: true, reason: 'unknown' };
    if (p === inPort) return { out: [], learned, flood: false, reason: 'filtered' };
    return { out: [p], learned, flood: false, reason: 'known' };
  };

  /* ---------------- graphs (topologies) ---------------- */
  /** build a topology: nodes {id,label,kind,x,y,dev:true|false (device vs. cable junction)}, links {id,a,b}. viewBox 0 0 320 200 */
  L.topology = (kind) => {
    const N = [], K = []; let lid = 0; const n = (id, label, k, x, y, dev) => N.push({ id, label, kind: k, x, y, dev: dev !== false }); const l = (a, b) => K.push({ id: 'l' + ++lid, a, b });
    if (kind === 'bus') {
      for (let i = 0; i < 5; i++) { const x = 40 + i * 60; n('j' + i, '', 'junction', x, 100, false); n('p' + i, 'PC' + (i + 1), i === 4 ? 'server' : 'pc', x, i % 2 ? 160 : 40); l('p' + i, 'j' + i); if (i) l('j' + (i - 1), 'j' + i); }
    } else if (kind === 'star') {
      n('c', 'Switch', 'switch', 160, 100); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI - Math.PI / 2; n('p' + i, 'PC' + (i + 1), i === 5 ? 'server' : 'pc', 160 + 105 * Math.cos(a), 96 + 62 * Math.sin(a)); l('c', 'p' + i); }
    } else if (kind === 'ring') {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI - Math.PI / 2; n('p' + i, 'PC' + (i + 1), i === 5 ? 'server' : 'pc', 160 + 105 * Math.cos(a), 96 + 62 * Math.sin(a)); } for (let i = 0; i < 6; i++) l('p' + i, 'p' + ((i + 1) % 6));
    } else if (kind === 'mesh') {
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * Math.PI - Math.PI / 2; n('p' + i, 'PC' + (i + 1), i === 4 ? 'server' : 'pc', 160 + 100 * Math.cos(a), 98 + 62 * Math.sin(a)); } for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) l('p' + i, 'p' + j);
    } else if (kind === 'tree') {
      n('r', 'Switch 1', 'switch', 160, 28); n('s1', 'Switch 2', 'switch', 85, 100); n('s2', 'Switch 3', 'switch', 235, 100); l('r', 's1'); l('r', 's2');
      [[40, 'p0'], [90, 'p1'], [140, 'p2']].forEach(([x, id], i) => { n(id, 'PC' + (i + 1), 'pc', x - 5, 170); l('s1', id); }); [[190, 'p3'], [240, 'p4'], [290, 'p5']].forEach(([x, id], i) => { n(id, i === 2 ? 'Server' : 'PC' + (i + 4), i === 2 ? 'server' : 'pc', x - 5, 170); l('s2', id); });
    }
    return { kind, nodes: N, links: K };
  };
  /** BFS over healthy elements. downNodes/downLinks are id sets; returns the node-id path a→b or null */
  L.path = (topo, a, b, downNodes, downLinks) => {
    downNodes = downNodes || {}; downLinks = downLinks || {}; if (downNodes[a] || downNodes[b]) return null; if (a === b) return [a];
    const adj = {}; topo.nodes.forEach((x) => (adj[x.id] = [])); topo.links.forEach((k) => { if (downLinks[k.id] || downNodes[k.a] || downNodes[k.b]) return; adj[k.a].push([k.b, k.id]); adj[k.b].push([k.a, k.id]); });
    const prev = { [a]: null }, q = [a]; while (q.length) { const u = q.shift(); if (u === b) break; for (const [v, id] of adj[u]) if (!(v in prev)) { prev[v] = [u, id]; q.push(v); } }
    if (!(b in prev)) return null; const out = []; let c = b; while (c) { out.unshift(c); c = prev[c] && prev[c][0]; } return out;
  };
  /** how many ordered pairs of live end devices can still talk */
  L.reach = (topo, downNodes, downLinks) => {
    const ends = topo.nodes.filter((x) => x.dev && x.kind !== 'switch' && !(downNodes && downNodes[x.id])); let ok = 0, tot = 0;
    const all = topo.nodes.filter((x) => x.dev && x.kind !== 'switch'); tot = all.length * (all.length - 1);
    for (const a of ends) for (const b of ends) if (a !== b && L.path(topo, a.id, b.id, downNodes, downLinks)) ok++;
    return { ok, tot, ends: ends.length };
  };
  L.cableCount = (topo) => topo.links.length;

  /* ---------------- bits, noise, parity ---------------- */
  L.textBits = (s) => Array.from(unescape(encodeURIComponent(String(s)))).map((ch) => ch.charCodeAt(0).toString(2).padStart(8, '0')).join('');
  L.bitsText = (b) => { let s = ''; for (let i = 0; i + 8 <= b.length; i += 8) s += String.fromCharCode(parseInt(b.slice(i, i + 8), 2)); try { return decodeURIComponent(escape(s)); } catch (_) { return s.replace(/[^\x20-\x7e]/g, '\uFFFD'); } };
  const rng = (seed) => { let t = seed >>> 0; return () => { t += 0x6d2b79f5; let x = t; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
  L.rng = rng;
  /** flip each bit with probability p (deterministic with seed); returns {bits, flipped:[idx]} */
  L.noise = (bits, p, seed) => { const r = rng(seed), out = bits.split(''), fl = []; for (let i = 0; i < out.length; i++) if (r() < p) { out[i] = out[i] === '1' ? '0' : '1'; fl.push(i); } return { bits: out.join(''), flipped: fl }; };
  L.addParity = (bits) => { let o = ''; for (let i = 0; i < bits.length; i += 8) { const b = bits.slice(i, i + 8); o += b + ((b.match(/1/g) || []).length % 2 ? '1' : '0'); } return o; };
  L.checkParity = (bits9) => { const bad = []; for (let i = 0, k = 0; i + 9 <= bits9.length; i += 9, k++) if ((bits9.slice(i, i + 9).match(/1/g) || []).length % 2) bad.push(k); return bad; };
  L.stripParity = (bits9) => { let o = ''; for (let i = 0; i + 9 <= bits9.length; i += 9) o += bits9.slice(i, i + 8); return o; };

  /* ---------------- transfer time ---------------- */
  const UNITS = { B: 8, KB: 8 * 1024, MB: 8 * 1048576, GB: 8 * 1073741824 }, RATES = { bps: 1, Kbps: 1e3, Mbps: 1e6, Gbps: 1e9 };
  L.units = UNITS; L.rates = RATES;
  /** seconds to send `size` units over `rate` units (ideal link; efficiency 0..1) */
  L.transferSeconds = (size, sizeUnit, rate, rateUnit, eff) => { if (!(size > 0) || !(rate > 0) || !UNITS[sizeUnit] || !RATES[rateUnit]) return null; return (size * UNITS[sizeUnit]) / (rate * RATES[rateUnit] * (eff > 0 && eff <= 1 ? eff : 1)); };
  L.fmtSeconds = (s) => (s === null ? '—' : s < 1 ? (s * 1000).toFixed(s < 0.01 ? 2 : 1) + ' ملّي ثانية' : s < 60 ? s.toFixed(2) + ' ثانية' : s < 3600 ? Math.floor(s / 60) + ' دقيقة و' + Math.round(s % 60) + ' ثانية' : Math.floor(s / 3600) + ' ساعة و' + Math.round((s % 3600) / 60) + ' دقيقة');
  /** serial vs parallel: clock cycles to send `bytes` (8 data bits) */
  L.serialParallel = (bytes, mode, lines) => (mode === 'parallel' ? Math.ceil(bytes * 8 / (lines || 8)) : bytes * 8);

  /* ---------------- cables ---------------- */
  /** well-known nominal limits (IEEE 802.3 family) — a teaching table, not a measurement */
  L.CABLES = {
    utp: { ar: 'زوج مجدول غير مغلّف UTP', max: 100, note: 'Cat5e/Cat6 حتى 100 م للقطعة الواحدة', speed: 'حتى 1 Gbps (Cat5e) أو 10 Gbps (Cat6 لمسافة أقل)', emi: 'ضعيفة المناعة ضد التداخل', cost: 'منخفضة', conn: 'RJ-45' },
    stp: { ar: 'زوج مجدول مغلّف STP', max: 100, note: 'مثل UTP مع غلاف معدني يقلّل التداخل', speed: 'حتى 1–10 Gbps', emi: 'مناعة أفضل ضد التداخل', cost: 'متوسطة', conn: 'RJ-45' },
    coax: { ar: 'كابل محوري Coaxial', max: 185, note: '10BASE2 حتى 185 م، و10BASE5 حتى 500 م', speed: '10 Mbps (في إيثرنت القديم)', emi: 'مناعة جيدة', cost: 'متوسطة', conn: 'BNC' },
    fiber: { ar: 'ألياف ضوئية Fiber', max: 2000, note: 'متعدد الأنماط حتى نحو 550 م–2 كم، وأحادي النمط عشرات الكيلومترات', speed: 'من 100 Mbps إلى عشرات Gbps', emi: 'لا تتأثر بالتداخل الكهرومغناطيسي', cost: 'مرتفعة', conn: 'SC / LC' },
  };
  L.cableVerdict = (type, meters) => { const c = L.CABLES[type]; if (!c || !(meters >= 0)) return null; const frac = meters / c.max; return { ok: meters <= c.max, frac, repeaters: meters <= c.max ? 0 : Math.ceil(meters / c.max) - 1, max: c.max }; };
  L.T568B = [['أبيض/برتقالي', '#fff', '#f59e0b'], ['برتقالي', '#f59e0b', '#f59e0b'], ['أبيض/أخضر', '#fff', '#22c55e'], ['أزرق', '#3b82f6', '#3b82f6'], ['أبيض/أزرق', '#fff', '#3b82f6'], ['أخضر', '#22c55e', '#22c55e'], ['أبيض/بني', '#fff', '#92400e'], ['بني', '#92400e', '#92400e']];
  /** pin map of the other end: straight → same pin; crossover → 1↔3, 2↔6 */
  L.cablePin = (mode, pin) => (mode === 'straight' ? pin : { 1: 3, 2: 6, 3: 1, 6: 2 }[pin] || pin);

  /* ---------------- OSI encapsulation ---------------- */
  /** each layer wraps the PDU from above; sizes in bytes (typical header sizes: TCP 20, IP 20, Ethernet header 14 + trailer 4) */
  L.OSI = [
    { n: 7, en: 'Application', ar: 'التطبيق', pdu: 'بيانات', hdr: 'HTTP', size: 0, proto: 'HTTP, DNS, SMTP, FTP', dev: '—', fn: 'يتعامل معه المستخدم والبرنامج مباشرة: يحدد صيغة الطلب والرد.' },
    { n: 6, en: 'Presentation', ar: 'العرض', pdu: 'بيانات', hdr: 'ترميز/ضغط/تشفير', size: 0, proto: 'ASCII, JPEG, TLS', dev: '—', fn: 'تحويل الصيغة والترميز والضغط والتشفير.' },
    { n: 5, en: 'Session', ar: 'الجلسة', pdu: 'بيانات', hdr: 'جلسة', size: 0, proto: 'NetBIOS, RPC', dev: '—', fn: 'فتح الجلسة بين الطرفين وإدارتها وإنهاؤها.' },
    { n: 4, en: 'Transport', ar: 'النقل', pdu: 'قطعة Segment', hdr: 'TCP', size: 20, proto: 'TCP, UDP', dev: 'جدار ناري (منافذ)', fn: 'تقسيم البيانات وإيصالها بين برنامجين عبر أرقام المنافذ، وموثوقية TCP.' },
    { n: 3, en: 'Network', ar: 'الشبكة', pdu: 'حزمة Packet', hdr: 'IP', size: 20, proto: 'IP, ICMP, ARP*', dev: 'موجّه Router', fn: 'العنونة المنطقية (IP) وتحديد المسار بين الشبكات.' },
    { n: 2, en: 'Data Link', ar: 'ربط البيانات', pdu: 'إطار Frame', hdr: 'Ethernet (MAC)', size: 18, proto: 'Ethernet, Wi-Fi', dev: 'مبدّل Switch / جسر', fn: 'عنونة MAC وتمرير الإطارات داخل الشبكة المحلية والتحقق من الأخطاء.' },
    { n: 1, en: 'Physical', ar: 'المادية', pdu: 'بتّات Bits', hdr: 'إشارة', size: 0, proto: 'UTP, Fiber, Wi-Fi radio', dev: 'مجمّع Hub / مكرّر', fn: 'نقل البتّات كإشارات كهربائية أو ضوئية أو لاسلكية عبر الوسط.' },
  ];
  /** returns the stack for a message, from layer 7 down to 1: [{layer, bytes, bitsAfter}] */
  L.encapsulate = (msg) => {
    const data = L.textBits(msg).length / 8; let bytes = data; const out = [];
    L.OSI.forEach((ly) => { bytes += ly.size; out.push({ layer: ly.n, bytes, added: ly.size }); });
    return { data, steps: out, total: bytes, overhead: bytes - data, bits: bytes * 8 };
  };

  /* ---------------- TCP handshake ---------------- */
  L.handshake = (isnC, isnS, dataBytes) => {
    const c = isnC >>> 0, s = isnS >>> 0; const S = [];
    S.push({ from: 'C', to: 'S', flags: 'SYN', seq: c, ack: 0, text: 'العميل يطلب فتح اتصال برقم تسلسلي ابتدائي ' + c });
    S.push({ from: 'S', to: 'C', flags: 'SYN+ACK', seq: s, ack: c + 1, text: 'الخادم يوافق ويؤكد ' + (c + 1) + ' (أي: تسلّمت حتى ' + c + ') ويرسل رقمه ' + s });
    S.push({ from: 'C', to: 'S', flags: 'ACK', seq: c + 1, ack: s + 1, text: 'العميل يؤكد ' + (s + 1) + ' — الاتصال مفتوح' });
    if (dataBytes > 0) { S.push({ from: 'C', to: 'S', flags: 'PSH+ACK', seq: c + 1, ack: s + 1, len: dataBytes, text: 'العميل يرسل ' + dataBytes + ' بايت بدءاً من الرقم ' + (c + 1) }); S.push({ from: 'S', to: 'C', flags: 'ACK', seq: s + 1, ack: c + 1 + dataBytes, text: 'الخادم يؤكد استلام ' + dataBytes + ' بايت: الرقم التالي المتوقع ' + (c + 1 + dataBytes) }); }
    return S;
  };

  /* ---------------- services ---------------- */
  L.SERVICES = {
    http: { ar: 'HTTP', port: 80, tp: 'TCP', use: 'نقل صفحات الويب', seq: [['C', 'S', 'TCP: SYN → SYN+ACK → ACK (فتح اتصال على المنفذ 80)'], ['C', 'S', 'GET /index.html — طلب الصفحة'], ['S', 'C', '200 OK + محتوى الصفحة'], ['C', 'S', 'إغلاق الاتصال (FIN)']] },
    https: { ar: 'HTTPS', port: 443, tp: 'TCP', use: 'الويب مع تشفير TLS', seq: [['C', 'S', 'TCP: فتح اتصال على المنفذ 443'], ['C', 'S', 'TLS ClientHello'], ['S', 'C', 'شهادة الخادم + ServerHello'], ['C', 'S', 'تبادل المفاتيح وبدء التشفير'], ['C', 'S', 'GET (مشفّر)'], ['S', 'C', '200 OK (مشفّر)']] },
    dns: { ar: 'DNS', port: 53, tp: 'UDP', use: 'تحويل الاسم إلى عنوان IP', seq: [['C', 'S', 'استعلام: ما عنوان www.example.com؟ (UDP/53)'], ['S', 'C', 'الرد: 93.184.216.34']] },
    dhcp: { ar: 'DHCP', port: 67, tp: 'UDP', use: 'منح عنوان IP تلقائياً', seq: [['C', 'S', 'DISCOVER (بثّ): أريد عنواناً'], ['S', 'C', 'OFFER: أعرض 192.168.1.50'], ['C', 'S', 'REQUEST: أطلب 192.168.1.50'], ['S', 'C', 'ACK: تم المنح لمدة محددة']] },
    ftp: { ar: 'FTP', port: 21, tp: 'TCP', use: 'نقل الملفات', seq: [['C', 'S', 'اتصال تحكّم على المنفذ 21'], ['C', 'S', 'USER / PASS'], ['S', 'C', '230 تم تسجيل الدخول'], ['C', 'S', 'RETR file.txt'], ['S', 'C', 'نقل الملف عبر قناة بيانات']] },
    smtp: { ar: 'SMTP', port: 25, tp: 'TCP', use: 'إرسال البريد الإلكتروني', seq: [['C', 'S', 'HELO'], ['C', 'S', 'MAIL FROM / RCPT TO'], ['C', 'S', 'DATA: نص الرسالة'], ['S', 'C', '250 OK — قُبلت للتسليم']] },
    pop3: { ar: 'POP3', port: 110, tp: 'TCP', use: 'تنزيل البريد من الخادم', seq: [['C', 'S', 'USER / PASS'], ['C', 'S', 'LIST'], ['C', 'S', 'RETR 1'], ['S', 'C', 'نص الرسالة']] },
    ssh: { ar: 'SSH', port: 22, tp: 'TCP', use: 'تحكم عن بُعد مشفّر', seq: [['C', 'S', 'تفاوض الإصدار والمفاتيح'], ['S', 'C', 'إثبات هوية الخادم'], ['C', 'S', 'تسجيل الدخول المشفّر'], ['C', 'S', 'أوامر مشفّرة']] },
    telnet: { ar: 'Telnet', port: 23, tp: 'TCP', use: 'تحكم عن بُعد (غير مشفّر)', seq: [['C', 'S', 'اتصال على المنفذ 23'], ['C', 'S', 'اسم المستخدم وكلمة المرور بنص صريح!'], ['C', 'S', 'أوامر نصية']] },
  };

  /* ---------------- wireless ---------------- */
  /** simplified indoor model (a teaching approximation, NOT a measurement): level in dBm from distance and walls */
  L.wifiLevel = (meters, walls, txdBm) => { const d = Math.max(1, meters); return Math.round((txdBm == null ? 20 : txdBm) - 40 - 20 * Math.log10(d) - 5 * (walls || 0)); };
  L.wifiQuality = (dbm) => (dbm >= -55 ? 'ممتازة' : dbm >= -67 ? 'جيدة' : dbm >= -75 ? 'ضعيفة' : dbm >= -85 ? 'ضعيفة جداً' : 'لا اتصال');
  L.wifiRate = (dbm) => (dbm >= -55 ? 300 : dbm >= -67 ? 150 : dbm >= -75 ? 54 : dbm >= -85 ? 6 : 0);
  /** 2.4 GHz non-overlapping channels are 1, 6, 11: channels closer than 5 apart overlap */
  L.channelOverlap = (a, b) => Math.abs(a - b) < 5;

  if (typeof module !== 'undefined' && module.exports) module.exports = L; else g.NetHubLogic = L;
})(typeof window !== 'undefined' ? window : globalThis);
