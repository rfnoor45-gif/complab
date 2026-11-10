/* NetSim — a real (small) network simulation engine. No drawing in here: only devices, ports, cables, addresses, MAC tables,
   ARP, routing, NAT, DHCP, DNS, ICMP/TCP/UDP flows and the faults that break them. The UI animates the *result* this engine computes,
   so the packets always travel the path the logic derived (never a canned animation).
   Works in the browser (global NetSim) and in Node (require) so the same file is unit-tested. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.NetSim = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- addressing helpers ---------------- */
  const ipToInt = (s) => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s == null ? '' : s).trim()); if (!m) return null; const o = m.slice(1).map(Number); if (o.some((x) => x > 255)) return null; return ((o[0] * 16777216) + (o[1] << 16) + (o[2] << 8) + o[3]) >>> 0; };
  const intToIp = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  const validIp = (s) => ipToInt(s) !== null;
  const prefixOf = (m) => { const n = ipToInt(m); if (n === null) return null; let p = 0, seen0 = false; for (let i = 31; i >= 0; i--) { const b = (n >>> i) & 1; if (b) { if (seen0) return null; p++; } else seen0 = true; } return p; };
  const validMask = (m) => { const p = prefixOf(m); return p !== null && p >= 1 && p <= 30; };
  const maskFromPrefix = (p) => intToIp(p === 0 ? 0 : ((0xFFFFFFFF << (32 - p)) >>> 0));
  const netAddr = (ip, mask) => ((ipToInt(ip) & ipToInt(mask)) >>> 0);
  const sameNet = (a, b, mask) => validIp(a) && validIp(b) && validMask(mask) && netAddr(a, mask) === netAddr(b, mask);
  const bcastAddr = (ip, mask) => ((ipToInt(ip) | (~ipToInt(mask))) >>> 0);
  const isHostAddr = (ip, mask) => { const n = ipToInt(ip); return n !== null && validMask(mask) && n !== netAddr(ip, mask) && n !== bcastAddr(ip, mask); };
  const isPrivate = (ip) => { const n = ipToInt(ip); if (n === null) return false; const a = n >>> 24, b = (n >>> 16) & 255; return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168); };
  const BCAST_MAC = 'FF:FF:FF:FF:FF:FF';
  let macCounter = 0;
  const newMac = () => { macCounter++; const h = (n) => n.toString(16).toUpperCase().padStart(2, '0'); return `00:1A:2B:${h((macCounter >> 16) & 255)}:${h((macCounter >> 8) & 255)}:${h(macCounter & 255)}`; };

  /* ---------------- device catalogue ---------------- */
  const TYPES = {
    pc:       { ar: 'حاسوب', en: 'PC', kind: 'host', ports: [['eth0', 'eth']] },
    laptop:   { ar: 'حاسوب محمول', en: 'Laptop', kind: 'host', ports: [['eth0', 'eth'], ['wlan0', 'wifi']] },
    server:   { ar: 'خادم', en: 'Server', kind: 'host', ports: [['eth0', 'eth']] },
    hub:      { ar: 'مجمّع (Hub)', en: 'Hub', kind: 'hub', ports: Array.from({ length: 6 }, (_, i) => ['port' + (i + 1), 'eth']) },
    switch:   { ar: 'مبدّل (Switch)', en: 'Switch', kind: 'switch', ports: Array.from({ length: 8 }, (_, i) => ['Fa0/' + (i + 1), 'eth']) },
    bridge:   { ar: 'جسر (Bridge)', en: 'Bridge', kind: 'switch', ports: [['port1', 'eth'], ['port2', 'eth']] },
    repeater: { ar: 'مكرّر (Repeater)', en: 'Repeater', kind: 'hub', ports: [['port1', 'eth'], ['port2', 'eth']] },
    modem:    { ar: 'مودم (Modem)', en: 'Modem', kind: 'hub', ports: [['lan', 'eth'], ['line', 'eth']] },
    router:   { ar: 'موجّه (Router)', en: 'Router', kind: 'router', ports: [['g0/0', 'eth'], ['g0/1', 'eth'], ['g0/2', 'eth']] },
    ap:       { ar: 'نقطة وصول (Access Point)', en: 'Access Point', kind: 'switch', ports: [['lan', 'eth'], ...Array.from({ length: 6 }, (_, i) => ['wlan' + (i + 1), 'wifi'])] },
    firewall: { ar: 'جدار ناري (Firewall)', en: 'Firewall', kind: 'firewall', ports: [['inside', 'eth'], ['outside', 'eth']] },
    internet: { ar: 'الإنترنت (خادم عام)', en: 'Internet', kind: 'host', ports: [['eth0', 'eth']] },
  };
  const isHost = (d) => TYPES[d.type].kind === 'host';
  const isRouter = (d) => d.type === 'router';
  const hasIp = (d) => isHost(d) || isRouter(d);
  const CABLES = {
    utp:   { ar: 'كابل UTP (نحاسي)', ms: 0.05 },
    fiber: { ar: 'ليف بصري', ms: 0.02 },
    wifi:  { ar: 'لاسلكي (Wi-Fi)', ms: 0.5 },
    wan:   { ar: 'خط WAN', ms: 5 },
  };
  const PROTO_AR = { arp: 'ARP', icmp: 'ICMP', tcp: 'TCP', udp: 'UDP', dns: 'DNS', dhcp: 'DHCP', data: 'بيانات' };

  /* ---------------- stage profiles: ONLY what the stage's book teaches ---------------- */
  const PROFILES = {
    'comm-networks-g1': {
      slug: 'comm-networks-g1', book: 'مبادئ الاتصالات والشبكات',
      devices: ['pc', 'laptop', 'server', 'hub', 'switch', 'bridge', 'repeater', 'modem', 'router', 'internet'],
      protocols: ['data'],
      topics: { lan: [29, 30], hub: [54, 55], switch: [30, 53], router: [38, 54], mac: [65, 77], ip: [78, 81], gateway: [68, 69], nat: [78, 81], topology: [35, 37], csma: [31, 32], modem: [38, 46], repeater: [54, 57] },
      features: { mask: false, wifi: false, nat: true, dns: false, tcp: false, udp: false, dhcp: false, arp: false, ttl: false, firewall: false, ping: false },
    },
    'computer-networks-g2': {
      slug: 'computer-networks-g2', book: 'شبكات الحاسوب',
      devices: ['pc', 'laptop', 'server', 'hub', 'switch', 'bridge', 'repeater', 'modem', 'router', 'ap', 'firewall', 'internet'],
      protocols: ['data', 'ping', 'tcp', 'udp', 'dns', 'web'],
      topics: { topology: [135, 141], mac: [50, 51, 137, 138], ip: [109, 110, 125], subnet: [110, 157, 158], gateway: [105, 110, 151], dns: [110, 125, 160], tcp: [59, 110, 138], udp: [138], ping: [111, 200], ttl: [111, 200], ap: [188, 203, 204], firewall: [104, 106, 115], hub: [41, 47], switch: [47, 51, 73], router: [47, 51], csma: [174, 182], osi: [135, 137] },
      features: { mask: true, wifi: true, nat: false, dns: true, tcp: true, udp: true, dhcp: false, arp: false, ttl: true, firewall: true, ping: true },
    },
    'internet-lab-g3': {
      slug: 'internet-lab-g3', book: 'مختبر وشبكات الإنترنت',
      devices: ['pc', 'laptop', 'server', 'hub', 'switch', 'bridge', 'repeater', 'modem', 'router', 'ap', 'firewall', 'internet'],
      protocols: ['data', 'ping', 'tcp', 'udp', 'dns', 'dhcp', 'web'],
      topics: { topology: [36, 38], mac: [53, 61, 63], ip: [132, 133, 138], subnet: [132, 133, 143], gateway: [133], dns: [72, 133, 138], dhcp: [144, 148], tcp: [68, 72, 73], udp: [72, 91], arp: [137], frame: [45, 69, 83], osi: [68, 80, 84], firewall: [53, 66], hub: [43, 49], switch: [43, 49], router: [49, 64, 140], ping: [72] },
      features: { mask: true, wifi: true, nat: false, dns: true, tcp: true, udp: true, dhcp: true, arp: true, ttl: false, firewall: true, ping: true },
    },
  };
  const FREE = { slug: 'free', book: '', devices: Object.keys(TYPES), protocols: ['data', 'ping', 'tcp', 'udp', 'dns', 'dhcp', 'web'], topics: {}, features: { mask: true, wifi: true, nat: true, dns: true, tcp: true, udp: true, dhcp: true, arp: true, ttl: true, firewall: true, ping: true } };

  /* ---------------- the network ---------------- */
  function create(opts) {
    opts = opts || {};
    const profile = opts.profile || PROFILES[opts.slug] || FREE;
    const net = { profile, devices: [], cables: [], seq: 0 };
    const uid = (p) => p + (++net.seq);
    const dev = (id) => net.devices.find((d) => d.id === id) || null;
    const cable = (id) => net.cables.find((c) => c.id === id) || null;
    const nameCount = {};
    net.dev = dev; net.cable = cable;

    function addDevice(type, o) {
      o = o || {}; const T = TYPES[type]; if (!T) return { ok: false, error: 'unknown_type' };
      if (!profile.devices.includes(type)) return { ok: false, error: 'not_in_book', text: `«${T.ar}» غير مشروح في كتاب مرحلتك، لذلك لا يتوفر في هذا المختبر.` };
      nameCount[type] = (nameCount[type] || 0) + 1;
      const base = { pc: 'PC', laptop: 'Laptop', server: 'Server', hub: 'Hub', switch: 'Switch', bridge: 'Bridge', repeater: 'Repeater', modem: 'Modem', router: 'Router', ap: 'AP', firewall: 'FW', internet: 'Internet' }[type];
      const d = {
        id: o.id || uid('d'), type, name: o.name || base + nameCount[type], x: o.x || 0, y: o.y || 0, powered: true,
        ifaces: T.ports.map(([id, kind]) => ({ id, kind, mac: newMac(), ip: null, mask: null, up: true, cable: null, role: null })),
        gateway: null, dns: null, dhcpClient: false, dhcpServer: null, dnsRecords: {}, ports: { tcp: [], udp: [] }, icmp: true,
        routes: [], nat: null, natTable: [], arp: {}, macTable: {}, rules: [], ssid: null, lease: null,
      };
      if (type === 'server') d.ports.tcp = [80];
      if (type === 'internet') { d.ports.tcp = [80]; d.ports.udp = [53]; d.ifaces[0].ip = o.ip || '203.0.113.10'; d.ifaces[0].mask = '255.255.255.0'; d.dnsRecords = { 'www.example.com': d.ifaces[0].ip }; }
      if (type === 'ap') d.ssid = 'LAB-WIFI';
      if (type === 'laptop') d.ssid = 'LAB-WIFI';
      if (type === 'router' && profile.features.nat) d.nat = { enabled: false, outside: null };
      if (o.ip && hasIp(d)) { d.ifaces[0].ip = o.ip; d.ifaces[0].mask = o.mask || '255.255.255.0'; }
      net.devices.push(d); return { ok: true, dev: d };
    }
    function removeDevice(id) { const d = dev(id); if (!d) return false; net.cables.filter((c) => c.a.dev === id || c.b.dev === id).forEach((c) => removeCable(c.id)); net.devices = net.devices.filter((x) => x.id !== id); return true; }
    function freeIface(d, kind) { return d.ifaces.find((i) => i.kind === kind && !i.cable) || null; }
    function connect(aId, bId, o) {
      o = o || {}; const a = dev(aId), b = dev(bId);
      if (!a || !b) return { ok: false, error: 'missing_device', text: 'اختر جهازين صحيحين.' };
      if (a === b) return { ok: false, error: 'self', text: 'لا يمكن وصل الجهاز بنفسه.' };
      const type = o.type || 'utp'; if (!CABLES[type]) return { ok: false, error: 'bad_cable' };
      if (type === 'wifi') {
        if (!profile.features.wifi) return { ok: false, error: 'not_in_book', text: 'الاتصال اللاسلكي غير مشروح في كتاب مرحلتك.' };
        const ap = a.type === 'ap' ? a : b.type === 'ap' ? b : null, st = ap === a ? b : a;
        if (!ap || !st || !TYPES[st.type].ports.some(([, k]) => k === 'wifi') || st.type === 'ap') return { ok: false, error: 'wifi_pair', text: 'الاتصال اللاسلكي يكون بين نقطة وصول وجهاز يملك بطاقة لاسلكية (حاسوب محمول).' };
        const pi = freeIface(ap, 'wifi'), si = st.ifaces.find((i) => i.kind === 'wifi' && !i.cable);
        if (!pi || !si) return { ok: false, error: 'no_free_port', text: 'لا يوجد منفذ لاسلكي حرّ.' };
        return finish(ap, pi, st, si, 'wifi');
      }
      const pa = o.aIfc ? a.ifaces.find((i) => i.id === o.aIfc) : freeIface(a, 'eth');
      const pb = o.bIfc ? b.ifaces.find((i) => i.id === o.bIfc) : freeIface(b, 'eth');
      if (!pa || !pb) return { ok: false, error: 'no_free_port', text: `لا يوجد منفذ سلكي حرّ في ${!pa ? a.name : b.name}.` };
      if (pa.kind !== 'eth' || pb.kind !== 'eth') return { ok: false, error: 'bad_port', text: 'هذا المنفذ لاسلكي.' };
      if (pa.cable || pb.cable) return { ok: false, error: 'port_busy', text: 'أحد المنفذين مستخدم بالفعل.' };
      return finish(a, pa, b, pb, type);
    }
    function finish(a, pa, b, pb, type) {
      const c = { id: uid('c'), type, a: { dev: a.id, ifc: pa.id }, b: { dev: b.id, ifc: pb.id }, up: true };
      pa.cable = c.id; pb.cable = c.id; net.cables.push(c); return { ok: true, cable: c };
    }
    function removeCable(id) { const c = cable(id); if (!c) return false; [c.a, c.b].forEach((e) => { const d = dev(e.dev); const i = d && d.ifaces.find((x) => x.id === e.ifc); if (i) i.cable = null; }); net.cables = net.cables.filter((x) => x.id !== id); return true; }

    /* ---- configuration (validated like a real OS would) ---- */
    function setIface(id, ifc, c) {
      const d = dev(id); const i = d && d.ifaces.find((x) => x.id === ifc); if (!i) return { ok: false, error: 'missing' };
      if ('ip' in c) { if (c.ip === '' || c.ip === null) i.ip = null; else if (!validIp(c.ip)) return { ok: false, error: 'bad_ip', text: 'عنوان IP غير صالح: يجب أن يكون أربعة أرقام (0–255) تفصل بينها نقاط.' }; else i.ip = String(c.ip).trim(); }
      if ('mask' in c) { if (c.mask === '' || c.mask === null) i.mask = null; else if (!validMask(c.mask)) return { ok: false, error: 'bad_mask', text: 'قناع الشبكة غير صالح (مثل 255.255.255.0).' }; else i.mask = String(c.mask).trim(); }
      if ('up' in c) i.up = !!c.up;
      if ('role' in c) i.role = c.role;
      flushCaches();
      return { ok: true };
    }
    function flushCaches() { net.devices.forEach((x) => { x.arp = {}; x.macTable = {}; }); }
    function setGateway(id, gw) { const d = dev(id); if (!d) return { ok: false }; flushCaches(); if (gw === '' || gw === null) { d.gateway = null; return { ok: true }; } if (!validIp(gw)) return { ok: false, error: 'bad_ip', text: 'عنوان البوابة غير صالح.' }; d.gateway = String(gw).trim(); return { ok: true }; }
    function setPower(id, on) { const d = dev(id); if (!d) return false; d.powered = !!on; flushCaches(); return true; }
    function setCableUp(id, up) { const c = cable(id); if (!c) return false; c.up = !!up; flushCaches(); return true; }
    function clearTables() { net.devices.forEach((d) => { d.arp = {}; d.macTable = {}; d.natTable = []; }); }

    /* ---- link state ---- */
    function ifaceOf(ref) { const d = dev(ref.dev); return d ? { d, i: d.ifaces.find((x) => x.id === ref.ifc) } : { d: null, i: null }; }
    function linkOf(d, i) {
      if (!i.cable) return { up: false, reason: 'no_cable', text: `لا يوجد كابل موصول بمنفذ ${i.id} في ${d.name}.` };
      const c = cable(i.cable), other = c.a.dev === d.id && c.a.ifc === i.id ? c.b : c.a, { d: od, i: oi } = ifaceOf(other);
      if (c.type === 'wifi') { const ap = d.type === 'ap' ? d : od, st = ap === d ? od : d; if (ap.ssid !== st.ssid) return { up: false, reason: 'ssid_mismatch', cable: c, text: `اسم الشبكة اللاسلكية (SSID) في ${st.name} («${st.ssid}») لا يطابق ${ap.name} («${ap.ssid}») فلا يرتبط الجهاز.` }; }
      if (!c.up) return { up: false, reason: 'unplugged', cable: c, text: `الكابل بين ${d.name} و${od.name} مفصول.` };
      if (!d.powered) return { up: false, reason: 'dev_off', cable: c, text: `${d.name} مُطفأ.` };
      if (!od.powered) return { up: false, reason: 'peer_off', culprit: od.id, cable: c, text: `${od.name} مُطفأ فلا يوجد رابط.` };
      if (!i.up) return { up: false, reason: 'iface_down', cable: c, text: `منفذ ${i.id} في ${d.name} معطّل.` };
      if (!oi.up) return { up: false, reason: 'iface_down', cable: c, text: `منفذ ${oi.id} في ${od.name} معطّل.` };
      return { up: true, cable: c, peer: { d: od, i: oi } };
    }

    /* =====================================================================================================
       Layer 2: a frame leaves one port and the devices on the way (hub / repeater / modem repeat it, switch / bridge / AP learn and forward
       it, a firewall filters it) decide where it goes next. Returns every link traversal in order + the end devices that received it.
       ===================================================================================================== */
    function l2(ctx, srcDev, srcIfc, frame, tag) {
      const hops = [], notes = [], receivers = [], drops = [];
      let wave = 0, guard = 0, loop = false;
      const seen = new Set();
      const q = [];
      const transmit = (d, i, w) => {
        const L = linkOf(d, i);
        if (!L.up) { if (L.reason !== 'no_cable' || d === srcDev) drops.push({ at: d, ifc: i, reason: L.reason, text: L.text, cable: L.cable || null, culprit: L.culprit || null }); if (L.reason !== 'no_cable') notes.push({ dev: d.id, text: L.text }); return; }
        hops.push({ wave: w, from: { dev: d.id, ifc: i.id }, to: { dev: L.peer.d.id, ifc: L.peer.i.id }, cable: L.cable.id, cableType: L.cable.type, tag: tag || null });
        q.push({ d: L.peer.d, i: L.peer.i, w: w + 1 });
      };
      const first = srcDev.ifaces.find((x) => x.id === srcIfc);
      transmit(srcDev, first, 0);
      const multi = frame.dstMac === BCAST_MAC;
      while (q.length) {
        const { d, i, w } = q.shift();
        if (++guard > 300) { loop = true; break; }
        const kind = TYPES[d.type].kind;
        if (kind === 'host' || kind === 'router') { receivers.push({ dev: d, ifc: i, wave: w }); continue; }
        const key = d.id + ':' + i.id + ':' + frame.id;
        if (seen.has(key)) { loop = true; notes.push({ dev: d.id, text: `عاد الإطار نفسه إلى ${d.name}: توجد حلقة في الوصلات (Loop) فتتضاعف الإطارات ولا يوجد بروتوكول يمنعها هنا.` }); continue; }
        seen.add(key);
        const others = d.ifaces.filter((x) => x !== i);
        if (kind === 'hub') {
          const label = d.type === 'hub' ? `${d.name} (Hub) جهاز في الطبقة الأولى: لا يقرأ العناوين، يعيد إرسال الإشارة من كل منفذ آخر. كل الأجهزة المتصلة به تستقبل الإطار (نطاق تصادم واحد).` : d.type === 'modem' ? `${d.name} (Modem) يحوّل الإشارة بين شكلها الرقمي والشكل المناسب لخط الاتصال (تضمين / فك تضمين) ويمرّرها.` : `${d.name} (Repeater) يقوّي الإشارة ويعيد إرسالها للطرف الآخر ولا يفحص العناوين.`;
          notes.push({ dev: d.id, text: label, role: d.type });
          others.forEach((o) => transmit(d, o, w));
        } else if (kind === 'switch') {
          const isNew = d.macTable[frame.srcMac] === undefined || d.macTable[frame.srcMac] !== i.id;
          d.macTable[frame.srcMac] = i.id;
          let outs, why;
          if (multi) { outs = others; why = 'الوجهة بث عام (Broadcast) فيُرسل الإطار إلى كل المنافذ الأخرى.'; }
          else if (d.macTable[frame.dstMac] !== undefined) {
            const op = d.ifaces.find((x) => x.id === d.macTable[frame.dstMac]);
            if (op === i) { outs = []; why = 'الوجهة خلف المنفذ نفسه الذي جاء منه الإطار فيُتجاهل (تصفية).'; } else { outs = [op]; why = `يعرف أن ${frame.dstMac} خلف المنفذ ${op.id} فيرسله إليه وحده.`; }
          } else { outs = others; why = `لا يعرف أين ${frame.dstMac} بعد فيُغرق الإطار في كل المنافذ الأخرى (Flooding).`; }
          const nm = d.type === 'ap' ? 'نقطة الوصول' : d.type === 'bridge' ? 'الجسر' : 'المبدّل';
          notes.push({ dev: d.id, role: d.type, text: `${nm} ${d.name} (الطبقة الثانية) ${isNew ? `تعلّم أن ${frame.srcMac} خلف المنفذ ${i.id} وسجّله في جدول العناوين، ثم ` : ''}${why}` });
          outs.forEach((o) => transmit(d, o, w));
        } else if (kind === 'firewall') {
          const ip = frame.ip, blocked = ip && d.rules.find((r) => r.action === 'deny' && (!r.proto || r.proto === ip.proto) && (!r.port || r.port === ip.dport) && (!r.src || r.src === ip.src));
          if (blocked) { notes.push({ dev: d.id, role: 'firewall', text: `الجدار الناري ${d.name} طابق الحزمة مع قاعدة المنع (${blocked.proto ? PROTO_AR[blocked.proto] || blocked.proto : 'كل البروتوكولات'}${blocked.port ? ' المنفذ ' + blocked.port : ''}) فأسقطها.` }); drops.push({ at: d, ifc: i, reason: 'fw_block', text: `الجدار الناري ${d.name} منع هذه الحركة حسب قواعده.` }); continue; }
          notes.push({ dev: d.id, role: 'firewall', text: `الجدار الناري ${d.name} فحص الحزمة وطابقها مع القواعد فسمح بمرورها.` });
          others.forEach((o) => transmit(d, o, w));
        }
      }
      if (loop) drops.push({ at: srcDev, reason: 'loop', text: 'توجد حلقة في وصلات المبدّلات/المجمّعات: الإطارات تدور بلا نهاية (عاصفة بث).' });
      return { hops, notes, receivers, drops, loop };
    }

    /* ---------------- simulation context ---------------- */
    function newCtx(src, dst, proto, o) { return { net, src, dst, proto, o: o || {}, steps: [], wave: 0, lat: 0, fail: null, fid: 0, natUsed: false }; }
    const mkFrame = (ctx, f) => Object.assign({ id: ++ctx.fid }, f);
    function pushStep(ctx, s) { const st = Object.assign({ title: '', layer: 'L3', proto: 'data', desc: '', hops: [], notes: [], ok: true, packet: null }, s); const w0 = st.hops.length ? Math.min(...st.hops.map((h) => h.wave)) : 0; st.hops = st.hops.map((h) => Object.assign({}, h, { wave: h.wave - w0 })); ctx.steps.push(st); return st; }
    function setFail(ctx, code, text, devId, fix) { if (!ctx.fail) ctx.fail = { code, text, dev: devId || null, fix: fix || '' }; return false; }
    const DRP = {
      unplugged: (d) => ['unplugged', d.text, d.cable ? d.cable.id : null, 'أعد توصيل الكابل (اضغط على الكابل ثم «وصل الكابل»).'],
      no_cable: (d) => ['no_cable', d.text, d.at.id, 'صِل كابلاً بين الجهاز والشبكة.'],
      dev_off: (d) => ['dev_off', d.text, d.at.id, 'شغّل الجهاز.'],
      peer_off: (d) => ['peer_off', d.text, d.culprit || d.at.id, 'شغّل الجهاز المقابل.'],
      iface_down: (d) => ['iface_down', d.text, d.at.id, 'فعّل المنفذ.'],
      fw_block: (d) => ['fw_block', d.text, d.at.id, 'عدّل قاعدة الجدار الناري أو احذفها.'],
      ssid_mismatch: (d) => ['ssid_mismatch', d.text, d.at.id, 'اجعل اسم الشبكة (SSID) متطابقاً في الجهازين.'],
      loop: (d) => ['loop', d.text, d.at.id, 'أزل الوصلة التي تُنشئ الحلقة.'],
    };
    function failFromDrops(ctx, drops, fallbackText, fallbackDev) {
      const dr = drops.find((x) => x.reason !== 'no_cable') || drops[0];
      if (dr) { const f = DRP[dr.reason] ? DRP[dr.reason](dr) : ['dropped', dr.text, dr.at.id, '']; return setFail(ctx, f[0], f[1], f[2], f[3]); }
      return setFail(ctx, 'no_delivery', fallbackText, fallbackDev, '');
    }

    /* ---- which port / next hop a host or router uses for a destination IP ---- */
    function ownIface(d, ip) { return d.ifaces.find((i) => i.ip === ip && i.up) || null; }
    function route(d, dstIp, ingress) {
      // connected networks first (longest prefix), then static routes, then the default gateway
      const cands = [];
      d.ifaces.forEach((i) => { if (i.ip && i.mask && validMask(i.mask) && sameNet(i.ip, dstIp, i.mask) && (i.ip === dstIp || isHostAddr(dstIp, i.mask)) && i.cable !== undefined) cands.push({ i, nextIp: dstIp, direct: true, p: prefixOf(i.mask) }); });
      d.routes.forEach((r) => { if (validIp(r.net) && validMask(r.mask) && sameNet(r.net, dstIp, r.mask)) { const i = d.ifaces.find((x) => x.ip && x.mask && sameNet(x.ip, r.via, x.mask)); if (i) cands.push({ i, nextIp: r.via, direct: false, p: prefixOf(r.mask) }); } });
      cands.sort((a, b) => b.p - a.p || (b.direct ? 1 : 0) - (a.direct ? 1 : 0));
      if (cands.length) return cands[0];
      if (d.gateway) { const i = d.ifaces.find((x) => x.ip && x.mask && x.up && sameNet(x.ip, d.gateway, x.mask)); if (i) return { i, nextIp: d.gateway, direct: false, p: 0, viaGw: true }; return { err: 'gw_off_net' }; }
      return { err: 'no_route' };
    }

    /* ---- ARP: who owns the next-hop IP on this segment? ---- */
    function resolve(ctx, d, i, ip, label) {
      if (d.arp[ip] && d.arp[ip].ifc === i.id) { return { ok: true, mac: d.arp[ip].mac, cached: true }; }
      const showArp = profile.features.arp;
      const req = mkFrame(ctx, { srcMac: i.mac, dstMac: BCAST_MAC, ethType: 'ARP', arp: { op: 'request', spa: i.ip, tpa: ip } });
      const r1 = l2(ctx, d, i.id, req, 'arp');
      const owners = r1.receivers.filter((r) => r.ifc.ip === ip && r.ifc.up && r.dev.powered);
      const uniq = [...new Set(owners.map((o) => o.dev.id))];
      const title = showArp ? `سؤال ARP: من يملك العنوان ${ip}؟` : `البحث عن عنوان MAC الخاص بـ ${ip}`;
      const st = pushStep(ctx, { title, layer: 'L2', proto: 'arp', desc: showArp ? `يبث ${d.name} إطار ARP Request إلى كل الشبكة ليعرف عنوان MAC الذي يملك ${ip}.` : `قبل الإرسال يجب أن يعرف ${d.name} عنوان MAC (العنوان الفيزيائي) للجهاز ${ip} على هذه الشبكة، فيسأل الجميع بإطار بث.`, hops: r1.hops, notes: r1.notes.slice(), packet: { color: 'arp', label: 'ARP?' }, ok: owners.length > 0 });
      r1.receivers.forEach((r) => { if (r.ifc.ip && r.ifc.ip !== ip) { st.notes.push({ dev: r.dev.id, text: `${r.dev.name} استقبل السؤال لكن العنوان المطلوب ليس عنوانه فتجاهله.` }); } r.dev.arp[i.ip] = r.dev.arp[i.ip] || { mac: i.mac, ifc: r.ifc.id }; });
      if (uniq.length > 1) { st.ok = false; setFail(ctx, 'dup_ip', `ردّ أكثر من جهاز (${uniq.map((u) => dev(u).name).join('، ')}) على العنوان ${ip}: عنوان IP مكرّر في الشبكة فلا يمكن تحديد الجهاز الصحيح.`, uniq[0], 'غيّر عنوان أحد الجهازين ليكون فريداً.'); return { ok: false }; }
      if (!owners.length) {
        st.ok = false; ctx.wave++;
        if (r1.drops.length) failFromDrops(ctx, r1.drops); else setFail(ctx, 'arp_timeout', `لم يردّ أي جهاز على السؤال عن ${ip}. العنوان غير موجود على هذه الشبكة أو أن الجهاز لا يمكن الوصول إليه.`, d.id, `تحقق من أن عنوان ${ip} صحيح وأن الجهاز المقابل في الشبكة نفسها ويعمل.`);
        st.notes.push({ dev: d.id, text: ctx.fail.text });
        return { ok: false };
      }
      const o = owners[0], rep = mkFrame(ctx, { srcMac: o.ifc.mac, dstMac: i.mac, ethType: 'ARP', arp: { op: 'reply', spa: ip, tpa: i.ip } });
      const r2 = l2(ctx, o.dev, o.ifc.id, rep, 'arp');
      const back = r2.receivers.find((r) => r.dev === d);
      pushStep(ctx, { title: showArp ? `ردّ ARP: العنوان ${ip} هو ${o.ifc.mac}` : `وصل الجواب: ${ip} ← ${o.ifc.mac}`, layer: 'L2', proto: 'arp', desc: `${o.dev.name} يرد مباشرة (Unicast) على ${d.name} بعنوان MAC الخاص به.`, hops: r2.hops, notes: [...r2.notes, { dev: o.dev.id, text: `${o.dev.name} عرف أن السؤال عنه فردّ بعنوان MAC الخاص به ${o.ifc.mac}.` }], packet: { color: 'arp', label: 'ARP!' }, ok: !!back });
      if (!back) { failFromDrops(ctx, r2.drops, 'لم يصل ردّ العنوان إلى الجهاز السائل.', o.dev.id); return { ok: false }; }
      d.arp[ip] = { mac: o.ifc.mac, ifc: i.id }; o.dev.arp[i.ip] = { mac: i.mac, ifc: o.ifc.id };
      return { ok: true, mac: o.ifc.mac, owner: o.dev, ownerIfc: o.ifc };
    }

    /* =====================================================================================================
       Layer 3: send one IP packet from `from` to `pkt.dst`, router by router. `ip` = {src,dst,ttl,proto,sport,dport,flags,type}.
       Returns {ok, at, atIfc} (where it arrived) — failures set ctx.fail and mark the step.
       ===================================================================================================== */
    function sendIp(ctx, from, ip, meta) {
      meta = meta || {};
      const title = meta.title || 'إرسال الحزمة', desc = meta.desc || '';
      let cur = from, ingress = null, seg = 0;
      let hops = [], notes = [];
      const flush = (extra) => { const st = pushStep(ctx, Object.assign({ title: seg > 0 ? `${title} — بعد الموجّه (القفزة ${seg + 1})` : title, layer: meta.layer || 'L3', proto: meta.proto || ip.proto, desc: seg > 0 ? 'يعيد الموجّه إرسال الحزمة على الشبكة التالية بإطار جديد (عنوان MAC جديد وعنوان IP كما هو).' : desc, hops: hops.splice(0), notes: notes.splice(0), packet: meta.packet || { color: ip.proto, label: '' }, ok: true }, extra || {})); seg++; return st; };
      const failStep = (msg, devId) => { notes.push({ dev: devId, text: msg }); const st = flush({ ok: false }); st.stop = devId; return st; };
      if (!cur.powered) { setFail(ctx, 'dev_off', `${cur.name} مُطفأ.`, cur.id, 'شغّل الجهاز.'); return { ok: false }; }
      ctx.wave = 0;
      for (let guard = 0; guard < 20; guard++) {
        // --- how does `cur` reach the destination?
        const rt = route(cur, ip.dst, ingress);
        if (rt.err) {
          const router = isRouter(cur);
          const bi = !router && cur.ifaces.find((x) => x.ip && x.mask && validMask(x.mask) && sameNet(x.ip, ip.dst, x.mask) && !isHostAddr(ip.dst, x.mask));
          const msg = bi ? `${ip.dst} هو عنوان ${netAddr(ip.dst, bi.mask) === ipToInt(ip.dst) ? 'الشبكة' : 'البث (Broadcast)'} في شبكة ${cur.name} بقناع ${bi.mask}، وليس عنوان جهاز، فلا يُرسل إليه كجهاز عادي. (القناع صغير جداً أو العنوان خاطئ)` : rt.err === 'no_route'
            ? (router ? `لا يوجد في جدول توجيه ${cur.name} مسار نحو ${ip.dst}: تُسقط الحزمة.` : `${ip.dst} ليس في شبكة ${cur.name} ولا توجد بوابة افتراضية (Default Gateway) لإرسال الحزمة إليها.`)
            : `عنوان البوابة ${cur.gateway} ليس ضمن شبكة ${cur.name} (العنوان أو القناع أو البوابة خاطئة) فلا يستطيع الوصول إليها.`;
          failStep(msg, cur.id);
          setFail(ctx, rt.err === 'no_route' ? (router ? 'no_route' : 'no_gateway') : 'gw_off_net', msg, cur.id, rt.err === 'no_route' ? (router ? 'أضف مساراً ثابتاً أو مساراً افتراضياً في الموجّه.' : 'اضبط البوابة الافتراضية للجهاز.') : 'صحّح عنوان البوابة أو قناع الشبكة ليكونا في شبكة الجهاز نفسها.');
          return { ok: false };
        }
        const egress = rt.i;
        if (!egress.ip) { setFail(ctx, 'no_ip', `${cur.name} ليس له عنوان IP على المنفذ ${egress.id}.`, cur.id, 'اضبط عنوان IP.'); failStep(ctx.fail.text, cur.id); return { ok: false }; }
        // --- MAC of the next hop (ARP; cached after the first time)
        const rs = resolve(ctx, cur, egress, rt.nextIp);
        if (!rs.ok) return { ok: false };
        ctx.wave = 0;
        const frame = mkFrame(ctx, { srcMac: egress.mac, dstMac: rs.mac, ethType: 'IPv4', ip: Object.assign({}, ip) });
        const r = l2(ctx, cur, egress.id, frame, ip.proto);
        notes.push({ dev: cur.id, role: cur.type, text: isRouter(cur) && ingress
          ? `${cur.name} (موجّه) كتب إطاراً جديداً: عنوان MAC المصدر ${egress.mac} والوجهة ${rs.mac}، وبقي عنوان IP للمصدر والوجهة كما هو.`
          : rt.direct ? `${cur.name}: الوجهة ${ip.dst} في شبكتي نفسها، فأرسل الإطار مباشرة إلى عنوان MAC ${rs.mac}.`
          : `${cur.name}: الوجهة ${ip.dst} خارج شبكتي، فأرسل الإطار إلى البوابة ${rt.nextIp} (MAC ${rs.mac}) لتتولى إيصاله.` });
        r.notes.forEach((n) => notes.push(n)); r.hops.forEach((h) => hops.push(h));
        ctx.lat += r.hops.reduce((x, h) => x + (CABLES[h.cableType] ? CABLES[h.cableType].ms : 0.05) + 0.05, 0);
        const rx = r.receivers.find((x) => x.ifc.mac === rs.mac && x.dev.powered);
        if (!rx) { flush({ ok: false }); failFromDrops(ctx, r.drops, 'لم يصل الإطار إلى الجهاز التالي.', cur.id); return { ok: false }; }
        const viaHub = r.hops.some((h) => dev(h.from.dev) && TYPES[dev(h.from.dev).type].kind === 'hub');
        r.receivers.forEach((x) => { if (x !== rx) notes.push({ dev: x.dev.id, text: `${x.dev.name} استقبل الإطار لكن عنوان MAC الوجهة ليس له فتجاهله${viaHub ? ' (ومع ذلك وصلته نسخة من البيانات لأن المجمّع يبثّ للجميع — وهذا عيب المجمّع مقارنة بالمبدّل)' : ''}.` }); });
        const rd = rx.dev, rIfc = rx.ifc, mine = ownIface(rd, ip.dst);
        // --- reverse NAT: a reply addressed to the router's outside address
        if (isRouter(rd) && rd.nat && rd.nat.enabled && rIfc.id === rd.nat.outside) {
          const e = rd.natTable.find((n) => n.proto === ip.proto && n.gIp === ip.dst && (ip.proto === 'icmp' || n.gPort === ip.dport));
          if (e) { ip = Object.assign({}, ip, { dst: e.lIp, dport: ip.proto === 'icmp' ? ip.dport : e.lPort, ttl: ip.ttl - 1 }); notes.push({ dev: rd.id, role: 'router', text: `${rd.name} (NAT) وجد الحزمة العائدة في جدول الترجمة، فأعاد عنوان الوجهة من العنوان العام إلى العنوان الخاص ${e.lIp} ثم وجّهها إلى الشبكة الداخلية.` }); flush(); cur = rd; ingress = rIfc; continue; }
        }
        if (mine) { notes.push({ dev: rd.id, role: rd.type, text: `${rd.name} استقبل الحزمة: العنوان ${ip.dst} هو عنوانه فيسلّمها إلى الطبقات الأعلى.` }); const st = flush(); st.ip = { src: ip.src, dst: ip.dst }; return { ok: true, at: rd, atIfc: rIfc, ip, step: st }; }
        if (!isRouter(rd)) { setFail(ctx, 'not_a_router', `${rd.name} ليس موجّهاً ولا يملك العنوان ${ip.dst}، فلا يستطيع تمرير الحزمة.`, rd.id, 'اجعل البوابة عنوان منفذ موجّه حقيقي.'); failStep(`${rd.name} استقبل الإطار لكن العنوان ${ip.dst} ليس عنوانه وهو ليس موجّهاً، فأسقطه. (هل وُضعت البوابة على جهاز عادي؟)`, rd.id); return { ok: false }; }
        // --- router: TTL, route lookup, NAT
        if (!rIfc.ip) { setFail(ctx, 'no_ip', `منفذ ${rIfc.id} في ${rd.name} بلا عنوان IP.`, rd.id, 'اضبط عنوان IP للمنفذ.'); failStep(ctx.fail.text, rd.id); return { ok: false }; }
        ip = Object.assign({}, ip, { ttl: ip.ttl - 1 });
        if (ip.ttl <= 0 && profile.features.ttl) { setFail(ctx, 'ttl_exceeded', `انتهت قيمة TTL عند ${rd.name}: دارت الحزمة أكثر من اللازم (غالباً حلقة توجيه).`, rd.id, 'صحّح جدول التوجيه.'); failStep(`انتهت قيمة TTL عند ${rd.name} فأسقط الحزمة (TTL يمنع الدوران الأبدي).`, rd.id); return { ok: false }; }
        const next = route(rd, ip.dst, rIfc);
        if (next.err) { setFail(ctx, 'no_route', `لا يعرف ${rd.name} طريقاً إلى ${ip.dst}.`, rd.id, 'أضف مساراً (Route) في الموجّه أو اضبط مساره الافتراضي.'); failStep(`${rd.name} (موجّه) بحث في جدول التوجيه عن ${ip.dst} فلم يجد مساراً فأسقط الحزمة.`, rd.id); return { ok: false }; }
        if (rd.nat && rd.nat.enabled && rd.nat.outside === next.i.id && rd.nat.outside !== rIfc.id && isPrivate(ip.src) && next.i.ip) {
          let e = rd.natTable.find((n) => n.proto === ip.proto && n.lIp === ip.src && n.lPort === ip.sport && n.remote === ip.dst);
          if (!e) { e = { proto: ip.proto, lIp: ip.src, lPort: ip.sport, gIp: next.i.ip, gPort: ip.proto === 'icmp' ? 0 : 1024 + rd.natTable.length + 1, remote: ip.dst }; rd.natTable.push(e); }
          notes.push({ dev: rd.id, role: 'router', text: `${rd.name} (NAT) استبدل عنوان المصدر الخاص ${ip.src} بعنوانه العام ${e.gIp} وسجّل ذلك في جدول الترجمة، لأن العناوين الخاصة لا تُوجَّه في الإنترنت.` });
          ip = Object.assign({}, ip, { src: e.gIp, sport: ip.proto === 'icmp' ? ip.sport : e.gPort }); ctx.natUsed = true;
        }
        notes.push({ dev: rd.id, role: 'router', text: `${rd.name} (موجّه — الطبقة الثالثة) قرأ عنوان IP الوجهة ${ip.dst} وبحث في جدول التوجيه فاختار الخروج من المنفذ ${next.i.id}${next.direct ? ' (الشبكة متصلة به مباشرة)' : ` نحو الموجّه التالي ${next.nextIp}`}، وخفّض TTL إلى ${ip.ttl}.` });
        flush(); cur = rd; ingress = rIfc;
      }
      setFail(ctx, 'too_many_hops', 'تجاوزت الحزمة العدد المسموح من الموجّهات (حلقة توجيه).', cur.id, 'صحّح جدول التوجيه.');
      return { ok: false };
    }

    /* ---- helpers to build the IP header the sender would really use ---- */
    function srcIfaceFor(d, dstIp) { const rt = route(d, dstIp); return rt.i || null; }
    function hostReady(ctx, d) {
      if (!d.powered) { setFail(ctx, 'dev_off', `${d.name} مُطفأ.`, d.id, 'شغّل الجهاز.'); return false; }
      if (!hasIp(d)) { setFail(ctx, 'bad_device', `${d.name} ليس جهاز نهاية.`, d.id); return false; }
      return true;
    }
    function oneWay(ctx, a, b, dstIp, proto, extra, meta) {
      const rt = route(a, dstIp);
      const si = rt.i || a.ifaces.find((i) => i.ip && i.up);
      if (!si || !si.ip) {
        const dhcpWait = a.dhcpClient ? `${a.name} مضبوط على DHCP لكنه لم يحصل على عنوان (لا يوجد خادم DHCP يجيب).` : `${a.name} ليس له عنوان IP.`;
        pushStep(ctx, { title: meta.title, layer: 'L3', proto, notes: [{ dev: a.id, text: dhcpWait }], ok: false }); setFail(ctx, 'no_ip', dhcpWait, a.id, a.dhcpClient ? 'أضف خادم DHCP إلى الشبكة أو اضبط عنواناً يدوياً.' : 'اضبط عنوان IP للجهاز.'); return { ok: false };
      }
      const ip = Object.assign({ src: si.ip, dst: dstIp, ttl: 8, proto }, extra || {}); // TTL 8 (simplified) so a routing loop ends after a few hops in the lab
      const res = sendIp(ctx, a, ip, meta);
      if (res.ok && res.at !== b && b) { /* arrived at someone who owns the address: that is the destination */ }
      return res;
    }

    /* ---- application flows ---- */
    const MAIN = { data: 'data', icmp: 'icmp', tcp: 'tcp', udp: 'udp', dns: 'dns', dhcp: 'dhcp' };
    function findByIp(ip) { for (const d of net.devices) { const i = d.ifaces.find((x) => x.ip === ip); if (i) return { d, i }; } return null; }
    function dstDeviceBy(ctx, target) {
      // target: device id, or an IP, or a host name served by a DNS server the caller can ask
      const byId = dev(target); if (byId) { const ifc = byId.ifaces.find((i) => i.ip) || null; return { dev: byId, ip: ifc ? ifc.ip : null }; }
      if (validIp(target)) { const f = findByIp(target); return { dev: f ? f.d : null, ip: target }; }
      return { dev: null, ip: null, name: target };
    }

    function doData(ctx, a, b, dstIp, port) {
      const R = reachable(ctx, a, b, dstIp, 'data', { req: { sport: 40000, dport: port || 5000 }, rep: { sport: port || 5000 } },
        { title: `إرسال البيانات من ${a.name} إلى ${dstIp}`, desc: 'تُوضع البيانات في حزمة عنوانها IP للمصدر والوجهة، ثم في إطار عنوانه MAC للقفزة التالية.', packet: { color: 'data', label: 'DATA' }, proto: 'data' },
        { title: 'تأكيد الاستلام', desc: 'يرسل المستقبل رسالة تأكيد إلى المرسل، فيمرّ بالمسار العكسي نفسه (ويُفحص إعداد المستقبل أيضاً).', packet: { color: 'data', label: 'OK' }, proto: 'data' });
      if (!R.ok) return false;
      return replyOrFail(ctx, R.dest, a, R.rep(), 'data').ok;
    }
    function reachable(ctx, a, b, dstIp, proto, extra, mf, rf) {
      // request a→b and the answer b→a, both really routed (an asymmetric fault breaks only one direction)
      const req = oneWay(ctx, a, b, dstIp, proto, extra.req, mf);
      if (!req.ok) return { ok: false, stage: 'request' };
      const dest = req.at;
      if (!dest.powered) { setFail(ctx, 'dev_off', `${dest.name} مُطفأ.`, dest.id, 'شغّل الجهاز.'); return { ok: false }; }
      const back = (o2) => oneWay(ctx, dest, a, req.ip.src, proto, Object.assign({}, extra.rep, proto === 'icmp' ? {} : { dport: req.ip.sport }, o2), rf);
      return { ok: true, dest, req, rep: back };
    }
    function replyOrFail(ctx, dest, a, r, proto) {
      if (r.ok) return r;
      const f = ctx.fail; const last = ctx.steps[ctx.steps.length - 1];
      if (f && !/وصل الطلب/.test(f.text)) { f.text = `وصل الطلب إلى ${dest.name} لكن الرد لم يعد إلى ${a.name}: ${f.text}`; if (last) last.notes.push({ dev: dest.id, text: 'الرد لا يعود: ' + f.text }); }
      return r;
    }

    function pingFlow(ctx, a, b, dstIp, o) {
      const R = reachable(ctx, a, b, dstIp, 'icmp', { req: { type: 'echo-request', icmpId: 1 }, rep: { type: 'echo-reply', icmpId: 1 } },
        { title: `ICMP Echo Request من ${a.name} إلى ${dstIp}`, desc: 'أمر ping يرسل طلب صدى (Echo Request) إلى الوجهة ليختبر هل يمكن الوصول إليها.', packet: { color: 'icmp', label: 'Echo؟' }, proto: 'icmp' },
        { title: `ICMP Echo Reply من ${dstIp} إلى ${a.name}`, desc: 'إن وصل الطلب ردّ الجهاز المقابل بـ Echo Reply.', packet: { color: 'icmp', label: 'Echo!' }, proto: 'icmp' });
      if (!R.ok) return false;
      if (!R.dest.icmp) { const st = ctx.steps[ctx.steps.length - 1]; st.notes.push({ dev: R.dest.id, text: `${R.dest.name} مضبوط على تجاهل طلبات ping فلم يرد.` }); setFail(ctx, 'icmp_blocked', `وصل الطلب لكن ${R.dest.name} لا يرد على ping (مغلق من إعداداته).`, R.dest.id, 'فعّل الرد على ICMP في الجهاز المقابل.'); return false; }
      const rp = replyOrFail(ctx, R.dest, a, R.rep(), 'icmp'); return rp.ok;
    }
    function tcpFlow(ctx, a, b, dstIp, port, label, o) {
      const mk = (flags, dir) => ({ title: label[flags], desc: label[flags + '_d'], packet: { color: 'tcp', label: flags }, proto: 'tcp', layer: 'L4' });
      const R = reachable(ctx, a, b, dstIp, 'tcp', { req: { sport: 49152, dport: port, flags: 'SYN' }, rep: { sport: port, dport: 49152, flags: 'SYN-ACK' } }, mk('SYN'), mk('SYN-ACK'));
      if (!R.ok) return false;
      if (!R.dest.ports.tcp.includes(port)) { R.rep({ flags: 'RST' }); const last = ctx.steps[ctx.steps.length - 1]; if (last) { last.title = `رفض الاتصال (RST) من ${R.dest.name}`; last.desc = `لا يوجد برنامج يستمع على المنفذ ${port} في ${R.dest.name}، فيرد بإعادة ضبط الاتصال (RST).`; last.ok = false; } setFail(ctx, 'port_closed', `${R.dest.name} رفض الاتصال: المنفذ TCP ${port} مغلق (لا توجد خدمة تستمع عليه).`, R.dest.id, `شغّل الخدمة على المنفذ ${port} في الخادم.`); return false; }
      const sa = replyOrFail(ctx, R.dest, a, R.rep({ flags: 'SYN-ACK' }), 'tcp'); if (!sa.ok) return false;
      const ack = oneWay(ctx, a, R.dest, dstIp, 'tcp', { sport: 49152, dport: port, flags: 'ACK' }, mk('ACK')); if (!ack.ok) return false;
      const data = oneWay(ctx, a, R.dest, dstIp, 'tcp', { sport: 49152, dport: port, flags: 'PSH' }, { title: 'إرسال البيانات (TCP)', desc: 'بعد اكتمال المصافحة الثلاثية تُرسل البيانات داخل الاتصال الموثوق.', packet: { color: 'tcp', label: 'DATA' }, proto: 'tcp', layer: 'L4' }); if (!data.ok) return false;
      const dack = oneWay(ctx, R.dest, a, R.req.ip.src, 'tcp', { sport: port, dport: R.req.ip.sport, flags: 'ACK' }, { title: 'تأكيد استلام البيانات (ACK)', desc: 'يؤكد المستقبل وصول البيانات، وهذا ما يجعل TCP موثوقاً.', packet: { color: 'tcp', label: 'ACK' }, proto: 'tcp', layer: 'L4' });
      return dack.ok;
    }
    function udpFlow(ctx, a, b, dstIp, port, o) {
      const R = reachable(ctx, a, b, dstIp, 'udp', { req: { sport: 50000, dport: port }, rep: { sport: port, dport: 50000 } },
        { title: `إرسال Datagram (UDP) إلى ${dstIp}:${port}`, desc: 'UDP يرسل الرسالة فوراً بلا مصافحة ولا تأكيد استلام.', packet: { color: 'udp', label: 'UDP' }, proto: 'udp', layer: 'L4' },
        { title: 'ردّ UDP', desc: 'الرد الذي يرسله التطبيق على الجهة الأخرى.', packet: { color: 'udp', label: 'UDP' }, proto: 'udp', layer: 'L4' });
      if (!R.ok) return false;
      if (!R.dest.ports.udp.includes(port)) { setFail(ctx, 'port_closed', `وصلت الرسالة إلى ${R.dest.name} لكن لا توجد خدمة UDP على المنفذ ${port}، فأُهملت (UDP لا يعلم المرسل بذلك إلا برسالة خطأ).`, R.dest.id, `شغّل الخدمة على المنفذ UDP ${port}.`); const last = ctx.steps[ctx.steps.length - 1]; if (last) { last.ok = false; last.notes.push({ dev: R.dest.id, text: ctx.fail.text }); } return false; }
      if (o && o.noReply) return true;
      const rp = replyOrFail(ctx, R.dest, a, R.rep(), 'udp'); return rp.ok;
    }
    function dnsLookup(ctx, a, name) {
      if (!a.dns) { pushStep(ctx, { title: `تحويل الاسم ${name} إلى عنوان`, layer: 'L7', proto: 'dns', notes: [{ dev: a.id, text: `${a.name} لا يملك عنوان خادم DNS، فلا يستطيع تحويل الاسم إلى عنوان IP.` }], ok: false }); setFail(ctx, 'no_dns', `لم يُضبط خادم DNS في ${a.name}.`, a.id, 'اضبط عنوان خادم DNS في إعدادات الجهاز.'); return null; }
      const srv = findByIp(a.dns);
      const q = udpFlowDns(ctx, a, srv, name); return q;
    }
    function udpFlowDns(ctx, a, srv, name) {
      const dstIp = a.dns;
      const R = reachable(ctx, a, srv && srv.d, dstIp, 'udp', { req: { sport: 53000, dport: 53 }, rep: { sport: 53, dport: 53000 } },
        { title: `سؤال DNS: ما عنوان ${name}؟`, desc: 'يسأل الجهاز خادم DNS (على المنفذ UDP 53) لتحويل الاسم إلى عنوان IP.', packet: { color: 'dns', label: 'DNS?' }, proto: 'dns', layer: 'L7' },
        { title: `ردّ DNS: عنوان ${name}`, desc: 'يرد الخادم بالعنوان المسجّل لهذا الاسم.', packet: { color: 'dns', label: 'DNS!' }, proto: 'dns', layer: 'L7' });
      if (!R.ok) { const f = ctx.fail; if (f) f.text = `تعذّر الوصول إلى خادم DNS ${dstIp}: ${f.text}`; return null; }
      const rec = R.dest.dnsRecords[String(name).toLowerCase()];
      const last = ctx.steps[ctx.steps.length - 1];
      if (!R.dest.ports.udp.includes(53)) { last.ok = false; last.notes.push({ dev: R.dest.id, text: `${R.dest.name} لا يعمل عليه DNS (المنفذ 53).` }); setFail(ctx, 'dns_down', `${R.dest.name} ليس خادم DNS (لا توجد خدمة على المنفذ 53).`, R.dest.id, 'شغّل خدمة DNS على الخادم.'); return null; }
      const rp = replyOrFail(ctx, R.dest, a, R.rep(), 'dns'); if (!rp.ok) return null;
      const ls = ctx.steps[ctx.steps.length - 1];
      if (!rec) { ls.ok = false; ls.notes.push({ dev: R.dest.id, text: `الخادم لا يملك سجلاً للاسم ${name} فردّ بأنه غير موجود (NXDOMAIN).` }); setFail(ctx, 'nxdomain', `خادم DNS لا يعرف الاسم «${name}».`, R.dest.id, 'أضف سجلاً للاسم في خادم DNS أو تأكد من كتابته.'); return null; }
      ls.notes.push({ dev: R.dest.id, role: 'server', text: `${R.dest.name} (خادم DNS) وجد السجل ${name} ← ${rec} وأعاده للسائل.` });
      return rec;
    }
    function dhcpFlow(ctx, a) {
      const i = a.ifaces.find((x) => x.kind === 'eth') || a.ifaces[0];
      const disc = mkFrame(ctx, { srcMac: i.mac, dstMac: BCAST_MAC, ethType: 'IPv4', ip: { src: '0.0.0.0', dst: '255.255.255.255', proto: 'udp', sport: 68, dport: 67, ttl: 64 } });
      const r = l2(ctx, a, i.id, disc, 'dhcp');
      const servers = r.receivers.filter((x) => x.dev !== a && x.dev.powered && x.dev.dhcpServer && x.dev.dhcpServer.enabled && x.ifc.ip && (!x.dev.dhcpServer.iface || x.dev.dhcpServer.iface === x.ifc.id));
      pushStep(ctx, { title: 'DHCP Discover: من يعطيني عنواناً؟', layer: 'L7', proto: 'dhcp', desc: 'الجهاز بلا عنوان، فيبث رسالة Discover إلى كل الشبكة (من 0.0.0.0 إلى 255.255.255.255) بحثاً عن خادم DHCP.', hops: r.hops, notes: r.notes, packet: { color: 'dhcp', label: 'DISCOVER' }, ok: servers.length > 0 });
      if (!servers.length) { const real = r.drops.filter((x) => x.reason !== 'no_cable' || x.at === a); if (real.length) failFromDrops(ctx, real, 'لم يردّ أي خادم DHCP.', a.id); if (!ctx.fail) setFail(ctx, 'no_dhcp', 'لم يردّ أي خادم DHCP على الشبكة.', a.id, 'أضف خادم DHCP (خادم أو موجّه) إلى الشبكة نفسها.'); a.lease = null; const apipa = `169.254.${(Math.abs(hash(a.id)) % 250) + 1}.${(Math.abs(hash(a.name)) % 250) + 1}`; if (a.dhcpClient) { i.ip = apipa; i.mask = '255.255.0.0'; } ctx.steps[ctx.steps.length - 1].notes.push({ dev: a.id, text: `لم يصل رد فاختار ${a.name} عنواناً تلقائياً خاصاً ${apipa} (APIPA) لا يصلح للتواصل خارج الشبكة المحلية.` }); return false; }
      const sv = servers[0], cfg = sv.dev.dhcpServer;
      const used = new Set(net.devices.flatMap((d) => d.ifaces.map((x) => x.ip)).filter(Boolean));
      let lease = null; const s = ipToInt(cfg.start), e = ipToInt(cfg.end);
      for (let n = s; n <= e; n++) { const c = intToIp(n); if (!used.has(c) && c !== sv.ifc.ip) { lease = c; break; } }
      if (!lease) { setFail(ctx, 'pool_empty', `نفدت العناوين في مجموعة DHCP لدى ${sv.dev.name}.`, sv.dev.id, 'وسّع مجال العناوين في خادم DHCP.'); ctx.steps[ctx.steps.length - 1].ok = false; return false; }
      const offer = mkFrame(ctx, { srcMac: sv.ifc.mac, dstMac: i.mac, ethType: 'IPv4', ip: { src: sv.ifc.ip, dst: lease, proto: 'udp', sport: 67, dport: 68, ttl: 64 } });
      const r2 = l2(ctx, sv.dev, sv.ifc.id, offer, 'dhcp');
      pushStep(ctx, { title: `DHCP Offer ثم Request ثم Ack: العنوان ${lease}`, layer: 'L7', proto: 'dhcp', desc: 'يعرض الخادم عنواناً (Offer)، فيطلبه الجهاز (Request)، فيؤكده الخادم (Ack) مع القناع والبوابة وخادم DNS.', hops: r2.hops, notes: [...r2.notes, { dev: sv.dev.id, role: 'server', text: `${sv.dev.name} (خادم DHCP) أعار ${a.name} العنوان ${lease} والقناع ${cfg.mask}${cfg.gw ? ' والبوابة ' + cfg.gw : ''}${cfg.dns ? ' وخادم DNS ' + cfg.dns : ''}.` }], packet: { color: 'dhcp', label: 'OFFER' }, ok: true });
      i.ip = lease; i.mask = cfg.mask; if (cfg.gw) a.gateway = cfg.gw; if (cfg.dns) a.dns = cfg.dns; a.lease = { ip: lease, from: sv.dev.id }; a.arp = {};
      return true;
    }
    const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };

    /* ---- the entry point the UI calls ---- */
    function simulate(req) {
      const a = dev(req.src); const proto = req.proto || 'data';
      const ctx = newCtx(a, req.dst, proto, req);
      const out = { ok: false, proto, src: a ? a.id : null, dst: req.dst, steps: ctx.steps, fail: null, summary: '', latencyMs: 0, natTable: [], request: req };
      if (!a) { out.fail = { code: 'no_src', text: 'اختر الجهاز المرسل.' }; out.summary = out.fail.text; return out; }
      if (!profile.protocols.includes(proto === 'ping' ? 'ping' : proto === 'web' ? 'web' : proto)) { out.fail = { code: 'not_in_book', text: 'هذا النوع من الاتصال غير مشروح في كتاب مرحلتك.' }; out.summary = out.fail.text; return out; }
      if (!hostReady(ctx, a)) { out.fail = ctx.fail; out.summary = ctx.fail.text; return out; }
      let ok = false;
      const need = (v) => { if (!v) { setFail(ctx, 'no_dst', 'اختر الجهاز المستقبل.'); return false; } return true; };
      if (proto === 'dhcp') ok = dhcpFlow(ctx, a);
      else if (proto === 'dns') { const r = dnsLookup(ctx, a, String(req.dst || '')); ok = !!r; if (r) out.resolved = r; }
      else {
        let target = dstDeviceBy(ctx, req.dst);
        let dstIp = target.ip, label = req.dst;
        if ((proto === 'web' || (!target.dev && !validIp(req.dst))) && req.dst) {
          // a host name: resolve through DNS first (real UDP exchange)
          const nm = proto === 'web' && target.dev ? null : String(req.dst);
          if (nm && !validIp(nm)) { if (!profile.features.dns) { setFail(ctx, 'not_in_book', 'استخدام الأسماء (DNS) غير مشروح في كتاب مرحلتك: اختر جهازاً أو عنوان IP.'); } else { dstIp = dnsLookup(ctx, a, nm); if (dstIp) target = { dev: (findByIp(dstIp) || {}).d || null, ip: dstIp }; } }
        }
        if (!ctx.fail && need(dstIp || req.dst)) {
          if (!dstIp) setFail(ctx, 'no_dst', 'الجهاز المستقبل ليس له عنوان IP: اضبط عنوانه أولاً.', target.dev && target.dev.id, 'اضبط عنوان IP للجهاز المستقبل.');
          else if (proto === 'data') ok = doData(ctx, a, target.dev, dstIp, req.port);
          else if (proto === 'ping') ok = pingFlow(ctx, a, target.dev, dstIp);
          else if (proto === 'udp') ok = udpFlow(ctx, a, target.dev, dstIp, req.port || 53);
          else if (proto === 'tcp' || proto === 'web') {
            const port = proto === 'web' ? 80 : (req.port || 80);
            const tl = { SYN: `المصافحة 1/3: SYN من ${a.name}`, SYN_d: 'يطلب الجهاز فتح اتصال TCP ويرسل رقماً تسلسلياً ابتدائياً.', 'SYN-ACK': 'المصافحة 2/3: SYN-ACK من الخادم', 'SYN-ACK_d': 'يوافق الخادم على الاتصال ويرسل رقمه التسلسلي.', ACK: 'المصافحة 3/3: ACK', ACK_d: 'يؤكد الجهاز فيكتمل الاتصال.' };
            ok = tcpFlow(ctx, a, target.dev, dstIp, port, tl);
            if (ok && proto === 'web') { const st = ctx.steps[ctx.steps.length - 1]; st.title = 'استجابة الخادم (صفحة الويب)'; }
          }
        }
      }
      out.ok = !!ok && !ctx.fail; out.fail = out.ok ? null : (ctx.fail || { code: 'failed', text: 'فشل الاتصال.' });
      out.latencyMs = Math.round(ctx.lat * 100) / 100;
      out.natTable = net.devices.filter((d) => d.nat && d.natTable.length).map((d) => ({ dev: d.id, entries: d.natTable.slice() }));
      const lastBad = ctx.steps.filter((s) => !s.ok).pop(); if (lastBad && !out.ok) { out.failStep = ctx.steps.indexOf(lastBad); }
      out.summary = out.ok ? summaryOf(ctx, out) : `فشل: ${out.fail.text}${out.fail.fix ? ' ← الحل: ' + out.fail.fix : ''}`;
      out.path = mainPath(out); out.devicesOnPath = devicesOnPath(out);
      return out;
    }
    function summaryOf(ctx, out) {
      const d = dev(out.dst) || (findByIp(out.dst) || {}).d; const nm = d ? d.name : out.dst;
      const p = { data: 'وصلت البيانات', ping: 'نجح ping (وصل الطلب وعاد الرد)', tcp: 'اكتمل اتصال TCP وانتقلت البيانات', udp: 'وصلت رسالة UDP', web: 'فُتحت صفحة الويب (DNS ثم TCP ثم الاستجابة)', dns: 'تمت ترجمة الاسم' }[out.proto] || 'نجح الاتصال';
      return `${p}: ${out.src ? dev(out.src).name : ''} ← ${nm} ${out.latencyMs ? '(زمن تقديري ' + out.latencyMs + ' ms)' : ''}`;
    }
    function mainPath(out) { const p = []; out.steps.forEach((s) => { if (s.proto === 'arp') return; s.hops.forEach((h) => { if (!p.length || p[p.length - 1] !== h.from.dev) p.push(h.from.dev); if (p[p.length - 1] !== h.to.dev) p.push(h.to.dev); }); }); return p.filter((x, i) => i === 0 || x !== p[i - 1]); }
    function devicesOnPath(out) {
      const seen = new Map();
      out.steps.forEach((s) => s.notes.forEach((n) => { const d = dev(n.dev); if (!d) return; if (!seen.has(d.id)) seen.set(d.id, { id: d.id, name: d.name, type: d.type, role: ROLE_AR[d.type], notes: [] }); const e = seen.get(d.id); if (e.notes.length < 6 && !e.notes.includes(n.text)) e.notes.push(n.text); }));
      return [...seen.values()];
    }
    const ROLE_AR = { pc: 'جهاز نهاية: يبني الحزمة ويستقبلها', laptop: 'جهاز نهاية', server: 'خادم: يقدّم خدمة للأجهزة', hub: 'الطبقة 1: يكرّر الإشارة على كل المنافذ', switch: 'الطبقة 2: يوجّه الإطارات حسب عنوان MAC', bridge: 'الطبقة 2: يربط جزأين ويفصل بينهما حسب MAC', repeater: 'الطبقة 1: يقوّي الإشارة', modem: 'يحوّل الإشارة لخط الاتصال', router: 'الطبقة 3: يوجّه الحزم بين الشبكات حسب IP', ap: 'يربط الأجهزة اللاسلكية بالشبكة السلكية', firewall: 'يسمح أو يمنع الحركة حسب قواعد', internet: 'خادم في الإنترنت' };

    /* ---- configuration problems the student can see before running anything ---- */
    function check() {
      const out = [];
      net.devices.forEach((d) => d.ifaces.forEach((i) => {
        if (!hasIp(d) || !i.cable) return;
        if (i.ip && !i.mask) out.push({ dev: d.id, level: 'warn', text: `${d.name}: العنوان ${i.ip} بلا قناع شبكة.` });
        if (i.ip && i.mask && validMask(i.mask) && !isHostAddr(i.ip, i.mask)) out.push({ dev: d.id, level: 'warn', text: `${d.name}: العنوان ${i.ip} هو عنوان الشبكة أو البث في هذا القناع ولا يصلح لجهاز.` });
        if (!i.ip && isHost(d) && !d.dhcpClient) out.push({ dev: d.id, level: 'info', text: `${d.name}: لم يُضبط له عنوان IP بعد.` });
      }));
      const ips = {}; net.devices.forEach((d) => d.ifaces.forEach((i) => { if (i.ip) (ips[i.ip] = ips[i.ip] || []).push(d); }));
      Object.keys(ips).forEach((ip) => { const ds = [...new Set(ips[ip].map((d) => d.id))]; if (ds.length > 1) out.push({ dev: ds[0], level: 'warn', text: `العنوان ${ip} مكرّر في أكثر من جهاز (${ds.map((x) => dev(x).name).join('، ')}).` }); });
      return out;
    }

    /* ---- save / load ---- */
    function toJSON() { return JSON.parse(JSON.stringify({ slug: profile.slug, seq: net.seq, devices: net.devices, cables: net.cables })); }
    function load(j) { net.devices = (j.devices || []).filter((d) => TYPES[d.type]); net.cables = (j.cables || []).filter((c) => dev(c.a.dev) && dev(c.b.dev)); net.seq = j.seq || net.devices.length + net.cables.length; net.devices.forEach((d) => { d.arp = d.arp || {}; d.macTable = d.macTable || {}; d.natTable = d.natTable || []; }); return net; }

    Object.assign(net, { addDevice, removeDevice, connect, removeCable, setIface, setGateway, setPower, setCableUp, clearTables, simulate, check, toJSON, load, linkOf, route });
    return net;
  }

  return { create, PROFILES, FREE, TYPES, CABLES, ROLE_PROTO: PROTO_AR, ip: { toInt: ipToInt, fromInt: intToIp, valid: validIp, validMask, prefix: prefixOf, fromPrefix: maskFromPrefix, net: netAddr, same: sameNet, broadcast: bcastAddr, isHost: isHostAddr, isPrivate }, BCAST_MAC };
});
