/* NetLab — interactive networking workspace (2D). The student adds devices, wires them, configures addresses, then runs a real test
   (data / ping / TCP / UDP / DNS / DHCP / web). NetSim computes the result; this file only draws it:
   packets travel the hops NetSim returned, the step list explains each device's role, and failures point at the real cause.
   Shared by the web preview and the Flutter WebView. */
(function (g) {
  'use strict';
  const NS = (g.NetLab = g.NetLab || {});
  const N = g.NetSim;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const W = 400, H = 330, WAVE = 700, HOLD = 650;

  const GLYPH = {
    pc: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
    laptop: '<rect x="5" y="5" width="14" height="10" rx="1"/><path d="M2 19h20l-2-4H4z"/>',
    server: '<rect x="4" y="3" width="16" height="6" rx="1"/><rect x="4" y="11" width="16" height="6" rx="1"/><path d="M8 6h.01M8 14h.01M7 20h10"/>',
    hub: '<rect x="3" y="8" width="18" height="8" rx="1.5"/><path d="M6 12h.01M10 12h.01M14 12h.01M18 12h.01M12 3v5M12 16v5"/>',
    switch: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 12h.01M9 12h.01M12 12h.01M15 12h.01M18 12h.01M7 5l-3 3M17 5l3 3"/>',
    bridge: '<path d="M3 17c3-8 15-8 18 0M3 17h18M7 17v-4M12 17v-6M17 17v-4"/>',
    repeater: '<path d="M3 12h4l2-5 3 10 3-8 2 3h4"/>',
    modem: '<rect x="3" y="11" width="18" height="7" rx="1.5"/><path d="M7 15h.01M11 15h.01M8 11V6M14 11V4"/>',
    router: '<circle cx="12" cy="12" r="8"/><path d="M12 6v12M6 12h12M9 9l-2-2M15 9l2-2M9 15l-2 2M15 15l2 2"/>',
    ap: '<path d="M12 20v-6"/><circle cx="12" cy="12" r="2"/><path d="M7.5 7.5a6.4 6.4 0 000 9M16.5 7.5a6.4 6.4 0 010 9M4.5 4.5a10.6 10.6 0 000 15M19.5 4.5a10.6 10.6 0 010 15"/>',
    firewall: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M3 14h18M9 4v5M15 9v5M9 14v6"/>',
    internet: '<path d="M7 18a4 4 0 010-8 5 5 0 019.6-1A4 4 0 0117 18z"/>',
  };
  const PROTO_AR = { data: 'إرسال بيانات', ping: 'اختبار الاتصال (ping)', tcp: 'اتصال TCP', udp: 'رسالة UDP', dns: 'ترجمة اسم (DNS)', dhcp: 'طلب عنوان (DHCP)', web: 'فتح موقع (DNS + TCP)' };
  const PCOL = { arp: '#fbbf24', icmp: '#34d399', tcp: '#60a5fa', udp: '#a78bfa', dns: '#f472b6', dhcp: '#fb923c', data: '#22d3ee' };
  const LAYERS = { L2: 'الطبقة 2', L3: 'الطبقة 3', L4: 'الطبقة 4', L7: 'التطبيق' };

  /* ---------------- example networks (only devices the stage's book teaches) ---------------- */
  function presets(profile) {
    const f = profile.features, has = (t) => profile.devices.includes(t);
    const P = [];
    const H = (net, type, name, x, y, ip, gw, mask) => { const d = net.addDevice(type, { name, x, y }).dev; if (ip) net.setIface(d.id, d.ifaces[0].id, { ip, mask: mask || '255.255.255.0' }); if (gw) net.setGateway(d.id, gw); return d; };
    const L = (net, a, b, o) => net.connect(a.id, b.id, o);
    P.push({ id: 'lan', title: 'شبكة محلية نجمية (مبدّل)', build: (net) => { const sw = net.addDevice('switch', { name: 'Switch', x: 200, y: 150 }).dev; [['PC1', 60, 60, '192.168.1.10'], ['PC2', 340, 60, '192.168.1.11'], ['PC3', 60, 250, '192.168.1.12'], ['Server', 340, 250, '192.168.1.2', 'server']].forEach(([n, x, y, ip, t]) => L(net, H(net, t || 'pc', n, x, y, ip), sw)); return { src: 'PC1', dst: 'PC2' }; } });
    if (has('hub')) P.push({ id: 'hub', title: 'المجمّع (Hub) مقابل المبدّل', build: (net) => { const hb = net.addDevice('hub', { name: 'Hub', x: 200, y: 150 }).dev; [['PC1', 60, 70, '10.0.0.1'], ['PC2', 340, 70, '10.0.0.2'], ['PC3', 200, 270, '10.0.0.3']].forEach(([n, x, y, ip]) => L(net, H(net, 'pc', n, x, y, ip, null, '255.255.255.0'), hb)); return { src: 'PC1', dst: 'PC2' }; } });
    if (has('router')) P.push({ id: 'routed', title: 'شبكتان يربطهما موجّه', build: (net) => {
      const s1 = net.addDevice('switch', { name: 'SW1', x: 90, y: 165 }).dev, s2 = net.addDevice('switch', { name: 'SW2', x: 310, y: 165 }).dev, r = net.addDevice('router', { name: 'R1', x: 200, y: 165 }).dev;
      net.setIface(r.id, 'g0/0', { ip: '192.168.1.1', mask: '255.255.255.0' }); net.setIface(r.id, 'g0/1', { ip: '192.168.2.1', mask: '255.255.255.0' });
      L(net, r, s1, { aIfc: 'g0/0' }); L(net, r, s2, { aIfc: 'g0/1' });
      L(net, H(net, 'pc', 'PC1', 40, 60, '192.168.1.10', '192.168.1.1'), s1); L(net, H(net, 'pc', 'PC2', 40, 270, '192.168.1.11', '192.168.1.1'), s1);
      L(net, H(net, 'pc', 'PC3', 360, 60, '192.168.2.10', '192.168.2.1'), s2); L(net, H(net, 'pc', 'PC4', 360, 270, '192.168.2.11', '192.168.2.1'), s2);
      return { src: 'PC1', dst: 'PC3' }; } });
    if (f.nat && has('router') && has('internet')) P.push({ id: 'nat', title: 'الوصول إلى الإنترنت عبر NAT', build: (net) => {
      const sw = net.addDevice('switch', { name: 'SW', x: 90, y: 165 }).dev, r = net.addDevice('router', { name: 'R1', x: 200, y: 165 }).dev, w = net.addDevice('internet', { name: 'Web', x: 340, y: 165 }).dev;
      net.setIface(r.id, 'g0/0', { ip: '192.168.1.1', mask: '255.255.255.0' }); net.setIface(r.id, 'g0/1', { ip: '203.0.113.2', mask: '255.255.255.0' }); r.nat = { enabled: false, outside: 'g0/1' };
      L(net, r, sw, { aIfc: 'g0/0' }); L(net, r, w, { aIfc: 'g0/1' });
      L(net, H(net, 'pc', 'PC1', 40, 70, '192.168.1.10', '192.168.1.1'), sw); L(net, H(net, 'pc', 'PC2', 40, 260, '192.168.1.11', '192.168.1.1'), sw);
      return { src: 'PC1', dst: 'Web', hint: 'جرّب الإرسال والـNAT متوقف، ثم فعّل NAT من إعدادات الموجّه وأعد المحاولة.' }; } });
    if (f.dhcp) P.push({ id: 'dhcp', title: 'DHCP و DNS في شبكة', build: (net) => {
      const sw = net.addDevice('switch', { name: 'SW', x: 200, y: 160 }).dev, s = H(net, 'server', 'Server', 340, 60, '192.168.1.2');
      s.dhcpServer = { enabled: true, start: '192.168.1.100', end: '192.168.1.120', mask: '255.255.255.0', gw: '192.168.1.1', dns: '192.168.1.2' }; s.ports = { tcp: [80], udp: [53] }; s.dnsRecords = { 'www.school.edu': '192.168.1.2' };
      L(net, s, sw); [['PC1', 60, 70], ['PC2', 60, 260]].forEach(([n, x, y]) => { const p = H(net, 'pc', n, x, y); p.dhcpClient = true; L(net, p, sw); });
      return { src: 'PC1', dst: '', proto: 'dhcp', hint: 'ابدأ بطلب عنوان DHCP من PC1، ثم افتح الموقع www.school.edu.' }; } });
    else if (f.dns && has('server')) P.push({ id: 'dns', title: 'خادم ويب و DNS', build: (net) => {
      const sw = net.addDevice('switch', { name: 'SW', x: 200, y: 160 }).dev, s = H(net, 'server', 'Server', 340, 60, '192.168.1.2'); s.ports = { tcp: [80], udp: [53] }; s.dnsRecords = { 'www.school.edu': '192.168.1.2' };
      L(net, s, sw); [['PC1', 60, 70], ['PC2', 60, 260]].forEach(([n, x, y], i) => { const p = H(net, 'pc', n, x, y, '192.168.1.' + (10 + i)); p.dns = '192.168.1.2'; L(net, p, sw); });
      return { src: 'PC1', dst: 'www.school.edu', proto: 'web' }; } });
    if (f.firewall && has('firewall') && f.tcp) P.push({ id: 'fw', title: 'الجدار الناري يمنع الويب', build: (net) => {
      const fw = net.addDevice('firewall', { name: 'FW', x: 200, y: 165 }).dev, c = H(net, 'pc', 'PC1', 60, 165, '10.1.1.10'), s = H(net, 'server', 'Server', 340, 165, '10.1.1.20'); s.ports = { tcp: [80], udp: [53] };
      L(net, c, fw, { bIfc: 'inside' }); L(net, fw, s, { aIfc: 'outside' });
      return { src: 'PC1', dst: 'Server', proto: 'tcp', hint: 'جرّب اتصال TCP على المنفذ 80، ثم اختر الجدار الناري وأضف قاعدة «امنع الويب» وأعد التجربة.' }; } });
    if (f.wifi && has('ap')) P.push({ id: 'wifi', title: 'شبكة لاسلكية (نقطة وصول)', build: (net) => {
      const sw = net.addDevice('switch', { name: 'SW', x: 200, y: 240 }).dev, ap = net.addDevice('ap', { name: 'AP', x: 200, y: 110 }).dev, lap = net.addDevice('laptop', { name: 'Laptop', x: 60, y: 60 }).dev, srv = H(net, 'server', 'Server', 340, 270, '192.168.1.2');
      net.setIface(lap.id, 'wlan0', { ip: '192.168.1.20', mask: '255.255.255.0' }); net.connect(ap.id, sw.id, { aIfc: 'lan' }); net.connect(ap.id, lap.id, { type: 'wifi' }); L(net, srv, sw);
      return { src: 'Laptop', dst: 'Server', proto: profile.protocols.includes('ping') ? 'ping' : 'data' }; } });
    return P;
  }

  /* ---------------- mount ---------------- */
  NS.mount = function (root, o) {
    o = o || {};
    const profile = N.PROFILES[o.slug] || N.FREE;
    const net = N.create({ profile });
    const KEY = 'cyberlab_netlab_' + (o.slug || 'free');
    const S = { sel: null, mode: 'move', linkFrom: null, cableType: 'utp', result: null, tl: null, t: 0, playing: false, speed: 1, done: true, faults: [], test: { src: '', dst: '', proto: profile.protocols[0], port: '' }, dirty: false, ai: false, preset: null, tab: 'cfg', stepOpen: -1 };
    const uid = () => Math.random().toString(36).slice(2, 8);
    let chat = null, raf = 0, lastT = 0;

    root.classList.add('nl'); root.innerHTML = css() + `
      <div class="nl-top"><b>مختبر الشبكات</b><small>${esc(profile.book ? 'مبني على كتاب «' + profile.book + '»' : 'وضع حر')}</small></div>
      <div class="nl-bar" role="toolbar" aria-label="الأجهزة والأدوات">
        <div class="nl-pal" id="nl-pal"></div>
        <div class="nl-tools">
          <button type="button" class="nl-b" id="nl-link" aria-pressed="false">🔌 وصل كابل</button>
          <select id="nl-ctype" class="nl-in" aria-label="نوع الكابل"></select>
          <button type="button" class="nl-b" id="nl-del">🗑 حذف المحدد</button>
          <select id="nl-pre" class="nl-in" aria-label="أمثلة جاهزة"><option value="">أمثلة جاهزة…</option></select>
          <button type="button" class="nl-b" id="nl-clr">مسح الشبكة</button>
        </div>
      </div>
      <div class="nl-cv"><svg id="nl-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="مساحة العمل: الأجهزة والكابلات"><rect width="${W}" height="${H}" fill="transparent"/><g id="nl-cab"></g><g id="nl-dev"></g><g id="nl-pk"></g></svg>
        <div class="nl-hint" id="nl-hint"></div></div>
      <div class="nl-warn" id="nl-warn" hidden></div>
      <section class="nl-card" id="nl-sel" aria-live="polite"></section>
      <section class="nl-card" id="nl-test"></section>
      <section class="nl-card" id="nl-play" hidden></section>
      <section class="nl-card" id="nl-res" hidden aria-live="polite"></section>
      <section class="nl-card" id="nl-flt"></section>
      <section class="nl-card nl-aiwrap" id="nl-ai" hidden></section>`;
    const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
    const dev = (id) => net.dev(id);
    const svg = $('#nl-svg');
    const emit = (e) => { try { o.onEvent && o.onEvent(e); } catch (_) {} };

    /* ---------- palette / toolbar ---------- */
    $('#nl-pal').innerHTML = profile.devices.map((t) => `<button type="button" class="nl-p" data-add="${t}" aria-label="أضف ${esc(N.TYPES[t].ar)}"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${GLYPH[t]}</svg><span>${esc(N.TYPES[t].ar.replace(/ \(.*\)/, ''))}</span></button>`).join('');
    $('#nl-ctype').innerHTML = Object.keys(N.CABLES).filter((k) => k !== 'wifi' || profile.features.wifi).map((k) => `<option value="${k}">${esc(N.CABLES[k].ar)}</option>`).join('');
    const PRE = presets(profile); $('#nl-pre').innerHTML += PRE.map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join('');

    /* ---------- drawing ---------- */
    const pos = (d) => ({ x: d.x, y: d.y });
    const ipLine = (d) => { const i = d.ifaces.find((x) => x.ip); return i ? i.ip : (d.dhcpClient ? 'DHCP' : ''); };
    function drawDevices() {
      $('#nl-dev').innerHTML = net.devices.map((d) => {
        const sel = S.sel && S.sel.kind === 'dev' && S.sel.id === d.id, from = S.linkFrom === d.id, bad = S.fail && S.fail.dev === d.id && S.showFail;
        return `<g class="nl-d ${sel ? 'sel' : ''} ${from ? 'from' : ''} ${d.powered ? '' : 'off'} ${bad ? 'bad' : ''}" data-id="${d.id}" transform="translate(${d.x},${d.y})" tabindex="0" role="button" aria-label="${esc(d.name)}، ${esc(N.TYPES[d.type].ar)}">
          <rect x="-24" y="-24" width="48" height="48" rx="12"/><g transform="translate(-13,-13) scale(1.08)" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${GLYPH[d.type]}</g>
          ${d.powered ? '' : '<text class="nl-pw" x="0" y="5" text-anchor="middle">⏻</text>'}${bad ? '<circle class="nl-x" cx="20" cy="-20" r="9"/><text x="20" y="-16" text-anchor="middle" class="nl-xt">✕</text>' : ''}
          <text class="nl-nm" y="39" text-anchor="middle">${esc(d.name)}</text><text class="nl-ip" y="51" text-anchor="middle" direction="ltr">${esc(ipLine(d))}</text></g>`;
      }).join('');
    }
    function drawCables(active) {
      $('#nl-cab').innerHTML = net.cables.map((c) => {
        const a = dev(c.a.dev), b = dev(c.b.dev); if (!a || !b) return '';
        const L = net.linkOf(a, a.ifaces.find((i) => i.id === c.a.ifc));
        const sel = S.sel && S.sel.kind === 'cable' && S.sel.id === c.id, act = active && active.has(c.id), badc = S.fail && S.fail.dev === c.id && S.showFail;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        return `<g class="nl-c ${c.type} ${L.up ? '' : 'down'} ${sel ? 'sel' : ''} ${act ? 'act' : ''} ${badc ? 'bad' : ''}" data-cable="${c.id}"><line class="hit" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/><line class="ln" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>${L.up ? '' : `<text x="${mx}" y="${my + 4}" text-anchor="middle" class="nl-cx">✕</text>`}</g>`;
      }).join('');
    }
    function redraw() { drawCables(S.activeCables); drawDevices(); drawWarn(); }
    function drawWarn() { const w = net.check().filter((x) => x.level === 'warn'); const e = $('#nl-warn'); e.hidden = !w.length; e.innerHTML = w.slice(0, 3).map((x) => '⚠ ' + esc(x.text)).join('<br>'); }
    function hint(t) { $('#nl-hint').textContent = t || ''; }

    /* ---------- pointer interaction: tap = select, drag = move, link mode = pick two devices ---------- */
    function svgPt(e) { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
    let drag = null;
    svg.addEventListener('pointerdown', (e) => {
      const t = e.target.closest('[data-id]'); const c = e.target.closest('[data-cable]');
      if (t) { const d = dev(t.dataset.id); const p = svgPt(e); drag = { id: d.id, dx: p.x - d.x, dy: p.y - d.y, moved: false, sx: e.clientX, sy: e.clientY }; try { svg.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); }
      else if (c) { drag = { cable: c.dataset.cable }; }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag || !drag.id) return; if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 6) drag.moved = true;
      if (!drag.moved) return; const d = dev(drag.id), p = svgPt(e); d.x = Math.max(28, Math.min(W - 28, p.x - drag.dx)); d.y = Math.max(28, Math.min(H - 40, p.y - drag.dy)); redraw();
    });
    svg.addEventListener('pointerup', () => {
      if (!drag) return; const dd = drag; drag = null;
      if (dd.cable) { select({ kind: 'cable', id: dd.cable }); return; }
      if (dd.moved) { persist(); return; }
      if (S.mode === 'link') linkTap(dd.id); else select({ kind: 'dev', id: dd.id });
    });
    svg.addEventListener('keydown', (e) => { const t = e.target.closest('[data-id]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (S.mode === 'link') linkTap(t.dataset.id); else select({ kind: 'dev', id: t.dataset.id }); } });
    svg.addEventListener('click', (e) => { if (!e.target.closest('[data-id],[data-cable]') && S.mode !== 'link') { S.sel = null; renderSel(); redraw(); } });

    function linkTap(id) {
      if (!S.linkFrom) { S.linkFrom = id; hint('اختر الجهاز الثاني لتوصيل الكابل.'); redraw(); return; }
      if (S.linkFrom === id) { S.linkFrom = null; hint(''); redraw(); return; }
      const r = net.connect(S.linkFrom, id, { type: S.cableType });
      S.linkFrom = null;
      if (!r.ok) { hint(r.text || 'تعذّر توصيل الكابل.'); toastMsg(r.text || 'تعذّر توصيل الكابل.'); } else { hint('تم توصيل الكابل. اضغط على الكابل لفصله أو حذفه.'); S.dirty = true; select({ kind: 'cable', id: r.cable.id }); emit({ type: 'connect', cable: r.cable }); }
      redraw(); persist(); renderTest();
    }
    function select(sel) { S.sel = sel; renderSel(); redraw(); emit({ type: 'select', sel }); }
    function toastMsg(t) { const e = $('#nl-hint'); e.textContent = t; e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1800); }

    /* ---------- add / tools ---------- */
    root.addEventListener('click', (e) => {
      const add = e.target.closest('[data-add]'); if (add) { addDevice(add.dataset.add); return; }
      if (e.target.closest('#nl-link')) { S.mode = S.mode === 'link' ? 'move' : 'link'; S.linkFrom = null; $('#nl-link').setAttribute('aria-pressed', String(S.mode === 'link')); $('#nl-link').classList.toggle('on', S.mode === 'link'); hint(S.mode === 'link' ? 'وضع التوصيل: اضغط على جهاز ثم على جهاز آخر.' : ''); return; }
      if (e.target.closest('#nl-del')) { delSel(); return; }
      if (e.target.closest('#nl-clr')) { clearAll(); return; }
      const a = e.target.closest('[data-a]'); if (a) action(a.dataset.a, a);
    });
    $('#nl-ctype').onchange = (e) => { S.cableType = e.target.value; };
    $('#nl-pre').onchange = (e) => { const p = PRE.find((x) => x.id === e.target.value); e.target.value = ''; if (p) loadPreset(p); };
    function addDevice(type) {
      const n = net.devices.length, col = n % 5, row = Math.floor(n / 5);
      const r = net.addDevice(type, { x: 60 + col * 70 + (row % 2) * 30, y: 60 + row * 80 });
      if (!r.ok) { toastMsg(r.text || 'غير متاح.'); return; }
      S.dirty = true; select({ kind: 'dev', id: r.dev.id }); persist(); renderTest(); emit({ type: 'add', device: r.dev.type });
    }
    function delSel() { if (!S.sel) { toastMsg('اختر جهازاً أو كابلاً أولاً.'); return; } if (S.sel.kind === 'dev') net.removeDevice(S.sel.id); else net.removeCable(S.sel.id); S.sel = null; S.dirty = true; renderSel(); redraw(); persist(); renderTest(); }
    function clearAll() { net.devices.slice().forEach((d) => net.removeDevice(d.id)); S.sel = null; S.faults = []; resetRun(); renderSel(); redraw(); persist(); renderTest(); renderFaults(); }
    function loadPreset(p) {
      clearAll(); const hintObj = p.build(net); const byName = (n) => (net.devices.find((d) => d.name === n) || {}).id || '';
      S.test = { src: byName(hintObj.src), dst: hintObj.dst && byName(hintObj.dst) ? byName(hintObj.dst) : (hintObj.dst || ''), proto: hintObj.proto || profile.protocols.find((x) => x !== 'dhcp') || 'data', port: '' };
      S.preset = p.id; S.faults = []; redraw(); renderTest(); renderFaults(); renderSel(); persist();
      hint(hintObj.hint || 'اختر المرسل والمستقبل ثم اضغط «تشغيل».'); emit({ type: 'preset', id: p.id });
    }

    /* ---------- selection panel (configuration) ---------- */
    const inp = (id, v, ph, extra) => `<input class="nl-in" data-f="${id}" value="${esc(v == null ? '' : v)}" placeholder="${esc(ph || '')}" dir="ltr" inputmode="decimal" autocomplete="off" ${extra || ''}>`;
    function renderSel() {
      const box = $('#nl-sel');
      if (!S.sel) { box.innerHTML = `<div class="nl-h">الجهاز المحدد</div><p class="nl-m">المس جهازاً أو كابلاً في مساحة العمل لعرض معلوماته وتعديل إعداداته. <button type="button" class="nl-lk" data-a="askw">اسأل المساعد عن الشبكة ›</button></p>${helpTopics()}`; return; }
      if (S.sel.kind === 'cable') {
        const c = net.cable(S.sel.id); if (!c) { S.sel = null; return renderSel(); }
        const a = dev(c.a.dev), b = dev(c.b.dev), L = net.linkOf(a, a.ifaces.find((i) => i.id === c.a.ifc));
        box.innerHTML = `<div class="nl-h">كابل: ${esc(a.name)} ⇄ ${esc(b.name)}</div><div class="nl-kv"><span>النوع</span><b>${esc(N.CABLES[c.type].ar)}</b><span>المنفذان</span><b dir="ltr">${esc(c.a.ifc)} ⇄ ${esc(c.b.ifc)}</b><span>الحالة</span><b class="${L.up ? 'ok' : 'bad'}">${L.up ? 'يعمل' : esc(L.text)}</b></div>
          <div class="nl-row"><button type="button" class="nl-b ${c.up ? 'warn' : 'ok'}" data-a="cableup">${c.up ? 'فصل الكابل' : 'وصل الكابل'}</button><button type="button" class="nl-b" data-a="del">حذف</button><button type="button" class="nl-b ai" data-a="ask">اسأل المساعد</button></div>`; return;
      }
      const d = dev(S.sel.id); if (!d) { S.sel = null; return renderSel(); }
      const T = N.TYPES[d.type], host = T.kind === 'host' || T.kind === 'router', mask = profile.features.mask;
      let h = `<div class="nl-h"><input class="nl-in nl-name" data-f="name" value="${esc(d.name)}" maxlength="14" aria-label="اسم الجهاز"> <small>${esc(T.ar)}</small></div>
        <div class="nl-row"><button type="button" class="nl-b ${d.powered ? 'warn' : 'ok'}" data-a="power">${d.powered ? '⏻ إيقاف الجهاز' : '⏻ تشغيل الجهاز'}</button><button type="button" class="nl-b ai" data-a="ask">اسأل المساعد</button></div>
        <p class="nl-m">${esc(N.ROLE_PROTO && ROLE[d.type] || '')}</p>`;
      if (host) {
        h += `<div class="nl-sub">إعدادات الشبكة</div>`;
        d.ifaces.filter((i) => i.kind === 'eth' ? true : true).forEach((i) => {
          if (d.type === 'router' && !i.cable && !i.ip) { /* show all router ports so the student can address them */ }
          h += `<div class="nl-if" data-if="${esc(i.id)}"><div class="nl-ifh"><b dir="ltr">${esc(i.id)}</b><small dir="ltr">${esc(i.mac)}</small>${i.cable ? '<span class="nl-dot on"></span>' : '<span class="nl-dot"></span>'}</div>
            <label>عنوان IP ${inp('ip:' + i.id, i.ip, '192.168.1.10')}</label>${mask ? `<label>قناع الشبكة ${inp('mask:' + i.id, i.mask, '255.255.255.0')}</label>` : ''}</div>`;
        });
        if (d.type !== 'router' || true) h += `<label class="nl-lbl">${d.type === 'router' ? 'المسار الافتراضي (Default Route) عبر' : 'البوابة الافتراضية (Gateway)'} ${inp('gw', d.gateway, '192.168.1.1')}</label>`;
        if (profile.features.dns && d.type !== 'router') h += `<label class="nl-lbl">خادم DNS ${inp('dns', d.dns, '192.168.1.2')}</label>`;
        if (profile.features.dhcp && (T.kind === 'host') && d.type !== 'server') h += `<label class="nl-chk"><input type="checkbox" data-f="dhcpc" ${d.dhcpClient ? 'checked' : ''}> الحصول على العنوان تلقائياً (DHCP)</label>`;
        if (profile.protocols.includes('ping')) h += `<label class="nl-chk"><input type="checkbox" data-f="icmp" ${d.icmp ? 'checked' : ''}> الرد على ping (ICMP)</label>`;
        if (d.type === 'server' || d.type === 'internet') {
          h += `<div class="nl-sub">الخدمات</div>`;
          if (profile.features.tcp) h += `<label class="nl-chk"><input type="checkbox" data-f="svc80" ${d.ports.tcp.includes(80) ? 'checked' : ''}> خادم ويب (TCP 80)</label>`;
          if (profile.features.dns) h += `<label class="nl-chk"><input type="checkbox" data-f="svc53" ${d.ports.udp.includes(53) ? 'checked' : ''}> خادم DNS (UDP 53)</label><label class="nl-lbl">سجل DNS (اسم=عنوان) ${inp('dnsrec', Object.entries(d.dnsRecords).map(([k, v]) => k + '=' + v).join(', '), 'www.school.edu=192.168.1.2')}</label>`;
          if (profile.features.dhcp && d.type === 'server') { const s = d.dhcpServer || { enabled: false, start: '192.168.1.100', end: '192.168.1.120', mask: '255.255.255.0', gw: '', dns: '' }; h += `<label class="nl-chk"><input type="checkbox" data-f="dhcps" ${s.enabled ? 'checked' : ''}> خادم DHCP</label><div class="nl-row2">${inp('dhcp0', s.start, 'من')}${inp('dhcp1', s.end, 'إلى')}</div>`; }
        }
        if (d.type === 'router') {
          if (profile.features.nat) { const out = d.ifaces.find((x) => x.id === (d.nat && d.nat.outside)); h += `<div class="nl-sub">ترجمة العناوين NAT</div><label class="nl-chk"><input type="checkbox" data-f="nat" ${d.nat && d.nat.enabled ? 'checked' : ''}> تفعيل NAT (المنفذ الخارجي: ${esc(d.nat && d.nat.outside || 'غير محدد')})</label><select class="nl-in" data-f="natout" aria-label="المنفذ الخارجي">${d.ifaces.map((i) => `<option value="${esc(i.id)}" ${d.nat && d.nat.outside === i.id ? 'selected' : ''}>${esc(i.id)}${i.ip ? ' — ' + esc(i.ip) : ''}</option>`).join('')}</select>${d.natTable.length ? `<div class="nl-tbl"><b>جدول الترجمة</b>${d.natTable.map((n) => `<div dir="ltr">${esc(n.lIp)}${n.lPort ? ':' + n.lPort : ''} → ${esc(n.gIp)}${n.gPort ? ':' + n.gPort : ''}</div>`).join('')}</div>` : ''}`; }
          h += `<div class="nl-sub">جدول التوجيه</div><div class="nl-tbl">${d.ifaces.filter((i) => i.ip && i.mask).map((i) => `<div dir="ltr">${esc(N.ip.fromInt(N.ip.net(i.ip, i.mask)))}/${N.ip.prefix(i.mask)} — متصلة مباشرة (${esc(i.id)})</div>`).join('') || '<div>لا توجد شبكات متصلة بعد</div>'}${d.gateway ? `<div dir="ltr">0.0.0.0/0 — عبر ${esc(d.gateway)}</div>` : ''}${d.routes.map((r) => `<div dir="ltr">${esc(r.net)}/${N.ip.prefix(r.mask)} — عبر ${esc(r.via)}</div>`).join('')}</div>`;
        }
      }
      if (T.kind === 'switch') h += `<div class="nl-sub">جدول عناوين MAC (يتعلّمه ${esc(d.type === 'ap' ? 'نقطة الوصول' : 'المبدّل')} تلقائياً)</div><div class="nl-tbl">${Object.keys(d.macTable).length ? Object.entries(d.macTable).map(([m, p]) => `<div dir="ltr">${esc(m)} → ${esc(p)}</div>`).join('') : '<div>فارغ — سيمتلئ عند مرور الإطارات</div>'}</div>`;
      if (d.type === 'ap') h += `<label class="nl-lbl">اسم الشبكة (SSID) ${inp('ssid', d.ssid, 'LAB-WIFI')}</label>`;
      if (d.type === 'laptop') h += `<label class="nl-lbl">الشبكة اللاسلكية (SSID) ${inp('ssid', d.ssid, 'LAB-WIFI')}</label>`;
      if (d.type === 'firewall') h += `<div class="nl-sub">قواعد المنع</div><div class="nl-tbl">${d.rules.map((r, i) => `<div>منع ${esc(r.proto ? (N.ROLE_PROTO[r.proto] || r.proto) : 'الكل')}${r.port ? ' المنفذ ' + r.port : ''} <button type="button" class="nl-lk" data-a="rmrule" data-i="${i}">حذف</button></div>`).join('') || '<div>لا توجد قواعد: يسمح بكل شيء</div>'}</div><div class="nl-row"><button type="button" class="nl-b" data-a="rule" data-p="tcp:80">امنع الويب (TCP 80)</button>${profile.protocols.includes('ping') ? '<button type="button" class="nl-b" data-a="rule" data-p="icmp:">امنع ping</button>' : ''}</div>`;
      if (host && Object.keys(d.arp).length) h += `<div class="nl-sub">ذاكرة ARP</div><div class="nl-tbl">${Object.entries(d.arp).map(([ip, v]) => `<div dir="ltr">${esc(ip)} → ${esc(v.mac)}</div>`).join('')}</div>`;
      box.innerHTML = h;
    }
    const ROLE = { pc: 'جهاز نهاية: يُنشئ الحزم ويستقبلها.', laptop: 'حاسوب محمول يتصل بالسلك أو لاسلكياً.', server: 'خادم: يقدّم خدمات (ويب، DNS، DHCP) للأجهزة.', hub: 'الطبقة 1: يعيد إرسال أي إشارة تصله على كل منافذه، فيرى الجميع كل شيء.', switch: 'الطبقة 2: يتعلّم عناوين MAC ويرسل الإطار إلى المنفذ الصحيح فقط.', bridge: 'الطبقة 2: يربط جزأين من الشبكة ويفصل حركة كل جزء حسب MAC.', repeater: 'الطبقة 1: يقوّي الإشارة ليطيل مسافة الكابل.', modem: 'يحوّل الإشارة الرقمية إلى شكل مناسب لخط الاتصال والعكس.', router: 'الطبقة 3: يوجّه الحزم بين الشبكات المختلفة حسب عنوان IP.', ap: 'يربط الأجهزة اللاسلكية بالشبكة السلكية.', firewall: 'يسمح أو يمنع الحركة حسب قواعد.', internet: 'خادم في الإنترنت (عنوان عام).' };
    function helpTopics() {
      const t = profile.topics || {}; const names = { lan: 'الشبكة المحلية LAN', hub: 'المجمّع Hub', switch: 'المبدّل Switch', router: 'الموجّه Router', mac: 'عنوان MAC', ip: 'عنوان IP', subnet: 'قناع الشبكة', gateway: 'البوابة', nat: 'NAT', dns: 'DNS', dhcp: 'DHCP', tcp: 'TCP', udp: 'UDP', ping: 'ping', ap: 'نقطة الوصول', firewall: 'الجدار الناري', topology: 'التوبولوجيا', arp: 'ARP' };
      const rows = Object.keys(t).filter((k) => names[k]).map((k) => `<span class="nl-ref">${esc(names[k])} <small>ص ${t[k][0]}${t[k][1] && t[k][1] !== t[k][0] ? '–' + t[k][1] : ''}</small></span>`).join('');
      return rows ? `<div class="nl-sub">مواضيع هذا المختبر من كتابك</div><div class="nl-refs">${rows}</div>` : '';
    }

    /* ---------- config edits (validated by NetSim) ---------- */
    root.addEventListener('change', (e) => {
      const f = e.target.dataset && e.target.dataset.f; if (!f || !S.sel || S.sel.kind !== 'dev') return;
      const d = dev(S.sel.id); const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim(); let r = { ok: true };
      if (f === 'name') d.name = String(v).slice(0, 14) || d.name;
      else if (f.startsWith('ip:')) r = net.setIface(d.id, f.slice(3), { ip: v });
      else if (f.startsWith('mask:')) r = net.setIface(d.id, f.slice(5), { mask: v });
      else if (f === 'gw') r = net.setGateway(d.id, v);
      else if (f === 'dns') { if (v && !N.ip.valid(v)) r = { ok: false, text: 'عنوان خادم DNS غير صالح.' }; else d.dns = v || null; }
      else if (f === 'dhcpc') { d.dhcpClient = v; if (v) { d.ifaces[0].ip = null; d.ifaces[0].mask = null; d.gateway = null; d.dns = null; } }
      else if (f === 'icmp') d.icmp = v;
      else if (f === 'svc80') d.ports.tcp = v ? [80] : [];
      else if (f === 'svc53') d.ports.udp = v ? [53] : [];
      else if (f === 'dnsrec') { const rec = {}; String(v).split(',').forEach((p) => { const [k, ip] = p.split('=').map((x) => (x || '').trim()); if (k && N.ip.valid(ip)) rec[k.toLowerCase()] = ip; }); d.dnsRecords = rec; }
      else if (f === 'dhcps') { d.dhcpServer = Object.assign({ start: '192.168.1.100', end: '192.168.1.120', mask: d.ifaces[0].mask || '255.255.255.0', gw: '', dns: '' }, d.dhcpServer || {}, { enabled: v }); }
      else if (f === 'dhcp0' || f === 'dhcp1') { if (!N.ip.valid(v)) r = { ok: false, text: 'عنوان غير صالح.' }; else { d.dhcpServer = d.dhcpServer || { enabled: false, mask: '255.255.255.0' }; d.dhcpServer[f === 'dhcp0' ? 'start' : 'end'] = v; } }
      else if (f === 'nat') { d.nat = d.nat || { enabled: false, outside: d.ifaces[1] && d.ifaces[1].id }; d.nat.enabled = v; if (!d.nat.outside) d.nat.outside = d.ifaces[1].id; }
      else if (f === 'natout') { d.nat = d.nat || { enabled: false }; d.nat.outside = v; }
      else if (f === 'ssid') d.ssid = v;
      if (!r.ok) toastMsg(r.text || 'قيمة غير صالحة.');
      S.dirty = true; persist(); renderSel(); redraw(); renderTest(); emit({ type: 'config', field: f });
    });
    function action(a, el) {
      const d = S.sel && S.sel.kind === 'dev' ? dev(S.sel.id) : null;
      if (a === 'power' && d) { net.setPower(d.id, !d.powered); S.dirty = true; }
      else if (a === 'cableup') { const c = net.cable(S.sel.id); net.setCableUp(c.id, !c.up); S.dirty = true; }
      else if (a === 'del') { delSel(); return; }
      else if (a === 'ask') { askAbout('sel'); return; } else if (a === 'askw') { askAbout('net'); return; } else if (a === 'askp') { askAbout('proto'); return; } else if (a === 'askr') { askAbout('result'); return; }
      else if (a === 'rule' && d) { const [p, port] = el.dataset.p.split(':'); d.rules.push({ action: 'deny', proto: p, port: port ? +port : 0 }); S.dirty = true; }
      else if (a === 'rmrule' && d) { d.rules.splice(+el.dataset.i, 1); S.dirty = true; }
      else if (a === 'run') { run(); return; } else if (a === 'play') { togglePlay(); return; } else if (a === 'prev') { stepTo(-1); return; } else if (a === 'next') { stepTo(1); return; } else if (a === 'restart') { restart(); return; } else if (a === 'skip') { skip(); return; }
      else if (a === 'speed') { S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 0.5 : 1; renderPlay(); return; }
      else if (a === 'fault') { toggleFault(el.dataset.k); return; } else if (a === 'fixall') { fixAll(); return; } else if (a === 'retest') { run(); return; }
      else if (a === 'steptoggle') { S.stepOpen = S.stepOpen === +el.dataset.i ? -1 : +el.dataset.i; renderPlay(); return; }
      else if (a === 'clrtables') { net.clearTables(); toastMsg('مُسحت جداول MAC وARP وNAT.'); renderSel(); return; }
      renderSel(); redraw(); persist(); renderTest(); renderFaults();
    }

    /* ---------- test panel ---------- */
    function renderTest() {
      const ds = net.devices.filter((d) => ['host', 'router'].includes(N.TYPES[d.type].kind));
      const opt = (sel, none) => (none ? `<option value="">${none}</option>` : '') + ds.map((d) => `<option value="${d.id}" ${sel === d.id ? 'selected' : ''}>${esc(d.name)}${ipLine(d) ? ' — ' + esc(ipLine(d)) : ''}</option>`).join('');
      const T = S.test, byName = profile.features.dns;
      const need = T.proto === 'tcp' || T.proto === 'udp';
      const dstIsName = T.proto === 'web' || T.proto === 'dns';
      $('#nl-test').innerHTML = `<div class="nl-h">تجربة إرسال</div>
        <div class="nl-grid"><label>المرسل<select class="nl-in" id="nt-src">${opt(T.src, ds.length ? '' : 'أضف أجهزة أولاً')}</select></label>
        <label>نوع الاتصال<select class="nl-in" id="nt-proto">${profile.protocols.map((p) => `<option value="${p}" ${T.proto === p ? 'selected' : ''}>${esc(PROTO_AR[p] || p)}</option>`).join('')}</select></label>
        ${T.proto === 'dhcp' ? '' : `<label class="wide">المستقبل${dstIsName && byName ? ' (جهاز أو اسم موقع)' : ''}<select class="nl-in" id="nt-dst">${opt(T.dst)}${dstIsName && byName ? '<option value="__name">اسم موقع…</option>' : ''}</select></label>${(dstIsName && byName && (T.dst === '__name' || (T.dst && !dev(T.dst)))) ? `<label class="wide">اسم الموقع<input class="nl-in" id="nt-name" dir="ltr" value="${esc(T.dst === '__name' ? '' : T.dst)}" placeholder="www.school.edu"></label>` : ''}`}
        ${need ? `<label>المنفذ<input class="nl-in" id="nt-port" dir="ltr" inputmode="numeric" value="${esc(T.port || (T.proto === 'tcp' ? '80' : '53'))}"></label>` : ''}</div>
        <div class="nl-row"><button type="button" class="nl-b pri" data-a="run" ${ds.length ? '' : 'disabled'}>▶ تشغيل</button><button type="button" class="nl-b ai" data-a="askp">اسأل المساعد عن ${esc(PROTO_AR[T.proto] || T.proto)}</button><button type="button" class="nl-b" data-a="clrtables">مسح الجداول</button></div>
        ${S.dirty && S.result ? '<p class="nl-m warnc">تغيّرت الشبكة منذ آخر تجربة، اضغط «تشغيل» لتجربتها من جديد.</p>' : ''}`;
      $('#nt-src').onchange = (e) => { S.test.src = e.target.value; renderFaults(); };
      $('#nt-proto').onchange = (e) => { S.test.proto = e.target.value; if (!(e.target.value === 'web' || e.target.value === 'dns')) { if (!dev(S.test.dst)) S.test.dst = ''; } renderTest(); };
      const dst = $('#nt-dst'); if (dst) dst.onchange = (e) => { S.test.dst = e.target.value; if (e.target.value === '__name') S.test.dst = '__name'; renderTest(); renderFaults(); };
      const nm = $('#nt-name'); if (nm) nm.onchange = (e) => { S.test.dst = e.target.value.trim() || '__name'; };
      const pt = $('#nt-port'); if (pt) pt.onchange = (e) => { S.test.port = e.target.value.trim(); };
    }

    /* ---------- run + timeline ---------- */
    function currentReq() {
      const T = S.test; const nm = $('#nt-name'); let dst = T.dst; if (dst === '__name' && nm) dst = nm.value.trim(); if (nm && !dev(T.dst)) dst = nm.value.trim() || T.dst;
      const port = parseInt(($('#nt-port') || {}).value || T.port, 10) || (T.proto === 'tcp' ? 80 : T.proto === 'udp' ? 53 : 0);
      return { src: T.src, dst, proto: T.proto, port };
    }
    function run(opts2) {
      const req = currentReq(); if (!req.src) { toastMsg('اختر الجهاز المرسل.'); return null; }
      if (req.proto !== 'dhcp' && (!req.dst || req.dst === '__name')) { toastMsg('اختر الجهاز المستقبل.'); return null; }
      const res = net.simulate(req); S.result = res; S.fail = res.ok ? null : res.fail; S.showFail = false; S.dirty = false; S.stepOpen = -1; S.lastReq = req;
      hint(''); buildTimeline(res); S.t = 0; S.activeCables = new Set();
      persist(); renderSel(); renderTest(); renderPlay(); renderResult(false); renderFaults(); redraw();
      emit({ type: 'run', ok: res.ok, proto: res.proto, code: res.fail && res.fail.code });
      if (opts2 && opts2.instant) { skip(); return res; }
      S.playing = true; lastT = 0; loop(); const cv = $('.nl-cv'); cv.classList.add('stick'); if (cv.scrollIntoView) { try { cv.scrollIntoView({ block: 'start', behavior: 'auto' }); } catch (_) {} }
      return res;
    }
    function buildTimeline(res) {
      let t = 0; const segs = res.steps.map((s, i) => { const maxW = s.hops.length ? Math.max(...s.hops.map((h) => h.wave)) + 1 : 0; const dur = (maxW ? maxW * WAVE : 0) + HOLD; const seg = { i, s, t0: t, dur, maxW }; t += dur; return seg; });
      S.tl = { segs, total: t };
    }
    const segAt = (t) => { const L = S.tl.segs; for (let i = 0; i < L.length; i++) if (t < L[i].t0 + L[i].dur) return L[i]; return L[L.length - 1]; };
    function loop() {
      cancelAnimationFrame(raf);
      const tick = (now) => {
        if (!S.playing) return; if (!lastT) lastT = now; const dt = Math.min(80, now - lastT); lastT = now;
        S.t += dt * S.speed; if (S.t >= S.tl.total) { S.t = S.tl.total; S.playing = false; finish(); }
        frame(); if (S.playing) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    let lastSegIdx = -1;
    function frame() {
      if (!S.tl || !S.tl.segs.length) return;
      const seg = segAt(Math.min(S.t, S.tl.total - 1)), lt = S.t - seg.t0, act = new Set(), pk = [];
      const col = PCOL[(seg.s.packet && seg.s.packet.color) || seg.s.proto] || '#22d3ee';
      seg.s.hops.forEach((h) => {
        const w0 = h.wave * WAVE; if (lt < w0 || lt > w0 + WAVE + 60) { if (lt > w0 + WAVE) act.add(h.cable); return; }
        const a = dev(h.from.dev), b = dev(h.to.dev); if (!a || !b) return; const p = Math.min(1, (lt - w0) / WAVE); act.add(h.cable);
        pk.push({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, col, label: (seg.s.packet && seg.s.packet.label) || '', ok: seg.s.ok });
      });
      S.activeCables = act;
      $('#nl-pk').innerHTML = pk.map((p) => `<g transform="translate(${p.x},${p.y})"><circle r="9" fill="${p.col}" stroke="#04101c" stroke-width="2"/>${p.label ? `<text y="-13" text-anchor="middle" class="nl-pl">${esc(p.label)}</text>` : ''}</g>`).join('');
      if (seg.i !== lastSegIdx) { lastSegIdx = seg.i; renderPlay(); }
      if (S.result && !S.result.ok && seg.i >= (S.result.failStep == null ? 1e9 : S.result.failStep) && lt > seg.maxW * WAVE) { if (!S.showFail) { S.showFail = true; } }
      drawCables(act); drawDevices(); const bar = $('#nl-bar'); if (bar) bar.style.width = Math.min(100, S.t / S.tl.total * 100) + '%';
    }
    function finish() { S.showFail = true; $('#nl-pk').innerHTML = ''; S.activeCables = new Set(); renderPlay(); renderResult(true); drawCables(); drawDevices(); renderFaults(); emit({ type: 'finish', ok: S.result.ok }); }
    function skip() { if (!S.tl) return; S.playing = false; cancelAnimationFrame(raf); S.t = S.tl.total; lastSegIdx = S.tl.segs.length - 1; finish(); }
    function togglePlay() { if (!S.tl) return; if (S.t >= S.tl.total) { restart(); return; } S.playing = !S.playing; lastT = 0; if (S.playing) loop(); renderPlay(); }
    function restart() { if (!S.tl) return; S.t = 0; S.playing = true; S.showFail = false; lastT = 0; lastSegIdx = -1; renderResult(false); loop(); renderPlay(); }
    function stepTo(dir) {
      if (!S.tl) return; S.playing = false; cancelAnimationFrame(raf); const cur = segAt(Math.min(S.t, S.tl.total - 1)); let i = cur.i + dir; if (dir < 0 && S.t - cur.t0 > 300) i = cur.i;
      i = Math.max(0, Math.min(S.tl.segs.length - 1, i)); S.t = S.tl.segs[i].t0 + 1; lastSegIdx = -1; S.showFail = false; frame(); renderResult(false); renderPlay();
    }
    function renderPlay() {
      const box = $('#nl-play'); if (!S.result || !S.tl) { box.hidden = true; return; } box.hidden = false;
      const cur = segAt(Math.min(S.t, S.tl.total - 1)), atEnd = S.t >= S.tl.total;
      box.innerHTML = `<div class="nl-h">سير الإرسال <small>${esc(PROTO_AR[S.result.proto] || S.result.proto)}</small></div>
        <div class="nl-prog"><i id="nl-bar" style="width:${Math.min(100, S.t / S.tl.total * 100)}%"></i></div>
        <div class="nl-row nl-ctl"><button type="button" class="nl-b" data-a="prev" aria-label="المرحلة السابقة">⏮</button><button type="button" class="nl-b pri" data-a="play">${S.playing ? '⏸ إيقاف مؤقت' : atEnd ? '⟳ إعادة التشغيل' : '▶ استئناف'}</button><button type="button" class="nl-b" data-a="next" aria-label="المرحلة التالية">⏭</button><button type="button" class="nl-b" data-a="restart">⟲ من البداية</button><button type="button" class="nl-b" data-a="speed" aria-label="السرعة">${S.speed}×</button><button type="button" class="nl-b" data-a="skip">تخطّي</button></div>
        <ol class="nl-steps">${S.tl.segs.map((g) => { const s = g.s, on = g.i === cur.i, open = S.stepOpen === g.i || on; return `<li class="${on ? 'cur' : ''} ${g.i < cur.i || atEnd ? 'past' : ''} ${s.ok ? '' : 'bad'}"><button type="button" data-a="steptoggle" data-i="${g.i}"><span class="nl-sn">${g.i + 1}</span><span class="nl-st"><b>${esc(s.title)}</b><small>${esc(LAYERS[s.layer] || '')} · ${esc(N.ROLE_PROTO[s.proto] || s.proto)}</small></span>${s.ok ? '' : '<span class="nl-bd">✕</span>'}</button>${open ? `<div class="nl-sd"><p>${esc(s.desc)}</p>${s.notes.map((n) => { const d = dev(n.dev); return `<div class="nl-note"><b>${esc(d ? d.name : '')}</b> ${esc(n.text)}</div>`; }).join('')}</div>` : ''}</li>`; }).join('')}</ol>`;
    }
    function renderResult(final) {
      const box = $('#nl-res'); const r = S.result; if (!r) { box.hidden = true; return; } box.hidden = false;
      if (!final) { box.innerHTML = `<div class="nl-h">النتيجة</div><p class="nl-m">جارٍ التنفيذ… تابع المراحل أعلاه أو اضغط «تخطّي».</p>`; return; }
      const path = (r.path || []).map((id) => (dev(id) || {}).name).filter(Boolean);
      box.innerHTML = `<div class="nl-res ${r.ok ? 'ok' : 'bad'}"><div class="nl-rh">${r.ok ? '✓ نجح الإرسال' : '✕ فشل الإرسال'}</div><p>${esc(r.ok ? r.summary : r.fail.text)}</p>${r.ok && S.faults.length ? `<p class="nl-fix">ℹ️ نجح الاختبار رغم تفعيل: ${esc(S.faults.map((x) => (FAULTS.find((f) => f.k === x.k) || {}).t).join('، '))} — لأن هذا العطل لا يقع على مسار هذا الاتصال (مثلاً البوابة لا تُستخدم داخل الشبكة نفسها، والخدمات لا يحتاجها ping). جرّب نوع اتصال آخر.</p>` : ''}${r.ok ? '' : r.fail.fix ? `<p class="nl-fix">💡 الحل المقترح: ${esc(r.fail.fix)}</p>` : ''}</div>
        ${path.length ? `<div class="nl-sub">مسار الحزمة</div><div class="nl-path" dir="ltr">${path.map((n) => `<span>${esc(n)}</span>`).join('<i>›</i>')}</div>` : ''}
        <div class="nl-sub">دور كل جهاز على المسار</div>${(r.devicesOnPath || []).map((x) => `<details class="nl-dp"><summary><b>${esc(x.name)}</b> — ${esc(x.role || '')}</summary>${x.notes.map((t) => `<p>${esc(t)}</p>`).join('')}</details>`).join('')}
        ${r.natTable && r.natTable.length ? `<div class="nl-sub">جدول NAT</div><div class="nl-tbl">${r.natTable.map((n) => n.entries.map((e) => `<div dir="ltr">${esc(e.lIp)} → ${esc(e.gIp)}</div>`).join('')).join('')}</div>` : ''}
        <div class="nl-row"><button type="button" class="nl-b ai" data-a="askr">اسأل المساعد عن هذه النتيجة</button></div>`;
    }

    /* ---------- fault experiments ---------- */
    const FAULTS = [
      { k: 'cab_src', t: 'افصل كابل المرسل', need: 'src', apply: () => { const d = dev(S.test.src); const i = d && d.ifaces.find((x) => x.cable); if (!i) return null; const c = net.cable(i.cable); const was = c.up; net.setCableUp(c.id, false); return () => net.setCableUp(c.id, was); } },
      { k: 'cab_dst', t: 'افصل كابل المستقبل', need: 'dst', apply: () => { const d = dev(S.test.dst); const i = d && d.ifaces.find((x) => x.cable); if (!i) return null; const c = net.cable(i.cable); const was = c.up; net.setCableUp(c.id, false); return () => net.setCableUp(c.id, was); } },
      { k: 'off_dst', t: 'أطفئ الجهاز المستقبل', need: 'dst', apply: () => { const d = dev(S.test.dst); if (!d) return null; const was = d.powered; net.setPower(d.id, false); return () => net.setPower(d.id, was); } },
      { k: 'off_router', t: 'أطفئ الموجّه', need: 'router', apply: () => { const d = net.devices.find((x) => x.type === 'router'); if (!d) return null; const was = d.powered; net.setPower(d.id, false); return () => net.setPower(d.id, was); } },
      { k: 'off_sw', t: 'أطفئ المبدّل/المجمّع', need: 'sw', apply: () => { const d = net.devices.find((x) => x.type === 'switch' || x.type === 'hub'); if (!d) return null; const was = d.powered; net.setPower(d.id, false); return () => net.setPower(d.id, was); } },
      { k: 'ip_dst', t: 'عنوان IP خاطئ للمستقبل', need: 'dst', apply: () => { const d = dev(S.test.dst); const i = d && d.ifaces.find((x) => x.ip); if (!i) return null; const was = i.ip; net.setIface(d.id, i.id, { ip: '10.99.99.9' }); return () => net.setIface(d.id, i.id, { ip: was }); } },
      { k: 'mask_src', t: 'قناع شبكة خاطئ للمرسل', need: 'src', mask: true, apply: () => { const d = dev(S.test.src); const i = d && d.ifaces.find((x) => x.ip); if (!i) return null; const was = i.mask; net.setIface(d.id, i.id, { mask: '255.255.255.252' }); return () => net.setIface(d.id, i.id, { mask: was }); } },
      { k: 'gw_src', t: 'احذف البوابة من المرسل', need: 'src', apply: () => { const d = dev(S.test.src); if (!d || !d.gateway) return null; const was = d.gateway; net.setGateway(d.id, ''); return () => net.setGateway(d.id, was); } },
      { k: 'gw_bad', t: 'بوابة خاطئة للمرسل', need: 'src', apply: () => { const d = dev(S.test.src); if (!d) return null; const was = d.gateway; net.setGateway(d.id, '192.168.99.99'); return () => net.setGateway(d.id, was || ''); } },
      { k: 'svc_dst', t: 'أوقف الخدمة في المستقبل', need: 'dst', apply: () => { const d = dev(S.test.dst); if (!d) return null; const t = d.ports.tcp.slice(), u = d.ports.udp.slice(); d.ports.tcp = []; d.ports.udp = []; return () => { d.ports.tcp = t; d.ports.udp = u; }; } },
    ];
    function renderFaults() {
      const box = $('#nl-flt'); const hasDst = !!dev(S.test.dst), hasSrc = !!dev(S.test.src);
      box.innerHTML = `<div class="nl-h">تجارب الأعطال <small>اختبر كيف تتصرف الشبكة</small></div><p class="nl-m">اضغط عطلاً ثم «تشغيل» لترى سبب الفشل، ثم أصلحه وأعد التجربة.</p>
        <div class="nl-fl">${FAULTS.filter((f) => !f.mask || profile.features.mask).map((f) => { const on = S.faults.some((x) => x.k === f.k); const ok = f.need === 'src' ? hasSrc : f.need === 'dst' ? hasDst : f.need === 'router' ? net.devices.some((d) => d.type === 'router') : net.devices.some((d) => d.type === 'switch' || d.type === 'hub'); return `<button type="button" class="nl-f ${on ? 'on' : ''}" data-a="fault" data-k="${f.k}" aria-pressed="${on}" ${ok || on ? '' : 'disabled'}>${on ? '✓ ' : ''}${esc(f.t)}</button>`; }).join('')}</div>
        <div class="nl-row"><button type="button" class="nl-b pri" data-a="retest" ${hasSrc ? '' : 'disabled'}>↻ اختبر مجدداً</button><button type="button" class="nl-b ok" data-a="fixall" ${S.faults.length ? '' : 'disabled'}>🔧 أصلح كل الأعطال (${S.faults.length})</button></div>`;
    }
    function toggleFault(k) {
      const f = FAULTS.find((x) => x.k === k), on = S.faults.findIndex((x) => x.k === k);
      if (on >= 0) { S.faults[on].undo(); S.faults.splice(on, 1); } else { const undo = f.apply(); if (!undo) { toastMsg('لا يمكن تطبيق هذا العطل على الجهاز المحدد.'); return; } S.faults.push({ k, undo }); }
      S.dirty = true; persist(); renderSel(); redraw(); renderTest(); renderFaults(); emit({ type: 'fault', k, on: on < 0 });
    }
    function fixAll() { S.faults.slice().reverse().forEach((x) => x.undo()); S.faults = []; S.dirty = true; persist(); renderSel(); redraw(); renderTest(); renderFaults(); emit({ type: 'fixall' }); }

    /* ---------- assistant: knows the selected device / protocol / current simulation ---------- */
    function netLines() { return net.devices.slice(0, 12).map((d) => `${d.name} (${N.TYPES[d.type].ar})${d.powered ? '' : ' [مُطفأ]'}: ${d.ifaces.filter((i) => i.ip).map((i) => i.ip + '/' + (i.mask ? N.ip.prefix(i.mask) : '؟')).join('، ') || 'بلا عنوان'}${d.gateway ? ' بوابة ' + d.gateway : ''}`); }
    function simInfo() {
      const r = S.result; if (!r) return null;
      const rq = S.lastReq || {}; const sn = (dev(rq.src) || {}).name || '', dn = (dev(rq.dst) || {}).name || rq.dst || '';
      return { label: `${PROTO_AR[r.proto] || r.proto}: ${sn} ← ${dn} — ${r.ok ? 'نجح' : 'فشل'}`.slice(0, 120), detail: r.ok ? r.summary : `${r.fail.text} ${r.fail.fix ? '(الحل: ' + r.fail.fix + ')' : ''}`, steps: r.steps.map((s, i) => `${i + 1}) ${s.title}${s.ok ? '' : ' ✕'}`), ok: r.ok, code: r.fail && r.fail.code };
    }
    function context(kind) {
      const k = kind || S.askKind || 'sel', sim = simInfo();
      let selected = null;
      if (k === 'proto') { const p = S.test.proto; selected = { ar: PROTO_AR[p] || p, en: p.toUpperCase(), workingFlow: { steps: sim ? sim.steps : [] }, verifiedFacts: [{ text: `هذا هو نوع الاتصال المختار في التجربة (${p}).` }] }; }
      else if (k === 'result') selected = { ar: 'نتيجة آخر تجربة', en: 'simulation result', workingFlow: { steps: sim ? sim.steps : [] }, verifiedFacts: sim ? [{ text: sim.detail }] : [] };
      else if (k === 'sel' && S.sel && S.sel.kind === 'dev') { const d = dev(S.sel.id); if (d) selected = { ar: `${d.name} (${N.TYPES[d.type].ar})`, en: N.TYPES[d.type].en, workingFlow: { steps: [ROLE[d.type]] }, verifiedFacts: [{ text: `الحالة: ${d.powered ? 'يعمل' : 'مُطفأ'}` }, ...d.ifaces.filter((i) => i.ip || i.cable).slice(0, 4).map((i) => ({ text: `المنفذ ${i.id}: ${i.ip ? i.ip + (i.mask ? '/' + N.ip.prefix(i.mask) : '') : 'بلا عنوان'}, ${i.cable ? 'موصول' : 'غير موصول'}` })), ...(d.gateway ? [{ text: 'البوابة الافتراضية ' + d.gateway }] : [])] }; }
      else if (k === 'sel' && S.sel && S.sel.kind === 'cable') { const c = net.cable(S.sel.id); if (c) selected = { ar: `كابل ${dev(c.a.dev).name} ⇄ ${dev(c.b.dev).name}`, en: 'cable', workingFlow: { steps: [] }, verifiedFacts: [{ text: `النوع: ${N.CABLES[c.type].ar}، الحالة: ${c.up ? 'موصول' : 'مفصول'}` }] }; }
      if (!selected) selected = { ar: 'الشبكة التي بنيتها', en: 'network', workingFlow: { steps: [] }, verifiedFacts: netLines().map((t) => ({ text: t })) };
      return { domain: 'network', selected, level: { title: 'مختبر الشبكات' + (profile.book ? ' — ' + profile.book : ''), path: ['مختبر الشبكات'] }, simulation: sim, availableSimulations: [], net: netLines(), studentLevel: 'mid' };
    }
    function askAbout(kind) {
      if (!o.tutor) { toastMsg('المساعد الذكي غير متاح في هذه البيئة.'); return; }
      S.askKind = kind; openAI();
      const q = kind === 'proto' ? `اشرح لي ${PROTO_AR[S.test.proto]} وكيف يظهر في هذه التجربة خطوة بخطوة.` : kind === 'result' ? (S.result && !S.result.ok ? 'لماذا فشلت هذه التجربة وكيف أصلحها؟' : 'اشرح لي ما حدث في هذه التجربة خطوة بخطوة.') : kind === 'net' ? 'قيّم الشبكة التي بنيتها: هل إعداداتها صحيحة وماذا ينقصها؟' : `ما دور «${(context('sel').selected || {}).ar}» في الشبكة وكيف يعمل؟`;
      setTimeout(() => chat && chat.send(q), 350);
    }
    function openAI() {
      const box = $('#nl-ai'); box.hidden = false;
      if (!chat) {
        const store = (o.chat && o.chat.store) || (g.Learn3D && g.Learn3D.Chat && g.Learn3D.Chat.localStore('guest')); const holder = document.createElement('div'); holder.className = 'nl-aih'; box.appendChild(holder);
        chat = g.Learn3D.Chat.create({ container: holder, kind: 'lab', store, compact: true, resumeLatest: false, autostart: false, scope: { id: 'netlab-' + (o.slug || 'free'), label: 'مختبر الشبكات' },
          title: 'مساعد مختبر الشبكات', subtitle: 'يعرف الجهاز المحدد والتجربة الجارية', placeholder: 'اسأل عن جهاز أو بروتوكول أو نتيجة التجربة…',
          studentName: (o.chat && o.chat.studentName) || (() => ''), greeting: (n) => (n ? 'أهلاً ' + n : 'أهلاً بك في مختبر الشبكات'), intro: 'اختر جهازاً أو شغّل تجربة ثم اسألني عنها.',
          onClose: closeAI, getContext: () => context(S.askKind), contextChip: () => { const c = context(S.askKind); return esc(c.selected.ar) + (c.simulation ? ' · ' + esc(c.simulation.label.slice(0, 40)) : ''); },
          suggestions: () => S.result && !S.result.ok ? ['لماذا فشلت التجربة؟', 'كيف أصلحها؟'] : ['اشرح هذا الجهاز', 'ما الفرق بين المبدّل والمجمّع؟'],
          ask: async (req) => { const pairs = []; const t = req.history; for (let i = 0; i + 1 < t.length; i++) if (t[i].role === 'user' && t[i + 1].role === 'assistant') pairs.push({ q: t[i].content, a: t[i + 1].content }); return o.tutor(context(S.askKind), req.text, api, pairs, req.onText, { studentName: ((o.chat && o.chat.studentName) || (() => ''))(), turns: req.history, convId: req.convId, assistantCount: req.assistantCount }); } });
        Promise.resolve(store.list('lab')).then((l) => { const hit = l.find((c) => c.scope && c.scope.id === 'netlab-' + (o.slug || 'free')); chat.start(hit ? { id: hit.id } : { fresh: true }); }).catch(() => {});
      } else chat.refreshCtx && chat.refreshCtx();
      try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {}
      emit({ type: 'ai_open' });
    }
    function closeAI() { $('#nl-ai').hidden = true; emit({ type: 'ai_close' }); }

    /* ---------- persistence (topology only; simulation results are recomputed) ---------- */
    function persist() { try { localStorage.setItem(KEY, JSON.stringify({ net: net.toJSON(), test: S.test })); } catch (_) {} }
    function restore() { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.net && j.net.devices && j.net.devices.length) { net.load(j.net); S.test = Object.assign(S.test, j.test || {}); if (!profile.protocols.includes(S.test.proto)) S.test.proto = profile.protocols[0]; return true; } } catch (_) {} return false; }
    function resetRun() { const cv0 = $('.nl-cv'); if (cv0) cv0.classList.remove('stick'); S.result = null; S.tl = null; S.t = 0; S.playing = false; S.fail = null; S.showFail = false; S.activeCables = null; cancelAnimationFrame(raf); const pk = $('#nl-pk'); if (pk) pk.innerHTML = ''; ['#nl-play', '#nl-res'].forEach((s) => { const e = $(s); if (e) e.hidden = true; }); }

    const api = { net, state: S, run: (r) => { if (r) { S.test = Object.assign(S.test, r); renderTest(); } return run({ instant: true }); }, runAnimated: () => run(), select, addDevice, loadPreset: (id) => loadPreset(PRE.find((p) => p.id === id)), presets: PRE.map((p) => p.id), skip, togglePlay, restart, stepTo, askAbout, openAssistant: () => askAbout('sel'), closeAssistant: closeAI, context, toggleFault, fixAll, FAULTS, setTest: (t) => { Object.assign(S.test, t); renderTest(); renderFaults(); }, dev, destroy: () => { cancelAnimationFrame(raf); root.innerHTML = ''; } };
    if (!restore()) loadPreset(PRE[0]); else { redraw(); renderTest(); renderFaults(); renderSel(); }
    renderSel(); renderTest(); renderFaults(); redraw();
    return api;
  };

  function css() {
    return `<style>
.nl{display:flex;flex-direction:column;gap:10px;color:var(--fg,#e6f1ff);font:14px/1.7 system-ui,'Segoe UI',Tahoma,sans-serif}
.nl *{box-sizing:border-box}.nl button{font:inherit;color:inherit;cursor:pointer}
.nl-top{display:flex;flex-direction:column}.nl-top b{font-size:17px}.nl-top small{color:var(--muted,#8da2bd)}
.nl-bar{display:flex;flex-direction:column;gap:8px}
.nl-pal{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;scrollbar-width:thin}
.nl-p{flex:none;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:64px;padding:7px 6px;border-radius:12px;background:var(--panel,#0e1b2e);border:1px solid var(--line,#1f3350);font-size:11px}
.nl-p:active{border-color:var(--accent,#22d3ee)}.nl-p svg{color:var(--accent,#22d3ee)}
.nl-tools{display:flex;gap:6px;flex-wrap:wrap}
.nl-b{padding:8px 11px;border-radius:11px;background:var(--panel,#0e1b2e);border:1px solid var(--line,#1f3350);font-size:13px;min-height:38px}
.nl-b.on,.nl-b[aria-pressed=true]{background:rgba(34,211,238,.18);border-color:var(--accent,#22d3ee)}
.nl-b.pri{background:var(--accent,#22d3ee);color:#04101c;border-color:transparent;font-weight:800}.nl-b.ok{border-color:#34d399;color:#34d399}.nl-b.warn{border-color:#fbbf24;color:#fbbf24}.nl-b.ai{border-color:#a78bfa;color:#c4b5fd}.nl-b:disabled{opacity:.45;cursor:default}
.nl-in{background:var(--panel2,#0b1626);color:inherit;border:1px solid var(--line,#1f3350);border-radius:10px;padding:7px 9px;font:inherit;font-size:13px;min-height:38px;max-width:100%}
.nl-cv{position:relative;border:1px solid var(--line,#1f3350);border-radius:16px;background:radial-gradient(circle at 50% 40%,rgba(34,211,238,.07),transparent 70%),#07111f;overflow:hidden;touch-action:none}
#nl-svg{display:block;width:100%;height:auto;aspect-ratio:${W}/${H};touch-action:none;user-select:none;-webkit-user-select:none}
.nl-cv{scroll-margin-top:66px}.nl-cv.stick{position:sticky;top:66px;z-index:6;border-color:var(--accent,#22d3ee)}.nl-cv.stick #nl-svg{max-height:40vh}
.nl-hint{position:absolute;inset:auto 8px 6px 8px;font-size:12px;color:var(--muted,#8da2bd);pointer-events:none;text-align:center}.nl-hint.flash{color:#fbbf24}
.nl-d{cursor:grab;color:#9fb6d3}.nl-d rect{fill:#0d1c30;stroke:#25405f;stroke-width:1.5}.nl-d.sel rect{stroke:var(--accent,#22d3ee);stroke-width:2.5;fill:#0f2740}.nl-d.sel{color:var(--accent,#22d3ee)}.nl-d.from rect{stroke:#fbbf24;stroke-width:2.5}
.nl-d.off{opacity:.5}.nl-d.bad rect{stroke:#f87171;stroke-width:3}.nl-pw{font-size:16px;fill:#f87171}.nl-x{fill:#f87171}.nl-xt{fill:#fff;font-size:11px;font-weight:800}
.nl-nm{font-size:11px;fill:#d7e6f7;font-weight:700}.nl-ip{font-size:9px;fill:#7da0c4}
.nl-c .ln{stroke:#4b6b8f;stroke-width:2.2;stroke-linecap:round}.nl-c .hit{stroke:transparent;stroke-width:16;cursor:pointer}.nl-c.wifi .ln{stroke-dasharray:3 5}.nl-c.fiber .ln{stroke:#a78bfa}.nl-c.wan .ln{stroke:#fb923c;stroke-dasharray:8 3}
.nl-c.sel .ln{stroke:var(--accent,#22d3ee);stroke-width:3.5}.nl-c.act .ln{stroke:#fff;stroke-width:3.5}.nl-c.down .ln{stroke:#f87171;stroke-dasharray:4 4}.nl-c.bad .ln{stroke:#f87171;stroke-width:4}.nl-cx{fill:#f87171;font-size:14px;font-weight:800}
.nl-pl{font-size:9px;font-weight:800;fill:#fff;paint-order:stroke;stroke:#04101c;stroke-width:3px}
.nl-warn{border:1px solid #fbbf24;background:rgba(251,191,36,.08);border-radius:12px;padding:8px 10px;font-size:12.5px}
.nl-card{background:var(--panel,#0e1b2e);border:1px solid var(--line,#1f3350);border-radius:16px;padding:12px;min-width:0}
.nl-h{font-weight:800;font-size:15px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}.nl-h small{font-weight:400;color:var(--muted,#8da2bd);font-size:12px}
.nl-name{font-weight:800;width:9em}
.nl-sub{margin:12px 0 4px;font-size:12.5px;color:var(--accent,#22d3ee);font-weight:700}
.nl-m{margin:4px 0;color:var(--muted,#9db0c9);font-size:13px}.nl-m.warnc{color:#fbbf24}
.nl-kv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:13px}.nl-kv span{color:var(--muted,#8da2bd)}.nl-kv .ok{color:#34d399}.nl-kv .bad{color:#f87171}
.nl-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.nl-row2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px}
.nl-if{border:1px solid var(--line,#1f3350);border-radius:12px;padding:8px;margin:6px 0;display:grid;gap:6px}.nl-ifh{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.nl-ifh small{color:var(--muted,#8da2bd);font-size:10.5px}
.nl-dot{width:9px;height:9px;border-radius:50%;background:#4b5b70;margin-inline-start:auto}.nl-dot.on{background:#34d399}
.nl-if label,.nl-lbl{display:grid;gap:3px;font-size:12.5px;color:var(--muted,#9db0c9)}.nl-lbl{margin-top:8px}
.nl-chk{display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px}.nl-chk input{width:20px;height:20px}
.nl-tbl{border:1px solid var(--line,#1f3350);border-radius:10px;padding:6px 10px;font-size:12px;display:grid;gap:3px;font-family:ui-monospace,Consolas,monospace;margin-top:4px}.nl-tbl b{font-family:inherit;color:var(--accent,#22d3ee)}
.nl-lk{background:none;border:0;color:var(--accent,#22d3ee);padding:0;text-decoration:underline;font-size:inherit}
.nl-refs{display:flex;flex-wrap:wrap;gap:6px}.nl-ref{border:1px solid var(--line,#1f3350);border-radius:999px;padding:3px 10px;font-size:12px}.nl-ref small{color:var(--muted,#8da2bd)}
.nl-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.nl-grid label{display:grid;gap:3px;font-size:12.5px;color:var(--muted,#9db0c9);min-width:0}.nl-grid .wide{grid-column:1/-1}
.nl-prog{height:5px;border-radius:5px;background:rgba(255,255,255,.1);overflow:hidden;margin:6px 0}.nl-prog i{display:block;height:100%;background:var(--accent,#22d3ee)}
.nl-ctl .nl-b{flex:1;min-width:0;padding:8px 6px}
.nl-steps{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}
.nl-steps li{border:1px solid var(--line,#1f3350);border-radius:12px;overflow:hidden}.nl-steps li.cur{border-color:var(--accent,#22d3ee);background:rgba(34,211,238,.07)}.nl-steps li.bad{border-color:#f87171}
.nl-steps li>button{display:flex;gap:10px;align-items:center;width:100%;text-align:start;background:none;border:0;padding:8px 10px}
.nl-sn{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.08);font-size:12px;font-weight:800}.nl-steps li.past .nl-sn{background:#14532d}.nl-steps li.cur .nl-sn{background:var(--accent,#22d3ee);color:#04101c}
.nl-st{display:flex;flex-direction:column;min-width:0;flex:1}.nl-st b{font-size:13.5px;line-height:1.5}.nl-st small{color:var(--muted,#8da2bd);font-size:11.5px}.nl-bd{color:#f87171;font-weight:800}
.nl-sd{padding:0 12px 10px;font-size:13px}.nl-sd p{margin:4px 0}.nl-note{border-inline-start:3px solid var(--accent,#22d3ee);padding:3px 8px;margin:5px 0;color:#c9d9ee;font-size:12.5px;line-height:1.7}
.nl-res{border-radius:12px;padding:10px 12px}.nl-res.ok{background:rgba(52,211,153,.1);border:1px solid #34d399}.nl-res.bad{background:rgba(248,113,113,.1);border:1px solid #f87171}.nl-rh{font-weight:800;font-size:16px}.nl-res p{margin:4px 0}.nl-fix{color:#fbbf24}
.nl-path{display:flex;flex-wrap:wrap;gap:4px;align-items:center;font-size:12.5px;direction:ltr}.nl-path span{background:var(--panel2,#0b1626);border:1px solid var(--line,#1f3350);border-radius:8px;padding:2px 8px}.nl-path i{color:var(--muted,#8da2bd);font-style:normal}
.nl-dp{border:1px solid var(--line,#1f3350);border-radius:10px;padding:6px 10px;margin:5px 0;font-size:13px}.nl-dp summary{cursor:pointer}.nl-dp p{margin:6px 0;color:#c9d9ee;font-size:12.5px}
.nl-fl{display:flex;flex-wrap:wrap;gap:6px}.nl-f{padding:7px 10px;border-radius:999px;border:1px solid var(--line,#1f3350);background:var(--panel2,#0b1626);font-size:12.5px;min-height:36px}.nl-f.on{border-color:#f87171;color:#fca5a5;background:rgba(248,113,113,.1)}.nl-f:disabled{opacity:.4}
.nl-aiwrap{padding:0;overflow:hidden}.nl-aih{height:min(66vh,540px);display:flex;flex-direction:column}.nl-aih .cu{flex:1;height:100%;background:var(--bg2,#0a1424)}.nl-aih .cu-body{flex:1;min-height:0}.nl-aih .cu-log,.nl-aih .cu-hist{max-height:none;min-height:0;flex:1}
@media (prefers-reduced-motion:reduce){.nl *{animation:none!important;transition:none!important}}
</style>`;
  }
})(typeof window !== 'undefined' ? window : globalThis);
