/* Lab3D v2: realistic WebGL laboratory.
   Interaction model: the student taps a component IN the 3D scene (real ray-cast, see engine_gl.js) -> the component panel opens under the stage:
   position in the device, an animated step-by-step working flow, and two actions ("التعريف والشرح" detailed explanation, "مساعد الذكاء الاصطناعي").
   There is no list of component buttons and nothing here is position:fixed/sticky: the whole lab scrolls with the page.
   Data model (models3d.json schema 3): { id,title,root,conceptual, levels:{id:{title,parent?,kind,scene?,note?,more?,parts:[{id,ar,en,child?,flow?,fn[],how[],rel[]}]}}, claims, flows, sims }
   Teaching text = verified claims only (book + page). Parts without claims stay name-only. */
(function (g) {
  const L = (g.Learn3D = g.Learn3D || {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ABSTAIN = 'هذه المعلومة غير موجودة في الكتاب الدراسي المحدد، ولا أستطيع تأكيدها اعتماداً على محتوى هذا الكتاب.';
  L.ABSTAIN = ABSTAIN;
  L.modelsForLesson = function (data, bookSlug, pageStart, pageEnd) {
    if (pageStart == null) return [];
    const e = pageEnd == null ? pageStart : pageEnd;
    return data.models.filter((m) => m.book_slug === bookSlug && pageStart <= m.pages[1] && e >= m.pages[0]);
  };
  const claimHtml = (c) => `<div class="l3d-claim"><p>${esc(c.text)}</p><span class="l3d-chip">${esc(c.book)} — ص ${c.page}</span></div>`;
  /* small line icons (24x24, currentColor) used by every icon button in the lab */
  const IC = {
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M9 8h7M9 12h5"/>',
    ai: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    into: '<path d="M4 12h12"/><path d="M12 6l6 6-6 6"/><path d="M20 4v16"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.4 7.6A17 17 0 0 0 2 12s3.6 6 10 6a9.7 9.7 0 0 0 4-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M8 5v14M16 5v14"/>',
    next: '<path d="M6 5l9 7-9 7z"/><path d="M19 5v14"/>', prev: '<path d="M18 5l-9 7 9 7z"/><path d="M5 5v14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/>',
    hand: '<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6 7-2.7 0-4-1.4-5.5-3.8L3 13.5a1.6 1.6 0 0 1 2.7-1.7L8 14"/>',
    explode: '<rect x="9" y="9" width="6" height="6" rx="1"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>',
    send: '<path d="M3 11.5L21 3l-6.5 18-3-7.5z"/><path d="M11.5 13.5L21 3"/>',
    minus: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>', plus: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/>',
    steps: '<circle cx="5" cy="6" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 7l3.5 3.5M14 13.5l3.5 3.5"/>',
    sim: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', pin: '<path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/>',
    sun: '<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.3 6.3 0 0 0-3.7 11.4c.7.5 1.2 1.3 1.2 2.1h5c0-.8.5-1.6 1.2-2.1A6.3 6.3 0 0 0 12 2.5z"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    stepout: '<path d="M12 5v14"/><path d="M6 11l6-6 6 6"/>', stepin: '<path d="M12 19V5"/><path d="M6 13l6 6 6-6"/>',
  };
  const ic = (n, sz) => `<svg class="l3d-svg" viewBox="0 0 24 24" width="${sz || 20}" height="${sz || 20}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
  /** icon button: icon-only (secondary) or icon + tiny caption (primary). Always has an accessible name and a tooltip. */
  const ib = (id, n, label, o = {}) => `<button class="l3d-ib ${o.cls || ''}" ${id ? `id="${id}"` : ''} ${o.data || ''} aria-label="${esc(label)}" title="${esc(label)}" ${o.pressed != null ? `aria-pressed="${o.pressed}"` : ''}>${ic(n, o.sz)}${o.cap ? `<span>${esc(o.cap)}</span>` : ''}</button>`;
  const LEVELS_AR = { beginner: 'مبتدئ', mid: 'متوسط', advanced: 'متقدّم' };

  /** LEGACY (no longer used by the lab): the old book-bound tutor prompt. The lab now talks to the Technical Lab Assistant (general technical knowledge);
   *  book-bound answers belong to the Academic Assistant. Kept only so older hosts that still call it do not break. */
  L.tutorPrompt = function (ctx, question, history) {
    return [
      'أنت معلّم تقني لطلاب التعليم المهني في العراق (الحاسوب وتقنية المعلومات). أجب بالعربية الفصحى المبسّطة وبإيجاز.',
      'مصدرك الوحيد للمعلومات التقنية هو "المعلومات الموثقة" في السياق أدناه، وهي مأخوذة من الكتاب المدرسي المحدد: ' + (ctx.bookScope ? '«' + ctx.bookScope + '»' : 'الكتاب المحدد') + '. لا تستعمل معرفتك العامة ولا الإنترنت ولا أي كتاب آخر ولا أي مرحلة أخرى، حتى لو كنت تعرف الجواب.',
      'إن لم تغطِّ المعلومات الموثقة السؤال فقل حرفياً وبلا زيادة معلومات من عندك: "' + ABSTAIN + '" ثم اقترح ما يغطيه الكتاب فعلاً.',
      'اذكر مصدر كل معلومة بصيغة (اسم الكتاب، ص رقم) كما وردت في المعلومات الموثقة فقط، ولا تخترع مراجع. يمكنك التبسيط وإعادة الترتيب والتشبيه التعليمي دون إضافة حقائق جديدة.',
      'ميّز بين ما ورد في الكتاب كحقيقة وبين التمثيل البصري (' + (ctx.level && ctx.level.kind === 'schematic' ? 'المشهد الحالي نموذج تعليمي مفصّل مرسوم لشرح الكتاب وليس صورة لشريحة تجارية بعينها' : 'المجسّم الحالي نموذج ثلاثي الأبعاد مرسوم لأغراض التعليم') + ').',
      'مستوى الطالب: ' + (LEVELS_AR[ctx.studentLevel] || 'متوسط') + '. عند طلب "أرني كيف يعمل" استعمل الأدوات المتاحة (open_level, select_component, run_simulation, simulation_step, set_mode) لتشغيل ما يلزم ثم اشرح اعتماداً على الحالة الحالية.',
      'السياق الحالي (JSON): ' + JSON.stringify(ctx),
      history && history.length ? 'المحادثة السابقة: ' + JSON.stringify(history.slice(-6)) : '',
      'سؤال الطالب: ' + question,
    ].filter(Boolean).join('\n\n');
  };

  /* ---- scene spec for a level: glb / composite (real WebGL) or schematic boxes (educational block diagram) ---- */
  function specFor(model, levelId) {
    const lv = model.levels[levelId], sc = lv.scene, labels = {}; lv.parts.forEach((p) => (labels[p.id] = p.ar));
    if (sc && (sc.glb || sc.composite)) {
      const name = sc.glb || sc.composite, ix = (L.GLIDX || {})[name]; if (!ix) return null;
      const parts = ix.parts.filter((p) => !p.ghost).map((p) => ({ id: p.id, order: p.order, explode: p.explode }));
      return sc.glb ? { kind: 'glb', id: levelId, src: name, parts, labels, camera: ix.camera || {} } : { kind: 'composite', id: levelId, shell: name, layout: ix.layout, parts, labels, camera: ix.camera || {} };
    }
    const b = L.assets && L.assets.level(levelId); return b ? Object.assign({}, b, { kind: 'boxes', labels }) : null;
  }

  L.specFor = specFor;
  L.mount = function (root, model, opts = {}) {
    const emit = (e) => { try { if (opts.onEvent) opts.onEvent(Object.assign({ model: model.id }, e)); } catch (_) {} };
    const claims = model.claims, flows = model.flows || {};
    const state = { path: [model.root], mode: 'explore', selected: null, sim: null, student: 'mid', hidden: {}, tdMap: {}, flow: { id: null, i: 0, play: false, t: 0 }, ss: null, ssSel: null, explain: false, tutorOpen: false, free: false, fs: false, fsDef: false };
    if (opts.startLevel && model.levels[opts.startLevel]) { const ch = []; let cur = opts.startLevel; while (cur) { ch.unshift(cur); cur = model.levels[cur].parent; } state.path = ch; }
    const levelId = () => state.path[state.path.length - 1];
    const levelInfo = () => model.levels[levelId()];
    const specOf = () => specFor(model, levelId());
    const partInfo = (id) => levelInfo().parts.find((p) => p.id === id);
    const td = () => { let t = state.tdMap[levelId()]; if (!t) { t = state.tdMap[levelId()] = new L.Teardown((specOf() || { parts: [] }).parts);
      /* a system unit opens as one teardown: the side panel slides off FIRST (the case opens), then every inner part follows in order */
      const k = t.order.indexOf('case_panel'); if (k > 0) { t.order.splice(k, 1); t.order.unshift('case_panel'); } } return t; };
    const hasSims = () => (model.sims || []).length > 0;

    root.innerHTML = `
      <div class="l3d">
        <div class="l3d-crumbs" id="l3d-crumbs"></div>
        <div class="l3d-lib" id="l3d-lib" hidden></div>
        <div class="l3d-stage" id="l3d-stage" aria-label="${esc(model.title)}">
          <div class="l3d-tools">
            ${ib('l3d-td-out', 'explode', 'تفكيك: يفصل أجزاء المكوّن المحدد ويعرض داخله', { cls: 'tool', cap: 'تفكيك' })}
            ${ib('l3d-td-in', 'reset', 'إرجاع: يجمع كل الأجزاء ويعيد المكوّن إلى شكله الأصلي', { cls: 'tool', cap: 'إرجاع' })}
          </div>
          <button type="button" class="l3d-ib tool l3d-fsb" id="l3d-fs" aria-label="شاشة كاملة" title="شاشة كاملة" aria-pressed="false">${ic('expand', 18)}</button>
          <div class="l3d-tag" id="l3d-tag" hidden></div>
        </div>
        <div class="l3d-info" id="l3d-info" hidden></div>
        <div class="l3d-pp" id="l3d-pp" hidden></div>
        <div class="l3d-strip" id="l3d-strip"><div class="l3d-cap" id="l3d-cap" aria-live="polite"></div><div id="l3d-stripctl"></div><div class="l3d-banner" id="l3d-banner" hidden></div></div>
        <div class="l3d-actions" id="l3d-actions">${ib('l3d-explainbtn', 'book', 'التعريف والشرح', { cls: 'main wide', cap: 'التعريف والشرح' })}${opts.tutor ? ib('l3d-aibtn', 'ai', 'اسأل المساعد', { cls: 'main ai wide', cap: 'اسأل المساعد' }) : ''}</div>
        <div class="l3d-fsdock" id="l3d-fsdock" hidden>
          <div class="l3d-fsbtns" role="toolbar" aria-label="أدوات الشاشة الكاملة">${ib('l3d-fs-def', 'info', 'التعريف', { cls: 'fsi', sz: 21 })}${ib('l3d-fs-exp', 'book', 'الشرح', { cls: 'fsi', sz: 21 })}${ib('l3d-fs-hide', 'eye', 'إخفاء الجزء المحدد', { cls: 'fsi', sz: 21 })}${opts.tutor ? ib('l3d-fs-ai', 'ai', 'إظهار المساعد الذكي', { cls: 'fsi ai', sz: 21 }) : ''}</div>
        </div>
        <div class="l3d-comp" id="l3d-comp" hidden></div>
        <div class="l3d-explain" id="l3d-explain" hidden></div>
        <div id="l3d-tutor"></div>
        <div class="l3d-tabs" role="tablist" id="l3d-tabs">
          <button role="tab" data-mode="explore">${ic('hand', 16)}<span>استكشاف</span></button><button role="tab" data-mode="teardown">${ic('explode', 16)}<span>تفكيك</span></button>${hasSims() ? `<button role="tab" data-mode="simulate">${ic('sim', 16)}<span>محاكاة</span></button>` : ''}
        </div>
        <div id="l3d-modepanel"></div>
      </div>`;
    const $ = (s) => root.querySelector(s);
    const stage = $('#l3d-stage');
    const viewerOpts = { theme: opts.theme || {}, onFrame, onSelect: (id) => select(id), onReady: () => { if (state.selected) viewer.setSelected(state.selected); applyHidden(); } };
    let viewer = L.GLViewer ? new L.GLViewer(stage, null, viewerOpts) : null;
    if (!viewer || viewer.failed) { stage.innerHTML = '<p class="l3d-none" style="padding:16px">جهازك أو متصفحك لا يدعم WebGL المطلوب لعرض المجسّمات الواقعية. حدّث المتصفح أو جرّب جهازاً آخر.</p>'; viewer = viewer || { setSpec() {}, setSelected() {}, setOffset() {}, setHidden() {}, setActive() {}, setFlows() {}, resetCamera() {}, dispose() {}, setFreeRotate() {}, setSim() {}, setSpin() {}, cam: {}, failed: true }; }
    function loadSpec() { const sp = specOf(); if (sp) viewer.setSpec(sp); else stage.insertAdjacentHTML('beforeend', '<p class="l3d-none" style="padding:16px">لا يتوفر مجسّم لهذا المستوى.</p>'); }
    function applyHidden() { Object.keys(state.hidden).forEach((id) => state.hidden[id] && viewer.setHidden(id, true)); }

    /* ----- frame loop: teardown motion + simulation autoplay + flow autoplay ----- */
    function onFrame(dt) {
      let dirty = false; const t = td(), ch = t.update(dt);
      if (t.apart && !t._done) { t._done = true; emit({ type: 'teardown_done', level: levelId() }); }
      if (t.assembled && t._done && !t._re) { t._re = true; emit({ type: 'reassembled', level: levelId() }); }
      if (state.tdBack && t.assembled) setTimeout(finishBack, 0);
      if (ch.length) { ch.forEach((id) => viewer.setOffset(id, t.offsetOf(id))); viewer.cam.fit = 1 + 0.45 * (t.order.reduce((a, i) => a + t.p[i], 0) / Math.max(1, t.order.length)); dirty = true; syncTd(); }
      const s = state.sim;
      if (s && s.playing && !s.paused) { s.timer += dt * s.speed; if (s.timer >= 2.4) { s.timer = 0; if (s.i < s.steps.length - 1) simGo(s.i + 1); else { s.playing = false; renderModePanel(); } } }
      if (s) viewer.flowSpeed = s.speed;
      const q = state.ss; if (q) { if (q.running && !q.paused) { q.p = Math.min(1, q.p + dt * q.speed / SS_DUR); if (q.p >= 1) { if (q.auto) { q.hold += dt * q.speed; if (q.hold >= SS_HOLD) { if (q.i < q.steps.length - 1) ssGo(q.i + 1); else { q.running = false; q.auto = false; q.finished = true; ssChrome(); emit({ type: 'sim_done', sim: q.id, params: q.params }); } } } else { q.running = false; ssChrome(); } } }
        viewer.simP = q.p; viewer.flowSpeed = q.speed; dirty = true; }
      const f = state.flow; if (f.play && f.id) { f.t += dt; if (f.t >= 3.2) { f.t = 0; const fl = currentFlow(); if (fl && f.i < fl.steps.length - 1) flowGo(f.i + 1); else { f.play = false; renderFlowControls(); } } }
      return dirty;
    }
    /* ----- parts manager: every part of the current level can be shown/hidden and moved on its own (the case side panel is just one more part; «تفكيك» opens it first) ----- */
    const ppParts = () => (levelInfo().parts || []).filter((p) => !p.ghost);
    const hasPanel = () => ppParts().some((p) => p.id === 'case_panel');
    function renderParts() {
      const el = $('#l3d-pp'); if (!el) return; const ps = ppParts();
      if (ps.length < 2 || levelInfo().kind === 'schematic') { el.hidden = true; el.innerHTML = ''; return; }
      el.hidden = false;
      el.innerHTML = `<details class="l3d-ppd" ${state.ppOpen ? 'open' : ''}><summary>${ic('explode', 15)}<span>الأجزاء (${ps.length}) — إظهار وإخفاء وتحريك كل قطعة بمفردها</span></summary><ul>${ps.map((p) => `<li data-pp="${p.id}"><button type="button" class="l3d-ppeye" data-ppeye="${p.id}" aria-pressed="false" aria-label="إخفاء ${esc(p.ar)}">${ic('eye', 16)}</button><button type="button" class="l3d-ppname" data-ppsel="${p.id}">${esc(p.ar)}</button><input type="range" data-ppmove="${p.id}" min="0" max="100" value="0" aria-label="تحريك ${esc(p.ar)} بعيداً عن مكانه"></li>`).join('')}</ul></details>`;
      syncParts();
    }
    function syncParts() {
      const el = $('#l3d-pp'); if (!el || el.hidden) return; const t = td();
      el.querySelectorAll('[data-ppeye]').forEach((b) => { const h = !!state.hidden[b.dataset.ppeye]; b.setAttribute('aria-pressed', String(h)); b.innerHTML = ic(h ? 'eyeoff' : 'eye', 16); b.setAttribute('aria-label', (h ? 'إظهار ' : 'إخفاء ') + ((partInfo(b.dataset.ppeye) || {}).ar || '')); const li = b.closest('li'); if (li) li.classList.toggle('off', h); });
      el.querySelectorAll('[data-ppmove]').forEach((r) => { if (r === document.activeElement) return; const v = Math.round(100 * (t.p[r.dataset.ppmove] || 0)); if (+r.value !== v) r.value = v; });
      el.querySelectorAll('[data-ppsel]').forEach((b) => b.classList.toggle('sel', b.dataset.ppsel === state.selected));
    }
    function movePart(id, v) { const t = td(); t.setManual(id, v); viewer.setOffset(id, t.offsetOf(id)); viewer.dirty = true; }
    function syncTd() { syncParts(); const b = $('#l3d-td-out'); if (b) { const t = td(); b.setAttribute('aria-pressed', String(!t.assembled)); if (state.mode === 'teardown' && !(state._fl > Date.now())) setCap(); } }


    /* ----- lab component list: every component of this subject's lab, with a real rendered thumbnail; tapping opens its 3-D model ----- */
    const libItems = () => (opts.catalog || []).filter((i) => i.book_slug === model.book_slug);
    const thumbSrc = (it) => (opts.thumbUrl ? opts.thumbUrl(it) : 'thumbs/' + it.thumb + '.jpg');
    function renderLib() {
      const el = $('#l3d-lib'), items = libItems(); if (!el) return; if (items.length < 2) { el.hidden = true; el.innerHTML = ''; return; }
      const cur = levelId();
      el.hidden = !state.libOpen; if (!state.libOpen) { el.innerHTML = ''; return; }
      el.innerHTML = `<div class="l3d-libhead"><b>${ic('steps', 16)} مكوّنات المختبر</b><small>${items.length} قطعة — اختر قطعة لتفتح مجسّمها وتُغلق القائمة</small></div>
        <div class="l3d-libscroll" id="l3d-libscroll" role="list">${items.map((it) => `<button class="l3d-card ${it.model === model.id && it.level === cur ? 'on' : ''}" role="listitem" data-lib="${esc(it.id)}" aria-label="${esc(it.ar)}"><span class="l3d-thumb"><img loading="lazy" decoding="async" alt="" src="${esc(thumbSrc(it))}"></span><b>${esc(it.ar)}</b><small>${esc(it.desc)}</small></button>`).join('')}</div>`;
      const on = el.querySelector('.l3d-card.on'), sc = $('#l3d-libscroll'); if (on && sc) sc.scrollLeft = Math.max(0, on.offsetLeft - sc.clientWidth / 2 + on.clientWidth / 2 - (sc.dir === 'rtl' || getComputedStyle(sc).direction === 'rtl' ? 0 : 0));
    }
    function pickLib(id) {
      const it = libItems().find((x) => x.id === id); if (!it) return;
      state.libOpen = false; renderLib(); renderCrumbs();
      if (it.model === model.id) { goToLevel(it.level); stage.scrollIntoView && stage.scrollIntoView({ block: 'start', behavior: 'smooth' }); emit({ type: 'lib_pick', item: it.id }); }
      else if (opts.onPickItem) { opts.onPickItem(it); emit({ type: 'lib_pick', item: it.id }); }
    }
    function toggleLib(force) { state.libOpen = force == null ? !state.libOpen : !!force; renderLib(); renderCrumbs(); if (state.libOpen) { const el = $('#l3d-lib'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } emit({ type: 'lib_toggle', open: state.libOpen }); }

    /* ----- levels ----- */
    function renderCrumbs() {
      $('#l3d-crumbs').innerHTML = state.path.map((id, i) => `<button class="l3d-crumb ${i === state.path.length - 1 ? 'cur' : ''}" data-depth="${i}" ${i === state.path.length - 1 ? 'aria-current="true"' : ''}>${esc(model.levels[id].title)}</button>`).join('<span class="l3d-sep">‹</span>') +
        (libItems().length > 1 ? `<button class="l3d-menu ${state.libOpen ? 'open' : ''}" id="l3d-libbtn" aria-expanded="${!!state.libOpen}" aria-controls="l3d-lib">${ic('list', 16)}<span>المكوّنات</span><i class="l3d-caret" aria-hidden="true"></i></button>` : '') + (state.path.length > 1 ? '<button class="l3d-back" id="l3d-back" aria-label="رجوع إلى المستوى السابق">‹ رجوع</button>' : '');
      const lv = levelInfo(); const sch = lv.kind === 'schematic'; const bn = $('#l3d-banner');
      bn.innerHTML = (sch ? '<b>نموذج تعليمي مفصّل</b> — مجسّم يُظهر المكوّن بأجزائه الداخلية كما يشرحه الكتاب. الشكل توضيحي وليس صورة لشريحة تجارية بعينها.' : '<b>نموذج ثلاثي الأبعاد</b> بأجزاء منفصلة قابلة للتفكيك واللمس. الألوان والعلامات المطبوعة توضيحية.') + (lv.note ? ' ' + esc(lv.note) : '');
      bn.classList.toggle('sch', sch); if (sch) bn.hidden = false; else bn.hidden = true; /* schematic levels always say so; the realistic-model note is on demand (ⓘ) */
      const inf = $('#l3d-info'); if (inf) inf.setAttribute('aria-pressed', String(!bn.hidden));
    }
    function enterLevel(path) {
      state.path = path; state.selected = null; state.hidden = {}; state.flow = { id: null, i: 0, play: false, t: 0 };
      if (state.sim && state.sim.level !== levelId()) stopSim();
      ssStop();
      loadSpec(); viewer.setFlows([]); viewer.setActive([]); closeExplain(); renderAll(); showComp(null);
      if (opts.onLevel) opts.onLevel(levelId()); emit({ type: 'level', level: levelId(), depth: state.path.length });
    }
    function openLevel(partId) { const p = partInfo(partId); if (p && p.child && model.levels[p.child]) { enterLevel(state.path.concat(p.child)); return true; } return false; }
    function back() { if (state.path.length > 1) enterLevel(state.path.slice(0, -1)); }
    function goToLevel(id) { const chain = []; let cur = id; while (cur) { chain.unshift(cur); cur = model.levels[cur].parent; } enterLevel(chain); }

    /* ----- selection: tapped mesh -> component id ----- */
    function select(id) { setTimeout(syncParts, 0);
      if (id && !partInfo(id)) id = null; /* ids that are not teaching parts (e.g. decorative nodes) are ignored */
      if (id === state.selected && id) { return; }
      state.selected = id; viewer.setSelected(id); state.flow = { id: null, i: 0, play: false, t: 0 }; viewer.setActive([]); viewer.setFlows([]);
      state.fsDef = false; closeExplain(); showComp(id); syncFs(); if (opts.onSelect) opts.onSelect(id); if (id) emit({ type: 'inspect', level: levelId(), part: id });
    }
    const tag = () => $('#l3d-tag');

    /* ----- working flow ----- */
    function flowFor(partId) {
      const p = partInfo(partId); if (!p) return null;
      if (p.flow && flows[p.flow]) return { id: p.flow, title: flows[p.flow].title, steps: flows[p.flow].steps, kind: 'flow' };
      const sd = (model.sims || []).find((s) => s.level === levelId());
      if (sd && L.Sims) { try { const params = sd.id === 'alu' ? { op: 'add', a: 4, b: 3 } : {}; const b = L.Sims.build(sd.id, params); if (b.steps.some((s) => (s.active || []).includes(partId))) return { id: 'sim:' + sd.id, title: sd.title, steps: b.steps.map((s) => ({ label: s.label, claims: s.claims || [], active: s.active || [], flow: (s.flows || []).map((f) => [f.from, f.to]), regs: s.regs })), kind: 'sim', caveat: b.caveat }; } catch (_) {} }
      return null;
    }
    const currentFlow = () => (state.selected ? flowFor(state.selected) : null);
    function flowGo(i) {
      const fl = currentFlow(); if (!fl) return; i = Math.max(0, Math.min(fl.steps.length - 1, i)); state.flow.i = i; state.flow.id = fl.id; const st = fl.steps[i];
      viewer.setActive(st.active || []); viewer.setFlows((st.flow || []).map((p) => ({ from: p[0], to: p[1] })));
      renderFlowBody(); emit({ type: 'flow_step', part: state.selected, flow: fl.id, step: i + 1, of: fl.steps.length });
    }
    function renderFlowControls() { const b = $('#l3d-fplay'); if (b) { b.innerHTML = ic(state.flow.play ? 'pause' : 'play'); b.setAttribute('aria-label', state.flow.play ? 'إيقاف التشغيل' : 'تشغيل سير العمل'); b.title = b.getAttribute('aria-label'); } }
    function renderFlowBody() {
      const fl = currentFlow(), box = $('#l3d-flow'); if (!box) return;
      const fb = box.closest('.l3d-flowbox'); if (fb) fb.hidden = !fl; /* no flow for this part -> nothing is shown (no filler text) */
      if (!fl) { box.innerHTML = ''; return; }
      const sel = state.selected, i = state.flow.i, st = fl.steps[i];
      const chain = fl.steps.map((s, k) => `<button class="l3d-node ${k === i ? 'cur' : ''} ${(s.active || []).includes(sel) ? 'mine' : ''} ${k < i ? 'done' : ''}" data-fstep="${k}"><i>${k + 1}</i><span>${esc(s.label)}</span></button>${k < fl.steps.length - 1 ? '<span class="l3d-arrow" aria-hidden="true"></span>' : ''}`).join('');
      const regs = st.regs ? '<table class="l3d-regs">' + Object.keys(st.regs).map((k) => `<tr><th>${esc(k)}</th><td dir="ltr">${esc(st.regs[k])}</td></tr>`).join('') + '</table>' : '';
      const detail = (st.claims || []).map((c) => (claims[c] ? claimHtml(claims[c]) : '')).join('') + regs;
      box.innerHTML = `<div class="l3d-flowhead"><b>${esc(fl.title)}</b><span class="l3d-step">${i + 1} / ${fl.steps.length}</span>
          <span class="l3d-flowctl">${ib('l3d-fprev', 'prev', 'الخطوة السابقة', { cls: 'sm' })}${ib('l3d-fplay', state.flow.play ? 'pause' : 'play', state.flow.play ? 'إيقاف التشغيل' : 'تشغيل سير العمل', { cls: 'sm main' })}${ib('l3d-fnext', 'next', 'الخطوة التالية', { cls: 'sm' })}</span></div>
        <div class="l3d-chain" id="l3d-chain">${chain}</div>
        ${detail ? `<details class="l3d-det"><summary>${esc(st.label)}</summary>${detail}</details>` : ''}
        ${fl.caveat ? `<details class="l3d-det warn"><summary>ملاحظة</summary><div class="l3d-warn">${esc(fl.caveat)}</div></details>` : ''}`;
      const cur = box.querySelector('.l3d-node.cur'); if (cur && cur.scrollIntoView) { const ch = $('#l3d-chain'); if (ch) ch.scrollLeft = Math.max(0, cur.offsetLeft - ch.clientWidth / 2 + cur.clientWidth / 2); }
    }

    /* ----- component panel ----- */
    /* compact information card directly BELOW the lab box (outside it, never over the model): the selected part's definition and function.
       «المزيد» expands it in place (scrollable). Nothing scrolls the page. */
    function showInfo(id, open) {
      const el = $('#l3d-info'); if (!el) return; if (!id) { el.hidden = true; el.innerHTML = ''; el.classList.remove('open'); return; }
      if (state.fs && !state.fsDef) { el.hidden = true; el.innerHTML = ''; return; } /* full screen: the definition appears only when «التعريف» is pressed */
      const p = partInfo(id), t = p.tech || {}; if (!t.what && !t.fn) { el.hidden = true; return; }
      const row = (k, v) => (v ? `<p><b>${k}</b> ${esc(v)}</p>` : '');
      el.hidden = false; el.classList.toggle('open', !!open);
      el.innerHTML = `<div class="l3d-ih"><span class="l3d-ik">${esc(p.ar)}</span><button type="button" class="l3d-imore" id="l3d-imore" aria-expanded="${!!open}">${open ? 'أقل' : 'المزيد'}</button><button type="button" class="l3d-iclose" id="l3d-iclose" aria-label="إخفاء المعلومات">×</button></div>
        <div class="l3d-ib2">${row('التعريف:', t.what)}${row('الوظيفة:', t.fn)}${open ? row('التركيب:', t.struct) + row('طريقة العمل:', t.how) + row('الأهمية:', t.why) : ''}</div>`;
      $('#l3d-imore').onclick = (ev) => { ev.stopPropagation(); showInfo(id, !open); };
      $('#l3d-iclose').onclick = (ev) => { ev.stopPropagation(); el.hidden = true; if (state.fs) { state.fsDef = false; syncFs(); } };
    }
    function showComp(id) {
      const el = $('#l3d-comp'), tg = tag();
      if (!id) { el.hidden = true; el.innerHTML = ''; tg.hidden = true; showInfo(null); setCap(); if (chat) chat.refreshCtx(); return; }
      const p = partInfo(id); tg.hidden = false; tg.textContent = p.ar; showInfo(id); setCap(); if (chat) chat.refreshCtx();
      const chain = state.path.map((i) => model.levels[i].title);
      const snap = viewer.snapshot ? viewer.snapshot() : null; const pt = viewer.project ? viewer.project(id) : null;
      let marker = ''; if (snap && pt && viewer.canvas) { const r = viewer.canvas.getBoundingClientRect(); const fx = (pt.x - r.left) / r.width * 100, fy = (pt.y - r.top) / r.height * 100; if (fx >= 0 && fx <= 100 && fy >= 0 && fy <= 100) marker = `<i class="l3d-mark" style="left:${fx.toFixed(1)}%;top:${fy.toFixed(1)}%"></i>`; }
      const fl = flowFor(id), isHidden = !!state.hidden[id], lm = levelInfo().more;
      el.hidden = false;
      el.innerHTML = `<div class="l3d-comphead"><div><h3>${esc(p.ar)}</h3><small dir="ltr">${esc(p.en)}</small></div>
          <div class="l3d-ibs">${p.child ? ib('l3d-drill', 'into', 'ادخل إلى داخله: ' + model.levels[p.child].title) : ''}${ib('l3d-hide', isHidden ? 'eyeoff' : 'eye', isHidden ? 'إظهار الجزء' : 'إخفاء الجزء لرؤية ما تحته', { pressed: String(isHidden) })}${ib('l3d-close', 'close', 'إغلاق')}</div></div>
        <div class="l3d-where"><div class="l3d-loc" style="aspect-ratio:${viewer.snapAspect || 1.33}">${snap ? `<img alt="موقع ${esc(p.ar)} في الجهاز" src="${snap}">${marker}` : ''}</div>
          <div class="l3d-path">${chain.map((c, k) => `<span>${esc(c)}</span>`).join('<em>›</em>')}<em>›</em><b>${esc(p.ar)}</b></div></div>
        <div class="l3d-flowbox" ${fl ? '' : 'hidden'}><div id="l3d-flow"></div></div>
        ${lm && lm.model !== model.id ? `<div class="l3d-note"><button class="l3d-link" id="l3d-more">افتح «${esc(lm.title)}» للتوسع</button></div>` : ''}`;
      if (fl) { flowGo(0); } else renderFlowBody();
      $('#l3d-close').onclick = () => select(null);
      const d = $('#l3d-drill'); if (d) d.onclick = () => openLevel(state.selected);
      $('#l3d-hide').onclick = () => { state.hidden[id] = !state.hidden[id]; viewer.setHidden(id, state.hidden[id]); syncParts(); const b = $('#l3d-hide'), h = state.hidden[id]; b.innerHTML = ic(h ? 'eyeoff' : 'eye'); b.setAttribute('aria-pressed', String(h)); b.title = b.ariaLabel = h ? 'إظهار الجزء' : 'إخفاء الجزء لرؤية ما تحته'; b.setAttribute('aria-label', b.title); };
      const m = $('#l3d-more'); if (m) m.onclick = () => { if (opts.onOpenModel) opts.onOpenModel(lm.model); else emit({ type: 'open_model', target: lm.model }); };
      el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
      /* no automatic page scrolling: the student stays inside the lab box (the compact info card below the model name shows the part's information in place) */
    }

    /* ----- detailed explanation ("التعريف والشرح") ----- */
    /* each section = general technical text (always present) + the book's own sentences for that point (only when the book says something, with page numbers) */
    function secHtml(title, text, ids, extra) {
      const bk = (ids || []).filter((i) => claims[i]).map((i) => claimHtml(claims[i])).join('');
      return `<section class="l3d-sec"><h4>${title}</h4>${text ? `<p class="l3d-tech">${esc(text)}</p>` : ''}${extra || ''}${bk ? `<div class="l3d-bk"><span class="l3d-k">${ic('book', 14)} من الكتاب</span>${bk}</div>` : ''}</section>`;
    }
    function openExplain() {
      const id = state.selected; if (!id) { openExplainLevel(); return; } const p = partInfo(id), el = $('#l3d-explain'); state.explain = true; const t = p.tech || {};
      const kids = p.child ? model.levels[p.child].parts.map((k) => k.ar) : [];
      const snap = viewer.snapshot ? viewer.snapshot() : null; const fl = flowFor(id);
      const kidsHtml = kids.length ? `<p>أجزاؤه في المجسّم: ${kids.map((k) => `<span class="l3d-chip">${esc(k)}</span>`).join(' ')}</p><p class="l3d-note">ادخل إلى القطعة (زر الدخول) لتلمس كل جزء وتقرأ شرحه.</p>` : '';
      el.hidden = false;
      el.innerHTML = `<div class="l3d-comphead"><div><span class="l3d-k">${ic('info', 15)} شرح تقني</span><h3>${esc(p.ar)} <small dir="ltr">${esc(p.en)}</small></h3></div><div class="l3d-ibs">${ib('l3d-x2ai', 'ai', 'اسأل المساعد عن هذا المكوّن', { cls: 'ai' })}${ib('l3d-xclose', 'close', 'إغلاق الشرح')}</div></div>
        ${snap ? `<figure class="l3d-fig"><img alt="${esc(p.ar)}" src="${snap}"><figcaption>${esc(p.ar)} — مظلّلة ضمن «${esc(levelInfo().title)}»</figcaption></figure>` : ''}
        ${secHtml('ما هو؟', t.what, p.fn.slice(0, 1))}
        ${secHtml('وظيفته', t.fn, p.fn.slice(1))}
        <details class="l3d-moredet" id="l3d-moredet"><summary>المزيد: التركيب، طريقة العمل، العلاقات، الأهمية</summary>
        ${secHtml('ممّ يتكوّن؟', t.struct, p.struct || [], kidsHtml)}
        ${secHtml('كيف يعمل؟', t.how, p.how)}
        ${fl ? `<section class="l3d-sec"><h4>مخطط عمله</h4><div class="l3d-chain static">${fl.steps.map((s, k) => `<span class="l3d-node ${(s.active || []).includes(id) ? 'mine' : ''}"><i>${k + 1}</i><span>${esc(s.label)}</span></span>${k < fl.steps.length - 1 ? '<span class="l3d-arrow" aria-hidden="true"></span>' : ''}`).join('')}</div></section>` : ''}
        ${secHtml('علاقته بالمكوّنات الأخرى', t.rel, p.rel)}
        ${secHtml('أهميته', t.why, [])}
        </details>
        <p class="l3d-note">الشرح العام معرفة تقنية عامة؛ أما الجمل المعنونة «من الكتاب» فهي من الكتاب المدرسي مع رقم الصفحة.</p>`;
      $('#l3d-xclose').onclick = closeExplain; $('#l3d-x2ai').onclick = () => openTutor(true);
      emit({ type: 'explain', part: id });
    }
    /* nothing selected: explain the device / level itself and let the student pick a part from the list */
    function openExplainLevel() {
      const el = $('#l3d-explain'), lv = levelInfo(); state.explain = true; el.hidden = false;
      el.innerHTML = `<div class="l3d-comphead"><div><span class="l3d-k">${ic('info', 15)} تعريف عام</span><h3>${esc(lv.title)}</h3></div><div class="l3d-ibs">${ib('l3d-xclose', 'close', 'إغلاق الشرح')}</div></div>
        <p class="l3d-tech">${esc(lv.kind === 'schematic' ? 'هذا نموذج تعليمي مفصّل يمثّل ما يشرحه الكتاب. اختر أحد أجزائه (أو المسه في المجسّم) لتقرأ ما هو وظيفته؛ تبقى معلوماته داخل مربع المختبر ويمكنك تدويره أثناء القراءة.' : 'هذا مجسّم ثلاثي الأبعاد بأجزاء منفصلة. اختر أحد الأجزاء أدناه (أو المسه في المجسّم) لتقرأ تعريفه ووظيفته وكيف يعمل.')}</p>
        <div class="l3d-chips">${lv.parts.map((q) => `<button type="button" class="l3d-chip btn" data-pickpart="${esc(q.id)}">${esc(q.ar)}</button>`).join('')}</div>`;
      $('#l3d-xclose').onclick = closeExplain; emit({ type: 'explain', part: null });
    }
    function closeExplain() { state.explain = false; const el = $('#l3d-explain'); if (el) { el.hidden = true; el.innerHTML = ''; } if (typeof syncFs === 'function') syncFs(); }

    /* ----- modes ----- */
    function setMode(m) {
      if (!['explore', 'teardown', 'simulate'].includes(m) || (m === 'simulate' && !hasSims())) return; state.mode = m;
      if (m !== 'simulate') { if (!state.selected) { viewer.setFlows([]); viewer.setActive([]); } if (state.sim) state.sim.playing = false; }
      if (m !== 'simulate') ssStop();
      setCap();
      root.querySelectorAll('#l3d-tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === m)));
      renderModePanel();
    }
    function renderModePanel() {
      const el = $('#l3d-modepanel');
      if (state.mode === 'explore') { el.innerHTML = ''; return; }
      if (state.mode === 'teardown') {
        const t = td();
        el.innerHTML = `<div class="l3d-bar tools">${ib('l3d-out', 'explode', 'فكّك الأجزاء', { cap: 'تفكيك', cls: 'main' })}${ib('l3d-in', 'reset', 'أعد التجميع', { cap: 'تجميع' })}${ib('l3d-pause', t.paused ? 'play' : 'pause', t.paused ? 'استكمال' : 'إيقاف مؤقت', { cap: t.paused ? 'استكمال' : 'إيقاف' })}${ib('l3d-stepout', 'stepout', 'خطوة تفكيك')}${ib('l3d-stepin', 'stepin', 'خطوة تجميع')}</div>
          <label class="l3d-row" title="فتح الأجزاء تدريجياً">${ic('explode', 16)}<input type="range" id="l3d-expl" min="0" max="100" value="${Math.round(100 * t.order.reduce((a, i) => a + t.p[i], 0) / Math.max(1, t.order.length))}" aria-label="فتح الأجزاء تدريجياً"></label>
          <label class="l3d-row" title="سرعة الحركة">${ic('play', 16)}<input type="range" id="l3d-speed" min="0.2" max="3" step="0.1" value="${t.speed}" aria-label="سرعة الحركة"><output id="l3d-speedv">${t.speed.toFixed(1)}×</output></label>`;
        $('#l3d-out').onclick = () => t.disassemble(); $('#l3d-in').onclick = () => t.reassemble();
        $('#l3d-pause').onclick = () => { t.paused ? t.resume() : t.pause(); renderModePanel(); };
        $('#l3d-stepout').onclick = () => t.stepOut(); $('#l3d-stepin').onclick = () => t.stepIn();
        $('#l3d-expl').oninput = (e) => { const v = e.target.value / 100; t.order.forEach((id, k) => { const n = t.order.length, a = Math.min(1, Math.max(0, v * (n + 1) - k)); t.setManual(id, a); viewer.setOffset(id, t.offsetOf(id)); }); viewer.cam.fit = 1 + 0.45 * v; };
        $('#l3d-speed').oninput = (e) => { t.setSpeed(+e.target.value); $('#l3d-speedv').textContent = t.speed.toFixed(1) + '×'; };
        return;
      }
      renderSimPanel();
    }
    /* ----- simulation ----- */
    const simsHere = () => (model.sims || []).filter((s) => s.level === levelId());
    function renderSimPanel() {
      const el = $('#l3d-modepanel'), list = model.sims || [];
      if (!list.length) { el.innerHTML = '<p class="l3d-none">لا توجد محاكاة لهذا النموذج بعد.</p>'; return; }
      const here = simsHere();
      if (!here.length) {
        el.innerHTML = list.map((s) => `<button class="l3d-pillbtn" data-gosim="${s.id}">${ic('sim', 16)}<span>${esc(s.title)}</span><small>${esc(model.levels[s.level].title)}</small></button>`).join(' ');
        return;
      }
      if (here.some(isScene)) { renderSceneSimPanel(here); return; }
      ssStop(); // the old step simulations (CPU) keep their own panel
      const sd = here[0], S = state.sim && state.sim.id === sd.id ? state.sim : null;
      let h = `<h4 class="l3d-simt">${esc(sd.title)}</h4>`;
      if (sd.id === 'alu') {
        const p = state.aluParams || (state.aluParams = { op: 'add', a: 4, b: 3 });
        h += `<div class="l3d-row"><label>العملية <select id="l3d-aluop">${L.Sims.ALU_OPS.map((o) => `<option value="${o.id}" ${o.id === p.op ? 'selected' : ''}>${o.ar}</option>`).join('')}</select></label>
          <label>A <input type="number" id="l3d-alua" min="0" max="255" value="${p.a}" style="width:5em"></label>
          <label>B <input type="number" id="l3d-alub" min="0" max="255" value="${p.b}" style="width:5em" ${L.Sims.ALU_OPS.find((o) => o.id === p.op).bin ? '' : 'disabled'}></label></div>`;
      }
      h += `<div class="l3d-bar tools">${ib('l3d-simplay', S && S.playing && !S.paused ? 'pause' : 'play', S && S.playing ? (S.paused ? 'استكمال' : 'إيقاف مؤقت') : 'تشغيل', { cls: 'main', cap: S && S.playing ? (S.paused ? 'استكمال' : 'إيقاف') : 'تشغيل' })}${ib('l3d-simstep', 'next', 'خطوة واحدة', { cap: 'خطوة' })}${ib('l3d-simreset', 'reset', 'إعادة', { cap: 'إعادة' })}</div>
        <label class="l3d-row" title="سرعة المحاكاة">${ic('play', 16)} <input type="range" id="l3d-simspeed" min="0.25" max="3" step="0.25" value="${S ? S.speed : 1}" aria-label="سرعة المحاكاة"><output id="l3d-simspeedv">${(S ? S.speed : 1).toFixed(2)}×</output></label>
        <div id="l3d-simview">${S ? simView(S) : '<p class="l3d-note">اضغط «تشغيل» أو «خطوة» لبدء المحاكاة.</p>'}</div>`;
      el.innerHTML = h;
      const readAlu = () => { const p = state.aluParams; p.op = $('#l3d-aluop').value; p.a = Math.max(0, Math.min(255, +$('#l3d-alua').value | 0)); p.b = Math.max(0, Math.min(255, +$('#l3d-alub').value | 0)); return p; };
      if (sd.id === 'alu') { // parameter edits must not rebuild the panel (that would drop focus and half-typed values)
        ['#l3d-aluop', '#l3d-alua', '#l3d-alub'].forEach((q) => $(q).addEventListener('change', () => {
          const p = readAlu(); stopSim(); $('#l3d-alub').disabled = !L.Sims.ALU_OPS.find((o) => o.id === p.op).bin;
          $('#l3d-simview').innerHTML = '<p class="l3d-note">تغيّرت المدخلات. اضغط «تشغيل» أو «خطوة» لبدء المحاكاة من جديد.</p>'; $('#l3d-simplay').querySelector('span').textContent = 'تشغيل';
        }));
      }
      const live = () => (state.sim && state.sim.id === sd.id ? state.sim : null); // read at click time, never a stale closure
      $('#l3d-simplay').onclick = () => { const c = live(); if (!c || !c.playing) simStart(sd.id, true); else { c.paused = !c.paused; renderSimPanel(); } };
      $('#l3d-simstep').onclick = () => { const c = live(); if (!c) simStart(sd.id, false); else if (c.i < c.steps.length - 1) { c.playing = false; simGo(c.i + 1); } };
      $('#l3d-simreset').onclick = () => { stopSim(); renderSimPanel(); };
      $('#l3d-simspeed').oninput = (e) => { if (state.sim) state.sim.speed = +e.target.value; $('#l3d-simspeedv').textContent = (+e.target.value).toFixed(2) + '×'; };
    }
    function simStart(id, play) {
      const params = id === 'alu' ? Object.assign({}, state.aluParams || { op: 'add', a: 4, b: 3 }) : {};
      const b = L.Sims.build(id, params);
      state.sim = { id, level: levelId(), params, intro: b.intro, caveat: b.caveat, steps: b.steps, i: -1, playing: play, paused: false, timer: 0, speed: (state.sim && state.sim.speed) || 1 };
      simGo(0); return state.sim;
    }
    function simGo(i) {
      const S = state.sim; S.i = i; const st = S.steps[i];
      viewer.setActive(st.active); viewer.setFlows(st.flows); setCap();
      if (state.mode === 'simulate') renderSimPanel(); if (opts.onSim) opts.onSim(simContext());
      emit({ type: 'sim_step', sim: S.id, step: i + 1, of: S.steps.length, params: S.params }); if (i === S.steps.length - 1) emit({ type: 'sim_done', sim: S.id, params: S.params, result: S.steps[i].regs });
    }
    function stopSim() { state.sim = null; viewer.setFlows([]); viewer.setActive([]); setCap(); }
    function simView(S) {
      const st = S.steps[S.i], regs = Object.keys(st.regs || {}).map((k) => `<tr><th>${esc(k)}</th><td dir="ltr">${esc(st.regs[k])}</td></tr>`).join('');
      return `<details class="l3d-det"><summary>عن هذه المحاكاة</summary><p class="l3d-note">${esc(S.intro)}</p><div class="l3d-warn">${esc(S.caveat)}</div></details>
        <h4>الخطوة ${S.i + 1} من ${S.steps.length}: ${esc(st.label)}</h4>${st.claims.map((c) => (claims[c] ? claimHtml(claims[c]) : '')).join('')}
        <table class="l3d-regs">${regs}</table>`;
    }
    function simContext() { const Q = state.ss; if (Q) { const st = Q.steps[Q.i]; return { id: Q.id, params: Q.params, step: Q.i + 1, of: Q.steps.length, label: st.label, registers: st.regs, playing: Q.running && Q.auto && !Q.paused }; } const S = state.sim; if (!S) return null; const st = S.steps[S.i]; return { id: S.id, params: S.params, step: S.i + 1, of: S.steps.length, label: st.label, registers: st.regs, playing: !!S.playing && !S.paused }; }



    /* ----- in-scene simulations (Learn3D.SceneSims): packets, paths, labels and spinning parts are drawn INSIDE the 3-D stage ----- */
    const SS_DUR = 3.4, SS_HOLD = 0.9, SPEEDS = [0.5, 1, 1.5, 2];
    const isScene = (sd) => !!(sd && sd.scene && L.SceneSims && L.SceneSims.DEFS[sd.id]);
    function ssStart(id, params, auto) {
      const b = L.SceneSims.build(id, params || (state.ssParams && state.ssParams[id]) || {});
      state.ss = { id, level: levelId(), params: b.params, title: b.title, intro: b.intro, caveat: b.caveat, steps: b.steps, i: 0, p: 0, running: true, auto: auto !== false, paused: false, hold: 0, finished: false, speed: (state.ss && state.ss.speed) || 1 };
      ssGo(0, true); ssOverlay(); ssChrome(); return state.ss;
    }
    function ssGo(i, first) {
      const q = state.ss; if (!q) return; q.i = Math.max(0, Math.min(q.steps.length - 1, i)); q.hold = 0; q.finished = false; const st = q.steps[q.i];
      q.p = q.paused ? 1 : 0; q.running = !q.paused || q.auto; if (q.paused) q.running = false;
      state.selected && select(null); viewer.setFlows([]); viewer.setActive(st.active || []);
      viewer.setSim({ routes: st.routes, marks: st.marks, cells: st.cells, spin: st.spin }); viewer.simP = q.p; viewer.setSpin(!!st.spin);
      ssChrome(); if (opts.onSim) opts.onSim(simContext());
      emit({ type: 'sim_step', sim: q.id, step: q.i + 1, of: q.steps.length, params: q.params }); if (q.i === q.steps.length - 1 && !first) { /* sim_done fires when the last stage finishes */ }
    }
    function ssStop() { if (!state.ss && !$('#l3d-ssbar')) return; state.ss = null; viewer.setSim && viewer.setSim(null); viewer.setSpin && viewer.setSpin(false); viewer.setActive && viewer.setActive([]); const b = $('#l3d-ssbar'); if (b) b.remove();  setCap(); }
    function ssOverlay() {
      let b = $('#l3d-ssbar'); if (b) return;
      b = document.createElement('div'); b.id = 'l3d-ssbar'; b.className = 'l3d-ssbar';
      b.innerHTML = `<div class="l3d-ssctl">${ib('l3d-ssprev', 'prev', 'المرحلة السابقة', { cls: 'sm' })}${ib('l3d-ssplay', 'play', 'تشغيل', { cls: 'sm main' })}${ib('l3d-ssnext', 'next', 'المرحلة التالية', { cls: 'sm' })}${ib('l3d-ssrestart', 'reset', 'إعادة من البداية', { cls: 'sm' })}<button class="l3d-ssspd" id="l3d-ssspd" aria-label="سرعة المحاكاة" title="سرعة المحاكاة"></button><span class="l3d-sscount" id="l3d-sscount"></span></div>`;
      ($('#l3d-stripctl') || stage).appendChild(b);
      const hit = (f) => (e) => { e.stopPropagation(); f(); }; /* controls must not start a camera drag */
      [['#l3d-ssprev', () => ssStep(-1)], ['#l3d-ssnext', () => ssStep(1)], ['#l3d-ssplay', ssToggle], ['#l3d-ssrestart', ssRestart], ['#l3d-ssspd', ssSpeed]].forEach(([q, f]) => { const el = $(q); el.addEventListener('click', hit(f)); el.addEventListener('pointerdown', (e) => e.stopPropagation()); });
    }
    function ssToggle() {
      const q = state.ss; if (!q) { const sd = simsHere().find(isScene); if (sd) ssStart(sd.id, null, true); return; }
      if (q.finished) { ssRestart(); return; }
      if (q.paused) { q.paused = false; if (q.p >= 1 && q.auto) { q.running = true; } else q.running = q.p < 1; }
      else if (q.running && q.auto) { q.paused = true; }
      else { q.auto = true; q.paused = false; q.running = true; if (q.p >= 1) { q.hold = SS_HOLD; } }
      ssChrome();
    }
    function ssStep(d) { const q = state.ss; if (!q) { const sd = simsHere().find(isScene); if (!sd) return; ssStart(sd.id, null, false); if (d > 0) return; return; } q.auto = q.auto && !q.paused ? q.auto : false; ssGo(q.i + d); }
    function ssRestart() { const q = state.ss; if (!q) { const sd = simsHere().find(isScene); if (sd) ssStart(sd.id, null, true); return; } q.paused = false; q.auto = true; q.running = true; q.finished = false; ssGo(0); }
    function ssSpeed() { const q = state.ss || { speed: 1 }; const k = (SPEEDS.indexOf(q.speed) + 1) % SPEEDS.length; q.speed = SPEEDS[k]; if (!state.ss) state.ssSpeedPre = q.speed; ssChrome(); const r = $('#l3d-ssrange'); if (r) r.value = q.speed; }
    function ssChrome() { /* refresh everything that depends on the running state */
      const q = state.ss; const play = $('#l3d-ssplay'), cap = $('#l3d-cap'), cnt = $('#l3d-sscount'), spd = $('#l3d-ssspd'); if (!q) return;
      const playing = q.running && q.auto && !q.paused; if (play) { play.innerHTML = ic(playing ? 'pause' : 'play'); const t = playing ? 'إيقاف مؤقت' : q.paused ? 'استكمال' : q.finished ? 'إعادة التشغيل' : 'تشغيل'; play.setAttribute('aria-label', t); play.title = t; }
      const st = q.steps[q.i]; if (cap) { clearTimeout(state._ct); cap.textContent = st.text; } if (cnt) cnt.textContent = (q.i + 1) + ' / ' + q.steps.length; if (spd) spd.textContent = q.speed + '×';
      const pv = $('#l3d-ssprev'), nx = $('#l3d-ssnext'); if (pv) pv.disabled = q.i === 0; if (nx) nx.disabled = q.i >= q.steps.length - 1;
      const chain = $('#l3d-sschain'); if (chain) { chain.querySelectorAll('.l3d-node').forEach((n, k) => { n.classList.toggle('cur', k === q.i); n.classList.toggle('done', k < q.i); }); const c = chain.querySelector('.cur'); if (c) chain.scrollLeft = Math.max(0, c.offsetLeft - chain.clientWidth / 2 + c.clientWidth / 2); }
      const v = $('#l3d-ssview'); if (v) v.innerHTML = `<h4 class="l3d-simt">المرحلة ${q.i + 1}: ${esc(st.label)}</h4><p class="l3d-ssmore">${esc(st.more || '')}</p>${st.regs ? '<table class="l3d-regs">' + Object.keys(st.regs).map((k) => `<tr><th>${esc(k)}</th><td dir="ltr">${esc(st.regs[k])}</td></tr>`).join('') + '</table>' : ''}`;
    }
    function renderSceneSimPanel(here) {
      const el = $('#l3d-modepanel'), sd = here.find((x) => x.id === state.ssSel && isScene(x)) || here.find(isScene), D = L.SceneSims.DEFS[sd.id], q = state.ss && state.ss.id === sd.id ? state.ss : null;
      state.ssSel = sd.id; const prm = (state.ssParams = state.ssParams || {}); prm[sd.id] = Object.assign(L.SceneSims.defaults(sd.id), prm[sd.id] || {});
      const others = (model.sims || []).filter((x) => x.level !== levelId() && isScene(x));
      el.innerHTML = `<div class="l3d-ssnote">${ic('sim', 15)}<span>المحاكاة تجري داخل المجسّم نفسه: تابع الحزم والمسارات في المنطقة أعلاه.</span></div>
        ${here.filter(isScene).length > 1 ? `<div class="l3d-sspick">${here.filter(isScene).map((x) => `<button class="l3d-pillbtn ${x.id === sd.id ? 'sel' : ''}" data-sspick="${esc(x.id)}">${ic('sim', 15)}<span>${esc(x.title)}</span></button>`).join('')}</div>` : `<h4 class="l3d-simt">${esc(sd.title)}</h4>`}
        ${D.params.length ? `<div class="l3d-row">${D.params.map((pp) => `<label>${esc(pp.ar)} <input type="number" data-ssp="${pp.id}" min="${pp.min}" max="${pp.max}" value="${prm[sd.id][pp.id]}" style="width:5em"></label>`).join('')}</div>` : ''}
        <div class="l3d-chain" id="l3d-sschain">${(q ? q.steps : L.SceneSims.build(sd.id, prm[sd.id]).steps).map((s, k, a) => `<button class="l3d-node" data-ssgo="${k}"><i>${k + 1}</i><span>${esc(s.label)}</span></button>${k < a.length - 1 ? '<span class="l3d-arrow" aria-hidden="true"></span>' : ''}`).join('')}</div>
        <label class="l3d-row" title="سرعة المحاكاة">${ic('play', 16)}<input type="range" id="l3d-ssrange" min="0.5" max="2" step="0.5" value="${q ? q.speed : 1}" aria-label="سرعة المحاكاة"><output id="l3d-ssout">${q ? q.speed : 1}×</output></label>
        <div id="l3d-ssview">${q ? '' : '<p class="l3d-note">اضغط زر التشغيل أسفل المجسّم لتبدأ، أو انتقل بين المراحل.</p>'}</div>
        <details class="l3d-det"><summary>عن هذه المحاكاة</summary><p class="l3d-note">${esc(L.SceneSims.build(sd.id, prm[sd.id]).intro)}</p><div class="l3d-warn">${esc(L.SceneSims.build(sd.id, prm[sd.id]).caveat)}</div></details>
        ${others.length ? `<div class="l3d-note" style="margin-top:8px">محاكاة أخرى:</div>${others.map((x) => `<button class="l3d-pillbtn" data-gosim="${esc(x.id)}">${ic('sim', 16)}<span>${esc(x.title)}</span><small>${esc(model.levels[x.level].title)}</small></button>`).join(' ')}` : ''}`;
      if (!state.ss || state.ss.id !== sd.id) { /* show the first stage immediately so the stage is never empty */ ssStart(sd.id, prm[sd.id], false); state.ss.running = false; state.ss.paused = false; state.ss.p = 0; viewer.simP = 0; ssChrome(); }
      else { ssOverlay(); ssChrome(); }
      el.querySelectorAll('[data-ssp]').forEach((inp) => inp.addEventListener('change', () => { prm[sd.id][inp.dataset.ssp] = Math.max(+inp.min, Math.min(+inp.max, inp.value | 0)); inp.value = prm[sd.id][inp.dataset.ssp]; const keep = state.ss && state.ss.speed; ssStart(sd.id, prm[sd.id], false); state.ss.speed = keep || 1; state.ss.p = 1; state.ss.running = false; renderSceneSimPanel(here); }));
      $('#l3d-ssrange').oninput = (e) => { const v = +e.target.value; if (state.ss) state.ss.speed = v; $('#l3d-ssout').textContent = v + '×'; const b = $('#l3d-ssspd'); if (b) b.textContent = v + '×'; };
    }

    /* ----- AI assistant: a floating, draggable avatar inside the lab. Tap = chat popup (the avatar sits in the popup header; tap it or X to close).
       Long-press = trash zone at the bottom of the lab; dropping the avatar there hides it. "اسأل المساعد" (component panel) or the restore chip brings it back. ----- */
    const history = [];
    function selectedFacts(sel) { const ids = sel ? [].concat(sel.fn, sel.how, sel.rel) : []; return ids.map((i) => claims[i]).filter(Boolean).map((c) => ({ text: c.text, source: c.book + '، ص ' + c.page })); }
    const chatOpt = opts.chat || {};
    const studentName = () => { try { return (chatOpt.studentName && chatOpt.studentName()) || ''; } catch (_) { return ''; } };
    function context() {
      const sel = state.selected ? partInfo(state.selected) : null, fl = sel ? flowFor(sel.id) : null, lesson = opts.lesson || {};
      const allIds = [...new Set(levelInfo().parts.flatMap((p) => [].concat(p.fn, p.how, p.rel)))];
      let stu = null; try { stu = chatOpt.studentInfo ? chatOpt.studentInfo() : null; } catch (_) {}
      return { device: model.title, bookScope: lesson.book || (model.book_slug || ''), bookSlug: model.book_slug, lesson: lesson.title || null, lessonPages: model.pages,
        studentName: studentName() || null, student: stu,
        conceptual: !!model.conceptual, level: { id: levelId(), title: levelInfo().title, depth: state.path.length, kind: levelInfo().kind, path: state.path.map((i) => model.levels[i].title) }, mode: state.mode,
        componentsAtThisLevel: levelInfo().parts.map((p) => ({ id: p.id, ar: p.ar, en: p.en, hasInnerLevel: !!p.child })),
        selected: sel ? { id: sel.id, ar: sel.ar, en: sel.en, hasInnerLevel: sel.child ? model.levels[sel.child].title : null, verifiedFacts: selectedFacts(sel),
          workingFlow: fl ? { title: fl.title, currentStep: state.flow.i + 1, steps: fl.steps.map((s) => s.label) } : null } : null,
        simulation: simContext(), availableSimulations: (model.sims || []).map((s) => ({ id: s.id, title: s.title, level: s.level })), studentLevel: state.student,
        verifiedFactsAtThisLevel: allIds.map((i) => claims[i]).filter(Boolean).map((c) => ({ text: c.text, source: c.book + '، ص ' + c.page })) };
    }
    const api = {
      context, select, openLevel, back, goToLevel, setMode, openExplain, closeExplain, resetModel, cycleLight, toggleLib, flash,
      openAI() { openTutor(true); }, closeAI() { closePop(); }, flowStep(i) { flowGo(i); },
      get assistant() { return { open: fab.open, chat: chat }; },
      runSimulation(id, params) { const s = (model.sims || []).find((x) => x.id === id); if (!s) return { ok: false, error: 'محاكاة غير معروفة' }; if (isScene(s)) { if (levelId() !== s.level) goToLevel(s.level); state.ssSel = id; if (params) { state.ssParams = state.ssParams || {}; state.ssParams[id] = Object.assign({}, state.ssParams[id], params); } setMode('simulate'); ssStart(id, state.ssParams && state.ssParams[id], true); return { ok: true, context: simContext() }; } if (levelId() !== s.level) goToLevel(s.level); if (id === 'alu' && params) { state.aluParams = Object.assign({ op: 'add', a: 4, b: 3 }, state.aluParams, params); } setMode('simulate'); simStart(id, true); return { ok: true, context: simContext() }; },
      simulationStep() { if (state.ss) { state.ss.auto = false; ssGo(Math.min(state.ss.steps.length - 1, state.ss.i + 1)); return { ok: true, context: simContext() }; } const S = state.sim; if (!S) return { ok: false, error: 'لا توجد محاكاة قيد التشغيل' }; S.playing = false; if (S.i < S.steps.length - 1) simGo(S.i + 1); return { ok: true, context: simContext() }; },
      get state() { return state; }, viewer: null,
    };
    const fab = { open: false };
    let chat = null, popBuilt = false;
    function chatSuggestions() {
      const p = state.selected ? partInfo(state.selected) : null;
      return p ? ['ما وظيفة «' + p.ar + '»؟', 'كيف يعمل «' + p.ar + '»؟', 'بسّط الشرح', 'أعطني مثالاً من الواقع'] : ['كيف يعمل «' + model.title + '»؟', 'ما أهم أجزائه؟', 'ما أشهر أعطاله؟'];
    }
    function ctxChip() {
      const p = state.selected ? partInfo(state.selected) : null, les = (opts.lesson && opts.lesson.title) || '';
      const bits = [ic('pin', 13) + ' ' + esc(model.title)]; if (levelInfo().title && state.path.length > 1) bits.push(esc(levelInfo().title)); if (p) bits.push('<b>' + esc(p.ar) + '</b>'); else bits.push('لم تحدّد مكوّناً'); if (state.ss) bits.push('محاكاة: ' + esc((model.sims || []).find((s) => s.id === state.ss.id)?.title || '')); if (les) bits.push(esc(les));
      return bits.join(' · ');
    }
    function buildPop() {
      if (popBuilt) return; popBuilt = true; const pop = $('#l3d-aipanel'); const store = chatOpt.store || (L.Chat && L.Chat.localStore('guest'));
      const holder = document.createElement('div'); holder.style.cssText = 'display:flex;flex-direction:column;min-height:0;flex:1 1 auto'; pop.appendChild(holder);
      chat = L.Chat.create({ container: holder, kind: 'lab', store, compact: true, resumeLatest: false, autostart: false, scope: { id: model.id, label: model.title },
        title: opts.tutorLabel || 'مساعد المختبر', subtitle: 'يعرف المكوّن والمحاكاة التي تراها الآن', placeholder: 'اسأل عن هذا الجهاز أو المكوّن…',
        studentName, greeting: (n) => (n ? 'أهلاً ' + n + '، أنا مساعدك في المختبر' : 'أهلاً بك في المختبر'), intro: 'المس قطعة من المجسّم ثم اسألني عنها، أو اكتب أي سؤال عن الجهاز.',
        onClose: closePop, suggestions: chatSuggestions, contextChip: ctxChip,
        headExtra: `<select id="l3d-stu" class="l3d-sel" aria-label="مستواك"><option value="beginner">مبتدئ</option><option value="mid">متوسط</option><option value="advanced">متقدّم</option></select>`,
        getContext: context,
        ask: async (req) => {
          if (/^(بسّط|بسط)/.test(req.text)) setStudent('beginner'); else if (/^(تعمّق|تعمق)/.test(req.text)) setStudent('advanced');
          const pairs = []; const t = req.history; for (let i = 0; i + 1 < t.length; i++) if (t[i].role === 'user' && t[i + 1].role === 'assistant') pairs.push({ q: t[i].content, a: t[i + 1].content });
          const ans = await opts.tutor(context(), req.text, api, pairs, req.onText, { studentName: studentName(), turns: req.history, convId: req.convId, assistantCount: req.assistantCount });
          history.push({ q: req.text, a: typeof ans === 'string' ? ans : ans && ans.text });
          return ans;
        },
        afterAnswer: (m, bubbleEl) => { const h = actionsHtml(); if (h && bubbleEl) bubbleEl.insertAdjacentHTML('beforeend', h); } });
      const sel = $('#l3d-stu'); sel.value = state.student; sel.onchange = (e) => { state.student = e.target.value; };
      holder.querySelector('.cu-avw').style.cursor = 'pointer'; holder.querySelector('.cu-avw').title = 'إغلاق المحادثة'; holder.querySelector('.cu-avw').addEventListener('click', closePop);
      pop.addEventListener('click', (e) => { const act = e.target.closest('[data-act]'); if (act) runAction(act); });
      /* continue the last conversation about THIS device if there is one (nothing is lost when the app restarts) */
      Promise.resolve(store.list('lab')).then((l) => { const hit = l.find((c) => c.scope && c.scope.id === model.id); if (hit) chat.start({ id: hit.id }); else chat.start({ fresh: true }); }).catch(() => {});
    }
    function setStudent(v) { state.student = v; const sel = $('#l3d-stu'); if (sel) sel.value = v; }
    /* after an answer: jump straight to the visual workflow / an interactive simulation, when this model has them */
    function actionsHtml() {
      const out = [];
      if (state.selected && currentFlow()) out.push(`<button type="button" class="l3d-act" data-act="flow">${ic('steps', 15)}<span>اعرض سير العمل</span></button>`);
      (model.sims || []).slice(0, 2).forEach((sm) => out.push(`<button type="button" class="l3d-act" data-act="sim" data-sim="${esc(sm.id)}">${ic('sim', 15)}<span>جرّب: ${esc(sm.title)}</span></button>`));
      return out.length ? `<div class="l3d-acts">${out.join('')}</div>` : '';
    }
    function runAction(btn) {
      closePop();
      if (btn.dataset.act === 'flow') { state.flow.play = false; flowGo(0); emit({ type: 'ai_action', action: 'flow' }); }
      else if (btn.dataset.act === 'sim') { api.runSimulation(btn.dataset.sim); emit({ type: 'ai_action', action: 'sim', sim: btn.dataset.sim }); }
    }
    function closePop() { const p = $('#l3d-aipanel'); if (!p) return; p.hidden = true; fab.open = false; state.tutorOpen = false; const b = $('#l3d-aibtn'); if (b) b.setAttribute('aria-pressed', 'false'); if (state.fs) syncFs(); emit({ type: 'ai_close' }); }
    /* auto = ask about the selected component right away (the «اسأل المساعد» button) */
    function openTutor(auto) {
      if (!opts.tutor) { flash('المساعد الذكي غير متاح في هذه البيئة.'); return; }
      buildPop(); const p = $('#l3d-aipanel'); p.hidden = false; fab.open = true; state.tutorOpen = true; const ab = $('#l3d-aibtn'); if (ab) ab.setAttribute('aria-pressed', 'true');
      if (chat) { chat.refreshCtx(); }
      const sel = state.selected ? partInfo(state.selected) : null;
      if (auto && sel) { const key = levelId() + '/' + sel.id; if (state.autoKey !== key) { state.autoKey = key; const go = () => chat.send(`ما هو «${sel.ar}» وما وظيفته وكيف يعمل؟`); if (chat.busy) setTimeout(go, 600); else setTimeout(go, 350); } }
      else if (chat) setTimeout(() => chat.focus && chat.focus(), 250);
      emit({ type: 'ai_open', part: state.selected });
    }
    function renderTutor() {
      const el = $('#l3d-tutor');
      el.innerHTML = opts.tutor ? `<div class="l3d-aipanel" id="l3d-aipanel" role="region" aria-label="محادثة المساعد" hidden>
        <div class="l3d-aibar" role="toolbar" aria-label="حجم واجهة المساعد"><span class="l3d-aibl">المساعد</span>
          <button type="button" data-aisz="-1" aria-label="تصغير نافذة المساعد" title="تصغير النافذة">${ic('shrink', 15)}<span>تصغير</span></button>
          <button type="button" data-aisz="1" aria-label="تكبير نافذة المساعد" title="تكبير النافذة">${ic('expand', 15)}<span>تكبير</span></button>
          <button type="button" data-aifs="-1" aria-label="تصغير الخط" title="تصغير الخط"><b>أ</b><small>−</small></button>
          <button type="button" data-aifs="1" aria-label="تكبير الخط" title="تكبير الخط"><b>أ</b><small>+</small></button>
          <button type="button" data-aiclose aria-label="إغلاق المساعد" title="إغلاق المساعد" class="x">✕</button></div></div>` : '';
      aiApply();
    }
    /* assistant window size + text size: changed on their own (independent of the definition/explanation panels), remembered per device, separate sizes for normal and full screen */
    const AI_H = { n: ['44vh', 'min(64vh,560px)', '82vh'], fs: ['30dvh', '46dvh', '64dvh', 'calc(100dvh - 150px)'] };
    const AI_F = [14, 15.5, 17, 19, 21];
    const aiUi = (() => { let v = null; try { v = JSON.parse(localStorage.getItem('l3d_ai_ui') || 'null'); } catch (e) { /* storage unavailable */ } return Object.assign({ n: 1, fs: 2, f: 1, ffs: 2 }, v || {}); })();
    function aiApply() {
      const pop = $('#l3d-aipanel'); if (!pop) return; const k = state.fs ? 'fs' : 'n', H = AI_H[k];
      aiUi[k] = Math.max(0, Math.min(H.length - 1, aiUi[k] | 0)); const fk = state.fs ? 'ffs' : 'f'; aiUi[fk] = Math.max(0, Math.min(AI_F.length - 1, aiUi[fk] | 0));
      pop.style.setProperty('--ai-h', H[aiUi[k]]); pop.style.setProperty('--ai-fs', AI_F[aiUi[fk]] + 'px'); pop.dataset.size = aiUi[k]; pop.dataset.font = aiUi[fk];
      const q = (s) => pop.querySelector(s);
      const dn = q('[data-aisz="-1"]'), up = q('[data-aisz="1"]'), fd = q('[data-aifs="-1"]'), fu = q('[data-aifs="1"]');
      if (dn) dn.disabled = aiUi[k] === 0; if (up) up.disabled = aiUi[k] === H.length - 1; if (fd) fd.disabled = aiUi[fk] === 0; if (fu) fu.disabled = aiUi[fk] === AI_F.length - 1;
    }
    function aiResize(d, font) {
      const k = font ? (state.fs ? 'ffs' : 'f') : (state.fs ? 'fs' : 'n'); aiUi[k] = (aiUi[k] | 0) + d; aiApply();
      try { localStorage.setItem('l3d_ai_ui', JSON.stringify(aiUi)); } catch (e) { /* storage unavailable */ }
      if (viewer._resize) setTimeout(() => viewer._resize(), 60); emit({ type: font ? 'ai_font' : 'ai_size', v: aiUi[k] });
    }


    /* ----- full screen: the lab becomes a full-window layer (CSS) and, where the browser allows it, real native full screen.
       Only the model, its name, the tools and the three buttons stay; every information panel sits BELOW the model area, which shrinks to make room — nothing is ever drawn over the model. ----- */
    function fsKey(e) { if (e.key === 'Escape' && state.fs) { e.preventDefault(); setFs(false); } }
    function onNativeFs() { if (state.fs && state._nat && !document.fullscreenElement) setFs(false); }
    function setFs(on) {
      on = !!on; if (on === state.fs) return; state.fs = on; const box = root.querySelector('.l3d');
      viewer.wheelZoom = on; /* in full screen the page cannot scroll, so the mouse wheel zooms the model */
      box.classList.toggle('fs', on); document.documentElement.classList.toggle('l3d-fslock', on);
      const fsb = $('#l3d-fs'); if (fsb) { fsb.innerHTML = ic(on ? 'shrink' : 'expand', 18); fsb.setAttribute('aria-pressed', String(on)); fsb.title = fsb.ariaLabel = on ? 'إغلاق الشاشة الكاملة' : 'شاشة كاملة'; fsb.setAttribute('aria-label', fsb.title); }
      const dock = $('#l3d-fsdock'); if (dock) dock.hidden = !on;
      if (on) {
        document.addEventListener('keydown', fsKey); document.addEventListener('fullscreenchange', onNativeFs);
        try { const r = box.requestFullscreen && box.requestFullscreen({ navigationUI: 'hide' }); if (r && r.then) r.then(() => { state._nat = true; }).catch(() => { state._nat = false; }); } catch (e) { state._nat = false; }
        state.fsDef = false; showInfo(state.selected);
      } else {
        document.removeEventListener('keydown', fsKey); document.removeEventListener('fullscreenchange', onNativeFs);
        try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) { /* ignore */ }
        state._nat = false; state.fsDef = false; showInfo(state.selected);
      }
      aiApply(); syncFs(); if (viewer._resize) setTimeout(() => viewer._resize(), 60); emit({ type: on ? 'fullscreen_on' : 'fullscreen_off' });
    }
    function syncFs() {
      const sel = state.selected, p = sel && partInfo(sel), dock = $('#l3d-fsdock'); if (!dock) return;
      const set = (id, f) => { const b = $(id); if (b) f(b); };
      ['#l3d-fs-def', '#l3d-fs-exp', '#l3d-fs-hide'].forEach((q) => set(q, (b) => { b.disabled = !sel; b.classList.toggle('dis', !sel); }));
      set('#l3d-fs-def', (b) => b.setAttribute('aria-pressed', String(!!(sel && state.fsDef))));
      set('#l3d-fs-exp', (b) => b.setAttribute('aria-pressed', String(!!(sel && state.explain))));
      set('#l3d-fs-ai', (b) => { b.disabled = false; b.classList.remove('dis'); b.setAttribute('aria-pressed', String(!!state.tutorOpen)); const t = state.tutorOpen ? 'إخفاء المساعد الذكي' : 'إظهار المساعد الذكي'; b.title = t; b.setAttribute('aria-label', t); });
      set('#l3d-fs-hide', (b) => { const h = !!(sel && state.hidden[sel]); b.setAttribute('aria-pressed', String(h)); b.innerHTML = ic(h ? 'eyeoff' : 'eye', 21); b.title = b.ariaLabel = h ? 'إظهار الجزء' : 'إخفاء الجزء المحدد'; b.setAttribute('aria-label', b.title); });
      const hint = null; if (hint) hint.textContent = p ? p.ar + ' — اختر التعريف أو الشرح أو اسأل المساعد. ما زال بإمكانك تدوير المجسّم.' : 'المس جزءاً من المجسّم لتظهر أدواته. اسحب للتدوير، وبإصبعين للتكبير.';
    }
    function fsPanel(which) { /* one panel at a time under the model */
      const sel = state.selected; if (!sel && which !== 'ai') { flash('المس جزءاً من المجسّم أولاً.'); return; }
      const wasDef = state.fsDef, wasExp = state.explain, wasAi = state.tutorOpen;
      state.fsDef = false; if (sel) showInfo(sel); closeExplain(); if (state.tutorOpen) closePop();
      if (which === 'def' && !wasDef) { state.fsDef = true; showInfo(sel); }
      else if (which === 'exp' && !wasExp) openExplain();
      else if (which === 'ai' && !wasAi) openTutor(!!sel);
      syncFs();
    }

    /* ----- events + first render ----- */
    root.addEventListener('input', (e) => { const r = e.target.closest && e.target.closest('[data-ppmove]'); if (r) movePart(r.dataset.ppmove, r.value / 100); });
    root.addEventListener('click', (e) => {
      const c = e.target.closest('[data-depth]'); if (c) { const d = +c.dataset.depth; if (d < state.path.length - 1) enterLevel(state.path.slice(0, d + 1)); return; }
      if (e.target.closest('#l3d-back')) { back(); return; }
      const t = e.target.closest('#l3d-tabs button'); if (t) { setMode(t.dataset.mode); return; }
      const gs = e.target.closest('[data-gosim]'); if (gs) { const s = model.sims.find((x) => x.id === gs.dataset.gosim); goToLevel(s.level); setMode('simulate'); return; }
      const lb = e.target.closest('[data-lib]'); if (lb) { pickLib(lb.dataset.lib); return; }
      if (e.target.closest('#l3d-libbtn')) { toggleLib(); return; }
      const sp = e.target.closest('[data-sspick]'); if (sp) { ssStop(); state.ssSel = sp.dataset.sspick; renderSimPanel(); return; }
      const sg = e.target.closest('[data-ssgo]'); if (sg && state.ss) { state.ss.auto = false; ssGo(+sg.dataset.ssgo); return; }
      const fs = e.target.closest('[data-fstep]'); if (fs) { state.flow.play = false; flowGo(+fs.dataset.fstep); return; }
      if (e.target.closest('#l3d-fprev')) { state.flow.play = false; flowGo(state.flow.i - 1); return; }
      if (e.target.closest('#l3d-fnext')) { state.flow.play = false; flowGo(state.flow.i + 1); return; }
      if (e.target.closest('#l3d-fplay')) { const fl = currentFlow(); if (!fl) return; if (!state.flow.play && state.flow.i >= fl.steps.length - 1) flowGo(0); state.flow.play = !state.flow.play; state.flow.t = 0; renderFlowControls(); return; }
      { const eb = e.target.closest('[data-ppeye]'); if (eb) { const id = eb.dataset.ppeye; state.hidden[id] = !state.hidden[id]; viewer.setHidden(id, state.hidden[id]); syncParts(); const hb = $('#l3d-hide'); if (hb && state.selected === id) { const h = state.hidden[id]; hb.innerHTML = ic(h ? 'eyeoff' : 'eye'); hb.setAttribute('aria-pressed', String(h)); } return; } }
      { const sb = e.target.closest('[data-ppsel]'); if (sb) { closeExplain(); select(sb.dataset.ppsel); return; } }
      if (e.target.closest('#l3d-fs')) { setFs(!state.fs); return; }
      { const z = e.target.closest('[data-aisz]'); if (z) { aiResize(+z.dataset.aisz, false); return; } const f = e.target.closest('[data-aifs]'); if (f) { aiResize(+f.dataset.aifs, true); return; } if (e.target.closest('[data-aiclose]')) { closePop(); syncFs(); return; } }
      if (e.target.closest('#l3d-fs-def')) { fsPanel('def'); return; }
      if (e.target.closest('#l3d-fs-exp')) { fsPanel('exp'); return; }
      if (e.target.closest('#l3d-fs-ai')) { fsPanel('ai'); return; }
      if (e.target.closest('#l3d-fs-hide')) { const id = state.selected; if (id) { state.hidden[id] = !state.hidden[id]; viewer.setHidden(id, state.hidden[id]); syncParts(); syncFs(); const hb = $('#l3d-hide'); if (hb) { const h = state.hidden[id]; hb.innerHTML = ic(h ? 'eyeoff' : 'eye'); hb.setAttribute('aria-pressed', String(h)); } } return; }
      if (e.target.closest('#l3d-explainbtn')) { openExplain(); return; }
      if (e.target.closest('#l3d-aibtn')) { if (fab.open) closePop(); else openTutor(true); return; }
      const pp = e.target.closest('[data-pickpart]'); if (pp) { closeExplain(); select(pp.dataset.pickpart); return; }
      if (e.target.closest('#l3d-td-out')) { tdOut(); return; }
      if (e.target.closest('#l3d-td-in')) { tdIn(); return; }
    });
    /* ----- the two lab buttons -----
       تفكيك: the selected component is opened (its inner level is entered when it has one) and every part is separated; with nothing selected the current level is taken apart.
       إرجاع: every part goes back to its place, hidden parts are shown again, the camera is reset, and a level entered by «تفكيك» is left. */
    function whenReady(fn, tries) { tries = tries == null ? 60 : tries; if (!viewer.failed && viewer.ready === false && tries > 0) return setTimeout(() => whenReady(fn, tries - 1), 100); fn(); }
    function tdOut() {
      const sel = state.selected, p = sel && partInfo(sel);
      if (p && p.child && model.levels[p.child]) {
        if (!state.tdOrigin) state.tdOrigin = { path: state.path.slice(), sel };
        openLevel(sel); const lid = levelId();
        whenReady(() => { if (levelId() !== lid) return; td().disassemble(); flash('فُكّك «' + p.ar + '»: هذه أجزاؤه الداخلية. المس أي جزء لتعرف وظيفته.'); });
      } else { td().disassemble(); flash(hasPanel() ? 'يُفتح الصندوق أولاً (يُزاح الغطاء الجانبي) ثم تُفصل القطع بالترتيب. المس أي قطعة لتعرف وظيفتها.' : p ? 'فُكّت أجزاء هذا المستوى. المس أي جزء لتعرف وظيفته.' : 'جارٍ تفكيك القطع بالترتيب…'); }
      emit({ type: 'teardown_out', level: levelId(), part: sel || null });
    }
    function tdIn() {
      const t = td(); Object.keys(state.hidden).forEach((id) => state.hidden[id] && viewer.setHidden(id, false)); state.hidden = {};
      viewer.userMoved = false; viewer.resetCamera();
      if (state.tdOrigin) { state.tdBack = true; if (t.assembled) finishBack(); else { t.reassemble(); flash('جارٍ إرجاع الأجزاء…'); } }
      else { t.reassemble(); flash('جارٍ إرجاع الأجزاء إلى مكانها…'); }
      emit({ type: 'teardown_in', level: levelId() });
    }
    function finishBack() { const o = state.tdOrigin; state.tdOrigin = null; state.tdBack = false; if (!o) return; enterLevel(o.path); if (o.sel) select(o.sel); flash('أُرجع المكوّن إلى شكله الأصلي.'); }
    const LIGHTS = ['إضاءة ثابتة محايدة', 'هيكل سلكي: يبرز بنية كل جزء'];
    function cycleLight() { state.light = ((state.light | 0) + 1) % 2; viewer.setLighting && viewer.setLighting(state.light ? 2 : 0); const b = $('#l3d-light'); if (b) { b.setAttribute('aria-pressed', String(state.light > 0)); b.title = 'الإضاءة الحالية: ' + LIGHTS[state.light]; } flash('الإضاءة: ' + LIGHTS[state.light] + '.'); emit({ type: 'light', mode: state.light }); }
    function infoBtn() {
      if (state.selected) { openExplain(); return; }
      const bn = $('#l3d-banner'); const sch = levelInfo().kind === 'schematic'; if (!sch) bn.hidden = !bn.hidden; flash(bn.hidden ? 'المس قطعة من المجسّم لتظهر معلوماتها هنا.' : 'ملاحظة عن هذا النموذج أدناه. المس قطعة لعرض معلوماتها.');
      const inf = $('#l3d-info'); if (inf) inf.setAttribute('aria-pressed', String(!bn.hidden));
    }
    /* back to the model as first loaded: fully assembled, everything visible, nothing selected, no simulation, default camera + light + drag mode */
    function resetModel() {
      const t = td(); t.order.forEach((id) => { t.setManual(id, 0); viewer.setOffset(id, t.offsetOf(id)); }); t.mode = null; t.paused = false; t._done = false; t._re = false; viewer.cam.fit = 1;
      Object.keys(state.hidden).forEach((id) => state.hidden[id] && viewer.setHidden(id, false)); state.hidden = {};
      state.flow = { id: null, i: 0, play: false, t: 0 }; viewer.setFlows([]); viewer.setActive([]); state.selected = null; viewer.setSelected(null); closeExplain(); showComp(null);
      if (state.sim) stopSim(); ssStop(); state.free = false; viewer.setFreeRotate(false); state.light = 0; viewer.setLighting && viewer.setLighting(0);
      viewer.userMoved = false; viewer.resetCamera(); renderModePanel(); syncTd();
      flash('أُعيد ضبط المجسّم: تجميع كامل، كل الأجزاء ظاهرة، وكاميرا افتراضية.'); emit({ type: 'reset_all' });
    }
    /* the strip under the lab box is the ONLY place for explanatory text: default hint / selected part / teardown status / simulation stage text */
    function capDefault() {
      if (state.ss) return state.ss.steps[state.ss.i].text;
      if (state.sim && state.sim.steps && state.sim.i >= 0) { const st = state.sim.steps[state.sim.i]; if (st && (st.text || st.label)) return st.text || st.label; }
      if (state.selected) { const p = partInfo(state.selected); return p ? p.ar + ' — اضغط «التعريف والشرح» لمعرفة وظيفته وأجزائه، أو «اسأل المساعد» لتسأل عنه، أو «تفكيك» لترى داخله.' : ''; }
      if (state.mode === 'teardown') { const t = td(), n = t.order.length, o = t.order.filter((x) => t.p[x] > 0.5).length; return o ? `فُكّكت ${o} من ${n} قطعة — المس أي قطعة لتحديدها، أو أعد التجميع.` : 'اضغط «تفكيك» ليُفصل كل جزء بالترتيب، ثم المس أي جزء لتعرف وظيفته.'; }
      return 'المس أي قطعة لتعرف اسمها. اسحب لتدويره، وبإصبعين للتكبير والتحريك، ونقرتان لإعادة الكاميرا.';
    }
    function setCap(t) { const c = $('#l3d-cap'); if (c) c.textContent = t || capDefault(); }
    function flash(t) { setCap(t); state._fl = Date.now() + 3200; clearTimeout(state._ct); state._ct = setTimeout(() => setCap(), 3200); }
    function renderAll() { renderParts(); renderCrumbs(); renderLib(); renderModePanel(); syncTd(); root.querySelectorAll('#l3d-tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === state.mode))); }
    loadSpec(); renderAll(); renderTutor(); setCap();
    Object.defineProperty(api, 'viewer', { get: () => viewer }); api.teardown = td;
    api.dispose = () => { clearTimeout(state._ct); if (state.fs) setFs(false); viewer.dispose(); };
    api.emit = emit; api.setFullscreen = setFs; api.isFullscreen = () => state.fs;
    return api;
  };

  L.css = `
.l3d{display:flex;flex-direction:column;gap:2px}
.l3d-stage{width:100%;height:min(52vh,460px);min-height:280px;border:1px solid var(--line,#ccc);border-radius:16px;background:var(--surface,#fff);overflow:hidden;position:relative;touch-action:none;overscroll-behavior:contain}
.l3d-glmsg{position:absolute;inset:0;display:none;align-items:center;justify-content:center;text-align:center;padding:16px;color:var(--muted,#667);font-size:14px;background:transparent;pointer-events:none}.l3d-glmsg[style*="block"]{display:flex!important}
.l3d-tools{position:absolute;top:8px;inset-inline-start:8px;display:flex;flex-direction:column;gap:6px;z-index:2}
.l3d-ico{font:inherit;width:38px;height:38px;border-radius:12px;border:1px solid var(--line,#ccc);background:var(--surface2,rgba(0,0,0,.4));color:var(--fg,#111);cursor:pointer;font-size:17px;line-height:1;display:grid;place-items:center;backdrop-filter:blur(6px)}.l3d-ico[aria-pressed="true"]{background:var(--accent,#22d3ee);color:var(--accent-fg,#001018)}
.l3d-moredet{margin:8px 0 4px;border:1px solid var(--line,#ccc);border-radius:12px;padding:0 12px;background:var(--surface2,rgba(255,255,255,.03))}.l3d-moredet>summary{cursor:pointer;padding:10px 0;font-weight:700;font-size:13.5px;color:var(--accent,#22d3ee);list-style:none}.l3d-moredet>summary::-webkit-details-marker{display:none}.l3d-moredet>summary::before{content:"＋ "}.l3d-moredet[open]>summary::before{content:"－ "}
.l3d-pp{display:flex;flex-direction:column;gap:6px;margin:6px 0 2px}.l3d-pp[hidden]{display:none}
.l3d-ppd{border:1px solid var(--line,rgba(120,160,200,.35));border-radius:14px;background:var(--surface2,rgba(255,255,255,.04));overflow:hidden}
.l3d-ppd>summary{display:flex;align-items:center;gap:8px;padding:10px 12px;cursor:pointer;font-size:13px;font-weight:700;list-style:none;color:var(--fg,#e6eef8)}.l3d-ppd>summary::-webkit-details-marker{display:none}
.l3d-ppd>summary svg{flex:0 0 auto;stroke:currentColor;fill:none;stroke-width:1.8}
.l3d-ppd ul{list-style:none;margin:0;padding:2px 8px 8px;display:flex;flex-direction:column;gap:2px}
.l3d-ppd li{display:grid;grid-template-columns:36px minmax(0,1fr) minmax(70px,38%);align-items:center;gap:8px;padding:3px 2px;border-radius:10px}.l3d-ppd li.off .l3d-ppname{opacity:.45;text-decoration:line-through}
.l3d-ppeye{width:36px;height:36px;border-radius:10px;border:1px solid var(--line,rgba(120,160,200,.35));background:transparent;color:var(--fg,#e6eef8);display:grid;place-items:center;cursor:pointer;padding:0}.l3d-ppeye svg{stroke:currentColor;fill:none;stroke-width:1.8}.l3d-ppeye[aria-pressed=true]{color:var(--muted,#8fa3b8)}
.l3d-ppname{background:none;border:0;color:var(--fg,#e6eef8);font:inherit;font-size:13px;text-align:start;padding:8px 4px;cursor:pointer;border-radius:8px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.l3d-ppname.sel{color:var(--acc,#22d3ee);font-weight:800}
.l3d-pp>.l3d-ib.wide{flex-direction:row;gap:8px;height:46px;width:100%;font-weight:700}.l3d-pp>.l3d-ib.wide span{font-size:13.5px;color:inherit}
.l3d-ppd input[type=range]{direction:ltr;width:100%;min-width:0;accent-color:var(--acc,#22d3ee)}
.l3d-info{box-sizing:border-box;margin:6px 0 2px;padding:9px 12px 10px;border-radius:14px;background:var(--surface2,rgba(255,255,255,.04));border:1px solid var(--line,rgba(120,160,200,.35));font-size:13px;line-height:1.8;color:var(--fg,#e8f1fa)}.l3d-info.open{max-height:44vh;overflow:auto;overscroll-behavior:contain}.l3d-info p{margin:2px 0}.l3d-info .l3d-ib2 p{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.l3d-info.open .l3d-ib2 p{display:block;-webkit-line-clamp:unset}.l3d-info b{color:var(--accent,#22d3ee);font-weight:700}.l3d-ih{display:flex;align-items:center;gap:8px;margin-bottom:2px}.l3d-ik{font-weight:800;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14.5px}.l3d-imore,.l3d-iclose{font:inherit;font-size:12px;border:1px solid var(--accent,#22d3ee);color:var(--accent,#22d3ee);background:transparent;border-radius:10px;padding:1px 10px;cursor:pointer}.l3d-iclose{border-color:var(--line,#889);color:var(--muted,#9ab);padding:0 9px;font-size:16px;line-height:20px}
.l3d-fsb{position:absolute;top:8px;left:8px;z-index:3;width:38px;min-width:38px;height:38px;padding:0;border-radius:12px;background:var(--surface2,rgba(0,0,0,.45));backdrop-filter:blur(6px)}
.l3d-tag{inset-inline-end:54px!important;max-width:calc(100% - 160px)!important}
.l3d-fsdock{display:none}
html.l3d-fslock,html.l3d-fslock body{overflow:hidden!important}
.l3d.fs{position:fixed!important;inset:0;z-index:2147483000;width:100vw;height:100vh;height:100dvh;max-width:none;margin:0;gap:0;box-sizing:border-box;background:var(--bg,#050a14);padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);overflow:hidden}
.l3d.fs>.l3d-pp,.l3d.fs>.l3d-crumbs,.l3d.fs>.l3d-lib,.l3d.fs>.l3d-strip,.l3d.fs>.l3d-actions,.l3d.fs>.l3d-comp,.l3d.fs>.l3d-tabs,.l3d.fs>#l3d-modepanel{display:none!important}
.l3d.fs>.l3d-stage{order:0;flex:1 1 0;height:auto!important;min-height:0!important;max-height:none!important;border:0;border-radius:0}
.l3d.fs>.l3d-info,.l3d.fs>.l3d-explain,.l3d.fs>#l3d-tutor{order:1;flex:0 0 auto;margin:0;border-radius:16px 16px 0 0;max-height:42vh;overflow:auto;overscroll-behavior:contain}
.l3d.fs>.l3d-info.open{max-height:42vh}.l3d.fs>#l3d-tutor{max-height:none;overflow:visible}.l3d.fs>#l3d-tutor .l3d-aipanel{height:var(--ai-h,46dvh);margin:0;border-radius:16px 16px 0 0}
.l3d.fs>.l3d-fsdock{order:2;display:flex;flex-direction:column;gap:6px;padding:8px 10px calc(8px + env(safe-area-inset-bottom,0px));background:var(--bg,#050a14);border-top:1px solid var(--line,rgba(120,160,200,.3))}.l3d.fs>.l3d-fsdock[hidden]{display:none}
/* v15: the full-screen dock is ONE row of small icon buttons (no text) so the model gets the screen; labels live in aria-label/title */
.l3d.fs>.l3d-fsdock{padding:6px 10px calc(6px + env(safe-area-inset-bottom,0px))!important;gap:0!important}
.l3d-fsbtns{justify-content:center;gap:10px!important}
.l3d-fsbtns .l3d-ib.fsi{flex:0 0 auto;width:46px;min-width:46px;height:46px;padding:0;border-radius:50%;display:grid;place-items:center;background:var(--surface2,rgba(255,255,255,.06));border:1px solid var(--line,rgba(120,160,200,.35));color:var(--fg,#e8f1fa)}
.l3d-fsbtns .l3d-ib.fsi[aria-pressed="true"]{background:var(--accent,#22d3ee);color:var(--accent-fg,#001018);border-color:transparent}
.l3d-fsbtns .l3d-ib.fsi.ai{background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;border-color:transparent}.l3d-fsbtns .l3d-ib.fsi.ai[aria-pressed="true"]{outline:2px solid #fff;outline-offset:2px}
.l3d.fs .l3d-tools .l3d-ib span{display:none}.l3d.fs .l3d-tools .l3d-ib{width:42px;min-width:42px;height:42px;padding:0;border-radius:12px;justify-content:center}
.l3d-fsbtns{display:flex;flex-wrap:wrap;gap:6px}.l3d-fsbtns .l3d-ib.wide.full{flex:1 1 100%}.l3d-fsbtns .l3d-ib.full{flex:1 1 100%}.l3d-fsbtns .l3d-ib.wide{flex:1 1 0;min-width:0;flex-direction:row;gap:6px;height:44px;font-weight:700;font-size:12.5px;padding:0 6px}.l3d-fsbtns .l3d-ib.wide span{font-size:12.5px;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.l3d-fsbtns .l3d-ib:disabled,.l3d-fsbtns .l3d-ib.dis{opacity:.4}
.l3d.fs .l3d-tag{top:calc(10px + env(safe-area-inset-top,0px));font-size:17px;font-weight:800;padding:6px 18px;max-width:calc(100% - 170px)!important}
.l3d.fs .l3d-fsb{top:calc(8px + env(safe-area-inset-top,0px));left:calc(8px + env(safe-area-inset-left,0px))}
.l3d-tag{position:absolute;top:9px;inset-inline-start:96px;inset-inline-end:9px;margin:0 auto;width:fit-content;max-width:calc(100% - 105px);box-sizing:border-box;padding:4px 13px 4px 11px;border-radius:15px;background:color-mix(in srgb,var(--surface,#0a1424) 78%,transparent);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid color-mix(in srgb,var(--accent,#22d3ee) 70%,transparent);color:var(--fg,#111);font-weight:700;font-size:13px;line-height:1.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;z-index:1;animation:l3dTag .18s ease-out}.l3d-tag::before{content:"";display:inline-block;width:7px;height:7px;margin-inline-end:7px;border-radius:50%;background:var(--accent,#22d3ee);vertical-align:middle;box-shadow:0 0 8px var(--accent,#22d3ee)}@keyframes l3dTag{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.l3d-tag{animation:none}}
.l3d-strip{display:flex;flex-direction:column;gap:8px;margin:8px 0 2px}.l3d-strip .l3d-banner{margin:0}
.l3d-cap{font-size:13px;line-height:1.85;color:var(--fg,#111);background:var(--surface2,rgba(255,255,255,.04));border:1px solid var(--line,#ccc);border-radius:12px;padding:8px 12px;min-height:22px}
.l3d-menu{font:inherit;font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;border:1px solid var(--accent,#22d3ee);color:var(--accent,#22d3ee);background:transparent;border-radius:20px;padding:4px 12px;cursor:pointer}.l3d-menu.open{background:var(--accent,#22d3ee);color:var(--accent-fg,#001018)}.l3d-caret{width:7px;height:7px;border-inline-end:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg) translateY(-2px);transition:transform .2s}.l3d-menu.open .l3d-caret{transform:rotate(-135deg) translateY(-2px)}
.l3d-lib:not([hidden]){animation:l3dDrop .22s ease-out}@keyframes l3dDrop{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
.l3d-crumbs{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:6px;align-items:center;margin:10px 0 4px;padding-bottom:4px;scrollbar-width:none}.l3d-crumb,.l3d-back{white-space:nowrap;flex:0 0 auto}.l3d-sep{color:var(--muted,#667)}
.l3d-crumb{font:inherit;color:inherit;background:transparent;border:1px solid var(--line,#ccc);border-radius:20px;padding:4px 12px;cursor:pointer}.l3d-crumb.cur{background:var(--accent-soft,#d3ecee);font-weight:600}
.l3d-banner{font-size:12.5px;background:var(--accent-soft,#d3ecee);border-radius:10px;padding:8px 10px;margin:6px 0 10px;line-height:1.7}.l3d-banner.sch{background:var(--warn-soft,#fbefcf)}
.l3d-tabs{display:flex;gap:6px;margin:12px 0 4px;border-bottom:1px solid var(--line,#ccc)}
.l3d-tabs button{font:inherit;color:inherit;background:transparent;border:0;border-bottom:3px solid transparent;padding:8px 14px;cursor:pointer}.l3d-tabs button[aria-selected="true"]{border-bottom-color:var(--accent,#0b6e75);font-weight:600}
.l3d-bar{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0;align-items:center}
.l3d-btn{font:inherit;background:var(--accent,#0b6e75);color:var(--accent-fg,#fff);border:0;border-radius:12px;padding:10px 16px;font-weight:700;cursor:pointer}
.l3d-btn.alt{background:transparent;color:var(--fg,#111);border:1px solid var(--line,#ccc);font-weight:600}.l3d-btn.ai{background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff}.l3d-back{font:inherit;font-size:12.5px;background:transparent;border:1px solid var(--line,#ccc);color:inherit;border-radius:20px;padding:4px 12px;cursor:pointer}
.l3d-link{font:inherit;background:none;border:0;color:var(--accent,#22d3ee);text-decoration:underline;cursor:pointer;padding:0}
.l3d-row{display:flex;align-items:center;gap:10px;margin:6px 0;flex-wrap:wrap}.l3d-row input[type=range]{flex:1;min-width:120px}
.l3d-comp,.l3d-explain,.l3d-ai{background:var(--surface,#fff);border:1px solid var(--line,#ccc);border-radius:16px;padding:14px;margin:10px 0}
.l3d-comp.in{animation:l3dIn .28s ease-out}@keyframes l3dIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.l3d-comphead{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.l3d-comphead h3{margin:2px 0 0;font-size:19px}.l3d-comphead small{font-weight:400;color:var(--muted,#667);font-size:13px}
.l3d-k{display:block;font-size:12px;letter-spacing:.04em;color:var(--accent,#22d3ee);font-weight:700;margin:10px 0 4px}.l3d-comphead .l3d-k{margin-top:0}
.l3d-where{display:grid;grid-template-columns:minmax(0,150px) minmax(0,1fr);gap:12px;align-items:center;margin-top:6px}
.l3d-loc{position:relative;aspect-ratio:1.33;border-radius:12px;overflow:hidden;border:1px solid var(--line,#ccc);background:#0006}.l3d-loc img{width:100%;height:100%;object-fit:contain;display:block}
.l3d-mark{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 3px var(--accent,#22d3ee),0 0 18px var(--accent,#22d3ee);animation:l3dPing 1.6s infinite}@keyframes l3dPing{0%{transform:scale(.7);opacity:1}100%{transform:scale(1.5);opacity:.2}}
.l3d-path{display:flex;flex-wrap:wrap;gap:4px;align-items:center;font-size:13px}.l3d-path em{color:var(--muted,#667);font-style:normal}.l3d-path b{color:var(--accent,#22d3ee)}
.l3d-flowbox{margin-top:8px}.l3d-flowhead{display:flex;flex-direction:column;gap:2px;margin-bottom:6px}
.l3d-chain{display:flex;align-items:stretch;gap:0;overflow-x:auto;padding:6px 2px 10px;scrollbar-width:thin}
.l3d-node{flex:0 0 auto;min-width:96px;max-width:150px;font:inherit;color:var(--fg,#111);background:var(--surface2,#eee);border:1.5px solid var(--line,#ccc);border-radius:14px;padding:8px 10px;display:flex;flex-direction:column;gap:4px;align-items:center;text-align:center;cursor:pointer;transition:all .25s}
.l3d-node i{font-style:normal;font-size:12px;width:22px;height:22px;line-height:22px;border-radius:50%;background:var(--line,#ccc);color:var(--fg,#111);font-weight:700}.l3d-node span{font-size:12.5px;line-height:1.5}
.l3d-node.mine{border-color:var(--accent,#22d3ee)}.l3d-node.done i{background:var(--accent,#22d3ee);color:var(--accent-fg,#001018)}
.l3d-node.cur{background:var(--accent-soft,#d3ecee);border-color:var(--accent,#22d3ee);box-shadow:0 0 0 2px var(--accent,#22d3ee),0 0 22px rgba(34,211,238,.35);transform:translateY(-2px)}.l3d-node.cur i{background:var(--accent,#22d3ee);color:var(--accent-fg,#001018)}
.l3d-chain.static .l3d-node{cursor:default}
.l3d-arrow{flex:0 0 26px;align-self:center;height:2px;background:linear-gradient(90deg,var(--accent,#22d3ee),transparent);position:relative;margin-inline:2px}.l3d-arrow::after{content:"";position:absolute;inset-inline-end:0;top:-4px;border:5px solid transparent;border-inline-start-color:var(--accent,#22d3ee);transform:scaleX(-1)}
[dir=rtl] .l3d-arrow{transform:scaleX(-1)}
.l3d-flowtext h4{margin:8px 0 4px;font-size:14px}
.l3d-svg{display:block;flex:none}
.l3d-ib{font:inherit;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:38px;height:38px;padding:0 8px;border-radius:12px;border:1px solid var(--line,#ccc);background:var(--surface2,rgba(255,255,255,.04));color:var(--fg,#111);cursor:pointer;transition:transform .15s,background .15s,border-color .15s}
.l3d-ib:active{transform:scale(.94)}.l3d-ib span{font-size:9.5px;line-height:1;color:var(--muted,#667);letter-spacing:.01em}
.l3d-ib.main{height:46px;min-width:50px;border-color:var(--accent,#22d3ee);color:var(--accent,#22d3ee)}.l3d-ib.main span{color:inherit}
.l3d-ib.ai{border-color:#8b5cf6;color:#a78bfa;background:rgba(139,92,246,.12)}
.l3d-ib.sm{height:30px;min-width:30px;padding:0 6px;border-radius:10px}.l3d-ib.tool{width:36px;min-width:36px;height:36px;padding:0;border-radius:11px;backdrop-filter:blur(6px);background:var(--surface2,rgba(0,0,0,.45))}
.l3d-ib[aria-pressed="true"]{background:var(--accent,#22d3ee);color:var(--accent-fg,#001018);border-color:var(--accent,#22d3ee)}.l3d-ib[aria-pressed="true"] span{color:inherit}
.l3d-ibs{display:flex;gap:6px;align-items:center;flex:none}
.l3d-flowhead{display:flex;align-items:center;gap:8px;margin-bottom:2px}.l3d-flowhead b{font-size:13.5px;flex:1;min-width:0}.l3d-step{font-size:11.5px;color:var(--muted,#667);font-variant-numeric:tabular-nums}.l3d-flowctl{display:flex;gap:4px;flex:none}
.l3d-det{margin:6px 0;border:1px solid var(--line,#ccc);border-radius:10px;padding:0 10px}.l3d-det>summary{cursor:pointer;padding:7px 0;font-size:13px;color:var(--accent,#22d3ee);font-weight:600}.l3d-det[open]{padding-bottom:8px}
.l3d-qrow{display:flex;gap:6px;align-items:center}.l3d-qrow input{flex:1;min-width:0;height:38px;border-radius:12px;border:1px solid var(--line,#ccc);background:var(--surface2,transparent);color:inherit;padding:0 12px;font:inherit}
.l3d-sel{font:inherit;font-size:12px;height:30px;border-radius:9px;border:1px solid var(--line,#ccc);background:var(--surface2,transparent);color:inherit;padding:0 6px}
.l3d-badge{display:inline-block;margin-top:4px;font-size:10.5px;border:1px solid #8b5cf6;color:#a78bfa;border-radius:20px;padding:1px 9px}
.l3d-acts{display:flex;flex-wrap:wrap;gap:6px;align-self:flex-end;max-width:92%}.l3d-act{font:inherit;font-size:12px;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--accent,#22d3ee);color:var(--accent,#22d3ee);background:transparent;border-radius:20px;padding:5px 12px;cursor:pointer}
.l3d-pillbtn{font:inherit;font-size:13px;display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line,#ccc);background:var(--surface2,transparent);color:inherit;border-radius:14px;padding:8px 12px;margin:3px 0;cursor:pointer;text-align:start}.l3d-pillbtn small{color:var(--muted,#667);font-size:11.5px}
.l3d-simt{margin:6px 0;font-size:14px}

.l3d-where{grid-template-columns:minmax(0,104px) minmax(0,1fr)!important}
.l3d-tabs button{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;font-size:13px}
.l3d-fig{margin:10px 0}.l3d-fig img{width:100%;max-height:260px;object-fit:cover;border-radius:12px;border:1px solid var(--line,#ccc)}.l3d-fig figcaption{font-size:12px;color:var(--muted,#667);margin-top:4px}
.l3d-sec h4{margin:14px 0 4px;color:var(--accent,#22d3ee);font-size:14px}
.l3d-tech{font-size:15.5px;line-height:1.95;margin:4px 0}.l3d-bk{margin-top:8px;padding:6px 10px;border-inline-start:3px solid var(--accent,#22d3ee);background:var(--accent-soft,rgba(34,211,238,.1));border-radius:8px}.l3d-bk .l3d-k{margin:2px 0 4px}
.l3d-claim p{margin:0 0 3px;font-family:var(--read,inherit);font-size:16px;line-height:1.9}
.l3d-chip{display:inline-block;font-size:12px;background:var(--accent-soft,#d3ecee);border-radius:20px;padding:2px 10px;margin:2px 0}
.l3d-none,.l3d-note{color:var(--muted,#667);font-size:13px;margin:4px 0}
.l3d-warn{background:var(--warn-soft,#fbefcf);border-radius:8px;padding:8px 10px;font-size:12.5px;margin:8px 0}
.l3d-regs{border-collapse:collapse;margin:8px 0}.l3d-regs th,.l3d-regs td{border:1px solid var(--line,#ccc);padding:4px 12px;text-align:center}.l3d-regs th{background:var(--accent-soft,#d3ecee)}
.l3d-chat{max-height:300px;overflow:auto;display:flex;flex-direction:column;gap:8px;margin:8px 0}
.l3d-msg{padding:9px 12px;border-radius:12px;max-width:92%;white-space:pre-wrap;line-height:1.8}.l3d-msg.me{background:var(--accent-soft,#d3ecee);align-self:flex-start}.l3d-msg.ai{background:var(--surface2,#eee);align-self:flex-end}.l3d-msg.err{color:var(--bad,#b42318)}
.l3d-ssbar{display:flex;justify-content:center}
.l3d-sscap{align-self:center;max-width:100%;font-size:12.5px;line-height:1.6;padding:6px 12px;border-radius:12px;background:rgba(5,12,26,.82);border:1px solid var(--accent,#22d3ee);color:#eaf7ff;text-align:center;pointer-events:none}
.l3d-ssctl{align-self:center;display:flex;align-items:center;gap:5px;padding:4px 6px;border-radius:14px;background:rgba(5,12,26,.78);border:1px solid rgba(76,201,255,.3);pointer-events:auto;touch-action:manipulation}
.l3d-ssctl .l3d-ib{background:transparent;color:#eaf7ff}.l3d-ssctl .l3d-ib.main{background:var(--accent,#22d3ee);color:#001018;border-color:var(--accent,#22d3ee)}.l3d-ssctl .l3d-ib:disabled{opacity:.35}
.l3d-ssspd{font:inherit;font-size:12px;min-width:38px;height:30px;border-radius:10px;border:1px solid rgba(76,201,255,.4);background:transparent;color:#eaf7ff;cursor:pointer}
.l3d-sscount{font-size:11.5px;color:#9fb6d4;min-width:34px;text-align:center;font-variant-numeric:tabular-nums}
.l3d-ssnote{display:flex;gap:8px;align-items:center;font-size:12.5px;color:var(--muted,#667);margin:6px 0}.l3d-sspick{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}.l3d-pillbtn.sel{border-color:var(--accent,#22d3ee);background:var(--accent-soft,#d3ecee)}
.l3d-ssmore{font-size:14px;line-height:1.9;margin:4px 0}
.l3d-lib{margin:6px 0 2px}.l3d-libhead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:0 2px 6px}.l3d-libhead b{display:inline-flex;gap:6px;align-items:center;font-size:14px}.l3d-libhead small{color:var(--muted,#667);font-size:11.5px}
.l3d-libscroll{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 10px;scroll-snap-type:x proximity;touch-action:pan-x pan-y;overscroll-behavior-x:contain;scrollbar-width:thin;-webkit-overflow-scrolling:touch}
.l3d-card{flex:0 0 132px;scroll-snap-align:start;font:inherit;color:inherit;text-align:start;display:flex;flex-direction:column;gap:3px;padding:6px;border-radius:14px;border:1px solid var(--line,#ccc);background:var(--surface2,rgba(255,255,255,.04));cursor:pointer;transition:transform .15s,border-color .15s}
.l3d-card:active{transform:scale(.97)}.l3d-card.on{border-color:var(--accent,#22d3ee);box-shadow:0 0 0 2px var(--accent,#22d3ee) inset}
.l3d-thumb{display:block;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:radial-gradient(circle at 50% 40%,rgba(34,211,238,.12),rgba(5,10,20,.9))}.l3d-thumb img{width:100%;height:100%;object-fit:contain;display:block}
.l3d-card b{font-size:13px;line-height:1.4}.l3d-card small{font-size:11px;line-height:1.5;color:var(--muted,#667);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.l3d-crumbs>:not(.l3d-back)+.l3d-back{margin-inline-start:auto}
@media (max-width:420px){.l3d-where{grid-template-columns:minmax(0,118px) minmax(0,1fr)}}
@media (prefers-reduced-motion:reduce){.l3d-comp.in,.l3d-mark{animation:none}}

.l3d-actions{display:flex;gap:8px;margin:6px 0 4px}.l3d-actions .l3d-ib.wide{flex:1;flex-direction:row;gap:8px;height:46px;font-weight:700;font-size:14px}.l3d-actions .l3d-ib.wide span{font-size:14px;color:inherit}
.l3d-aipanel{margin:8px 0;height:var(--ai-h,min(64vh,540px));display:flex;flex-direction:column;border-radius:18px;border:1px solid var(--line,#ccc);overflow:hidden;animation:l3d-in .18s ease-out}
.l3d-aipanel[hidden]{display:none}.l3d-aipanel .cu{font-size:var(--ai-fs,15.5px)}.l3d-aipanel .cu-b{max-width:92%}.l3d-aipanel .cu-tx h5{font-size:1.02em}.l3d-aipanel .cu-tx code{font-size:.9em}.l3d-aipanel textarea{font-size:max(16px,var(--ai-fs,15.5px))!important}.l3d-aipanel .cu-sg{font-size:max(12.5px,calc(var(--ai-fs,15.5px) - 2px))}
.l3d-aibar{display:flex;align-items:center;gap:4px;padding:5px 8px;background:var(--surface,#0e1a2e);border-bottom:1px solid var(--line,rgba(76,201,255,.2));flex:0 0 auto}.l3d-aibl{flex:1;min-width:0;font-size:12.5px;font-weight:700;color:var(--accent,#22d3ee)}
.l3d-aibar button{font:inherit;display:inline-flex;align-items:center;gap:3px;min-width:36px;height:34px;padding:0 8px;border-radius:10px;border:1px solid var(--line,rgba(76,201,255,.3));background:transparent;color:var(--fg,#e6f1ff);font-size:12px;cursor:pointer}.l3d-aibar button b{font-size:15px}.l3d-aibar button:disabled{opacity:.35;cursor:default}.l3d-aibar button.x{color:#fca5a5}
@media (max-width:380px){.l3d-aibar button span{display:none}}.l3d-aipanel .cu{flex:1;height:100%;background:var(--bg2,#0a1424)}.l3d-aipanel .cu-body{flex:1;min-height:0}.l3d-aipanel .cu-log,.l3d-aipanel .cu-hist{max-height:none;min-height:0;flex:1}
.l3d-aipanel .l3d-sel{max-width:92px;font-size:12px;padding:3px 4px}
.l3d-tools .l3d-ib.tool{width:auto;min-width:64px;height:40px;padding:0 12px;flex-direction:row;gap:6px}.l3d-tools .l3d-ib.tool span{font-size:12px;color:var(--fg,#eaf7ff);font-weight:700}
.l3d-chips{display:flex;flex-wrap:wrap;gap:6px}.l3d-chip.btn{font:inherit;cursor:pointer;border:1px solid var(--accent,#22d3ee);background:transparent;color:var(--accent,#22d3ee);border-radius:16px;padding:4px 12px}
@keyframes l3d-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.l3d-aipanel{animation:none}}
`;
})(typeof window !== 'undefined' ? window : globalThis);
