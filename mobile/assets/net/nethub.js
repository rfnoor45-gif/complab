/* NetHub — «مختبر الشبكات والاتصالات»: one interactive scene per topic of the stage's networking book (stage 1: communication basics → data transmission;
   stage 2: OSI → wired/wireless). Every number/result on screen comes from NetHubLogic (nethub_logic.js); the UI only draws it and animates packets along real paths.
   Texts are labelled: «شرح عام» = general technical explanation written for this lab (not a book quote); «في كتابك: ص…» = the page range where the book covers the topic. */
(function (g) {
  'use strict';
  const NS = (g.NetHub = g.NetHub || {});
  const NL = g.NetHubLogic;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COL = { acc: '#22d3ee', ok: '#34d399', bad: '#fb7185', warn: '#fbbf24', mut: '#8da2bd', line: '#8fb4d8', pkt: '#facc15' };

  /* ---------- which topics each stage has (the user's stage 1 / stage 2 lists) ---------- */
  const STAGES = {
    'comm-networks-g1': { title: 'المرحلة الأولى — مبادئ الاتصالات والشبكات', topics: ['intro', 'scale', 'topo', 'devices', 'media', 'xmit'] },
    'computer-networks-g2': { title: 'المرحلة الثانية — شبكات الحاسوب', topics: ['osi', 'tcpip', 'ipaddr', 'rsh', 'routing', 'proto', 'wire'] },
    /* stage 3: the topics of «مختبر وشبكات الإنترنت», in the book's order. `refs` = the book's own sections (printed pages, from the book's outline) */
    'internet-lab-g3': { title: 'المرحلة الثالثة — مختبر وشبكات الإنترنت', topics: ['intro', 'scale', 'media', 'topo', 'devices', 'rsh', 'proto', 'tcpip', 'osi', 'ipaddr', 'routing', 'wire'],
      refs: {
        intro: [['ما هي الشبكة؟', 11, 11], ['مكونات الشبكة الحاسوبية', 12, 15]],
        scale: [['تصنيف الشبكات الحاسوبية', 16, 22]],
        media: [['وسائط الاتصال في الشبكات', 23, 36]],
        topo: [['طوبوغرافيا الشبكات Network Topology', 39, 50]],
        devices: [['أجهزة الشبكات', 51, 68]],
        rsh: [['المجمعات المركزية Hubs', 58, 59], ['المبدلات Switches', 60, 62], ['الموجهات Routers', 64, 68]],
        proto: [['وظائف البروتوكول', 69, 77], ['بروتوكولات شبكة الإنترنت', 78, 78]],
        tcpip: [['حزمة بروتوكول TCP/IP', 79, 80]],
        osi: [['النموذج المرجعي OSI', 81, 92]],
        routing: [['الموجهات Routers', 64, 68], ['الموجه Router (مختبر الإنترنت)', 140, 148]],
        wire: [['الاتصال السلكي Wired', 109, 113], ['الاتصال اللاسلكي Wireless', 114, 118]],
      } },
  };
  /* which hub opens for a book slug of the student's stage (every stage has one) */
  NS.stageOf = (slugs) => (slugs || []).find((x) => STAGES[x]) || null;
  NS.STAGES = STAGES;

  /* ---------- tiny SVG toolkit ---------- */
  function dev(kind, x, y, label, o) {
    o = o || {}; const c = o.down ? COL.bad : o.sel ? COL.acc : COL.line, f = o.down ? '#2a1118' : '#12253f';
    const B = {
      pc: '<rect x="-14" y="-13" width="28" height="19" rx="3"/><path d="M-7 12H7M0 6V12"/>',
      laptop: '<rect x="-12" y="-12" width="24" height="15" rx="2"/><path d="M-17 8H17L13 3H-13Z"/>',
      server: '<rect x="-12" y="-15" width="24" height="9" rx="2"/><rect x="-12" y="-4" width="24" height="9" rx="2"/><rect x="-12" y="7" width="24" height="7" rx="2"/><circle cx="-7" cy="-10.5" r="1" fill="' + c + '"/><circle cx="-7" cy="0.5" r="1" fill="' + c + '"/>',
      switch: '<rect x="-20" y="-8" width="40" height="16" rx="3"/>' + [-14, -7, 0, 7, 14].map((p) => `<rect x="${p - 2}" y="-2" width="4" height="5" rx="1" fill="${c}"/>`).join(''),
      hub: '<rect x="-20" y="-8" width="40" height="16" rx="3" stroke-dasharray="4 2"/>' + [-14, -7, 0, 7, 14].map((p) => `<rect x="${p - 2}" y="-2" width="4" height="5" rx="1" fill="${c}"/>`).join(''),
      router: '<rect x="-18" y="-9" width="36" height="18" rx="9"/><path d="M-8 0H8M3-4L8 0L3 4M-3-4L-8 0L-3 4"/>',
      modem: '<rect x="-16" y="-7" width="32" height="14" rx="3"/><circle cx="-8" cy="0" r="1.6" fill="' + c + '"/><circle cx="-2" cy="0" r="1.6" fill="' + c + '"/><path d="M8-7V-14"/>',
      ap: '<rect x="-14" y="-4" width="28" height="9" rx="3"/><path d="M-6-9Q0-14 6-9M-10-13Q0-21 10-13"/>',
      cloud: '<path d="M-18 8Q-24 8-24 2Q-24-4-17-4Q-15-13-6-13Q1-13 3-7Q10-9 13-3Q22-3 22 3Q22 8 14 8Z"/>',
      repeater: '<path d="M-14-9L14 0L-14 9Z"/>', bridge: '<rect x="-16" y="-7" width="32" height="14" rx="3"/><path d="M-9 3Q0-7 9 3"/>', nic: '<rect x="-14" y="-8" width="28" height="16" rx="2"/><rect x="-4" y="-4" width="8" height="8" fill="' + c + '"/>',
      building: '<rect x="-12" y="-14" width="24" height="26" rx="2"/><path d="M-6-8H-2M2-8H6M-6-2H-2M2-2H6M-6 4H-2M2 4H6"/>',
      phone: '<rect x="-7" y="-13" width="14" height="26" rx="3"/>', junction: '<circle r="3.2" fill="' + c + '"/>',
    };
    const sz = kind === 'junction' ? '' : `<rect x="-24" y="-24" width="48" height="58" fill="transparent" class="hit"/>`;
    return `<g class="nh-d${o.sel ? ' sel' : ''}" data-id="${o.id || ''}" transform="translate(${x} ${y})" style="cursor:${o.id ? 'pointer' : 'default'}">${sz}<g fill="${f}" stroke="${c}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${B[kind] || B.pc}</g>${o.down ? `<path d="M-13-13L13 13M13-13L-13 13" stroke="${COL.bad}" stroke-width="2.4"/>` : ''}${label ? `<text y="${kind === 'cloud' ? 3 : kind === 'junction' ? 12 : 26}" text-anchor="middle" font-size="8.5" fill="${o.sel ? COL.acc : '#c7d8ee'}" font-family="system-ui,sans-serif" pointer-events="none">${esc(label)}</text>` : ''}</g>`;
  }
  const line = (a, b, o) => { o = o || {}; return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${o.color || COL.line}" stroke-width="${o.w || 2}" ${o.dash ? 'stroke-dasharray="4 4"' : ''} stroke-linecap="round" opacity="${o.op || 1}"/>`; };
  const txt = (x, y, s, o) => { o = o || {}; return `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" font-size="${o.s || 9}" fill="${o.c || '#c7d8ee'}" font-weight="${o.b ? 700 : 400}" font-family="${o.mono ? 'ui-monospace,Menlo,monospace' : 'system-ui,sans-serif'}" ${o.dir ? `direction="${o.dir}"` : ''} pointer-events="none">${esc(s)}</text>`; };
  const svgWrap = (w, h, inner, id) => `<svg class="nh-svg" viewBox="0 0 ${w} ${h}" ${id ? `id="${id}"` : ''} role="img" aria-label="مشهد تفاعلي" style="direction:ltr">${inner}<g id="${id || 'sv'}-pk"></g></svg>`;

  /** move a packet along points; resolves when done (or immediately when the scene is gone). opts.speed px/s, opts.label, opts.color, opts.onVertex(i) */
  function fly(ctx, pts, o) {
    o = o || {};
    return new Promise((res) => {
      const layer = ctx.box.querySelector('.nh-svg g[id$="-pk"]'); if (!layer || pts.length < 2) return res();
      const seg = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'g'); el.innerHTML = `<rect x="-7" y="-5" width="14" height="10" rx="2.5" fill="${o.color || COL.pkt}" stroke="#000" stroke-opacity=".35"/>${o.label ? `<text y="-8" text-anchor="middle" font-size="7.5" fill="${o.color || COL.pkt}" font-weight="700" font-family="ui-monospace,monospace">${esc(o.label)}</text>` : ''}`; layer.appendChild(el);
      const sp = (o.speed || 150) * ctx.speed(); let t0 = null, lastV = -1, done = false;
      const fin = () => { if (done) return; done = true; try { layer.removeChild(el); } catch (_) {} res(); };
      const step = (now) => {
        if (!ctx.alive()) return fin(); const LY = ctx.box.querySelector('.nh-svg g[id$="-pk"]'); if (!LY) return fin(); if (el.parentNode !== LY) LY.appendChild(el); /* scenes may redraw mid-flight */ if (t0 === null) t0 = now; let d = Math.min(tot, ((now - t0) / 1000) * sp);
        let i = 0, acc = 0; while (i < seg.length - 1 && acc + seg[i] < d) { acc += seg[i]; i++; }
        const k = seg[i] ? (d - acc) / seg[i] : 1, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k; el.setAttribute('transform', `translate(${x} ${y})`);
        if (o.onVertex && i !== lastV) { lastV = i; try { o.onVertex(i); } catch (_) {} }
        if (d >= tot) { if (o.onVertex) try { o.onVertex(pts.length - 1); } catch (_) {} return fin(); } requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      ctx.pending.push(fin);
    });
  }
  const sleep = (ctx, ms) => new Promise((r) => setTimeout(r, ms / ctx.speed()));
  const btn = (id, label, cls) => `<button type="button" class="nh-b${cls ? ' ' + cls : ''}" ${id ? `id="${id}"` : ''}>${label}</button>`;
  const chips = (arr, cur, attr) => `<div class="nh-chips" role="group">${arr.map(([v, l]) => `<button type="button" class="nh-chip" ${attr}="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;
  const fmtBits = (b, flipped) => { const fs = {}; (flipped || []).forEach((i) => (fs[i] = 1)); let o = ''; for (let i = 0; i < b.length; i++) { o += (i && i % 8 === 0 ? ' ' : '') + (fs[i] ? `<b class="nh-flip">${b[i]}</b>` : b[i]); } return o; };

  /* ============================================================ TOPICS ============================================================ */
  const TOPICS = {};

  /* ---------- 1. communication concept ---------- */
  TOPICS.intro = {
    title: 'مفهوم الاتصال وعناصره', short: 'مرسل • وسط • مستقبل • ضجيج', keys: [],
    mount(ctx) {
      const S = { sel: 'tx', msg: 'سلام', noise: 0, parity: false, last: null };
      const INFO = {
        tx: ['المرسل (Sender)', 'المصدر الذي ينتج الرسالة: إنسان أو جهاز. يحوّل الرسالة إلى صورة يفهمها نظام الاتصال، وهي هنا سلسلة بتّات (0/1) لكل حرف.'],
        enc: ['المرمِّز (Encoder)', 'يحوّل الرسالة إلى إشارات مناسبة للإرسال. هنا: كل حرف إلى بايت (8 بتّات) حسب ترميز UTF-8، ومع «بت التكافؤ» يُضاف بت تاسع لكل بايت للكشف عن الخطأ.'],
        ch: ['وسط النقل (Channel)', 'الطريق الذي تسير فيه الإشارة: كابل نحاسي أو ألياف ضوئية أو موجات لاسلكية. هو المكان الذي يدخل فيه الضجيج (Noise) فيقلب بعض البتّات.'],
        dec: ['المفكِّك (Decoder)', 'يعيد الإشارة إلى رسالة: يجمع كل 8 بتّات في حرف، ويفحص بت التكافؤ إن وُجد ليكتشف الأخطاء.'],
        rx: ['المستقبل (Receiver)', 'الجهة التي تتلقى الرسالة. تكون الرسالة صحيحة فقط إذا وصلت البتّات كما أُرسلت.'],
      };
      const pos = { tx: 30, enc: 95, ch: 160, dec: 225, rx: 290 };
      const draw = () => {
        let s = ''; const ids = ['tx', 'enc', 'ch', 'dec', 'rx'];
        for (let i = 0; i < 4; i++) s += line([pos[ids[i]] + 17, 55], [pos[ids[i + 1]] - 17, 55], { dash: i === 1 });
        s += dev('pc', pos.tx, 55, 'المرسل', { id: 'tx', sel: S.sel === 'tx' }) + dev('bridge', pos.enc, 55, 'مرمِّز', { id: 'enc', sel: S.sel === 'enc' }) + dev('cloud', pos.ch, 55, 'الوسط', { id: 'ch', sel: S.sel === 'ch' }) + dev('bridge', pos.dec, 55, 'مفكِّك', { id: 'dec', sel: S.sel === 'dec' }) + dev('pc', pos.rx, 55, 'المستقبل', { id: 'rx', sel: S.sel === 'rx' });
        if (S.noise > 0) s += txt(pos.ch, 22, '⚡ ضجيج ' + S.noise + '%', { c: COL.warn, s: 8.5, b: 1 });
        ctx.scene.innerHTML = svgWrap(320, 105, s, 'sc');
      };
      const info = () => ctx.info(`<b>${INFO[S.sel][0]}</b><p>${INFO[S.sel][1]}</p>`);
      ctx.controls.innerHTML = `<label class="nh-l">الرسالة <input class="nh-in" id="nh-msg" maxlength="12" value="${esc(S.msg)}"></label><div class="nh-l">مستوى الضجيج في الوسط ${chips([[0, 'لا ضجيج'], [1, '1%'], [3, '3%'], [8, '8%'], [20, '20%']], S.noise, 'data-noise')}</div><label class="nh-chk"><input type="checkbox" id="nh-par"> أضف بت تكافؤ (للكشف عن الخطأ)</label><div class="nh-row">${btn('nh-send', '▶ أرسل الرسالة', 'pri')}</div>`;
      ctx.box.querySelector('#nh-msg').oninput = (e) => (S.msg = e.target.value);
      ctx.box.querySelector('#nh-par').onchange = (e) => (S.parity = e.target.checked);
      ctx.box.addEventListener('click', async (e) => {
        const n = e.target.closest('[data-noise]'); if (n) { S.noise = +n.dataset.noise; ctx.box.querySelectorAll('[data-noise]').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.noise === S.noise))); draw(); return; }
        const d = e.target.closest('.nh-d[data-id]'); if (d) { S.sel = d.dataset.id; draw(); info(); return; }
        if (e.target.closest('#nh-send')) {
          if (!S.msg) { ctx.live('اكتب رسالة أولاً.'); return; }
          const bits = NL.textBits(S.msg), sent = S.parity ? NL.addParity(bits) : bits, seed = (Math.random() * 1e9) | 0, nz = NL.noise(sent, S.noise / 100, seed);
          const recvBits = S.parity ? NL.stripParity(nz.bits) : nz.bits, text = NL.bitsText(recvBits), bad = S.parity ? NL.checkParity(nz.bits) : [];
          S.last = { sent, got: nz.bits, flipped: nz.flipped, text, bad, same: text === S.msg };
          ctx.facts([`الرسالة المرسلة: ${S.msg} (${sent.length} بتّ${S.parity ? '، مع بت تكافؤ' : ''})`, `الضجيج: ${S.noise}% — انقلب ${nz.flipped.length} بتّاً`, `النص المستلم: ${text}`, S.parity ? (bad.length ? `بت التكافؤ كشف خطأ في ${bad.length} بايت` : nz.flipped.length ? 'بت التكافؤ لم يكشف الخطأ (تغيّر عدد زوجي من البتّات)' : 'لا أخطاء') : 'لا يوجد بت تكافؤ']);
          ctx.live('جارٍ الإرسال…'); const y = 55, P = [[pos.tx, y], [pos.enc, y], [pos.ch, y], [pos.dec, y], [pos.rx, y]];
          await fly(ctx, P, { label: 'bits', speed: 120 });
          ctx.live(`<div class="nh-r"><div><span class="nh-k">المرسَل</span><code class="nh-bits" dir="ltr">${fmtBits(S.last.sent)}</code></div><div><span class="nh-k">المستلَم</span><code class="nh-bits" dir="ltr">${fmtBits(S.last.got, S.last.flipped)}</code></div></div><p>انقلب <b>${nz.flipped.length}</b> من ${sent.length} بتّاً. النص الذي وصل: <b class="${S.last.same ? 'ok' : 'bad'}">«${esc(text)}»</b> ${S.last.same ? '— مطابق للمرسل ✓' : '— <span class="bad">يختلف عن المرسل ✕</span>'}</p>${S.parity ? `<p>${bad.length ? `<b class="ok">اكتشف بت التكافؤ الخطأ</b> في البايت رقم ${bad.map((i) => i + 1).join('، ')} — يمكن طلب إعادة الإرسال.` : nz.flipped.length ? '<b class="bad">لم يكتشف بت التكافؤ الخطأ</b>: انقلب عدد زوجي من البتّات داخل بايت واحد، فبقي عدد الواحدات زوجياً.' : 'لا أخطاء في هذه المرة.'}</p>` : nz.flipped.length ? '<p class="bad">لا توجد وسيلة للكشف عن الخطأ هنا: فعّل بت التكافؤ وأعد المحاولة.</p>' : ''}`);
          ctx.emit({ type: 'send' });
        }
      });
      draw(); info(); ctx.live('اضغط «أرسل الرسالة» وغيّر مستوى الضجيج لترى كيف تنقلب البتّات في الوسط.');
      ctx.state = () => S;
    },
  };

  /* ---------- 2. LAN / MAN / WAN ---------- */
  TOPICS.scale = {
    title: 'الشبكات LAN و MAN و WAN', short: 'المدى • الملكية • زمن الانتشار', keys: ['lan'],
    mount(ctx) {
      const S = { sel: 'lan', km: 0.1 };
      const T = { lan: { ar: 'شبكة محلية LAN', range: 'من غرفة إلى مبنى أو حرم جامعي (حتى بضعة كيلومترات)', own: 'مؤسسة واحدة', speed: 'عالية (100 Mbps – 10 Gbps)', tech: 'إيثرنت، Wi-Fi', max: 2 }, man: { ar: 'شبكة حضرية MAN', range: 'مدينة أو منطقة (نحو 2 – 100 كم)', own: 'شركة اتصالات أو جهة بلدية', speed: 'عالية (ألياف ضوئية)', tech: 'ألياف ضوئية، ربط لاسلكي', max: 100 }, wan: { ar: 'شبكة واسعة WAN', range: 'بين المدن والدول والقارات (أكثر من 100 كم)', own: 'مزوّدو خدمة متعددون', speed: 'متفاوتة (تتأثر بالتكلفة)', tech: 'خطوط مؤجّرة، أقمار صناعية، كوابل بحرية', max: 40000 } };
      const kind = (km) => (km <= 2 ? 'lan' : km <= 100 ? 'man' : 'wan');
      const sc = () => {
        let s = '';
        if (S.sel === 'lan') { s += line([160, 60], [60, 30]) + line([160, 60], [60, 90]) + line([160, 60], [260, 30]) + line([160, 60], [260, 90]); s += dev('pc', 60, 30, 'PC1', { id: 'a' }) + dev('pc', 60, 90, 'PC2', { id: 'b' }) + dev('switch', 160, 60, 'Switch', { id: 'sw' }) + dev('printer' in {} ? 'pc' : 'laptop', 260, 30, 'لابتوب', { id: 'c' }) + dev('server', 260, 90, 'Server', { id: 'd' }); }
        else if (S.sel === 'man') { s += line([50, 60], [160, 25], { color: COL.acc }) + line([160, 25], [270, 60], { color: COL.acc }) + line([270, 60], [160, 100], { color: COL.acc }) + line([160, 100], [50, 60], { color: COL.acc }); s += dev('building', 50, 60, 'فرع 1', { id: 'a' }) + dev('building', 160, 25, 'فرع 2', { id: 'b' }) + dev('building', 270, 60, 'فرع 3', { id: 'c' }) + dev('building', 160, 100, 'المقر', { id: 'd' }) + txt(160, 62, 'ألياف ضوئية', { c: COL.acc, s: 8 }); }
        else { s += line([45, 60], [160, 60], { color: COL.warn, dash: 1 }) + line([160, 60], [275, 60], { color: COL.warn, dash: 1 }) + line([45, 60], [45, 60]); s += dev('router', 45, 60, 'مدينة A', { id: 'a' }) + dev('cloud', 160, 60, 'الإنترنت / مزوّدو الخدمة', { id: 'b' }) + dev('router', 275, 60, 'بلد B', { id: 'c' }); }
        s += txt(160, 118, T[S.sel].ar, { c: COL.acc, b: 1, s: 10 });
        ctx.scene.innerHTML = svgWrap(320, 125, s, 'sc');
      };
      const verdict = () => {
        const k = kind(S.km), delay = (S.km * 1000) / 2e8 * 1000; // ms one way in fibre ≈ 2·10^8 m/s
        ctx.live(`<p>المسافة <b>${S.km < 1 ? S.km * 1000 + ' م' : S.km + ' كم'}</b> ⇒ تُصنَّف عادة <b class="ok">${T[k].ar}</b>.</p><p>زمن انتشار الإشارة في الألياف في اتجاه واحد = المسافة ÷ سرعة الضوء في الزجاج (≈ 200000 كم/ث) = <b>${delay < 0.01 ? delay.toFixed(4) : delay.toFixed(2)} ملّي ثانية</b> — وهذا قبل أي زمن معالجة في الأجهزة.</p>`);
        ctx.facts([`المسافة: ${S.km} كم`, `التصنيف: ${T[k].ar}`, `زمن الانتشار في اتجاه واحد: ${delay.toFixed(3)} ملّي ثانية`]);
      };
      const infoCard = () => { const t = T[S.sel]; ctx.info(`<b>${t.ar}</b><table class="nh-t"><tr><th>المدى</th><td>${t.range}</td></tr><tr><th>الملكية</th><td>${t.own}</td></tr><tr><th>السرعة</th><td>${t.speed}</td></tr><tr><th>تقنيات شائعة</th><td>${t.tech}</td></tr></table>`); };
      const marks = [0.01, 0.1, 1, 10, 100, 1000, 10000], toKm = (v) => Math.pow(10, -2 + (v / 100) * 6);
      ctx.controls.innerHTML = `<div class="nh-l">النوع ${chips([['lan', 'LAN'], ['man', 'MAN'], ['wan', 'WAN']], S.sel, 'data-k')}</div><label class="nh-l">المسافة بين الطرفين: <b id="nh-kmv"></b><input type="range" id="nh-km" min="0" max="100" value="${Math.round((Math.log10(S.km) + 2) / 6 * 100)}" aria-label="المسافة بالكيلومتر"></label><div class="nh-row">${btn('nh-go', '▶ أرسل حزمة عبر الشبكة', 'pri')}</div>`;
      const setKm = (v) => { S.km = +(toKm(v) < 1 ? toKm(v).toFixed(3) : toKm(v) < 10 ? toKm(v).toFixed(1) : Math.round(toKm(v))); ctx.box.querySelector('#nh-kmv').textContent = S.km < 1 ? S.km * 1000 + ' م' : S.km + ' كم'; };
      setKm(+ctx.box.querySelector('#nh-km').value);
      ctx.box.querySelector('#nh-km').oninput = (e) => { setKm(+e.target.value); const k = kind(S.km); if (k !== S.sel) { S.sel = k; ctx.box.querySelectorAll('[data-k]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.k === S.sel))); sc(); infoCard(); } verdict(); };
      ctx.box.addEventListener('click', async (e) => {
        const k = e.target.closest('[data-k]'); if (k) { S.sel = k.dataset.k; S.km = { lan: 0.1, man: 20, wan: 2000 }[S.sel]; ctx.box.querySelector('#nh-km').value = Math.round((Math.log10(S.km) + 2) / 6 * 100); setKm(+ctx.box.querySelector('#nh-km').value); ctx.box.querySelectorAll('[data-k]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.k === S.sel))); sc(); infoCard(); verdict(); return; }
        if (e.target.closest('#nh-go')) {
          const P = S.sel === 'lan' ? [[60, 30], [160, 60], [260, 90]] : S.sel === 'man' ? [[50, 60], [160, 25], [270, 60]] : [[45, 60], [160, 60], [275, 60]];
          await fly(ctx, P, { label: 'pkt', speed: S.sel === 'lan' ? 160 : S.sel === 'man' ? 110 : 70 }); verdict(); ctx.emit({ type: 'send' });
        }
      });
      sc(); infoCard(); verdict();
    },
  };

  /* ---------- 3. topologies ---------- */
  TOPICS.topo = {
    title: 'طوبولوجيا الشبكات', short: 'Bus • Star • Ring • Mesh • Tree', keys: ['topology'],
    mount(ctx) {
      const S = { kind: 'star', dn: {}, dl: {}, sel: null, a: 'p0', b: 'p3' };
      const NOTE = {
        bus: ['ناقل Bus', 'كل الأجهزة على كابل رئيسي واحد. رخيصة وبسيطة، لكن قطع الكابل في أي موضع يقسم الشبكة، وكل الأجهزة تتشارك الوسط (تصادم).'],
        star: ['نجمة Star', 'كل جهاز له كابل خاص إلى مبدّل مركزي. عطل جهاز واحد لا يؤثر على الباقين، لكن عطل المبدّل المركزي يوقف الشبكة كلها. هي الأكثر استعمالاً اليوم.'],
        ring: ['حلقة Ring', 'كل جهاز موصول بجاره، فتتكوّن حلقة مغلقة. قطع وصلة واحدة لا يفصل الشبكة إن كانت الوصلات ثنائية الاتجاه (الحلقة الأحادية الاتجاه تتوقف).'],
        mesh: ['شبكة كاملة Mesh', 'كل جهاز موصول بكل جهاز آخر: موثوقية عالية جداً وعدة مسارات، لكن عدد الكوابل يتضاعف: n(n-1)/2.'],
        tree: ['شجرة Tree', 'مبدّلات في هرم: جذر وفروع. توسعة سهلة، لكن عطل مبدّل يعزل كل الفرع تحته.'],
      };
      let topo = NL.topology(S.kind);
      const nodeById = (id) => topo.nodes.find((n) => n.id === id);
      const load = (k) => { S.kind = k; topo = NL.topology(k); S.dn = {}; S.dl = {}; S.sel = null; const ends = topo.nodes.filter((n) => n.dev && n.kind !== 'switch'); S.a = ends[0].id; S.b = ends[ends.length - 1].id; };
      const draw = () => {
        let s = '';
        topo.links.forEach((l) => { const a = nodeById(l.a), b = nodeById(l.b), dn = S.dl[l.id]; s += `<g class="nh-lk" data-link="${l.id}" style="cursor:pointer"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="transparent" stroke-width="14"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${dn ? COL.bad : S.sel === 'L' + l.id ? COL.acc : COL.line}" stroke-width="${S.sel === 'L' + l.id ? 3 : 2}" ${dn ? 'stroke-dasharray="3 5"' : ''}/>${dn ? `<text x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 + 3}" text-anchor="middle" font-size="12" fill="${COL.bad}" pointer-events="none">✕</text>` : ''}</g>`; });
        if (S.kind === 'bus') s += txt(20, 88, '▮', { c: COL.warn, s: 10 }) + txt(300, 88, '▮', { c: COL.warn, s: 10 }) + txt(160, 120, 'المنهي (Terminator) في طرفَي الكابل', { c: COL.mut, s: 7.5 });
        topo.nodes.forEach((n) => { s += dev(n.kind, n.x, n.y, n.label, { id: n.dev ? n.id : '', sel: S.sel === n.id, down: !!S.dn[n.id] }); });
        ctx.scene.innerHTML = svgWrap(320, 200, s, 'sc');
      };
      const R = () => NL.reach(topo, S.dn, S.dl);
      const status = () => {
        const r = R(), links = NL.cableCount(topo), downN = Object.keys(S.dn).length, downL = Object.keys(S.dl).length;
        const ok = r.ok === r.tot; ctx.live(`<p>عدد الكوابل: <b>${links}</b> • أعطال: <b>${downN}</b> جهاز و<b>${downL}</b> وصلة.</p><p>أزواج الأجهزة التي تستطيع التواصل الآن: <b class="${ok ? 'ok' : r.ok ? 'warn' : 'bad'}">${r.ok} من ${r.tot}</b> ${ok ? '— الشبكة سليمة' : r.ok === 0 ? '— الشبكة متوقفة بالكامل' : '— الشبكة منقسمة'}.</p>`);
        ctx.facts([`الطوبولوجيا: ${NOTE[S.kind][0]}`, `الكوابل: ${links}`, `الأعطال: ${downN} جهاز، ${downL} وصلة`, `أزواج تستطيع التواصل: ${r.ok} من ${r.tot}`]);
      };
      const info = () => {
        const lst = topo.nodes.filter((n) => n.dev && n.kind !== 'switch' || n.kind === 'switch');
        let h = `<b>${NOTE[S.kind][0]}</b><p>${NOTE[S.kind][1]}</p>`;
        if (S.sel && S.sel[0] !== 'L') { const n = nodeById(S.sel); h += `<hr><b>${esc(n.label)}</b> — ${S.dn[n.id] ? '<span class="bad">معطّل</span>' : '<span class="ok">يعمل</span>'} ${btn('nh-tg', S.dn[n.id] ? 'أعد تشغيله' : 'عطّل هذا الجهاز', 'sm')}`; }
        else if (S.sel) { const l = topo.links.find((x) => 'L' + x.id === S.sel); h += `<hr><b>وصلة ${esc(nodeById(l.a).label || 'كابل')} ↔ ${esc(nodeById(l.b).label || 'كابل')}</b> — ${S.dl[l.id] ? '<span class="bad">مقطوعة</span>' : '<span class="ok">سليمة</span>'} ${btn('nh-tg', S.dl[l.id] ? 'أعد توصيلها' : 'اقطع هذه الوصلة', 'sm')}`; }
        else h += '<p class="nh-m">المس جهازاً أو وصلة لتعطيلها أو قطعها، ثم راقب أي الأجهزة ما زالت تتواصل.</p>';
        ctx.info(h);
      };
      const ctl = () => {
        const ends = topo.nodes.filter((n) => n.dev && n.kind !== 'switch');
        ctx.controls.innerHTML = `<div class="nh-l">الطوبولوجيا ${chips([['bus', 'Bus'], ['star', 'Star'], ['ring', 'Ring'], ['mesh', 'Mesh'], ['tree', 'Tree']], S.kind, 'data-t')}</div><div class="nh-row"><label class="nh-l">من <select class="nh-in" id="nh-a">${ends.map((n) => `<option value="${n.id}" ${n.id === S.a ? 'selected' : ''}>${esc(n.label)}</option>`).join('')}</select></label><label class="nh-l">إلى <select class="nh-in" id="nh-b">${ends.map((n) => `<option value="${n.id}" ${n.id === S.b ? 'selected' : ''}>${esc(n.label)}</option>`).join('')}</select></label>${btn('nh-go', '▶ أرسل', 'pri')}${btn('nh-heal', 'أصلح كل الأعطال')}</div>`;
        ctx.box.querySelector('#nh-a').onchange = (e) => (S.a = e.target.value); ctx.box.querySelector('#nh-b').onchange = (e) => (S.b = e.target.value);
      };
      ctx.box.addEventListener('click', async (e) => {
        const t = e.target.closest('[data-t]'); if (t) { load(t.dataset.t); ctl(); draw(); info(); status(); return; }
        const d = e.target.closest('.nh-d[data-id]'); if (d && d.dataset.id) { S.sel = d.dataset.id; draw(); info(); return; }
        const l = e.target.closest('[data-link]'); if (l) { S.sel = 'L' + l.dataset.link; draw(); info(); return; }
        if (e.target.closest('#nh-tg')) { if (S.sel[0] === 'L') { const id = S.sel.slice(1); S.dl[id] ? delete S.dl[id] : (S.dl[id] = 1); } else S.dn[S.sel] ? delete S.dn[S.sel] : (S.dn[S.sel] = 1); draw(); info(); status(); ctx.emit({ type: 'fault' }); return; }
        if (e.target.closest('#nh-heal')) { S.dn = {}; S.dl = {}; draw(); info(); status(); return; }
        if (e.target.closest('#nh-go')) {
          if (S.a === S.b) { ctx.live('اختر جهازين مختلفين.'); return; }
          const p = NL.path(topo, S.a, S.b, S.dn, S.dl); if (!p) { ctx.live(`<p class="bad">لا يوجد مسار سليم من ${esc(nodeById(S.a).label)} إلى ${esc(nodeById(S.b).label)}: انقطع الطريق بسبب العطل.</p>`); ctx.emit({ type: 'send', ok: false }); return; }
          const P = p.map((id) => [nodeById(id).x, nodeById(id).y]); const names = p.filter((id) => nodeById(id).kind !== 'junction').map((id) => nodeById(id).label);
          await fly(ctx, P, { label: 'data', speed: 130 }); ctx.live(`<p class="ok">وصلت الحزمة عبر: ${names.map(esc).join(' ← ')}</p>` + (S.kind === 'bus' ? '<p class="nh-m">في الـBus يسمع كل جهاز الإشارة على الكابل، ويلتقطها صاحب العنوان فقط.</p>' : '')); ctx.emit({ type: 'send', ok: true });
        }
      });
      ctl(); draw(); info(); status();
      ctx.state = () => ({ S, topo, reach: R });
    },
  };

  /* ---------- 4. components and devices ---------- */
  TOPICS.devices = {
    title: 'مكوّنات الشبكة وأجهزتها', short: 'NIC • Hub • Switch • Router • Modem', keys: ['hub', 'switch', 'router', 'modem', 'repeater'],
    mount(ctx) {
      const D = {
        nic: ['بطاقة الشبكة NIC', 'تربط الجهاز بالشبكة ولها عنوان MAC فريد مكوّن من 48 بتّاً.', 'الطبقتان 1–2'],
        pc: ['حاسوب (جهاز نهاية)', 'ينشئ البيانات ويستقبلها. له عنوان MAC (على البطاقة) وعنوان IP (على الشبكة).', 'كل الطبقات'],
        hub: ['المجمّع Hub', 'يعيد إرسال أي إشارة تصله إلى كل منافذه الأخرى دون تمييز؛ لا يفهم العناوين، وكل الأجهزة تتشارك السعة.', 'الطبقة 1'],
        switch: ['المبدّل Switch', 'يقرأ عنوان MAC في الإطار ويتعلّم أي جهاز خلف أي منفذ، فيرسل الإطار إلى المنفذ المقصود فقط.', 'الطبقة 2'],
        bridge: ['الجسر Bridge', 'يصل شبكتين محليتين ويمرّر الإطارات بينهما بناءً على عناوين MAC (مبدّل بمنفذين في الأصل).', 'الطبقة 2'],
        repeater: ['المكرّر Repeater', 'يقوّي الإشارة ويعيد توليدها ليمتد الكابل لمسافة أبعد، دون أي فهم للبيانات.', 'الطبقة 1'],
        router: ['الموجّه Router', 'يصل شبكات مختلفة ويقرر المسار بناءً على عنوان IP وجدول التوجيه؛ وهو غالباً «البوابة» التي تخرج منها الأجهزة إلى الإنترنت.', 'الطبقة 3'],
        modem: ['المودم Modem', 'يحوّل الإشارة الرقمية إلى إشارة مناسبة لخط المزوّد (هاتف/ألياف/كابل تلفاز) وبالعكس.', 'الطبقة 1'],
        cloud: ['الإنترنت', 'مجموعة هائلة من الشبكات المترابطة عبر موجّهات مزوّدي الخدمة.', '—'],
        server: ['الخادم Server', 'حاسوب يقدّم خدمات للأجهزة الأخرى: ويب، بريد، ملفات، DNS...', 'كل الطبقات'],
      };
      const S = { sel: 'switch' };
      const P = { pc1: [28, 30], pc2: [28, 90], sw: [105, 60], rt: [185, 60], md: [245, 60], net: [295, 60] };
      const draw = () => {
        let s = line(P.pc1, P.sw) + line(P.pc2, P.sw) + line(P.sw, P.rt) + line(P.rt, P.md) + line(P.md, [270, 60]);
        s += dev('pc', ...P.pc1, 'PC1', { id: 'pc', sel: S.sel === 'pc' }) + dev('laptop', ...P.pc2, 'PC2', { id: 'pc2', sel: false }) + dev('switch', ...P.sw, 'Switch', { id: 'switch', sel: S.sel === 'switch' }) + dev('router', ...P.rt, 'Router', { id: 'router', sel: S.sel === 'router' }) + dev('modem', ...P.md, 'Modem', { id: 'modem', sel: S.sel === 'modem' }) + dev('cloud', 295, 60, 'الإنترنت', { id: 'cloud', sel: S.sel === 'cloud' });
        s += txt(105, 100, 'داخل الشبكة المحلية', { c: COL.mut, s: 7.5 }) + txt(220, 100, 'نحو مزوّد الخدمة', { c: COL.mut, s: 7.5 });
        ctx.scene.innerHTML = svgWrap(320, 112, s, 'sc');
      };
      const info = () => { const [n, t, l] = D[S.sel === 'pc2' ? 'pc' : S.sel]; ctx.info(`<b>${n}</b><p>${t}</p><p class="nh-m">يعمل في: ${l}</p>`); };
      ctx.controls.innerHTML = `<div class="nh-l">أجهزة أخرى للتعرّف عليها ${chips([['nic', 'NIC'], ['hub', 'Hub'], ['repeater', 'Repeater'], ['bridge', 'Bridge'], ['server', 'Server']], '', 'data-d')}</div><div class="nh-row">${btn('nh-go', '▶ أرسل من PC1 إلى الإنترنت', 'pri')}</div>`;
      ctx.box.addEventListener('click', async (e) => {
        const c = e.target.closest('[data-d]'); if (c) { S.sel = c.dataset.d; draw(); info(); return; }
        const d = e.target.closest('.nh-d[data-id]'); if (d) { S.sel = d.dataset.id; draw(); info(); return; }
        if (e.target.closest('#nh-go')) {
          const stops = [['pc', P.pc1, 'PC1 ينشئ الإطار ويضع عنوان MAC الهدف: عنوان الموجّه (البوابة).'], ['switch', P.sw, 'المبدّل يقرأ MAC الهدف ويمرّر الإطار إلى منفذ الموجّه فقط (الطبقة 2).'], ['router', P.rt, 'الموجّه يقرأ IP الهدف (خارج الشبكة) ويختار المسار ويعيد كتابة إطار جديد (الطبقة 3).'], ['modem', P.md, 'المودم يحوّل البتّات إلى إشارة يفهمها خط المزوّد (الطبقة 1).'], ['cloud', [295, 60], 'الإشارة وصلت إلى شبكة المزوّد، ومنها إلى الإنترنت.']];
          await fly(ctx, stops.map((x) => x[1]), { label: 'data', speed: 90, onVertex: (i) => { S.sel = stops[i][0]; draw(); info(); ctx.live(`<p><b>${i + 1}.</b> ${stops[i][2]}</p>`); } }); ctx.emit({ type: 'send' });
        }
      });
      draw(); info(); ctx.live('اختر جهازاً من الرسم أو من القائمة، أو أرسل حزمة لترى ماذا يفعل كل جهاز في طريقها.');
    },
  };

  /* ---------- 5. media and cables ---------- */
  TOPICS.media = {
    title: 'وسائط النقل والكابلات', short: 'UTP • STP • Coaxial • Fiber • RJ-45', keys: [],
    mount(ctx) {
      const S = { c: 'utp', m: 60, wire: 'straight', pin: 1 };
      const FN = { 1: 'TX+ إرسال', 2: 'TX− إرسال', 3: 'RX+ استقبال', 4: 'غير مستعمل (10/100)', 5: 'غير مستعمل (10/100)', 6: 'RX− استقبال', 7: 'غير مستعمل (10/100)', 8: 'غير مستعمل (10/100)' };
      const draw = () => {
        const v = NL.cableVerdict(S.c, S.m), c = NL.CABLES[S.c], n = Math.min(8, v.repeaters + 2); let s = '', w = 270, x0 = 25;
        s += line([x0, 40], [x0 + w, 40], { color: v.ok ? COL.ok : COL.warn, w: 4 });
        const dots = []; for (let i = 0; i <= 20; i++) dots.push(i);
        dots.forEach((i) => { const x = x0 + (w * i) / 20; const frac = Math.min(1, (S.m * i) / 20 / c.max); const op = Math.max(0.12, 1 - (frac % 1)); s += `<circle cx="${x}" cy="40" r="3" fill="${COL.acc}" opacity="${op.toFixed(2)}"/>`; });
        s += dev('pc', x0, 40, 'المرسل') + dev('pc', x0 + w, 40, 'المستقبل'); for (let k = 1; k <= v.repeaters; k++) s += dev('repeater', x0 + (w * k) / (v.repeaters + 1), 40, 'مكرّر ' + k);
        s += txt(160, 95, `${S.m} م — الحد الاسمي لهذا الكابل ${c.max} م`, { c: v.ok ? COL.ok : COL.warn, s: 9.5, b: 1 });
        ctx.scene.innerHTML = svgWrap(320, 105, s, 'sc');
      };
      const verdict = () => {
        const v = NL.cableVerdict(S.c, S.m), c = NL.CABLES[S.c];
        ctx.live(`<p>${v.ok ? `<b class="ok">المسافة ضمن الحد</b> (${Math.round(v.frac * 100)}% من الحد الاسمي): الكابل يعمل دون مكرّر.` : `<b class="warn">المسافة أكبر من الحد الاسمي (${c.max} م)</b>: تحتاج <b>${v.repeaters}</b> مكرّر/مقوّي للإشارة، أو كابلاً أطول مدى مثل الألياف.`}</p><p class="nh-m">تلاشي النقاط على الخط تمثيل مبسّط لضعف الإشارة مع المسافة، وهو ليس قياساً فعلياً.</p>`);
        ctx.facts([`الكابل: ${c.ar}`, `المسافة: ${S.m} م (الحد ${c.max} م)`, v.ok ? 'ضمن الحد' : `يحتاج ${v.repeaters} مكرّراً`]);
      };
      const info = () => { const c = NL.CABLES[S.c]; ctx.info(`<b>${c.ar}</b><table class="nh-t"><tr><th>المدى</th><td>${c.note}</td></tr><tr><th>السرعة</th><td>${c.speed}</td></tr><tr><th>التداخل</th><td>${c.emi}</td></tr><tr><th>التكلفة</th><td>${c.cost}</td></tr><tr><th>الموصّل</th><td>${c.conn}</td></tr></table>`); };
      const wiring = () => {
        const wr = ctx.box.querySelector('#nh-wire'); let s = '';
        for (let i = 1; i <= 8; i++) { const y = 10 + (i - 1) * 16, j = NL.cablePin(S.wire, i), y2 = 10 + (j - 1) * 16, [nm, col, stripe] = NL.T568B[i - 1]; const jc = NL.T568B[j - 1]; s += `<line x1="55" y1="${y}" x2="205" y2="${y2}" stroke="${stripe}" stroke-width="${S.pin === i ? 4 : 2.4}" ${nm.startsWith('أبيض') ? 'stroke-dasharray="5 3"' : ''} opacity="${S.pin === i ? 1 : 0.75}"/><g data-pin="${i}" style="cursor:pointer"><rect x="2" y="${y - 7}" width="70" height="14" rx="3" fill="${S.pin === i ? 'rgba(34,211,238,.25)' : '#12253f'}" stroke="${S.pin === i ? COL.acc : COL.line}"/><text x="8" y="${y + 3}" font-size="8.5" fill="#c7d8ee">${i} · ${nm}</text></g><rect x="205" y="${y2 - 7}" width="70" height="14" rx="3" fill="#12253f" stroke="${S.pin === i ? COL.acc : COL.line}"/><text x="211" y="${y2 + 3}" font-size="8.5" fill="#c7d8ee">${j} · ${jc[0]}</text>`; }
        wr.innerHTML = `<svg viewBox="0 0 280 142" class="nh-svg" style="direction:ltr">${s}</svg>`;
        const j = NL.cablePin(S.wire, S.pin); ctx.box.querySelector('#nh-wnote').innerHTML = `الطرف الأول: الدبوس ${S.pin} (${FN[S.pin]}) ⇒ الطرف الثاني: الدبوس ${j} (${FN[j]}). ${S.wire === 'straight' ? 'الكابل المستقيم يصل الدبوس بنفس رقمه: يصل جهازاً بمبدّل أو موجّه.' : 'الكابل المتقاطع يبدّل 1↔3 و2↔6 فيتحوّل إرسال الطرف الأول إلى استقبال الثاني: يصل جهازين متماثلين (حاسوب بحاسوب) مباشرة.'}`;
      };
      ctx.controls.innerHTML = `<div class="nh-l">نوع الوسط ${chips(Object.keys(NL.CABLES).map((k) => [k, NL.CABLES[k].ar.split(' ')[0] + ' ' + (k === 'utp' ? 'UTP' : k === 'stp' ? 'STP' : k === 'coax' ? '' : '')]).map(([k, l]) => [k, { utp: 'UTP', stp: 'STP', coax: 'Coaxial', fiber: 'Fiber' }[k]]), S.c, 'data-c')}</div><label class="nh-l">الطول: <b id="nh-mv">${S.m} م</b><input type="range" id="nh-m" min="1" max="2500" value="${S.m}" aria-label="طول الكابل بالمتر"></label><hr><div class="nh-l"><b>ترتيب أسلاك RJ-45 (معيار T568B)</b> ${chips([['straight', 'مستقيم Straight'], ['crossover', 'متقاطع Crossover']], S.wire, 'data-w')}</div><div id="nh-wire"></div><p class="nh-m" id="nh-wnote"></p>`;
      ctx.box.querySelector('#nh-m').oninput = (e) => { S.m = +e.target.value; ctx.box.querySelector('#nh-mv').textContent = S.m + ' م'; draw(); verdict(); };
      ctx.box.addEventListener('click', (e) => {
        const c = e.target.closest('[data-c]'); if (c) { S.c = c.dataset.c; ctx.box.querySelectorAll('[data-c]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.c === S.c))); draw(); verdict(); info(); return; }
        const w = e.target.closest('[data-w]'); if (w) { S.wire = w.dataset.w; ctx.box.querySelectorAll('[data-w]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.w === S.wire))); wiring(); return; }
        const p = e.target.closest('[data-pin]'); if (p) { S.pin = +p.dataset.pin; wiring(); }
      });
      draw(); verdict(); info(); wiring();
    },
  };

  /* ---------- 6. data transmission basics ---------- */
  TOPICS.xmit = {
    title: 'أساسيات نقل البيانات', short: 'اتجاه الإرسال • تسلسلي/متوازٍ • الإشارة • زمن النقل', keys: [],
    mount(ctx) {
      const S = { tab: 'dir', mode: 'half', busy: null, bytes: 4, lines: 8, ser: 'serial', text: 'Hi', size: 100, su: 'MB', rate: 100, ru: 'Mbps' };
      const tabs = [['dir', 'اتجاه الإرسال'], ['par', 'تسلسلي ومتوازٍ'], ['sig', 'الإشارة الرقمية'], ['time', 'زمن النقل']];
      const body = ctx.box.querySelector('.nh-sub') || (() => { const d = document.createElement('div'); d.className = 'nh-sub'; ctx.controls.after(d); return d; })();
      const render = () => {
        ctx.controls.innerHTML = chips(tabs, S.tab, 'data-tab');
        if (S.tab === 'dir') dir(); else if (S.tab === 'par') par(); else if (S.tab === 'sig') sig(); else time();
      };
      const dir = () => {
        const MODE = { simplex: ['أحادي الاتجاه Simplex', 'الإرسال في اتجاه واحد فقط دائماً: مثل البث الإذاعي والتلفزيوني ولوحة المفاتيح نحو الحاسوب.'], half: ['نصف مزدوج Half-Duplex', 'الاتجاهان ممكنان لكن بالتناوب: لا يتحدث الطرفان معاً. مثل جهاز اللاسلكي (walkie-talkie).'], full: ['مزدوج كامل Full-Duplex', 'الاتجاهان في الوقت نفسه. مثل المكالمة الهاتفية، ومنافذ المبدّلات الحديثة.'] };
        const sc = () => { let s = line([60, 50], [260, 50], { w: 3 }) + dev('pc', 40, 50, 'A') + dev('pc', 280, 50, 'B'); s += txt(160, 22, MODE[S.mode][0], { c: COL.acc, b: 1 }); ctx.scene.innerHTML = svgWrap(320, 100, s, 'sc'); };
        ctx.scene.innerHTML = ''; sc();
        ctx.box.querySelector('.nh-sub').innerHTML = `<div class="nh-l">النمط ${chips([['simplex', 'Simplex'], ['half', 'Half'], ['full', 'Full']], S.mode, 'data-mode')}</div><div class="nh-row">${btn('nh-ab', 'A ← يرسل إلى B', 'pri')}${btn('nh-ba', 'B ← يرسل إلى A', 'pri')}</div>`;
        ctx.info(`<b>${MODE[S.mode][0]}</b><p>${MODE[S.mode][1]}</p>`); ctx.live('اضغط زرَّي الإرسال معاً (وبسرعة) لترى هل يسمح النمط بإرسال الاتجاهين في وقت واحد.'); S.sc = sc;
      };
      const par = () => {
        const cyc = NL.serialParallel(S.bytes, S.ser, S.lines), ser = NL.serialParallel(S.bytes, 'serial'), parc = NL.serialParallel(S.bytes, 'parallel', S.lines);
        let s = ''; const n = S.ser === 'serial' ? 1 : S.lines; for (let i = 0; i < n; i++) { const y = 18 + (i * 80) / Math.max(1, n); s += line([60, y], [260, y], { color: COL.line, w: 1.6 }); } s += dev('pc', 35, 56, 'مرسل') + dev('pc', 285, 56, 'مستقبل') + txt(160, 112, `${n} خط بيانات`, { c: COL.acc, b: 1 });
        ctx.scene.innerHTML = svgWrap(320, 118, s, 'sc');
        ctx.box.querySelector('.nh-sub').innerHTML = `<div class="nh-l">الطريقة ${chips([['serial', 'تسلسلي Serial'], ['parallel', 'متوازٍ Parallel']], S.ser, 'data-ser')}</div><label class="nh-l">عدد البايتات: <b id="nh-bv">${S.bytes}</b><input type="range" id="nh-by" min="1" max="64" value="${S.bytes}"></label>${S.ser === 'parallel' ? `<div class="nh-l">عدد الخطوط ${chips([[4, '4'], [8, '8'], [16, '16']], S.lines, 'data-ln')}</div>` : ''}<div class="nh-row">${btn('nh-go2', '▶ أرسل', 'pri')}</div>`;
        ctx.info(`<b>${S.ser === 'serial' ? 'نقل تسلسلي' : 'نقل متوازٍ'}</b><p>${S.ser === 'serial' ? 'بتّ واحد في كل نبضة على خط واحد: أرخص وأبسط ويصلح للمسافات الطويلة (USB, SATA, الإيثرنت).' : 'عدة بتّات معاً على عدة خطوط: أسرع لكل نبضة، لكن الخطوط المتجاورة تتداخل والكابل أعرض وأغلى، فيصلح للمسافات القصيرة (قديماً: منفذ الطابعة المتوازي).'}</p>`);
        ctx.live(`<p>${S.bytes} بايت = ${S.bytes * 8} بتّاً. تسلسلي: <b>${ser}</b> نبضة. متوازٍ (${S.lines} خطوط): <b>${parc}</b> نبضة. الطريقة الحالية تحتاج <b class="ok">${cyc}</b> نبضة.</p>`);
        ctx.facts([`${S.bytes} بايت`, `تسلسلي: ${ser} نبضة`, `متوازٍ ${S.lines} خطوط: ${parc} نبضة`]);
      };
      const wave = (bits, W, H) => { const n = bits.length, dx = W / n; let d = `M0 ${bits[0] === '1' ? 8 : H - 8}`, x = 0, prev = bits[0]; for (let i = 0; i < n; i++) { const y = bits[i] === '1' ? 8 : H - 8; if (bits[i] !== prev) d += `L${x} ${y}`; x += dx; d += `L${x} ${y}`; prev = bits[i]; } return d; };
      const sig = () => {
        const bits = NL.textBits(S.text || ' ').slice(0, 32), W = 300, H = 56; let g = '';
        for (let i = 0; i <= bits.length; i += 8) g += `<line x1="${10 + (W * i) / bits.length}" y1="2" x2="${10 + (W * i) / bits.length}" y2="${H + 14}" stroke="#294466" stroke-dasharray="2 3"/>`;
        g += `<g transform="translate(10 8)"><path d="${wave(bits, W, H)}" fill="none" stroke="${COL.acc}" stroke-width="2"/>` + bits.split('').map((b, i) => `<text x="${(W * (i + 0.5)) / bits.length}" y="${H + 12}" text-anchor="middle" font-size="7" fill="#9db0c9" font-family="ui-monospace,monospace">${b}</text>`).join('') + `</g>` + txt(6, 14, '1', { c: COL.ok, s: 8 }) + txt(6, 64, '0', { c: COL.mut, s: 8 });
        ctx.scene.innerHTML = svgWrap(320, 92, g, 'sc');
        ctx.box.querySelector('.nh-sub').innerHTML = `<label class="nh-l">النص (حتى 4 أحرف لاتينية) <input class="nh-in" id="nh-tx" maxlength="4" value="${esc(S.text)}" dir="ltr"></label>`;
        ctx.info('<b>الإشارة الرقمية</b><p>الإشارة الرقمية تأخذ مستويين: جهد مرتفع يمثّل 1 ومنخفض يمثّل 0. يوضّح الرسم كل بتّ من بتّات النص على المحور الزمني. أما الإشارة التماثلية (Analog) فتتغيّر باستمرار بين قيم كثيرة، مثل الصوت.</p>');
        ctx.live(`<p>النص «${esc(S.text)}» ⇒ ${bits.length} بتّاً: <code dir="ltr">${fmtBits(bits)}</code></p><p class="nh-m">كل حرف ASCII = 8 بتّات = 8 مستويات جهد متتالية.</p>`); ctx.facts([`النص ${S.text}`, `البتّات ${bits}`]);
      };
      const time = () => {
        const sec = NL.transferSeconds(S.size, S.su, S.rate, S.ru), sec2 = NL.transferSeconds(S.size, S.su, S.rate, S.ru, 0.8);
        ctx.scene.innerHTML = svgWrap(320, 70, `<rect x="30" y="25" width="260" height="14" rx="7" fill="#12253f" stroke="${COL.line}"/><rect x="30" y="25" width="${sec === null ? 0 : Math.max(8, 260 * Math.min(1, 1 / (1 + Math.log10(1 + sec))))}" height="14" rx="7" fill="${COL.acc}" opacity=".7"/>` + txt(160, 58, sec === null ? 'أدخل قيماً صحيحة' : NL.fmtSeconds(sec), { c: COL.acc, b: 1, s: 11 }) + dev('pc', 14, 32, '') + dev('server', 306, 32, ''), 'sc');
        ctx.box.querySelector('.nh-sub').innerHTML = `<div class="nh-row"><label class="nh-l">حجم الملف <input class="nh-in nh-n" id="nh-sz" type="number" min="0.001" step="any" value="${S.size}" dir="ltr"></label>${chips([['B', 'B'], ['KB', 'KB'], ['MB', 'MB'], ['GB', 'GB']], S.su, 'data-su')}</div><div class="nh-row"><label class="nh-l">سرعة الخط <input class="nh-in nh-n" id="nh-rt" type="number" min="0.001" step="any" value="${S.rate}" dir="ltr"></label>${chips([['Kbps', 'Kbps'], ['Mbps', 'Mbps'], ['Gbps', 'Gbps']], S.ru, 'data-ru')}</div>`;
        ctx.info('<b>زمن النقل</b><p>الزمن = (الحجم بالبتّات) ÷ (السرعة بالبت/ثانية). البايت 8 بتّات، والكيلو هنا 1024. لاحظ الفرق الشائع: سرعة الخط تقاس بالبتّ (Mbps) وحجم الملف بالبايت (MB)، ولذلك يستغرق ملف 100 MB على خط 100 Mbps نحو 8 ثوانٍ وليس ثانية واحدة.</p>');
        ctx.live(sec === null ? '<p class="bad">أدخل حجماً وسرعة أكبر من صفر.</p>' : `<p>${S.size} ${S.su} على ${S.rate} ${S.ru} ⇒ <b class="ok">${NL.fmtSeconds(sec)}</b> في الحالة المثالية، ونحو <b>${NL.fmtSeconds(sec2)}</b> إن كانت الكفاءة الفعلية 80% بسبب الترويسات وإعادة الإرسال.</p>`); ctx.facts([`${S.size} ${S.su} على ${S.rate} ${S.ru}`, `الزمن المثالي ${sec === null ? '—' : sec.toFixed(3)} ثانية`]);
      };
      ctx.box.addEventListener('click', async (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { S.tab = t.dataset.tab; render(); return; }
        const m = e.target.closest('[data-mode]'); if (m) { S.mode = m.dataset.mode; S.busy = null; dir(); ctx.controls.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.tab === S.tab))); return; }
        const sr = e.target.closest('[data-ser]'); if (sr) { S.ser = sr.dataset.ser; par(); return; } const ln = e.target.closest('[data-ln]'); if (ln) { S.lines = +ln.dataset.ln; par(); return; }
        const su = e.target.closest('[data-su]'); if (su) { S.su = su.dataset.su; time(); return; } const ru = e.target.closest('[data-ru]'); if (ru) { S.ru = ru.dataset.ru; time(); return; }
        const ab = e.target.closest('#nh-ab,#nh-ba'); if (ab) {
          const dirn = ab.id === 'nh-ab' ? 'ab' : 'ba';
          if (S.mode === 'simplex' && dirn === 'ba') { ctx.live('<p class="bad">ممنوع: في النمط الأحادي A هو المرسل دائماً، لا يمكن لـB الإرسال.</p>'); return; }
          if (S.mode !== 'full' && S.busy && S.busy !== dirn) { ctx.live(`<p class="bad">الوسط مشغول: ${S.busy === 'ab' ? 'A' : 'B'} يرسل الآن. في ${S.mode === 'half' ? 'نصف المزدوج' : 'الأحادي'} ينتظر الطرف الآخر حتى ينتهي الإرسال.</p>`); return; }
          if (S.busy === dirn) return; const was = S.busy; S.busy = dirn; ctx.live(was ? '<p class="ok">الاتجاهان يعملان معاً (Full-Duplex) ✓</p>' : `<p>${dirn === 'ab' ? 'A يرسل إلى B…' : 'B يرسل إلى A…'}</p>`);
          const y = dirn === 'ab' ? 44 : 58; await fly(ctx, dirn === 'ab' ? [[60, y], [260, y]] : [[260, y], [60, y]], { label: dirn === 'ab' ? 'A→B' : 'B→A', speed: 90, color: dirn === 'ab' ? COL.pkt : COL.acc });
          if (S.busy === dirn) S.busy = null; ctx.emit({ type: 'send' }); return;
        }
        if (e.target.closest('#nh-go2')) { const n = S.ser === 'serial' ? 1 : S.lines; const jobs = []; for (let i = 0; i < n; i++) { const y = 18 + (i * 80) / Math.max(1, n); jobs.push(fly(ctx, [[60, y], [260, y]], { label: S.ser === 'serial' ? '1 bit' : '', speed: 100 })); } await Promise.all(jobs); ctx.emit({ type: 'send' }); }
      });
      ctx.box.addEventListener('input', (e) => {
        if (e.target.id === 'nh-by') { S.bytes = +e.target.value; par(); } else if (e.target.id === 'nh-tx') { S.text = e.target.value; const el = e.target; sig(); const n = ctx.box.querySelector('#nh-tx'); n.focus(); n.setSelectionRange(S.text.length, S.text.length); }
        else if (e.target.id === 'nh-sz') { S.size = +e.target.value; const v = e.target; time(); const n = ctx.box.querySelector('#nh-sz'); n.focus(); } else if (e.target.id === 'nh-rt') { S.rate = +e.target.value; time(); const n = ctx.box.querySelector('#nh-rt'); n.focus(); }
      });
      render();
    },
  };

  /* ---------- 7. OSI ---------- */
  TOPICS.osi = {
    title: 'نموذج OSI', short: 'الطبقات السبع والتغليف', keys: ['osi', 'frame'],
    mount(ctx) {
      const S = { sel: 7, msg: 'مرحبا', step: -1, phase: 'idle' };
      const ly = NL.OSI;
      const draw = () => {
        let s = ''; const E = NL.encapsulate(S.msg || ' ');
        const hy = (i) => 8 + i * 22; // i = 0..6 from layer 7 down
        s += txt(75, 7, 'المرسل', { c: COL.acc, b: 1, s: 9 }) + txt(245, 7, 'المستقبل', { c: COL.acc, b: 1, s: 9 });
        ly.forEach((L, i) => {
          const cur = S.phase === 'down' ? S.step === i : S.phase === 'up' ? S.step === 6 - i : false, curd = S.phase === 'down' && S.step >= i, curu = S.phase === 'up' && S.step >= 6 - i;
          [[10, curd], [180, curu]].forEach(([x, done], k) => { s += `<g class="nh-ly" data-layer="${L.n}" style="cursor:pointer"><rect x="${x}" y="${hy(i) + 4}" width="130" height="19" rx="4" fill="${(k === 0 && S.phase === 'down' && S.step === i) || (k === 1 && S.phase === 'up' && S.step === 6 - i) ? 'rgba(250,204,21,.25)' : done ? 'rgba(34,211,238,.14)' : '#12253f'}" stroke="${S.sel === L.n ? COL.acc : COL.line}" stroke-width="${S.sel === L.n ? 2 : 1}"/><text x="${x + 6}" y="${hy(i) + 17}" font-size="9" fill="#e6f1ff" font-family="system-ui,sans-serif">${L.n} · ${L.ar}</text><text x="${x + 124}" y="${hy(i) + 17}" text-anchor="end" font-size="7.5" fill="#8da2bd" font-family="ui-monospace,monospace">${k === 0 ? (S.phase === 'down' && S.step >= i ? E.steps[i].bytes + ' B' : '') : (S.phase === 'up' && S.step >= 6 - i ? E.steps[i].bytes + ' B' : '')}</text></g>`; });
        });
        s += line([140, 100], [180, 100], { color: S.phase === 'wire' ? COL.pkt : COL.line, w: 3, dash: 1 }) + txt(160, 163, S.phase === 'wire' ? 'بتّات على الوسط ←' : '', { c: COL.pkt, s: 8 });
        ctx.scene.innerHTML = svgWrap(320, 172, s, 'sc');
      };
      const info = () => { const L = ly.find((x) => x.n === S.sel), pg = ctx.pages(); ctx.info(`<b>الطبقة ${L.n}: ${L.ar} (${L.en})</b><table class="nh-t"><tr><th>الوظيفة</th><td>${L.fn}</td></tr><tr><th>وحدة البيانات</th><td>${L.pdu}</td></tr><tr><th>أمثلة بروتوكولات</th><td dir="ltr">${L.proto}</td></tr><tr><th>أجهزة</th><td>${L.dev}</td></tr></table>`); };
      const live = () => {
        const E = NL.encapsulate(S.msg || ' ');
        if (S.phase === 'idle') ctx.live(`<p>الرسالة «${esc(S.msg)}» حجمها <b>${E.data}</b> بايت. عند نزولها من طبقة التطبيق إلى المادية تُضاف ترويسات: TCP (20) + IP (20) + إيثرنت (18) = <b>${E.overhead}</b> بايت إضافية ⇒ <b>${E.total}</b> بايت (${E.bits} بتّاً) على السلك.</p>`);
      };
      ctx.controls.innerHTML = `<label class="nh-l">الرسالة <input class="nh-in" id="nh-msg" maxlength="30" value="${esc(S.msg)}"></label><div class="nh-row">${btn('nh-go', '▶ أرسل عبر الطبقات', 'pri')}${btn('nh-st', 'خطوة خطوة')}</div>`;
      let stepper = null;
      const run = async (auto) => {
        const E = NL.encapsulate(S.msg || ' '); S.phase = 'down'; const say = (i, up) => { const L = ly[i], st = E.steps[i]; return up ? `<p><b>المستقبل — الطبقة ${L.n} (${L.ar}):</b> تقرأ ترويسة ${L.hdr} وتنزعها، وتمرّر ${L.pdu === 'بتّات Bits' ? 'البيانات' : 'ما بعدها'} إلى الأعلى. الحجم الآن ${i === 0 || st.added === 0 ? st.bytes : E.steps[i - 1].bytes} بايت.</p>` : `<p><b>المرسل — الطبقة ${L.n} (${L.ar}):</b> ${st.added ? `تضيف ترويسة ${L.hdr} حجمها ${st.added} بايت ⇒ ${L.pdu} بحجم <b>${st.bytes}</b> بايت.` : L.n === 1 ? `تحوّل ${st.bytes} بايت إلى ${st.bytes * 8} بتّاً وتبثّها كإشارة.` : `ترسل البيانات (${st.bytes} بايت) إلى الطبقة التالية (${L.fn}).`}</p>`; };
        const wait = async () => { if (auto) await sleep(ctx, 650); else await new Promise((r) => (stepper = r)); };
        for (let i = 0; i < 7 && ctx.alive(); i++) { S.step = i; S.sel = ly[i].n; draw(); info(); ctx.live(say(i, false)); await wait(); }
        S.phase = 'wire'; draw(); ctx.live(`<p>على الوسط: <b>${E.bits}</b> بتّاً تنتقل كإشارة من المرسل إلى المستقبل.</p>`); await fly(ctx, [[140, 100], [180, 100]], { label: 'bits', speed: 80 });
        S.phase = 'up'; for (let i = 6; i >= 0 && ctx.alive(); i--) { S.step = 6 - i; S.sel = ly[i].n; draw(); info(); ctx.live(say(i, true)); await wait(); }
        ctx.live(`<p class="ok">وصلت الرسالة «${esc(S.msg)}» إلى تطبيق المستقبل بعد نزع كل الترويسات (${E.overhead} بايت إضافية).</p>`); S.phase = 'idle'; S.step = -1; draw(); ctx.facts([`الرسالة ${E.data} بايت`, `الترويسات ${E.overhead} بايت`, `المجموع ${E.total} بايت`]); ctx.emit({ type: 'send' }); stepper = null;
      };
      ctx.box.addEventListener('click', (e) => {
        const l = e.target.closest('[data-layer]'); if (l) { S.sel = +l.dataset.layer; draw(); info(); return; }
        if (e.target.closest('#nh-go')) { if (S.phase === 'idle') run(true); return; }
        if (e.target.closest('#nh-st')) { if (stepper) { const r = stepper; stepper = null; r(); } else if (S.phase === 'idle') run(false); }
      });
      ctx.box.querySelector('#nh-msg').oninput = (e) => { if (S.phase === 'idle') { S.msg = e.target.value; live(); } };
      draw(); info(); live();
    },
  };

  /* ---------- 8. TCP/IP ---------- */
  TOPICS.tcpip = {
    title: 'نموذج TCP/IP', short: 'أربع طبقات • مصافحة TCP', keys: ['tcp', 'udp'],
    mount(ctx) {
      const S = { sel: 'transport', isn: 1000, isns: 5000, data: 100, mode: 'tcp', shown: 0, steps: [] };
      const LAY = { app: ['التطبيق Application', 'يقابل الطبقات 5–7 في OSI', 'HTTP, DNS, SMTP, FTP', 'يحدد صيغة الطلب والرد بين البرامج.'], transport: ['النقل Transport', 'يقابل الطبقة 4', 'TCP, UDP', 'يوصل البيانات بين برنامجين عبر أرقام المنافذ. TCP موثوق ومرتّب بمصافحة وتأكيد؛ UDP سريع بلا ضمان.'], internet: ['الإنترنت Internet', 'يقابل الطبقة 3', 'IP, ICMP, ARP', 'العنونة بعناوين IP وتوجيه الحزم بين الشبكات.'], link: ['الوصول للشبكة Network Access', 'يقابل الطبقتين 1–2', 'Ethernet, Wi-Fi', 'نقل الإطارات داخل الشبكة المحلية عبر الوسط الفعلي.'] };
      const order = ['app', 'transport', 'internet', 'link'], mapL = { app: [7, 6, 5], transport: [4], internet: [3], link: [2, 1] };
      const draw = () => {
        let s = txt(60, 8, 'TCP/IP', { c: COL.acc, b: 1 }) + txt(250, 8, 'OSI', { c: COL.acc, b: 1 }); const hh = { app: 3, transport: 1, internet: 1, link: 2 }; let yo = 14, y4 = 14;
        order.forEach((k) => { const h = 21 * hh[k] + (hh[k] - 1) * 3; s += `<g class="nh-ly" data-lay="${k}" style="cursor:pointer"><rect x="10" y="${y4}" width="110" height="${h}" rx="5" fill="${S.sel === k ? 'rgba(34,211,238,.22)' : '#12253f'}" stroke="${S.sel === k ? COL.acc : COL.line}" stroke-width="${S.sel === k ? 2 : 1}"/><text x="65" y="${y4 + h / 2 + 3}" text-anchor="middle" font-size="9" fill="#e6f1ff" font-family="system-ui,sans-serif">${LAY[k][0].split(' ')[0]}</text></g>`; mapL[k].forEach((n) => { const L = NL.OSI.find((x) => x.n === n); s += `<rect x="190" y="${yo}" width="120" height="21" rx="4" fill="${S.sel === k ? 'rgba(34,211,238,.14)' : '#12253f'}" stroke="${S.sel === k ? COL.acc : '#294466'}"/><text x="196" y="${yo + 14}" font-size="8.5" fill="#c7d8ee" font-family="system-ui,sans-serif">${n} · ${L.ar}</text>`; yo += 24; }); s += `<path d="M122 ${y4 + h / 2} L188 ${y4 + h / 2}" stroke="${S.sel === k ? COL.acc : '#294466'}" stroke-dasharray="3 3"/>`; y4 += h + 3; });
        ctx.scene.innerHTML = svgWrap(320, 170, s, 'sc');
      };
      const info = () => { const L = LAY[S.sel]; ctx.info(`<b>${L[0]}</b><p>${L[3]}</p><table class="nh-t"><tr><th>المقابل</th><td>${L[1]}</td></tr><tr><th>بروتوكولات</th><td dir="ltr">${L[2]}</td></tr></table>`); };
      const hs = () => {
        const steps = S.mode === 'tcp' ? NL.handshake(S.isn, S.isns, S.data) : [{ from: 'C', to: 'S', flags: 'DATA', seq: 0, ack: 0, len: S.data, text: 'UDP: ترسل ' + S.data + ' بايت مباشرة بلا مصافحة ولا تأكيد، فقد تضيع دون علم المرسل.' }];
        S.steps = steps; const box = ctx.box.querySelector('#nh-hs'); box.innerHTML = steps.length ? `<table class="nh-t nh-hst"><tr><th>#</th><th>الاتجاه</th><th>العلم</th><th>seq</th><th>ack</th></tr>${steps.map((t, i) => `<tr class="${i < S.shown ? 'on' : 'off'}"><td>${i + 1}</td><td>${t.from === 'C' ? 'عميل→خادم' : 'خادم→عميل'}</td><td>${t.flags}</td><td dir="ltr">${t.seq}</td><td dir="ltr">${t.ack}</td></tr>`).join('')}</table>` : '';
      };
      ctx.controls.innerHTML = `<div class="nh-l">النقل ${chips([['tcp', 'TCP'], ['udp', 'UDP']], S.mode, 'data-m')}</div><div class="nh-row"><label class="nh-l">الرقم الابتدائي للعميل <input class="nh-in nh-n" id="nh-i1" type="number" value="${S.isn}" dir="ltr"></label><label class="nh-l">بايتات البيانات <input class="nh-in nh-n" id="nh-dl" type="number" min="0" max="1400" value="${S.data}" dir="ltr"></label></div><div class="nh-row">${btn('nh-go', '▶ ابدأ', 'pri')}</div><div id="nh-hs"></div>`;
      const cscene = () => { let s = dev('pc', 40, 25, 'عميل') + dev('server', 280, 25, 'خادم') + `<line x1="40" y1="45" x2="40" y2="130" stroke="#294466" stroke-dasharray="3 3"/><line x1="280" y1="45" x2="280" y2="130" stroke="#294466" stroke-dasharray="3 3"/>`; return s; };
      ctx.box.addEventListener('click', async (e) => {
        const l = e.target.closest('[data-lay]'); if (l) { S.sel = l.dataset.lay; draw(); info(); return; }
        const m = e.target.closest('[data-m]'); if (m) { S.mode = m.dataset.m; ctx.box.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.m === S.mode))); S.shown = 0; hs(); return; }
        if (e.target.closest('#nh-go')) {
          S.isn = Math.max(0, Math.min(4e9, +ctx.box.querySelector('#nh-i1').value | 0)); S.data = Math.max(0, Math.min(1400, +ctx.box.querySelector('#nh-dl').value | 0)); S.shown = 0; hs();
          const prev = ctx.scene.innerHTML; const saved = prev; ctx.scene.innerHTML = svgWrap(320, 140, cscene(), 'sc2'); const steps = S.steps;
          for (let i = 0; i < steps.length && ctx.alive(); i++) { const t = steps[i], y = 55 + i * 18, a = t.from === 'C' ? 40 : 280, b = t.from === 'C' ? 280 : 40; S.shown = i + 1; hs(); ctx.live(`<p><b>${i + 1}.</b> ${esc(t.text)}</p>`); await fly(ctx, [[a, y], [b, y + 10]], { label: t.flags, speed: 140 }); const sv = ctx.box.querySelector('#sc2'); if (sv) sv.insertAdjacentHTML('afterbegin', `<line x1="${a}" y1="${y}" x2="${b}" y2="${y + 10}" stroke="${t.from === 'C' ? COL.pkt : COL.acc}" stroke-width="1.4"/><text x="160" y="${y + 3}" text-anchor="middle" font-size="7.5" fill="#c7d8ee">${t.flags}</text>`); }
          ctx.live(`<p class="ok">${S.mode === 'tcp' ? 'اكتملت المصافحة الثلاثية وتأكّد وصول البيانات: كل تأكيد (ack) = آخر رقم استُلم + 1.' : 'انتهى إرسال UDP: لا مصافحة ولا تأكيد.'}</p>`); ctx.facts(steps.map((t, i) => `${i + 1}. ${t.flags} seq=${t.seq} ack=${t.ack}`)); ctx.emit({ type: 'send' });
        }
      });
      draw(); info(); hs(); ctx.live('اضغط على طبقة لتعرف وظيفتها، أو ابدأ إرسالاً بـTCP/UDP لترى أرقام التسلسل والتأكيد.');
    },
  };

  /* ---------- 9. IP addresses ---------- */
  TOPICS.ipaddr = {
    title: 'عناوين IP وقناع الشبكة', short: 'ثنائي • شبكة/مضيف • تقسيم', keys: ['ip', 'subnet'],
    mount(ctx) {
      const S = { ip: '192.168.1.130', prefix: 24, ip2: '192.168.1.200', sub: 26 };
      const render = () => {
        const r = NL.subnet(S.ip, S.prefix);
        if (!r) { ctx.live('<p class="bad">عنوان IP غير صالح: يجب أن يتكوّن من 4 أعداد بين 0 و255 تفصلها نقاط.</p>'); return; }
        let s = '', x = 6; const cw = 8.4;
        for (let i = 0; i < 32; i++) { const net = i < r.prefix; s += `<g class="nh-bit" data-bit="${i}" style="cursor:pointer"><rect x="${x}" y="22" width="${cw}" height="16" rx="2" fill="${net ? 'rgba(34,211,238,.28)' : 'rgba(251,191,36,.25)'}" stroke="${net ? COL.acc : COL.warn}" stroke-width=".7"/><text x="${x + cw / 2}" y="34" text-anchor="middle" font-size="9" font-family="ui-monospace,monospace" fill="#e6f1ff" pointer-events="none">${r.bin[i]}</text></g>`; x += cw + (i % 8 === 7 ? 4 : 0.6); }
        s += txt(6, 14, 'عنوان IP', { a: 'start', c: COL.mut, s: 8 }) + `<rect x="6" y="46" width="${r.prefix * (cw + 0.6) + Math.floor((r.prefix - 1) / 8) * 4}" height="3" fill="${COL.acc}"/>` + txt(6, 62, `${r.prefix} بتّاً للشبكة (سماوي) و${32 - r.prefix} للمضيف (أصفر)`, { a: 'start', c: '#c7d8ee', s: 8.5 }) + txt(6, 78, 'القناع', { a: 'start', c: COL.mut, s: 8 });
        x = 6; for (let i = 0; i < 32; i++) { s += `<rect x="${x}" y="82" width="${cw}" height="12" rx="2" fill="${i < r.prefix ? 'rgba(34,211,238,.28)' : '#12253f'}" stroke="#294466" stroke-width=".6"/><text x="${x + cw / 2}" y="91.5" text-anchor="middle" font-size="8" font-family="ui-monospace,monospace" fill="#9db0c9">${r.maskBin[i]}</text>`; x += cw + (i % 8 === 7 ? 4 : 0.6); }
        ctx.scene.innerHTML = svgWrap(320, 102, s, 'sc');
        const cls = NL.ipClass(S.ip), kd = NL.ipKind(S.ip), kdt = { private: 'خاص (Private): لا يُوجَّه في الإنترنت', public: 'عام (Public)', loopback: 'عودة (Loopback): الجهاز نفسه', linklocal: 'محلي تلقائي (APIPA): لم يحصل الجهاز على عنوان', special: 'خاص بالبث المتعدد/محجوز' }[kd];
        ctx.info(`<b>${esc(r.ip)}/${r.prefix}</b><table class="nh-t"><tr><th>القناع</th><td dir="ltr">${r.mask}</td></tr><tr><th>عنوان الشبكة</th><td dir="ltr">${r.net}${r.isNet ? ' (هذا العنوان نفسه عنوان الشبكة، لا يُعطى لجهاز)' : ''}</td></tr><tr><th>عنوان البث</th><td dir="ltr">${r.broadcast}${r.isBroadcast ? ' (هذا العنوان نفسه للبث)' : ''}</td></tr><tr><th>أول/آخر مضيف</th><td dir="ltr">${r.first} — ${r.last}</td></tr><tr><th>عدد المضيفين</th><td>${r.hosts.toLocaleString('en')} (= 2<sup>${32 - r.prefix}</sup> − 2)</td></tr><tr><th>الفئة</th><td>${cls} — ${kdt}</td></tr></table>`);
        const same = NL.sameNetwork(S.ip, S.ip2, S.prefix), s2 = NL.subnet(S.ip2, S.prefix);
        ctx.live(`<p>المضيف الآخر <code dir="ltr">${esc(S.ip2)}</code> ${s2 ? (same ? '<b class="ok">في الشبكة نفسها</b> — يتصل مباشرة دون موجّه' : `<b class="warn">في شبكة أخرى</b> (${s2.net}/${S.prefix}) — يحتاج الاتصال به إلى موجّه (بوابة)`) : '<span class="bad">عنوان غير صالح</span>'}.</p>`);
        const subs = []; if (S.sub > S.prefix && S.sub <= 30) { const n = Math.min(16, 1 << (S.sub - S.prefix)); const base = NL.ip.toInt(r.net); for (let i = 0; i < n; i++) subs.push(NL.subnet(NL.ip.fromInt(base + i * Math.pow(2, 32 - S.sub)), S.sub)); }
        ctx.box.querySelector('#nh-subs').innerHTML = S.sub > S.prefix ? `<p class="nh-m">بإقراض ${S.sub - S.prefix} بتّاً من جزء المضيف تنقسم الشبكة إلى <b>${Math.pow(2, S.sub - S.prefix)}</b> شبكة فرعية، في كل منها <b>${NL.subnet(r.net, S.sub).hosts}</b> مضيفاً:</p><div class="nh-sc"><table class="nh-t" dir="ltr"><tr><th>#</th><th>الشبكة</th><th>أول</th><th>آخر</th><th>البث</th></tr>${subs.map((q, i) => `<tr><td>${i}</td><td>${q.net}/${q.prefix}</td><td>${q.first}</td><td>${q.last}</td><td>${q.broadcast}</td></tr>`).join('')}</table></div>` : '<p class="nh-m">اختر بادئة أكبر من الحالية لرؤية تقسيم الشبكة إلى شبكات فرعية.</p>';
        ctx.facts([`${r.ip}/${r.prefix} قناع ${r.mask}`, `الشبكة ${r.net} البث ${r.broadcast}`, `المضيفون ${r.first} إلى ${r.last} (${r.hosts})`, `${S.ip2} ${same ? 'في الشبكة نفسها' : 'في شبكة أخرى'}`]);
      };
      ctx.controls.innerHTML = `<div class="nh-row"><label class="nh-l">عنوان IP <input class="nh-in" id="nh-ip" value="${S.ip}" dir="ltr" inputmode="decimal" autocomplete="off"></label><label class="nh-l">البادئة /<b id="nh-pv">${S.prefix}</b> <input type="range" id="nh-pf" min="1" max="32" value="${S.prefix}"></label></div><div class="nh-row"><label class="nh-l">مضيف آخر <input class="nh-in" id="nh-ip2" value="${S.ip2}" dir="ltr" inputmode="decimal" autocomplete="off"></label><label class="nh-l">قسّم إلى /<b id="nh-sv">${S.sub}</b> <input type="range" id="nh-sb" min="1" max="30" value="${S.sub}"></label></div><p class="nh-m">المس أي بتّ في العنوان لقلبه.</p><div id="nh-subs"></div>`;
      const b = ctx.box; b.querySelector('#nh-ip').oninput = (e) => { S.ip = e.target.value.trim(); render(); }; b.querySelector('#nh-ip2').oninput = (e) => { S.ip2 = e.target.value.trim(); render(); };
      b.querySelector('#nh-pf').oninput = (e) => { S.prefix = +e.target.value; b.querySelector('#nh-pv').textContent = S.prefix; render(); }; b.querySelector('#nh-sb').oninput = (e) => { S.sub = +e.target.value; b.querySelector('#nh-sv').textContent = S.sub; render(); };
      b.addEventListener('click', (e) => { const t = e.target.closest('[data-bit]'); if (!t) return; const n = NL.ip.toInt(S.ip); if (n === null) return; const i = +t.dataset.bit; S.ip = NL.ip.fromInt((n ^ (1 << (31 - i))) >>> 0); b.querySelector('#nh-ip').value = S.ip; render(); ctx.emit({ type: 'bit' }); });
      render();
      ctx.state = () => S;
    },
  };

  /* ---------- 10. hub / switch / router ---------- */
  TOPICS.rsh = {
    title: 'الموجّه والمبدّل والمجمّع', short: 'Hub • Switch • Router: من يفعل ماذا', keys: ['hub', 'switch', 'router'],
    mount(ctx) {
      const MAC = { A: 'AA:AA', B: 'BB:BB', C: 'CC:CC', D: 'DD:DD' }, ids = ['A', 'B', 'C', 'D'];
      const S = { tab: 'lan', kind: 'switch', sw: null, from: 'A', to: 'C', gw: true, log: [], collisions: 0 };
      const reset = () => { S.sw = NL.makeSwitch(S.kind, 4); S.log = []; };
      reset();
      const pos = { A: [40, 25], B: [40, 105], C: [280, 25], D: [280, 105] }, hubP = [160, 65];
      const port = (id) => ids.indexOf(id);
      const lan = () => {
        let s = ''; ids.forEach((i) => (s += line(pos[i], hubP))); s += dev(S.kind, ...hubP, S.kind === 'hub' ? 'Hub' : 'Switch');
        ids.forEach((i) => (s += dev('pc', ...pos[i], i + ' (' + MAC[i] + ')', { id: i, sel: i === S.from })));
        ids.forEach((i) => { s += txt(pos[i][0] + (pos[i][0] < 100 ? 38 : -38), pos[i][1] + (pos[i][1] < 60 ? 2 : -2), 'منفذ ' + port(i), { c: COL.mut, s: 7 }); });
        ctx.scene.innerHTML = svgWrap(320, 135, s, 'sc');
        const tbl = S.kind === 'switch' ? Object.entries(S.sw.table) : [];
        ctx.box.querySelector('#nh-mac').innerHTML = S.kind === 'switch' ? `<div class="nh-lbl">جدول عناوين MAC في المبدّل (يتعلّمه تلقائياً)</div>${tbl.length ? `<table class="nh-t" dir="ltr"><tr><th>MAC</th><th>المنفذ</th></tr>${tbl.map(([m, p]) => `<tr><td>${m}</td><td>${p}</td></tr>`).join('')}</table>` : '<p class="nh-m">فارغ — لم يتعلّم المبدّل شيئاً بعد.</p>'}` : '<p class="nh-m">المجمّع لا يملك جدولاً: لا يفهم العناوين.</p>';
      };
      const send = async (from, to, sw, noWait) => {
        const f = NL.forward(sw, port(from), MAC[from], to === '*' ? 'FF:FF:FF:FF:FF:FF' : MAC[to]); const ends = f.out;
        const jobs = [fly(ctx, [pos[from], hubP], { label: 'frame', speed: 140, color: COL.pkt })]; await jobs[0];
        await Promise.all(ends.map((p) => fly(ctx, [hubP, pos[ids[p]]], { label: 'frame', speed: 140, color: ids[p] === to || to === '*' ? COL.ok : COL.bad })));
        return f;
      };
      const explain = (f, from, to) => {
        const rs = { hub: 'المجمّع يعيد الإطار إلى كل المنافذ الأخرى دون أن يعرف أين المستلم.', broadcast: 'عنوان البث: يُرسل الإطار إلى كل المنافذ.', unknown: 'العنوان الهدف غير معروف في الجدول بعد ⇒ يُغمر الإطار (Flood) على كل المنافذ الأخرى.', known: 'العنوان الهدف معروف في الجدول ⇒ يُرسل إلى منفذه فقط.', filtered: 'المستلم على المنفذ نفسه الذي جاء منه الإطار ⇒ يُهمَل.' }[f.reason];
        const heard = f.out.map((p) => ids[p]); ctx.live(`<p><b>${from} ← ${to === '*' ? 'الجميع' : to}</b>: ${rs}</p>${f.learned ? `<p class="ok">تعلّم المبدّل: ${f.learned.mac} موجود خلف المنفذ ${f.learned.port}.</p>` : ''}<p>استلم الإطار <b>${heard.length}</b> جهاز: ${heard.join('، ') || '—'} ${S.kind === 'hub' || f.flood ? `<span class="nh-m">(${to === '*' ? 'بث' : 'الأجهزة غير المقصودة تتجاهله لكنه استهلك سعة وصلاتها'})</span>` : '<span class="ok">— الباقون لم يتأثروا</span>'}</p>`);
        ctx.facts([`${S.kind}: ${from}→${to}`, `سبب: ${f.reason}`, `استلم: ${heard.join(',')}`, S.kind === 'switch' ? 'جدول MAC: ' + JSON.stringify(S.sw.table) : '']);
      };
      /* router tab */
      const NETS = { A: '192.168.1.10', B: '192.168.1.20', C: '192.168.2.10', D: '192.168.2.20' };
      const rt = () => {
        const P = { A: [30, 28], B: [30, 100], C: [290, 28], D: [290, 100] }; let s = '';
        s += line(P.A, [90, 64]) + line(P.B, [90, 64]) + line([90, 64], [160, 64]) + line([160, 64], [230, 64]) + line([230, 64], P.C) + line([230, 64], P.D);
        s += dev('switch', 90, 64, 'Switch 1') + dev('router', 160, 64, 'Router') + dev('switch', 230, 64, 'Switch 2');
        ids.forEach((i) => (s += dev('pc', ...P[i], i, { id: i, sel: i === S.from }) + txt(P[i][0], P[i][1] + 36, NETS[i], { c: COL.mut, s: 7, mono: 1 })));
        s += txt(60, 128, '192.168.1.0/24', { c: COL.acc, s: 8.5, b: 1 }) + txt(260, 128, '192.168.2.0/24', { c: COL.acc, s: 8.5, b: 1 }) + txt(160, 92, '.1 | .1', { c: COL.mut, s: 7.5 });
        ctx.scene.innerHTML = svgWrap(320, 135, s, 'sc'); S.P = P;
      };
      const rsend = async () => {
        const a = S.from, b = S.to, same = NL.sameNetwork(NETS[a], NETS[b], 24), P = S.P;
        if (a === b) { ctx.live('اختر جهازين مختلفين.'); return; }
        if (same) { ctx.live(`<p><b>${a}</b> (${NETS[a]}) و<b>${b}</b> (${NETS[b]}): الشبكة نفسها ⇒ يرسل مباشرة عبر المبدّل (يعرف عنوان MAC بالـARP)، <b>دون موجّه</b>.</p>`); await fly(ctx, [P[a], [a < 'C' ? 90 : 230, 64], P[b]], { label: 'frame', speed: 120 }); ctx.emit({ type: 'send', ok: true }); return; }
        ctx.live(`<p><b>${a}</b> يقارن ${NETS[b]} مع شبكته (192.168.${a < 'C' ? 1 : 2}.0/24): <b class="warn">شبكة مختلفة</b> ⇒ يجب تسليم الإطار إلى البوابة الافتراضية.</p>`);
        if (!S.gw) { await fly(ctx, [P[a], [a < 'C' ? 90 : 230, 64]], { label: 'frame', speed: 120, color: COL.bad }); ctx.live(`<p class="bad">فشل الإرسال: لا توجد «بوابة افتراضية» مضبوطة على ${a}، فلا يعرف الجهاز أين يرسل الحزم المتجهة لشبكة أخرى.</p>`); ctx.emit({ type: 'send', ok: false }); return; }
        const sw1 = a < 'C' ? 90 : 230, sw2 = a < 'C' ? 230 : 90; const steps = [`${a} يرسل إلى الموجّه: IP الهدف ${NETS[b]}، لكن MAC الهدف = MAC الموجّه (البوابة).`, 'الموجّه يفتح الإطار ويقرأ IP الهدف ويبحث في جدول التوجيه: الشبكة 192.168.' + (b < 'C' ? 1 : 2) + '.0/24 متصلة مباشرة بمنفذه الآخر.', 'الموجّه يكتب إطاراً جديداً (MAC مصدر جديد ومستقبل جديد = ' + b + ') ويرسله.'];
        await fly(ctx, [P[a], [sw1, 64], [160, 64]], { label: 'pkt', speed: 120, onVertex: (i) => i === 2 && ctx.live(`<p>${steps[0]}</p><p>${steps[1]}</p>`) }); await sleep(ctx, 250);
        await fly(ctx, [[160, 64], [sw2, 64], P[b]], { label: 'pkt', speed: 120 }); ctx.live(`<p>${steps.map((x, i) => `<b>${i + 1}.</b> ${x}`).join('</p><p>')}</p><p class="ok">وصلت الحزمة إلى ${b}. لاحظ: عنوان IP بقي كما هو من البداية للنهاية، وعنوان MAC تغيّر عند الموجّه.</p>`);
        ctx.facts([`${a}(${NETS[a]}) → ${b}(${NETS[b]})`, 'شبكة مختلفة: عبر الموجّه']); ctx.emit({ type: 'send', ok: true });
      };
      const ctl = () => {
        ctx.controls.innerHTML = chips([['lan', 'Hub مقابل Switch'], ['rt', 'الموجّه Router']], S.tab, 'data-tab') + (S.tab === 'lan' ? `<div class="nh-l">الجهاز المركزي ${chips([['hub', 'Hub'], ['switch', 'Switch']], S.kind, 'data-kind')}</div><div class="nh-row"><label class="nh-l">من <select class="nh-in" id="nh-f">${ids.map((i) => `<option ${i === S.from ? 'selected' : ''}>${i}</option>`).join('')}</select></label><label class="nh-l">إلى <select class="nh-in" id="nh-t">${ids.concat(['*']).map((i) => `<option value="${i}" ${i === S.to ? 'selected' : ''}>${i === '*' ? 'بث للجميع' : i}</option>`).join('')}</select></label>${btn('nh-go', '▶ أرسل إطاراً', 'pri')}</div><div class="nh-row">${btn('nh-both', 'أرسل معاً: A→B و C→D')}${btn('nh-rs', 'صفّر الجدول')}</div><div id="nh-mac"></div>` : `<div class="nh-row"><label class="nh-l">من <select class="nh-in" id="nh-f">${ids.map((i) => `<option ${i === S.from ? 'selected' : ''}>${i}</option>`).join('')}</select></label><label class="nh-l">إلى <select class="nh-in" id="nh-t">${ids.map((i) => `<option ${i === S.to ? 'selected' : ''}>${i}</option>`).join('')}</select></label>${btn('nh-go', '▶ أرسل', 'pri')}</div><label class="nh-chk"><input type="checkbox" id="nh-gw" ${S.gw ? 'checked' : ''}> البوابة الافتراضية مضبوطة على الأجهزة</label>`);
        const f = ctx.box.querySelector('#nh-f'), t = ctx.box.querySelector('#nh-t'); if (f) f.onchange = (e) => { S.from = e.target.value; S.tab === 'lan' ? lan() : rt(); }; if (t) t.onchange = (e) => (S.to = e.target.value); const gw = ctx.box.querySelector('#nh-gw'); if (gw) gw.onchange = (e) => (S.gw = e.target.checked);
      };
      const info = () => ctx.info(S.tab === 'lan' ? (S.kind === 'hub' ? '<b>المجمّع Hub (الطبقة 1)</b><p>يكرّر كل إشارة على كل المنافذ. الأجهزة كلها في «نطاق تصادم» واحد: إن أرسل جهازان معاً تصادمت الإشارتان وتُعاد المحاولة.</p>' : '<b>المبدّل Switch (الطبقة 2)</b><p>يتعلّم من عنوان المصدر في كل إطار أي جهاز خلف أي منفذ، ثم يرسل الإطارات المقصودة إلى منفذ واحد. لكل منفذ نطاق تصادم مستقل، فيمكن لأزواج مختلفة التخاطب معاً.</p>') : '<b>الموجّه Router (الطبقة 3)</b><p>يصل بين شبكات مختلفة. يقرأ عنوان IP الهدف ويقرر المنفذ التالي حسب جدول التوجيه. الجهاز لا يرسل إلى الموجّه إلا إذا كان الهدف خارج شبكته، ويكون عنوان الموجّه هو «البوابة الافتراضية».</p>');
      ctx.box.addEventListener('click', async (e) => {
        const t = e.target.closest('[data-tab]'); if (t) { S.tab = t.dataset.tab; S.to = S.tab === 'lan' ? 'C' : 'C'; ctl(); S.tab === 'lan' ? lan() : rt(); info(); ctx.live(''); return; }
        const k = e.target.closest('[data-kind]'); if (k) { S.kind = k.dataset.kind; reset(); ctl(); lan(); info(); ctx.live(''); return; }
        const d = e.target.closest('.nh-d[data-id]'); if (d) { S.from = d.dataset.id; ctl(); S.tab === 'lan' ? lan() : rt(); return; }
        if (e.target.closest('#nh-rs')) { reset(); lan(); ctx.live('صُفّر جدول MAC.'); return; }
        if (e.target.closest('#nh-both')) {
          const f1 = NL.forward(S.sw, 0, MAC.A, MAC.B), f2 = NL.forward(S.sw, 2, MAC.C, MAC.D);
          const coll = S.kind === 'hub'; await Promise.all([fly(ctx, [pos.A, hubP], { label: 'A→B', speed: 120, color: coll ? COL.bad : COL.pkt }), fly(ctx, [pos.C, hubP], { label: 'C→D', speed: 120, color: coll ? COL.bad : COL.pkt })]);
          if (coll) { S.collisions++; ctx.live(`<p class="bad">⚡ تصادم! المجمّع وسط مشترك: وصلت إشارتا A→B وC→D في اللحظة نفسها فتلفتا معاً، ويجب أن يعيد الجهازان الإرسال بعد انتظار عشوائي. (تصادمات حتى الآن: ${S.collisions})</p>`); }
          else { await Promise.all([fly(ctx, [hubP, f1.out.length === 1 ? pos[ids[f1.out[0]]] : pos.B], { label: 'A→B', speed: 120, color: COL.ok }), fly(ctx, [hubP, f2.out.length === 1 ? pos[ids[f2.out[0]]] : pos.D], { label: 'C→D', speed: 120, color: COL.ok })]); lan(); ctx.live(`<p class="ok">لا تصادم: كل منفذ في المبدّل نطاق مستقل، ومن الجدول ${f1.flood || f2.flood ? 'الإطاران غُمرا لأن الجدول لم يتعلّم العناوين الهدف بعد، لكنهما لا يتصادمان داخل المبدّل' : 'الإطاران مرّا إلى منفذين مختلفين في الوقت نفسه'}.</p>`); }
          ctx.emit({ type: 'send' }); return;
        }
        if (e.target.closest('#nh-go')) {
          if (S.tab === 'rt') { await rsend(); return; }
          if (S.to === S.from) { ctx.live('اختر هدفاً مختلفاً.'); return; }
          const f = await send(S.from, S.to, S.sw); explain(f, S.from, S.to); lan(); ctx.emit({ type: 'send' });
        }
      });
      ctl(); lan(); info(); ctx.live('أرسل إطاراً بين الأجهزة وراقب كيف يتصرف الجهاز المركزي، ثم جرّب «أرسل معاً» لترى الفرق بين الوسط المشترك والمنافذ المستقلة.');
      ctx.state = () => S;
    },
  };

  /* ---------- 11. routing & switching basics ---------- */
  TOPICS.routing = {
    title: 'أساسيات التوجيه والتبديل', short: 'جدول التوجيه • أطول بادئة • TTL', keys: ['router', 'gateway', 'ttl'],
    mount(ctx) {
      const R = {
        R1: { table: [{ dst: '192.168.1.0', prefix: 24, via: null, iface: 'e0 (LAN 1)', on: true }, { dst: '10.0.2.0', prefix: 24, via: 'R2', iface: 'e1', on: true }, { dst: '0.0.0.0', prefix: 0, via: 'R2', iface: 'e1 (افتراضي)', on: true }] },
        R2: { table: [{ dst: '192.168.1.0', prefix: 24, via: 'R1', iface: 'e0', on: true }, { dst: '10.0.2.0', prefix: 24, via: null, iface: 'e1 (LAN 2)', on: true }, { dst: '172.16.0.0', prefix: 16, via: 'R3', iface: 'e2', on: true }] },
        R3: { table: [{ dst: '172.16.0.0', prefix: 16, via: null, iface: 'e0 (LAN 3)', on: true }, { dst: '10.0.2.0', prefix: 24, via: 'R2', iface: 'e1', on: true }, { dst: '192.168.1.0', prefix: 24, via: 'R2', iface: 'e1', on: true }] },
      };
      const S = { sel: 'R1', dst: '172.16.4.9', ttl: 64, res: null, cur: null };
      const pos = { R1: [70, 50], R2: [160, 50], R3: [250, 50] };
      const draw = () => {
        let s = line(pos.R1, pos.R2) + line(pos.R2, pos.R3); s += txt(70, 100, '192.168.1.0/24', { c: COL.mut, s: 7.5 }) + txt(160, 100, '10.0.2.0/24', { c: COL.mut, s: 7.5 }) + txt(250, 100, '172.16.0.0/16', { c: COL.mut, s: 7.5 }); s += line([70, 66], [70, 88], { dash: 1 }) + line([160, 66], [160, 88], { dash: 1 }) + line([250, 66], [250, 88], { dash: 1 });
        Object.keys(pos).forEach((k) => (s += dev('router', ...pos[k], k, { id: k, sel: S.sel === k || S.cur === k })));
        ctx.scene.innerHTML = svgWrap(320, 112, s, 'sc');
      };
      const tableUI = () => {
        const t = R[S.sel].table, lk = NL.lookup(t, S.dst), matched = S.res && S.res.hops.find((h) => h.at === S.sel);
        ctx.box.querySelector('#nh-tb').innerHTML = `<div class="nh-lbl">جدول التوجيه في ${S.sel} (المس صفاً لتعطيله/تفعيله)</div><div class="nh-sc"><table class="nh-t nh-rt" dir="ltr"><tr><th>الوجهة</th><th>القناع</th><th>القفزة التالية</th><th>المنفذ</th></tr>${t.map((r, i) => `<tr data-row="${i}" class="${r.on ? '' : 'off'} ${lk.idx === i ? 'hit' : lk.candidates.includes(i) ? 'cand' : ''}"><td>${r.dst}</td><td>/${r.prefix}</td><td>${r.via || 'متصلة مباشرة'}</td><td>${esc(r.iface)}</td></tr>`).join('')}</table></div><p class="nh-m">${lk.row ? `للعنوان ${esc(S.dst)} تتطابق ${lk.candidates.length} صف/صفوف، ويُختار الأطول بادئة: <b>${lk.row.dst}/${lk.row.prefix}</b>.` : 'لا يوجد صف مطابق: تُهمل الحزمة.'}</p>`;
      };
      ctx.controls.innerHTML = `<div class="nh-row"><label class="nh-l">من الموجّه ${chips([['R1', 'R1'], ['R2', 'R2'], ['R3', 'R3']], S.sel, 'data-r')}</label></div><div class="nh-row"><label class="nh-l">IP الهدف <input class="nh-in" id="nh-dst" value="${S.dst}" dir="ltr"></label><label class="nh-l">TTL <input class="nh-in nh-n" id="nh-ttl" type="number" min="1" max="255" value="${S.ttl}" dir="ltr"></label>${btn('nh-go', '▶ أرسل', 'pri')}</div><div id="nh-tb"></div>`;
      const WHY = { ttl: 'انتهى TTL: خُصم 1 عند كل موجّه حتى وصل 0 فأُسقطت الحزمة (هذه الآلية تمنع حلقات التوجيه اللانهائية).', noroute: 'لا يوجد صف مطابق في جدول هذا الموجّه فأُسقطت الحزمة (وردّ الموجّه بخطأ «الوجهة غير قابلة للوصول»).', loop: 'حلقة توجيه: تدور الحزمة بين الموجّهات.' };
      ctx.box.addEventListener('click', async (e) => {
        const r = e.target.closest('[data-r]'); if (r) { S.sel = r.dataset.r; ctx.box.querySelectorAll('[data-r]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.r === S.sel))); draw(); tableUI(); return; }
        const row = e.target.closest('[data-row]'); if (row) { const t = R[S.sel].table[+row.dataset.row]; t.on = !t.on; S.res = null; tableUI(); ctx.live(`<p>${t.on ? 'فُعّل' : 'عُطّل'} الصف ${t.dst}/${t.prefix} في ${S.sel}.</p>`); return; }
        if (e.target.closest('#nh-go')) {
          S.dst = ctx.box.querySelector('#nh-dst').value.trim(); S.ttl = Math.max(1, Math.min(255, +ctx.box.querySelector('#nh-ttl').value | 0)); if (NL.ip.toInt(S.dst) === null) { ctx.live('<p class="bad">عنوان الهدف غير صالح.</p>'); return; }
          const res = NL.routePacket(R, S.sel, S.dst, S.ttl); S.res = res; const P = []; res.hops.forEach((h) => P.push(pos[h.at]));
          if (P.length < 2) P.push([pos[S.sel][0] + 1, pos[S.sel][1]]);
          const lines = res.hops.map((h) => `<li><b>${h.at}</b>: TTL=${h.ttl} — ${h.delivered ? `الهدف في شبكة متصلة مباشرة ⇒ <span class="ok">سُلّمت</span>` : h.drop ? `<span class="bad">أُسقطت (${h.drop === 'ttl' ? 'TTL=0' : h.drop === 'noroute' ? 'لا مسار' : 'حلقة'})</span>` : `الصف ${h.row + 1} (${R[h.at].table[h.row].dst}/${R[h.at].table[h.row].prefix}) ⇒ إلى ${h.next}، ثم TTL=${h.ttl - 1}`}</li>`).join('');
          ctx.live('جارٍ الإرسال…'); await fly(ctx, P, { label: 'TTL ' + S.ttl, speed: 90, onVertex: (i) => { S.cur = res.hops[i] && res.hops[i].at; draw(); } }); S.cur = null; draw(); tableUI();
          ctx.live(`<ol class="nh-ol">${lines}</ol><p class="${res.ok ? 'ok' : 'bad'}">${res.ok ? 'وصلت الحزمة إلى وجهتها.' : WHY[res.why]}</p>`); ctx.facts([`الهدف ${S.dst} TTL ${S.ttl}`, ...res.hops.map((h) => `${h.at}: ${h.delivered ? 'تسليم' : h.drop ? 'إسقاط ' + h.drop : '→' + h.next}`)]); ctx.emit({ type: 'send', ok: res.ok });
        }
      });
      draw(); tableUI(); ctx.info('<b>التوجيه والتبديل</b><p>المبدّل (طبقة 2) يقرر بحسب <b>عنوان MAC</b> داخل الشبكة الواحدة، والموجّه (طبقة 3) يقرر بحسب <b>عنوان IP</b> بين الشبكات. الموجّه يبحث في جدوله عن الصف الذي تطابق بادئته عنوان الهدف، ويفضّل الأطول بادئة (الأكثر تحديداً). «المسار الافتراضي» 0.0.0.0/0 يطابق كل شيء ويُستعمل حين لا يوجد صف أدق.</p>'); ctx.live('أرسل حزمة إلى 172.16.4.9 ثم عطّل صفاً في أحد الجداول وأعد الإرسال لترى النتيجة.');
      ctx.state = () => ({ S, R });
    },
  };

  /* ---------- 12. protocols and services ---------- */
  TOPICS.proto = {
    title: 'البروتوكولات والخدمات', short: 'HTTP • DNS • DHCP • FTP • SMTP…', keys: ['dns', 'tcp', 'udp'],
    mount(ctx) {
      const S = { sel: 'http', combo: false };
      const COMBO = [['dhcp', 0], ['dns', 0], ['http', 0]];
      const sc = () => { ctx.scene.innerHTML = svgWrap(320, 150, dev('pc', 40, 25, 'عميل') + dev('server', 280, 25, 'خادم') + `<line x1="40" y1="45" x2="40" y2="145" stroke="#294466" stroke-dasharray="3 3"/><line x1="280" y1="45" x2="280" y2="145" stroke="#294466" stroke-dasharray="3 3"/>`, 'sc'); };
      const info = () => { const v = NL.SERVICES[S.sel]; ctx.info(`<b>${v.ar}</b><table class="nh-t"><tr><th>الوظيفة</th><td>${v.use}</td></tr><tr><th>المنفذ</th><td dir="ltr">${v.port}</td></tr><tr><th>بروتوكول النقل</th><td dir="ltr">${v.tp}</td></tr></table>`); };
      ctx.controls.innerHTML = `<div class="nh-l">اختر خدمة ${chips(Object.keys(NL.SERVICES).map((k) => [k, NL.SERVICES[k].ar]), S.sel, 'data-s')}</div><div class="nh-row">${btn('nh-go', '▶ شغّل تسلسل الرسائل', 'pri')}${btn('nh-web', 'ماذا يحدث عند فتح موقع؟')}</div><label class="nh-l">ابحث برقم المنفذ <input class="nh-in nh-n" id="nh-port" type="number" min="0" max="65535" placeholder="مثال: 443" dir="ltr"></label><p class="nh-m" id="nh-pr"></p>`;
      const play = async (seqs) => {
        sc(); let y = 58, n = 0; const all = []; seqs.forEach((k) => NL.SERVICES[k].seq.forEach((st) => all.push([k, st])));
        for (const [k, [f, t, text]] of all) { if (!ctx.alive()) return; n++; y = Math.min(140, 50 + n * (all.length > 6 ? 9 : 16)); ctx.live(`<p><b>${n}/${all.length}</b> <span class="nh-tag">${NL.SERVICES[k].ar}</span> ${esc(text)}</p>`); const a = f === 'C' ? 40 : 280, b = f === 'C' ? 280 : 40; await fly(ctx, [[a, y], [b, y]], { label: NL.SERVICES[k].ar, speed: 170, color: f === 'C' ? COL.pkt : COL.acc }); const sv = ctx.box.querySelector('#sc'); if (sv) sv.insertAdjacentHTML('afterbegin', `<line x1="${a}" y1="${y}" x2="${b}" y2="${y}" stroke="${f === 'C' ? COL.pkt : COL.acc}" stroke-width="1.2" opacity=".8"/>`); }
        ctx.live(ctx.box.querySelector('.nh-live') ? '' : ''); ctx.live(`<p class="ok">اكتمل التسلسل (${all.length} رسالة).</p>`); ctx.facts(all.map(([k, st], i) => `${i + 1}. ${NL.SERVICES[k].ar}: ${st[2]}`)); ctx.emit({ type: 'send' });
      };
      ctx.box.addEventListener('click', (e) => {
        const s = e.target.closest('[data-s]'); if (s) { S.sel = s.dataset.s; ctx.box.querySelectorAll('[data-s]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.s === S.sel))); sc(); info(); ctx.live(''); return; }
        if (e.target.closest('#nh-go')) { play([S.sel]); return; }
        if (e.target.closest('#nh-web')) { ctx.info('<b>فتح موقع ويب</b><p>يمرّ الطلب بأربع خدمات: <b>DHCP</b> يمنح الجهاز عنواناً، <b>DNS</b> يحوّل اسم الموقع إلى IP، ثم <b>TCP</b> يفتح اتصالاً، ثم <b>HTTP</b> يطلب الصفحة.</p>'); play(['dhcp', 'dns', 'http']); }
      });
      ctx.box.querySelector('#nh-port').oninput = (e) => { const v = +e.target.value; const m = Object.keys(NL.SERVICES).filter((k) => NL.SERVICES[k].port === v); ctx.box.querySelector('#nh-pr').textContent = e.target.value === '' ? '' : m.length ? `المنفذ ${v} ⇒ ${m.map((k) => NL.SERVICES[k].ar + ' (' + NL.SERVICES[k].use + ')').join('، ')}` : `المنفذ ${v} ليس من المنافذ المعروفة في هذا الجدول.`; };
      sc(); info(); ctx.live('اختر خدمة وشغّل تسلسل رسائلها بين العميل والخادم.');
    },
  };

  /* ---------- 13. wired vs wireless ---------- */
  TOPICS.wire = {
    title: 'الشبكات السلكية واللاسلكية', short: 'Wi-Fi • قوة الإشارة • القنوات', keys: ['ap', 'csma'],
    mount(ctx) {
      const S = { x: 200, walls: 1, ch1: 1, ch2: 6, tx: 20 };
      const AP = [60, 60], AP2 = [270, 60];
      const m = () => Math.hypot(S.x - AP[0], 0) / 8; // 8 px = 1 m
      const draw = () => {
        const d = m(), lv = NL.wifiLevel(d, S.walls, S.tx), q = NL.wifiQuality(lv), rate = NL.wifiRate(lv); let s = '';
        [20, 45, 80, 120].forEach((r) => (s += `<circle cx="${AP[0]}" cy="${AP[1]}" r="${r}" fill="none" stroke="#294466" stroke-dasharray="3 4"/>`));
        for (let i = 0; i < S.walls; i++) s += `<rect x="${95 + i * 28}" y="22" width="6" height="76" fill="#475569" rx="1"/>`; s += txt(110, 112, S.walls ? S.walls + ' جدار' : 'بلا جدران', { c: COL.mut, s: 7.5 });
        s += line(AP, [S.x, 60], { color: rate ? (lv >= -67 ? COL.ok : COL.warn) : COL.bad, dash: 1, w: 2 });
        s += dev('ap', ...AP, 'AP 1', { id: 'ap' }) + `<g class="nh-d" data-id="lp" transform="translate(${S.x} 60)" style="cursor:ew-resize;touch-action:none"><rect x="-24" y="-24" width="48" height="58" fill="transparent"/>${dev('laptop', 0, 0, 'لابتوب (اسحبه)')}</g>`;
        s += txt(S.x, 100, `${lv} dBm`, { c: rate ? COL.acc : COL.bad, b: 1, s: 9 });
        ctx.scene.innerHTML = svgWrap(320, 122, s, 'sc'); S.d = d; S.lv = lv;
        ctx.live(`<p>المسافة <b>${d.toFixed(1)} م</b> + ${S.walls} جدار ⇒ قوة الإشارة <b>${lv} dBm</b> (${q}) ⇒ ${rate ? `سرعة تقريبية <b class="${lv >= -67 ? 'ok' : 'warn'}">${rate} Mbps</b>` : '<b class="bad">لا اتصال</b>'}.</p><p class="nh-m">النموذج مبسّط: يفترض فقدان الإشارة مع اللوغاريتم للمسافة و5 dB لكل جدار، لأغراض التعلم فقط وليس قياساً دقيقاً.</p>`);
        ctx.facts([`المسافة ${d.toFixed(1)} م`, `جدران ${S.walls}`, `الإشارة ${lv} dBm (${q})`, `السرعة التقريبية ${rate} Mbps`]);
      };
      const chan = () => { const ov = NL.channelOverlap(S.ch1, S.ch2); ctx.box.querySelector('#nh-ch').innerHTML = ov ? `<p class="bad">القناتان ${S.ch1} و${S.ch2} متداخلتان: شبكتا Wi-Fi المتجاورتان تتنافسان على الهواء نفسه فتنخفض السرعة. اختر قناتين من (1، 6، 11).</p>` : `<p class="ok">القناتان ${S.ch1} و${S.ch2} غير متداخلتين: كل شبكة تعمل دون إزعاج الأخرى.</p>`; };
      ctx.controls.innerHTML = `<label class="nh-l">عدد الجدران بين اللابتوب ونقطة الوصول: <b id="nh-wv">${S.walls}</b><input type="range" id="nh-w" min="0" max="4" value="${S.walls}"></label><label class="nh-l">قدرة بث AP: <b id="nh-tv">${S.tx}</b> dBm<input type="range" id="nh-tx" min="10" max="30" value="${S.tx}"></label><hr><div class="nh-l"><b>نقطتا وصول متجاورتان</b></div><div class="nh-row"><label class="nh-l">AP 1 قناة <select class="nh-in" id="nh-c1">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((c) => `<option ${c === S.ch1 ? 'selected' : ''}>${c}</option>`).join('')}</select></label><label class="nh-l">AP 2 قناة <select class="nh-in" id="nh-c2">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((c) => `<option ${c === S.ch2 ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div><div id="nh-ch"></div>`;
      ctx.box.querySelector('#nh-w').oninput = (e) => { S.walls = +e.target.value; ctx.box.querySelector('#nh-wv').textContent = S.walls; draw(); };
      ctx.box.querySelector('#nh-tx').oninput = (e) => { S.tx = +e.target.value; ctx.box.querySelector('#nh-tv').textContent = S.tx; draw(); };
      ctx.box.querySelector('#nh-c1').onchange = (e) => { S.ch1 = +e.target.value; chan(); }; ctx.box.querySelector('#nh-c2').onchange = (e) => { S.ch2 = +e.target.value; chan(); };
      let drag = null;
      ctx.scene.addEventListener('pointerdown', (e) => { const t = e.target.closest('[data-id="lp"]'); if (t) { drag = true; try { ctx.scene.setPointerCapture(e.pointerId); } catch (_) {} } });
      ctx.scene.addEventListener('pointermove', (e) => { if (!drag) return; const sv = ctx.scene.querySelector('svg'), r = sv.getBoundingClientRect(); S.x = Math.max(80, Math.min(300, ((e.clientX - r.left) / r.width) * 320)); draw(); });
      const up = () => { if (drag) { drag = false; ctx.emit({ type: 'move' }); } }; ctx.scene.addEventListener('pointerup', up); ctx.scene.addEventListener('pointercancel', up);
      ctx.box.addEventListener('click', (e) => { const d = e.target.closest('.nh-d[data-id="ap"]'); if (d) ctx.info('<b>نقطة الوصول AP</b><p>تصل الأجهزة اللاسلكية بالشبكة السلكية. تبثّ اسم الشبكة (SSID) على قناة راديوية، والأجهزة تتنافس على الهواء بآلية CSMA/CA: «استمع ثم أرسل وتجنّب التصادم».</p>'); });
      ctx.info(`<table class="nh-t"><tr><th></th><th>سلكية</th><th>لاسلكية</th></tr><tr><th>السرعة والاستقرار</th><td>أعلى وأثبت</td><td>تتأثر بالمسافة والجدران والتداخل</td></tr><tr><th>الحركة</th><td>مقيّدة بالكابل</td><td>حرية حركة</td></tr><tr><th>الأمان</th><td>يتطلب وصولاً مادياً للكابل</td><td>يحتاج تشفيراً (WPA2/WPA3) لأن الهواء مشترك</td></tr><tr><th>التركيب</th><td>يحتاج مد كوابل</td><td>سهل ورخيص للتوسعة</td></tr></table>`);
      draw(); chan(); ctx.state = () => S;
    },
  };

  NS.TOPICS = TOPICS;

  /* ============================================================ SHELL ============================================================ */
  NS.mount = function (root, o) {
    o = o || {}; const slug = o.slug && STAGES[o.slug] ? o.slug : 'comm-networks-g1'; const stage = STAGES[slug], KEY = 'cyberlab_nethub_' + slug;
    const prof = (g.NetSim && g.NetSim.PROFILES && g.NetSim.PROFILES[slug]) || { topics: {} };
    const NAMES = { lan: 'الشبكة المحلية', hub: 'المجمّع', switch: 'المبدّل', router: 'الموجّه', mac: 'MAC', ip: 'عنوان IP', subnet: 'قناع الشبكة', gateway: 'البوابة', dns: 'DNS', tcp: 'TCP', udp: 'UDP', ping: 'ping', ttl: 'TTL', ap: 'نقطة الوصول', topology: 'الطوبولوجيا', osi: 'OSI', csma: 'CSMA', modem: 'المودم', repeater: 'المكرّر', frame: 'الإطار' };
    let topic = null, cur = null, chat = null, speed = 1, last = null; try { last = localStorage.getItem(KEY); } catch (_) {}
    const emit = (e) => { try { o.onEvent && o.onEvent(Object.assign({ topic }, e)); } catch (_) {} };
    root.classList.add('nh'); root.innerHTML = css() + `<div class="nh-top"><b>مختبر الشبكات والاتصالات</b><small>${esc(stage.title)} — لكل موضوع مشهد تفاعلي: المس الأجهزة والوصلات وأرسل بيانات وراقب ما يحدث.</small></div><div class="nh-stages" role="radiogroup" aria-label="المرحلة">${Object.keys(STAGES).map((k) => `<button type="button" role="radio" class="nh-stg" data-stage="${k}" aria-checked="${k === slug}">${esc(STAGES[k].title.split(' — ')[0])}${o.home === k ? ' <small>(مرحلتك)</small>' : ''}</button>`).join('')}</div><div class="nh-topics" id="nh-topics" role="tablist"></div><section class="nh-card" id="nh-body" hidden></section><section class="nh-ai" id="nh-aibox" hidden></section>`;
    const $ = (s) => root.querySelector(s);
    $('#nh-topics').innerHTML = stage.topics.map((id, i) => `<button type="button" role="tab" class="nh-tp" data-topic="${id}" aria-selected="false"><span class="n">${i + 1}</span><span class="t"><b>${esc(TOPICS[id].title)}</b><small>${esc(TOPICS[id].short)}</small></span></button>`).join('');
    function pages(keys, id) {
      const rf = stage.refs && stage.refs[id];
      if (rf && rf.length) return rf.map((r) => `<span class="nh-ref">${esc(r[0])} <small>ص ${r[1]}${r[2] && r[2] !== r[1] ? '–' + r[2] : ''}</small></span>`).join('');
      return (keys || []).filter((k) => prof.topics && prof.topics[k]).map((k) => `<span class="nh-ref">${esc(NAMES[k] || k)} <small>ص ${prof.topics[k][0]}${prof.topics[k][1] && prof.topics[k][1] !== prof.topics[k][0] ? '–' + prof.topics[k][1] : ''}</small></span>`).join(''); }
    function open(id) {
      if (!TOPICS[id] || stage.topics.indexOf(id) < 0) return false;
      if (cur) { cur.on = false; cur.pending.forEach((f) => { try { f(); } catch (_) {} }); }
      topic = id; try { localStorage.setItem(KEY, id); } catch (_) {}
      root.querySelectorAll('.nh-tp').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.topic === id)));
      const T = TOPICS[id], pg = pages(T.keys, id);
      const old = $('#nh-body'), body = old.cloneNode(false); old.replaceWith(body); /* fresh node: drops the previous scene's listeners */
      body.hidden = false; body.innerHTML = `<div class="nh-hd"><b>${esc(T.title)}</b><span class="nh-spd">السرعة ${chips([[0.6, 'بطيء'], [1, 'عادي'], [2.2, 'سريع']], speed, 'data-spd')}</span></div><div class="nh-refs">${pg ? `<span class="nh-lbl">في كتابك:</span> ${pg}` : '<span class="nh-gen">لا قسم محدّد في فهرس الكتاب لهذا الموضوع — الشرح هنا عام</span>'}</div><div class="nh-scene" id="nh-sc"></div><div class="nh-ctl" id="nh-ctl"></div><div class="nh-sub"></div><div class="nh-liveb"><div class="nh-lbl">ما يحدث الآن</div><div class="nh-live" id="nh-live" aria-live="polite"></div></div><div class="nh-infob"><div class="nh-lbl">شرح عام <span class="nh-gen">(كُتب لهذا المختبر وليس اقتباساً من الكتاب)</span></div><div class="nh-info" id="nh-info"></div></div><div class="nh-row">${btn('nh-ai', '✦ اسأل المساعد عن هذا المشهد', 'ai')}${o.openSim ? btn('nh-sim', '⚙ افتح المحاكي الكامل') : ''}</div>`;
      const facts = [];
      const ctx = { box: body, scene: body.querySelector('#nh-sc'), controls: body.querySelector('#nh-ctl'), pending: [], on: true, speed: () => speed, emit, pages: () => pg, factsArr: facts,
        alive: () => cur === ctx && ctx.on,
        info: (h) => { const e = body.querySelector('#nh-info'); if (e) e.innerHTML = h; }, live: (h) => { const e = body.querySelector('#nh-live'); if (e) e.innerHTML = h || '<span class="nh-m">—</span>'; },
        facts: (arr) => { facts.length = 0; arr.filter(Boolean).forEach((x) => facts.push(x)); } };
      cur = ctx;
      try { T.mount(ctx); } catch (err) { body.insertAdjacentHTML('beforeend', `<p class="bad">تعذّر عرض المشهد: ${esc(err.message)}</p>`); if (typeof console !== 'undefined') console.error(err); }
      emit({ type: 'open' }); return true;
    }
    function dispose() { if (cur) { cur.on = false; cur.pending.forEach((f) => { try { f(); } catch (_) {} }); } }
    root.addEventListener('click', (e) => {
      const sg = e.target.closest('[data-stage]'); if (sg) { const k = sg.dataset.stage; if (k !== slug && STAGES[k]) { emit({ type: 'stage', stage: k }); if (o.onStage) o.onStage(k); else { dispose(); const fresh = root.cloneNode(false); root.replaceWith(fresh); NS.mount(fresh, Object.assign({}, o, { slug: k })); } } return; }
      const t = e.target.closest('[data-topic]'); if (t) { open(t.dataset.topic); try { $('#nh-body').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {} return; }
      const sp = e.target.closest('[data-spd]'); if (sp) { speed = +sp.dataset.spd; root.querySelectorAll('[data-spd]').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.spd === speed))); return; }
      if (e.target.closest('#nh-sim')) { o.openSim && o.openSim(slug); return; }
      if (e.target.closest('#nh-ai')) { askAI(); }
    });
    function context() {
      const T = TOPICS[topic], steps = []; const lv = root.querySelector('#nh-live'), inf = root.querySelector('#nh-info');
      const txtOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 600) : '');
      const facts = cur && cur.factsArr ? cur.factsArr.slice() : [];
      return { domain: 'network', selected: { ar: T ? T.title : 'مختبر الشبكات', en: topic, workingFlow: { steps: [txtOf(lv)].filter(Boolean) }, verifiedFacts: [{ text: 'الموضوع: ' + (T ? T.title : '') }, ...facts.map((t) => ({ text: t })), { text: 'الشرح المعروض: ' + txtOf(inf) }] }, level: { title: 'مختبر الشبكات والاتصالات', path: [stage.title, T ? T.title : ''] }, simulation: null, availableSimulations: [], net: facts.slice(0, 12), studentLevel: 'mid' };
    }
    function askAI() {
      if (!o.tutor) { const l = $('#nh-live'); if (l) l.innerHTML = '<span class="bad">المساعد الذكي غير متاح في هذه البيئة.</span>'; return; }
      const box = $('#nh-aibox'); box.hidden = false;
      if (!chat) {
        const store = (o.chat && o.chat.store) || (g.Learn3D && g.Learn3D.Chat && g.Learn3D.Chat.localStore('guest')); const holder = document.createElement('div'); holder.className = 'nh-aih'; box.appendChild(holder);
        chat = g.Learn3D.Chat.create({ container: holder, kind: 'lab', store, compact: true, resumeLatest: false, autostart: false, scope: { id: 'nethub:' + slug, label: 'مختبر الشبكات والاتصالات' }, title: 'مساعد مختبر الشبكات', subtitle: 'يعرف الموضوع المفتوح وما تراه في المشهد', placeholder: 'اسأل عن هذا المشهد…',
          studentName: (o.chat && o.chat.studentName) || (() => ''), greeting: (n) => (n ? 'أهلاً ' + n : 'أهلاً بك'), intro: 'اسألني عن أي شيء تراه في المشهد المفتوح.', onClose: () => { box.hidden = true; }, getContext: () => context(), contextChip: () => esc(topic ? TOPICS[topic].title : 'مختبر الشبكات'), suggestions: () => ['اشرح لي ما يحدث الآن', 'لماذا حدث هذا؟'],
          ask: async (req) => { const pairs = []; const t = req.history; for (let i = 0; i + 1 < t.length; i++) if (t[i].role === 'user' && t[i + 1].role === 'assistant') pairs.push({ q: t[i].content, a: t[i + 1].content }); return o.tutor(context(), req.text, api, pairs, req.onText, { studentName: ((o.chat && o.chat.studentName) || (() => ''))(), turns: req.history, convId: req.convId, assistantCount: req.assistantCount }); } });
        Promise.resolve(store.list('lab')).then((l) => { const hit = l.find((c) => c.scope && c.scope.id === 'nethub:' + slug); chat.start(hit ? { id: hit.id } : { fresh: true }); }).catch(() => {});
      } else chat.refreshCtx && chat.refreshCtx();
      try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {} emit({ type: 'ai_open' });
      setTimeout(() => chat && chat.send && chat.send('اشرح لي ما أراه الآن في هذا المشهد بإيجاز.'), 350);
    }
    const api = { open: (id) => open(id), get topic() { return topic; }, get topics() { return stage.topics.slice(); }, state: () => (cur && cur.state ? cur.state() : null), context, askAI, dispose, slug, setSpeed: (s) => { speed = s; } };
    open(stage.topics.indexOf(last) >= 0 ? last : stage.topics[0]);
    return api;
  };

  function css() {
    return `<style>
.nh{display:flex;flex-direction:column;gap:10px;color:var(--fg,#e6f1ff);font:14px/1.7 system-ui,'Segoe UI',Tahoma,sans-serif}.nh *{box-sizing:border-box}.nh button{font:inherit;color:inherit;cursor:pointer}
.nh-top{display:flex;flex-direction:column}.nh-stages{display:flex;gap:6px;overflow-x:auto;margin:8px 0 2px;scrollbar-width:none}.nh-stg{flex:0 0 auto;font:inherit;font-size:12.5px;color:inherit;background:transparent;border:1px solid var(--line2,rgba(76,201,255,.38));border-radius:16px;padding:5px 12px;cursor:pointer;white-space:nowrap}.nh-stg[aria-checked=true]{background:var(--accent,#22d3ee);color:var(--accent-fg,#001018);font-weight:700;border-color:transparent}.nh-stg small{opacity:.8}.nh-top b{font-size:17px}.nh-top small{color:var(--muted,#8da2bd)}
.nh-topics{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
.nh-tp{display:flex;gap:8px;align-items:center;text-align:start;padding:8px 10px;border-radius:12px;background:var(--panel,#0e1b2e);border:1px solid var(--line,#1f3350);min-height:50px}.nh-tp .n{flex:none;width:22px;height:22px;border-radius:50%;background:rgba(34,211,238,.14);color:#67e8f9;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800}.nh-tp .t{display:flex;flex-direction:column;min-width:0}.nh-tp b{font-size:13px;line-height:1.3}.nh-tp small{font-size:10.5px;color:var(--muted,#8da2bd);line-height:1.3}
.nh-tp[aria-selected=true]{border-color:var(--accent,#22d3ee);background:rgba(34,211,238,.13)}
.nh-card{background:var(--panel,#0e1b2e);border:1px solid var(--line,#1f3350);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:9px}
.nh-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.nh-hd b{font-size:16px}.nh-spd{display:flex;align-items:center;gap:4px;font-size:11px;color:var(--muted,#8da2bd)}
.nh-refs{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px}.nh-ref{padding:2px 9px;border-radius:999px;background:rgba(34,211,238,.1);border:1px solid rgba(34,211,238,.3)}.nh-ref small{color:var(--muted,#9db0c9)}.nh-gen{font-size:11px;color:#a78bfa}
.nh-scene{border:1px solid var(--line,#1f3350);border-radius:14px;background:radial-gradient(circle at 50% 40%,rgba(34,211,238,.06),transparent 70%),#07111f;padding:6px;direction:ltr;touch-action:pan-y;overflow:hidden}.nh-svg{width:100%;height:auto;display:block;max-height:340px}
.nh-ctl,.nh-sub{display:flex;flex-direction:column;gap:7px}.nh-sub:empty{display:none}
.nh-row{display:flex;gap:7px;flex-wrap:wrap;align-items:flex-end}.nh-l{display:flex;flex-direction:column;gap:3px;font-size:12.5px;color:var(--muted,#9db0c9)}
.nh-chips{display:flex;gap:5px;flex-wrap:wrap}.nh-chip{padding:6px 11px;border-radius:999px;background:var(--panel2,#0b1626);border:1px solid var(--line,#1f3350);font-size:12.5px;min-height:34px}.nh-chip[aria-pressed=true]{background:rgba(34,211,238,.2);border-color:var(--accent,#22d3ee);color:#67e8f9;font-weight:700}
.nh-b{padding:8px 13px;border-radius:11px;background:var(--panel2,#0b1626);border:1px solid var(--line,#1f3350);font-size:13px;min-height:40px}.nh-b.sm{min-height:30px;padding:3px 10px;font-size:12px}.nh-b.pri{background:var(--accent,#22d3ee);color:#04101c;border-color:transparent;font-weight:800}.nh-b.ai{border-color:#a78bfa;color:#c4b5fd}
.nh-in{background:var(--panel2,#0b1626);color:inherit;border:1px solid var(--line,#1f3350);border-radius:10px;padding:7px 9px;font:inherit;font-size:13px;min-height:38px;max-width:100%}.nh-n{width:7.5em}.nh input[type=range]{width:100%;direction:ltr;accent-color:var(--accent,#22d3ee)}
.nh-chk{display:flex;gap:7px;align-items:center;font-size:13px}
.nh-liveb,.nh-infob{border-radius:12px;padding:8px 10px;background:var(--panel2,#0b1626);border:1px solid var(--line,#1f3350)}.nh-lbl{font-size:11.5px;color:var(--muted,#9db0c9);font-weight:700;margin-bottom:2px}.nh-live,.nh-info{font-size:13.5px}.nh-live p,.nh-info p{margin:3px 0}.nh-m{color:var(--muted,#9db0c9);font-size:12.5px}
.ok{color:#34d399}.bad{color:#fb7185}.warn{color:#fbbf24}.nh-flip{color:#fb7185;background:rgba(251,113,133,.18);border-radius:3px}
.nh-t{border-collapse:collapse;width:100%;font-size:12.5px;margin:4px 0}.nh-t th,.nh-t td{padding:4px 8px;border-bottom:1px solid rgba(120,160,210,.15);text-align:start;vertical-align:top}.nh-t th{color:#9fe7f5;font-weight:700;white-space:nowrap}
.nh-rt tr[data-row]{cursor:pointer}.nh-rt tr.off{opacity:.4;text-decoration:line-through}.nh-rt tr.hit td{background:rgba(52,211,153,.18)}.nh-rt tr.cand td{background:rgba(251,191,36,.1)}
.nh-hst tr.off{opacity:.25}.nh-hst tr.on td{color:#e6f1ff}.nh-sc{overflow-x:auto;direction:ltr}
.nh-bits{display:block;font-family:ui-monospace,monospace;font-size:11px;word-break:break-all;padding:3px 6px;border-radius:8px;background:rgba(0,0,0,.25);margin:2px 0 6px}.nh-k{font-size:11px;color:var(--muted,#9db0c9)}
.nh-ol{margin:4px 0;padding-inline-start:20px;font-size:13px}.nh-tag{padding:1px 8px;border-radius:999px;background:rgba(250,204,21,.15);border:1px solid rgba(250,204,21,.35);font-size:11.5px}
.nh-ai{background:var(--panel,#0e1b2e);border:1px solid #a78bfa55;border-radius:16px;overflow:hidden}.nh-aih{min-height:300px}
.nh hr{border:0;border-top:1px solid var(--line,#1f3350);margin:4px 0;width:100%}
</style>`;
  }
})(typeof window !== 'undefined' ? window : globalThis);
